import { Codex } from "@openai/codex-sdk";

type ReasoningEffort = "minimal" | "low" | "medium" | "high";

export type ThreadFactoryOptions = {
  workspaceDir: string;
  reasoningEffort?: ReasoningEffort;
};

const codex = new Codex();

export const makeCodexThread = (opts: ThreadFactoryOptions) => {
  const skillsDir = process.env.REMOTION_SKILLS_DIR ?? "/app/codex-skills";
  return codex.startThread({
    workingDirectory: opts.workspaceDir,
    skipGitRepoCheck: true,
    sandboxMode: "danger-full-access" as const,
    approvalPolicy: "never" as const,
    additionalDirectories: [skillsDir],
    modelReasoningEffort: (opts.reasoningEffort ?? "low") as ReasoningEffort,
  });
};
