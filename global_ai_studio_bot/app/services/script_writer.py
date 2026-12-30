"""AI Script Writer powered by Gemini REST API with safe error handling."""
from __future__ import annotations

import logging
from typing import Dict

import httpx

logger = logging.getLogger(__name__)

LANG_NAMES: Dict[str, str] = {
    "ti": "Tigrinya (ትግርኛ)",
    "am": "Amharic (አማርኛ)",
    "en": "English",
}


class ScriptServiceError(RuntimeError):
    """Raised when the AI script service is unconfigured or unavailable."""


async def generate_script(
    topic: str,
    language: str,
    genre: str,
    video_format: str,
    api_key: str,
    model: str = "gemini-2.5-flash",
) -> str:
    """Call Gemini REST API to write a concise multi-scene short video script."""
    if not api_key:
        raise ScriptServiceError(
            "GEMINI_API_KEY is not configured yet. Add your free key from aistudio.google.com "
            "to enable live AI Script Writer responses."
        )

    lang_label = LANG_NAMES.get(language, "English")
    system_prompt = (
        f"You are a concise short-form video script writer for GLOBAL AI STUDIO. "
        f"Write strictly in {lang_label}. "
        f"Target genre: {genre}. Target aspect ratio: {video_format}. "
        f"Keep the script to 3 short scenes (15-30 seconds total). "
        f"For each scene include: Scene Title, Spoken Narration, and Visual Prompt. "
        f"Keep total output under 260 words so it reads cleanly on a Telegram phone screen."
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    payload = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"parts": [{"text": topic.strip()}]}],
        "generationConfig": {"maxOutputTokens": 600},
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, params={"key": api_key}, json=payload)
            if resp.status_code != 200:
                logger.warning("Gemini API error status=%s", resp.status_code)
                raise ScriptServiceError(f"AI Script service returned HTTP {resp.status_code}. Check your key or quota.")
            data = resp.json()
    except httpx.RequestError as exc:
        logger.warning("Gemini network error: %s", exc)
        raise ScriptServiceError("Could not reach the AI Script service. Please try again.") from exc

    candidates = data.get("candidates") or []
    if not candidates:
        raise ScriptServiceError("AI Script service returned no content for that prompt.")

    parts = candidates[0].get("content", {}).get("parts") or []
    text = "".join(part.get("text", "") for part in parts).strip()
    if not text:
        raise ScriptServiceError("AI Script service returned an empty script.")
    return text
