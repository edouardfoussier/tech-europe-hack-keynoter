import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Storyboard } from "../types";

const writeStoryboardFiles = async (
  workspaceDir: string,
  storyboard: Storyboard,
): Promise<{ entryPath: string; outputPath: string; totalFrames: number }> => {
  const remotionDir = join(workspaceDir, "remotion");
  const scenesDir = join(remotionDir, "scenes");
  const outDir = join(workspaceDir, "out");
  await mkdir(scenesDir, { recursive: true });
  await mkdir(outDir, { recursive: true });

  for (const scene of storyboard.scenes) {
    await writeFile(join(scenesDir, scene.filename), scene.tsx);
  }

  const totalFrames = storyboard.scenes.reduce(
    (acc, s) => acc + s.durationInFrames,
    0,
  );

  const rootTsx = `// AUTO-GENERATED — do not edit by hand
import React from "react";
import { Composition, Series } from "remotion";
${storyboard.scenes
  .map(
    (s) =>
      `import ${s.filename.replace(/\.tsx$/, "")} from "./scenes/${s.filename.replace(/\.tsx$/, "")}";`,
  )
  .join("\n")}

const DemoVideo: React.FC = () => (
  <Series>
${storyboard.scenes
  .map(
    (s) =>
      `    <Series.Sequence durationInFrames={${s.durationInFrames}}>\n      <${s.filename.replace(/\.tsx$/, "")} />\n    </Series.Sequence>`,
  )
  .join("\n")}
  </Series>
);

export const RemotionRoot: React.FC = () => (
  <Composition
    id="DemoVideo"
    component={DemoVideo}
    durationInFrames={${totalFrames}}
    fps={30}
    width={1920}
    height={1080}
  />
);
`;
  await writeFile(join(remotionDir, "Root.tsx"), rootTsx);

  const entryTs = `import { registerRoot } from "remotion";
import { RemotionRoot } from "./Root";
registerRoot(RemotionRoot);
`;
  const entryPath = join(remotionDir, "index.ts");
  await writeFile(entryPath, entryTs);

  return {
    entryPath,
    outputPath: join(outDir, "demo.mp4"),
    totalFrames,
  };
};

const runRemotion = (entry: string, output: string, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("aborted"));
      return;
    }
    const child = spawn(
      "bunx",
      ["remotion", "render", entry, "DemoVideo", output],
      { stdio: ["ignore", "inherit", "inherit"] },
    );
    const onAbort = () => child.kill("SIGTERM");
    signal?.addEventListener("abort", onAbort, { once: true });
    child.on("error", (err) => {
      signal?.removeEventListener("abort", onAbort);
      reject(err);
    });
    child.on("exit", (code) => {
      signal?.removeEventListener("abort", onAbort);
      if (signal?.aborted) reject(new Error("aborted"));
      else if (code === 0) resolve();
      else reject(new Error(`remotion render exited with ${code}`));
    });
  });

export const renderVideo = async (params: {
  workspaceDir: string;
  storyboard: Storyboard;
  signal?: AbortSignal;
}): Promise<string> => {
  const { entryPath, outputPath } = await writeStoryboardFiles(
    params.workspaceDir,
    params.storyboard,
  );
  await runRemotion(entryPath, outputPath, params.signal);
  return outputPath;
};
