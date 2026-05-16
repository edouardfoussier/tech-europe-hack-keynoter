import { type DesignSystem, DesignSystemSchema } from "@/core/types";
import { makeCodexThread } from "./codex";
import { runCodexStage } from "./codex-events";

type ProgressFn = (message: string) => Promise<void> | void;

const prompt = `Extract the project's design system from the cloned repo at CWD.

Read ONLY these files (skip any that don't exist):
- app/globals.css (or src/app/globals.css, src/styles/globals.css)
- tailwind.config.ts / tailwind.config.js / tailwind.config.mjs
- The 2-3 most-imported components under components/ or src/components/
  (heuristic: shadcn primitives + the most-imported file)

Pull the literal hex/oklch/hsl values from CSS variables / theme tokens.
Do not invent. If a token is missing, pick a sensible default consistent
with the rest of the palette.

Return ONLY the JSON document matching the user's outputSchema. No prose,
no markdown fences.`;

export const extractDesignSystem = async (params: {
  workspaceDir: string;
  signal?: AbortSignal;
  onProgress?: ProgressFn;
}): Promise<DesignSystem> => {
  const thread = makeCodexThread({
    workspaceDir: params.workspaceDir,
    reasoningEffort: "minimal",
  });
  return runCodexStage({
    thread,
    prompt,
    schema: DesignSystemSchema,
    stageName: "extract-design",
    signal: params.signal,
    onProgress: params.onProgress,
  });
};
