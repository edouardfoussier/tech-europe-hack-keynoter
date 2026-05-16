import { z } from "zod";

export const SceneSchema = z.object({
  id: z.string().describe("kebab-case identifier, unique per scene"),
  filename: z
    .string()
    .regex(/^[A-Z][A-Za-z0-9]*\.tsx$/)
    .describe("PascalCase .tsx filename"),
  durationInFrames: z
    .number()
    .int()
    .positive()
    .describe("scene length at 30fps"),
  tsx: z
    .string()
    .describe(
      "Full TSX file contents. MUST default-export a React component named after the filename (without .tsx). Component takes no props. Only imports allowed: 'react' and 'remotion'. No internal/relative imports.",
    ),
});

export const StoryboardSchema = z.object({
  projectTitle: z.string(),
  tagline: z.string(),
  musicMood: z.enum(["energetic", "calm", "bold", "playful"]),
  scenes: z
    .array(SceneSchema)
    .min(3)
    .max(8)
    .describe(
      "Ordered scenes that together form a ~60-90 second demo. First scene must be a hook with title/tagline. Last scene must be a CTA with the repo URL.",
    ),
});

export type Scene = z.infer<typeof SceneSchema>;
export type Storyboard = z.infer<typeof StoryboardSchema>;
