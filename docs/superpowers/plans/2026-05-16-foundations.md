# Foundations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the end-to-end skeleton — auth, DB, route shells, a fake pipeline, and live progress — so every later sub-project (Remotion, Codex, GTM, composer, TTS, render) slots into a real running app.

**Architecture:** Next.js 16 (App Router) on Bun, Drizzle + Postgres for persistence, hand-rolled cookie-session GitHub OAuth, neverthrow Result types for pipeline stages, pino + AsyncLocalStorage for structured logs, next-intl for `[locale]` routing, shadcn/ui baseline, in-process orchestrator that just sleeps and advances job state. SSE streams job rows to a Zustand-backed client.

**Tech Stack:** Next.js 16, React 19, Bun, TypeScript (strict, verbatimModuleSyntax), Tailwind 4 + shadcn/ui, Drizzle ORM + PostgreSQL, neverthrow, Zustand, Zod, drizzle-zod, next-intl, pino, Biome, Lefthook, Bun test runner.

---

## File map

**Create:**
- `drizzle.config.ts`
- `lefthook.yml`
- `compose.yaml`, `Dockerfile`, `.env.example`, `.dockerignore`
- `i18n/request.ts`, `i18n/routing.ts`
- `messages/en.json`, `messages/fr.json`
- `middleware.ts`
- `core/crypto.ts` (+ `.test.ts`)
- `core/db/client.ts`, `core/db/schema.ts`, `core/db/index.ts`
- `core/auth/context.ts`, `core/auth/sessions.ts` (+ `.test.ts`), `core/auth/github.ts`
- `core/github/api.ts`
- `core/jobs/types.ts`, `core/jobs/create.ts`, `core/jobs/orchestrator.ts` (+ `.test.ts`), `core/jobs/get.ts`
- `app/[locale]/layout.tsx`, `app/[locale]/page.tsx`
- `app/[locale]/new/page.tsx`, `app/[locale]/new/repo-picker.tsx`
- `app/[locale]/job/[id]/page.tsx`, `app/[locale]/job/[id]/job-stream.tsx`
- `app/api/auth/github/start/route.ts`, `app/api/auth/github/callback/route.ts`, `app/api/auth/signout/route.ts`
- `app/api/jobs/route.ts`, `app/api/jobs/[id]/events/route.ts`
- `components/ui/*` (shadcn additions)

**Modify:**
- `package.json` — add deps, remove unused `next-auth`
- `core/env.ts` — add required vars
- `core/logger.ts` — AsyncLocalStorage context
- `next.config.ts` — wire `next-intl` plugin
- `app/layout.tsx` — move concrete UI to `[locale]/layout.tsx`
- `tsconfig.json` — already strict, no change unless flagged
- `.gitignore` — add `drizzle/meta` ignore lines if needed

**Delete:**
- `app/page.tsx` (replaced by `[locale]/page.tsx`)

---

## Task 1: Update dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Remove `next-auth` (we're hand-rolling OAuth) and add foundation deps**

Replace `package.json` with:

```json
{
  "name": "keynoter",
  "version": "0.1.0",
  "private": true,
  "description": "Generate demo videos for GitHub projects, automatically",
  "type": "module",
  "scripts": {
    "dev": "next dev --turbopack",
    "build": "next build",
    "start": "next start",
    "remotion": "remotion studio",
    "render": "remotion render",
    "test": "bun test",
    "lint": "biome check .",
    "lint:fix": "biome check --fix .",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:studio": "drizzle-kit studio",
    "prepare": "lefthook install"
  },
  "dependencies": {
    "@remotion/cli": "^4.0.402",
    "@remotion/player": "^4.0.402",
    "ai": "^6.0.78",
    "drizzle-orm": "^0.39.0",
    "drizzle-zod": "^0.7.0",
    "motion": "^12.34.0",
    "neverthrow": "^8.2.0",
    "next": "^16.2.2",
    "next-intl": "^4.8.2",
    "pino": "^10.3.0",
    "pino-pretty": "^13.1.3",
    "postgres": "^3.4.8",
    "react": "^19.1.0",
    "react-dom": "^19.1.0",
    "remotion": "^4.0.402",
    "ts-pattern": "^5.9.0",
    "zod": "^4.3.6",
    "zustand": "^5.0.3"
  },
  "devDependencies": {
    "@biomejs/biome": "^2.3.14",
    "@tailwindcss/postcss": "^4.1.10",
    "@types/bun": "^1.3.8",
    "@types/node": "^25.2.2",
    "@types/react": "^19.1.8",
    "@types/react-dom": "^19.1.6",
    "drizzle-kit": "^0.30.0",
    "lefthook": "^1.10.0",
    "tailwindcss": "^4.1.10",
    "typescript": "5.9.3"
  },
  "engines": {
    "node": ">=20.0.0"
  }
}
```

- [ ] **Step 2: Install**

Run: `bun install`
Expected: lockfile updated; no resolution errors.

- [ ] **Step 3: Commit**

```bash
git add package.json bun.lock
git commit -m "chore: swap next-auth for hand-rolled auth deps, add Drizzle/neverthrow/zustand/next-intl"
```

---

## Task 2: Wire Lefthook pre-commit

**Files:**
- Create: `lefthook.yml`

- [ ] **Step 1: Create config**

```yaml
# lefthook.yml
pre-commit:
  parallel: true
  commands:
    biome:
      glob: "*.{ts,tsx,js,jsx,json,css}"
      run: bunx biome check --fix --no-errors-on-unmatched {staged_files}
      stage_fixed: true
    typecheck:
      glob: "*.{ts,tsx}"
      run: bunx tsc --noEmit
```

- [ ] **Step 2: Install hook**

Run: `bunx lefthook install`
Expected: writes `.git/hooks/pre-commit`.

- [ ] **Step 3: Verify hook fires**

Run:
```bash
touch _hook_probe.ts
git add _hook_probe.ts
git commit -m "test: hook probe" --dry-run 2>&1 | head -5
rm _hook_probe.ts
git restore --staged _hook_probe.ts 2>/dev/null || true
```
Expected: Lefthook output mentioning `pre-commit` runs (no real commit needed).

- [ ] **Step 4: Commit**

```bash
git add lefthook.yml
git commit -m "chore: add lefthook pre-commit (biome + tsc)"
```

---

## Task 3: shadcn/ui baseline

**Files:**
- Create: `components.json`, `components/ui/*`, `lib/utils.ts`

- [ ] **Step 1: Initialize shadcn (non-interactive)**

Run:
```bash
bunx shadcn@latest init -y -d
```
Expected: creates `components.json`, `lib/utils.ts`, updates `app/globals.css` with theme tokens.

(If the CLI prompts, accept defaults: TypeScript, `app/globals.css`, base color `slate`, CSS variables yes.)

- [ ] **Step 2: Add the components we'll need**

Run:
```bash
bunx shadcn@latest add button input card label sonner skeleton
```
Expected: files created under `components/ui/`.

- [ ] **Step 3: Smoke render**

Replace `app/page.tsx` temporarily with:

```tsx
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <Button>shadcn works</Button>
    </main>
  );
}
```

Run: `bun run build`
Expected: build succeeds, no missing-module errors.

(We delete `app/page.tsx` entirely in Task 9 — leave this smoke render in place for now.)

- [ ] **Step 4: Commit**

```bash
git add components.json lib/utils.ts components/ui app/globals.css app/page.tsx
git commit -m "feat: add shadcn baseline (button, input, card, label, sonner, skeleton)"
```

---

## Task 4: Env validation

**Files:**
- Modify: `core/env.ts`
- Create: `.env.example`

- [ ] **Step 1: Extend `core/env.ts`**

```ts
// core/env.ts
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  DATABASE_URL: z.string().url(),

  GITHUB_CLIENT_ID: z.string().min(1),
  GITHUB_CLIENT_SECRET: z.string().min(1),
  GITHUB_OAUTH_REDIRECT_URL: z.string().url(),

  // 32-byte key, base64-encoded — used for AES-GCM token encryption
  ENCRYPTION_KEY: z.string().min(1),

  // Session lifetime in seconds (default: 30 days)
  SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(60 * 60 * 24 * 30),

  // Where the app is served from (used for absolute redirects)
  APP_URL: z.string().url(),
});

export const env = schema.parse(process.env);
```

- [ ] **Step 2: Create `.env.example`**

```
NODE_ENV=development
DATABASE_URL=postgres://keynoter:keynoter@localhost:5432/keynoter
GITHUB_CLIENT_ID=replace-me
GITHUB_CLIENT_SECRET=replace-me
GITHUB_OAUTH_REDIRECT_URL=http://localhost:3000/api/auth/github/callback
ENCRYPTION_KEY=replace-me-32-byte-base64
APP_URL=http://localhost:3000
SESSION_TTL_SECONDS=2592000
```

- [ ] **Step 3: Create local `.env` from the example**

Run: `cp .env.example .env`

- [ ] **Step 4: Generate a real encryption key**

Run: `bun -e "console.log(Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64'))"`
Copy the output and paste it as the `ENCRYPTION_KEY` value in `.env` (not `.env.example`).

- [ ] **Step 5: Set GitHub OAuth credentials**

Register a GitHub OAuth app at https://github.com/settings/developers (Homepage URL: `http://localhost:3000`, Authorization callback URL: `http://localhost:3000/api/auth/github/callback`). Copy the Client ID and a generated Client Secret into `.env`.

- [ ] **Step 6: Commit**

```bash
git add core/env.ts .env.example
git commit -m "feat(env): require DB, GitHub OAuth, encryption, APP_URL"
```

(`.env` itself is `.gitignore`d and stays local.)

---

## Task 5: Logger with AsyncLocalStorage context

**Files:**
- Modify: `core/logger.ts`

- [ ] **Step 1: Replace `core/logger.ts`**

```ts
// core/logger.ts
import { AsyncLocalStorage } from "node:async_hooks";
import pino from "pino";

export type LogContext = {
  requestId?: string;
  userId?: string;
  jobId?: string;
  stage?: string;
};

const storage = new AsyncLocalStorage<LogContext>();

const base = pino({
  level: process.env.LOG_LEVEL ?? "info",
  transport:
    process.env.NODE_ENV === "development"
      ? { target: "pino-pretty", options: { colorize: true } }
      : undefined,
  mixin() {
    return storage.getStore() ?? {};
  },
});

export const logger = base;

export const withLogContext = <T>(ctx: LogContext, fn: () => T): T => {
  const merged = { ...(storage.getStore() ?? {}), ...ctx };
  return storage.run(merged, fn);
};

export const getLogContext = (): LogContext => storage.getStore() ?? {};
```

- [ ] **Step 2: Verify it compiles**

Run: `bunx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add core/logger.ts
git commit -m "feat(logger): bind request/job context via AsyncLocalStorage"
```

---

## Task 6: Crypto utility (AES-GCM) — TDD

**Files:**
- Create: `core/crypto.ts`, `core/crypto.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// core/crypto.test.ts
import { describe, expect, it } from "bun:test";
import { decryptString, encryptString } from "./crypto";

const KEY = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString(
  "base64",
);

describe("crypto", () => {
  it("round-trips a string", () => {
    const ciphertext = encryptString("hello world", KEY);
    expect(ciphertext).not.toBe("hello world");
    expect(decryptString(ciphertext, KEY)).toBe("hello world");
  });

  it("produces different ciphertexts for the same plaintext (random IV)", () => {
    const a = encryptString("same", KEY);
    const b = encryptString("same", KEY);
    expect(a).not.toBe(b);
    expect(decryptString(a, KEY)).toBe("same");
    expect(decryptString(b, KEY)).toBe("same");
  });

  it("rejects tampered ciphertext", () => {
    const ciphertext = encryptString("secret", KEY);
    const tampered = `${ciphertext.slice(0, -2)}AA`;
    expect(() => decryptString(tampered, KEY)).toThrow();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `bun test core/crypto.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
// core/crypto.ts
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const TAG_LEN = 16;

const keyFromBase64 = (b64: string): Buffer => {
  const buf = Buffer.from(b64, "base64");
  if (buf.length !== 32) {
    throw new Error("ENCRYPTION_KEY must decode to 32 bytes");
  }
  return buf;
};

export const encryptString = (plaintext: string, keyB64: string): string => {
  const key = keyFromBase64(keyB64);
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ct]).toString("base64");
};

export const decryptString = (payloadB64: string, keyB64: string): string => {
  const key = keyFromBase64(keyB64);
  const payload = Buffer.from(payloadB64, "base64");
  const iv = payload.subarray(0, IV_LEN);
  const tag = payload.subarray(IV_LEN, IV_LEN + TAG_LEN);
  const ct = payload.subarray(IV_LEN + TAG_LEN);
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
};
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `bun test core/crypto.test.ts`
Expected: 3 passing.

- [ ] **Step 5: Commit**

```bash
git add core/crypto.ts core/crypto.test.ts
git commit -m "feat(crypto): AES-256-GCM string encryption with authentication"
```

---

## Task 7: Drizzle schema + client

**Files:**
- Create: `core/db/schema.ts`, `core/db/client.ts`, `core/db/index.ts`, `drizzle.config.ts`

- [ ] **Step 1: Create schema**

```ts
// core/db/schema.ts
import {
  bigint,
  bigserial,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  githubId: bigint("github_id", { mode: "number" }).notNull().unique(),
  githubLogin: text("github_login").notNull(),
  githubAccessToken: text("github_access_token").notNull(), // encrypted
  email: text("email"),
  locale: text("locale").notNull().default("en"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type JobStatus =
  | "queued"
  | "analyzing"
  | "researching"
  | "composing"
  | "voicing"
  | "rendering"
  | "done"
  | "failed";

export type JobError = {
  stage: string;
  code: string;
  message: string;
  retryable: boolean;
};

export const jobs = pgTable("jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  repoOwner: text("repo_owner").notNull(),
  repoName: text("repo_name").notNull(),
  repoDefaultBranch: text("repo_default_branch"),

  status: text("status").$type<JobStatus>().notNull().default("queued"),
  stageProgress: jsonb("stage_progress")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),

  analysis: jsonb("analysis").$type<unknown>(),
  metrics: jsonb("metrics").$type<unknown>(),
  storyboard: jsonb("storyboard").$type<unknown>(),
  audioPath: text("audio_path"),
  videoPath: text("video_path"),

  locale: text("locale").notNull().default("en"),
  error: jsonb("error").$type<JobError | null>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const jobEvents = pgTable("job_events", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  jobId: uuid("job_id")
    .notNull()
    .references(() => jobs.id, { onDelete: "cascade" }),
  stage: text("stage"),
  message: text("message"),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type Job = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;
```

- [ ] **Step 2: Create client**

```ts
// core/db/client.ts
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/core/env";
import * as schema from "./schema";

const queryClient = postgres(env.DATABASE_URL, { max: 10 });
export const db = drizzle(queryClient, { schema });
export type DB = typeof db;
```

- [ ] **Step 3: Create barrel**

```ts
// core/db/index.ts
export { db } from "./client";
export * from "./schema";
```

- [ ] **Step 4: Drizzle Kit config**

```ts
// drizzle.config.ts
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./core/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
  strict: true,
  verbose: true,
});
```

- [ ] **Step 5: Typecheck**

Run: `bunx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add core/db drizzle.config.ts
git commit -m "feat(db): Drizzle schema for users/sessions/jobs/job_events"
```

---

## Task 8: Local Postgres + initial migration

**Files:**
- Create: `compose.yaml`, `.dockerignore`, `drizzle/0000_*.sql` (generated)

- [ ] **Step 1: Create `compose.yaml` for local dev**

```yaml
services:
  postgres:
    image: postgres:17-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: keynoter
      POSTGRES_PASSWORD: keynoter
      POSTGRES_DB: keynoter
    ports:
      - "5432:5432"
    volumes:
      - keynoter-pg:/var/lib/postgresql/data
volumes:
  keynoter-pg:
```

- [ ] **Step 2: Start Postgres**

Run: `docker compose up -d postgres`
Expected: container `keynoter-postgres-1` running, port 5432 listening.

- [ ] **Step 3: Generate migration**

Ensure `.env` is sourced (Drizzle reads `DATABASE_URL`). Run:
```bash
set -a; source .env; set +a
bun run db:generate
```
Expected: a SQL file written to `drizzle/0000_*.sql`.

- [ ] **Step 4: Apply migration**

Run: `bun run db:migrate`
Expected: "No migrations to apply" → false; tables created. Verify:
```bash
docker compose exec postgres psql -U keynoter -d keynoter -c "\dt"
```
Expected: rows for `users`, `sessions`, `jobs`, `job_events`, `__drizzle_migrations`.

- [ ] **Step 5: Commit**

```bash
git add compose.yaml drizzle
git commit -m "feat(db): local Postgres compose + initial migration"
```

---

## Task 9: Routing — next-intl + `[locale]` layout

**Files:**
- Create: `i18n/routing.ts`, `i18n/request.ts`, `messages/en.json`, `messages/fr.json`, `middleware.ts`, `app/[locale]/layout.tsx`, `app/[locale]/page.tsx`
- Modify: `next.config.ts`, `app/layout.tsx`
- Delete: `app/page.tsx`

- [ ] **Step 1: i18n routing**

```ts
// i18n/routing.ts
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "fr"] as const,
  defaultLocale: "en",
  localePrefix: "as-needed",
});

export type Locale = (typeof routing.locales)[number];
```

```ts
// i18n/request.ts
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
```

- [ ] **Step 2: Initial message bundles**

```json
// messages/en.json
{
  "landing": {
    "title": "Keynoter",
    "tagline": "Demo videos for GitHub projects, generated automatically.",
    "signIn": "Sign in with GitHub"
  },
  "new": {
    "title": "Pick a repository",
    "loading": "Loading your repos…",
    "create": "Generate video",
    "empty": "No public repositories found."
  },
  "job": {
    "status": "Status",
    "retry": "Retry from {stage}"
  }
}
```

```json
// messages/fr.json
{
  "landing": {
    "title": "Keynoter",
    "tagline": "Des vidéos de démo pour vos projets GitHub, générées automatiquement.",
    "signIn": "Se connecter avec GitHub"
  },
  "new": {
    "title": "Choisissez un dépôt",
    "loading": "Chargement de vos dépôts…",
    "create": "Générer la vidéo",
    "empty": "Aucun dépôt public trouvé."
  },
  "job": {
    "status": "Statut",
    "retry": "Reprendre depuis {stage}"
  }
}
```

- [ ] **Step 3: Update `next.config.ts`**

```ts
// next.config.ts
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["@remotion/renderer"],
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");
export default withNextIntl(nextConfig);
```

- [ ] **Step 4: Root middleware (i18n only — auth added in Task 12)**

```ts
// middleware.ts
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
```

- [ ] **Step 5: Replace `app/layout.tsx` with a passthrough**

```tsx
// app/layout.tsx
import "./globals.css";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
```

- [ ] **Step 6: `[locale]/layout.tsx`**

```tsx
// app/[locale]/layout.tsx
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Toaster } from "@/components/ui/sonner";
import { routing } from "@/i18n/routing";

export const metadata = {
  title: "Keynoter",
  description: "Generate demo videos for GitHub projects, automatically.",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <Toaster />
      </body>
    </html>
  );
}
```

- [ ] **Step 7: Replace landing**

```tsx
// app/[locale]/page.tsx
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function LandingPage() {
  const t = await getTranslations("landing");
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-5xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="max-w-xl text-center text-slate-400">{t("tagline")}</p>
      <Button asChild>
        <Link href="/api/auth/github/start">{t("signIn")}</Link>
      </Button>
    </main>
  );
}
```

- [ ] **Step 8: Delete old root page**

Run: `git rm app/page.tsx`

- [ ] **Step 9: Verify build**

Run: `bun run build`
Expected: succeeds.

- [ ] **Step 10: Commit**

```bash
git add next.config.ts middleware.ts i18n messages app/layout.tsx app/[locale] app/page.tsx
git commit -m "feat(i18n): next-intl [locale] routing with en/fr, shared layout, landing page"
```

---

## Task 10: Sessions module — TDD

**Files:**
- Create: `core/auth/sessions.ts`, `core/auth/sessions.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// core/auth/sessions.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { db } from "@/core/db";
import { sessions, users } from "@/core/db/schema";
import {
  createSession,
  deleteSession,
  loadSession,
} from "./sessions";

let userId: string;

beforeAll(async () => {
  const [u] = await db
    .insert(users)
    .values({
      githubId: 999_999_001,
      githubLogin: "session-test-user",
      githubAccessToken: "encrypted-stub",
    })
    .returning();
  userId = u.id;
});

afterAll(async () => {
  await db.delete(users).where(eq(users.id, userId));
});

beforeEach(async () => {
  await db.delete(sessions).where(eq(sessions.userId, userId));
});

describe("sessions", () => {
  it("creates a session and loads it back", async () => {
    const { id } = await createSession(userId);
    const loaded = await loadSession(id);
    expect(loaded?.userId).toBe(userId);
  });

  it("returns null for an unknown id", async () => {
    expect(await loadSession(crypto.randomUUID())).toBeNull();
  });

  it("returns null for expired sessions", async () => {
    const [row] = await db
      .insert(sessions)
      .values({
        userId,
        expiresAt: new Date(Date.now() - 1000),
      })
      .returning();
    expect(await loadSession(row.id)).toBeNull();
  });

  it("deletes a session", async () => {
    const { id } = await createSession(userId);
    await deleteSession(id);
    expect(await loadSession(id)).toBeNull();
  });
});
```

- [ ] **Step 2: Run to see it fail**

Run: `bun test core/auth/sessions.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
// core/auth/sessions.ts
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/core/db";
import { sessions, type Session } from "@/core/db/schema";
import { env } from "@/core/env";

export const createSession = async (userId: string): Promise<Session> => {
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_SECONDS * 1000);
  const [row] = await db
    .insert(sessions)
    .values({ userId, expiresAt })
    .returning();
  return row;
};

export const loadSession = async (id: string): Promise<Session | null> => {
  const rows = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return rows[0] ?? null;
};

export const deleteSession = async (id: string): Promise<void> => {
  await db.delete(sessions).where(eq(sessions.id, id));
};
```

- [ ] **Step 4: Run tests**

Ensure Postgres is up and `.env` sourced. Run: `bun test core/auth/sessions.test.ts`
Expected: 4 passing.

- [ ] **Step 5: Commit**

```bash
git add core/auth/sessions.ts core/auth/sessions.test.ts
git commit -m "feat(auth): cookie-backed sessions (create/load/delete) with TTL"
```

---

## Task 11: GitHub OAuth — start, callback, sign-out

**Files:**
- Create: `core/auth/github.ts`, `app/api/auth/github/start/route.ts`, `app/api/auth/github/callback/route.ts`, `app/api/auth/signout/route.ts`

- [ ] **Step 1: OAuth helpers**

```ts
// core/auth/github.ts
import { z } from "zod";
import { env } from "@/core/env";

const TokenResponseSchema = z.object({
  access_token: z.string(),
  scope: z.string(),
  token_type: z.string(),
});

const GithubUserSchema = z.object({
  id: z.number(),
  login: z.string(),
  email: z.string().nullable().optional(),
});

export type GithubUser = z.infer<typeof GithubUserSchema>;

export const buildAuthorizeUrl = (state: string): string => {
  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: env.GITHUB_OAUTH_REDIRECT_URL,
    scope: "read:user public_repo",
    state,
    allow_signup: "true",
  });
  return `https://github.com/login/oauth/authorize?${params}`;
};

export const exchangeCodeForToken = async (code: string): Promise<string> => {
  const res = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: env.GITHUB_OAUTH_REDIRECT_URL,
    }),
  });
  if (!res.ok) throw new Error(`github token exchange failed: ${res.status}`);
  const json = await res.json();
  return TokenResponseSchema.parse(json).access_token;
};

export const fetchGithubUser = async (accessToken: string): Promise<GithubUser> => {
  const res = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) throw new Error(`github user fetch failed: ${res.status}`);
  return GithubUserSchema.parse(await res.json());
};
```

- [ ] **Step 2: Start route**

```ts
// app/api/auth/github/start/route.ts
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { buildAuthorizeUrl } from "@/core/auth/github";

export const GET = async () => {
  const state = randomBytes(16).toString("hex");
  const jar = await cookies();
  jar.set("oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10,
  });
  return NextResponse.redirect(buildAuthorizeUrl(state));
};
```

- [ ] **Step 3: Callback route**

```ts
// app/api/auth/github/callback/route.ts
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { createSession } from "@/core/auth/sessions";
import {
  exchangeCodeForToken,
  fetchGithubUser,
} from "@/core/auth/github";
import { encryptString } from "@/core/crypto";
import { db } from "@/core/db";
import { users } from "@/core/db/schema";
import { env } from "@/core/env";
import { logger } from "@/core/logger";

export const GET = async (req: NextRequest) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const jar = await cookies();
  const expectedState = jar.get("oauth_state")?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    logger.warn({ hasCode: !!code, stateMatch: state === expectedState }, "oauth callback rejected");
    return NextResponse.redirect(new URL("/", env.APP_URL));
  }
  jar.delete("oauth_state");

  const token = await exchangeCodeForToken(code);
  const ghUser = await fetchGithubUser(token);
  const encrypted = encryptString(token, env.ENCRYPTION_KEY);

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.githubId, ghUser.id))
    .limit(1);

  const user =
    existing[0] ??
    (await db
      .insert(users)
      .values({
        githubId: ghUser.id,
        githubLogin: ghUser.login,
        githubAccessToken: encrypted,
        email: ghUser.email ?? null,
      })
      .returning())[0];

  if (existing[0]) {
    await db
      .update(users)
      .set({ githubLogin: ghUser.login, githubAccessToken: encrypted })
      .where(eq(users.id, user.id));
  }

  const session = await createSession(user.id);
  jar.set("sid", session.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expiresAt,
  });

  return NextResponse.redirect(new URL(`/${user.locale}/new`, env.APP_URL));
};
```

- [ ] **Step 4: Sign-out route**

```ts
// app/api/auth/signout/route.ts
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { deleteSession } from "@/core/auth/sessions";
import { env } from "@/core/env";

export const POST = async () => {
  const jar = await cookies();
  const sid = jar.get("sid")?.value;
  if (sid) await deleteSession(sid);
  jar.delete("sid");
  return NextResponse.redirect(new URL("/", env.APP_URL));
};
```

- [ ] **Step 5: Build check**

Run: `bun run build`
Expected: build succeeds.

- [ ] **Step 6: Commit**

```bash
git add core/auth/github.ts app/api/auth
git commit -m "feat(auth): GitHub OAuth start/callback/signout with encrypted token at rest"
```

---

## Task 12: Auth request context

**Files:**
- Create: `core/auth/context.ts`

- [ ] **Step 1: Implement**

```ts
// core/auth/context.ts
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { loadSession } from "./sessions";
import { db } from "@/core/db";
import { users, type User } from "@/core/db/schema";

export const getCurrentUser = async (): Promise<User | null> => {
  const jar = await cookies();
  const sid = jar.get("sid")?.value;
  if (!sid) return null;
  const session = await loadSession(sid);
  if (!session) return null;
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);
  return rows[0] ?? null;
};

export const requireUser = async (): Promise<User> => {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  return user;
};
```

- [ ] **Step 2: Typecheck**

Run: `bunx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add core/auth/context.ts
git commit -m "feat(auth): getCurrentUser/requireUser helpers reading sid cookie"
```

---

## Task 13: GitHub repo listing

**Files:**
- Create: `core/github/api.ts`

- [ ] **Step 1: Implement**

```ts
// core/github/api.ts
import { z } from "zod";
import { decryptString } from "@/core/crypto";
import { env } from "@/core/env";

const RepoSchema = z.object({
  id: z.number(),
  name: z.string(),
  full_name: z.string(),
  owner: z.object({ login: z.string() }),
  description: z.string().nullable(),
  default_branch: z.string(),
  fork: z.boolean(),
  archived: z.boolean(),
  stargazers_count: z.number(),
});

export type GithubRepo = z.infer<typeof RepoSchema>;

export const listUserRepos = async (
  encryptedToken: string,
): Promise<GithubRepo[]> => {
  const token = decryptString(encryptedToken, env.ENCRYPTION_KEY);
  const out: GithubRepo[] = [];
  // first 100 repos, sorted by pushed; v1 doesn't paginate further
  const res = await fetch(
    "https://api.github.com/user/repos?per_page=100&sort=pushed&affiliation=owner",
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    },
  );
  if (!res.ok) throw new Error(`github repos fetch failed: ${res.status}`);
  const parsed = z.array(RepoSchema).parse(await res.json());
  for (const r of parsed) {
    if (!r.fork && !r.archived) out.push(r);
  }
  return out;
};
```

- [ ] **Step 2: Commit**

```bash
git add core/github/api.ts
git commit -m "feat(github): list authenticated user repos (owner, non-fork, non-archived)"
```

---

## Task 14: `/[locale]/new` repo picker

**Files:**
- Create: `app/[locale]/new/page.tsx`, `app/[locale]/new/repo-picker.tsx`

- [ ] **Step 1: Page (server component — auth + data load)**

```tsx
// app/[locale]/new/page.tsx
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/core/auth/context";
import { listUserRepos } from "@/core/github/api";
import { RepoPicker } from "./repo-picker";

export default async function NewJobPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}`);

  const repos = await listUserRepos(user.githubAccessToken);
  return <RepoPicker repos={repos} locale={locale} />;
}
```

- [ ] **Step 2: Client picker**

```tsx
// app/[locale]/new/repo-picker.tsx
"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { GithubRepo } from "@/core/github/api";

export const RepoPicker = ({
  repos,
  locale,
}: {
  repos: GithubRepo[];
  locale: string;
}) => {
  const t = useTranslations("new");
  const router = useRouter();
  const [filter, setFilter] = useState("");
  const [pending, start] = useTransition();

  const filtered = repos.filter((r) =>
    r.full_name.toLowerCase().includes(filter.toLowerCase()),
  );

  const create = (repo: GithubRepo) => {
    start(async () => {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner: repo.owner.login,
          name: repo.name,
          defaultBranch: repo.default_branch,
          locale,
        }),
      });
      if (!res.ok) {
        toast.error(`Failed: ${res.status}`);
        return;
      }
      const { id } = await res.json();
      router.push(`/${locale}/job/${id}`);
    });
  };

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-8">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <Input
        placeholder="filter…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      {filtered.length === 0 ? (
        <p className="text-slate-400">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((repo) => (
            <li key={repo.id}>
              <Card className="flex items-center justify-between gap-4 p-4">
                <div>
                  <div className="font-medium">{repo.full_name}</div>
                  {repo.description && (
                    <div className="text-sm text-slate-400">
                      {repo.description}
                    </div>
                  )}
                </div>
                <Button disabled={pending} onClick={() => create(repo)}>
                  {t("create")}
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
};
```

- [ ] **Step 3: Commit**

```bash
git add app/[locale]/new
git commit -m "feat(ui): /new repo picker (auth-gated, filterable, posts /api/jobs)"
```

---

## Task 15: Fake pipeline orchestrator — TDD

**Files:**
- Create: `core/jobs/types.ts`, `core/jobs/orchestrator.ts`, `core/jobs/orchestrator.test.ts`

- [ ] **Step 1: Shared types**

```ts
// core/jobs/types.ts
import type { JobError, JobStatus } from "@/core/db/schema";

export type StageName =
  | "analyze"
  | "gtm"
  | "compose"
  | "tts"
  | "render";

export type StageOk = { status: JobStatus };
export type StageErr = JobError;

export const STAGE_TO_STATUS: Record<StageName, JobStatus> = {
  analyze: "analyzing",
  gtm: "researching",
  compose: "composing",
  tts: "voicing",
  render: "rendering",
};
```

- [ ] **Step 2: Write the failing test**

```ts
// core/jobs/orchestrator.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { db } from "@/core/db";
import { jobs, users } from "@/core/db/schema";
import { runJob } from "./orchestrator";

let userId: string;
let jobId: string;

beforeAll(async () => {
  const [u] = await db
    .insert(users)
    .values({
      githubId: 999_999_002,
      githubLogin: "orchestrator-test-user",
      githubAccessToken: "encrypted-stub",
    })
    .returning();
  userId = u.id;
});

afterAll(async () => {
  await db.delete(users).where(eq(users.id, userId));
});

beforeEach(async () => {
  const [j] = await db
    .insert(jobs)
    .values({
      userId,
      repoOwner: "octocat",
      repoName: "hello-world",
      repoDefaultBranch: "main",
      locale: "en",
    })
    .returning();
  jobId = j.id;
});

describe("orchestrator (fake stages)", () => {
  it("walks the job through every stage to done", async () => {
    const result = await runJob(jobId, { stageDelayMs: 1 });
    expect(result.isOk()).toBe(true);

    const [row] = await db.select().from(jobs).where(eq(jobs.id, jobId));
    expect(row.status).toBe("done");
    expect(row.error).toBeNull();
  });

  it("records failure when a stage returns err", async () => {
    const result = await runJob(jobId, {
      stageDelayMs: 1,
      failAt: "compose",
    });
    expect(result.isErr()).toBe(true);

    const [row] = await db.select().from(jobs).where(eq(jobs.id, jobId));
    expect(row.status).toBe("failed");
    expect(row.error?.stage).toBe("compose");
  });
});
```

- [ ] **Step 3: Run to see it fail**

Run: `bun test core/jobs/orchestrator.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 4: Implement**

```ts
// core/jobs/orchestrator.ts
import { eq } from "drizzle-orm";
import { errAsync, okAsync, ResultAsync } from "neverthrow";
import { db } from "@/core/db";
import { jobEvents, jobs, type JobError } from "@/core/db/schema";
import { logger, withLogContext } from "@/core/logger";
import { STAGE_TO_STATUS, type StageName } from "./types";

const STAGE_ORDER: StageName[] = ["analyze", "gtm", "compose", "tts", "render"];

export type RunOptions = {
  stageDelayMs?: number;
  failAt?: StageName;
};

const advance = async (jobId: string, stage: StageName): Promise<void> => {
  await db
    .update(jobs)
    .set({ status: STAGE_TO_STATUS[stage], updatedAt: new Date() })
    .where(eq(jobs.id, jobId));
  await db
    .insert(jobEvents)
    .values({ jobId, stage, message: `entered ${stage}` });
};

const fakeStage = (
  stage: StageName,
  opts: RunOptions,
): ResultAsync<void, JobError> => {
  return ResultAsync.fromSafePromise(
    new Promise<void>((resolve) =>
      setTimeout(resolve, opts.stageDelayMs ?? 500),
    ),
  ).andThen(() => {
    if (opts.failAt === stage) {
      return errAsync<void, JobError>({
        stage,
        code: "FAKE_FAILURE",
        message: `forced failure at ${stage}`,
        retryable: false,
      });
    }
    return okAsync(undefined);
  });
};

export const runJob = (
  jobId: string,
  opts: RunOptions = {},
): ResultAsync<void, JobError> => {
  return ResultAsync.fromPromise(
    withLogContext({ jobId }, async () => {
      logger.info("job started");
      for (const stage of STAGE_ORDER) {
        await advance(jobId, stage);
        const r = await fakeStage(stage, opts);
        if (r.isErr()) {
          await db
            .update(jobs)
            .set({
              status: "failed",
              error: r.error,
              updatedAt: new Date(),
            })
            .where(eq(jobs.id, jobId));
          throw r.error;
        }
      }
      await db
        .update(jobs)
        .set({ status: "done", updatedAt: new Date() })
        .where(eq(jobs.id, jobId));
      logger.info("job done");
    }),
    (e) => e as JobError,
  );
};
```

- [ ] **Step 5: Run tests**

Run: `bun test core/jobs/orchestrator.test.ts`
Expected: 2 passing.

- [ ] **Step 6: Commit**

```bash
git add core/jobs
git commit -m "feat(jobs): fake pipeline orchestrator with neverthrow Result chaining"
```

---

## Task 16: Job creation API + read helper

**Files:**
- Create: `app/api/jobs/route.ts`, `core/jobs/create.ts`, `core/jobs/get.ts`

- [ ] **Step 1: Create helper**

```ts
// core/jobs/create.ts
import { db } from "@/core/db";
import { jobs, type Job } from "@/core/db/schema";

export const createJob = async (input: {
  userId: string;
  owner: string;
  name: string;
  defaultBranch: string | null;
  locale: string;
}): Promise<Job> => {
  const [row] = await db
    .insert(jobs)
    .values({
      userId: input.userId,
      repoOwner: input.owner,
      repoName: input.name,
      repoDefaultBranch: input.defaultBranch,
      locale: input.locale,
    })
    .returning();
  return row;
};
```

```ts
// core/jobs/get.ts
import { and, eq } from "drizzle-orm";
import { db } from "@/core/db";
import { jobs, type Job } from "@/core/db/schema";

export const getJobForUser = async (
  jobId: string,
  userId: string,
): Promise<Job | null> => {
  const rows = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, jobId), eq(jobs.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
};
```

- [ ] **Step 2: POST /api/jobs**

```ts
// app/api/jobs/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/core/auth/context";
import { createJob } from "@/core/jobs/create";
import { runJob } from "@/core/jobs/orchestrator";
import { logger } from "@/core/logger";

const BodySchema = z.object({
  owner: z.string().min(1),
  name: z.string().min(1),
  defaultBranch: z.string().nullable().optional(),
  locale: z.enum(["en", "fr"]),
});

export const POST = async (req: Request) => {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const body = BodySchema.safeParse(await req.json());
  if (!body.success)
    return NextResponse.json({ error: body.error.message }, { status: 400 });

  const job = await createJob({
    userId: user.id,
    owner: body.data.owner,
    name: body.data.name,
    defaultBranch: body.data.defaultBranch ?? null,
    locale: body.data.locale,
  });

  // fire-and-forget; orchestrator owns its own error handling
  runJob(job.id).then((r) => {
    if (r.isErr()) logger.error({ err: r.error }, "job failed");
  });

  return NextResponse.json({ id: job.id });
};
```

- [ ] **Step 3: Build**

Run: `bun run build`
Expected: succeeds.

- [ ] **Step 4: Commit**

```bash
git add app/api/jobs/route.ts core/jobs/create.ts core/jobs/get.ts
git commit -m "feat(jobs): POST /api/jobs creates a row and kicks off the orchestrator"
```

---

## Task 17: SSE job events endpoint

**Files:**
- Create: `app/api/jobs/[id]/events/route.ts`

- [ ] **Step 1: Implement (polling SSE for v1)**

```ts
// app/api/jobs/[id]/events/route.ts
import { type NextRequest } from "next/server";
import { getCurrentUser } from "@/core/auth/context";
import { getJobForUser } from "@/core/jobs/get";

const POLL_MS = 500;

export const GET = async (
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) => {
  const user = await getCurrentUser();
  if (!user) return new Response("unauthenticated", { status: 401 });
  const { id } = await ctx.params;
  const initial = await getJobForUser(id, user.id);
  if (!initial) return new Response("not found", { status: 404 });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enc = new TextEncoder();
      let last = "";
      const send = (data: unknown) => {
        const payload = JSON.stringify(data);
        if (payload === last) return;
        last = payload;
        controller.enqueue(enc.encode(`data: ${payload}\n\n`));
      };

      send(initial);

      while (true) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        const job = await getJobForUser(id, user.id);
        if (!job) {
          controller.close();
          return;
        }
        send(job);
        if (job.status === "done" || job.status === "failed") {
          controller.close();
          return;
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
};
```

- [ ] **Step 2: Commit**

```bash
git add app/api/jobs/[id]/events/route.ts
git commit -m "feat(jobs): SSE endpoint streaming job row updates until terminal status"
```

---

## Task 18: Job progress page (Zustand-backed client)

**Files:**
- Create: `app/[locale]/job/[id]/page.tsx`, `app/[locale]/job/[id]/job-stream.tsx`

- [ ] **Step 1: Server page (auth gate + initial fetch)**

```tsx
// app/[locale]/job/[id]/page.tsx
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/core/auth/context";
import { getJobForUser } from "@/core/jobs/get";
import { JobStream } from "./job-stream";

export default async function JobPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}`);
  const job = await getJobForUser(id, user.id);
  if (!job) notFound();
  return <JobStream initialJob={job} />;
}
```

- [ ] **Step 2: Client streaming view**

```tsx
// app/[locale]/job/[id]/job-stream.tsx
"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { create } from "zustand";
import { Card } from "@/components/ui/card";
import type { Job } from "@/core/db/schema";

type Store = {
  job: Job;
  setJob: (job: Job) => void;
};

const useJobStore = create<Store>((set) => ({
  job: null as unknown as Job,
  setJob: (job) => set({ job }),
}));

export const JobStream = ({ initialJob }: { initialJob: Job }) => {
  const t = useTranslations("job");
  const job = useJobStore((s) => s.job) ?? initialJob;
  const setJob = useJobStore((s) => s.setJob);

  // biome-ignore lint/correctness/useExhaustiveDependencies: initialJob is the boot value only
  useEffect(() => {
    setJob(initialJob);
    const es = new EventSource(`/api/jobs/${initialJob.id}/events`);
    es.onmessage = (e) => setJob(JSON.parse(e.data) as Job);
    es.onerror = () => es.close();
    return () => es.close();
  }, [initialJob.id]);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-8">
      <h1 className="text-2xl font-semibold tracking-tight">
        {job.repoOwner}/{job.repoName}
      </h1>
      <Card className="flex flex-col gap-2 p-4">
        <div className="text-sm uppercase tracking-wide text-slate-400">
          {t("status")}
        </div>
        <div className="font-mono">{job.status}</div>
        {job.error && (
          <div className="mt-2 rounded bg-red-950 p-3 text-sm text-red-200">
            <div className="font-medium">{job.error.stage}</div>
            <div>{job.error.message}</div>
          </div>
        )}
      </Card>
    </main>
  );
};
```

- [ ] **Step 3: Build**

Run: `bun run build`
Expected: succeeds.

- [ ] **Step 4: Commit**

```bash
git add app/[locale]/job
git commit -m "feat(ui): /job/[id] live progress with Zustand-backed SSE consumer"
```

---

## Task 19: End-to-end smoke run

**Files:** none (manual verification).

- [ ] **Step 1: Start Postgres + dev server**

Run:
```bash
docker compose up -d postgres
bun run dev
```

- [ ] **Step 2: Walk the flow**

In a browser:
1. Open http://localhost:3000 — landing page renders, "Sign in with GitHub" visible.
2. Click sign-in → GitHub authorize → redirected back to `/en/new`.
3. Repo picker shows your repos. Click "Generate video" on any repo.
4. Redirected to `/en/job/<uuid>`. Status text cycles `queued → analyzing → researching → composing → voicing → rendering → done` (with the fake 500ms-per-stage timing). Done within ~3s.

- [ ] **Step 3: Force a failure**

In a separate dev shell:
```bash
bun -e 'import("./core/jobs/orchestrator.ts").then(({ runJob }) => runJob(process.argv[1], { failAt: "compose", stageDelayMs: 100 }).then(r => console.log(r)))' <existing-job-id>
```
Expected: returns `Err`. UI for that job page shows the red error card with `compose` and "forced failure at compose".

- [ ] **Step 4: Commit a doc note (optional)**

If you spotted anything to fix, fix it inline; no commit needed for a clean walk-through.

---

## Task 20: Dockerfile for deploy

**Files:**
- Create: `Dockerfile`, `.dockerignore`

- [ ] **Step 1: Dockerfile (multi-stage, Bun + Node runtime)**

```dockerfile
# Dockerfile
FROM oven/bun:1.3 AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM oven/bun:1.3 AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run build

FROM node:24-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/node_modules/drizzle-kit ./node_modules/drizzle-kit
COPY --from=build /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=deps /app/node_modules/postgres ./node_modules/postgres
COPY --from=deps /app/node_modules/.bin/drizzle-kit ./node_modules/.bin/drizzle-kit
EXPOSE 3000
CMD ["sh", "-c", "node_modules/.bin/drizzle-kit migrate && node server.js"]
```

- [ ] **Step 2: `.dockerignore`**

```
node_modules
.next
.git
.env
.env.local
docs
*.md
tsconfig.tsbuildinfo
```

- [ ] **Step 3: Local build smoke**

Run: `docker build -t keynoter:local .`
Expected: image builds successfully.

- [ ] **Step 4: Commit**

```bash
git add Dockerfile .dockerignore
git commit -m "chore(deploy): multi-stage Dockerfile (Bun build, Node runtime, migrate on boot)"
```

---

## Done

After Task 20, the Foundations sub-project is complete:

- A user can sign in with GitHub, pick a repo, see a fake pipeline progress live, and see failures surface cleanly.
- All persistence is Drizzle + Postgres with typed JSONB columns ready for real pipeline outputs.
- Auth tokens are encrypted at rest; sessions live server-side; OAuth is hand-rolled and minimal.
- The orchestrator uses `ResultAsync` so each future real stage drops in as `(input) => ResultAsync<Output, JobError>`.
- The UI/i18n/shadcn baseline is wired so later sub-projects only add features, not plumbing.

Next sub-project: **Remotion scene library** (sub-project 2 in the spec). It's parallel-safe with this one and consumes hand-written `StoryboardSchema` fixtures.
