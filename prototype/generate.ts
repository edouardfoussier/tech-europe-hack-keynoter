// Generates Remotion TSX scenes for a target repo using the Codex SDK.
//
// Usage:
//   bun prototype/generate.ts <repo-local-path> <repo-url>
//
// Outputs:
//   prototype/generated/scenes/*.tsx
//   prototype/generated/Root.tsx
//   prototype/generated/manifest.json

import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Codex } from "@openai/codex-sdk";
import { z } from "zod";
import { buildPrompt } from "./prompt";
import { PrototypeOutputSchema } from "./schema";

const OUT_DIR = join(import.meta.dir, "generated");
const SCENES_DIR = join(OUT_DIR, "scenes");

const repoPath = process.argv[2];
const repoUrl = process.argv[3];

if (!repoPath || !repoUrl) {
  console.error(
    "Usage: bun prototype/generate.ts <repo-local-path> <repo-url>",
  );
  process.exit(1);
}

await rm(OUT_DIR, { recursive: true, force: true });
await mkdir(SCENES_DIR, { recursive: true });

const codex = new Codex();
const thread = codex.startThread({
  workingDirectory: repoPath,
  skipGitRepoCheck: true,
});

const jsonSchema = z.toJSONSchema(PrototypeOutputSchema, {
  target: "draft-2020-12",
  unrepresentable: "any",
});

console.log(`▶︎ Asking Codex to analyze ${repoPath}…`);
const t0 = Date.now();

const turn = await thread.run(
  buildPrompt({ repoUrl, repoLocalPath: repoPath }),
  {
    outputSchema: jsonSchema as Record<string, unknown>,
  },
);

const dtSec = ((Date.now() - t0) / 1000).toFixed(1);
console.log(`✓ Codex returned in ${dtSec}s`);

if (!turn.finalResponse) {
  console.error("Codex returned no finalResponse. Items:", turn.items);
  process.exit(1);
}

const raw = JSON.parse(turn.finalResponse);
const parsed = PrototypeOutputSchema.safeParse(raw);
if (!parsed.success) {
  console.error("Schema validation failed:", parsed.error.format());
  await writeFile(join(OUT_DIR, "raw.json"), JSON.stringify(raw, null, 2));
  process.exit(1);
}

const out = parsed.data;
console.log(`✓ ${out.scenes.length} scenes for "${out.projectTitle}"`);

for (const scene of out.scenes) {
  await writeFile(join(SCENES_DIR, scene.filename), scene.tsx);
  console.log(
    `  · ${scene.filename}  (${scene.durationInFrames} frames, ${(
      scene.durationInFrames / 30
    ).toFixed(1)}s)`,
  );
}

const totalFrames = out.scenes.reduce((acc, s) => acc + s.durationInFrames, 0);

const rootTsx = `// AUTO-GENERATED — do not edit by hand
import React from "react";
import { Composition, Series } from "remotion";
${out.scenes
  .map(
    (s) =>
      `import ${s.filename.replace(/\.tsx$/, "")} from "./scenes/${s.filename.replace(/\.tsx$/, "")}";`,
  )
  .join("\n")}

const DemoVideo: React.FC = () => (
  <Series>
${out.scenes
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

await writeFile(join(OUT_DIR, "Root.tsx"), rootTsx);

const entryTs = `import { registerRoot } from "remotion";
import { RemotionRoot } from "./Root";
registerRoot(RemotionRoot);
`;
await writeFile(join(OUT_DIR, "index.ts"), entryTs);

await writeFile(
  join(OUT_DIR, "manifest.json"),
  JSON.stringify(
    {
      projectTitle: out.projectTitle,
      tagline: out.tagline,
      musicMood: out.musicMood,
      totalFrames,
      durationSeconds: totalFrames / 30,
      scenes: out.scenes.map((s) => ({
        id: s.id,
        filename: s.filename,
        durationInFrames: s.durationInFrames,
      })),
    },
    null,
    2,
  ),
);

console.log(
  `\n✓ Wrote ${out.scenes.length} scenes + Root.tsx → ${OUT_DIR}\n  Total: ${totalFrames} frames (${(totalFrames / 30).toFixed(1)}s)\n  Render: bun prototype/render.sh`,
);
