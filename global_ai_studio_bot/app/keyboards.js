/** Telegram inline keyboard builders for GLOBAL AI STUDIO 2027 (grammY). */
import { InlineKeyboard } from "grammy";
import { FILM_GENRES, QUALITY_OPTIONS, SUPPORTED_FORMATS } from "./config.js";
import { SUPPORTED_LANGUAGES, tr } from "./i18n.js";

export function mainMenuKeyboard(lang, miniappUrl = "") {
  const kb = new InlineKeyboard();
  if (miniappUrl && miniappUrl.startsWith("https://")) {
    const label =
      lang === "en"
        ? "🎬 Open Film Studio Mini App"
        : lang === "ti"
          ? "🎬 ፊልም ስቱድዮ Mini App ክፈት"
          : "🎬 ፊልም ስቱዲዮ Mini App ክፈት";
    kb.webApp(label, miniappUrl).row();
  }
  kb.text(tr(lang, "menu_text_video"), "svc:text_to_video")
    .text(tr(lang, "menu_image_video"), "svc:image_to_video")
    .row()
    .text(tr(lang, "menu_script"), "svc:script_writer")
    .text(tr(lang, "menu_voice"), "svc:voice_gen")
    .row()
    .text(tr(lang, "menu_image_gen"), "svc:image_gen")
    .text(tr(lang, "menu_movie"), "svc:movie_maker")
    .row()
    .text(tr(lang, "menu_projects"), "nav:projects")
    .text(tr(lang, "menu_history"), "nav:history")
    .row()
    .text(tr(lang, "menu_profile"), "nav:profile")
    .text(tr(lang, "menu_settings"), "nav:settings")
    .row()
    .text("ትግርኛ | English | አማርኛ", "nav:language")
    .text(tr(lang, "menu_plans"), "nav:plans")
    .row()
    .text(tr(lang, "menu_logout"), "auth:logout")
    .text(tr(lang, "menu_help"), "nav:help");
  return kb;
}

export function languageKeyboard(lang) {
  const kb = new InlineKeyboard();
  for (const [code, label] of Object.entries(SUPPORTED_LANGUAGES)) {
    kb.text(label, `set_lang:${code}`);
  }
  kb.row().text(tr(lang, "menu_back"), "nav:home");
  return kb;
}

export function settingsKeyboard(lang, user = {}) {
  const subLabel = `Subtitles: ${user.subtitles_enabled === 0 ? "OFF" : "ON"}`;
  const bgLabel = `Bg Audio: ${user.bg_audio_enabled ? "ON" : "OFF"}`;
  const notifLabel = `Alerts: ${user.notifications_enabled === 0 ? "OFF" : "ON"}`;
  return new InlineKeyboard()
    .text("Language", "nav:language")
    .text("Aspect Ratio", "nav:format")
    .row()
    .text("Quality (480p–4K)", "nav:quality")
    .text("Voice (Male / Female)", "nav:voice")
    .row()
    .text("Film Genre (8 Styles)", "nav:genre")
    .text(subLabel, "set_toggle:subtitles_enabled")
    .row()
    .text(bgLabel, "set_toggle:bg_audio_enabled")
    .text(notifLabel, "set_toggle:notifications_enabled")
    .row()
    .text(tr(lang, "menu_back"), "nav:home");
}

export function formatKeyboard(lang) {
  const kb = new InlineKeyboard();
  for (const fmt of Object.keys(SUPPORTED_FORMATS)) {
    kb.text(fmt, `set_fmt:${fmt}`);
  }
  kb.row().text(tr(lang, "menu_back"), "nav:settings");
  return kb;
}

export function qualityKeyboard(lang) {
  const kb = new InlineKeyboard();
  for (const opt of Object.values(QUALITY_OPTIONS)) {
    kb.text(opt.label, `set_q:${opt.code}`).row();
  }
  kb.text(tr(lang, "menu_back"), "nav:settings");
  return kb;
}

export function voiceKeyboard(lang) {
  return new InlineKeyboard()
    .text("Female", "set_voice:female")
    .text("Male", "set_voice:male")
    .row()
    .text(tr(lang, "menu_back"), "nav:settings");
}

export function genreKeyboard(lang) {
  const kb = new InlineKeyboard();
  const entries = Object.values(FILM_GENRES);
  entries.forEach((g, idx) => {
    kb.text(g.label, `set_genre:${g.id}`);
    if (idx % 2 === 1) kb.row();
  });
  if (entries.length % 2 === 1) kb.row();
  kb.text(tr(lang, "menu_back"), "nav:settings");
  return kb;
}

export function backKeyboard(lang) {
  return new InlineKeyboard().text(tr(lang, "menu_back"), "nav:home");
}
