import { z } from "zod";

export const DesignSystemSchema = z.object({
  background: z.string(),
  foreground: z.string(),
  primary: z.string(),
  primaryForeground: z.string(),
  accent: z.string(),
  border: z.string(),
  muted: z.string(),
  mutedForeground: z.string(),
  // OpenAI strict JSON schema rejects optional properties — every key
  // in properties must also appear in `required`. Use nullable instead.
  destructive: z.string().nullable(),
  fontFamilyHeading: z.string(),
  fontFamilyBody: z.string(),
  headingWeight: z.number().int().min(100).max(900),
  baseRadiusPx: z.number(),
  componentNotes: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
      }),
    )
    .max(8),
});

export const ContentExtractSchema = z.object({
  projectName: z.string(),
  tagline: z.string(),
  heroText: z.string().nullable(),
  features: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
      }),
    )
    .min(2)
    .max(6),
  ctaText: z.string(),
  screens: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
      }),
    )
    .max(5),
});

export const SceneBriefSchema = z.object({
  id: z.string(),
  filename: z.string().regex(/^[A-Z][A-Za-z0-9]*\.tsx$/),
  kind: z.enum([
    "hook",
    "problem",
    "ui_demo",
    "feature_highlight",
    "metric",
    "cta",
  ]),
  durationInFrames: z.number().int().positive(),
  brief: z
    .string()
    .describe(
      "Concrete instructions for this scene — exact copy, visual elements, anchor to extracted content and design tokens.",
    ),
});

export const ScenePlanSchema = z.object({
  projectTitle: z.string(),
  tagline: z.string(),
  musicMood: z.enum(["energetic", "calm", "bold", "playful"]),
  scenes: z.array(SceneBriefSchema).min(3).max(8),
  narration: z
    .string()
    .describe(
      "Conversational voiceover script narrating the entire demo, written from a founder/maker's first-person perspective. ~2.5 words per second of total runtime (sum of all scene durationInFrames / 30 fps). One continuous paragraph — no scene labels, no stage directions. Hook → problem → product walkthrough → outcome → CTA. Short punchy sentences. Will be spoken over the rendered silent demo by a cloned voice.",
    ),
});

export const GeneratedSceneSchema = z.object({
  id: z.string(),
  filename: z.string().regex(/^[A-Z][A-Za-z0-9]*\.tsx$/),
  durationInFrames: z.number().int().positive(),
  tsx: z.string(),
});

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
  narration: z.string(),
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
export type DesignSystem = z.infer<typeof DesignSystemSchema>;
export type ContentExtract = z.infer<typeof ContentExtractSchema>;
export type SceneBrief = z.infer<typeof SceneBriefSchema>;
export type ScenePlan = z.infer<typeof ScenePlanSchema>;
export type GeneratedScene = z.infer<typeof GeneratedSceneSchema>;
