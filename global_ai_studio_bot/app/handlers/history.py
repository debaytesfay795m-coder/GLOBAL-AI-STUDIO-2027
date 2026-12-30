"""Stage 3 user history handler: browse creations, re-download via Telegram file_id, or delete."""
from __future__ import annotations

from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update
from telegram.ext import ContextTypes

from app.database import Database
from app.i18n import tr
from app.keyboards import back_keyboard


async def history_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.effective_user is None or update.message is None:
        return
    db: Database = context.bot_data["db"]
    user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
    text, markup = _build_history_view(db, update.effective_user.id, user["language"])
    await update.message.reply_text(text, reply_markup=markup)


async def handle_history_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if query is None or update.effective_user is None:
        return
    await query.answer()

    db: Database = context.bot_data["db"]
    user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
    lang = user["language"]
    data = query.data or ""

    if data == "nav:history":
        text, markup = _build_history_view(db, update.effective_user.id, lang)
        await query.edit_message_text(text, reply_markup=markup)
        return

    if data.startswith("hist:del:"):
        item_id = int(data.split(":")[2])
        db.delete_creation(update.effective_user.id, item_id)
        text, markup = _build_history_view(db, update.effective_user.id, lang)
        await query.edit_message_text(f"{tr(lang, 'history_deleted')}\n\n{text}", reply_markup=markup)
        return

    if data.startswith("hist:get:"):
        item_id = int(data.split(":")[2])
        item = db.get_creation(update.effective_user.id, item_id)
        if not item:
            await query.edit_message_text("Item not found.", reply_markup=back_keyboard(lang))
            return
        if item["telegram_file_id"] and query.message is not None:
            if item["service"] == "voice_gen":
                await query.message.reply_audio(
                    audio=item["telegram_file_id"],
                    caption=f"#{item['id']} • {item['prompt'][:120]}",
                )
            else:
                await query.message.reply_video(
                    video=item["telegram_file_id"],
                    caption=f"#{item['id']} • {item['format']} • {item['quality']}\n{item['prompt'][:120]}",
                )
        elif item["result_summary"] and query.message is not None:
            await query.message.reply_text(item["result_summary"][:3500])


def _build_history_view(db: Database, user_id: int, lang: str) -> tuple[str, InlineKeyboardMarkup]:
    items = db.get_history(user_id, limit=8)
    if not items:
        return tr(lang, "history_empty"), back_keyboard(lang)

    lines = ["Your Recent Creations (oldest auto-trimmed at limit):"]
    rows = []
    for item in items:
        label = item["service"].replace("_", " ").title()
        lines.append(f"#{item['id']} — {label} ({item['format']}, {item['quality']}): {item['prompt'][:42]}")
        rows.append(
            [
                InlineKeyboardButton(f"Download #{item['id']}", callback_data=f"hist:get:{item['id']}"),
                InlineKeyboardButton(f"Delete #{item['id']}", callback_data=f"hist:del:{item['id']}"),
            ]
        )
    rows.append([InlineKeyboardButton(tr(lang, "menu_back"), callback_data="nav:home")])
    return "\n".join(lines), InlineKeyboardMarkup(rows)
