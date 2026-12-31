
import Database from "better-sqlite3";

function utcToday() {
  return new Date().toISOString().slice(0, 10);
}

export class StudioDatabase {
  constructor(dbPath = "./data/studio.sqlite", defaultDailyCredits = 3) {
    this.db = new Database(dbPath);
    this.defaultDailyCredits = defaultDailyCredits;
    this.rateBuckets = new Map();

    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");

    this.db.exec(`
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

  now() {
    return new Date().toISOString();
  }

  ensureUser(telegramId, firstName = "") {
    const today = utcToday();
    const now = this.now();

    let user = this.db.prepare(
      "SELECT * FROM users WHERE telegram_id = ?"
    ).get(telegramId);

    if (!user) {
      this.db.prepare(`
        INSERT INTO users
        (telegram_id, first_name, daily_reset_date, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(telegramId, firstName.slice(0, 64), today, now, now);
    } else if (user.daily_reset_date !== today) {
      this.db.prepare(`
        UPDATE users SET daily_used = 0,
        daily_reset_date = ?, updated_at = ?
        WHERE telegram_id = ?
      `).run(today, now, telegramId);
    }

    return this.db.prepare(
      "SELECT * FROM users WHERE telegram_id = ?"
    ).get(telegramId);
  }

  updateUserPref(telegramId, field, value) {
    const allowed = [
      "language", "preferred_format", "preferred_quality",
      "preferred_voice", "preferred_genre", "plan"
    ];

    if (!allowed.includes(field)) {
      throw new Error("Unsupported preference field");
    }

    this.db.prepare(
      `UPDATE users SET ${field} = ?, updated_at = ? WHERE telegram_id = ?`
    ).run(value, this.now(), telegramId);
  }

  checkRateLimit(telegramId, maxPerMinute = 10) {
    const now = Date.now();
    const history = (this.rateBuckets.get(telegramId) || [])
      .filter(time => now - time < 60000);

    if (history.length >= maxPerMinute) {
      this.rateBuckets.set(telegramId, history);
      return false;
    }

    history.push(now);
    this.rateBuckets.set(telegramId, history);
    return true;
  }

  consumeDailyCredit(telegramId, dailyLimit) {
    const user = this.db.prepare(
      "SELECT daily_used, daily_reset_date FROM users WHERE telegram_id = ?"
    ).get(telegramId);

    if (!user) return [false, 0];

    const used = user.daily_reset_date === utcToday()
      ? user.daily_used : 0;

    if (used >= dailyLimit) return [false, used];

    const newUsed = used + 1;

    this.db.prepare(`
      UPDATE users SET daily_used = ?,
      daily_reset_date = ?, total_created = total_created + 1,
      updated_at = ? WHERE telegram_id = ?
    `).run(newUsed, utcToday(), this.now(), telegramId);

    return [true, newUsed];
  }

  addCreation(data, maxPerUser = 20) {
    const {
      telegramId, service, prompt, language,
      format, quality, genre,
      telegramFileId = "", resultSummary = ""
    } = data;

    const result = this.db.prepare(`
      INSERT INTO creations
      (telegram_id, service, prompt, language, format, quality,
       genre, telegram_file_id, result_summary, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      telegramId, service, prompt.slice(0, 500),
      language, format, quality, genre,
      telegramFileId, resultSummary.slice(0, 1000), this.now()
    );

    this.db.prepare(`
      DELETE FROM creations
      WHERE telegram_id = ? AND id NOT IN (
        SELECT id FROM creations WHERE telegram_id = ?
        ORDER BY id DESC LIMIT ?
      )
    `).run(telegramId, telegramId, maxPerUser);

    return Number(result.lastInsertRowid);
  }

  getHistory(telegramId, limit = 10) {
    return this.db.prepare(
      "SELECT * FROM creations WHERE telegram_id = ? ORDER BY id DESC LIMIT ?"
    ).all(telegramId, limit);
  }

  getCreation(telegramId, creationId) {
    return this.db.prepare(
      "SELECT * FROM creations WHERE id = ? AND telegram_id = ?"
    ).get(creationId, telegramId) || null;
  }

  deleteCreation(telegramId, creationId) {
    return this.db.prepare(
      "DELETE FROM creations WHERE id = ? AND telegram_id = ?"
    ).run(creationId, telegramId).changes > 0;
  }

  addFeedback(telegramId, message) {
    this.db.prepare(
      "INSERT INTO feedback (telegram_id, message, created_at) VALUES (?, ?, ?)"
    ).run(telegramId, message.slice(0, 1000), this.now());
  }

  logModeration(telegramId, prompt, reason) {
    this.db.prepare(`
      INSERT INTO moderation_logs
      (telegram_id, prompt_preview, reason, created_at)
      VALUES (?, ?, ?, ?)
    `).run(telegramId, prompt.slice(0, 180), reason.slice(0, 200), this.now());
  }

  setBanned(telegramId, banned) {
    this.db.prepare(
      "UPDATE users SET is_banned = ?, updated_at = ? WHERE telegram_id = ?"
    ).run(banned ? 1 : 0, this.now(), telegramId);
  }

  getAllUserIds() {
    return this.db.prepare(
      "SELECT telegram_id FROM users WHERE is_banned = 0"
    ).all().map(row => row.telegram_id);
  }

  getAdminStats() {
    const count = sql => this.db.prepare(sql).pluck().get();

    const byService = this.db.prepare(
      "SELECT service, COUNT(*) AS cnt FROM creations GROUP BY service"
    ).all();

    const byLanguage = this.db.prepare(
      "SELECT language, COUNT(*) AS cnt FROM users GROUP BY language"
    ).all();

    return {
      total_users: count("SELECT COUNT(*) FROM users"),
      active_today: this.db.prepare(
        "SELECT COUNT(*) FROM users WHERE daily_reset_date = ? AND daily_used > 0"
      ).pluck().get(utcToday()),
      total_creations: count("SELECT COUNT(*) FROM creations"),
      feedback_count: count("SELECT COUNT(*) FROM feedback"),
      moderation_flags: count("SELECT COUNT(*) FROM moderation_logs"),
      banned_users: count("SELECT COUNT(*) FROM users WHERE is_banned = 1"),
      by_service: Object.fromEntries(byService.map(r => [r.service, r.cnt])),
      by_language: Object.fromEntries(byLanguage.map(r => [r.language, r.cnt]))
    };
  }

  getRecentFeedback(limit = 10) {
    return this.db.prepare(
      "SELECT * FROM feedback ORDER BY id DESC LIMIT ?"
    ).all(limit);
  }

  close() {
    this.db.close();
  }
}
