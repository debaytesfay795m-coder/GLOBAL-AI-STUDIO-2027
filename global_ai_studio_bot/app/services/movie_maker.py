"""AI Movie Maker pipeline combining Script Writer + Voice Generator + Video Provider."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from app.config import Settings
from app.services.script_writer import ScriptServiceError, generate_script
from app.services.video_provider import VideoJobResult, generate_video
from app.services.voice_service import synthesize_voice


@dataclass(frozen=True)
class MovieResult:
    script: str
    script_is_fallback: bool
    script_notice: str
    video: VideoJobResult
    voice_disclosure: str
    audio_path: Path | None


async def create_mini_movie(
    idea: str,
    language: str,
    genre: str,
    video_format: str,
    quality: str,
    voice_gender: str,
    plan_key: str,
    settings: Settings,
    include_watermark: bool = True,
) -> MovieResult:
    """Orchestrate a compact 3-scene mini movie end-to-end with honest disclosures."""
    script_is_fallback = False
    script_notice = ""
    try:
        script = await generate_script(
            topic=idea,
            language=language,
            genre=genre,
            video_format=video_format,
            api_key=settings.gemini_api_key,
            model=settings.gemini_model,
        )
        narration_text = script[:280]
    except ScriptServiceError as exc:
        script_is_fallback = True
        script_notice = f"Script fallback outline used (Gemini unavailable: {exc})"
        script = (
            f"[OUTLINE FALLBACK — NOT AI-GENERATED]\n"
            f"Scene 1 — Opening ({genre})\n"
            f"Visual: Wide establishing shot inspired by '{idea[:90]}'.\n"
            f"Narration: {idea[:120]}\n\n"
            "Scene 2 — Turning Point\n"
            "Visual: Closer angle showing action and atmosphere.\n\n"
            "Scene 3 — Closing Frame\n"
            f"Visual: Fade to {settings.brand_watermark} end card."
        )
        narration_text = idea[:240]

    voice_res = await synthesize_voice(
        text=narration_text,
        language=language,
        gender=voice_gender,
        output_dir=settings.temp_media_dir,
    )

    video_res = await generate_video(
        prompt=idea,
        video_format=video_format,
        requested_quality=quality,
        genre=genre,
        plan_key=plan_key,
        settings=settings,
        audio_path=voice_res.audio_path,
        include_watermark=include_watermark,
    )

    return MovieResult(
        script=script,
        script_is_fallback=script_is_fallback,
        script_notice=script_notice,
        video=video_res,
        voice_disclosure=voice_res.disclosure,
        audio_path=voice_res.audio_path,
    )
