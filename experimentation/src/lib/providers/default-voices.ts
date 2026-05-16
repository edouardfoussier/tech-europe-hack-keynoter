import type { Language } from "@/lib/store/project-store";

/**
 * Fallback Gradium flagship voice when a segment has no assigned speaker.
 * Pulled from https://docs.gradium.ai/guides/voices/flagship-voices.md
 */
export const DEFAULT_GRADIUM_VOICE_BY_LANGUAGE: Record<
  Language,
  { id: string; name: string }
> = {
  fr: { id: "b35yykvVppLXyw_l", name: "Élise (Gradium flagship FR)" },
  en: { id: "YTpq7expH9539ERJ", name: "Emma (Gradium flagship EN)" },
  // Gradium flagship list doesn't cover es/it/zh — fall back to FR/EN. The
  // model still handles the text in the input language reasonably well.
  es: { id: "b35yykvVppLXyw_l", name: "Élise (FR fallback)" },
  it: { id: "b35yykvVppLXyw_l", name: "Élise (FR fallback)" },
  zh: { id: "YTpq7expH9539ERJ", name: "Emma (EN fallback)" },
};

const LANG_TO_GRADIUM: Record<Language, string> = {
  fr: "fr",
  en: "en",
  es: "es",
  it: "en",
  zh: "en",
};

export function gradiumLanguageCode(language: Language): string {
  return LANG_TO_GRADIUM[language];
}
