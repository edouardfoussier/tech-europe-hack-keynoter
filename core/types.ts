import { z } from "zod";

export const RepoRefSchema = z.object({
  owner: z.string(),
  name: z.string(),
  defaultBranch: z.string().default("main"),
});
export type RepoRef = z.infer<typeof RepoRefSchema>;

export const SceneSchema = z.object({
  id: z.string(),
  kind: z.enum(["intro", "problem", "solution", "feature", "metric", "cta"]),
  title: z.string(),
  body: z.string().optional(),
  durationInFrames: z.number().int().positive(),
});
export type Scene = z.infer<typeof SceneSchema>;

export const StoryboardSchema = z.object({
  repo: RepoRefSchema,
  summary: z.string(),
  scenes: z.array(SceneSchema),
  metrics: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
});
export type Storyboard = z.infer<typeof StoryboardSchema>;
