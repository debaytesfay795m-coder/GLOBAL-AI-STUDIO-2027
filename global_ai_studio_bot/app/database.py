"""Privacy-first SQLite database with parameterized queries and daily quota tracking."""
from __future__ import annotations

import sqlite3
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


def _utc_today() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


class Database:
    """Minimal data layer storing only essential profile, quota, history, and feedback records."""

    def __init__(self, db_path: Path, default_daily_credits: int = 3) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.default_daily_credits = default_daily_credits
        self._lock = threading.Lock()
        self._rate_buckets: Dict[int, List[float]] = {}
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=10)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._lock, self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    telegram_id INTEGER PRIMARY KEY,
                    first_name TEXT NOT NULL DEFAULT '',
                    language TEXT NOT NULL DEFAULT 'en',
                    preferred_format TEXT NOT NULL DEFAULT '9:16',
                    preferred_quality TEXT NOT NULL DEFAULT '480p',
                    preferred_voice TEXT NOT NULL DEFAULT 'female',
                    preferred_genre TEXT NOT NULL DEFAULT 'cinematic',
                    plan TEXT NOT NULL DEFAULT 'free',
                    daily_used INTEGER NOT NULL DEFAULT 0,
                    daily_reset_date TEXT NOT NULL DEFAULT '',
                    total_created INTEGER NOT NULL DEFAULT 0,
                    is_banned INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS creations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    telegram_id INTEGER NOT NULL,
                    service TEXT NOT NULL,
                    prompt TEXT NOT NULL,
                    language TEXT NOT NULL,
                    format TEXT NOT NULL,
                    quality TEXT NOT NULL,
                    genre TEXT NOT NULL,
                    telegram_file_id TEXT NOT NULL DEFAULT '',
                    result_summary TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (telegram_id) REFERENCES users (telegram_id)
                );

                CREATE TABLE IF NOT EXISTS feedback (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    telegram_id INTEGER NOT NULL,
                    message TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS moderation_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    telegram_id INTEGER NOT NULL,
                    prompt_preview TEXT NOT NULL,
                    reason TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )

    def ensure_user(self, telegram_id: int, first_name: str = "") -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        today = _utc_today()
        safe_name = (first_name or "")[:64]

        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE telegram_id = ?", (telegram_id,)).fetchone()
            if row is None:
                conn.execute(
                    """
                    INSERT INTO users (
                        telegram_id, first_name, daily_reset_date, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?)
                    """,
                    (telegram_id, safe_name, today, now, now),
                )
                row = conn.execute("SELECT * FROM users WHERE telegram_id = ?", (telegram_id,)).fetchone()
            elif row["daily_reset_date"] != today:
                conn.execute(
                    "UPDATE users SET daily_used = 0, daily_reset_date = ?, updated_at = ? WHERE telegram_id = ?",
                    (today, now, telegram_id),
                )
                row = conn.execute("SELECT * FROM users WHERE telegram_id = ?", (telegram_id,)).fetchone()
            return dict(row)

    def update_user_pref(self, telegram_id: int, field: str, value: str) -> None:
        allowed_fields = {
            "language",
            "preferred_format",
            "preferred_quality",
            "preferred_voice",
            "preferred_genre",
            "plan",
        }
        if field not in allowed_fields:
            raise ValueError(f"Unsupported preference field: {field}")
        now = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                f"UPDATE users SET {field} = ?, updated_at = ? WHERE telegram_id = ?",
                (value, now, telegram_id),
            )

    def check_rate_limit(self, telegram_id: int, max_per_minute: int = 10) -> bool:
        """Simple in-memory sliding window limiter (move to Redis when scaling)."""
        now = time.monotonic()
        with self._lock:
            history = [ts for ts in self._rate_buckets.get(telegram_id, []) if now - ts < 60.0]
            if len(history) >= max_per_minute:
                self._rate_buckets[telegram_id] = history
                return False
            history.append(now)
            self._rate_buckets[telegram_id] = history
            return True

    def consume_daily_credit(self, telegram_id: int, daily_limit: int) -> tuple[bool, int]:
        """Atomically check and consume 1 daily credit. Returns (allowed, used_today)."""
        today = _utc_today()
        now = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT daily_used, daily_reset_date FROM users WHERE telegram_id = ?",
                (telegram_id,),
            ).fetchone()
            if row is None:
                return False, 0
            used = 0 if row["daily_reset_date"] != today else int(row["daily_used"])
            if used >= daily_limit:
                return False, used
            new_used = used + 1
            conn.execute(
                """
                UPDATE users
                SET daily_used = ?, daily_reset_date = ?, total_created = total_created + 1, updated_at = ?
                WHERE telegram_id = ?
                """,
                (new_used, today, now, telegram_id),
            )
            return True, new_used

    def refund_daily_credit(self, telegram_id: int) -> None:
        """Restore 1 daily credit if an upstream provider fails before delivering media."""
        today = _utc_today()
        now = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                UPDATE users
                SET daily_used = CASE WHEN daily_used > 0 THEN daily_used - 1 ELSE 0 END,
                    total_created = CASE WHEN total_created > 0 THEN total_created - 1 ELSE 0 END,
                    updated_at = ?
                WHERE telegram_id = ? AND daily_reset_date = ?
                """,
                (now, telegram_id, today),
            )

    def add_creation(
        self,
        telegram_id: int,
        service: str,
        prompt: str,
        language: str,
        fmt: str,
        quality: str,
        genre: str,
        telegram_file_id: str = "",
        result_summary: str = "",
        max_per_user: int = 20,
    ) -> int:
        now = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO creations (
                    telegram_id, service, prompt, language, format, quality, genre,
                    telegram_file_id, result_summary, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    telegram_id,
                    service,
                    prompt[:500],
                    language,
                    fmt,
                    quality,
                    genre,
                    telegram_file_id,
                    result_summary[:1000],
                    now,
                ),
            )
            new_id = int(cur.lastrowid)
            # Keep history bounded per user for storage efficiency
            conn.execute(
                """
                DELETE FROM creations
                WHERE telegram_id = ? AND id NOT IN (
                    SELECT id FROM creations WHERE telegram_id = ? ORDER BY id DESC LIMIT ?
                )
                """,
                (telegram_id, telegram_id, max_per_user),
            )
            return new_id

    def get_history(self, telegram_id: int, limit: int = 10) -> List[Dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM creations WHERE telegram_id = ? ORDER BY id DESC LIMIT ?",
                (telegram_id, limit),
            ).fetchall()
            return [dict(r) for r in rows]

    def get_creation(self, telegram_id: int, creation_id: int) -> Optional[Dict[str, Any]]:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM creations WHERE id = ? AND telegram_id = ?",
                (creation_id, telegram_id),
            ).fetchone()
            return dict(row) if row else None

    def delete_creation(self, telegram_id: int, creation_id: int) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM creations WHERE id = ? AND telegram_id = ?",
                (creation_id, telegram_id),
            )
            return cur.rowcount > 0

    def add_feedback(self, telegram_id: int, message: str) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT INTO feedback (telegram_id, message, created_at) VALUES (?, ?, ?)",
                (telegram_id, message[:1000], now),
            )

    def log_moderation(self, telegram_id: int, prompt: str, reason: str) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT INTO moderation_logs (telegram_id, prompt_preview, reason, created_at) VALUES (?, ?, ?, ?)",
                (telegram_id, prompt[:180], reason[:200], now),
            )

    def set_banned(self, telegram_id: int, banned: bool) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connect() as conn:
            conn.execute(
                "UPDATE users SET is_banned = ?, updated_at = ? WHERE telegram_id = ?",
                (1 if banned else 0, now, telegram_id),
            )

    def get_all_user_ids(self) -> List[int]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT telegram_id FROM users WHERE is_banned = 0").fetchall()
            return [int(r["telegram_id"]) for r in rows]

    def get_admin_stats(self) -> Dict[str, Any]:
        today = _utc_today()
        with self._lock, self._connect() as conn:
            total_users = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            active_today = conn.execute(
                "SELECT COUNT(*) FROM users WHERE daily_reset_date = ? AND daily_used > 0",
                (today,),
            ).fetchone()[0]
            total_creations = conn.execute("SELECT COUNT(*) FROM creations").fetchone()[0]
            feedback_count = conn.execute("SELECT COUNT(*) FROM feedback").fetchone()[0]
            mod_flags = conn.execute("SELECT COUNT(*) FROM moderation_logs").fetchone()[0]
            banned_users = conn.execute("SELECT COUNT(*) FROM users WHERE is_banned = 1").fetchone()[0]
            by_service = conn.execute(
                "SELECT service, COUNT(*) AS cnt FROM creations GROUP BY service ORDER BY cnt DESC"
            ).fetchall()
            by_lang = conn.execute(
                "SELECT language, COUNT(*) AS cnt FROM users GROUP BY language ORDER BY cnt DESC"
            ).fetchall()
            return {
                "total_users": total_users,
                "active_today": active_today,
                "total_creations": total_creations,
                "feedback_count": feedback_count,
                "moderation_flags": mod_flags,
                "banned_users": banned_users,
                "by_service": {r["service"]: r["cnt"] for r in by_service},
                "by_language": {r["language"]: r["cnt"] for r in by_lang},
            }

    def get_recent_feedback(self, limit: int = 10) -> List[Dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM feedback ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
            return [dict(r) for r in rows]
