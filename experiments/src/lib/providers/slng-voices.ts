import type { Voice } from "./types";

// SLNG aggregates multiple providers. Each voice entry pairs a `model` route
// with a `voiceId` consumed by that route. Reference:
// https://docs.slng.ai/unified-api/models-supported
// https://docs.slng.ai/voices/deepgram-aura
export const SLNG_VOICES: Voice[] = [
  // Deepgram Aura 2 — French (via proxy)
  {
    id: "aura-2-agathe-fr",
    name: "Agathe (Deepgram Aura, fr-FR)",
    language: "fr-FR",
    gender: "female",
    model: "deepgram/aura:2",
  },
  {
    id: "aura-2-hector-fr",
    name: "Hector (Deepgram Aura, fr-FR)",
    language: "fr-FR",
    gender: "male",
    model: "deepgram/aura:2",
  },
  // Deepgram Aura 2 — English
  {
    id: "aura-2-thalia-en",
    name: "Thalia (Deepgram Aura, en-US)",
    language: "en-US",
    gender: "female",
    model: "slng/deepgram/aura:2-en",
  },
  {
    id: "aura-2-andromeda-en",
    name: "Andromeda (Deepgram Aura, en-US)",
    language: "en-US",
    gender: "female",
    model: "slng/deepgram/aura:2-en",
  },
  // Rime Arcana — French
  {
    id: "luna",
    name: "Luna (Rime Arcana, fr-FR)",
    language: "fr-FR",
    gender: "female",
    model: "slng/rime/arcana:fr",
  },
];
