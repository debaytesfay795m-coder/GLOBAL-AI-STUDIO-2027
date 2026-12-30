"""GLOBAL AI STUDIO — Telegram AI Video Bot & Mini App Entry Point.

Start here:
  1. Copy .env.example to .env and paste your TELEGRAM_BOT_TOKEN.
  2. Run: python bot.py
"""
from __future__ import annotations

import asyncio
import logging
import signal
from typing import Any, Optional

from telegram import Update
from telegram.error import Conflict, InvalidToken, TelegramError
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

logger = logging.getLogger(__name__)


async def error_handler(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Log errors safely without exposing tokens or crashing the bot."""
    err = context.error
    bot_state: Optional[dict[str, Any]] = context.application.bot_data.get("bot_state")
    if isinstance(err, Conflict):
        if bot_state is not None:
            bot_state["running"] = False
            bot_state["status"] = "conflict"
        logger.error("Telegram polling conflict: another bot instance is running with the same token.")
        return
    if isinstance(err, InvalidToken):
        if bot_state is not None:
            bot_state["running"] = False
            bot_state["status"] = "invalid_token"
        logger.error("TELEGRAM_BOT_TOKEN rejected by Telegram API. Check Railway Variables.")
        return

    logger.exception("Unhandled bot error: %s", err)
    if isinstance(update, Update) and update.effective_message is not None:
        await update.effective_message.reply_text(
            "Sorry, something went wrong while processing your request. Please try again."
        )


def build_application(
    settings: Settings,
    db: Optional[Database] = None,
    bot_state: Optional[dict[str, Any]] = None,
) -> Application:
    settings.ensure_dirs()
    settings.validate_for_bot()

    database = db if db is not None else Database(settings.database_path, settings.default_daily_free_credits)

    app = Application.builder().token(settings.telegram_bot_token).build()
    app.bot_data["settings"] = settings
    app.bot_data["db"] = database
    app.bot_data["bot_state"] = bot_state if bot_state is not None else {"running": False, "status": "built"}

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


async def _run_service(settings: Settings) -> None:
    """Bind the aiohttp Mini App server on 0.0.0.0:$PORT first, then start Telegram polling."""
    from miniapp_server import start_miniapp_server

    settings.ensure_dirs()
    db = Database(settings.database_path, settings.default_daily_free_credits)
    bot_state: dict[str, Any] = {"running": False, "status": "starting"}

    runner = await start_miniapp_server(settings, db, bot_state=bot_state)
    logger.info(
        "Startup config | port=%s miniapp_url_set=%s token_set=%s gemini_set=%s image_provider=%s video_provider=%s",
        settings.port,
        bool(settings.miniapp_url),
        bool(settings.telegram_bot_token),
        bool(settings.gemini_api_key),
        settings.image_provider,
        settings.video_provider,
    )

    stop_event = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, stop_event.set)
        except NotImplementedError:
            pass

    app: Optional[Application] = None
    try:
        try:
            settings.validate_for_bot()
        except RuntimeError as exc:
            bot_state["status"] = "missing_token"
            logger.error("Telegram bot disabled until configured: %s", exc)
            await stop_event.wait()
            return

        app = build_application(settings, db=db, bot_state=bot_state)
        try:
            await app.initialize()
            await app.start()
            if app.updater is None:
                raise RuntimeError("Telegram updater is unavailable.")
            await app.updater.start_polling(
                allowed_updates=Update.ALL_TYPES,
                drop_pending_updates=False,
            )
            bot_state["running"] = True
            bot_state["status"] = "running"
            logger.info("GLOBAL AI STUDIO bot polling started successfully.")
        except InvalidToken:
            bot_state["status"] = "invalid_token"
            logger.error("TELEGRAM_BOT_TOKEN was rejected by Telegram. Update it in Railway Variables.")
        except Conflict:
            bot_state["status"] = "conflict"
            logger.error("Telegram polling conflict: another instance is already polling this token.")
        except TelegramError as exc:
            bot_state["status"] = "telegram_error"
            logger.error("Telegram API error during startup: %s", type(exc).__name__)
        except Exception as exc:
            bot_state["status"] = "error"
            logger.exception("Unexpected error starting Telegram bot: %s", type(exc).__name__)

        await stop_event.wait()
    finally:
        logger.info("Shutting down GLOBAL AI STUDIO service...")
        bot_state["running"] = False
        if app is not None:
            try:
                if app.updater is not None and app.updater.running:
                    await app.updater.stop()
                if app.running:
                    await app.stop()
                await app.shutdown()
            except Exception:
                logger.exception("Error while shutting down Telegram application.")
        await runner.cleanup()


def main() -> None:
    settings = Settings()
    logging.basicConfig(
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        level=getattr(logging, settings.log_level, logging.INFO),
    )
    asyncio.run(_run_service(settings))


if __name__ == "__main__":
    main()
