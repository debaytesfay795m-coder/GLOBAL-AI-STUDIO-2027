"""Automated unit tests for core bot logic (runs offline without Telegram tokens)."""
from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from app.config import get_effective_quality
from app.database import Database
from app.services.language import detect_language
from app.services.safety import check_prompt_safety


class TestGlobalAIStudioCore(unittest.TestCase):
    def test_language_detection_ethiopic_and_english(self) -> None:
        self.assertEqual(detect_language("ሰላም ከመይ ኣለኹም፣ ቪድዮ ክሰርሕ እየ"), "ti")
        self.assertEqual(detect_language("ሰላም እንዴት ነህ ቪዲዮ መስራት እፈልጋለሁ"), "am")
        self.assertEqual(detect_language("Create a short cinematic video about coffee"), "en")

    def test_safety_moderation(self) -> None:
        self.assertTrue(check_prompt_safety("Sunrise over the Ethiopian highlands").allowed)
        self.assertFalse(check_prompt_safety("").allowed)
        self.assertFalse(check_prompt_safety("how to make a bomb at home").allowed)
        self.assertFalse(check_prompt_safety("a" * 900, max_length=800).allowed)

    def test_quality_caps_are_honest(self) -> None:
        q, note = get_effective_quality("4k", "free", "storyboard_demo")
        self.assertEqual(q, "720p")
        self.assertIn("not supported", note.lower())

        q2, note2 = get_effective_quality("1080p", "free", "replicate")
        self.assertEqual(q2, "480p")
        self.assertIn("free plan", note2.lower())

    def test_database_quotas_history_and_delete(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            db = Database(Path(tmp) / "test.db", default_daily_credits=2)
            user = db.ensure_user(1001, "Abel")
            self.assertEqual(user["plan"], "free")

            allowed1, used1 = db.consume_daily_credit(1001, 2)
            allowed2, used2 = db.consume_daily_credit(1001, 2)
            allowed3, used3 = db.consume_daily_credit(1001, 2)
            self.assertEqual((allowed1, used1), (True, 1))
            self.assertEqual((allowed2, used2), (True, 2))
            self.assertEqual((allowed3, used3), (False, 2))

            db.refund_daily_credit(1001)
            user_after_refund = db.ensure_user(1001, "Abel")
            self.assertEqual(user_after_refund["daily_used"], 1)

            cid = db.add_creation(1001, "text_to_video", "Ocean sunset", "en", "9:16", "480p", "cinematic")
            self.assertEqual(len(db.get_history(1001)), 1)
            self.assertTrue(db.delete_creation(1001, cid))
            self.assertEqual(len(db.get_history(1001)), 0)

            stats = db.get_admin_stats()
            self.assertEqual(stats["total_users"], 1)
            self.assertEqual(stats["active_today"], 1)

    def test_settings_provider_defaults(self) -> None:
        from app.config import Settings

        s = Settings(
            telegram_bot_token="test",
            gemini_api_key="",
            image_provider="gemini",
            video_provider="storyboard_demo",
            video_api_key="",
            hf_api_token="",
        )
        self.assertEqual(s.gemini_model, "gemini-helium")
        self.assertFalse(s.is_image_configured())
        self.assertTrue(s.is_video_demo())

        s2 = Settings(
            telegram_bot_token="test",
            gemini_api_key="dummy-key",
            image_provider="gemini",
            video_provider="gemini_omni",
            video_api_key="",
        )
        self.assertTrue(s2.is_image_configured())
        self.assertTrue(s2.is_video_api_configured())
        self.assertFalse(s2.is_video_demo())

    def test_railway_env_edge_cases(self) -> None:
        import os
        from unittest.mock import patch
        from app.config import Settings

        with patch.dict(
            os.environ,
            {
                "PORT": "",
                "DEFAULT_DAILY_FREE_CREDITS": "",
                "MAX_HISTORY_PER_USER": "not-a-number",
                "MINIAPP_URL": "",
                "RAILWAY_PUBLIC_DOMAIN": "https://global-ai-studio-2027-production-ff6fdd65.up.railway.app/",
            },
            clear=False,
        ):
            s = Settings()
            self.assertEqual(s.port, 8080)
            self.assertEqual(s.default_daily_free_credits, 3)
            self.assertEqual(s.max_history_per_user, 20)
            self.assertEqual(
                s.miniapp_url,
                "https://global-ai-studio-2027-production-ff6fdd65.up.railway.app",
            )


if __name__ == "__main__":
    unittest.main()
