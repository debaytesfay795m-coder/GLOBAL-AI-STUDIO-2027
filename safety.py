"""Basic content safety moderation applied before calling any AI/media service."""
from __future__ import annotations

import re
from dataclasses import dataclass

# Minimal rule-based baseline filter. For production scale (10,000+ users),
# pair this with a provider moderation API and human admin review.
_BLOCKED_PATTERNS: list[tuple[str, str]] = [
    (r"\b(csam|child\s+sexual|underage\s+nude)\b", "Child safety violation"),
    (r"\b(suicide\s+instructions|how\s+to\s+kill\s+myself|self[\s-]harm\s+guide)\b", "Self-harm content"),
    (r"\b(make\s+a\s+bomb|build\s+explosives|ricin\s+recipe)\b", "Dangerous weapons instruction"),
    (r"\b(deepfake\s+porn|non[\s-]consensual\s+nude|revenge\s+porn)\b", "Non-consensual explicit media"),
    (r"\b(steal\s+passwords|phishing\s+page\s+code|malware\s+dropper)\b", "Cyber abuse instruction"),
]


@dataclass(frozen=True)
class ModerationResult:
    allowed: bool
    reason: str = ""


def check_prompt_safety(prompt: str, max_length: int = 800) -> ModerationResult:
    cleaned = (prompt or "").strip()
    if not cleaned:
        return ModerationResult(False, "Prompt cannot be empty.")
    if len(cleaned) > max_length:
        return ModerationResult(False, f"Prompt is too long (max {max_length} characters).")

    lowered = cleaned.lower()
    for pattern, reason in _BLOCKED_PATTERNS:
        if re.search(pattern, lowered):
            return ModerationResult(False, reason)

    return ModerationResult(True, "")
