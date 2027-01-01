"""Real AI Image Generator supporting Gemini Interactions API and Hugging Face Inference API."""
from __future__ import annotations

import base64
import logging
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict

import httpx

from app.config import Settings

logger = logging.getLogger(__name__)

INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
HF_API_BASE = "https://api-inference.huggingface.co/models"

ALLOWED_ASPECT_RATIOS = {"1:1", "9:16", "16:9", "4:3", "3:4"}


class ImageServiceError(RuntimeError):
    """Raised when image generation is unconfigured or fails upstream."""


@dataclass(frozen=True)
class ImageJobResult:
    image_path: Path
    mime_type: str
    provider_used: str
    model_used: str
    notice: str = ""


def _extract_image_block(data: Dict[str, Any]) -> tuple[str, str]:
    direct = data.get("output_image")
    if isinstance(direct, dict) and isinstance(direct.get("data"), str) and direct["data"]:
        return direct["data"], str(direct.get("mime_type") or "image/png")

    for step in data.get("steps") or []:
        if not isinstance(step, dict) or step.get("type") != "model_output":
            continue
        for block in step.get("content") or []:
            if isinstance(block, dict) and block.get("type") == "image" and block.get("data"):
                return str(block["data"]), str(block.get("mime_type") or "image/png")
    return "", ""


async def _generate_via_gemini(
    prompt: str,
    aspect_ratio: str,
    settings: Settings,
) -> ImageJobResult:
    if not settings.gemini_api_key:
        raise ImageServiceError(
            "GEMINI_API_KEY is not set on Railway. Add a billing-enabled GEMINI_API_KEY in Railway Variables "
            "(or switch IMAGE_PROVIDER=huggingface with a free HF_API_TOKEN)."
        )

    model = settings.image_model or "gemini-3.1-flash-lite-image"
    safe_ratio = aspect_ratio if aspect_ratio in ALLOWED_ASPECT_RATIOS else "1:1"
    payload: Dict[str, Any] = {
        "model": model,
        "input": prompt.strip(),
        "response_format": {
            "type": "image",
            "aspect_ratio": safe_ratio,
        },
        "store": False,
    }

    try:
        async with httpx.AsyncClient(timeout=90.0) as client:
            resp = await client.post(
                INTERACTIONS_URL,
                headers={
                    "x-goog-api-key": settings.gemini_api_key,
                    "Content-Type": "application/json",
                },
                json=payload,
            )
    except httpx.TimeoutException as exc:
        raise ImageServiceError("Image generation timed out. Please try again.") from exc
    except httpx.RequestError as exc:
        raise ImageServiceError("Network error contacting Gemini image API.") from exc

    if resp.status_code != 200:
        detail = ""
        try:
            detail = str((resp.json().get("error") or {}).get("message") or "")
        except Exception:
            detail = resp.text[:160]
        logger.warning("Gemini image error status=%s model=%s", resp.status_code, model)
        if resp.status_code in (401, 403):
            raise ImageServiceError(
                f"Gemini image API access denied (HTTP {resp.status_code}). "
                f"Model '{model}' requires a billing-enabled GEMINI_API_KEY."
            )
        if resp.status_code == 429:
            raise ImageServiceError(
                f"Gemini image quota exceeded (HTTP 429). '{model}' requires a paid/billing-enabled GEMINI_API_KEY, "
                "or switch IMAGE_PROVIDER=huggingface with HF_API_TOKEN."
            )
        raise ImageServiceError(f"Gemini image API failed (HTTP {resp.status_code}). {detail[:120]}".strip())

    data = resp.json()
    b64_data, mime_type = _extract_image_block(data)
    if not b64_data:
        raise ImageServiceError(
            f"Gemini returned no image (status: {data.get('status', 'unknown')}). Try rephrasing your prompt."
        )

    raw_bytes = base64.b64decode(b64_data)
    ext = "jpg" if "jpeg" in mime_type else "png"
    settings.ensure_dirs()
    out_path = settings.temp_media_dir / f"img_gen_{uuid.uuid4().hex[:10]}.{ext}"
    out_path.write_bytes(raw_bytes)
    return ImageJobResult(
        image_path=out_path,
        mime_type=mime_type,
        provider_used="gemini",
        model_used=model,
        notice=f"Generated via Gemini ({model}) · {safe_ratio}",
    )


async def _generate_via_huggingface(
    prompt: str,
    aspect_ratio: str,
    settings: Settings,
) -> ImageJobResult:
    if not settings.hf_api_token:
        raise ImageServiceError(
            "HF_API_TOKEN is not set on Railway. Create a free token at huggingface.co/settings/tokens "
            "and add it as HF_API_TOKEN in Railway Variables."
        )

    model = (settings.hf_image_model or "black-forest-labs/FLUX.1-schnell").strip()
    url = f"{HF_API_BASE}/{model}"
    dim_map = {
        "1:1": (1024, 1024),
        "9:16": (576, 1024),
        "16:9": (1024, 576),
        "4:3": (1024, 768),
        "3:4": (768, 1024),
    }
    width, height = dim_map.get(aspect_ratio, (1024, 1024))
    payload = {
        "inputs": prompt.strip(),
        "parameters": {"width": width, "height": height},
    }

    try:
        async with httpx.AsyncClient(timeout=90.0) as client:
            resp = await client.post(
                url,
                headers={
                    "Authorization": f"Bearer {settings.hf_api_token}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
    except httpx.TimeoutException as exc:
        raise ImageServiceError("Hugging Face image request timed out. Please retry.") from exc
    except httpx.RequestError as exc:
        raise ImageServiceError("Network error contacting Hugging Face Inference API.") from exc

    if resp.status_code != 200:
        if resp.status_code in (401, 403):
            raise ImageServiceError("HF_API_TOKEN was rejected. Check your token permissions on Hugging Face.")
        if resp.status_code == 402:
            raise ImageServiceError("Hugging Face Inference free credits exhausted for this month.")
        if resp.status_code == 503:
            raise ImageServiceError("Image model is waking up on Hugging Face. Please retry in ~20 seconds.")
        raise ImageServiceError(f"Hugging Face image API failed (HTTP {resp.status_code}).")

    content_type = resp.headers.get("content-type", "image/jpeg").split(";")[0].strip().lower()
    if not content_type.startswith("image/"):
        raise ImageServiceError("Hugging Face returned a non-image response. Please try again.")

    ext = "png" if "png" in content_type else "jpg"
    settings.ensure_dirs()
    out_path = settings.temp_media_dir / f"img_gen_{uuid.uuid4().hex[:10]}.{ext}"
    out_path.write_bytes(resp.content)
    return ImageJobResult(
        image_path=out_path,
        mime_type=content_type,
        provider_used="huggingface",
        model_used=model,
        notice=f"Generated via Hugging Face ({model}) · {aspect_ratio}",
    )


async def generate_image(
    prompt: str,
    aspect_ratio: str,
    settings: Settings,
) -> ImageJobResult:
    """Generate a real image via the configured IMAGE_PROVIDER without fake fallbacks."""
    provider = (settings.image_provider or "gemini").strip().lower()
    if provider == "gemini":
        return await _generate_via_gemini(prompt, aspect_ratio, settings)
    if provider == "huggingface":
        return await _generate_via_huggingface(prompt, aspect_ratio, settings)
    raise ImageServiceError(
        "Image generation is disabled (IMAGE_PROVIDER=disabled). "
        "Set IMAGE_PROVIDER=gemini with a billing-enabled GEMINI_API_KEY, "
        "or IMAGE_PROVIDER=huggingface with HF_API_TOKEN on Railway."
    )
