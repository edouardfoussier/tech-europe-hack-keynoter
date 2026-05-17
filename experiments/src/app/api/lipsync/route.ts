import { NextRequest, NextResponse } from "next/server";
import { configureFal, fal } from "@/lib/providers/fal";
import { LIPSYNC_MODELS, type LipsyncModelId } from "@/lib/providers/lipsync-models";

export const runtime = "nodejs";
export const maxDuration = 300;

// Unified lipsync route. Picks a fal model based on `modelId` form field.
// All supported models take image_url + audio_url and a resolution string.
export async function POST(req: NextRequest) {
  try {
    configureFal();
    const form = await req.formData();
    const photo = form.get("photo");
    const audio = form.get("audio");
    const mask = form.get("mask");
    const audioUrlInput = form.get("audioUrl") as string | null;
    const modelId = (form.get("modelId") as LipsyncModelId) || "omnihuman";
    const resolution = (form.get("resolution") as string) || "720p";
    const turboMode = form.get("turboMode") === "true";
    const prompt = (form.get("prompt") as string) || undefined;

    const def = LIPSYNC_MODELS[modelId];
    if (!def) {
      return NextResponse.json({ error: `Unknown model ${modelId}` }, { status: 400 });
    }

    if (!(photo instanceof Blob)) {
      return NextResponse.json({ error: "photo missing" }, { status: 400 });
    }
    if (!(audio instanceof Blob) && !audioUrlInput) {
      return NextResponse.json(
        { error: "audio (file or audioUrl) missing" },
        { status: 400 },
      );
    }

    const photoName =
      (photo instanceof File && photo.name) || `photo-${Date.now()}.jpg`;
    const photoFile = new File([photo], photoName, {
      type: photo.type || "image/jpeg",
    });
    const imageUrl = await fal.storage.upload(photoFile);

    let audioUrl: string;
    if (audio instanceof Blob) {
      const audioName =
        (audio instanceof File && audio.name) || `audio-${Date.now()}.wav`;
      const audioFile = new File([audio], audioName, {
        type: audio.type || "audio/wav",
      });
      audioUrl = await fal.storage.upload(audioFile);
    } else {
      audioUrl = audioUrlInput!;
    }

    const input: Record<string, unknown> = {
      image_url: imageUrl,
      audio_url: audioUrl,
      resolution,
    };
    if (def.supportsTurbo && turboMode) {
      input.turbo_mode = true;
    }
    if (def.acceptsPrompt && prompt) {
      input.prompt = prompt;
    }
    if (def.acceptsMask && mask instanceof Blob) {
      const maskName =
        (mask instanceof File && mask.name) || `mask-${Date.now()}.png`;
      const maskFile = new File([mask], maskName, {
        type: mask.type || "image/png",
      });
      input.mask_url = await fal.storage.upload(maskFile);
    }

    const startedAt = Date.now();
    const result = await fal.subscribe(def.falId, {
      input,
      logs: false,
    });
    const elapsedMs = Date.now() - startedAt;

    const data = result.data as {
      video?: { url?: string; content_type?: string };
      duration?: number;
    };
    const videoUrl = data?.video?.url;
    if (!videoUrl) {
      return NextResponse.json(
        { error: `No video in fal response (${def.falId})`, raw: data },
        { status: 502 },
      );
    }

    return NextResponse.json({
      videoUrl,
      mimeType: data.video?.content_type ?? "video/mp4",
      duration: data.duration,
      model: def.falId,
      modelId,
      resolution,
      elapsedMs,
    });
  } catch (err) {
    const anyErr = err as { status?: number; body?: unknown; message?: string };
    let message: string;
    if (anyErr?.body && typeof anyErr.body === "object") {
      try {
        message = JSON.stringify(anyErr.body);
      } catch {
        message = String(anyErr.body);
      }
    } else {
      message = anyErr?.message ?? String(err);
    }
    console.error("[lipsync]", message);
    return NextResponse.json(
      { error: `fal ${anyErr?.status ?? ""}: ${message}`.trim() },
      { status: anyErr?.status ?? 500 },
    );
  }
}
