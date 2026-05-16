import { Codex } from "@openai/codex-sdk";
import { z } from "zod";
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
  onProgress?: ProgressFn;
}): Promise<Storyboard> => {
  const codex = new Codex();
  const thread = codex.startThread({
    workingDirectory: params.repoLocalPath,
    skipGitRepoCheck: true,
  });

  const jsonSchema = z.toJSONSchema(StoryboardSchema, {
    target: "draft-2020-12",
    unrepresentable: "any",
  });

  const { events } = await thread.runStreamed(buildAnalyzePrompt(params), {
    outputSchema: jsonSchema as Record<string, unknown>,
  });

  let lastAgentMessage = "";
  let turnFailed: string | null = null;

  for await (const event of events) {
    if (event.type === "item.started" || event.type === "item.updated") {
      const label = labelForItem(event.item as never);
      if (label && params.onProgress) {
        await params.onProgress(label);
      }
    } else if (event.type === "item.completed") {
      if (event.item.type === "agent_message") {
        lastAgentMessage = event.item.text;
      }
    } else if (event.type === "turn.failed") {
      turnFailed = JSON.stringify(event.error ?? event);
    } else if (event.type === "error") {
      turnFailed = event.message ?? "unknown error";
    }
  }

  if (turnFailed) {
    throw new Error(`Codex turn failed: ${turnFailed}`);
  }
  if (!lastAgentMessage) {
    throw new Error("Codex returned no agent_message");
  }

  const parsed = StoryboardSchema.safeParse(JSON.parse(lastAgentMessage));
  if (!parsed.success) {
    throw new Error(`Storyboard schema validation failed: ${parsed.error.message}`);
  }
  return parsed.data;
};
