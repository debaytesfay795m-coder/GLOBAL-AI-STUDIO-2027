"""Central configuration, plan definitions, and real provider limits."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Set

try:
    from dotenv import load_dotenv
except ImportError:
    def load_dotenv() -> bool:
        return False

load_dotenv()


def _parse_admin_ids(raw: str) -> Set[int]:
    ids: Set[int] = set()
    for part in raw.split(","):
        item = part.strip()
        if item.isdigit():
            ids.add(int(item))
    return ids


@dataclass(frozen=True)
class PlanRule:
    name: str
    daily_credits: int
    max_quality: str
    max_duration_sec: int
    watermark_required: bool
    monthly_price_usd: float
    notes: str


@dataclass(frozen=True)
class QualityOption:
    code: str
    label: str
    supported_on_demo: bool
    min_plan: str
    note: str


PLANS: Dict[str, PlanRule] = {
    "free": PlanRule(
        name="Free",
        daily_credits=3,
        max_quality="480p",
        max_duration_sec=5,
        watermark_required=True,
        monthly_price_usd=0.0,
        notes="Prototype tier — 480p demo previews, daily limit enforced.",
    ),
    "creator": PlanRule(
        name="Creator",
        daily_credits=15,
        max_quality="720p",
        max_duration_sec=10,
        watermark_required=True,
        monthly_price_usd=9.0,
        notes="Future paid plan (Telebirr / Bank of Abyssinia / CBE).",
    ),
    "pro": PlanRule(
        name="Pro",
        daily_credits=40,
        max_quality="1080p",
        max_duration_sec=15,
        watermark_required=False,
        monthly_price_usd=24.0,
        notes="4K only when the connected provider explicitly supports it.",
    ),
}

QUALITY_OPTIONS: Dict[str, QualityOption] = {
    "480p": QualityOption("480p", "480p (Fast)", True, "free", "Supported on prototype & all plans."),
    "720p": QualityOption("720p", "720p (HD)", True, "creator", "Supported with HD video provider key."),
    "1080p": QualityOption("1080p", "1080p (Full HD)", False, "pro", "Requires paid video API tier."),
    "4k": QualityOption("4k", "4K (Ultra HD)", False, "pro", "Unavailable on current prototype provider."),
}

SUPPORTED_FORMATS: Dict[str, tuple[int, int]] = {
    "9:16": (480, 854),
    "16:9": (854, 480),
    "1:1": (640, 640),
}

SUPPORTED_GENRES: List[str] = [
    "cinematic",
    "documentary",
    "education",
    "music",
    "news",
    "story",
    "business",
]

QUALITY_ORDER = {"480p": 1, "720p": 2, "1080p": 3, "4k": 4}


@dataclass(frozen=True)
class Settings:
    telegram_bot_token: str = field(default_factory=lambda: os.getenv("TELEGRAM_BOT_TOKEN", "").strip())
    admin_user_ids: Set[int] = field(default_factory=lambda: _parse_admin_ids(os.getenv("ADMIN_USER_IDS", "")))
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", "").strip())
    gemini_model: str = field(default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip())
    video_provider: str = field(default_factory=lambda: os.getenv("VIDEO_PROVIDER", "storyboard_demo").strip().lower())
    video_api_key: str = field(default_factory=lambda: os.getenv("VIDEO_API_KEY", "").strip())
    video_api_base_url: str = field(default_factory=lambda: os.getenv("VIDEO_API_BASE_URL", "").strip())
    database_path: Path = field(default_factory=lambda: Path(os.getenv("DATABASE_PATH", "data/global_ai_studio.db")))
    temp_media_dir: Path = field(default_factory=lambda: Path(os.getenv("TEMP_MEDIA_DIR", "tmp_media")))
    max_history_per_user: int = field(default_factory=lambda: max(5, int(os.getenv("MAX_HISTORY_PER_USER", "20"))))
    brand_watermark: str = field(default_factory=lambda: os.getenv("BRAND_WATERMARK", "GLOBAL AI STUDIO").strip())
    default_daily_free_credits: int = field(default_factory=lambda: max(1, int(os.getenv("DEFAULT_DAILY_FREE_CREDITS", "3"))))
    max_prompt_length: int = field(default_factory=lambda: max(100, int(os.getenv("MAX_PROMPT_LENGTH", "800"))))
    max_requests_per_minute: int = field(default_factory=lambda: max(2, int(os.getenv("MAX_REQUESTS_PER_MINUTE", "10"))))
    port: int = field(default_factory=lambda: int(os.getenv("PORT", "8080")))
    miniapp_url: str = field(
        default_factory=lambda: (
            os.getenv("MINIAPP_URL", "").strip()
            or (
                f"https://{os.getenv('RAILWAY_PUBLIC_DOMAIN', '').strip()}"
                if os.getenv("RAILWAY_PUBLIC_DOMAIN", "").strip()
                else ""
            )
        )
    )
    log_level: str = field(default_factory=lambda: os.getenv("LOG_LEVEL", "INFO").upper())

    def ensure_dirs(self) -> None:
        self.database_path.parent.mkdir(parents=True, exist_ok=True)
        self.temp_media_dir.mkdir(parents=True, exist_ok=True)

    def validate_for_bot(self) -> None:
        if not self.telegram_bot_token or self.telegram_bot_token == "YOUR_TELEGRAM_BOT_TOKEN_HERE":
            raise RuntimeError(
                "TELEGRAM_BOT_TOKEN is missing. Open @BotFather in Telegram, copy your token, "
                "and add it to your .env file or host Secrets panel."
            )


def get_effective_quality(requested: str, plan_key: str, provider: str) -> tuple[str, str]:
    """Enforce honest quality caps based on user plan and active video provider."""
    plan = PLANS.get(plan_key, PLANS["free"])
    max_allowed = plan.max_quality

    if provider == "storyboard_demo" and QUALITY_ORDER.get(requested, 1) > QUALITY_ORDER["720p"]:
        return "720p", (
            f"{requested.upper()} is not supported by the free storyboard demo provider. "
            "Adjusted to 720p preview."
        )

    if QUALITY_ORDER.get(requested, 1) > QUALITY_ORDER.get(max_allowed, 1):
        return max_allowed, (
            f"Your {plan.name} plan supports up to {max_allowed}. Adjusted from {requested} to {max_allowed}."
        )

    return requested, ""
