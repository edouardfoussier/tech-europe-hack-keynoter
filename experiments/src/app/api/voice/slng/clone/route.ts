import { NextResponse } from "next/server";

export const runtime = "nodejs";

// SLNG does not document a first-party voice cloning endpoint as of May 2026.
// They aggregate ElevenLabs / Deepgram / Rime / etc., and custom voices must be
// managed inside the upstream provider account, then referenced by voice ID.
//
// To unblock the hackathon, we surface a clear explanation and recommend
// cloning via Gradium or fal/lux-tts instead.
export async function POST() {
  return NextResponse.json(
    {
      error:
        "SLNG ne propose pas de voice cloning natif. Utilise Gradium ou fal pour cloner ta voix, puis SLNG pour comparer le rendu sur ses voix pré-entraînées (Aura, Rime Arcana, ElevenLabs).",
      hint: "Voir docs.slng.ai/voices/deepgram-aura pour la liste des voix disponibles.",
    },
    { status: 501 },
  );
}
