import { z } from "zod";

export const KeynotePromoPropsSchema = z.object({
  projectName: z.string(),
  tagline: z.string().optional(),
  silentVideoUrl: z.string(),
  /** Cloned-voice narration covering the full runtime. */
  narrationAudioUrl: z.string().optional(),
  /** FAL lipsync video shown in the bottom-right bubble. Omitted = no bubble. */
  lipsyncVideoUrl: z.string().optional(),
  /** Lipsync clip duration in frames @ 30fps. Bubble disappears after this. */
  lipsyncDurationInFrames: z.number().int().positive().optional(),
  /** Total duration of the silent video, in frames (at 30fps). */
  durationInFrames: z.number().int().positive(),
});

export type KeynotePromoProps = z.infer<typeof KeynotePromoPropsSchema>;

export const FPS = 30;
export const VIDEO_WIDTH = 1920;
export const VIDEO_HEIGHT = 1080;

export const DEFAULT_PROPS: KeynotePromoProps = {
  projectName: "Keynoter",
  tagline: "your release notes, but cinematic.",
  silentVideoUrl: "",
  durationInFrames: 150,
};
