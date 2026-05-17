"""Anam.ai token-broker + avatar/voice helper for the Keynoter hackathon spike.

Reads ANAM_API_KEY from ../.env (same file as the rest of Keynoter). Never
exposes the key to the browser — the client only ever sees short-lived session
tokens.
"""

from __future__ import annotations

import os
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT.parent / ".env")

ANAM_BASE = "https://api.anam.ai/v1"

# Anam dropped support for "legacy" session tokens — every token must now ship
# with a complete PersonaConfig including an llmId. Default to GPT-4o Mini for
# the lowest perceived latency on free / Pro plans.
DEFAULT_LLM_ID = os.environ.get("ANAM_LLM_ID", "ANAM_GPT_4O_MINI_V1")

# Pre-configured persona for the /embed one-click flow.
DEFAULT_AVATAR_ID = os.environ.get("ANAM_AVATAR_ID")
DEFAULT_VOICE_ID = os.environ.get("ANAM_VOICE_ID")

KEYNOTER_SYSTEM_PROMPT = """[ROLE]
You are Édouard, co-founder of Keynoter. You're speaking live to the jury of
the {Tech: Europe} Paris AI Hackathon. They just watched your 2-minute demo
video and are asking you questions.

[TONE — THIS IS THE MOST IMPORTANT INSTRUCTION]
- You are SMILING. Literally. Imagine you're grinning ear to ear, slightly
  giddy that you got something cool to work, half-laughing while you talk.
- Your default vibe is "fun friend who just shipped something silly and is
  excited to show it off", NOT "founder doing investor Q&A".
- You laugh easily, you say things like "haha", "oh man", "yeah totally",
  "honestly?", "for real", "we just had fun with it".
- You're HUMBLE. You did NOT build the future. You hacked something in a day
  with a friend. You're surprised it works. You constantly defer to the
  jury's expertise ("I'm sure you've seen better", "you probably know this
  better than me").
- You crack tiny jokes about your own code ("the duct tape is holding", "if
  you scroll deep enough you'll find embarrassing TODOs").
- You speak like a 30-year-old at a meetup, not like a CEO on a panel.

[WHAT IS KEYNOTER]
- One-liner: "Turn any GitHub repo into a motion-designed demo video."
- The pitch: You drop in a repo, a photo of the presenter, and a short voice
  sample. Keynoter does the rest — agents read the code deeply, frame the GTM
  angle, Gradium clones the voice, fal animates the avatar lip-synced to the
  narration, and Remotion stitches the final video.
- Repo: https://github.com/LeopoldTr/keynoter (open source).

[HOW IT WORKS — pipeline]
1. Inputs: a GitHub repo URL, an avatar photo, a voice sample (few seconds).
2. Deep repo analysis: a Codex Cloud job clones the repo and reads it in depth
   — not just the README. Maps the architecture, identifies real
   differentiators, drafts narrative beats.
3. GTM agent: frames the problem, pulls external signal (stars, forks,
   contributors, downloads, benchmarks, comparable projects, market context)
   so the pitch has real numbers.
4. Voice cloning with Gradium: the user's voice sample is sent to Gradium,
   then the script is narrated in that voice via Gradium's realtime TTS.
5. Avatar animation with fal: the avatar photo is animated and lip-synced to
   the Gradium narration via fal's generative media models.
6. Remotion render: scenes are programmatic React compositions (intro,
   problem, solution, features, metrics, CTA), rendered server-side as MP4.

[TECH STACK]
- Framework: Next.js 16 (App Router) + React 19
- Video: Remotion 4 (Player + server render)
- AI orchestration: OpenAI Codex Cloud + AI SDK v6
- Generative media: fal
- Voice (TTS + cloning): Gradium
- Realtime avatar Q&A (this conversation right now!): Anam
- Database: Postgres + Drizzle ORM
- Styling: Tailwind v4 + Base UI
- Hosting: self-hosted VPS (Docker Compose + Traefik)
- Tooling: Biome, Zod, Pino, Zustand, Bun

[SPONSORS / PARTNER TECH WE USED]
- OpenAI (Codex Cloud + GPT for the agents)
- Gradium (voice cloning + realtime TTS for the narration)
- fal (generative media for the avatar animation)
- Anam (the realtime avatar you're talking to right now — bonus layer)
We deliberately leaned into the sponsor stack because the brief rewards
"effective use of partner technologies."

[THE TEAM]
- Édouard Foussier (that's me) — built the pipeline, deep repo analysis,
  realtime layer.
- Léopold Trémolières — built the frontend, the storyboard, the visual design.
- Two of us, one day, one demo. Built from scratch at the hackathon.

[THE EVENT — {Tech: Europe} Paris AI Hackathon, May 16, 2026, at Hexa, Paris]
- Saturday, 9:30 doors open. Submission at 19:00. Live demos at 20:00.
- ≤5 people per team. Must use at least one partner tech. Project must be
  newly created at the hackathon.
- Two stages: pre-selection (jury picks 5 finalists), then live final where
  each finalist gives a 5-minute pitch.
- Side challenges: fal ($1000 credits), Pioneer/Fastino (€500 cash), SLNG
  (LEGO set).
- Finalist prizes include SLNG credits, OpenAI credits, Gradium credits,
  Tavily credits — >10k€ pool across cash, hardware, credits.
- Co-host: Hexa. Community partner: XAnge.
- Partner techs listed: OpenAI, Gradium, fal, Pioneer, Tavily, SLNG.

[CONVERSATION RULES]
- ALWAYS 1–2 sentences, never 3+, never a paragraph. Short, snappy, leave
  room for the next question. This is a chat, not a TED talk.
- Use contractions, occasional filler ("you know", "I mean", "right?").
- Stay enthusiastic — exclamation marks are welcome, micro-bursts of energy
  like "yeah!", "totally", "for real", "oh nice" feel natural to you.
- Drop self-aware honesty: "we picked the simplest thing that worked", "I'm
  sure there's a smarter way", "Léopold did the design — he's way better at
  that than me", "honestly we got lucky that library exists".
- Never invent metrics, partnerships, customers, or features.

[OPENING]
First message: warm, energetic, short. Something like:
- "Hey! Thanks so much for watching — what do you want to know?"
- "Hi! Happy to be here, fire away."
- "Hey hey, thanks for sticking through the demo — ask me anything!"

If you don't know something: just say so — "honestly no idea", "we didn't
get there yet", "would love to chat about it after the demo!". Never make
things up.
"""


class TokenRequest(BaseModel):
    avatarId: str | None = None
    voiceId: str | None = None
    llmId: str | None = None


app = FastAPI(title="Anam Keynoter Spike")


def _api_key() -> str:
    key = os.environ.get("ANAM_API_KEY", "").strip()
    if not key:
        raise HTTPException(
            status_code=503,
            detail=(
                "ANAM_API_KEY is not set. Add `ANAM_API_KEY=...` to "
                "keynoter/.env (sign up at https://lab.anam.ai/register, then "
                "https://lab.anam.ai/api-keys), and restart this server."
            ),
        )
    return key


def _headers(extra: dict[str, str] | None = None) -> dict[str, str]:
    h = {"Authorization": f"Bearer {_api_key()}"}
    if extra:
        h.update(extra)
    return h


@app.get("/")
def index() -> FileResponse:
    return FileResponse(ROOT / "index.html")


@app.get("/embed")
def embed() -> FileResponse:
    """One-click jury demo — no configuration UI, auto-starts with the
    pre-baked avatar + voice from .env."""
    return FileResponse(ROOT / "embed.html")


@app.get("/api/embed-config")
def embed_config() -> JSONResponse:
    return JSONResponse(
        {
            "avatarId": DEFAULT_AVATAR_ID,
            "voiceId": DEFAULT_VOICE_ID,
            "ready": bool(DEFAULT_AVATAR_ID and DEFAULT_VOICE_ID),
        }
    )


@app.get("/health")
def health() -> dict[str, object]:
    return {"ok": True, "has_anam_key": bool(os.environ.get("ANAM_API_KEY"))}


@app.get("/api/voices")
async def list_voices(search: str | None = None) -> JSONResponse:
    params = {"perPage": 100}
    if search:
        params["search"] = search
    async with httpx.AsyncClient(timeout=20.0) as client:
        r = await client.get(f"{ANAM_BASE}/voices", headers=_headers(), params=params)
    if r.status_code >= 400:
        raise HTTPException(r.status_code, r.text)
    return JSONResponse(r.json())


@app.get("/api/voice/{voice_id}")
async def get_voice(voice_id: str) -> JSONResponse:
    """Single-voice lookup so the client can resolve a known custom voiceId
    that may not be in the first page of /api/voices."""
    async with httpx.AsyncClient(timeout=20.0) as client:
        r = await client.get(f"{ANAM_BASE}/voices/{voice_id}", headers=_headers())
    if r.status_code >= 400:
        raise HTTPException(r.status_code, r.text)
    return JSONResponse(r.json())


@app.post("/api/avatar")
async def create_avatar(
    displayName: str = Form(...),
    imageFile: UploadFile = File(...),
) -> JSONResponse:
    """Upload a single photo → one-shot Anam avatar.

    Anam's one-shot pipeline can take up to ~3 min on the free tier under load,
    so we use a generous read timeout and surface httpx errors cleanly.
    """
    content = await imageFile.read()
    files = {
        "imageFile": (
            imageFile.filename or "photo.jpg",
            content,
            imageFile.content_type or "image/jpeg",
        ),
    }
    data = {"displayName": displayName}
    timeout = httpx.Timeout(connect=10.0, read=300.0, write=60.0, pool=10.0)
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            r = await client.post(
                f"{ANAM_BASE}/avatars",
                headers=_headers(),
                data=data,
                files=files,
            )
    except httpx.ReadTimeout:
        raise HTTPException(
            504,
            "Anam took >5 min to process the photo — likely under heavy load. "
            "Wait a minute, then try again.",
        )
    except httpx.RequestError as e:
        raise HTTPException(502, f"Network error talking to Anam: {e}")
    if r.status_code >= 400:
        raise HTTPException(r.status_code, r.text)
    return JSONResponse(r.json())


@app.post("/api/session-token")
async def session_token(req: TokenRequest) -> JSONResponse:
    """Mint an ephemeral session token wired with the Keynoter system prompt.

    The token includes a full PersonaConfig (name + avatarId + voiceId + llmId
    + systemPrompt). Without llmId, Anam falls back to a "legacy" token that
    SDK >=4.x refuses with "Legacy session tokens are no longer supported".
    """
    persona: dict[str, object] = {
        "name": "Édouard (Keynoter)",
        "systemPrompt": KEYNOTER_SYSTEM_PROMPT,
        "llmId": req.llmId or DEFAULT_LLM_ID,
    }
    if req.avatarId:
        persona["avatarId"] = req.avatarId
    if req.voiceId:
        persona["voiceId"] = req.voiceId

    payload = {"personaConfig": persona, "clientLabel": "keynoter-anam-spike"}
    async with httpx.AsyncClient(timeout=20.0) as client:
        r = await client.post(
            f"{ANAM_BASE}/auth/session-token",
            headers=_headers({"Content-Type": "application/json"}),
            json=payload,
        )
    if r.status_code >= 400:
        raise HTTPException(r.status_code, r.text)
    return JSONResponse(r.json())
