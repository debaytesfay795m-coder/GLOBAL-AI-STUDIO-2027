"""Safe FFmpeg wrapper for aspect-ratio formatting and GLOBAL AI STUDIO watermarking."""
from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

from app.config import SUPPORTED_FORMATS


class MediaError(RuntimeError):
    """Raised when FFmpeg is unavailable or media processing fails."""


def ffmpeg_available() -> bool:
    return shutil.which("ffmpeg") is not None


def _escape_drawtext(text: str) -> str:
    """Escape characters that break FFmpeg drawtext filter syntax."""
    return (
        text.replace("\\", "\\\\")
        .replace(":", "\\:")
        .replace("'", "\\'")
        .replace("%", "\\%")
    )


def apply_watermark_and_format(
    input_path: Path,
    output_path: Path,
    video_format: str = "9:16",
    watermark_text: str = "GLOBAL AI STUDIO",
    include_watermark: bool = True,
) -> Path:
    """Resize/crop to target aspect ratio and burn watermark using shell=False."""
    if not ffmpeg_available():
        raise MediaError("FFmpeg is not installed on this server. Install ffmpeg (or use the included Dockerfile).")

    width, height = SUPPORTED_FORMATS.get(video_format, SUPPORTED_FORMATS["9:16"])
    vf_parts = [
        f"scale={width}:{height}:force_original_aspect_ratio=increase",
        f"crop={width}:{height}",
    ]
    if include_watermark and watermark_text:
        safe_wm = _escape_drawtext(watermark_text)
        vf_parts.append(
            f"drawtext=text='{safe_wm}':fontcolor=white@0.85:fontsize=22:"
            "box=1:boxcolor=black@0.45:boxborderw=8:x=w-tw-18:y=h-th-18"
        )

    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(input_path),
        "-vf",
        ",".join(vf_parts),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "-c:a",
        "aac",
        "-shortest",
        str(output_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=90, check=False)
    if proc.returncode != 0:
        raise MediaError(f"FFmpeg watermark failed: {proc.stderr[-300:]}")
    return output_path


def create_storyboard_video(
    image_path: Path,
    output_path: Path,
    duration_sec: int = 5,
    video_format: str = "9:16",
    watermark_text: str = "GLOBAL AI STUDIO",
    include_watermark: bool = True,
    audio_path: Path | None = None,
) -> Path:
    """Create a real MP4 preview clip from a still frame + optional narration audio."""
    if not ffmpeg_available():
        raise MediaError("FFmpeg is not installed. Run `pkg install ffmpeg` (Termux) or deploy via Dockerfile.")

    width, height = SUPPORTED_FORMATS.get(video_format, SUPPORTED_FORMATS["9:16"])
    safe_duration = max(3, min(15, duration_sec))
    vf_parts = [
        f"scale={width}:{height}:force_original_aspect_ratio=increase",
        f"crop={width}:{height}",
        "zoompan=z='min(zoom+0.0012,1.12)':d=125:s=" + f"{width}x{height}",
    ]
    if include_watermark and watermark_text:
        safe_wm = _escape_drawtext(watermark_text)
        vf_parts.append(
            f"drawtext=text='{safe_wm}':fontcolor=white@0.88:fontsize=22:"
            "box=1:boxcolor=black@0.48:boxborderw=8:x=w-tw-18:y=h-th-18"
        )

    cmd = ["ffmpeg", "-y", "-loop", "1", "-t", str(safe_duration), "-i", str(image_path)]
    if audio_path and audio_path.exists():
        cmd += ["-i", str(audio_path)]

    cmd += [
        "-vf",
        ",".join(vf_parts),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
    ]
    if audio_path and audio_path.exists():
        cmd += ["-c:a", "aac", "-shortest"]
    cmd.append(str(output_path))

    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120, check=False)
    if proc.returncode != 0:
        raise MediaError(f"FFmpeg storyboard render failed: {proc.stderr[-300:]}")
    return output_path
