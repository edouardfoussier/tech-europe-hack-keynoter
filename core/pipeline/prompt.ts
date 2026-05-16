export const buildAnalyzePrompt = (params: {
  repoUrl: string;
  repoLocalPath: string;
}) => `You are generating a ~60-90 second motion-design demo video for a GitHub project, using Remotion.

The repo lives at: ${params.repoLocalPath}
Public URL: ${params.repoUrl}

Reference material:
- The Remotion Agent Skills are available at /app/codex-skills/remotion. ALWAYS read /app/codex-skills/remotion/SKILL.md first for Remotion conventions. When you need depth on a specific topic (audio, captions, easing, fonts, etc.), consult /app/codex-skills/remotion/rules/<topic>.md.

Your job:
1. Read the Remotion skill at /app/codex-skills/remotion/SKILL.md so your generated TSX follows Remotion's official patterns (timing via useCurrentFrame + interpolate, easing curves, springs, AbsoluteFill layouts).
2. Read the repo at ${params.repoLocalPath}. Focus on: README, package.json, the main entry point, and the top-level UI files (app/, pages/, components/, src/). Skim widely but cite specifics in the scenes.
3. Produce a JSON document matching the provided outputSchema. The document describes an ordered list of Remotion scenes (TSX files) that together render the demo.

HARD RULES for every generated TSX file:
- Default-export a React component whose name matches the filename without ".tsx".
- The component takes no props.
- Only these imports are allowed at the top of the file:
    import React from "react";
    import { AbsoluteFill, useCurrentFrame, interpolate, spring, useVideoConfig, Sequence } from "remotion";
  Pick whichever subset of Remotion primitives you need; do not import anything else.
- NO relative imports. NO imports from the analyzed repo. NO Tailwind classes. Use inline styles only (style={{ ... }}).
- 30 fps. durationInFrames must match scene length (e.g. 5s = 150 frames).
- Use the full 1920x1080 frame. AbsoluteFill is your friend.
- Visual style: bold, modern, motion-designed. Dark background (something like #0b1020). Large typographic moments. Use spring/interpolate for entrances. Don't use raster images. Inline SVG is OK for simple icons.

SCENE STRUCTURE (recommended):
1. HOOK (~4-6s): project title + tagline.
2. PROBLEM or CONTEXT (~8-12s): a single big statement of what pain this project solves.
3. UI/CODE BEAT (~12-18s): a stylized impression of the product — recreate one key screen as inline-styled JSX OR show an animated code/feature beat. Be specific to THIS repo, not generic.
4. FEATURE HIGHLIGHTS (~6-10s each, up to 2 scenes): named features pulled from the actual code.
5. CTA (~4-6s): the repo URL big on screen.

DON'T:
- Use \`useEffect\`, \`useState\`, \`Math.random\` at module scope, or anything non-deterministic.
- Reference unbundled assets (no \`staticFile()\`, no \`<Img>\`, no fonts beyond system).
- Hallucinate product features that aren't in the code. Anchor each scene to something you actually read.

Return the JSON. No prose, no markdown — only the structured output.`;
