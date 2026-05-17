# Experiments — the lab we built alongside Keynoter

This folder is the **research playground** we used during the {Tech: Europe}
Paris AI Hackathon to de-risk the voice + avatar stack before wiring it into
the main Keynoter app.

It is **not** required to run Keynoter. It's preserved here for context — to
show how decisions were made, which models were tested side-by-side, and what
the empirical limits of each provider turned out to be.

## What's inside

A standalone Next.js app (`pnpm install && pnpm dev`) exposing a single
"lab" page with these stations:

| Section | What we test | Models compared |
|---|---|---|
| **Voice sample recorder** | Browser MediaRecorder → localStorage auto-persist + download as `.webm` | — |
| **Recording script** | Phonetically optimized FR / EN scripts for voice cloning | — |
| **Keynoter pitch** | 5-language ready-to-clone pitch text (FR / EN / ES / IT / ZH) | — |
| **TTS playground** | Same text rendered across 3 providers, side by side | **SLNG** (Aura, Rime), **Gradium** (instant clone), **fal Lux TTS** (zero-shot) |
| **Photo input** | Webcam capture + multi-upload | — |
| **Avatar lipsync** | Photo + audio → talking video, parallel comparison | **OmniHuman v1.5**, **Aurora**, **VEED Fabric** |
| **Photo animation** | Static photo → cinematic video for intros/outros | **Kling O3 Pro**, **Kling 2.5 Turbo Pro**, **Kling 2.1 Master**, **MiniMax Hailuo-02** |

Plus a CLI stress test:
- `scripts/test-aurora-limits.ts` — generates 60–120s of Gradium TTS,
  feeds it to Aurora, reports input vs output duration. This is how we
  discovered Aurora **silently truncates at ~58s** (no error, no warning).

## Findings that shaped the main app

1. **SLNG has no native voice cloning** — it aggregates upstream providers
   (Deepgram Aura, Rime Arcana, ElevenLabs). We use it for stock voices only,
   not for cloning. Cloning lives at Gradium + fal.
2. **fal Lux TTS requires `audio_url`** (not optional) and the text field is
   `prompt`, not `text`. Easy to miss; cost us a 422 in early tests.
3. **Aurora caps at ~58s of audio** before silent truncation. We cap segment
   `durationSec` at 55s in the main app to stay below.
4. **OmniHuman is the only fal lipsync model that supports `mask_url`** to
   focus animation on one face among many — useful for group photos.
5. **Kling i2v supports first + last frame chaining** (`image_url` +
   `tail_image_url` on most variants, or `start_image_url` + `end_image_url`
   on v3 / O3) — same trick used in
   [VoodRadar](https://github.com/edouardfoussier/voodoo-anthropic-hack-winner)
   for endcard transitions.

## Running it

```bash
cd experiments
cp .env.local.example .env.local
# fill GRADIUM_API_KEY, FAL_KEY, OPENAI_API_KEY, SLNG_API_KEY
pnpm install
pnpm dev   # http://localhost:3000
```

Aurora stress test:

```bash
pnpm tsx scripts/test-aurora-limits.ts --resolution 480p --lang fr
# → JSON report dropped at scripts/.test-aurora-<timestamp>.json
```
