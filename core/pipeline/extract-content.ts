import { type ContentExtract, ContentExtractSchema } from "@/core/types";
import { makeCodexThread } from "./codex";
import { runCodexStage } from "./codex-events";

type ProgressFn = (message: string) => Promise<void> | void;

const prompt = `Extract the project's user-facing copy and feature list
from the cloned repo at CWD.

Read these files (skip any that don't exist):
- README.md (hero / first ~100 lines)
- package.json ("description" field)
- messages/*.json or locales/*/*.json (next-intl / i18n catalogs — prefer English)
- app/page.tsx (or src/app/page.tsx) — the landing route
- Up to 2 other top-level routes if features aren't obvious yet

Pull verbatim copy:
- projectName: the canonical product name
- tagline: a one-line description
- heroText: the main hero headline if present, else null
- features: 2-6 concrete features with their actual names and descriptions
- ctaText: the primary call-to-action button label
- screens: up to 5 named screens / sections of the product

Do NOT paraphrase. Quote the real copy.

Return ONLY the JSON document matching the user's outputSchema. No prose,
no markdown fences.`;

export const extractContent = async (params: {
  workspaceDir: string;
  signal?: AbortSignal;
  onProgress?: ProgressFn;
}): Promise<ContentExtract> => {
  const thread = makeCodexThread({
    workspaceDir: params.workspaceDir,
    reasoningEffort: "minimal",
  });
  return runCodexStage({
    thread,
    prompt,
    schema: ContentExtractSchema,
    stageName: "extract-content",
    signal: params.signal,
    onProgress: params.onProgress,
  });
};
