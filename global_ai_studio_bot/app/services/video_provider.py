"""Video provider adapter supporting a free local storyboard preview and future paid APIs."""
from __future__ import annotations

import uuid
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from app.config import SUPPORTED_FORMATS, Settings, get_effective_quality
from app.services.watermark import create_storyboard_video


@dataclass(frozen=True)
class VideoJobResult:
    video_path: Path
    actual_quality: str
    provider_used: str
    notice: str = ""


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
    draw.text((28, height - overlay_h + 24), f"GLOBAL AI STUDIO  |  {genre.upper()}  |  {video_format}", fill=(125, 211, 252), font=font_title)

    # Simple word wrap so prompt fits cleanly inside the card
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
    """Generate a real MP4 clip using the configured provider and honest quality caps."""
    actual_quality, notice = get_effective_quality(requested_quality, plan_key, settings.video_provider)

    job_id = uuid.uuid4().hex[:10]
    card_path = settings.temp_media_dir / f"card_{job_id}.jpg"
    video_path = settings.temp_media_dir / f"video_{job_id}.mp4"

    # Free prototype mode renders a genuine watermarked MP4 clip locally via FFmpeg.
    # When you purchase a paid video API (Runway, Replicate, Veo, etc.), add its HTTP
    # call in a branch here while keeping the exact same return type and watermark step.
    if settings.video_provider == "storyboard_demo" or not settings.video_api_key:
        provider_note = (
            "Prototype preview rendered locally via FFmpeg (no paid video API key configured yet)."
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
            if card_path.exists():
                card_path.unlink(missing_ok=True)
        return VideoJobResult(
            video_path=video_path,
            actual_quality=actual_quality,
            provider_used="storyboard_demo",
            notice=combined_notice,
        )

    raise RuntimeError(
        f"Provider '{settings.video_provider}' requires implementing its HTTP payload in "
        "app/services/video_provider.py or switching VIDEO_PROVIDER=storyboard_demo."
    )
