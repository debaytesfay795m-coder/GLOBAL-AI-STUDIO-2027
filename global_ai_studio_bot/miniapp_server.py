"""Lightweight aiohttp web server for the GLOBAL AI STUDIO Telegram Mini App.

Runs inside the exact same asyncio loop as python-telegram-bot so both the bot
and the HTTPS Mini App share one Railway service without port or thread conflicts.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import time
import uuid
from pathlib import Path
from typing import Any, Optional
from urllib.parse import parse_qsl

from aiohttp import web

from app.config import PLANS, SUPPORTED_FORMATS, SUPPORTED_GENRES, Settings
from app.database import Database
from app.i18n import SUPPORTED_LANGUAGES
from app.services.image_generator import ALLOWED_ASPECT_RATIOS, ImageServiceError, generate_image
from app.services.language import detect_language
from app.services.movie_maker import create_mini_movie
from app.services.safety import check_prompt_safety
from app.services.script_writer import ScriptServiceError, generate_script
from app.services.video_provider import VideoServiceError, generate_video
from app.services.voice_service import synthesize_voice
from app.services.watermark import MediaError, ffmpeg_available

logger = logging.getLogger(__name__)

MINIAPP_DIR = Path(__file__).resolve().parent / "miniapp"
MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
INIT_DATA_MAX_AGE_SEC = 24 * 3600


def _sniff_image_ext(raw: bytes) -> Optional[str]:
    if raw.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return ".webp"
    return None


def verify_telegram_init_data(
    init_data: str,
    bot_token: str,
    max_age_sec: int = INIT_DATA_MAX_AGE_SEC,
    now_ts: Optional[int] = None,
) -> Optional[dict[str, Any]]:
    """Verify Telegram WebApp initData using HMAC-SHA256 as specified by Telegram docs."""
    if not init_data or not bot_token:
        return None

    try:
        pairs = dict(parse_qsl(init_data, keep_blank_values=True))
    except ValueError:
        return None

    received_hash = pairs.pop("hash", "")
    if not received_hash:
        return None

    auth_date_raw = pairs.get("auth_date", "")
    if not auth_date_raw.isdigit():
        return None
    auth_date = int(auth_date_raw)
    current = int(now_ts if now_ts is not None else time.time())
    if current - auth_date > max_age_sec or auth_date > current + 60:
        return None

    data_check_string = "\n".join(f"{k}={v}" for k, v in sorted(pairs.items()))
    secret_key = hmac.new(b"WebAppData", bot_token.encode("utf-8"), hashlib.sha256).digest()
    expected_hash = hmac.new(secret_key, data_check_string.encode("utf-8"), hashlib.sha256).hexdigest()

    if not hmac.compare_digest(expected_hash, received_hash):
        return None

    user_raw = pairs.get("user")
    if not user_raw:
        return None
    try:
        user_obj = json.loads(user_raw)
    except json.JSONDecodeError:
        return None
    if not isinstance(user_obj, dict) or not isinstance(user_obj.get("id"), int):
        return None
    return user_obj


def _authenticate(request: web.Request) -> tuple[Optional[dict[str, Any]], Optional[web.Response]]:
    settings: Settings = request.app["settings"]
    db: Database = request.app["db"]
    init_data = request.headers.get("X-Telegram-Init-Data", "").strip()
    tg_user = verify_telegram_init_data(init_data, settings.telegram_bot_token)
    if tg_user is None:
        return None, web.json_response(
            {"error": "Please open this Mini App inside @GlobalAIStudio2027Bot on Telegram."},
            status=401,
        )
    user = db.ensure_user(int(tg_user["id"]), str(tg_user.get("first_name", "")))
    if user["is_banned"]:
        return None, web.json_response({"error": "Your account is currently suspended."}, status=403)
    if not db.check_rate_limit(int(tg_user["id"]), settings.max_requests_per_minute):
        return None, web.json_response({"error": "Too many requests. Please wait a minute."}, status=429)
    return user, None


def _consume_credit_or_error(db: Database, user: dict[str, Any]) -> Optional[web.Response]:
    plan = PLANS.get(user["plan"], PLANS["free"])
    allowed, used = db.consume_daily_credit(user["telegram_id"], plan.daily_credits)
    if not allowed:
        return web.json_response(
            {"error": f"Daily allowance reached ({used}/{plan.daily_credits}). Resets tomorrow UTC."},
            status=429,
        )
    return None


def _safe_header(text: str) -> str:
    return (text or "").replace("\r", " ").replace("\n", " ")[:400]


async def handle_health(request: web.Request) -> web.Response:
    settings: Settings = request.app["settings"]
    bot_state: dict[str, Any] = request.app.get("bot_state") or {}
    return web.json_response(
        {
            "ok": True,
            "service": "global-ai-studio-miniapp",
            "port": settings.port,
            "bot_running": bool(bot_state.get("running", False)),
            "bot_status": str(bot_state.get("status", "unknown")),
        }
    )


async def handle_status(request: web.Request) -> web.Response:
    settings: Settings = request.app["settings"]
    bot_state: dict[str, Any] = request.app.get("bot_state") or {}
    return web.json_response(
        {
            "bot_username": "GlobalAIStudio2027Bot",
            "bot_running": bool(bot_state.get("running", False)),
            "bot_status": str(bot_state.get("status", "unknown")),
            "miniapp_url_configured": bool(settings.miniapp_url),
            "video_mode": settings.video_provider,
            "video_model": settings.video_model,
            "video_is_demo": settings.is_video_demo(),
            "gemini_configured": bool(settings.gemini_api_key),
            "gemini_model": settings.gemini_model,
            "image_provider": settings.image_provider,
            "image_model": (
                settings.hf_image_model if settings.image_provider == "huggingface" else settings.image_model
            ),
            "image_configured": settings.is_image_configured(),
            "ffmpeg_available": ffmpeg_available(),
            "voice_available": True,
            "voice_note": "English & Amharic neural voices via edge-tts; Tigrinya falls back to Amharic voice.",
            "payments_enabled": False,
            "supported_languages": list(SUPPORTED_LANGUAGES.keys()),
            "supported_formats": list(SUPPORTED_FORMATS.keys()),
        }
    )


async def handle_me(request: web.Request) -> web.Response:
    user, err = _authenticate(request)
    if err is not None or user is None:
        return err  # type: ignore[return-value]
    plan = PLANS.get(user["plan"], PLANS["free"])
    return web.json_response(
        {
            "telegram_id": user["telegram_id"],
            "language": user["language"],
            "preferred_format": user["preferred_format"],
            "preferred_quality": user["preferred_quality"],
            "preferred_voice": user["preferred_voice"],
            "preferred_genre": user["preferred_genre"],
            "plan": user["plan"],
            "plan_name": plan.name,
            "daily_used": user["daily_used"],
            "daily_limit": plan.daily_credits,
            "total_created": user["total_created"],
        }
    )


async def handle_settings(request: web.Request) -> web.Response:
    user, err = _authenticate(request)
    if err is not None or user is None:
        return err  # type: ignore[return-value]
    db: Database = request.app["db"]
    try:
        body = await request.json()
    except json.JSONDecodeError:
        return web.json_response({"error": "Invalid JSON body."}, status=400)

    uid = user["telegram_id"]
    if body.get("language") in SUPPORTED_LANGUAGES:
        db.update_user_pref(uid, "language", body["language"])
    if body.get("preferred_format") in SUPPORTED_FORMATS:
        db.update_user_pref(uid, "preferred_format", body["preferred_format"])
    if body.get("preferred_quality") in ("480p", "720p", "1080p", "4k"):
        db.update_user_pref(uid, "preferred_quality", body["preferred_quality"])
    if body.get("preferred_voice") in ("male", "female"):
        db.update_user_pref(uid, "preferred_voice", body["preferred_voice"])
    if body.get("preferred_genre") in SUPPORTED_GENRES:
        db.update_user_pref(uid, "preferred_genre", body["preferred_genre"])

    updated = db.ensure_user(uid, user["first_name"])
    return web.json_response({"ok": True, "language": updated["language"]})


async def handle_image(request: web.Request) -> web.Response:
    user, err = _authenticate(request)
    if err is not None or user is None:
        return err  # type: ignore[return-value]
    settings: Settings = request.app["settings"]
    db: Database = request.app["db"]

    try:
        body = await request.json()
    except json.JSONDecodeError:
        return web.json_response({"error": "Invalid JSON body."}, status=400)

    prompt = str(body.get("prompt", "")).strip()
    ratio = str(body.get("aspect_ratio") or user["preferred_format"] or "1:1").strip()
    if ratio not in ALLOWED_ASPECT_RATIOS:
        ratio = "1:1"

    mod = check_prompt_safety(prompt, max_length=settings.max_prompt_length)
    if not mod.allowed:
        db.log_moderation(user["telegram_id"], prompt, mod.reason)
        return web.json_response({"error": mod.reason}, status=400)

    if not settings.is_image_configured():
        return web.json_response(
            {
                "error": (
                    "Image Generator is not configured yet. On Railway, set a billing-enabled "
                    "GEMINI_API_KEY (IMAGE_PROVIDER=gemini) or set IMAGE_PROVIDER=huggingface with HF_API_TOKEN."
                )
            },
            status=503,
        )

    quota_err = _consume_credit_or_error(db, user)
    if quota_err is not None:
        return quota_err

    img_path: Optional[Path] = None
    try:
        res = await generate_image(prompt=prompt, aspect_ratio=ratio, settings=settings)
        img_path = res.image_path
        data = img_path.read_bytes()
        db.add_creation(
            user["telegram_id"],
            "image_gen",
            prompt,
            user["language"],
            ratio,
            "1K",
            user["preferred_genre"],
            max_per_user=settings.max_history_per_user,
        )
        return web.Response(
            body=data,
            content_type=res.mime_type,
            headers={
                "X-Image-Provider": _safe_header(res.provider_used),
                "X-Image-Model": _safe_header(res.model_used),
                "X-Studio-Notice": _safe_header(res.notice),
            },
        )
    except ImageServiceError as exc:
        db.refund_daily_credit(user["telegram_id"])
        return web.json_response({"error": str(exc)}, status=502)
    finally:
        if img_path is not None:
            img_path.unlink(missing_ok=True)


async def handle_script(request: web.Request) -> web.Response:
    user, err = _authenticate(request)
    if err is not None or user is None:
        return err  # type: ignore[return-value]
    settings: Settings = request.app["settings"]
    db: Database = request.app["db"]

    try:
        body = await request.json()
    except json.JSONDecodeError:
        return web.json_response({"error": "Invalid JSON body."}, status=400)

    prompt = str(body.get("prompt", "")).strip()
    mod = check_prompt_safety(prompt, max_length=settings.max_prompt_length)
    if not mod.allowed:
        db.log_moderation(user["telegram_id"], prompt, mod.reason)
        return web.json_response({"error": mod.reason}, status=400)

    if not settings.gemini_api_key:
        return web.json_response(
            {"error": "GEMINI_API_KEY is not set on Railway yet. Add it in Variables to enable Script Writer."},
            status=503,
        )

    quota_err = _consume_credit_or_error(db, user)
    if quota_err is not None:
        return quota_err

    lang = detect_language(prompt, fallback=user["language"])
    try:
        script = await generate_script(
            topic=prompt,
            language=lang,
            genre=user["preferred_genre"],
            video_format=user["preferred_format"],
            api_key=settings.gemini_api_key,
            model=settings.gemini_model,
        )
    except ScriptServiceError as exc:
        db.refund_daily_credit(user["telegram_id"])
        return web.json_response({"error": str(exc)}, status=502)

    db.add_creation(
        user["telegram_id"],
        "script_writer",
        prompt,
        lang,
        user["preferred_format"],
        user["preferred_quality"],
        user["preferred_genre"],
        result_summary=script,
        max_per_user=settings.max_history_per_user,
    )
    return web.json_response(
        {"script": script, "language": lang, "model": settings.gemini_model, "source": "gemini"}
    )


async def handle_voice(request: web.Request) -> web.Response:
    user, err = _authenticate(request)
    if err is not None or user is None:
        return err  # type: ignore[return-value]
    settings: Settings = request.app["settings"]
    db: Database = request.app["db"]

    try:
        body = await request.json()
    except json.JSONDecodeError:
        return web.json_response({"error": "Invalid JSON body."}, status=400)

    text = str(body.get("text", "")).strip()
    gender = "male" if body.get("gender") == "male" else "female"
    mod = check_prompt_safety(text, max_length=600)
    if not mod.allowed:
        db.log_moderation(user["telegram_id"], text, mod.reason)
        return web.json_response({"error": mod.reason}, status=400)

    quota_err = _consume_credit_or_error(db, user)
    if quota_err is not None:
        return quota_err

    lang = detect_language(text, fallback=user["language"])
    audio_path: Optional[Path] = None
    try:
        res = await synthesize_voice(text, lang, gender, settings.temp_media_dir)
        audio_path = res.audio_path
        data = audio_path.read_bytes()
        db.add_creation(
            user["telegram_id"],
            "voice_gen",
            text,
            lang,
            user["preferred_format"],
            user["preferred_quality"],
            user["preferred_genre"],
            max_per_user=settings.max_history_per_user,
        )
        return web.Response(
            body=data,
            content_type="audio/mpeg",
            headers={
                "X-Voice-Name": _safe_header(res.voice_name),
                "X-Studio-Notice": _safe_header(res.disclosure),
            },
        )
    except Exception as exc:
        db.refund_daily_credit(user["telegram_id"])
        logger.exception("Voice Mini App error: %s", exc)
        return web.json_response({"error": "Voice generation failed. Please try again."}, status=502)
    finally:
        if audio_path is not None:
            audio_path.unlink(missing_ok=True)


async def handle_video(request: web.Request) -> web.Response:
    user, err = _authenticate(request)
    if err is not None or user is None:
        return err  # type: ignore[return-value]
    settings: Settings = request.app["settings"]
    db: Database = request.app["db"]

    try:
        body = await request.json()
    except json.JSONDecodeError:
        return web.json_response({"error": "Invalid JSON body."}, status=400)

    prompt = str(body.get("prompt", "")).strip()
    mod = check_prompt_safety(prompt, max_length=settings.max_prompt_length)
    if not mod.allowed:
        db.log_moderation(user["telegram_id"], prompt, mod.reason)
        return web.json_response({"error": mod.reason}, status=400)

    quota_err = _consume_credit_or_error(db, user)
    if quota_err is not None:
        return quota_err

    plan = PLANS.get(user["plan"], PLANS["free"])
    video_path: Optional[Path] = None
    try:
        res = await generate_video(
            prompt=prompt,
            video_format=user["preferred_format"],
            requested_quality=user["preferred_quality"],
            genre=user["preferred_genre"],
            plan_key=user["plan"],
            settings=settings,
            include_watermark=plan.watermark_required,
        )
        video_path = res.video_path
        data = video_path.read_bytes()
        db.add_creation(
            user["telegram_id"],
            "text_to_video",
            prompt,
            user["language"],
            user["preferred_format"],
            res.actual_quality,
            user["preferred_genre"],
            max_per_user=settings.max_history_per_user,
        )
        return web.Response(
            body=data,
            content_type="video/mp4",
            headers={
                "X-Video-Provider": _safe_header(res.provider_used),
                "X-Video-Is-Demo": "true" if res.is_demo else "false",
                "X-Studio-Notice": _safe_header(res.notice),
            },
        )
    except (VideoServiceError, MediaError, RuntimeError) as exc:
        db.refund_daily_credit(user["telegram_id"])
        return web.json_response({"error": str(exc)}, status=503)
    finally:
        if video_path is not None:
            video_path.unlink(missing_ok=True)


async def handle_image_video(request: web.Request) -> web.Response:
    user, err = _authenticate(request)
    if err is not None or user is None:
        return err  # type: ignore[return-value]
    settings: Settings = request.app["settings"]
    db: Database = request.app["db"]

    reader = await request.multipart()
    image_bytes = bytearray()
    prompt = "Animated image preview"
    while True:
        part = await reader.next()
        if part is None:
            break
        if part.name == "prompt":
            prompt = (await part.text()).strip() or prompt
        elif part.name == "image":
            while True:
                chunk = await part.read_chunk(65536)
                if not chunk:
                    break
                image_bytes.extend(chunk)
                if len(image_bytes) > MAX_IMAGE_UPLOAD_BYTES:
                    return web.json_response({"error": "Image too large (max 5 MB)."}, status=413)

    if not image_bytes:
        return web.json_response({"error": "Please upload an image file."}, status=400)

    ext = _sniff_image_ext(bytes(image_bytes[:16]))
    if ext is None:
        return web.json_response({"error": "Only valid JPG, PNG, or WebP images are accepted."}, status=400)

    mod = check_prompt_safety(prompt, max_length=settings.max_prompt_length)
    if not mod.allowed:
        db.log_moderation(user["telegram_id"], prompt, mod.reason)
        return web.json_response({"error": mod.reason}, status=400)

    quota_err = _consume_credit_or_error(db, user)
    if quota_err is not None:
        return quota_err

    settings.ensure_dirs()
    img_path = settings.temp_media_dir / f"up_{uuid.uuid4().hex[:10]}{ext}"
    video_path: Optional[Path] = None
    plan = PLANS.get(user["plan"], PLANS["free"])
    try:
        img_path.write_bytes(bytes(image_bytes))
        res = await generate_video(
            prompt=prompt,
            video_format=user["preferred_format"],
            requested_quality=user["preferred_quality"],
            genre=user["preferred_genre"],
            plan_key=user["plan"],
            settings=settings,
            source_image=img_path,
            include_watermark=plan.watermark_required,
        )
        video_path = res.video_path
        data = video_path.read_bytes()
        db.add_creation(
            user["telegram_id"],
            "image_to_video",
            prompt,
            user["language"],
            user["preferred_format"],
            res.actual_quality,
            user["preferred_genre"],
            max_per_user=settings.max_history_per_user,
        )
        return web.Response(
            body=data,
            content_type="video/mp4",
            headers={
                "X-Video-Provider": _safe_header(res.provider_used),
                "X-Video-Is-Demo": "true" if res.is_demo else "false",
                "X-Studio-Notice": _safe_header(res.notice),
            },
        )
    except (VideoServiceError, MediaError, RuntimeError, OSError) as exc:
        db.refund_daily_credit(user["telegram_id"])
        return web.json_response({"error": str(exc)}, status=503)
    finally:
        img_path.unlink(missing_ok=True)
        if video_path is not None:
            video_path.unlink(missing_ok=True)


async def handle_movie(request: web.Request) -> web.Response:
    user, err = _authenticate(request)
    if err is not None or user is None:
        return err  # type: ignore[return-value]
    settings: Settings = request.app["settings"]
    db: Database = request.app["db"]

    try:
        body = await request.json()
    except json.JSONDecodeError:
        return web.json_response({"error": "Invalid JSON body."}, status=400)

    idea = str(body.get("idea", "")).strip()
    mod = check_prompt_safety(idea, max_length=settings.max_prompt_length)
    if not mod.allowed:
        db.log_moderation(user["telegram_id"], idea, mod.reason)
        return web.json_response({"error": mod.reason}, status=400)

    quota_err = _consume_credit_or_error(db, user)
    if quota_err is not None:
        return quota_err

    lang = detect_language(idea, fallback=user["language"])
    plan = PLANS.get(user["plan"], PLANS["free"])
    video_path: Optional[Path] = None
    audio_path: Optional[Path] = None
    try:
        movie = await create_mini_movie(
            idea=idea,
            language=lang,
            genre=user["preferred_genre"],
            video_format=user["preferred_format"],
            quality=user["preferred_quality"],
            voice_gender=user["preferred_voice"],
            plan_key=user["plan"],
            settings=settings,
            include_watermark=plan.watermark_required,
        )
        video_path = movie.video.video_path
        audio_path = movie.audio_path
        encoded = base64.b64encode(video_path.read_bytes()).decode("ascii")
        db.add_creation(
            user["telegram_id"],
            "movie_maker",
            idea,
            lang,
            user["preferred_format"],
            movie.video.actual_quality,
            user["preferred_genre"],
            result_summary=movie.script,
            max_per_user=settings.max_history_per_user,
        )
        return web.json_response(
            {
                "video_base64": encoded,
                "video_is_demo": movie.video.is_demo,
                "video_provider": movie.video.provider_used,
                "script": movie.script,
                "script_is_fallback": movie.script_is_fallback,
                "script_notice": movie.script_notice,
                "notice": movie.video.notice,
                "voice_disclosure": movie.voice_disclosure,
            }
        )
    except (VideoServiceError, MediaError, RuntimeError) as exc:
        db.refund_daily_credit(user["telegram_id"])
        return web.json_response({"error": str(exc)}, status=503)
    finally:
        if video_path is not None:
            video_path.unlink(missing_ok=True)
        if audio_path is not None:
            audio_path.unlink(missing_ok=True)


def _serve_static(filename: str, content_type: str):
    async def handler(_request: web.Request) -> web.Response:
        root = MINIAPP_DIR.resolve()
        target = (root / filename).resolve()
        if not target.is_file() or not target.is_relative_to(root):
            raise web.HTTPNotFound()
        return web.Response(body=target.read_bytes(), content_type=content_type)

    return handler


def create_miniapp_web_app(
    settings: Settings,
    db: Database,
    bot_state: Optional[dict[str, Any]] = None,
) -> web.Application:
    app = web.Application(client_max_size=MAX_IMAGE_UPLOAD_BYTES + 1024 * 1024)
    app["settings"] = settings
    app["db"] = db
    app["bot_state"] = bot_state if bot_state is not None else {"running": False, "status": "standalone"}

    app.router.add_get("/", _serve_static("index.html", "text/html"))
    app.router.add_get("/index.html", _serve_static("index.html", "text/html"))
    app.router.add_get("/styles.css", _serve_static("styles.css", "text/css"))
    app.router.add_get("/app.js", _serve_static("app.js", "application/javascript"))

    app.router.add_get("/health", handle_health)
    app.router.add_get("/api/status", handle_status)
    app.router.add_get("/api/me", handle_me)
    app.router.add_post("/api/settings", handle_settings)
    app.router.add_post("/api/image", handle_image)
    app.router.add_post("/api/script", handle_script)
    app.router.add_post("/api/voice", handle_voice)
    app.router.add_post("/api/video", handle_video)
    app.router.add_post("/api/image-video", handle_image_video)
    app.router.add_post("/api/movie", handle_movie)
    return app


async def start_miniapp_server(
    settings: Settings,
    db: Database,
    bot_state: Optional[dict[str, Any]] = None,
) -> web.AppRunner:
    """Start the Mini App web server on Railway's $PORT without blocking the bot."""
    web_app = create_miniapp_web_app(settings, db, bot_state=bot_state)
    runner = web.AppRunner(web_app)
    await runner.setup()
    site = web.TCPSite(runner, host="0.0.0.0", port=settings.port)
    await site.start()
    logger.info("GLOBAL AI STUDIO Mini App server listening on http://0.0.0.0:%s", settings.port)
    return runner
