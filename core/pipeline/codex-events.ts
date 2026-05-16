import { z } from "zod";
import { logger } from "@/core/logger";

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
      const current =
        items.find((i) => !i.completed) ?? items[items.length - 1];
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

type ThreadLike = {
  runStreamed: (
    prompt: string,
    opts: {
      outputSchema: Record<string, unknown>;
      signal?: AbortSignal;
    },
  ) => Promise<{ events: AsyncIterable<unknown> }>;
  id?: string | null;
};

export const runCodexStage = async <T>(params: {
  thread: ThreadLike;
  prompt: string;
  schema: z.ZodType<T>;
  stageName: string;
  signal?: AbortSignal;
  onProgress?: ProgressFn;
}): Promise<T> => {
  const { thread, prompt, schema, stageName, signal, onProgress } = params;

  const jsonSchema = z.toJSONSchema(schema as z.ZodType, {
    target: "draft-2020-12",
    unrepresentable: "any",
  });

  const { events } = await thread.runStreamed(prompt, {
    outputSchema: jsonSchema as Record<string, unknown>,
    signal,
  });

  let lastAgentMessage = "";
  let turnFailed: string | null = null;
  const itemCounts: Record<string, number> = {};

  for await (const ev of events as AsyncIterable<
    { type: string } & Record<string, unknown>
  >) {
    const event = ev;
    if (event.type === "item.started" || event.type === "item.updated") {
      const item = event.item as { type: string } & Record<string, unknown>;
      if (event.type === "item.started") {
        itemCounts[item.type] = (itemCounts[item.type] ?? 0) + 1;
      }
      logger.debug(
        { stage: stageName, codexEvent: event.type, item },
        "codex item",
      );
      const label = labelForItem(item);
      if (label && onProgress) await onProgress(label);
    } else if (event.type === "item.completed") {
      const item = event.item as { type: string } & Record<string, unknown>;
      if (item.type === "command_execution") {
        logger.info(
          {
            stage: stageName,
            codexEvent: "command_execution",
            command: item.command,
            exitCode: item.exit_code,
            status: item.status,
            outputPreview: truncate(String(item.aggregated_output ?? ""), 400),
          },
          "codex ran command",
        );
      } else if (item.type === "web_search") {
        logger.info(
          { stage: stageName, codexEvent: "web_search", query: item.query },
          "codex web search",
        );
      } else if (item.type === "agent_message") {
        lastAgentMessage = String(item.text ?? "");
        logger.debug(
          {
            stage: stageName,
            codexEvent: "agent_message",
            length: lastAgentMessage.length,
          },
          "codex agent_message",
        );
      } else if (item.type === "reasoning") {
        logger.debug(
          { stage: stageName, codexEvent: "reasoning", text: item.text },
          "codex reasoning",
        );
      } else if (item.type === "todo_list") {
        logger.info(
          { stage: stageName, codexEvent: "todo_list", items: item.items },
          "codex plan",
        );
      } else if (item.type === "file_change") {
        logger.warn(
          {
            stage: stageName,
            codexEvent: "file_change",
            changes: item.changes,
          },
          "codex tried to change files (should not happen in outputSchema mode)",
        );
      } else if (item.type === "error") {
        logger.error(
          { stage: stageName, codexEvent: "error", message: item.message },
          "codex item error",
        );
      }
    } else if (event.type === "turn.failed") {
      turnFailed = JSON.stringify(event.error ?? event);
      logger.error(
        { stage: stageName, codexEvent: "turn.failed", error: event.error },
        "codex turn failed",
      );
    } else if (event.type === "error") {
      turnFailed = String(event.message ?? "unknown error");
      logger.error(
        { stage: stageName, codexEvent: "error", message: event.message },
        "codex stream error",
      );
    } else if (event.type === "turn.completed") {
      logger.info(
        {
          stage: stageName,
          codexEvent: "turn.completed",
          usage: event.usage,
          itemCounts,
          threadId: thread.id,
        },
        "codex turn completed",
      );
    }
  }

  if (turnFailed)
    throw new Error(`Codex turn failed (${stageName}): ${turnFailed}`);
  if (!lastAgentMessage)
    throw new Error(`Codex returned no agent_message (${stageName})`);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(lastAgentMessage);
  } catch (e) {
    logger.error(
      {
        stage: stageName,
        err: e instanceof Error ? e.message : String(e),
        rawPreview: truncate(lastAgentMessage, 500),
      },
      "codex: agent_message is not valid JSON",
    );
    throw new Error(`Codex returned non-JSON agent_message (${stageName})`);
  }

  const parsed = schema.safeParse(parsedJson);
  if (!parsed.success) {
    logger.error(
      {
        stage: stageName,
        issues: parsed.error.issues,
        rawPreview: truncate(lastAgentMessage, 500),
      },
      "codex: schema validation failed",
    );
    throw new Error(
      `Schema validation failed (${stageName}): ${parsed.error.message}`,
    );
  }
  return parsed.data;
};
