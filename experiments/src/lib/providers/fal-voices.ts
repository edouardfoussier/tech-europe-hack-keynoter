import type { Voice } from "./types";

// fal-ai/lux-tts is a zero-shot voice cloning model. It REQUIRES an `audio_url`
// reference (the user's voice sample). There is no notion of a "default voice".
// So we keep this catalog empty — the user must clone first to populate the
// dropdown via the cloned voice entry.
export const FAL_VOICES: Voice[] = [];
