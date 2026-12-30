"""GLOBAL AI STUDIO — Telegram AI Video Bot Entry Point.

Start here:
  1. Copy .env.example to .env and paste your TELEGRAM_BOT_TOKEN.
  2. Run: python bot.py
"""
from __future__ import annotations

import logging

from telegram import Update
from telegram.ext import (
    Application,
    CallbackQueryHandler,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

from app.config import Settings
from app.database import Database
from app.handlers.admin import (
    admin_command,
    ban_command,
    broadcast_command,
    report_command,
    stats_command,
    unban_command,
)
from app.handlers.core import (
    feedback_command,
    handle_nav_callback,
    help_command,
    plans_command,
    profile_command,
    settings_command,
    start_command,
)
from app.handlers.history import handle_history_callback, history_command
from app.handlers.studio import (
    handle_photo_message,
    handle_service_callback,
    handle_text_message,
)


async def error_handler(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Log errors safely without exposing tokens or crashing the bot."""
    logging.getLogger(__name__).exception("Unhandled bot error: %s", context.error)
    if isinstance(update, Update) and update.effective_message is not None:
        await update.effective_message.reply_text(
            "Sorry, something went wrong while processing your request. Please try again."
        )


async def _post_init(application: Application) -> None:
    """Start the HTTPS Mini App server alongside polling on the same Railway service."""
    from miniapp_server import start_miniapp_server

    settings: Settings = application.bot_data["settings"]
    db: Database = application.bot_data["db"]
    runner = await start_miniapp_server(settings, db)
    application.bot_data["miniapp_runner"] = runner


async def _post_shutdown(application: Application) -> None:
    runner = application.bot_data.get("miniapp_runner")
    if runner is not None:
        await runner.cleanup()


def build_application(settings: Settings) -> Application:
    settings.ensure_dirs()
    settings.validate_for_bot()

    db = Database(settings.database_path, settings.default_daily_free_credits)

    app = (
        Application.builder()
        .token(settings.telegram_bot_token)
        .post_init(_post_init)
        .post_shutdown(_post_shutdown)
        .build()
    )
    app.bot_data["settings"] = settings
    app.bot_data["db"] = db

    # Stage 1 — Core user commands & navigation
    app.add_handler(CommandHandler("start", start_command))
    app.add_handler(CommandHandler("create", start_command))
    app.add_handler(CommandHandler("help", help_command))
    app.add_handler(CommandHandler("settings", settings_command))
    app.add_handler(CommandHandler("profile", profile_command))
    app.add_handler(CommandHandler("plans", plans_command))
    app.add_handler(CommandHandler("feedback", feedback_command))

    # Stage 3 — History & Admin commands
    app.add_handler(CommandHandler("history", history_command))
    app.add_handler(CommandHandler("admin", admin_command))
    app.add_handler(CommandHandler("stats", stats_command))
    app.add_handler(CommandHandler("report", report_command))
    app.add_handler(CommandHandler("ban", ban_command))
    app.add_handler(CommandHandler("unban", unban_command))
    app.add_handler(CommandHandler("broadcast", broadcast_command))

    # Inline button callbacks (register nav:history before the generic nav: handler)
    app.add_handler(CallbackQueryHandler(handle_history_callback, pattern=r"^(hist:|nav:history$)"))
    app.add_handler(CallbackQueryHandler(handle_nav_callback, pattern=r"^(nav:|set_)"))
    app.add_handler(CallbackQueryHandler(handle_service_callback, pattern=r"^svc:"))

    # Stage 2 — Content messages (photos & prompts)
    app.add_handler(MessageHandler(filters.PHOTO, handle_photo_message))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_text_message))

    app.add_error_handler(error_handler)
    return app


def main() -> None:
    settings = Settings()
    logging.basicConfig(
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        level=getattr(logging, settings.log_level, logging.INFO),
    )
    app = build_application(settings)
    logging.getLogger(__name__).info("GLOBAL AI STUDIO bot starting (polling mode)...")
    app.run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()
