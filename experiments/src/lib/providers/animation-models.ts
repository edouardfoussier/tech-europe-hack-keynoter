export type AnimationModelId =
  | "kling-o3-pro"
  | "kling-v2.5-turbo-pro"
  | "kling-v2.1-master"
  | "hailuo-02-standard";

export interface AnimationModelDef {
  id: AnimationModelId;
  falId: string;
  label: string;
  description: string;
  /** Approximate price per generated second (USD). Verify via fal dashboard. */
  pricePerSec: number;
  defaultDurationSec: number;
  durations: number[];
  acceptsAspectRatio: boolean;
  /**
   * Per-model field name for the (optional) end frame. Kling families
   * disagree: o3 uses `end_image_url`, 2.5-turbo/2.1 use `tail_image_url`.
   * `undefined` = end-frame chaining not supported.
   */
  endImageField?: "end_image_url" | "tail_image_url";
  speedHint: "slow (1-3min wall clock)" | "medium (~1min)" | "fast (~30s)";
}

export const ANIMATION_MODELS: Record<AnimationModelId, AnimationModelDef> = {
  "kling-o3-pro": {
    id: "kling-o3-pro",
    falId: "fal-ai/kling-video/o3/pro/image-to-video",
    label: "Kling O3 Pro",
    description:
      "Top tier. Start + end frame chaining (VoodRadar's pick), 3-15s, native audio, 1080p.",
    pricePerSec: 0.35,
    defaultDurationSec: 5,
    durations: [3, 5, 10, 15],
    acceptsAspectRatio: true,
    endImageField: "end_image_url",
    speedHint: "slow (1-3min wall clock)",
  },
  "kling-v2.5-turbo-pro": {
    id: "kling-v2.5-turbo-pro",
    falId: "fal-ai/kling-video/v2.5-turbo/pro/image-to-video",
    label: "Kling 2.5 Turbo Pro",
    description:
      "Faster, supports tail-frame chaining. Default pick when wall-clock matters.",
    pricePerSec: 0.1,
    defaultDurationSec: 5,
    durations: [5, 10],
    acceptsAspectRatio: true,
    endImageField: "tail_image_url",
    speedHint: "medium (~1min)",
  },
  "kling-v2.1-master": {
    id: "kling-v2.1-master",
    falId: "fal-ai/kling-video/v2.1/master/image-to-video",
    label: "Kling 2.1 Master",
    description:
      "Cinematic motion quality — hero-shot. No end-frame chaining on this endpoint.",
    pricePerSec: 0.28,
    defaultDurationSec: 5,
    durations: [5, 10],
    acceptsAspectRatio: true,
    endImageField: undefined,
    speedHint: "slow (1-3min wall clock)",
  },
  "hailuo-02-standard": {
    id: "hailuo-02-standard",
    falId: "fal-ai/minimax/hailuo-02/standard/image-to-video",
    label: "MiniMax Hailuo-02 Std",
    description:
      "Cheap + subtle motion at 768p. Supports end-frame chaining (end_image_url).",
    pricePerSec: 0.045,
    defaultDurationSec: 6,
    durations: [6, 10],
    acceptsAspectRatio: false,
    endImageField: "end_image_url",
    speedHint: "fast (~30s)",
  },
};

export const PROMPT_PRESETS: { label: string; prompt: string }[] = [
  {
    label: "Slow cinematic dolly",
    prompt:
      "Slow cinematic camera dolly forward, subtle parallax, group portrait, natural skin tones, soft warm light, no abrupt movement.",
  },
  {
    label: "Ken Burns zoom in",
    prompt:
      "Slow Ken Burns zoom in toward the center of the photo, very subtle motion, gentle and steady, no people changing posture.",
  },
  {
    label: "Slight head turn",
    prompt:
      "Very subtle head turns and natural blinking on the people in the photo, otherwise the scene stays still, soft cinematic mood.",
  },
  {
    label: "Background drift",
    prompt:
      "Static people, slow drifting background, soft breeze in the hair, cinematic depth of field, gentle ambient light shifts.",
  },
  {
    label: "→ Keynoter wordmark",
    prompt:
      "Slow cinematic dolly forward, the camera gently transitions toward a clean editorial endcard with the Keynoter wordmark in the center, brand cream background, no jump cut.",
  },
];
