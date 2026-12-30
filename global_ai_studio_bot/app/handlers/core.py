"""Core Stage 1 handlers: /start, /help, /settings, /profile, /plans, /feedback."""
from __future__ import annotations

from telegram import Update
from telegram.ext import ContextTypes

from app.config import PLANS, Settings
from app.database import Database
from app.i18n import SUPPORTED_LANGUAGES, tr
from app.keyboards import (
    back_keyboard,
    format_keyboard,
    genre_keyboard,
    language_keyboard,
    main_menu_keyboard,
    quality_keyboard,
    settings_keyboard,
    voice_keyboard,
)


def _deps(context: ContextTypes.DEFAULT_TYPE) -> tuple[Settings, Database]:
    return context.bot_data["settings"], context.bot_data["db"]


async def start_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    settings, db = _deps(context)
    tg_user = update.effective_user
    if tg_user is None or update.message is None:
        return
    user = db.ensure_user(tg_user.id, tg_user.first_name)
    if user["is_banned"]:
        await update.message.reply_text(tr(user["language"], "banned"))
        return

    lang = user["language"]
    welcome = (
        f"{tr(lang, 'welcome')}\n\n"
        f"• ትግርኛ: እንቋዕ ብደሓን መጻእኩም\n"
        f"• አማርኛ: እንኳን በደህና መጡ"
    )
    await update.message.reply_text(welcome, reply_markup=main_menu_keyboard(lang, settings.miniapp_url))


async def help_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    _, db = _deps(context)
    if update.effective_user is None or update.message is None:
        return
    user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
    await update.message.reply_text(tr(user["language"], "help_text"), reply_markup=back_keyboard(user["language"]))


async def settings_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    _, db = _deps(context)
    if update.effective_user is None or update.message is None:
        return
    user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
    text = _format_settings(user)
    await update.message.reply_text(text, reply_markup=settings_keyboard(user["language"]))


async def profile_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    _, db = _deps(context)
    if update.effective_user is None or update.message is None:
        return
    user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
    await update.message.reply_text(_format_profile(user), reply_markup=back_keyboard(user["language"]))


async def plans_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    _, db = _deps(context)
    if update.effective_user is None or update.message is None:
        return
    user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
    await update.message.reply_text(tr(user["language"], "plans_text"), reply_markup=back_keyboard(user["language"]))


async def feedback_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    _, db = _deps(context)
    if update.effective_user is None or update.message is None:
        return
    user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
    if context.args:
        db.add_feedback(update.effective_user.id, " ".join(context.args))
        await update.message.reply_text(tr(user["language"], "feedback_saved"), reply_markup=back_keyboard(user["language"]))
        return
    context.user_data["pending_action"] = "feedback"
    await update.message.reply_text(tr(user["language"], "prompt_feedback"), reply_markup=back_keyboard(user["language"]))


async def handle_nav_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if query is None or update.effective_user is None:
        return
    await query.answer()

    settings, db = _deps(context)
    user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
    lang = user["language"]
    data = query.data or ""

    if data == "nav:home":
        context.user_data.pop("pending_action", None)
        await query.edit_message_text(tr(lang, "welcome"), reply_markup=main_menu_keyboard(lang, settings.miniapp_url))
    elif data == "nav:language":
        await query.edit_message_text(tr(lang, "choose_lang"), reply_markup=language_keyboard(lang))
    elif data.startswith("set_lang:"):
        new_lang = data.split(":", 1)[1]
        if new_lang in SUPPORTED_LANGUAGES:
            db.update_user_pref(update.effective_user.id, "language", new_lang)
            await query.edit_message_text(
                f"{tr(new_lang, 'lang_updated')}\n\n{tr(new_lang, 'welcome')}",
                reply_markup=main_menu_keyboard(new_lang, settings.miniapp_url),
            )
    elif data == "nav:settings":
        await query.edit_message_text(_format_settings(user), reply_markup=settings_keyboard(lang))
    elif data == "nav:format":
        await query.edit_message_text("Select video aspect ratio:", reply_markup=format_keyboard(lang))
    elif data.startswith("set_fmt:"):
        fmt = data.split(":", 1)[1]
        if fmt in ("9:16", "16:9", "1:1"):
            db.update_user_pref(update.effective_user.id, "preferred_format", fmt)
            user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
        await query.edit_message_text(_format_settings(user), reply_markup=settings_keyboard(lang))
    elif data == "nav:quality":
        await query.edit_message_text(
            "Select target video quality (limits are enforced honestly by plan & provider):",
            reply_markup=quality_keyboard(lang),
        )
    elif data.startswith("set_q:"):
        q = data.split(":", 1)[1]
        if q in ("480p", "720p", "1080p", "4k"):
            db.update_user_pref(update.effective_user.id, "preferred_quality", q)
            user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
        await query.edit_message_text(_format_settings(user), reply_markup=settings_keyboard(lang))
    elif data == "nav:voice":
        await query.edit_message_text("Select narration voice gender (where supported):", reply_markup=voice_keyboard(lang))
    elif data.startswith("set_voice:"):
        v = data.split(":", 1)[1]
        if v in ("male", "female"):
            db.update_user_pref(update.effective_user.id, "preferred_voice", v)
            user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
        await query.edit_message_text(_format_settings(user), reply_markup=settings_keyboard(lang))
    elif data == "nav:genre":
        await query.edit_message_text("Choose default video genre:", reply_markup=genre_keyboard(lang))
    elif data.startswith("set_genre:"):
        g = data.split(":", 1)[1]
        db.update_user_pref(update.effective_user.id, "preferred_genre", g)
        user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
        await query.edit_message_text(_format_settings(user), reply_markup=settings_keyboard(lang))
    elif data == "nav:profile":
        await query.edit_message_text(_format_profile(user), reply_markup=back_keyboard(lang))
    elif data == "nav:plans":
        await query.edit_message_text(tr(lang, "plans_text"), reply_markup=back_keyboard(lang))
    elif data == "nav:help":
        await query.edit_message_text(tr(lang, "help_text"), reply_markup=back_keyboard(lang))


def _format_settings(user: dict) -> str:
    return tr(
        user["language"],
        "settings_text",
        lang=SUPPORTED_LANGUAGES.get(user["language"], "English"),
        fmt=user["preferred_format"],
        quality=user["preferred_quality"],
        voice=user["preferred_voice"].title(),
        genre=user["preferred_genre"].title(),
    )


def _format_profile(user: dict) -> str:
    plan = PLANS.get(user["plan"], PLANS["free"])
    return tr(
        user["language"],
        "profile_text",
        user_id=user["telegram_id"],
        plan=plan.name,
        used=user["daily_used"],
        limit=plan.daily_credits,
        total=user["total_created"],
        lang=SUPPORTED_LANGUAGES.get(user["language"], "English"),
    )
