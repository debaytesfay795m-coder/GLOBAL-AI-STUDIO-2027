"""Telegram inline keyboard builders for GLOBAL AI STUDIO."""
from __future__ import annotations

from telegram import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo

from app.config import QUALITY_OPTIONS, SUPPORTED_FORMATS, SUPPORTED_GENRES
from app.i18n import SUPPORTED_LANGUAGES, tr


def main_menu_keyboard(lang: str, miniapp_url: str = "") -> InlineKeyboardMarkup:
    rows = []
    if miniapp_url.startswith("https://"):
        label = (
            "🎬 Open Studio Mini App"
            if lang == "en"
            else "🎬 ስቱድዮ Mini App ክፈት"
            if lang == "ti"
            else "🎬 ስቱዲዮ Mini App ክፈት"
        )
        rows.append([InlineKeyboardButton(label, web_app=WebAppInfo(url=miniapp_url))])
    rows.extend(
        [
            [
                InlineKeyboardButton(tr(lang, "menu_text_video"), callback_data="svc:text_to_video"),
                InlineKeyboardButton(tr(lang, "menu_image_video"), callback_data="svc:image_to_video"),
            ],
            [
                InlineKeyboardButton(tr(lang, "menu_script"), callback_data="svc:script_writer"),
                InlineKeyboardButton(tr(lang, "menu_voice"), callback_data="svc:voice_gen"),
            ],
            [
                InlineKeyboardButton(tr(lang, "menu_image_gen"), callback_data="svc:image_gen"),
                InlineKeyboardButton(tr(lang, "menu_movie"), callback_data="svc:movie_maker"),
            ],
            [
                InlineKeyboardButton(tr(lang, "menu_profile"), callback_data="nav:profile"),
                InlineKeyboardButton(tr(lang, "menu_history"), callback_data="nav:history"),
            ],
            [
                InlineKeyboardButton(tr(lang, "menu_settings"), callback_data="nav:settings"),
                InlineKeyboardButton(tr(lang, "menu_plans"), callback_data="nav:plans"),
            ],
            [
                InlineKeyboardButton("ትግርኛ | English | አማርኛ", callback_data="nav:language"),
                InlineKeyboardButton(tr(lang, "menu_help"), callback_data="nav:help"),
            ],
        ]
    )
    return InlineKeyboardMarkup(rows)


def language_keyboard(lang: str) -> InlineKeyboardMarkup:
    buttons = [
        InlineKeyboardButton(label, callback_data=f"set_lang:{code}")
        for code, label in SUPPORTED_LANGUAGES.items()
    ]
    return InlineKeyboardMarkup([buttons, [InlineKeyboardButton(tr(lang, "menu_back"), callback_data="nav:home")]])


def settings_keyboard(lang: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton("Language", callback_data="nav:language"),
                InlineKeyboardButton("Format (9:16 / 16:9 / 1:1)", callback_data="nav:format"),
            ],
            [
                InlineKeyboardButton("Quality (480p–4K)", callback_data="nav:quality"),
                InlineKeyboardButton("Voice (Male / Female)", callback_data="nav:voice"),
            ],
            [InlineKeyboardButton("Genre", callback_data="nav:genre")],
            [InlineKeyboardButton(tr(lang, "menu_back"), callback_data="nav:home")],
        ]
    )


def format_keyboard(lang: str) -> InlineKeyboardMarkup:
    row = [InlineKeyboardButton(fmt, callback_data=f"set_fmt:{fmt}") for fmt in SUPPORTED_FORMATS]
    return InlineKeyboardMarkup([row, [InlineKeyboardButton(tr(lang, "menu_back"), callback_data="nav:settings")]])


def quality_keyboard(lang: str) -> InlineKeyboardMarkup:
    rows = [
        [InlineKeyboardButton(opt.label, callback_data=f"set_q:{opt.code}")]
        for opt in QUALITY_OPTIONS.values()
    ]
    rows.append([InlineKeyboardButton(tr(lang, "menu_back"), callback_data="nav:settings")])
    return InlineKeyboardMarkup(rows)


def voice_keyboard(lang: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton("Female", callback_data="set_voice:female"),
                InlineKeyboardButton("Male", callback_data="set_voice:male"),
            ],
            [InlineKeyboardButton(tr(lang, "menu_back"), callback_data="nav:settings")],
        ]
    )


def genre_keyboard(lang: str) -> InlineKeyboardMarkup:
    rows = []
    items = [InlineKeyboardButton(g.title(), callback_data=f"set_genre:{g}") for g in SUPPORTED_GENRES]
    for i in range(0, len(items), 2):
        rows.append(items[i : i + 2])
    rows.append([InlineKeyboardButton(tr(lang, "menu_back"), callback_data="nav:settings")])
    return InlineKeyboardMarkup(rows)


def back_keyboard(lang: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup([[InlineKeyboardButton(tr(lang, "menu_back"), callback_data="nav:home")]])
