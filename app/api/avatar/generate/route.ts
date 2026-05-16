import { type NextRequest, NextResponse } from "next/server";
import { configureFal, fal } from "@/lib/providers/fal";
import {
  LIPSYNC_MODELS,
  type LipsyncModelDef,
  type LipsyncModelId,
} from "@/lib/providers/lipsync-models";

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
    const audioUrlInput = form.get("audioUrl") as string | null;
    const modelId = (form.get("modelId") as LipsyncModelId) || "omnihuman";
    const resolution = (form.get("resolution") as string) || "720p";
    const turboMode = form.get("turboMode") === "true";
    const prompt = (form.get("prompt") as string) || undefined;

    const def = LIPSYNC_MODELS[modelId];
    if (!def) {
      return NextResponse.json(
        { error: `Unknown model ${modelId}` },
        { status: 400 },
      );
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

    const buildInput = (m: LipsyncModelDef, res: string) => {
      const i: Record<string, unknown> = {
        image_url: imageUrl,
        audio_url: audioUrl,
        resolution: res,
      };
      if (m.supportsTurbo && turboMode) i.turbo_mode = true;
      if (m.acceptsPrompt && prompt) i.prompt = prompt;
      return i;
    };

    const isDownstreamUnavailable = (e: unknown): boolean => {
      const body = (e as { body?: unknown })?.body as
        | { detail?: Array<{ type?: string }> }
        | undefined;
      return body?.detail?.some(
        (d) => d?.type === "downstream_service_unavailable",
      ) ?? false;
    };

    const startedAt = Date.now();
    let activeDef = def;
    let activeResolution = resolution;
    let usedFallback = false;
    let result: Awaited<ReturnType<typeof fal.subscribe>>;
    try {
      result = await fal.subscribe(activeDef.falId, {
        input: buildInput(activeDef, activeResolution),
        logs: false,
      });
    } catch (err) {
      if (modelId !== "aurora" && isDownstreamUnavailable(err)) {
        console.warn(
          `[lipsync] ${def.falId} downstream unavailable — falling back to aurora`,
        );
        activeDef = LIPSYNC_MODELS.aurora;
        activeResolution = activeDef.resolutions.some(
          (r) => r.value === resolution,
        )
          ? resolution
          : "720p";
        usedFallback = true;
        result = await fal.subscribe(activeDef.falId, {
          input: buildInput(activeDef, activeResolution),
          logs: false,
        });
      } else {
        throw err;
      }
    }
    const elapsedMs = Date.now() - startedAt;

    const data = result.data as {
      video?: { url?: string; content_type?: string };
      duration?: number;
    };
    const videoUrl = data?.video?.url;
    if (!videoUrl) {
      return NextResponse.json(
        { error: `No video in fal response (${activeDef.falId})`, raw: data },
        { status: 502 },
      );
    }

    return NextResponse.json({
      videoUrl,
      mimeType: data.video?.content_type ?? "video/mp4",
      duration: data.duration,
      model: activeDef.falId,
      modelId: activeDef.id,
      resolution: activeResolution,
      elapsedMs,
      fallbackFrom: usedFallback ? modelId : undefined,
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
