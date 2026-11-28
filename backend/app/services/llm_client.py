"""Minimal OpenAI-compatible LLM client.

Returns None (never raises) when the LLM is disabled or unreachable, so callers
can always fall back to deterministic responses. Never logs or returns raw
provider errors or API keys.
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from pathlib import Path
from typing import Optional

_TIMEOUT_SECONDS = 15
_DEFAULT_BASE_URL = "https://api.openai.com/v1"
_REPO_ROOT = Path(__file__).resolve().parents[3]

_dotenv_cache: Optional[dict] = None


def _dotenv() -> dict:
    """Repo-root .env values, used only for vars not already in the environment.

    `npm run dev:api` spawns uvicorn without loading .env, so read it here
    (stdlib only — python-dotenv is not a dependency).
    """
    global _dotenv_cache
    if _dotenv_cache is None:
        _dotenv_cache = {}
        try:
            for line in (_REPO_ROOT / ".env").read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, _, value = line.partition("=")
                _dotenv_cache[key.strip()] = value.strip()
        except OSError:
            pass
    return _dotenv_cache


def _getenv(name: str) -> Optional[str]:
    return os.getenv(name) or _dotenv().get(name)


def _env() -> tuple[Optional[str], Optional[str], str]:
    api_key = _getenv("LLM_API_KEY") or None
    model = _getenv("LLM_MODEL") or "gpt-4o-mini"
    base_url = (_getenv("LLM_BASE_URL") or _DEFAULT_BASE_URL).rstrip("/")
    return api_key, model, base_url


def generate_reply(system_prompt: str, user_message: str) -> Optional[str]:
    """Call the chat-completions endpoint; return the reply text or None."""
    if (_getenv("MOCK_LLM") or "").strip().lower() == "true":
        return None
    api_key, model, base_url = _env()
    if not api_key:
        return None

    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
    }
    req = urllib.request.Request(
        f"{base_url}/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=_TIMEOUT_SECONDS) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        return body["choices"][0]["message"]["content"]
    except Exception:
        return None
