import { Codex } from "@openai/codex-sdk";
import { z } from "zod";
import { logger } from "@/core/logger";
import { StoryboardSchema, type Storyboard } from "../types";
import { buildAnalyzePrompt } from "./prompt";

type ProgressFn = (message: string) => Promise<void> | void;

const truncate = (s: string, max = 120) =>
  s.length > max ? `${s.slice(0, max - 1)}…` : s;

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

const labelForItem = (
  item: { type: string } & Record<string, unknown>,
): string | null => {
  switch (item.type) {
    case "command_execution": {
      const cmd = oneLine(String(item.command ?? ""));
      return cmd ? `Running: ${truncate(cmd)}` : null;
    }
    case "web_search":
      return `Searching: ${truncate(oneLine(String(item.query ?? "")))}`;
    case "reasoning": {
      const text = oneLine(String(item.text ?? ""));
      return text ? `Thinking: ${truncate(text)}` : null;
    }
    case "todo_list": {
      const items = (item.items ?? []) as Array<{
        text: string;
        completed: boolean;
      }>;
      const current = items.find((i) => !i.completed) ?? items[items.length - 1];
      return current ? `Plan step: ${truncate(oneLine(current.text))}` : null;
    }
    case "file_change": {
      const changes = (item.changes ?? []) as Array<{
        path: string;
        kind: string;
      }>;
      if (changes.length === 0) return null;
      return `Editing ${changes[0].path}${changes.length > 1 ? ` (+${changes.length - 1} more)` : ""}`;
    }
    case "error":
      return `Codex error: ${truncate(oneLine(String(item.message ?? "")))}`;
    default:
      return null;
  }
};

export const analyzeRepo = async (params: {
  repoUrl: string;
  repoLocalPath: string;
  workspaceDir: string;
  onProgress?: ProgressFn;
  signal?: AbortSignal;
}): Promise<Storyboard> => {
  const codex = new Codex();

  // Remotion's official "Agent Skills" — markdown best-practices the agent
  // can consult while generating scenes. In Docker we bake them into
  // /app/codex-skills; locally we point at a sibling checkout if present.
  const skillsDir = process.env.REMOTION_SKILLS_DIR ?? "/app/codex-skills";

  const thread = codex.startThread({
    // CWD = workspaceDir (NOT the cloned source) so Codex auto-loads our
    // <workspaceDir>/AGENTS.md into its developer prompt. The source repo
    // sits at <workspaceDir>/source; tell Codex about it in the prompt.
    workingDirectory: params.workspaceDir,
    skipGitRepoCheck: true,
    // bigServer's kernel disables unprivileged userns, so Codex's default
    // bwrap sandbox can't open. The Docker container is already isolation.
    sandboxMode: "danger-full-access",
    approvalPolicy: "never",
    additionalDirectories: [skillsDir],
    // Task is well-scoped (read code, emit JSON) — we don't need deep
    // chain-of-thought. Cuts wall time substantially.
    modelReasoningEffort: "low",
  });

  const jsonSchema = z.toJSONSchema(StoryboardSchema, {
    target: "draft-2020-12",
    unrepresentable: "any",
  });

  logger.info({ repoUrl: params.repoUrl }, "codex: starting analysis");

  const { events } = await thread.runStreamed(buildAnalyzePrompt(params), {
    outputSchema: jsonSchema as Record<string, unknown>,
    signal: params.signal,
  });

  let lastAgentMessage = "";
  let turnFailed: string | null = null;
  const itemCounts: Record<string, number> = {};

  for await (const event of events) {
    if (event.type === "item.started") {
      const item = event.item as { type: string } & Record<string, unknown>;
      itemCounts[item.type] = (itemCounts[item.type] ?? 0) + 1;
      logger.debug({ codexEvent: "item.started", item }, "codex item started");
      const label = labelForItem(item);
      if (label && params.onProgress) await params.onProgress(label);
    } else if (event.type === "item.updated") {
      const item = event.item as { type: string } & Record<string, unknown>;
      logger.debug({ codexEvent: "item.updated", item }, "codex item updated");
      const label = labelForItem(item);
      if (label && params.onProgress) await params.onProgress(label);
    } else if (event.type === "item.completed") {
      const item = event.item;
      // log command output + reasoning summaries at info; agent_message body at debug
      if (item.type === "command_execution") {
        logger.info(
          {
            codexEvent: "command_execution",
            command: item.command,
            exitCode: item.exit_code,
            status: item.status,
            outputPreview: truncate(item.aggregated_output ?? "", 400),
          },
          "codex ran command",
        );
      } else if (item.type === "web_search") {
        logger.info({ codexEvent: "web_search", query: item.query }, "codex web search");
      } else if (item.type === "agent_message") {
        lastAgentMessage = item.text;
        logger.debug(
          { codexEvent: "agent_message", length: item.text.length },
          "codex agent_message",
        );
      } else if (item.type === "reasoning") {
        logger.debug({ codexEvent: "reasoning", text: item.text }, "codex reasoning");
      } else if (item.type === "todo_list") {
        logger.info({ codexEvent: "todo_list", items: item.items }, "codex plan");
      } else if (item.type === "file_change") {
        logger.warn(
          { codexEvent: "file_change", changes: item.changes },
          "codex tried to change files (should not happen in outputSchema mode)",
        );
      } else if (item.type === "error") {
        logger.error({ codexEvent: "error", message: item.message }, "codex item error");
      }
    } else if (event.type === "turn.failed") {
      turnFailed = JSON.stringify(event.error ?? event);
      logger.error({ codexEvent: "turn.failed", error: event.error }, "codex turn failed");
    } else if (event.type === "error") {
      turnFailed = event.message ?? "unknown error";
      logger.error({ codexEvent: "error", message: event.message }, "codex stream error");
    } else if (event.type === "turn.completed") {
      logger.info(
        { codexEvent: "turn.completed", usage: event.usage, itemCounts },
        "codex turn completed",
      );
    }
  }

  if (turnFailed) throw new Error(`Codex turn failed: ${turnFailed}`);
  if (!lastAgentMessage) throw new Error("Codex returned no agent_message");

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(lastAgentMessage);
  } catch (e) {
    logger.error(
      {
        err: e instanceof Error ? e.message : String(e),
        rawPreview: truncate(lastAgentMessage, 500),
      },
      "codex: agent_message is not valid JSON",
    );
    throw new Error("Codex returned non-JSON agent_message");
  }

  const parsed = StoryboardSchema.safeParse(parsedJson);
  if (!parsed.success) {
    logger.error(
      { issues: parsed.error.issues, rawPreview: truncate(lastAgentMessage, 500) },
      "codex: storyboard schema validation failed",
    );
    throw new Error(`Storyboard schema validation failed: ${parsed.error.message}`);
  }
  return parsed.data;
};
