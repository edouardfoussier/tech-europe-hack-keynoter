import { type NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 120;

// Gradium voice clone (instant) — https://docs.gradium.ai/guides/voices/custom-voices.md
// POST https://api.gradium.ai/api/voices/  (multipart)
// Fields: audio_file (binary), name, [description], [language], [start_s], [timeout_s], [input_format]
// Response: { uid, ...} — use `uid` as voice_id in TTS
export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GRADIUM_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "GRADIUM_API_KEY missing. Get a key at https://studio.gradium.ai and set it in .env.local",
        },
        { status: 500 },
      );
    }

    const form = await req.formData();
    const audio = form.get("audio");
    const name = (form.get("name") as string) || `clone-${Date.now()}`;
    const language = (form.get("language") as string) || "fr";

    if (!(audio instanceof Blob)) {
      return NextResponse.json(
        { error: "audio file missing" },
        { status: 400 },
      );
    }

    const passthrough = new FormData();
    const fileName =
      (audio instanceof File && audio.name) || `sample-${Date.now()}.webm`;
    passthrough.append(
      "audio_file",
      new File([audio], fileName, { type: audio.type || "audio/webm" }),
    );
    passthrough.append("name", name);
    passthrough.append("language", language);

    const res = await fetch("https://api.gradium.ai/api/voices/", {
      method: "POST",
      headers: { "x-api-key": apiKey },
      body: passthrough,
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `Gradium clone ${res.status}: ${errText.slice(0, 500)}` },
        { status: res.status },
      );
    }

    const data = (await res.json()) as { uid?: string; error?: string };
    if (!data.uid) {
      return NextResponse.json(
        { error: "Gradium clone: no uid returned", raw: data },
        { status: 502 },
      );
    }

    return NextResponse.json({
      voiceId: data.uid,
      name,
      provider: "gradium",
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[gradium/clone]", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
