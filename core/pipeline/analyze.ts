import { Codex } from "@openai/codex-sdk";
import { z } from "zod";
import { StoryboardSchema, type Storyboard } from "../types";
import { buildAnalyzePrompt } from "./prompt";

export const analyzeRepo = async (params: {
  repoUrl: string;
  repoLocalPath: string;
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

  const turn = await thread.run(buildAnalyzePrompt(params), {
    outputSchema: jsonSchema as Record<string, unknown>,
  });

  if (!turn.finalResponse) {
    throw new Error("Codex returned no finalResponse");
  }

  const parsed = StoryboardSchema.safeParse(JSON.parse(turn.finalResponse));
  if (!parsed.success) {
    throw new Error(`Storyboard schema validation failed: ${parsed.error.message}`);
  }

  return parsed.data;
};
