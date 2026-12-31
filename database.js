/** Privacy-first SQLite database with parameterized queries and daily quota tracking. */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const ALLOWED_PREF_FIELDS = new Set([
  "language",
  "preferred_format",
  "preferred_quality",
  "preferred_voice",
  "preferred_genre",
  "plan",
]);

function utcToday() {
  return new Date().toISOString().slice(0, 10);
}

function nowIso() {
  return new Date().toISOString();
}

export class Database {
  /** Uses Node 22 built-in node:sqlite (zero native compilation on Railway). */
  constructor(dbPath, defaultDailyCredits = 3) {
    this.dbPath = String(dbPath);
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.defaultDailyCredits = defaultDailyCredits;
    this._rateBuckets = new Map();
    this._db = new DatabaseSync(this.dbPath);
    this._db.exec("PRAGMA busy_timeout = 10000;");
    this._db.exec("PRAGMA foreign_keys = ON;");
    this._initSchema();
  }

  close() {
    this._db.close();
  }

  _initSchema() {
    this._db.exec(`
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
    `);
  }

  ensureUser(telegramId, firstName = "") {
    const id = Number(telegramId);
    const now = nowIso();
    const today = utcToday();
    const safeName = String(firstName || "").slice(0, 64);

    let row = this._db.prepare("SELECT * FROM users WHERE telegram_id = ?").get(id);
    if (!row) {
      this._db
        .prepare(
          `INSERT INTO users (telegram_id, first_name, daily_reset_date, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(id, safeName, today, now, now);
      row = this._db.prepare("SELECT * FROM users WHERE telegram_id = ?").get(id);
    } else if (row.daily_reset_date !== today) {
      this._db
        .prepare(
          "UPDATE users SET daily_used = 0, daily_reset_date = ?, updated_at = ? WHERE telegram_id = ?"
        )
        .run(today, now, id);
      row = this._db.prepare("SELECT * FROM users WHERE telegram_id = ?").get(id);
    }
    return { ...row };
  }

  updateUserPref(telegramId, field, value) {
    if (!ALLOWED_PREF_FIELDS.has(field)) {
      throw new Error(`Unsupported preference field: ${field}`);
    }
    const now = nowIso();
    this._db
      .prepare(`UPDATE users SET ${field} = ?, updated_at = ? WHERE telegram_id = ?`)
      .run(String(value), now, Number(telegramId));
  }

  checkRateLimit(telegramId, maxPerMinute = 10) {
    const id = Number(telegramId);
    const now = Date.now();
    const prev = this._rateBuckets.get(id) ?? [];
    const recent = prev.filter((ts) => now - ts < 60_000);
    if (recent.length >= maxPerMinute) {
      this._rateBuckets.set(id, recent);
      return false;
    }
    recent.push(now);
    this._rateBuckets.set(id, recent);
    return true;
  }

  consumeDailyCredit(telegramId, dailyLimit) {
    const id = Number(telegramId);
    const today = utcToday();
    const now = nowIso();
    const row = this._db
      .prepare("SELECT daily_used, daily_reset_date FROM users WHERE telegram_id = ?")
      .get(id);
    if (!row) return [false, 0];

    const used = row.daily_reset_date !== today ? 0 : Number(row.daily_used);
    if (used >= dailyLimit) return [false, used];

    const newUsed = used + 1;
    this._db
      .prepare(
        `UPDATE users
         SET daily_used = ?, daily_reset_date = ?, total_created = total_created + 1, updated_at = ?
         WHERE telegram_id = ?`
      )
      .run(newUsed, today, now, id);
    return [true, newUsed];
  }

  refundDailyCredit(telegramId) {
    const today = utcToday();
    const now = nowIso();
    this._db
      .prepare(
        `UPDATE users
         SET daily_used = CASE WHEN daily_used > 0 THEN daily_used - 1 ELSE 0 END,
             total_created = CASE WHEN total_created > 0 THEN total_created - 1 ELSE 0 END,
             updated_at = ?
         WHERE telegram_id = ? AND daily_reset_date = ?`
      )
      .run(now, Number(telegramId), today);
  }

  addCreation(
    telegramId,
    service,
    prompt,
    language,
    fmt,
    quality,
    genre,
    telegramFileId = "",
    resultSummary = "",
    maxPerUser = 20
  ) {
    const id = Number(telegramId);
    const now = nowIso();
    const info = this._db
      .prepare(
        `INSERT INTO creations (
           telegram_id, service, prompt, language, format, quality, genre,
           telegram_file_id, result_summary, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        String(service),
        String(prompt).slice(0, 500),
        String(language),
        String(fmt),
        String(quality),
        String(genre),
        String(telegramFileId || ""),
        String(resultSummary || "").slice(0, 1000),
        now
      );
    const newId = Number(info.lastInsertRowid);
    this._db
      .prepare(
        `DELETE FROM creations
         WHERE telegram_id = ? AND id NOT IN (
           SELECT id FROM creations WHERE telegram_id = ? ORDER BY id DESC LIMIT ?
         )`
      )
      .run(id, id, Number(maxPerUser));
    return newId;
  }

  getHistory(telegramId, limit = 10) {
    const rows = this._db
      .prepare("SELECT * FROM creations WHERE telegram_id = ? ORDER BY id DESC LIMIT ?")
      .all(Number(telegramId), Number(limit));
    return rows.map((r) => ({ ...r }));
  }

  getCreation(telegramId, creationId) {
    const row = this._db
      .prepare("SELECT * FROM creations WHERE id = ? AND telegram_id = ?")
      .get(Number(creationId), Number(telegramId));
    return row ? { ...row } : null;
  }

  deleteCreation(telegramId, creationId) {
    const info = this._db
      .prepare("DELETE FROM creations WHERE id = ? AND telegram_id = ?")
      .run(Number(creationId), Number(telegramId));
    return Number(info.changes) > 0;
  }

  addFeedback(telegramId, message) {
    this._db
      .prepare("INSERT INTO feedback (telegram_id, message, created_at) VALUES (?, ?, ?)")
      .run(Number(telegramId), String(message).slice(0, 1000), nowIso());
  }

  logModeration(telegramId, prompt, reason) {
    this._db
      .prepare(
        "INSERT INTO moderation_logs (telegram_id, prompt_preview, reason, created_at) VALUES (?, ?, ?, ?)"
      )
      .run(Number(telegramId), String(prompt).slice(0, 180), String(reason).slice(0, 200), nowIso());
  }

  setBanned(telegramId, banned) {
    this._db
      .prepare("UPDATE users SET is_banned = ?, updated_at = ? WHERE telegram_id = ?")
      .run(banned ? 1 : 0, nowIso(), Number(telegramId));
  }

  getAllUserIds() {
    return this._db
      .prepare("SELECT telegram_id FROM users WHERE is_banned = 0")
      .all()
      .map((r) => Number(r.telegram_id));
  }

  getAdminStats() {
    const today = utcToday();
    const totalUsers = this._db.prepare("SELECT COUNT(*) AS cnt FROM users").get().cnt;
    const activeToday = this._db
      .prepare("SELECT COUNT(*) AS cnt FROM users WHERE daily_reset_date = ? AND daily_used > 0")
      .get(today).cnt;
    const totalCreations = this._db.prepare("SELECT COUNT(*) AS cnt FROM creations").get().cnt;
    const feedbackCount = this._db.prepare("SELECT COUNT(*) AS cnt FROM feedback").get().cnt;
    const moderationFlags = this._db
      .prepare("SELECT COUNT(*) AS cnt FROM moderation_logs")
      .get().cnt;
    const bannedUsers = this._db
      .prepare("SELECT COUNT(*) AS cnt FROM users WHERE is_banned = 1")
      .get().cnt;

    const byServiceRows = this._db
      .prepare("SELECT service, COUNT(*) AS cnt FROM creations GROUP BY service ORDER BY cnt DESC")
      .all();
    const byLangRows = this._db
      .prepare("SELECT language, COUNT(*) AS cnt FROM users GROUP BY language ORDER BY cnt DESC")
      .all();

    const by_service = {};
    for (const r of byServiceRows) by_service[r.service] = Number(r.cnt);
    const by_language = {};
    for (const r of byLangRows) by_language[r.language] = Number(r.cnt);

    return {
      total_users: Number(totalUsers),
      active_today: Number(activeToday),
      total_creations: Number(totalCreations),
      feedback_count: Number(feedbackCount),
      moderation_flags: Number(moderationFlags),
      banned_users: Number(bannedUsers),
      by_service,
      by_language,
    };
  }

  getRecentFeedback(limit = 10) {
    return this._db
      .prepare("SELECT * FROM feedback ORDER BY id DESC LIMIT ?")
      .all(Number(limit))
      .map((r) => ({ ...r }));
  }
}
