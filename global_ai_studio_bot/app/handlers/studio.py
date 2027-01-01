"""Stage 2 handlers: Text-to-Video, Image-to-Video, AI Image, Script Writer, Voice, Movie Maker."""
from __future__ import annotations

import uuid
from pathlib import Path

from telegram import Update
from telegram.ext import ContextTypes

from app.config import PLANS, Settings
from app.database import Database
from app.i18n import tr
from app.keyboards import back_keyboard, main_menu_keyboard
from app.services.image_generator import ImageServiceError, generate_image
from app.services.language import detect_language
from app.services.movie_maker import create_mini_movie
from app.services.safety import check_prompt_safety
from app.services.script_writer import ScriptServiceError, generate_script
from app.services.video_provider import VideoServiceError, generate_video
from app.services.voice_service import synthesize_voice


def _deps(context: ContextTypes.DEFAULT_TYPE) -> tuple[Settings, Database]:
    return context.bot_data["settings"], context.bot_data["db"]


async def handle_service_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if query is None or update.effective_user is None:
        return
    await query.answer()

    _, db = _deps(context)
    user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
    lang = user["language"]
    if user["is_banned"]:
        await query.edit_message_text(tr(lang, "banned"))
        return

    service = (query.data or "").split(":", 1)[1]
    context.user_data["pending_action"] = service
    prompt_key_map = {
        "text_to_video": "prompt_text_video",
        "image_to_video": "prompt_image_video",
        "image_gen": "prompt_image_gen",
        "script_writer": "prompt_script",
        "voice_gen": "prompt_voice",
        "movie_maker": "prompt_movie",
    }
    await query.edit_message_text(
        tr(lang, prompt_key_map.get(service, "prompt_text_video")),
        reply_markup=back_keyboard(lang),
    )


async def handle_text_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.message is None or update.effective_user is None or not update.message.text:
        return
    settings, db = _deps(context)
    user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
    if user["is_banned"]:
        await update.message.reply_text(tr(user["language"], "banned"))
        return

    if not db.check_rate_limit(update.effective_user.id, settings.max_requests_per_minute):
        await update.message.reply_text(tr(user["language"], "rate_limited"))
        return

    text = update.message.text.strip()
    detected_lang = detect_language(text, fallback=user["language"])
    if detected_lang != user["language"]:
        db.update_user_pref(update.effective_user.id, "language", detected_lang)
        user["language"] = detected_lang
    lang = user["language"]

    action = context.user_data.get("pending_action")
    if action == "feedback":
        db.add_feedback(update.effective_user.id, text)
        context.user_data.pop("pending_action", None)
        await update.message.reply_text(
            tr(lang, "feedback_saved"),
            reply_markup=main_menu_keyboard(lang, settings.miniapp_url),
        )
        return

    if not action:
        await update.message.reply_text(
            tr(lang, "welcome"),
            reply_markup=main_menu_keyboard(lang, settings.miniapp_url),
        )
        return

    # 1. Safety moderation before consuming any credit
    mod = check_prompt_safety(text, max_length=settings.max_prompt_length)
    if not mod.allowed:
        db.log_moderation(update.effective_user.id, text, mod.reason)
        await update.message.reply_text(tr(lang, "unsafe_prompt", reason=mod.reason))
        return

    # 2. Enforce daily plan allowance atomically
    plan = PLANS.get(user["plan"], PLANS["free"])
    allowed, used = db.consume_daily_credit(update.effective_user.id, plan.daily_credits)
    if not allowed:
        await update.message.reply_text(
            tr(lang, "quota_exceeded", used=used, limit=plan.daily_credits),
            reply_markup=back_keyboard(lang),
        )
        return

    status_msg = await update.message.reply_text(tr(lang, "progress_safety"))
    temp_files: list[Path] = []
    credit_refunded = False

    def _refund_once() -> None:
        nonlocal credit_refunded
        if not credit_refunded:
            db.refund_daily_credit(update.effective_user.id)
            credit_refunded = True

    try:
        if action == "image_gen":
            await status_msg.edit_text(tr(lang, "progress_render"))
            try:
                img_res = await generate_image(
                    prompt=text,
                    aspect_ratio=user["preferred_format"],
                    settings=settings,
                )
            except ImageServiceError as exc:
                _refund_once()
                await status_msg.edit_text(str(exc), reply_markup=back_keyboard(lang))
                return
            temp_files.append(img_res.image_path)
            await status_msg.edit_text(tr(lang, "progress_upload"))
            caption = f"{settings.brand_watermark} | {img_res.notice}"
            with img_res.image_path.open("rb") as fh:
                sent = await update.message.reply_photo(photo=fh, caption=caption[:1024])
            file_id = sent.photo[-1].file_id if sent.photo else ""
            db.add_creation(
                update.effective_user.id,
                "image_gen",
                text,
                lang,
                user["preferred_format"],
                "1K",
                user["preferred_genre"],
                telegram_file_id=file_id,
                max_per_user=settings.max_history_per_user,
            )
            await status_msg.delete()

        elif action == "script_writer":
            await status_msg.edit_text(tr(lang, "progress_script"))
            try:
                script = await generate_script(
                    topic=text,
                    language=lang,
                    genre=user["preferred_genre"],
                    video_format=user["preferred_format"],
                    api_key=settings.gemini_api_key,
                    model=settings.gemini_model,
                )
            except ScriptServiceError as exc:
                _refund_once()
                await status_msg.edit_text(str(exc), reply_markup=back_keyboard(lang))
                return
            db.add_creation(
                update.effective_user.id,
                "script_writer",
                text,
                lang,
                user["preferred_format"],
                user["preferred_quality"],
                user["preferred_genre"],
                result_summary=script,
                max_per_user=settings.max_history_per_user,
            )
            await status_msg.edit_text(
                script[:3900],
                reply_markup=main_menu_keyboard(lang, settings.miniapp_url),
            )

        elif action == "voice_gen":
            await status_msg.edit_text(tr(lang, "progress_render"))
            try:
                voice_res = await synthesize_voice(
                    text=text,
                    language=lang,
                    gender=user["preferred_voice"],
                    output_dir=settings.temp_media_dir,
                )
            except Exception as exc:
                _refund_once()
                await status_msg.edit_text(
                    f"Voice generation failed: {exc}", reply_markup=back_keyboard(lang)
                )
                return
            temp_files.append(voice_res.audio_path)
            await status_msg.edit_text(tr(lang, "progress_upload"))
            caption = f"{settings.brand_watermark} | Voice: {voice_res.voice_name}"
            if voice_res.disclosure:
                caption += f"\n\n{voice_res.disclosure}"
            with voice_res.audio_path.open("rb") as fh:
                sent = await update.message.reply_audio(audio=fh, caption=caption[:1024])
            file_id = sent.audio.file_id if sent.audio else ""
            db.add_creation(
                update.effective_user.id,
                "voice_gen",
                text,
                lang,
                user["preferred_format"],
                user["preferred_quality"],
                user["preferred_genre"],
                telegram_file_id=file_id,
                max_per_user=settings.max_history_per_user,
            )
            await status_msg.delete()

        elif action == "movie_maker":
            await status_msg.edit_text(tr(lang, "progress_script"))
            try:
                movie = await create_mini_movie(
                    idea=text,
                    language=lang,
                    genre=user["preferred_genre"],
                    video_format=user["preferred_format"],
                    quality=user["preferred_quality"],
                    voice_gender=user["preferred_voice"],
                    plan_key=user["plan"],
                    settings=settings,
                    include_watermark=plan.watermark_required,
                )
            except (VideoServiceError, RuntimeError) as exc:
                _refund_once()
                await status_msg.edit_text(str(exc), reply_markup=back_keyboard(lang))
                return
            temp_files.append(movie.video.video_path)
            if movie.audio_path:
                temp_files.append(movie.audio_path)
            await status_msg.edit_text(tr(lang, "progress_upload"))
            caption = f"{settings.brand_watermark} | Mini Movie ({user['preferred_format']}, {movie.video.actual_quality})"
            if movie.video.notice:
                caption += f"\n{movie.video.notice}"
            with movie.video.video_path.open("rb") as fh:
                sent = await update.message.reply_video(video=fh, caption=caption[:1024])
            file_id = sent.video.file_id if sent.video else ""
            db.add_creation(
                update.effective_user.id,
                "movie_maker",
                text,
                lang,
                user["preferred_format"],
                movie.video.actual_quality,
                user["preferred_genre"],
                telegram_file_id=file_id,
                result_summary=movie.script,
                max_per_user=settings.max_history_per_user,
            )
            script_out = movie.script
            if movie.script_notice:
                script_out = f"⚠️ {movie.script_notice}\n\n{script_out}"
            await status_msg.edit_text(
                script_out[:3900],
                reply_markup=main_menu_keyboard(lang, settings.miniapp_url),
            )

        else:  # text_to_video default
            await status_msg.edit_text(tr(lang, "progress_render"))
            try:
                res = await generate_video(
                    prompt=text,
                    video_format=user["preferred_format"],
                    requested_quality=user["preferred_quality"],
                    genre=user["preferred_genre"],
                    plan_key=user["plan"],
                    settings=settings,
                    include_watermark=plan.watermark_required,
                )
            except (VideoServiceError, RuntimeError) as exc:
                _refund_once()
                await status_msg.edit_text(str(exc), reply_markup=back_keyboard(lang))
                return
            temp_files.append(res.video_path)
            await status_msg.edit_text(tr(lang, "progress_upload"))
            caption = f"{settings.brand_watermark} | {user['preferred_format']} | {res.actual_quality}"
            if res.notice:
                caption += f"\n{res.notice}"
            with res.video_path.open("rb") as fh:
                sent = await update.message.reply_video(video=fh, caption=caption[:1024])
            file_id = sent.video.file_id if sent.video else ""
            db.add_creation(
                update.effective_user.id,
                "text_to_video",
                text,
                lang,
                user["preferred_format"],
                res.actual_quality,
                user["preferred_genre"],
                telegram_file_id=file_id,
                max_per_user=settings.max_history_per_user,
            )
            await status_msg.delete()

    finally:
        context.user_data.pop("pending_action", None)
        for path in temp_files:
            path.unlink(missing_ok=True)


async def handle_photo_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.message is None or update.effective_user is None or not update.message.photo:
        return
    settings, db = _deps(context)
    user = db.ensure_user(update.effective_user.id, update.effective_user.first_name)
    lang = user["language"]
    if user["is_banned"]:
        await update.message.reply_text(tr(lang, "banned"))
        return

    caption = (update.message.caption or "Animated image scene").strip()
    mod = check_prompt_safety(caption, max_length=settings.max_prompt_length)
    if not mod.allowed:
        db.log_moderation(update.effective_user.id, caption, mod.reason)
        await update.message.reply_text(tr(lang, "unsafe_prompt", reason=mod.reason))
        return

    plan = PLANS.get(user["plan"], PLANS["free"])
    allowed, used = db.consume_daily_credit(update.effective_user.id, plan.daily_credits)
    if not allowed:
        await update.message.reply_text(tr(lang, "quota_exceeded", used=used, limit=plan.daily_credits))
        return

    status_msg = await update.message.reply_text(tr(lang, "progress_render"))
    photo_path = settings.temp_media_dir / f"img_{uuid.uuid4().hex[:10]}.jpg"
    video_path: Path | None = None
    try:
        tg_file = await update.message.photo[-1].get_file()
        await tg_file.download_to_drive(str(photo_path))
        try:
            res = await generate_video(
                prompt=caption,
                video_format=user["preferred_format"],
                requested_quality=user["preferred_quality"],
                genre=user["preferred_genre"],
                plan_key=user["plan"],
                settings=settings,
                source_image=photo_path,
                include_watermark=plan.watermark_required,
            )
        except (VideoServiceError, RuntimeError) as exc:
            db.refund_daily_credit(update.effective_user.id)
            await status_msg.edit_text(str(exc), reply_markup=back_keyboard(lang))
            return
        video_path = res.video_path
        await status_msg.edit_text(tr(lang, "progress_upload"))
        reply_caption = f"{settings.brand_watermark} | Image-to-Video ({user['preferred_format']}, {res.actual_quality})"
        if res.notice:
            reply_caption += f"\n{res.notice}"
        with video_path.open("rb") as fh:
            sent = await update.message.reply_video(video=fh, caption=reply_caption[:1024])
        file_id = sent.video.file_id if sent.video else ""
        db.add_creation(
            update.effective_user.id,
            "image_to_video",
            caption,
            lang,
            user["preferred_format"],
            res.actual_quality,
            user["preferred_genre"],
            telegram_file_id=file_id,
            max_per_user=settings.max_history_per_user,
        )
        await status_msg.delete()
    finally:
        photo_path.unlink(missing_ok=True)
        if video_path:
            video_path.unlink(missing_ok=True)
