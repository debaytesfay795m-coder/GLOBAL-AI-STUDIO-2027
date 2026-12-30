"""Stage 3 admin commands protected by numeric Telegram user ID allowlist."""
from __future__ import annotations

from telegram import Update
from telegram.ext import ContextTypes

from app.config import Settings
from app.database import Database
from app.i18n import tr


def _is_admin(update: Update, settings: Settings) -> bool:
    return update.effective_user is not None and update.effective_user.id in settings.admin_user_ids


async def _reject_if_not_admin(update: Update, context: ContextTypes.DEFAULT_TYPE) -> bool:
    settings: Settings = context.bot_data["settings"]
    db: Database = context.bot_data["db"]
    if _is_admin(update, settings):
        return False
    if update.message is not None and update.effective_user is not None:
        user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
        await update.message.reply_text(tr(user["language"], "admin_only"))
    return True


async def admin_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if await _reject_if_not_admin(update, context) or update.message is None:
        return
    await update.message.reply_text(
        "GLOBAL AI STUDIO Admin Controls\n\n"
        "/stats — Live user & creation statistics\n"
        "/report — Recent user feedback & moderation count\n"
        "/ban <telegram_id> — Suspend a user\n"
        "/unban <telegram_id> — Restore a user\n"
        "/broadcast <message> — Send an announcement to active users"
    )


async def stats_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if await _reject_if_not_admin(update, context) or update.message is None:
        return
    db: Database = context.bot_data["db"]
    s = db.get_admin_stats()
    svc_lines = "\n".join(f"  - {k}: {v}" for k, v in s["by_service"].items()) or "  - none yet"
    lang_lines = "\n".join(f"  - {k}: {v}" for k, v in s["by_language"].items()) or "  - none yet"
    await update.message.reply_text(
        f"Usage Statistics\n\n"
        f"Total users: {s['total_users']}\n"
        f"Active today: {s['active_today']}\n"
        f"Total creations: {s['total_creations']}\n"
        f"Feedback items: {s['feedback_count']}\n"
        f"Moderation flags: {s['moderation_flags']}\n"
        f"Banned users: {s['banned_users']}\n\n"
        f"By service:\n{svc_lines}\n\n"
        f"By language:\n{lang_lines}"
    )


async def report_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if await _reject_if_not_admin(update, context) or update.message is None:
        return
    db: Database = context.bot_data["db"]
    feedback = db.get_recent_feedback(limit=5)
    if not feedback:
        await update.message.reply_text("No feedback reports yet.")
        return
    lines = ["Recent Feedback Reports:"]
    for item in feedback:
        lines.append(f"• User {item['telegram_id']}: {item['message'][:180]}")
    await update.message.reply_text("\n".join(lines))


async def ban_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if await _reject_if_not_admin(update, context) or update.message is None:
        return
    if not context.args or not context.args[0].isdigit():
        await update.message.reply_text("Usage: /ban <numeric_telegram_id>")
        return
    db: Database = context.bot_data["db"]
    target_id = int(context.args[0])
    db.set_banned(target_id, True)
    await update.message.reply_text(f"User {target_id} has been suspended.")


async def unban_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if await _reject_if_not_admin(update, context) or update.message is None:
        return
    if not context.args or not context.args[0].isdigit():
        await update.message.reply_text("Usage: /unban <numeric_telegram_id>")
        return
    db: Database = context.bot_data["db"]
    target_id = int(context.args[0])
    db.set_banned(target_id, False)
    await update.message.reply_text(f"User {target_id} has been restored.")


async def broadcast_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if await _reject_if_not_admin(update, context) or update.message is None:
        return
    if not context.args:
        await update.message.reply_text("Usage: /broadcast <announcement message>")
        return
    msg = " ".join(context.args)[:1000]
    db: Database = context.bot_data["db"]
    sent, failed = 0, 0
    for uid in db.get_all_user_ids():
        try:
            await context.bot.send_message(chat_id=uid, text=f"[GLOBAL AI STUDIO]\n{msg}")
            sent += 1
        except Exception:
            failed += 1
    await update.message.reply_text(f"Broadcast finished. Sent: {sent}, Failed: {failed}.")
