"""Automated unit tests for Telegram Mini App initData verification."""
from __future__ import annotations

import hashlib
import hmac
import json
import time
import unittest
from urllib.parse import urlencode

from miniapp_server import verify_telegram_init_data


def _sign_init_data(bot_token: str, user_id: int, auth_date: int) -> str:
    payload = {
        "auth_date": str(auth_date),
        "user": json.dumps({"id": user_id, "first_name": "Abel"}, separators=(",", ":")),
    }
    data_check_string = "\n".join(f"{k}={v}" for k, v in sorted(payload.items()))
    secret_key = hmac.new(b"WebAppData", bot_token.encode("utf-8"), hashlib.sha256).digest()
    sig = hmac.new(secret_key, data_check_string.encode("utf-8"), hashlib.sha256).hexdigest()
    payload["hash"] = sig
    return urlencode(payload)


class TestMiniAppAuth(unittest.TestCase):
    def test_valid_init_data_passes(self) -> None:
        now = int(time.time())
        signed = _sign_init_data("12345:TEST_TOKEN", 777001, now)
        user = verify_telegram_init_data(signed, "12345:TEST_TOKEN", now_ts=now)
        self.assertIsNotNone(user)
        assert user is not None
        self.assertEqual(user["id"], 777001)

    def test_wrong_token_rejected(self) -> None:
        now = int(time.time())
        signed = _sign_init_data("12345:REAL_TOKEN", 777001, now)
        self.assertIsNone(verify_telegram_init_data(signed, "12345:WRONG_TOKEN", now_ts=now))

    def test_expired_init_data_rejected(self) -> None:
        old = int(time.time()) - 48 * 3600
        signed = _sign_init_data("12345:TEST_TOKEN", 777001, old)
        self.assertIsNone(verify_telegram_init_data(signed, "12345:TEST_TOKEN"))


if __name__ == "__main__":
    unittest.main()
