"""Lightweight offline language detection for Tigrinya, Amharic, and English."""
from __future__ import annotations

import re

# Ethiopic Unicode block (U+1200–U+137F)
_ETHIOPIC_RE = re.compile(r"[\u1200-\u137F]")

# High-frequency marker words distinguishing Tigrinya vs Amharic
_TIGRINYA_MARKERS = (
    "እዩ", "እያ", "እዮም", "እየ", "ኣሎ", "ኣለኹ", "ከመይ", "የቐንየልና", "ብደሓን", "ንኹሉ", "ክት", "እንቋዕ", "ስለምንታይ",
)
_AMHARIC_MARKERS = (
    "ነው", "ናት", "ናቸው", "ነኝ", "እንዴት", "እናመሰግናለን", "እንኳን", "ፈልግ", "ይፈልጋሉ", "ምንድነው", "በጣም", "እባክዎ",
)


def detect_language(text: str, fallback: str = "en") -> str:
    """Return 'ti', 'am', or 'en' using Ethiopic script detection plus marker words."""
    if not text or not text.strip():
        return fallback

    ethiopic_chars = len(_ETHIOPIC_RE.findall(text))
    total_alpha = sum(1 for ch in text if ch.isalpha())
    if total_alpha == 0:
        return fallback

    if ethiopic_chars / max(1, total_alpha) >= 0.2:
        ti_score = sum(1 for w in _TIGRINYA_MARKERS if w in text)
        am_score = sum(1 for w in _AMHARIC_MARKERS if w in text)
        if ti_score > am_score:
            return "ti"
        if am_score > ti_score:
            return "am"
        # Respect user's manual Ethiopic preference when ambiguous
        return fallback if fallback in ("ti", "am") else "am"

    return "en"
