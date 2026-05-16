import {
  type ContentExtract,
  type DesignSystem,
  type ScenePlan,
  ScenePlanSchema,
} from "@/core/types";
import { makeCodexThread } from "./codex";
import { runCodexStage } from "./codex-events";

type ProgressFn = (message: string) => Promise<void> | void;

const buildPrompt = (design: DesignSystem, content: ContentExtract) =>
  `Plan a 60-second motion-design demo video as 3-8 scene briefs.

You already have everything you need — DO NOT read repo files.

## Extracted content
\`\`\`json
${JSON.stringify(content, null, 2)}
\`\`\`

## Design system
\`\`\`json
${JSON.stringify(design, null, 2)}
\`\`\`

## Required structure
- First scene: kind="hook" — title + tagline, brand-forward.
- At least one scene: kind="ui_demo" — a stylized recreation of a real
  product screen inside the browser-chrome wrapper (see AGENTS.md).
- 1-2 scenes: kind="feature_highlight" — anchored to specific features
  from the extracted content (use the actual feature names + copy).
- Optional: kind="problem" or kind="metric" if appropriate.
- Last scene: kind="cta" — clear next step.

## For each scene brief
- id: kebab-case
- filename: PascalCase .tsx
- kind: one of the allowed values
- durationInFrames: at 30fps. Total across ALL scenes MUST equal exactly 1800
  (60 seconds @ 30fps). Distribute that budget across the scenes you pick.
  Hard cap — the downstream lipsync model rejects audio longer than 60s.
- brief: A concrete instruction set the scene generator will follow.
  Reference exact copy from the content extract, exact tokens from the
  design system, and the specific feature/screen this scene anchors to.
  Be specific about what animates and how.

## Narration (single continuous voiceover)
Also produce a \`narration\` field: a first-person voiceover script for the
**entire** video, spoken in one continuous take by the project's maker.
- Length target: ~150 words (≈ 60s at 2.5 words/sec). HARD CAP at 170
  words — TTS pacing varies and the downstream lipsync model rejects
  audio longer than 60s. Err on the shorter side.
- Tone: conversational, slightly punchy, like a founder pitching live —
  not a corporate voiceover. Short sentences. No "we are delighted to" /
  "today we are excited" fluff.
- Structure: hook (problem the project solves) → what it is →
  the key feature(s) shown in the scenes → outcome / why it matters → CTA.
- Anchor to the same content + feature names you used in the scene briefs.
- One continuous paragraph. NO scene labels, NO stage directions, NO
  bracketed annotations. Just the spoken words, end-to-end.

Return ONLY the JSON matching the outputSchema. No prose.`;

export const planStoryboard = async (params: {
  workspaceDir: string;
  design: DesignSystem;
  content: ContentExtract;
  signal?: AbortSignal;
  onProgress?: ProgressFn;
}): Promise<ScenePlan> => {
  const thread = makeCodexThread({
    workspaceDir: params.workspaceDir,
    reasoningEffort: "low",
  });
  return runCodexStage({
    thread,
    prompt: buildPrompt(params.design, params.content),
    schema: ScenePlanSchema,
    stageName: "plan-storyboard",
    signal: params.signal,
    onProgress: params.onProgress,
  });
};
