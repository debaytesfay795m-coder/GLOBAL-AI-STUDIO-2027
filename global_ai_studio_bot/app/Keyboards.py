
import { InlineKeyboard } from "grammy";

export function mainMenuKeyboard(lang, miniappUrl) {
  const keyboard = new InlineKeyboard()
    .text("🎬 Create Video", "nav:create")
    .row()
    .text("✍️ Script Writer", "nav:script")
    .text("🖼️ Image Generator", "nav:image")
    .row()
    .text("🎙️ Voice Generator", "nav:voice")
    .text("🎥 Movie Maker", "nav:movie")
    .row()
    .text("⚙️ Settings", "nav:settings")
    .text("👤 Profile", "nav:profile")
    .row()
    .text("💎 Plans", "nav:plans")
    .text("ℹ️ Help", "nav:help");

  if (miniappUrl) {
    keyboard.row().webApp("🚀 Open AI Studio", miniappUrl);
  }

  return keyboard;
}

export function backKeyboard() {
  return new InlineKeyboard()
    .text("⬅️ Back", "nav:home");
}

export function settingsKeyboard() {
  return new InlineKeyboard()
    .text("🌍 Language", "nav:language")
    .row()
    .text("📐 Video Format", "nav:format")
    .row()
    .text("🎞️ Quality", "nav:quality")
    .row()
    .text("🎙️ Voice", "nav:voice")
    .row()
    .text("🎭 Genre", "nav:genre")
    .row()
    .text("⬅️ Back", "nav:home");
}

export function languageKeyboard() {
  return new InlineKeyboard()
    .text("English", "set_lang:en")
    .text("ትግርኛ", "set_lang:ti")
    .row()
    .text("አማርኛ", "set_lang:am")
    .row()
    .text("⬅️ Back", "nav:settings");
}

export function formatKeyboard() {
  return new InlineKeyboard()
    .text("Vertical 9:16", "set_fmt:9:16")
    .row()
    .text("Landscape 16:9", "set_fmt:16:9")
    .row()
    .text("Square 1:1", "set_fmt:1:1")
    .row()
    .text("⬅️ Back", "nav:settings");
}

export function qualityKeyboard() {
  return new InlineKeyboard()
    .text("480p", "set_q:480p")
    .text("720p", "set_q:720p")
    .row()
    .text("1080p", "set_q:1080p")
    .text("4K", "set_q:4k")
    .row()
    .text("⬅️ Back", "nav:settings");
}

export function voiceKeyboard() {
  return new InlineKeyboard()
    .text("Male", "set_voice:male")
    .text("Female", "set_voice:female")
    .row()
    .text("⬅️ Back", "nav:settings");
}

export function genreKeyboard() {
  return new InlineKeyboard()
    .text("Education", "set_genre:education")
    .text("Entertainment", "set_genre:entertainment")
    .row()
    .text("Business", "set_genre:business")
    .text("Story", "set_genre:story")
    .row()
    .text("⬅️ Back", "nav:settings");
}
