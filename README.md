# Keynoter

Generate demo videos for GitHub projects, automatically.

Point Keynoter at a repo and get back a polished motion-design video that explains what the project does and surfaces the metrics that make it land.

## How it works

1. **Sign in with GitHub** and pick a repository.
2. **Codex Cloud analyzes the repo** — reads the code, infers what it does, and drafts a narrative.
3. **A GTM agent gathers impact metrics** (stars, usage, benchmarks, market context) so the presentation has real signal, not filler.
4. **Remotion renders the video** — programmatic motion design driven by the analysis + metrics.
5. **Download / share** the final demo.

## Stack

- **Auth & source**: GitHub OAuth
- **Repo analysis**: Codex Cloud
- **GTM / metrics agent**: TBD
- **Video rendering**: [Remotion](https://www.remotion.dev/)
- **Hosting**: Vercel

## Status

Early prototype. See `CLAUDE.md` for working notes and architecture decisions.
