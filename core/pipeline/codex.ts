import { Codex } from "@openai/codex-sdk";

type ReasoningEffort = "minimal" | "low" | "medium" | "high";

export type ThreadFactoryOptions = {
  workspaceDir: string;
  reasoningEffort?: ReasoningEffort;
};

const codex = new Codex();

export const makeCodexThread = (opts: ThreadFactoryOptions) => {
  const skillsDir = process.env.REMOTION_SKILLS_DIR ?? "/app/codex-skills";
  // codex CLI 0.130 rejects reasoning.effort="minimal" because the
  // image_gen tool is always-on and cannot be disabled via config.
  // Clamp minimal → low until codex exposes a way to drop image_gen.
  const requested = opts.reasoningEffort ?? "low";
  const effort: ReasoningEffort = requested === "minimal" ? "low" : requested;
  return codex.startThread({
    workingDirectory: opts.workspaceDir,
    skipGitRepoCheck: true,
    sandboxMode: "danger-full-access" as const,
    approvalPolicy: "never" as const,
    additionalDirectories: [skillsDir],
    modelReasoningEffort: effort,
  });
};
