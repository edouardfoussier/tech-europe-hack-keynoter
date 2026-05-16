import {
  type ContentExtract,
  type DesignSystem,
  type GeneratedScene,
  GeneratedSceneSchema,
  type SceneBrief,
} from "@/core/types";
import { makeCodexThread } from "./codex";
import { runCodexStage } from "./codex-events";

type ProgressFn = (message: string) => Promise<void> | void;

const buildPrompt = (
  design: DesignSystem,
  content: ContentExtract,
  brief: SceneBrief,
) =>
  `Generate ONE Remotion scene as a self-contained TSX file.

Read AGENTS.md (in your CWD) for the hard rules and the browser-chrome
spec. Then generate the scene below. Do not read other repo files —
everything you need is in this prompt.

## Scene brief
- id: ${brief.id}
- filename: ${brief.filename}
- kind: ${brief.kind}
- durationInFrames: ${brief.durationInFrames} (at 30fps)

Instructions:
${brief.brief}

## Design tokens (inline these in your styles)
\`\`\`json
${JSON.stringify(design, null, 2)}
\`\`\`

## Extracted content (use the real copy)
\`\`\`json
${JSON.stringify(content, null, 2)}
\`\`\`

## Hard rules (repeat of AGENTS.md essentials)
- Default-export a React component named after the filename (no .tsx).
- Only imports: \`react\` and \`remotion\` (AbsoluteFill, useCurrentFrame,
  interpolate, spring, useVideoConfig, Sequence, Series, Easing).
- No relative imports, no Tailwind, no staticFile, no fonts, no images.
- Inline styles only. Inline SVG only for graphics.
- 1920x1080 frame. Pure function of frame — no useState/useEffect/randomness.
${
  brief.kind === "ui_demo"
    ? "- This is a ui_demo scene: wrap the recreated UI in the browser-chrome described in AGENTS.md (traffic lights + URL pill).\n"
    : ""
}

Return ONLY the JSON matching the outputSchema. tsx must be the full
file contents. No prose, no markdown fences.`;

export const generateScene = async (params: {
  workspaceDir: string;
  design: DesignSystem;
  content: ContentExtract;
  brief: SceneBrief;
  signal?: AbortSignal;
  onProgress?: ProgressFn;
}): Promise<GeneratedScene> => {
  const thread = makeCodexThread({
    workspaceDir: params.workspaceDir,
    reasoningEffort: "medium",
  });
  return runCodexStage({
    thread,
    prompt: buildPrompt(params.design, params.content, params.brief),
    schema: GeneratedSceneSchema,
    stageName: `generate-scene[${params.brief.id}]`,
    signal: params.signal,
    onProgress: params.onProgress,
  });
};
