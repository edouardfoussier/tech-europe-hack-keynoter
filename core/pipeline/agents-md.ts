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

- Read at most ~25 source files. Prioritize, in this order:
  1. README, package.json
  2. The app's design tokens: \`app/globals.css\` (or equivalent),
     \`tailwind.config.{ts,js}\`, \`theme.*\`, \`design-tokens.*\`. These
     tell you the exact colors, fonts, and spacing the app uses.
  3. The 2-4 most visually important UI components (landing page,
     primary route, hero section, main shadcn primitives used).
  4. The main entry point + top-level routes for context.
- DO NOT run shell commands beyond \`ls\`, \`find\`, \`cat\`/\`sed -n\` to
  read files, and \`rg\`/\`grep\` to search.
- DO NOT test runtimes (\`node -e\`, \`bun -e\`, \`python3\`, \`perl\`,
  etc.). The generated TSX is not executed in this sandbox.
- DO NOT consult the Remotion skill files unless you are stuck on a
  specific animation technique. The hard rules below already cover
  everything you need for the common case. Skills live at
  ${SKILLS_DIR}/remotion/{SKILL.md,rules/<topic>.md}.
- When you have read enough, generate the JSON immediately.

## Visual fidelity to the real product

The whole point of this video is "it looks like my app." Treat the
real components as the design reference:

- **Reuse the exact colors.** Read the project's CSS variables /
  Tailwind theme — pluck the actual hex/oklch values for background,
  foreground, primary, accent, border, etc. Inline them in your
  scene styles. Do not invent a palette.
- **Reuse the exact typography.** If the app uses Geist / Inter /
  custom fonts, fall back to a system font with the same character
  (sans-serif weight 500/600 for headings). Match the weight and
  size feel of the real components.
- **Reuse the exact layout.** When recreating a screen, mirror the
  real component's structure — same arrangement of header / sidebar /
  cards / buttons, same spacing scale, same radii. Read the actual
  JSX of the component you're recreating and translate its className
  hints into matching inline styles.
- **Reuse the actual copy.** Pull headings, button labels, taglines,
  and feature names from the real i18n messages / component text.
  Don't paraphrase.

You are NOT importing the user's components (the generated TSX is
self-contained — only react + remotion imports). You are doing a
high-fidelity stylized reproduction, anchored to the actual code.

## UI/demo scenes: browser chrome wrapper

Any scene that shows the product UI (the \`ui_demo\` style scene) MUST
be framed inside a fake browser/window chrome:

- A horizontal top bar (~48px tall) with three traffic-light dots
  on the left (red #ff5f57, yellow #febc2e, green #28c840), and a
  pill-shaped URL bar centered or right of the dots showing the
  app URL (either the GitHub URL or a derived live URL like
  https://<owner>.<project>.app).
- The recreated UI fills the area below the bar.
- The whole chrome has a subtle border (#1f2937 or matching the
  app's border token) and a slight inner shadow.
- Animate the chrome entering as one unit (slight scale-in or
  fade-up). Then animate elements INSIDE the chrome separately
  (cursor moving, content fading in, etc.) for the demo beat.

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
6. Visual style: bold, modern motion design. Default background ~#0b1020
   if the app doesn't have a strong dark theme; otherwise reuse the
   app's actual background token.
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
