# Anam live Q&A spike

A two-page Anam.ai server that powers Keynoter's **/qa** route: a one-click
"talk to Édouard live" experience grounded in the project context — the jury
clicks once and is in a real-time conversation with the avatar.

- **`/`** — full configurator (upload photo, pick voice, create avatar). Used
  once to provision the persona, then stash the IDs in `.env`.
- **`/embed`** — one-click, no configuration UI. Reads the pre-baked avatar /
  voice from env vars. This is what `/qa` iframes.

Powered by [Anam.ai](https://anam.ai). Sub-second latency (~180 ms agent
response, ~900 ms end-to-end). Custom photo + cloned voice both supported on
the Professional plan.

## Run

```sh
cd keynoter/anam-spike
./run.sh
```

`run.sh` bootstraps its own `.venv` on first launch (uv preferred, stdlib pip
fallback). Then boots uvicorn on `127.0.0.1:9002`.

## Required env (in `keynoter/.env`)

```env
# Anam.ai API key (https://lab.anam.ai/api-keys)
ANAM_API_KEY=...

# Optional, for /embed (one-click jury demo). Without these the page shows
# "Embed not configured" — use / to provision them first.
ANAM_AVATAR_ID=...
ANAM_VOICE_ID=...

# Optional, defaults to ANAM_GPT_4O_MINI_V1
ANAM_LLM_ID=...

# Optional, defaults to http://localhost:3000
GRADBOT_ALLOWED_ORIGIN=http://localhost:3000
```

## Provision flow (do this once)

1. Sign up at <https://lab.anam.ai/register> (email only, no credit card for
   the free tier; Professional is required if you want to clone your own
   voice).
2. Create an API key at <https://lab.anam.ai/api-keys> and put it in
   `keynoter/.env` as `ANAM_API_KEY=...`.
3. `./run.sh`, then open <http://127.0.0.1:9002/>.
4. **Take or upload a photo** → "Create avatar" (~30–60 s on Anam's one-shot
   pipeline). The avatar ID is auto-saved in your browser's localStorage and
   echoed to the status panel — copy it.
5. (Optional) Upload a voice sample via the Anam Lab if you're on the Pro
   plan; copy the resulting voice ID.
6. Add both IDs to `keynoter/.env`:
   ```
   ANAM_AVATAR_ID=<avatar uuid>
   ANAM_VOICE_ID=<voice uuid>
   ```
7. Restart `./run.sh`. Now <http://127.0.0.1:9002/embed> auto-starts with that
   persona — and that's what the Keynoter `/qa` page iframes.

## API surface

| Route | Method | Purpose |
| --- | --- | --- |
| `/` | GET | Full configurator UI (provision avatar / voice). |
| `/embed` | GET | One-click conversation UI (no config) — used by /qa iframe. |
| `/health` | GET | `{ok, has_anam_key}`. |
| `/api/voices` | GET | Proxies Anam voice catalog. |
| `/api/voice/{id}` | GET | Single-voice lookup (useful for IDs past page 1). |
| `/api/avatar` | POST | Multipart photo → one-shot avatar create. 5-min timeout. |
| `/api/session-token` | POST | Mints an ephemeral persona token with the Keynoter system prompt + given avatar/voice/llm. |
| `/api/embed-config` | GET | Returns `{avatarId, voiceId, ready}` for the embed page. |

## Files

- `server.py` — FastAPI broker. Contains `KEYNOTER_SYSTEM_PROMPT` (edit this
  to tweak Édouard's tone / facts).
- `index.html` — full configurator (photo upload, voice picker, etc.).
- `embed.html` — minimal one-click conversation page.
- `pyproject.toml` — standalone Python deps (fastapi, uvicorn, httpx, etc.).
- `run.sh` — venv bootstrap + uvicorn launcher.

## Common errors

| Error | Fix |
| --- | --- |
| `503 ANAM_API_KEY is not set` | Add it to `keynoter/.env`, restart. |
| `401 Unauthorized` | Bad / revoked key. Regenerate at Anam Lab. |
| `Legacy session tokens are no longer supported` | Session token was minted without `avatarId + voiceId + llmId`. The current code includes all three; this only triggers if you've pruned the persona config. |
| `Maximum concurrent one-shot avatars reached` | Anam caps custom avatars (3 on Pro). Delete one in the Lab or via `DELETE /v1/avatars/{id}`. |
| Avatar `422 Unprocessable Entity` | Photo too dark / no face / wrong format. Use a clear front-facing JPG/PNG/WebP <4.5 MB. |
| `voice cloning` returns 403 | Free tier — upgrade or use a stock voice. |
| Black video square | Anam region slow to assign a worker. Refresh; check <https://status.anam.ai/>. |

## Notes

- The `/embed` page is what `app/qa/page.tsx` iframes. The `/qa` Next.js page
  is the user-facing entry point (CTA "Connect with Édouard"); the heavy
  lifting (WebRTC, persona, etc.) happens here in the iframe.
- We did NOT plumb our existing Gradium voice clone into Anam. Anam owns its
  full STT → LLM → TTS pipeline; injecting an external TTS would break the
  realtime sync. Anam's own voice clone (paywalled on Pro) is the right path.
- Tweak `KEYNOTER_SYSTEM_PROMPT` in `server.py` and restart `./run.sh` to
  change Édouard's tone or facts. No client-side prompt code.
