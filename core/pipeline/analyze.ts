import type { Storyboard } from "@/core/types";
import { extractContent } from "./extract-content";
import { extractDesignSystem } from "./extract-design";
import { generateScene } from "./generate-scene";
import { planStoryboard } from "./plan-storyboard";

type ProgressFn = (message: string) => Promise<void> | void;

export type AnalyzeResult = {
  storyboard: Storyboard;
};

export const analyzeRepo = async (params: {
  repoUrl: string;
  repoLocalPath: string;
  workspaceDir: string;
  signal?: AbortSignal;
  onProgress?: ProgressFn;
  onSceneProgress?: (done: number, total: number) => Promise<void> | void;
}): Promise<AnalyzeResult> => {
  const { workspaceDir, signal, onProgress } = params;
  const log = async (m: string) => {
    if (onProgress) await onProgress(m);
  };

  await log("Extracting design system + content (parallel)…");
  const [design, content] = await Promise.all([
    extractDesignSystem({
      workspaceDir,
      signal,
      onProgress: (m) => log(`[design] ${m}`),
    }),
    extractContent({
      workspaceDir,
      signal,
      onProgress: (m) => log(`[content] ${m}`),
    }),
  ]);

  await log("Planning storyboard…");
  const plan = await planStoryboard({
    workspaceDir,
    design,
    content,
    signal,
    onProgress: (m) => log(`[plan] ${m}`),
  });

  await log(`Generating scenes (0/${plan.scenes.length})…`);

  let done = 0;
  const sceneResults = await Promise.all(
    plan.scenes.map(async (brief) => {
      const scene = await generateScene({
        workspaceDir,
        design,
        content,
        brief,
        signal,
        onProgress: (m) => log(`[${brief.id}] ${m}`),
      });
      done += 1;
      if (params.onSceneProgress)
        await params.onSceneProgress(done, plan.scenes.length);
      await log(`Generating scenes (${done}/${plan.scenes.length})…`);
      return scene;
    }),
  );

  return {
    storyboard: {
      projectTitle: plan.projectTitle,
      tagline: plan.tagline,
      musicMood: plan.musicMood,
      scenes: sceneResults,
    },
  };
};
