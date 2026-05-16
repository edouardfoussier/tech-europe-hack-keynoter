<h1 align="center">Keynoter</h1>

<p align="center">
  <strong>Turn any GitHub repo into a motion-designed demo video.</strong><br/>
  Point Keynoter at a project — get back a polished keynote that explains what it does and why it matters.
</p>

<p align="center">
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-black?logo=next.js" alt="Next.js" /></a>
  <a href="https://www.remotion.dev/"><img src="https://img.shields.io/badge/Remotion-4-ff4f64?logo=remotion&logoColor=white" alt="Remotion" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://openai.com/"><img src="https://img.shields.io/badge/OpenAI-Codex-412991?logo=openai&logoColor=white" alt="OpenAI" /></a>
  <a href="https://vercel.com/"><img src="https://img.shields.io/badge/Vercel-Fluid-black?logo=vercel" alt="Vercel" /></a>
</p>

---

## How it works

> **Pick a repo** &rarr; **Agents read it & gather signal** &rarr; **Storyboard composes scenes** &rarr; **Remotion renders the video**

You sign in with GitHub and pick a repository. Keynoter takes it from there — analyzing the code, pulling real GTM metrics, drafting a narrative, and rendering the whole thing as a motion-design keynote. No manual scripting, no slide decks, no After Effects.

---

## Pipeline

### &#x1F50D; Codex Cloud Analysis

A Codex Cloud job clones the repo, reads the code, and figures out what the project actually does. It surfaces key features, architectural highlights, and the beats worth talking about — the substance the video will be built on.

### &#x1F4C8; GTM Agent

A separate agent gathers external signal: GitHub stars, forks, contributors, npm/PyPI downloads, benchmark numbers, comparable projects, market framing. Goal: extract the metrics that make a demo memorable instead of generic.

### &#x1F39E; Storyboard Composition

Analysis + metrics flow into a structured scene plan: intro, problem, solution, key features, metrics highlight, CTA. The scene plan is the contract — both the agent side and the render side can be swapped independently.

### &#x1F3AC; Remotion Render

Scenes are programmatic Remotion compositions. Rendered server-side, delivered as a downloadable MP4 ready to drop in a launch tweet, a fundraising deck, or a docs hero.

---

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) 1.0+ (or Node 20.9+)
- A GitHub OAuth app
- API keys for the LLM providers you want to route through (via [Vercel AI Gateway](https://vercel.com/docs/ai-gateway))
- Postgres (Neon via Vercel Marketplace works out of the box)

### Setup

```bash
bun install
```

Create `.env.local`:

```
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
AI_GATEWAY_API_KEY=...
DATABASE_URL=postgres://...
```

### Run

```bash
bun run dev          # Next.js (Turbopack)
bun run remotion     # Remotion Studio for composition editing
bun run db:migrate   # Apply Drizzle migrations
bun run lint         # Biome
```

---

## Tech Stack

| | |
|---|---|
| **Framework** | Next.js 16 (App Router), React 19 |
| **Video** | Remotion 4 (Player + server render) |
| **AI** | OpenAI Codex Cloud, AI SDK v6, Vercel AI Gateway |
| **Images** | FAL AI |
| **Database** | Postgres + Drizzle ORM |
| **Styling** | Tailwind CSS v4, Base UI |
| **Hosting** | Vercel (Fluid Compute) |
| **Tooling** | Biome, Zod, Pino, Zustand |

---

## Status

Early prototype — the pipeline is wired end-to-end (script &rarr; TTS &rarr; Aurora &rarr; Remotion render) and we're iterating on quality. See [`CLAUDE.md`](./CLAUDE.md) for working notes and architecture decisions.
