"""Video provider adapter supporting Gemini Omni Flash, Replicate, and honest FFmpeg storyboard preview."""
from __future__ import annotations

import asyncio
import base64
import ipaddress
import logging
import mimetypes
import socket
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict
from urllib.parse import urlparse

import httpx
from PIL import Image, ImageDraw, ImageFont

from app.config import SUPPORTED_FORMATS, Settings, get_effective_quality
from app.services.watermark import apply_watermark_and_format, create_storyboard_video, ffmpeg_available

logger = logging.getLogger(__name__)

INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
REPLICATE_PREDICTIONS_URL = "https://api.replicate.com/v1/predictions"


class VideoServiceError(RuntimeError):
    """Raised when a configured video generation provider fails or is missing keys."""


@dataclass(frozen=True)
class VideoJobResult:
    video_path: Path
    actual_quality: str
    provider_used: str
    is_demo: bool = False
    notice: str = ""


def _validate_public_https_url(raw_url: str, allowed_hosts: set[str] | None = None) -> str:
    parsed = urlparse(raw_url)
    if parsed.scheme != "https:" or not parsed.hostname:
        raise VideoServiceError("Upstream provider returned an invalid download URL.")
    host = parsed.hostname.lower()
    if allowed_hosts and host not in allowed_hosts:
        raise VideoServiceError(f"Unexpected upstream video host: {host}")
    try:
        infos = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
        for info in infos:
            ip = ipaddress.ip_address(info[4][0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                raise VideoServiceError("Blocked non-public upstream video address.")
    except socket.gaierror as exc:
        raise VideoServiceError("Could not resolve upstream video host.") from exc
    return raw_url


def _render_title_card(
    prompt: str,
    genre: str,
    video_format: str,
    output_path: Path,
    base_image: Path | None = None,
) -> Path:
    width, height = SUPPORTED_FORMATS.get(video_format, SUPPORTED_FORMATS["9:16"])
    if base_image and base_image.exists():
        img = Image.open(base_image).convert("RGB").resize((width, height))
    else:
        img = Image.new("RGB", (width, height), (15, 23, 42))
        draw_bg = ImageDraw.Draw(img)
        for y in range(height):
            shade = int(15 + (y / max(1, height)) * 32)
            draw_bg.line([(0, y), (width, y)], fill=(shade, shade + 12, shade + 44))

    draw = ImageDraw.Draw(img, "RGBA")
    overlay_h = max(160, height // 3)
    draw.rectangle([(0, height - overlay_h), (width, height)], fill=(11, 17, 32, 195))

    font_title = ImageFont.load_default()
    draw.text(
        (28, height - overlay_h + 24),
        f"DEMO STORYBOARD  |  {genre.upper()}  |  {video_format}",
        fill=(125, 211, 252),
        font=font_title,
    )

    words = prompt.strip().split()
    lines, current = [], ""
    for w in words:
        candidate = f"{current} {w}".strip()
        if len(candidate) > 42:
            lines.append(candidate)
            current = ""
        else:
            current = candidate
    if current:
        lines.append(current)
    for idx, line in enumerate(lines[:5]):
        draw.text((28, height - overlay_h + 58 + idx * 20), line, fill=(241, 245, 249), font=font_title)

    img.save(output_path, "JPEG", quality=92)
    return output_path


async def _generate_via_gemini_omni(
    prompt: str,
    video_format: str,
    actual_quality: str,
    settings: Settings,
    source_image: Path | None,
    raw_video_path: Path,
) -> tuple[str, str]:
    api_key = settings.video_api_key or settings.gemini_api_key
    if not api_key:
        raise VideoServiceError(
            "VIDEO_PROVIDER=gemini_omni requires a billing-enabled GEMINI_API_KEY (or VIDEO_API_KEY) on Railway."
        )

    aspect = "9:16" if video_format == "9:16" else "16:9"
    extra_note = ""
    if video_format == "1:1":
        extra_note = "1:1 is not natively supported by Gemini Omni Flash; rendered in 16:9."

    resolution_map = {"480p": "720p", "720p": "720p", "1080p": "1080p", "4k": "4k"}
    resolution = resolution_map.get(actual_quality, "720p")
    model = settings.video_model or "gemini-omni-1.2-flash"

    if source_image and source_image.exists():
        mime_type = mimetypes.guess_type(str(source_image))[0] or "image/jpeg"
        b64_img = base64.b64encode(source_image.read_bytes()).decode("ascii")
        input_payload: Any = [
            {"type": "image", "mime_type": mime_type, "data": b64_img},
            {"type": "text", "text": prompt.strip()},
        ]
    else:
        input_payload = prompt.strip()

    payload: Dict[str, Any] = {
        "model": model,
        "input": input_payload,
        "background": False,
        "store": False,
        "stream": False,
        "response_format": {
            "type": "video",
            "aspect_ratio": aspect,
            "duration": "5s",
            "resolution": resolution,
        },
    }

    try:
        async with httpx.AsyncClient(timeout=300.0) as client:
            resp = await client.post(
                INTERACTIONS_URL,
                headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                json=payload,
            )
            if resp.status_code != 200:
                detail = ""
                try:
                    detail = str((resp.json().get("error") or {}).get("message") or "")
                except Exception:
                    detail = resp.text[:160]
                logger.warning("Gemini Omni video error status=%s", resp.status_code)
                if resp.status_code in (401, 403):
                    raise VideoServiceError(
                        f"Gemini Video API denied (HTTP {resp.status_code}). '{model}' requires a billing-enabled GEMINI_API_KEY."
                    )
                if resp.status_code == 429:
                    raise VideoServiceError(
                        f"Gemini Video API quota reached (HTTP 429). '{model}' requires a paid Gemini API tier."
                    )
                raise VideoServiceError(f"Gemini Video API failed (HTTP {resp.status_code}). {detail[:120]}".strip())

            data = resp.json()
            video_part = data.get("output_video") or {}
            if isinstance(video_part, dict) and video_part.get("data"):
                raw_video_path.write_bytes(base64.b64decode(video_part["data"]))
            elif isinstance(video_part, dict) and video_part.get("uri"):
                safe_uri = _validate_public_https_url(
                    str(video_part["uri"]),
                    allowed_hosts={"generativelanguage.googleapis.com"},
                )
                dl = await client.get(safe_uri, headers={"x-goog-api-key": api_key})
                if dl.status_code != 200:
                    raise VideoServiceError(f"Video download failed (HTTP {dl.status_code}).")
                raw_video_path.write_bytes(dl.content)
            else:
                raise VideoServiceError(
                    f"Gemini returned no video output (status: {data.get('status', 'unknown')})."
                )
    except httpx.TimeoutException as exc:
        raise VideoServiceError("Real AI video generation timed out (5 min limit). Please try again.") from exc
    except httpx.RequestError as exc:
        raise VideoServiceError("Network error reaching Gemini Video API.") from exc

    return f"Generated with Gemini Omni Flash ({model}, {resolution}).", extra_note


async def _generate_via_replicate(
    prompt: str,
    video_format: str,
    settings: Settings,
    source_image: Path | None,
    raw_video_path: Path,
) -> str:
    if not settings.video_api_key:
        raise VideoServiceError(
            "VIDEO_PROVIDER=replicate requires VIDEO_API_KEY (your Replicate token) in Railway Variables."
        )
    if not settings.video_model or "/" not in settings.video_model:
        raise VideoServiceError(
            "Set VIDEO_MODEL to a valid Replicate model (for example 'minimax/video-01') in Railway Variables."
        )

    input_body: Dict[str, Any] = {"prompt": prompt.strip()}
    if source_image and source_image.exists():
        mime_type = mimetypes.guess_type(str(source_image))[0] or "image/jpeg"
        b64_img = base64.b64encode(source_image.read_bytes()).decode("ascii")
        input_body["first_frame_image"] = f"data:{mime_type};base64,{b64_img}"
    else:
        input_body["aspect_ratio"] = video_format if video_format in ("9:16", "16:9", "1:1") else "9:16"

    headers = {
        "Authorization": f"Bearer {settings.video_api_key}",
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(timeout=180.0) as client:
            start = await client.post(
                f"{REPLICATE_PREDICTIONS_URL}",
                headers=headers,
                json={"model": settings.video_model, "input": input_body},
            )
            if start.status_code not in (200, 201):
                raise VideoServiceError(f"Replicate API rejected request (HTTP {start.status_code}).")
            pred = start.json()
            poll_url = (pred.get("urls") or {}).get("get")
            if not poll_url:
                raise VideoServiceError("Replicate returned no prediction polling URL.")
            poll_url = _validate_public_https_url(poll_url, allowed_hosts={"api.replicate.com"})

            for _ in range(45):
                status = pred.get("status")
                if status == "succeeded":
                    break
                if status in ("failed", "canceled"):
                    raise VideoServiceError(f"Replicate video job {status}: {pred.get('error') or 'unknown error'}")
                await asyncio.sleep(3)
                p = await client.get(poll_url, headers=headers)
                if p.status_code != 200:
                    raise VideoServiceError(f"Replicate polling error (HTTP {p.status_code}).")
                pred = p.json()
            else:
                raise VideoServiceError("Replicate video generation timed out.")

            output = pred.get("output")
            video_url = output[0] if isinstance(output, list) and output else output
            if not isinstance(video_url, str):
                raise VideoServiceError("Replicate completed without a video URL.")
            safe_url = _validate_public_https_url(video_url)
            dl = await client.get(safe_url)
            if dl.status_code != 200:
                raise VideoServiceError(f"Failed to download Replicate video (HTTP {dl.status_code}).")
            raw_video_path.write_bytes(dl.content)
    except httpx.RequestError as exc:
        raise VideoServiceError("Network error contacting Replicate video API.") from exc

    return f"Generated with Replicate ({settings.video_model})."


async def generate_video(
    prompt: str,
    video_format: str,
    requested_quality: str,
    genre: str,
    plan_key: str,
    settings: Settings,
    source_image: Path | None = None,
    audio_path: Path | None = None,
    include_watermark: bool = True,
) -> VideoJobResult:
    """Generate a real AI video clip when a paid provider is configured, or an honest FFmpeg storyboard preview."""
    actual_quality, notice = get_effective_quality(requested_quality, plan_key, settings.video_provider)

    job_id = uuid.uuid4().hex[:10]
    card_path = settings.temp_media_dir / f"card_{job_id}.jpg"
    raw_video_path = settings.temp_media_dir / f"raw_{job_id}.mp4"
    video_path = settings.temp_media_dir / f"video_{job_id}.mp4"
    settings.ensure_dirs()

    # 1. Real AI Video Generation via Gemini Omni Flash (Veo)
    if settings.video_provider == "gemini_omni":
        provider_msg, extra_note = await _generate_via_gemini_omni(
            prompt=prompt,
            video_format=video_format,
            actual_quality=actual_quality,
            settings=settings,
            source_image=source_image,
            raw_video_path=raw_video_path,
        )
        try:
            if include_watermark and ffmpeg_available():
                apply_watermark_and_format(
                    raw_video_path,
                    video_path,
                    video_format=video_format,
                    watermark_text=settings.brand_watermark,
                    include_watermark=True,
                )
                raw_video_path.unlink(missing_ok=True)
            else:
                raw_video_path.replace(video_path)
        except Exception:
            raw_video_path.replace(video_path)
        return VideoJobResult(
            video_path=video_path,
            actual_quality=actual_quality,
            provider_used="gemini_omni",
            is_demo=False,
            notice=" ".join(p for p in [provider_msg, extra_note, notice] if p),
        )

    # 2. Real AI Video Generation via Replicate
    if settings.video_provider == "replicate":
        provider_msg = await _generate_via_replicate(
            prompt=prompt,
            video_format=video_format,
            settings=settings,
            source_image=source_image,
            raw_video_path=raw_video_path,
        )
        try:
            if include_watermark and ffmpeg_available():
                apply_watermark_and_format(
                    raw_video_path,
                    video_path,
                    video_format=video_format,
                    watermark_text=settings.brand_watermark,
                    include_watermark=True,
                )
                raw_video_path.unlink(missing_ok=True)
            else:
                raw_video_path.replace(video_path)
        except Exception:
            raw_video_path.replace(video_path)
        return VideoJobResult(
            video_path=video_path,
            actual_quality=actual_quality,
            provider_used="replicate",
            is_demo=False,
            notice=" ".join(p for p in [provider_msg, notice] if p),
        )

    # 3. Explicit Storyboard Demo Preview (honestly labeled as NOT AI video)
    if settings.video_provider == "storyboard_demo":
        provider_note = (
            "DEMO STORYBOARD PREVIEW (FFmpeg) — Not real AI video. "
            "Set VIDEO_PROVIDER=gemini_omni (with billing-enabled GEMINI_API_KEY) "
            "or VIDEO_PROVIDER=replicate (with VIDEO_API_KEY + VIDEO_MODEL) on Railway."
        )
        combined_notice = f"{notice} {provider_note}".strip()
        _render_title_card(prompt, genre, video_format, card_path, base_image=source_image)
        try:
            create_storyboard_video(
                image_path=card_path,
                output_path=video_path,
                duration_sec=5,
                video_format=video_format,
                watermark_text=settings.brand_watermark,
                include_watermark=include_watermark,
                audio_path=audio_path,
            )
        finally:
            card_path.unlink(missing_ok=True)
        return VideoJobResult(
            video_path=video_path,
            actual_quality=actual_quality,
            provider_used="storyboard_demo",
            is_demo=True,
            notice=combined_notice,
        )

    raise VideoServiceError(
        f"Unknown VIDEO_PROVIDER '{settings.video_provider}'. Use 'gemini_omni', 'replicate', or 'storyboard_demo'."
    )
