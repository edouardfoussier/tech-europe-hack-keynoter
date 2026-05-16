import { type NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

interface TtsBody {
  text: string;
  voiceId: string;
  model?: string;
}

// Gradium TTS — https://docs.gradium.ai/guides/text-to-speech-rest.md
// POST https://api.gradium.ai/api/post/speech/tts
// Headers: x-api-key
// Body: { text, voice_id, output_format: "wav", only_audio: true, model_name? }
export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GRADIUM_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "GRADIUM_API_KEY missing. Get a key at https://studio.gradium.ai and set it in .env.local (format: gd_...)",
        },
        { status: 500 },
      );
    }

    const body = (await req.json()) as TtsBody;
    const { text, voiceId, model } = body;
    if (!text?.trim()) {
      return NextResponse.json({ error: "text required" }, { status: 400 });
    }
    if (!voiceId) {
      return NextResponse.json({ error: "voiceId required" }, { status: 400 });
    }

    const res = await fetch("https://api.gradium.ai/api/post/speech/tts", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        voice_id: voiceId,
        output_format: "wav",
        only_audio: true,
        model_name: model ?? "default",
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `Gradium TTS ${res.status}: ${errText.slice(0, 500)}` },
        { status: res.status },
      );
    }

    const arrayBuf = await res.arrayBuffer();
    const base64 = Buffer.from(arrayBuf).toString("base64");
    const mimeType = res.headers.get("content-type") ?? "audio/wav";

    return NextResponse.json({
      audioUrl: `data:${mimeType};base64,${base64}`,
      mimeType,
      model: model ?? "default",
      provider: "gradium",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[gradium/tts]", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
