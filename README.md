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

<p align="center">
  <img src="public/demo.gif" alt="Keynoter demo" width="720" />
</p>

---

## Hackathon Project

Keynoter was built from scratch on **May 16, 2026** at the **{Tech: Europe} Paris AI Hackathon** in Hexa, Paris &mdash; a one-day competition with a 10k&euro;+ prize pool across cash, hardware, and credits.

The brief: ship something new, use at least one partner technology, and submit a public repo + 2-minute demo before 19:00. Keynoter was our answer &mdash; an automated pipeline that turns a GitHub repo into a launch-ready demo video.

**Partner tech used:**

- **OpenAI Codex Cloud** &mdash; reads the repo and drafts the narrative
- **fal** &mdash; generative media for scene visuals
- **Gradium** &mdash; realtime TTS for narration

---

## How it works

> **Drop in a repo, an avatar photo, and a voice sample** &rarr; **Agents deeply read the code & frame the GTM angle** &rarr; **Gradium clones the voice, fal animates the avatar** &rarr; **Remotion renders the keynote**

You give Keynoter three things: a GitHub repo link, an image of the presenter, and a short voice sample. From there it's hands-off — Codex Cloud reads the code in depth, a GTM agent positions the problem and pulls the metrics that matter, Gradium clones the voice from your sample to narrate the script, fal animates the avatar lip-synced to that narration, and Remotion stitches it all into a finished motion-designed video.

---

## Pipeline

### &#x1F4E5; Inputs

Three things from the user: a **GitHub repo URL**, an **avatar image** of the presenter, and a **voice sample** (a few seconds is enough). Everything downstream is automatic.

### &#x1F50D; Deep Repo Analysis

A Codex Cloud job clones the repo and reads it in depth — not just the README. It maps the architecture, identifies the actual differentiators, and drafts the narrative beats worth talking about.

### &#x1F4C8; GTM Agent

A second agent frames the problem the project solves and pulls external signal — stars, forks, contributors, package downloads, benchmarks, comparable projects, market context. Goal: a pitch with real numbers, not filler.

### &#x1F5E3; Voice Cloning with Gradium

The user's voice sample is sent to Gradium to clone their voice, then the storyboard script is narrated in that voice. Realtime TTS so iteration is cheap.

### &#x1F464; Avatar Animation with fal

The avatar image is animated and lip-synced to the Gradium narration via fal's generative media models — turning a still photo and an audio track into a talking presenter.

### &#x1F3AC; Remotion Render

Scenes are programmatic Remotion compositions: intro, problem, solution, key features, metrics highlight, CTA — with the animated avatar layered in. Rendered server-side, delivered as a downloadable MP4 ready for a launch tweet, a fundraising deck, or a docs hero.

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

---

## Experiments

The [`experiments/`](./experiments) folder is the **standalone lab** we built alongside Keynoter during the hackathon to de-risk the voice + avatar stack — a 3-way TTS playground (SLNG / Gradium / fal Lux), a lipsync comparator (OmniHuman / Aurora / VEED Fabric), a 4-way photo animation comparator (Kling family + Hailuo), and a CLI stress-test that's how we found the Aurora ~58s silent-truncation cap. Not required to run Keynoter — see its [README](./experiments/README.md) for the findings that fed back into the main app.

---

## Built by

- **[Léopold Tripot](https://github.com/LeopoldTr)** &mdash; repo analysis, Codex Cloud pipeline, storyboard composer, Remotion scene library, self-hosted infra (Docker / Traefik).
- **[Édouard Foussier](https://github.com/edouardfoussier)** &mdash; voice cloning + TTS (Gradium), avatar lipsync (fal Aurora), Tavily sponsor research, multilingual script generation, editorial design system, `experiments/` lab + Aurora stress-testing, post-hack live Q&A spike with Anam.

In 24 hours at [{Tech: Europe} Paris AI Hackathon](https://luma.com/paris-hack), May 16 2026.
