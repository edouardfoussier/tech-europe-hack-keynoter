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
  <a href="https://www.docker.com/"><img src="https://img.shields.io/badge/Docker-self--hosted-2496ED?logo=docker&logoColor=white" alt="Docker" /></a>
</p>

<p align="center">
  <em>&#x1F389; Built in 24h at the <a href="https://luma.com/paris-hackathon">{Tech: Europe} Paris AI Hackathon</a> &mdash; May 16, 2026</em>
</p>

---

## &#x1F3C6; Hackathon Project

Keynoter was built from scratch on **May 16, 2026** at the **{Tech: Europe} Paris AI Hackathon** in Hexa, Paris &mdash; a one-day competition with a 10k&euro;+ prize pool across cash, hardware, and credits.

The brief: ship something new, use at least one partner technology, and submit a public repo + 2-minute demo before 19:00. Keynoter was our answer &mdash; an automated pipeline that turns a GitHub repo into a launch-ready demo video.

**Partner tech used:**

- **OpenAI Codex Cloud** &mdash; reads the repo and drafts the narrative
- **fal** &mdash; generative media for scene visuals
- **Gradium** &mdash; realtime TTS for narration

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
- API keys for OpenAI (Codex Cloud + LLM calls) and FAL AI
- Postgres (local or hosted)
- Docker + Docker Compose for self-hosted deploys

### Setup

```bash
bun install
```

Create `.env.local`:

```
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
OPENAI_API_KEY=sk-...
FAL_KEY=...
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
| **AI** | OpenAI Codex Cloud, AI SDK v6 |
| **Images** | FAL AI |
| **Database** | Postgres + Drizzle ORM |
| **Styling** | Tailwind CSS v4, Base UI |
| **Hosting** | Self-hosted on a VPS (Docker Compose + Traefik) |
| **Tooling** | Biome, Zod, Pino, Zustand |

---

## Status

Hackathon prototype shipped on **2026-05-16**. The pipeline is wired end-to-end (script &rarr; TTS &rarr; Aurora &rarr; Remotion render) and we're iterating on quality post-event. See [`CLAUDE.md`](./CLAUDE.md) for working notes and architecture decisions.
