# Codex → Remotion prototype

Validates the core Keynoter thesis: can Codex read a real repo and emit Remotion TSX that renders into a credible demo video?

## Run

```bash
# 1. Generate scenes from a target repo
bun prototype/generate.ts /Users/leopoldtripot/Code/parley https://github.com/hackathon-tech-europe-parley/parley

# 2. Render
bash prototype/render.sh
# → prototype/out/demo.mp4
```

## What it does

1. Calls Codex SDK with `workingDirectory` set to the target repo so the agent can read files.
2. Asks for a structured `PrototypeOutput` (project title, tagline, ordered scenes).
3. Each scene is a self-contained Remotion TSX file — only imports from `react` and `remotion`, no internal refs, no external assets.
4. Writes scenes to `generated/scenes/`, generates a `Root.tsx` that composes them via `Series`, and an `index.ts` Remotion entry.
5. `bunx remotion render` produces the mp4.

## Iterating

Two knobs to tune until output looks right:
- `prototype/prompt.ts` — visual style guidance, scene structure, hard rules.
- `prototype/schema.ts` — output contract (durations, filename format, scene constraints).

## Why this matters

If the rendered video looks like a real demo of the target repo, the Keynoter v1 pipeline is feasible. If it looks generic or hallucinated, we know what to constrain before building the production pipeline.
