#!/usr/bin/env bash
# Boot the Anam Q&A spike on http://127.0.0.1:9002.
#
# Bootstraps its own .venv on first run using `uv` (preferred) or stdlib venv
# + pip. Reads ANAM_API_KEY (+ optional ANAM_AVATAR_ID, ANAM_VOICE_ID,
# ANAM_LLM_ID, GRADBOT_ALLOWED_ORIGIN) from keynoter/.env.

set -euo pipefail

cd "$(dirname "$0")"

VENV=".venv"
PY="$VENV/bin/python"

if [[ ! -x "$PY" ]]; then
  echo "→ Creating Python venv at $VENV …" >&2
  if command -v uv >/dev/null 2>&1; then
    uv venv "$VENV" --python 3.12
    uv pip install --python "$PY" -e .
  else
    python3 -m venv "$VENV"
    "$PY" -m pip install --upgrade pip
    "$PY" -m pip install -e .
  fi
fi

if [[ -z "${ANAM_API_KEY:-}" ]]; then
  if ! grep -q '^ANAM_API_KEY=' ../.env 2>/dev/null; then
    echo "⚠️  ANAM_API_KEY not set — /api/* will 503 until you add it to keynoter/.env." >&2
  fi
fi

exec "$PY" -m uvicorn server:app --host 127.0.0.1 --port "${ANAM_SPIKE_PORT:-9002}" --reload
