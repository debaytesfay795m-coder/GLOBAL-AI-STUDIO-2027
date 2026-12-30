"""AI Script Writer powered by the Gemini Interactions API (gemini-helium)."""
from __future__ import annotations

import logging
from typing import Any, Dict

import httpx

logger = logging.getLogger(__name__)

LANG_NAMES: Dict[str, str] = {
    "ti": "Tigrinya (ትግርኛ)",
    "am": "Amharic (አማርኛ)",
    "en": "English",
}

INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"


class ScriptServiceError(RuntimeError):
    """Raised when the AI script service is unconfigured or returns an error."""


def _extract_interaction_text(data: Dict[str, Any]) -> str:
    """Read output text cleanly from Gemini Interactions API response shapes."""
    direct = data.get("output_text")
    if isinstance(direct, str) and direct.strip():
        return direct.strip()

    chunks: list[str] = []
    for step in data.get("steps") or []:
        if not isinstance(step, dict) or step.get("type") != "model_output":
            continue
        for block in step.get("content") or []:
            if isinstance(block, dict) and block.get("type") == "text":
                txt = block.get("text")
                if isinstance(txt, str) and txt:
                    chunks.append(txt)
    if chunks:
        return "".join(chunks).strip()

    # Fallback compatibility for older response formats
    for cand in data.get("candidates") or []:
        for part in (cand.get("content") or {}).get("parts") or []:
            txt = part.get("text")
            if isinstance(txt, str) and txt:
                chunks.append(txt)
    return "".join(chunks).strip()


def _format_http_error(status: int, detail: str, model: str) -> str:
    if status in (401, 403):
        return (
            "GEMINI_API_KEY was rejected (HTTP %s). Verify the key in Railway Variables." % status
        )
    if status == 404:
        return (
            f"Script model '{model}' was not found (HTTP 404). Set GEMINI_MODEL=gemini-helium in Railway Variables."
        )
    if status == 429:
        return (
            "Gemini API quota reached (HTTP 429). Wait a minute or enable billing on your GEMINI_API_KEY."
        )
    if status == 400:
        return f"Gemini API rejected the request (HTTP 400). {detail[:140]}".strip()
    return f"AI Script service returned HTTP {status}. {detail[:120]}".strip()


async def generate_script(
    topic: str,
    language: str,
    genre: str,
    video_format: str,
    api_key: str,
    model: str = "gemini-helium",
) -> str:
    """Call Gemini Interactions API to write a real 3-scene short video script."""
    if not api_key:
        raise ScriptServiceError(
            "GEMINI_API_KEY is not configured yet. Add your Gemini API key in Railway Variables "
            "to enable live AI Script Writer responses."
        )

    safe_model = (model or "gemini-helium").strip()
    lang_label = LANG_NAMES.get(language, "English")
    system_prompt = (
        f"You are the AI Script Writer for GLOBAL AI STUDIO. "
        f"Write the title, hook, scene headings, and spoken narration strictly in {lang_label}. "
        f"Write visual prompts in English so video and image models understand them accurately. "
        f"Target genre: {genre}. Target aspect ratio: {video_format}. "
        f"Write exactly 3 short scenes (15-25 seconds total). "
        f"For each scene clearly format: Scene #, Heading, Narration, Visual Prompt. "
        f"Keep total output concise (under 240 words) so it reads cleanly on Android."
    )

    payload: Dict[str, Any] = {
        "model": safe_model,
        "input": f"Write a short video script for this topic: {topic.strip()}",
        "system_instruction": system_prompt,
        "generation_config": {"thinking_level": "low"},
        "store": False,
    }

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(
                INTERACTIONS_URL,
                headers={
                    "x-goog-api-key": api_key,
                    "Content-Type": "application/json",
                },
                json=payload,
            )
            if resp.status_code != 200:
                detail = ""
                try:
                    err_json = resp.json()
                    detail = str((err_json.get("error") or {}).get("message") or "")
                except Exception:
                    detail = resp.text[:160]
                logger.warning("Gemini Interactions API error status=%s model=%s", resp.status_code, safe_model)
                raise ScriptServiceError(_format_http_error(resp.status_code, detail, safe_model))
            data = resp.json()
    except httpx.TimeoutException as exc:
        logger.warning("Gemini Script Writer timeout: %s", exc)
        raise ScriptServiceError("Script Writer timed out. Please try a shorter prompt or retry.") from exc
    except httpx.RequestError as exc:
        logger.warning("Gemini network error: %s", exc)
        raise ScriptServiceError("Could not reach the Gemini API. Please check connection and retry.") from exc

    text = _extract_interaction_text(data)
    if not text:
        status = data.get("status", "unknown")
        raise ScriptServiceError(f"Gemini returned an empty script (status: {status}). Please try again.")
    return text
