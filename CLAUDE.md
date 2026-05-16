# Keynoter — Claude working notes

## What this project is

Keynoter generates demo videos for GitHub projects. A user signs in with GitHub, picks a repo, and Keynoter produces a motion-designed video explaining the project — backed by real GTM metrics so the presentation actually highlights impact.

## End-to-end flow

1. **GitHub OAuth** — user authenticates, we get repo access scope.
2. **Repo selection** — user adds one of their repos.
3. **Codex Cloud analysis** — dispatched to read the repo, summarize what it does, identify key features, surface architectural highlights, draft narrative beats.
4. **GTM agent** — gathers external signal: GitHub stars/forks/contributors, npm/PyPI downloads if applicable, benchmark numbers from the repo, comparable projects, market framing. Goal: extract the metrics that make a demo memorable.
5. **Storyboard composition** — analysis + metrics → structured scene plan (intro, problem, solution, key features, metrics highlight, CTA).
6. **Remotion render** — scene plan drives Remotion compositions; rendered server-side.
7. **Delivery** — user gets the video to download / share.

## Architecture (planned)

- **Frontend**: Next.js App Router on Vercel
- **Auth**: GitHub OAuth (NextAuth or similar)
- **Analysis worker**: Codex Cloud job, triggered from a Vercel function
- **GTM agent**: separate agent (model TBD) with web/search + GitHub API tools
- **Video**: Remotion — compositions live in `remotion/`, rendered via Remotion Lambda or a Vercel-hosted render endpoint
- **Storage**: TBD — likely Vercel Blob for rendered videos, a Marketplace Postgres (Neon) for project/job state

## Conventions

- Default to Vercel-native: Fluid Compute functions, AI Gateway for any LLM calls, Vercel Blob for video output.
- Prefer `"provider/model"` strings via AI Gateway over provider-specific SDKs.
- Keep the scene-plan schema as the contract between analysis and rendering — both sides should be replaceable.

## Open questions

- Which model/provider runs the GTM agent (Claude vs others via Gateway)?
- Lambda render vs in-Vercel render — depends on video length and concurrency targets.
- How much user editing of the storyboard before render? (v1: none; v2: tweak scenes/copy.)
