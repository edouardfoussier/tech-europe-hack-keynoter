import { NextRequest, NextResponse } from "next/server";
import { configureFal, fal } from "@/lib/providers/fal";
import {
  ANIMATION_MODELS,
  type AnimationModelId,
} from "@/lib/providers/animation-models";

export const runtime = "nodejs";
export const maxDuration = 300;

// Image-to-video. Each fal model has slightly different input keys, so we
// build the input object per model.
export async function POST(req: NextRequest) {
  try {
    configureFal();
    const form = await req.formData();
    const photo = form.get("photo");
    const endPhoto = form.get("endPhoto");
    const modelId =
      (form.get("modelId") as AnimationModelId) || "kling-v2.5-turbo-pro";
    const prompt =
      (form.get("prompt") as string) ||
      "Slow cinematic camera dolly forward, subtle parallax, no abrupt motion.";
    const durationSec = Number(form.get("durationSec") ?? 5);
    const aspectRatio = (form.get("aspectRatio") as string) || "16:9";
    const negativePrompt = (form.get("negativePrompt") as string) || undefined;

    const def = ANIMATION_MODELS[modelId];
    if (!def) {
      return NextResponse.json({ error: `Unknown model ${modelId}` }, { status: 400 });
    }
    if (!(photo instanceof Blob)) {
      return NextResponse.json({ error: "photo missing" }, { status: 400 });
    }

    const photoName =
      (photo instanceof File && photo.name) || `photo-${Date.now()}.jpg`;
    const photoFile = new File([photo], photoName, {
      type: photo.type || "image/jpeg",
    });
    const imageUrl = await fal.storage.upload(photoFile);

    // Kling family: duration is a STRING enum ("3" | "5" | "10" | "15"), and
    // end-frame chaining uses different param names per model (see model def).
    // Hailuo uses numeric duration and doesn't accept aspect_ratio.
    const input: Record<string, unknown> = {
      image_url: imageUrl,
      prompt,
    };

    if (def.acceptsAspectRatio) input.aspect_ratio = aspectRatio;
    if (negativePrompt) input.negative_prompt = negativePrompt;

    switch (modelId) {
      case "kling-o3-pro":
      case "kling-v2.5-turbo-pro":
      case "kling-v2.1-master":
        input.duration = String(durationSec);
        break;
      case "hailuo-02-standard":
        input.duration = String(durationSec);
        break;
    }

    // Optional end frame for chaining. Uploaded as a separate file under
    // the per-model field name (end_image_url vs tail_image_url).
    if (def.endImageField && endPhoto instanceof Blob) {
      const endName =
        (endPhoto instanceof File && endPhoto.name) || `end-${Date.now()}.jpg`;
      const endFile = new File([endPhoto], endName, {
        type: endPhoto.type || "image/jpeg",
      });
      input[def.endImageField] = await fal.storage.upload(endFile);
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
      duration: data.duration ?? durationSec,
      model: def.falId,
      modelId,
      elapsedMs,
      costEstimate: durationSec * def.pricePerSec,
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
    console.error("[animate/image]", message);
    return NextResponse.json(
      { error: `fal ${anyErr?.status ?? ""}: ${message}`.trim() },
      { status: anyErr?.status ?? 500 },
    );
  }
}
