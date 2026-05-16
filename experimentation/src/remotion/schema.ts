import { z } from "zod";

export const SegmentTypeSchema = z.enum([
  "intro-group",
  "member-closeup",
  "screen-with-bubble",
  "screen-voiceover",
  "outro-group",
  "logo-card",
]);

export const SegmentPropsSchema = z.object({
  id: z.string(),
  order: z.number().int(),
  type: SegmentTypeSchema,
  text: z.string(),
  durationSec: z.number().min(1),
  speakerName: z.string().optional(),
  speakerRole: z.string().optional(),
  speakerSelfieUrl: z.string().optional(),
  audioUrl: z.string().optional(),
  videoUrl: z.string().optional(),
  /** chapterIndex on screen-* types — used to scrub the silent video. */
  chapterIndex: z.number().int().optional(),
  /** Chapter range in seconds (resolved client-side from chapterIndex). */
  chapterStartSec: z.number().optional(),
  chapterEndSec: z.number().optional(),
});

export type SegmentProps = z.infer<typeof SegmentPropsSchema>;

export const KeynotePromoPropsSchema = z.object({
  projectName: z.string(),
  tagline: z.string().optional(),
  language: z.string(),
  silentVideoUrl: z.string().optional(),
  groupPhotoUrl: z.string().optional(),
  logoUrl: z.string().optional(),
  bubblePipEnabled: z.boolean(),
  segments: z.array(SegmentPropsSchema).min(1),
});

export type KeynotePromoProps = z.infer<typeof KeynotePromoPropsSchema>;

export const FPS = 30;
export const VIDEO_WIDTH = 1920;
export const VIDEO_HEIGHT = 1080;

export const DEFAULT_PROPS: KeynotePromoProps = {
  projectName: "Keynoter",
  tagline: "your release notes, but cinematic.",
  language: "en",
  bubblePipEnabled: true,
  segments: [
    {
      id: "default-intro",
      order: 0,
      type: "intro-group",
      text: "Welcome to Keynoter.",
      durationSec: 5,
    },
    {
      id: "default-outro",
      order: 1,
      type: "outro-group",
      text: "Thanks for watching.",
      durationSec: 5,
    },
  ],
};
