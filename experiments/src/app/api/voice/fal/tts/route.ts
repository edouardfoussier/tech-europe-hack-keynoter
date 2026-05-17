import { NextRequest, NextResponse } from "next/server";
import { configureFal, fal } from "@/lib/providers/fal";

export const runtime = "nodejs";
export const maxDuration = 120;

interface TtsBody {
  text: string;
  voiceId: string;
  model?: string;
  isCloned?: boolean;
  language?: string;
}

// fal voice generation. We use lux-tts as the workhorse (zero-shot cloning via
// `audio_url` reference, $0.0014 / 1k chars).
// https://fal.ai/models/fal-ai/lux-tts
export async function POST(req: NextRequest) {
  try {
    configureFal();
    const body = (await req.json()) as TtsBody;
    const { text, voiceId, isCloned } = body;
    if (!text?.trim()) {
      return NextResponse.json({ error: "text required" }, { status: 400 });
    }

    const model = body.model ?? "fal-ai/lux-tts";

    // When voiceId looks like a URL (returned by the clone route), use it as
    // the reference audio for zero-shot cloning.
    const referenceUrl =
      isCloned && voiceId?.startsWith("http") ? voiceId : undefined;

    // fal-ai/lux-tts schema (verified):
    //   - prompt (string, required) -- the text to synthesize, NOT `text`
    //   - audio_url (string, required) -- reference voice
    //   - max_ref_length (float, default 5) -- seconds of reference used
    //   - num_inference_steps (int, default 4)
    if (!referenceUrl) {
      return NextResponse.json(
        {
          error:
            "fal Lux TTS requires a cloned voice (audio_url). Clone your voice first.",
        },
        { status: 400 },
      );
    }

    type LuxInput = {
      prompt: string;
      audio_url: string;
      max_ref_length?: number;
      num_inference_steps?: number;
    };

    const input: LuxInput = {
      prompt: text,
      audio_url: referenceUrl,
      max_ref_length: 15,
    };

    const result = await fal.subscribe(model, {
      input,
      logs: false,
    });

    const data = result.data as {
      audio?: { url?: string; content_type?: string };
    };
    const audioUrl = data?.audio?.url;
    if (!audioUrl) {
      return NextResponse.json(
        { error: "No audio in fal response", raw: data },
        { status: 502 },
      );
    }

    return NextResponse.json({
      audioUrl,
      mimeType: data.audio?.content_type ?? "audio/mpeg",
      model,
      provider: "fal",
    });
  } catch (err) {
    const detail = extractFalError(err);
    console.error("[fal/tts]", detail);
    return NextResponse.json(
      { error: `fal ${detail.status ?? ""}: ${detail.message}`.trim() },
      { status: detail.status ?? 500 },
    );
  }
}

function extractFalError(err: unknown): { status?: number; message: string } {
  // fal-client errors carry `body`, `status`, and a message.
  const anyErr = err as {
    status?: number;
    body?: unknown;
    message?: string;
  };
  const status = typeof anyErr?.status === "number" ? anyErr.status : undefined;
  let message: string;
  if (anyErr?.body && typeof anyErr.body === "object") {
    try {
      message = JSON.stringify(anyErr.body);
    } catch {
      message = String(anyErr.body);
    }
  } else if (anyErr?.body) {
    message = String(anyErr.body);
  } else if (anyErr?.message) {
    message = anyErr.message;
  } else {
    message = String(err);
  }
  return { status, message };
}
