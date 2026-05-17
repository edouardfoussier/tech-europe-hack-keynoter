import { NextRequest, NextResponse } from "next/server";
import { configureFal, fal } from "@/lib/providers/fal";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    configureFal();
    const form = await req.formData();
    const audio = form.get("audio");
    const name = (form.get("name") as string) || `clone-${Date.now()}`;

    if (!(audio instanceof Blob)) {
      return NextResponse.json({ error: "audio file missing" }, { status: 400 });
    }

    // fal's PlayHT v3 supports zero-shot cloning: simply pass the uploaded
    // audio URL as `voice`. So "cloning" = upload + return the URL as voiceId.
    const fileName =
      (audio instanceof File && audio.name) || `sample-${Date.now()}.webm`;
    const file = new File([audio], fileName, {
      type: audio.type || "audio/webm",
    });
    const audioUrl = await fal.storage.upload(file);

    return NextResponse.json({
      voiceId: audioUrl,
      name,
      provider: "fal",
      createdAt: new Date().toISOString(),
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
    console.error("[fal/clone]", message);
    return NextResponse.json(
      { error: `fal ${anyErr?.status ?? ""}: ${message}`.trim() },
      { status: anyErr?.status ?? 500 },
    );
  }
}
