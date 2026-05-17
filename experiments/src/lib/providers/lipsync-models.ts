export type LipsyncModelId = "omnihuman" | "aurora" | "fabric";

export interface LipsyncResolutionOption {
  value: string;
  label: string;
  pricePerSec: number;
}

export interface LipsyncModelDef {
  id: LipsyncModelId;
  falId: string;
  label: string;
  description: string;
  resolutions: LipsyncResolutionOption[];
  supportsTurbo: boolean;
  audioLimits: string;
  acceptsPrompt: boolean;
  /** Only OmniHuman v1.5 — pass a binary mask to focus animation on one face. */
  acceptsMask: boolean;
}

export const LIPSYNC_MODELS: Record<LipsyncModelId, LipsyncModelDef> = {
  omnihuman: {
    id: "omnihuman",
    falId: "fal-ai/bytedance/omnihuman/v1.5",
    label: "ByteDance OmniHuman v1.5",
    description:
      "Wow factor max — gestes et émotions liés à l'audio. Idéal pour la démo finale.",
    resolutions: [
      { value: "720p", label: "720p (≤60s audio)", pricePerSec: 0.16 },
      { value: "1080p", label: "1080p (≤30s audio)", pricePerSec: 0.16 },
    ],
    supportsTurbo: true,
    audioLimits: "Audio ≤60s @ 720p · ≤30s @ 1080p (fal docs vérifié)",
    acceptsPrompt: true,
    acceptsMask: true,
  },
  aurora: {
    id: "aurora",
    falId: "fal-ai/creatify/aurora",
    label: "Creatify Aurora",
    description:
      "Avatar studio talking/singing — supporte un prompt pour orienter l'expression.",
    resolutions: [
      { value: "480p", label: "480p", pricePerSec: 0.07 },
      { value: "720p", label: "720p", pricePerSec: 0.14 },
    ],
    supportsTurbo: false,
    audioLimits: "Pas de limite documentée (billing à la seconde)",
    acceptsPrompt: true,
    acceptsMask: false,
  },
  fabric: {
    id: "fabric",
    falId: "veed/fabric-1.0",
    label: "VEED Fabric 1.0",
    description:
      "Talking head simple, image + audio — cheaper que OmniHuman à 720p.",
    resolutions: [
      { value: "480p", label: "480p", pricePerSec: 0.08 },
      { value: "720p", label: "720p", pricePerSec: 0.15 },
    ],
    supportsTurbo: false,
    audioLimits: "Pas de limite documentée (billing à la seconde)",
    acceptsPrompt: false,
    acceptsMask: false,
  },
};
