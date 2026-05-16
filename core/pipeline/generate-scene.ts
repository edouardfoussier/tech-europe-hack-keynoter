import {
  type ContentExtract,
  type DesignSystem,
  type GeneratedScene,
  GeneratedSceneSchema,
  type SceneBrief,
} from "@/core/types";
import type { AppBundle } from "./boot-and-capture";
import { makeCodexThread } from "./codex";
import { runCodexStage } from "./codex-events";

type ProgressFn = (message: string) => Promise<void> | void;

// Merge captured tokens (ground truth from the running app) over Codex-inferred
// ones. We keep Codex-inferred values for fields the capture doesn't produce
// (primaryForeground, accent, headingWeight, componentNotes).
const mergeDesign = (
  design: DesignSystem,
  bundle: AppBundle | null,
): DesignSystem => {
  if (!bundle) return design;
  const t = bundle.tokens;
  const primary = t.primary ?? design.primary;
  return {
    ...design,
    background: t.background,
    foreground: t.foreground,
    primary,
    fontFamilyBody: t.fontFamilyBody,
    fontFamilyHeading: t.fontFamilyHeading ?? t.fontFamilyBody,
    baseRadiusPx: t.borderRadiusPx,
  };
};

const buildFidelityBlock = (bundle: AppBundle | null): string => {
  if (!bundle || bundle.routes.length === 0) return "";
  const lines: string[] = [
    "",
    "## Fidelity references (from the live running app)",
    "",
    "The repo's actual UI was booted and captured. These tokens are GROUND",
    "TRUTH — they were sampled from real DOM computed styles, not inferred.",
    "Prefer them over anything in the design block above.",
    "",
    `- background: ${bundle.tokens.background}`,
    `- foreground: ${bundle.tokens.foreground}`,
    `- primary: ${bundle.tokens.primary ?? "(not detected)"}`,
    `- font body: ${bundle.tokens.fontFamilyBody}`,
    `- font heading: ${bundle.tokens.fontFamilyHeading ?? bundle.tokens.fontFamilyBody}`,
    `- border-radius: ${bundle.tokens.borderRadiusPx}px`,
    `- palette (use these hex values literally for highlights, accents, chart bars):`,
    ...bundle.tokens.palette.slice(0, 8).map((c) => `  - ${c}`),
    "",
    "Captured routes (screenshots saved to the workspace at the listed paths):",
    ...bundle.routes.map(
      (r) => `- ${r.path} → app-bundle/${r.screenshot} (title: "${r.title}")`,
    ),
    "",
    "Match the LOOK of the captured routes: same dark/light tone, same",
    "general layout language (e.g. centered hero with chips, language grid,",
    "card-based selectors). You cannot view the PNGs from this prompt, but",
    "they exist on disk if you need to spot-check.",
  ];
  return lines.join("\n");
};

const buildPrompt = (
  design: DesignSystem,
  content: ContentExtract,
  brief: SceneBrief,
  bundle: AppBundle | null,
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
${buildFidelityBlock(bundle)}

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
  appBundle?: AppBundle | null;
  signal?: AbortSignal;
  onProgress?: ProgressFn;
}): Promise<GeneratedScene> => {
  const thread = makeCodexThread({
    workspaceDir: params.workspaceDir,
    reasoningEffort: "medium",
  });
  const merged = mergeDesign(params.design, params.appBundle ?? null);
  return runCodexStage({
    thread,
    prompt: buildPrompt(
      merged,
      params.content,
      params.brief,
      params.appBundle ?? null,
    ),
    schema: GeneratedSceneSchema,
    stageName: `generate-scene[${params.brief.id}]`,
    signal: params.signal,
    onProgress: params.onProgress,
  });
};
