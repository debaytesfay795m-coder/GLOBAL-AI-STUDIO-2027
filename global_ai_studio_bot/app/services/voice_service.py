"""AI Voice Generator using free edge-tts Neural voices with honest language limits."""
from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass
from pathlib import Path

import edge_tts

logger = logging.getLogger(__name__)

# Real edge-tts voices verified to exist for English and Amharic.
# Native Tigrinya neural voices are not yet offered by free edge-tts.
VOICE_MAP: dict[tuple[str, str], str] = {
    ("en", "female"): "en-US-AriaNeural",
    ("en", "male"): "en-US-GuyNeural",
    ("am", "female"): "am-ET-MekdesNeural",
    ("am", "male"): "am-ET-AmehaNeural",
    # Honest fallback for Tigrinya: use Amharic Ethiopic voice with a clear disclosure note.
    ("ti", "female"): "am-ET-MekdesNeural",
    ("ti", "male"): "am-ET-AmehaNeural",
}


@dataclass(frozen=True)
class VoiceResult:
    audio_path: Path
    voice_name: str
    disclosure: str = ""


async def synthesize_voice(
    text: str,
    language: str,
    gender: str,
    output_dir: Path,
) -> VoiceResult:
    """Convert text to an MP3 audio file with Male/Female neural voice selection."""
    output_dir.mkdir(parents=True, exist_ok=True)
    safe_gender = "male" if gender == "male" else "female"
    voice_name = VOICE_MAP.get((language, safe_gender), VOICE_MAP[("en", safe_gender)])

    disclosure = ""
    if language == "ti":
        disclosure = (
            "Note: Free edge-tts does not currently include a native Tigrinya neural voice. "
            "Generated using the closest Ethiopic voice (Amharic). Switch to English or connect a "
            "paid multilingual TTS provider when scaling."
        )

    out_path = output_dir / f"voice_{uuid.uuid4().hex[:10]}.mp3"
    communicate = edge_tts.Communicate(text=text[:600], voice=voice_name)
    await communicate.save(str(out_path))
    return VoiceResult(audio_path=out_path, voice_name=voice_name, disclosure=disclosure)
