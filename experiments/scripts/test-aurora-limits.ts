/**
 * Aurora duration stress test.
 *
 * Generates a long Gradium TTS clip (~60s) and feeds it to fal-ai/creatify/aurora
 * at 480p (cheapest). Reports input duration, output duration, wall-clock time,
 * any errors, and rough cost.
 *
 * Run:
 *   pnpm tsx scripts/test-aurora-limits.ts \
 *     --photo "https://example.com/photo.jpg" \
 *     [--text "long text..."] [--resolution 480p|720p] [--lang fr|en]
 *
 * If --photo is omitted, uses a public sample portrait. You can also set
 * TEST_PHOTO_URL in .env.local instead of passing the flag.
 *
 * Pricing: ~$0.07/s @ 480p, ~$0.14/s @ 720p (Creatify Aurora).
 * 60s test @ 480p ≈ $4.20.
 */

import { fal } from "@fal-ai/client";
import { config as loadEnv } from "dotenv";
import { parseArgs } from "node:util";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

loadEnv({ path: ".env.local" });

const FAL_KEY = process.env.FAL_KEY;
const GRADIUM_API_KEY = process.env.GRADIUM_API_KEY;

if (!FAL_KEY) {
  console.error("Missing FAL_KEY in .env.local");
  process.exit(1);
}
if (!GRADIUM_API_KEY) {
  console.error("Missing GRADIUM_API_KEY in .env.local");
  process.exit(1);
}

fal.config({ credentials: FAL_KEY });

// Public stable portrait, ~720×720. Aurora needs a face it can animate.
const DEFAULT_PHOTO =
  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=720&h=720&fit=crop&crop=faces";

// ~200 words of French → 60-80s of read speech at 150-180 wpm. Stays under
// Gradium's free-tier session cap of 1500 characters.
const LONG_TEXT_FR = `Bonjour, je m'appelle Edouard, et voici Keynoter — le studio IA qui transforme vos releases produit en vidéos de démo cinématiques.

Vous shippez une nouvelle feature, une mise à jour, ou un changelog que personne ne lit. Avec Keynoter, vous collez l'URL de votre dépôt GitHub, ou vous décrivez votre feature en une phrase. En moins de cinq minutes, vous obtenez une vidéo de démo prête à publier sur LinkedIn ou YouTube.

Keynoter écrit le script aligné à votre produit, clone votre voix à partir d'un échantillon de quinze secondes, anime votre avatar avec un lipsync ultra-réaliste, et compose le tout dans une vidéo verticale ou horizontale. Plus besoin de réserver un studio, de réécrire vingt fois votre pitch, ou de payer un acteur. Vous êtes la star de votre propre démo, sans bouger de votre chaise.

C'est exactement le test que nous faisons en ce moment : une voix lue à voix continue pendant environ soixante secondes, sans pause artificielle, pour mesurer la limite réelle du modèle Aurora.`;

const LONG_TEXT_EN = `Hi, I'm Edouard, and this is Keynoter — the AI studio that turns your product releases into cinematic demo videos.

Whether you're shipping a new feature, pushing an update, or writing a changelog nobody reads, Keynoter helps you turn it into a publish-ready demo. You paste a GitHub URL, or describe your feature in one sentence, and in under five minutes you get a polished video for LinkedIn or YouTube.

Keynoter writes the script aligned to your product, clones your voice from a fifteen-second sample, animates your avatar with hyper-realistic lipsync, and composes the whole thing into a vertical or horizontal video. No more booking studios, no more rewriting your pitch twenty times, no more hiring actors. You become the star of your own demo without leaving your chair.

This is exactly the test we're running right now: a voice read continuously for about sixty seconds, with no artificial pauses, to measure the real upper limit of the Aurora model.`;

const FLAGSHIP_VOICE_BY_LANG: Record<"fr" | "en", string> = {
  fr: "axlOaUiFyOZhy4nv", // Léo (FR flagship)
  en: "YTpq7expH9539ERJ", // Emma (EN flagship)
};

interface Args {
  photo?: string;
  text?: string;
  resolution?: "480p" | "720p";
  lang?: "fr" | "en";
}

const { values } = parseArgs({
  options: {
    photo: { type: "string" },
    text: { type: "string" },
    resolution: { type: "string" },
    lang: { type: "string" },
  },
  strict: false,
});

const args = values as Args;
const lang = (args.lang ?? "fr") as "fr" | "en";
const photo = args.photo ?? process.env.TEST_PHOTO_URL ?? DEFAULT_PHOTO;
const text =
  args.text ?? (lang === "fr" ? LONG_TEXT_FR : LONG_TEXT_EN);
const resolution = (args.resolution ?? "480p") as "480p" | "720p";
const pricePerSec = resolution === "720p" ? 0.14 : 0.07;

const t0 = Date.now();
const fmt = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

async function generateAudio(): Promise<{
  url: string;
  size: number;
  estDurationSec: number;
}> {
  console.log(`→ Gradium TTS: ${text.length} chars in ${lang.toUpperCase()}`);
  const res = await fetch("https://api.gradium.ai/api/post/speech/tts", {
    method: "POST",
    headers: {
      "x-api-key": GRADIUM_API_KEY!,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text,
      voice_id: FLAGSHIP_VOICE_BY_LANG[lang],
      output_format: "wav",
      only_audio: true,
      model_name: "default",
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gradium ${res.status}: ${err.slice(0, 300)}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const size = buf.length;

  // Quick duration estimate from WAV header: bytes 24-27 = sample rate, byte 22 = channels,
  // byte 34 = bitsPerSample. samples = (size - 44) / (channels * bitsPerSample/8)
  // For our config (16kHz mono 16-bit from Gradium default), 32k bytes ≈ 1s.
  let estDurationSec = 0;
  try {
    if (buf.toString("ascii", 0, 4) === "RIFF") {
      const sampleRate = buf.readUInt32LE(24);
      const channels = buf.readUInt16LE(22);
      const bitsPerSample = buf.readUInt16LE(34);
      const bytesPerSample = (bitsPerSample / 8) * channels;
      estDurationSec = (size - 44) / sampleRate / channels;
      console.log(
        `  WAV: ${sampleRate}Hz · ${channels}ch · ${bitsPerSample}bit · ${bytesPerSample}B/sample`,
      );
    }
  } catch {
    estDurationSec = text.length / 14; // rough fallback: ~14 chars/sec
  }
  if (!estDurationSec) estDurationSec = text.length / 14;

  console.log(
    `  Audio: ${(size / 1024).toFixed(1)} KB · ~${estDurationSec.toFixed(1)}s`,
  );

  // Upload to fal.storage so Aurora can fetch it
  const file = new File([new Blob([buf])], "gradium-test.wav", {
    type: "audio/wav",
  });
  const url = await fal.storage.upload(file);
  console.log(`  Uploaded → ${url}\n`);

  return { url, size, estDurationSec };
}

async function ensurePhotoOnFalStorage(src: string): Promise<string> {
  if (src.startsWith("https://v3.fal.media") || src.startsWith("https://v3b.fal.media")) {
    return src; // already on fal storage
  }
  console.log(`→ Downloading + uploading photo to fal.storage…`);
  const res = await fetch(src, { redirect: "follow" });
  if (!res.ok) throw new Error(`photo fetch ${res.status} for ${src}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const mime = res.headers.get("content-type") ?? "image/jpeg";
  const ext = mime.includes("png") ? "png" : "jpg";
  const file = new File([new Blob([buf])], `test-photo.${ext}`, { type: mime });
  const url = await fal.storage.upload(file);
  console.log(`  Uploaded → ${url} (${(buf.length / 1024).toFixed(1)} KB)\n`);
  return url;
}

async function runAurora(audioUrl: string, estInputDurationSec: number) {
  const photoUrl = await ensurePhotoOnFalStorage(photo);
  console.log(`→ Aurora ${resolution} · photo: ${photoUrl}`);
  const startedAt = Date.now();
  try {
    const result = await fal.subscribe("fal-ai/creatify/aurora", {
      input: {
        image_url: photoUrl,
        audio_url: audioUrl,
        resolution,
      },
      logs: false,
    });
    const elapsedMs = Date.now() - startedAt;
    type Out = {
      video?: { url?: string; content_type?: string; file_size?: number };
      duration?: number;
    };
    const data = result.data as Out;

    console.log(`\n✓ Aurora completed in ${fmt(elapsedMs)}`);
    console.log(`  Video URL : ${data.video?.url ?? "(missing)"}`);
    console.log(`  Reported duration : ${data.duration ?? "(missing)"}s`);
    console.log(`  Input estimate    : ${estInputDurationSec.toFixed(1)}s`);
    const outDur = data.duration ?? estInputDurationSec;
    const ratio = outDur / estInputDurationSec;
    console.log(
      `  Output / Input    : ${(ratio * 100).toFixed(0)}% ${
        ratio < 0.9 ? "  ⚠ TRUNCATED" : ratio > 1.1 ? "  ⚠ STRETCHED" : "  ✓ full length"
      }`,
    );
    const cost = outDur * pricePerSec;
    console.log(`  Cost estimate     : ~$${cost.toFixed(2)} (${resolution})`);

    // Persist a small report
    const report = {
      timestamp: new Date().toISOString(),
      lang,
      resolution,
      estInputDurationSec: Number(estInputDurationSec.toFixed(2)),
      reportedOutputDurationSec: data.duration,
      ratio: Number(ratio.toFixed(3)),
      videoUrl: data.video?.url,
      elapsedMs,
      costUsd: Number(cost.toFixed(4)),
    };
    const outPath = join(
      process.cwd(),
      `scripts/.test-aurora-${Date.now()}.json`,
    );
    await writeFile(outPath, JSON.stringify(report, null, 2));
    console.log(`\nReport saved: ${outPath}`);
    return report;
  } catch (err) {
    const anyErr = err as { status?: number; body?: unknown; message?: string };
    const elapsedMs = Date.now() - startedAt;
    console.log(`\n✗ Aurora FAILED after ${fmt(elapsedMs)}`);
    console.log(`  Status: ${anyErr.status ?? "?"}`);
    const body =
      anyErr.body && typeof anyErr.body === "object"
        ? JSON.stringify(anyErr.body)
        : anyErr.message ?? String(err);
    console.log(`  Body  : ${body.slice(0, 500)}`);
    throw err;
  }
}

(async () => {
  console.log("=".repeat(70));
  console.log(" Aurora duration stress test");
  console.log("=".repeat(70));
  console.log(`Photo      : ${photo}`);
  console.log(`Resolution : ${resolution} ($${pricePerSec}/s)`);
  console.log(`Language   : ${lang}`);
  console.log(`Text len   : ${text.length} chars\n`);

  const { url, estDurationSec } = await generateAudio();
  await runAurora(url, estDurationSec);

  console.log(`\nTotal elapsed: ${fmt(Date.now() - t0)}`);
})().catch((err) => {
  console.error("\nFATAL:", err);
  process.exit(1);
});
