# Pipeline Split for Fidelity — Implementation Plan

**Date:** 2026-05-16
**Goal:** Replace the single monolithic `analyze` stage with 4 specialized stages, two of which run in parallel and one of which fans out to N parallel per-scene calls. Drives demo fidelity up (each stage gets a tight context) and reduces total wall time.

---

## Execution DAG

```
clone
  │
  ├─→ extractDesign       (Codex thread A)  ─┐
  └─→ extractContent      (Codex thread B)  ─┤
                                              ↓
                                      planStoryboard  (Codex thread C)
                                              ↓
                ┌──── generateScene(1)  (Codex thread D1) ───┐
                ├──── generateScene(2)  (Codex thread D2) ───┤
                ├──── generateScene(3)  (Codex thread D3) ───┤
                ├──── …                                       ├──→ assemble Storyboard
                └──── generateScene(N)  (Codex thread DN) ───┘
                                              ↓
                                          render
```

Independent fan-outs:
- **Stage 1 ⊥ Stage 2** — `Promise.all([extractDesign, extractContent])`.
- **Stage 4 scene calls** — `Promise.all(plan.scenes.map(generateScene))`.

Sequential dependencies:
- `plan` needs the merged outputs of (1, 2).
- `generateScene` needs the plan + the design system.

Wall-clock estimate (cold run on parley-sized repo):
- Before: ~7-15 min as one Codex call.
- After: ~1-2 min (Stage 1 ‖ Stage 2) + ~1 min (plan) + ~2-3 min (max scene call in parallel) ≈ **4-6 min**, with each individual call seeing far less context.

---

## New zod types (`core/types.ts`)

```ts
export const DesignSystemSchema = z.object({
  background: z.string(),
  foreground: z.string(),
  primary: z.string(),
  primaryForeground: z.string(),
  accent: z.string(),
  border: z.string(),
  muted: z.string(),
  mutedForeground: z.string(),
  destructive: z.string().optional(),
  fontFamilyHeading: z.string(),
  fontFamilyBody: z.string(),
  headingWeight: z.number().int().min(100).max(900),
  baseRadiusPx: z.number(),
  componentNotes: z.array(z.object({
    name: z.string(),
    description: z.string(),
  })).max(8),
});

export const ContentExtractSchema = z.object({
  projectName: z.string(),
  tagline: z.string(),
  heroText: z.string().nullable(),
  features: z.array(z.object({
    name: z.string(),
    description: z.string(),
  })).min(2).max(6),
  ctaText: z.string(),
  screens: z.array(z.object({
    name: z.string(),
    description: z.string(),
  })).max(5),
});

export const SceneBriefSchema = z.object({
  id: z.string(),
  filename: z.string().regex(/^[A-Z][A-Za-z0-9]*\.tsx$/),
  kind: z.enum([
    "hook", "problem", "ui_demo",
    "feature_highlight", "metric", "cta",
  ]),
  durationInFrames: z.number().int().positive(),
  brief: z.string()
    .describe("Concrete instructions for this scene — exact copy, visual elements, anchor to extracted content and design tokens."),
});

export const ScenePlanSchema = z.object({
  projectTitle: z.string(),
  tagline: z.string(),
  musicMood: z.enum(["energetic", "calm", "bold", "playful"]),
  scenes: z.array(SceneBriefSchema).min(3).max(8),
});

// Per-scene generation output (TSX)
export const GeneratedSceneSchema = z.object({
  id: z.string(),
  filename: z.string().regex(/^[A-Z][A-Za-z0-9]*\.tsx$/),
  durationInFrames: z.number().int().positive(),
  tsx: z.string(),
});

// StoryboardSchema (existing) stays as the final assembly the renderer consumes:
//   { projectTitle, tagline, musicMood, scenes: GeneratedScene[] }
```

---

## File layout

**Create:**
- `core/pipeline/codex.ts` — shared `makeCodexThread(workspaceDir, opts)` factory. Centralizes sandbox/approval/skills/reasoning options so each stage doesn't repeat them.
- `core/pipeline/extract-design.ts` — exports `extractDesignSystem({ workspaceDir, signal, onProgress }) → DesignSystem`.
- `core/pipeline/extract-content.ts` — exports `extractContent({ workspaceDir, signal, onProgress }) → ContentExtract`.
- `core/pipeline/plan-storyboard.ts` — exports `planStoryboard({ workspaceDir, design, content, signal, onProgress }) → ScenePlan`.
- `core/pipeline/generate-scene.ts` — exports `generateScene({ workspaceDir, design, content, brief, signal, onProgress }) → GeneratedScene`.
- `core/pipeline/codex-events.ts` — extracted helpers for streaming `runStreamed` and turning events into log lines + onProgress labels. Used by all four stages. Today this logic is inlined in `analyze.ts`.

**Modify:**
- `core/pipeline/analyze.ts` — becomes a thin **coordinator** that:
  1. Runs `extractDesign ‖ extractContent` via `Promise.all`.
  2. Runs `planStoryboard`.
  3. Runs `generateScene` for each plan entry via `Promise.all`.
  4. Assembles a `Storyboard` from the plan metadata + generated scenes.
  Returns `{ storyboard }`. The resume-thread feature is removed for now (multi-thread architecture makes it ambiguous; can be re-added per-stage later).
- `core/pipeline/agents-md.ts` — unchanged in content; just keep the same AGENTS.md (it already covers the hard rules and is appropriate for every stage's CWD).
- `core/pipeline/prompt.ts` — replaced. Each stage gets its own prompt builder in its own file (see "Stage prompts" below).
- `core/jobs/orchestrator.ts` — drop the `resumeThreadId` plumbing and `codex_thread_id` lookup. Simpler: just calls `analyzeRepo` which internally fans out.
- `core/types.ts` — add the four new schemas. Keep `StoryboardSchema` as the final assembly contract.
- `core/db/schema.ts` — drop `codex_thread_id` column (we'll add a follow-up migration).

**Drop:**
- The two prompt functions `buildFreshAnalyzePrompt` / `buildResumeAnalyzePrompt` — superseded.
- The single-thread resume logic in `analyze.ts` and `orchestrator.ts`.

---

## Per-stage contract

### `extractDesignSystem`
- **Reads:** `app/globals.css` (or equivalent), `tailwind.config.{ts,js}`, the 2-3 most-imported components (heuristic: shadcn primitives + the most-imported file in `components/`).
- **Returns:** `DesignSystem` JSON via `outputSchema`.
- **Prompt directive:** "Read ONLY these files, no others. Return the JSON. No prose."
- **Codex options:** `modelReasoningEffort: "minimal"` — pure extraction, no thinking needed.

### `extractContent`
- **Reads:** `messages/*.json` (next-intl), `app/page.tsx`, README hero section, `package.json` description.
- **Returns:** `ContentExtract` JSON via `outputSchema`.
- **Prompt directive:** "Pull verbatim copy. Do not paraphrase. Return the JSON."
- **Codex options:** `modelReasoningEffort: "minimal"`.

### `planStoryboard`
- **Inputs:** Design + Content (no file reads needed — they have everything).
- **Returns:** `ScenePlan` (scene briefs only, no TSX).
- **Prompt directive:** Include the full design and content JSON. Ask for 3–8 scene briefs anchored to specific features/copy.
- **Codex options:** `modelReasoningEffort: "low"`. Reasoning helps here (storyboard composition) but not dramatically.

### `generateScene`
- **Inputs:** Design + Content + a single `SceneBrief`.
- **Returns:** `GeneratedScene` (TSX) via `outputSchema`.
- **Prompt directive:** Include design tokens inline, the scene brief, and the hard rules (allowed imports, browser chrome if `kind === "ui_demo"`). Ask for ONE TSX file.
- **Codex options:** `modelReasoningEffort: "medium"` — quality-sensitive stage, worth the cost.
- **Fan-out:** `Promise.all` over `plan.scenes`. Each call gets its own Codex thread.

---

## Coordinator pseudocode (`core/pipeline/analyze.ts`)

```ts
export const analyzeRepo = async (params: {
  repoUrl: string;
  repoLocalPath: string;
  workspaceDir: string;
  signal?: AbortSignal;
  onProgress?: (msg: string) => Promise<void> | void;
  onSceneProgress?: (done: number, total: number) => Promise<void> | void;
}): Promise<{ storyboard: Storyboard }> => {
  const { workspaceDir, signal, onProgress } = params;
  const log = (m: string) => onProgress?.(m);

  log("Extracting design system + content (parallel)…");
  const [design, content] = await Promise.all([
    extractDesignSystem({ workspaceDir, signal, onProgress: log }),
    extractContent({ workspaceDir, signal, onProgress: log }),
  ]);

  log("Planning storyboard…");
  const plan = await planStoryboard({
    workspaceDir, design, content, signal, onProgress: log,
  });
  log(`Generating ${plan.scenes.length} scenes in parallel…`);

  let done = 0;
  const sceneResults = await Promise.all(
    plan.scenes.map(async (brief) => {
      const scene = await generateScene({
        workspaceDir, design, content, brief, signal,
        onProgress: (m) => log(`[${brief.id}] ${m}`),
      });
      done += 1;
      await params.onSceneProgress?.(done, plan.scenes.length);
      return scene;
    }),
  );

  return {
    storyboard: {
      projectTitle: plan.projectTitle,
      tagline: plan.tagline,
      musicMood: plan.musicMood,
      scenes: sceneResults,
    },
  };
};
```

---

## Progress UX

Orchestrator updates `jobs.progress_message` on these transitions:
- `"Cloning repository…"` (existing)
- `"Extracting design system + content…"`
- `"Planning storyboard…"`
- `"Generating scenes (0/N)…"` → `"Generating scenes (3/N)…"` → … (per scene completion)
- `"Rendering video…"` (existing)
- `"Done"`

Per-stage Codex events (the command output / reasoning lines) keep updating the message between transitions, prefixed with the stage name so users see where the action is.

---

## Migration steps

1. Add the four new schemas to `core/types.ts`.
2. Create `core/pipeline/codex.ts` with the shared thread factory.
3. Create `core/pipeline/codex-events.ts` with the stream-processing helpers.
4. Create the four stage files (`extract-design.ts`, `extract-content.ts`, `plan-storyboard.ts`, `generate-scene.ts`).
5. Replace `core/pipeline/analyze.ts` with the coordinator.
6. Delete `core/pipeline/prompt.ts` (each stage owns its prompt now).
7. Update `core/jobs/orchestrator.ts` to drop the resume-thread plumbing.
8. Drop `codex_thread_id` from `core/db/schema.ts`; generate migration 0002.
9. Smoke test locally against parley with the dev server.
10. Deploy.

---

## Risks + mitigations

- **N parallel Codex processes spike memory.** Each codex process is ~150 MB RSS. For N=8 scenes that's ~1.2 GB. bigServer has 32 GB. Mitigate: cap concurrency to 4 scenes at a time with a simple semaphore if needed.
- **Schema-validation failures cascade.** If any of the 4 stages returns invalid JSON, the whole job fails. Mitigate: per-stage `safeParse` with one retry; surface the raw response preview in logs (already done in current `analyze.ts`).
- **Scene briefs may underspecify.** The planner might write a brief that the scene generator can't faithfully execute. Mitigate: include the design system tokens *inline* in every scene generation prompt — even if the brief is vague, the design constraints are concrete.
- **Cost.** N+3 Codex calls vs 1. Practically: each call is much shorter (less context, fewer reasoning tokens), so total cost is comparable or lower. Worth measuring after first run.
- **Cancel semantics with parallel calls.** Existing AbortController already propagates to every stage; verify each Codex thread honors `signal` (we already pass it to `runStreamed`). Cancelling a job mid-fan-out should kill all in-flight scene processes.

---

## Out of scope (follow-up)

- Screenshot grounding (Playwright + image input to `generateScene`).
- Per-stage thread resumption for repeat runs on the same repo.
- LLM-as-judge fidelity pass after generation.
- Different model per stage (e.g. Anthropic for design extraction, Codex for scene gen) — needs the AI SDK back; defer.
