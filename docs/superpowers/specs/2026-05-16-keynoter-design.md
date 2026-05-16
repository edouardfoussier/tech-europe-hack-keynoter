# Keynoter — Design Spec

**Date:** 2026-05-16
**Status:** Approved — pending implementation plan

## 1. Product

Keynoter generates ~2-minute demo videos for GitHub repositories. The target user is a builder shipping a project they want to make look credible to a sophisticated audience — sits between an indie/OSS maintainer and a founder pitching investors. The video is a **credibility artifact**, not a tutorial.

**v1 scope:** web app repos only (React / Next.js / Vue / Svelte). ~2-min length, fixed. Later: user picks length/platform.

**Video composition:** voice-over (AI TTS) + background music + animated visuals. Codex Cloud reads the repo's source and produces a **UI reconstruction** that Remotion mounts and animates — the video *is* the product, rebuilt in motion-design form, not a screen recording or a generic narrative illustration.

## 2. Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16, React 19, App Router |
| Runtime | Bun |
| Language | TypeScript (strict, `verbatimModuleSyntax`) |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Database | Drizzle ORM + PostgreSQL |
| AI | Vercel AI SDK + OpenAI |
| Client state | Zustand |
| Validation | Zod (source of truth for domain types) |
| Error handling | neverthrow (Result pattern) |
| Logging | Pino + AsyncLocalStorage |
| i18n | next-intl (en / fr) |
| Sessions | Cookie-based UUID, server-side `sessions` table |
| Linting | Biome + Lefthook pre-commit |
| Testing | Bun test runner, colocated `*.test.ts` |
| Video | Remotion 4 |
| Repo analysis | Codex Cloud (webhook callback) |
| Market research | Tavily |
| Voice-over | AI TTS provider (pluggable; e.g. ElevenLabs / Cartesia / OpenAI TTS) |
| Deployment | bigserver (Docker + Traefik), shared Postgres |

## 3. System architecture

Single Next.js app on bigserver. Long-running work runs inline in the Node process — no Vercel timeout constraints, no Lambda, no external queue. Postgres holds job state. External services are called via HTTPS.

```
┌──────────────────────────────────────────────────────┐
│  Next.js app (bigserver, Docker)                     │
│                                                       │
│  app/[locale]/   pages (sign-in, /new, /job/[id])    │
│  app/api/        REST + SSE endpoints                │
│  core/                                                │
│    auth/         GitHub OAuth (hand-rolled)          │
│    jobs/         job lifecycle, orchestrator         │
│    pipeline/                                          │
│      analyze.ts    Codex Cloud client                │
│      gtm.ts        Tavily + GitHub metrics           │
│      storyboard.ts script + scene plan composer      │
│      tts.ts        voice-over generation             │
│      render.ts     Remotion render orchestrator      │
│    db/           Drizzle schema, migrations          │
│    types.ts      domain zod schemas                  │
│  remotion/       compositions, scene components      │
│  messages/       en.json, fr.json                    │
└──────────────────────────────────────────────────────┘
            │                          │
            ▼                          ▼
        Postgres                External APIs
       (jobs, users)         (GitHub, Codex,
                              Tavily, TTS, OpenAI)
```

**Pipeline orchestration:** `runJob(jobId)` is a single async function fired from the POST handler that creates the job (fire-and-forget; the request returns immediately with the job ID). It executes stages sequentially with `ResultAsync` chaining; each stage writes its output to the corresponding column on the `jobs` row.

**Live progress (`/job/[id]`):** SSE endpoint `GET /api/jobs/:id/events` streams row updates. v0: server-side polling at 500ms. v1 upgrade if needed: Postgres `LISTEN/NOTIFY` → SSE fanout.

**Concurrency:** v1 has low throughput (single user, a few jobs/day). No worker pool; one job runs at a time per request. If we add concurrency, it'll be a bounded in-process queue, not external infra.

## 4. Data model

Drizzle schema (`core/db/schema.ts`) is source of truth for the relational structure. Zod schemas (`core/types.ts`) are source of truth for the JSONB column contents. JSONB columns use `.$type<X>()` to bind to their zod-inferred type. `drizzle-zod` generates insert/select schemas for API boundaries.

```ts
// users — created on first GitHub sign-in
users(
  id                    uuid pk,
  github_id             bigint unique,
  github_login          text,
  github_access_token   text,     // encrypted at rest
  email                 text?,
  locale                text default 'en',
  created_at            timestamptz
)

// sessions — server-side cookie sessions
sessions(
  id          uuid pk,    // value of the `sid` cookie
  user_id     uuid fk,
  expires_at  timestamptz,
  created_at  timestamptz
)

// jobs — one row per video generation
jobs(
  id                  uuid pk,
  user_id             uuid fk,
  repo_owner          text,
  repo_name           text,
  repo_default_branch text,

  status              text,
  // queued | analyzing | researching | composing |
  //   voicing | rendering | done | failed
  stage_progress      jsonb default '{}',

  analysis            jsonb,    // AnalysisSchema
  metrics             jsonb,    // MetricsSchema
  storyboard          jsonb,    // StoryboardSchema
  audio_path          text,
  video_path          text,

  locale              text,
  error               jsonb,    // { stage, code, message, stack }
  created_at          timestamptz,
  updated_at          timestamptz
)

// job_events — append-only event log for SSE + debugging
job_events(
  id          bigserial pk,
  job_id      uuid fk,
  stage       text,
  message     text,
  payload     jsonb,
  created_at  timestamptz
)
```

**File storage:** v1 stores `audio` and `video` files on the local filesystem on bigserver. The `*_path` columns hold filesystem paths; a Next.js route streams the file. v2 swap target: S3-compatible object storage. The path abstraction allows the swap without a schema change.

**Re-runs:** each stage's output is persisted independently. A "retry from stage X" path re-runs only X and downstream, reusing prior outputs.

## 5. Domain types (zod, abbreviated)

```ts
// AnalysisSchema — produced by Codex Cloud
{
  summary: string,                    // 1-paragraph description
  keyScreens: Array<{                 // max 5
    route: string,
    purpose: string,
    layout: "sidebar" | "centered" | "split" | "grid" | "feed",
    elements: Array<{ kind: string, label?: string, tailwindHint?: string }>,
    jsx?: string                       // optional inline JSX for direct mount
  }>,
  keyFeatures: Array<{ name: string, description: string }>,  // max 6
  techHighlights: Array<{ label: string, value: string }>     // e.g. { "components", "42" }
}

// MetricsSchema — produced by gtm stage
{
  stars: number, forks: number, contributors: number,
  ageInDays: number,
  languages: Record<string, number>,
  comparables: Array<{ name: string, summary: string, url: string }>,
  marketContext: string,
  codeHighlights: Array<{ label: string, value: string }>
}

// StoryboardSchema — produced by compose stage; contract for everything downstream
{
  title: string,
  tagline: string,
  locale: "en" | "fr",
  musicMood: "energetic" | "calm" | "bold" | "playful",
  scenes: Array<Scene>,
  voiceTimings?: Array<{ sceneId: string, startMs: number, endMs: number }>
}

// Scene — discriminated union, 6 variants
Scene = HookScene | ProblemScene | UiDemoScene
      | FeatureHighlightScene | MetricScene | CtaScene
```

**Constraint:** total scene duration ≈ 120s. The composer is responsible for budgeting.

**v1 scope guardrail:** max one `UiDemoScene` per video. The remaining ~100s is narrative, features, metrics, hook, CTA. Recreating UI well is the hardest visual problem; we get one good shot per video.

## 6. Pipeline stages

Each stage is a function `(input) => ResultAsync<Output, StageError>` where:

```ts
type StageError = {
  stage: "analyze" | "gtm" | "compose" | "tts" | "render",
  code: string,
  retryable: boolean,
  cause?: unknown
}
```

The orchestrator chains them with `.andThen(...)`. Stages do not throw on expected failures — they return `err(...)`. Throws are bugs.

### `analyze(repo) → Analysis`

Dispatches a Codex Cloud job pointed at the user's repo with a structured task prompt instructing Codex to produce a single JSON document conforming to `AnalysisSchema`. The handler returns immediately; Codex posts back to a webhook on completion. The webhook validates the payload against `AnalysisSchema`, writes it to `jobs.analysis`, and resumes the orchestrator.

Internal retries: the initial Codex Cloud dispatch HTTP call retries 3× with exponential backoff for transport errors. The webhook side is one-shot (Codex posts, we accept or reject); if Codex itself fails the job, we mark the orchestrator stage failed and the user can retry from `analyze`. Malformed JSON from Codex = non-retryable, surfaced as "retry from analyze."

Hard timeout: 15 min.

### `gtm(analysis, repo) → Metrics`

Two parallel sub-calls:

- **GitHub REST API** with the user's encrypted access token: stars, forks, contributors, languages, age.
- **Tavily agent** (via AI SDK) prompted with the project summary to find: comparable projects, market category, recent funding/adoption news. Every claim must carry a source URL; unsourced claims are dropped before persisting.

Output merged + saved as `jobs.metrics`. Hard timeout: 5 min.

### `compose(analysis, metrics, locale) → Storyboard`

AI SDK call with OpenAI. Prompt includes both prior outputs and the locale. Model returns a `StoryboardSchema` document. Validation: zod parse before persisting. On parse failure, one retry with a "your previous output failed validation: <errors>" follow-up; second failure = `err`.

The composer's prompt enforces:
- Total duration ≈ 120s.
- ≤1 `ui_demo` scene.
- Narration in the requested locale.
- Music mood matches the scene mix.

Hard timeout: 5 min.

### `tts(storyboard) → { audioPath, voiceTimings }`

For each scene's script line, generate audio via the chosen TTS provider. Stitch into one MP3 file, record per-scene start/end timestamps. Merge timings back into the storyboard. File written to disk; path stored on the job row.

Hard timeout: 5 min.

### `render(storyboard, audioPath) → videoPath`

`@remotion/renderer` invoked in-process. Composition receives the storyboard as input props and mounts the appropriate scene component per beat. Audio track = the generated voice-over file. Music = a pre-licensed stock loop selected by `musicMood`.

Output: MP4 on disk. Path stored on the job row. Job marked `done`.

Hard timeout: 15 min.

## 7. Remotion scene library

Six scene types, one shared visual theme (Keynoter brand — not the user's brand) for v1.

| Scene | Purpose | Duration |
|---|---|---|
| `hook` | Title + tagline + animated background | ~5s |
| `problem` | Pain statement + glyph | ~10–15s |
| `ui_demo` | Mount Codex's recreated UI; animate cursor/typing/state changes | ~15–25s |
| `feature_highlight` | Feature title + 1-line + mini-illustration | ~8–12s |
| `metric` | Big animated counter for one stat | ~5s |
| `cta` | Repo URL + QR + project name | ~5s |

**`ui_demo` mechanics:** the scene component takes a `keyScreens[]` entry (layout spec + optional JSX) plus a "demo script" (a small DSL: `move-cursor`, `type`, `click`, `await-state`). The composer writes the demo script when emitting the scene.

**Music:** ~4 pre-licensed stock loops shipped with the repo, keyed by mood.

**Studio:** each scene has `defaultProps` so it previews standalone in Remotion Studio.

## 8. User flow & auth

Three top-level routes:

1. **`/[locale]`** — Landing + "Sign in with GitHub" button.
2. **`/[locale]/new`** — Authenticated. Lists user's repos via GitHub API (paginated, searchable). Clicking a repo posts to `/api/jobs` and redirects to `/[locale]/job/[id]`.
3. **`/[locale]/job/[id]`** — Authenticated, scoped to owner. Live progress (SSE) → embedded video player + share link + download button on completion. Retry-from-stage UI on failure.

**Auth flow (hand-rolled GitHub OAuth):**

1. `GET /api/auth/github/start` — redirect to GitHub authorize URL with state cookie.
2. GitHub → `GET /api/auth/github/callback?code=...&state=...` — validate state, exchange code for access token, upsert `users` row (with encrypted token), create `sessions` row, set httpOnly `sid` cookie.
3. Subsequent requests: middleware reads `sid` cookie, loads session, attaches user to request context (via AsyncLocalStorage).
4. Sign-out: `POST /api/auth/signout` deletes the session row and clears the cookie.

**Scopes:** `read:user`, `public_repo`. Private repos out of scope for v1.

**Access token encryption:** AES-GCM with a server-side key from env. Decrypted only in-memory when the pipeline needs to call the GitHub API as the user.

**Locale:** session has a `locale` (defaults to browser `Accept-Language`, user can switch). The pipeline locale defaults to the session locale on job creation but is persisted on the job row, so changing locale later doesn't affect in-flight jobs.

## 9. Error model, observability, testing

**Errors:** every stage returns `Result<Output, StageError>`. Orchestrator catches any unexpected throw and treats it as a non-retryable `StageError`. Failed jobs are visible in the UI with the stage + message; retry re-runs from the named stage using the previously-persisted outputs upstream.

**Logging:** pino. `AsyncLocalStorage`-bound context provides `{ requestId, userId, jobId, stage }` on every log line automatically. v1 logs to stdout (Docker captures). v2: ship to Grafana/Loki via Promtail on bigserver.

**Testing:**
- Unit tests colocated (`*.test.ts`), Bun test runner.
- Each pipeline stage gets fixture-driven tests: a stored `analysis.fixture.json` → assertions on the produced storyboard, etc. Fast, deterministic, runs in CI.
- One end-to-end happy-path test against a small public repo, manually triggered (cost-prohibitive for CI). Stored as a script.
- Remotion scenes preview standalone in Remotion Studio.

**Pre-commit:** Lefthook runs `biome check --fix` + `tsc --noEmit`. Tests run in CI, not pre-commit.

## 10. Decomposition into sub-projects

This spec is too large for one implementation plan. Each sub-project below is a separate plan + implementation cycle; each is independently demoable.

1. **Foundations** — Drizzle schema + migrations, hand-rolled GitHub OAuth, session middleware, `/[locale]`, `/[locale]/new`, `/[locale]/job/[id]` routes stubbed, `jobs` table, fake pipeline that sleeps and marks `done`, SSE skeleton, shadcn baseline. **Goal: end-to-end skeleton.**
2. **Remotion scene library** — all six scene components, `StoryboardSchema`, Remotion Studio working locally with hand-written fixtures, music loops included. **Goal: given a storyboard JSON, render a video.** No external services. Parallel-safe with (1).
3. **Codex Cloud `analyze` stage** — webhook receiver, Codex job dispatch, `AnalysisSchema`, replaces the fake `analyze` step. **Goal: real repo analysis flowing into the DB.**
4. **GTM stage** — Tavily integration via AI SDK, GitHub API metrics, `MetricsSchema`. **Goal: real metrics merged in.**
5. **Storyboard composer** — OpenAI via AI SDK, prompt + zod-validated output. **Goal: real storyboards feeding the existing Remotion library.**
6. **TTS + render orchestration** — voice-over provider integration, in-process Remotion render wired into the pipeline. **Goal: full pipeline produces real videos.**
7. **Polish** — SSE live progress streaming, retry-from-stage UI, error states, share link, locale switching.

## 11. Out of scope for v1

- Private repos.
- Repos other than web apps (libraries, CLIs, infra).
- User-editable storyboard before render.
- More than one `ui_demo` scene per video.
- Per-project brand theming (uses Keynoter brand).
- Length/platform variants — fixed at ~2 min.
- Object storage for video files — local FS.
- Lambda / serverless rendering — bigserver only.
- Self-serve billing.

## 12. Open questions

- Concrete TTS provider choice (pluggable; pick during sub-project 6).
- Music license source (~4 loops needed before sub-project 2 ships).
- Codex Cloud authentication mechanism (TBD with Codex Cloud access).
