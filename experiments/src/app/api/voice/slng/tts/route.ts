import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

interface TtsBody {
  text: string;
  voiceId: string;
  model?: string;
}

// SLNG TTS — https://docs.slng.ai/examples/tts-http
// POST https://api.slng.ai/v1/tts/{model}
// For Deepgram Aura, the body shape uses `text` + (model URL embeds voice).
// For Rime Arcana, body uses `text` + `voice`.
//
// We route based on `model` field provided by the voice catalog.
export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.SLNG_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "SLNG_API_KEY missing. Get a key at https://slng.ai and set it in .env.local",
        },
        { status: 500 },
      );
    }

    const body = (await req.json()) as TtsBody;
    const { text, voiceId, model } = body;
    if (!text?.trim()) {
      return NextResponse.json({ error: "text required" }, { status: 400 });
    }
    if (!model) {
      return NextResponse.json(
        { error: "SLNG voice missing model routing — pick a valid voice" },
        { status: 400 },
      );
    }

    // Endpoint = base + /v1/tts/ + model path
    const endpoint = `https://api.slng.ai/v1/tts/${model}`;

    // Body shape depends on provider family; the safest superset:
    //   { text, voice, model } — extra fields are ignored by most upstreams.
    const payload: Record<string, unknown> = { text };
    if (voiceId) {
      payload.voice = voiceId;
      // Some upstreams (Deepgram Aura) expect the voice in `model` (e.g. aura-2-thalia-en)
      if (model.includes("deepgram/aura")) {
        payload.model = voiceId;
      }
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `SLNG TTS ${res.status} (${endpoint}): ${errText.slice(0, 500)}` },
        { status: res.status },
      );
    }

    const contentType = res.headers.get("content-type") ?? "";

    if (contentType.includes("application/json")) {
      const data = await res.json();
      const audioUrl = data.audio_url ?? data.url ?? data.audio?.url;
      if (audioUrl) {
        return NextResponse.json({
          audioUrl,
          mimeType: "audio/mpeg",
          model,
          provider: "slng",
        });
      }
      return NextResponse.json(
        { error: "Unexpected SLNG JSON response", raw: data },
        { status: 502 },
      );
    }

    const arrayBuf = await res.arrayBuffer();
    const base64 = Buffer.from(arrayBuf).toString("base64");
    const mimeType = contentType || "audio/mpeg";
    return NextResponse.json({
      audioUrl: `data:${mimeType};base64,${base64}`,
      mimeType,
      model,
      provider: "slng",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[slng/tts]", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
