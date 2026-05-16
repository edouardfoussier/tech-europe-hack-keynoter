import { writeFile } from "node:fs/promises";
import { join } from "node:path";

// We write an AGENTS.md into the workspace before Codex starts. Codex
// auto-loads AGENTS.md from the CWD and all ancestor directories into its
// developer prompt, so this is the official supported way to inject
// instructions for the agent (cleaner than stuffing them into the prompt).
// Any AGENTS.md inside the cloned repo still takes precedence for files
// within its subtree.
//
// The workspace is per-job throwaway, so overwriting is harmless.

const SKILLS_DIR = process.env.REMOTION_SKILLS_DIR ?? "/app/codex-skills";

export const writeWorkspaceAgentsMd = async (workspaceDir: string) => {
  const content = `# Keynoter — Codex instructions

You are generating Remotion TSX scenes for a motion-design demo video.
Your final output is a JSON document matching the user's outputSchema —
NOT files written to disk. Read repo files only; do not execute, build,
or modify them.

## Speed is the priority

This task is well-scoped. Do not over-explore.

- Read at most ~20 source files: README, package.json, the entry point,
  and the top-level files under app/ pages/ components/ src/.
- DO NOT run shell commands beyond \`ls\`, \`find\`, \`cat\`/\`sed -n\` to
  read files, and \`rg\`/\`grep\` to search.
- DO NOT test runtimes (\`node -e\`, \`bun -e\`, \`python3\`, etc.). The
  generated TSX is not executed in this sandbox.
- DO NOT consult the Remotion skill files unless you are stuck on a
  specific animation technique. The hard rules below already cover
  everything you need for the common case. Skills live at
  ${SKILLS_DIR}/remotion/{SKILL.md,rules/<topic>.md} if you genuinely
  need a deep dive on audio, captions, fonts, etc.
- When you have read enough, generate the JSON immediately.

## Hard rules for every generated TSX file

1. Default-export a React component whose name matches the filename
   (without .tsx). Component takes no props.
2. Only these imports are allowed at the top of the file:
       import React from "react";
       import {
         AbsoluteFill, useCurrentFrame, interpolate, spring,
         useVideoConfig, Sequence, Series, Easing
       } from "remotion";
   Use whichever subset you need; import NOTHING else.
3. No relative or repo-internal imports. No Tailwind classes — inline
   styles only (style={{ ... }}).
4. 30 fps. durationInFrames must match scene length (e.g. 5s = 150).
5. Full 1920x1080 frame. AbsoluteFill is your friend.
6. Visual style: bold, modern motion design. Dark background (~#0b1020).
   Large typographic moments. Use spring/interpolate/Easing for
   entrances and exits.
7. Do NOT use useEffect, useState, Math.random at module scope, or
   anything non-deterministic. Render must be a pure function of frame.
8. NO unbundled assets: no \`staticFile()\`, no \`<Img>\`, no \`<Audio>\`,
   no fonts beyond system fonts. Inline SVG only for graphics.
9. Anchor each scene to something you actually read in the repo. Don't
   hallucinate features.

## Output discipline

When the user prompt specifies an outputSchema, return ONLY the JSON
document. No prose, no markdown fences, no explanation.
`;

  await writeFile(join(workspaceDir, "AGENTS.md"), content, "utf8");
};
