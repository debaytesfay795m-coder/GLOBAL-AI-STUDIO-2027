/** Core handlers: /start, /login, /logout, /projects, /help, /settings, /profile, /plans, /feedback. */
import { InlineKeyboard } from "grammy";
import { FILM_GENRES, PLANS, SUPPORTED_GENRES } from "../config.js";
import { SUPPORTED_LANGUAGES, tr } from "../i18n.js";
import {
  backKeyboard,
  formatKeyboard,
  genreKeyboard,
  languageKeyboard,
  mainMenuKeyboard,
  qualityKeyboard,
  settingsKeyboard,
  voiceKeyboard,
} from "../keyboards.js";

function titleCase(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : "";
}

function getPendingMap(userState) {
  return userState;
}

function onOff(val) {
  return val ? "ON" : "OFF";
}

export function formatSettings(user) {
  const genreLabel = FILM_GENRES[user.preferred_genre]?.label ?? titleCase(user.preferred_genre);
  return tr(user.language, "settings_text", {
    lang: SUPPORTED_LANGUAGES[user.language] ?? "English",
    fmt: user.preferred_format,
    quality: user.preferred_quality,
    voice: titleCase(user.preferred_voice),
    genre: genreLabel,
    subtitles: onOff(user.subtitles_enabled !== 0),
    bg_audio: onOff(Boolean(user.bg_audio_enabled)),
    notifications: onOff(user.notifications_enabled !== 0),
  });
}

export function formatProfile(user, db = null) {
  const plan = PLANS[user.plan] ?? PLANS.free;
  const projectsCount = db ? db.listProjects(user.telegram_id, 100).length : 0;
  return tr(user.language, "profile_text", {
    user_id: user.telegram_id,
    plan: plan.name,
    used: user.daily_used,
    limit: plan.daily_credits,
    total: user.total_created,
    projects: projectsCount,
    lang: SUPPORTED_LANGUAGES[user.language] ?? "English",
  });
}

function buildProjectsView(user, db, miniappUrl = "") {
  const projects = db.listProjects(user.telegram_id, 10);
  const lang = user.language;
  const kb = new InlineKeyboard();
  if (miniappUrl && miniappUrl.startsWith("https://")) {
    kb.webApp("Open Film Studio", miniappUrl).row();
  }
  if (projects.length === 0) {
    kb.text(tr(lang, "menu_back"), "nav:home");
    return { text: tr(lang, "projects_empty"), reply_markup: kb };
  }
  const lines = ["Your Saved Film Projects", ""];
  projects.forEach((p, idx) => {
    const genreLabel = FILM_GENRES[p.genre]?.label ?? titleCase(p.genre);
    const sceneCount = Array.isArray(p.scenes) ? p.scenes.length : 0;
    lines.push(
      `${idx + 1}. ${p.title}\n   ${genreLabel} • ${p.video_format} • ${sceneCount} scene(s)`
    );
    kb.text(`Delete #${idx + 1}`, `proj:del:${p.id}`);
    if (idx % 2 === 1) kb.row();
  });
  if (projects.length % 2 === 1) kb.row();
  kb.text(tr(lang, "menu_back"), "nav:home");
  return { text: lines.join("\n"), reply_markup: kb };
}

export async function startCommand(ctx, { settings, db }) {
  if (!ctx.from || !ctx.message) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  if (user.is_banned) {
    await ctx.reply(tr(user.language, "banned"));
    return;
  }
  const lang = user.language;
  const welcome =
    `${tr(lang, "welcome")}\n\n` +
    `• ትግርኛ: እንቋዕ ብደሓን መጻእኩም\n` +
    `• አማርኛ: እንኳን በደህና መጡ`;
  await ctx.reply(welcome, {
    reply_markup: mainMenuKeyboard(lang, settings.miniappUrl),
  });
}

export async function loginCommand(ctx, { settings, db }) {
  if (!ctx.from || !ctx.message) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  if (user.is_banned) {
    await ctx.reply(tr(user.language, "banned"));
    return;
  }
  const kb = new InlineKeyboard();
  if (settings.miniappUrl && settings.miniappUrl.startsWith("https://")) {
    kb.webApp("Open Film Studio Mini App", settings.miniappUrl).row();
  }
  kb.text(tr(user.language, "menu_back"), "nav:home");
  await ctx.reply(tr(user.language, "login_ok", { user_id: user.telegram_id }), {
    reply_markup: kb,
  });
}

export async function logoutCommand(ctx, { db }) {
  if (!ctx.from || !ctx.message) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  const revoked = db.revokeAllUserSessions(ctx.from.id);
  const note =
    revoked > 0
      ? `\n(Signed out ${revoked} active web session${revoked === 1 ? "" : "s"}.)`
      : "\n(No active Mini App web sessions were open.)";
  await ctx.reply(`${tr(user.language, "logout_ok")}${note}`, {
    reply_markup: backKeyboard(user.language),
  });
}

export async function projectsCommand(ctx, { settings, db }) {
  if (!ctx.from || !ctx.message) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  const view = buildProjectsView(user, db, settings.miniappUrl);
  await ctx.reply(view.text, { reply_markup: view.reply_markup });
}

export async function helpCommand(ctx, { db }) {
  if (!ctx.from || !ctx.message) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  await ctx.reply(tr(user.language, "help_text"), {
    reply_markup: backKeyboard(user.language),
  });
}

export async function settingsCommand(ctx, { db }) {
  if (!ctx.from || !ctx.message) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  await ctx.reply(formatSettings(user), {
    reply_markup: settingsKeyboard(user.language, user),
  });
}

export async function profileCommand(ctx, { db }) {
  if (!ctx.from || !ctx.message) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  await ctx.reply(formatProfile(user, db), {
    reply_markup: backKeyboard(user.language),
  });
}

export async function plansCommand(ctx, { db }) {
  if (!ctx.from || !ctx.message) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  await ctx.reply(tr(user.language, "plans_text"), {
    reply_markup: backKeyboard(user.language),
  });
}

export async function feedbackCommand(ctx, { db, userState }) {
  if (!ctx.from || !ctx.message) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  const argText = String(ctx.match || "").trim();
  if (argText) {
    db.addFeedback(ctx.from.id, argText);
    await ctx.reply(tr(user.language, "feedback_saved"), {
      reply_markup: backKeyboard(user.language),
    });
    return;
  }
  getPendingMap(userState).set(ctx.from.id, "feedback");
  await ctx.reply(tr(user.language, "prompt_feedback"), {
    reply_markup: backKeyboard(user.language),
  });
}

export async function handleNavCallback(ctx, { settings, db, userState }) {
  const query = ctx.callbackQuery;
  if (!query || !ctx.from) return;
  await ctx.answerCallbackQuery();

  let user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  const lang = user.language;
  const data = query.data || "";

  if (data === "nav:home") {
    getPendingMap(userState).delete(ctx.from.id);
    await ctx.editMessageText(tr(lang, "welcome"), {
      reply_markup: mainMenuKeyboard(lang, settings.miniappUrl),
    });
  } else if (data === "auth:logout") {
    const revoked = db.revokeAllUserSessions(ctx.from.id);
    await ctx.editMessageText(
      `${tr(lang, "logout_ok")}\n(Revoked ${revoked} active session${revoked === 1 ? "" : "s"}.)`,
      { reply_markup: backKeyboard(lang) }
    );
  } else if (data === "nav:projects") {
    const view = buildProjectsView(user, db, settings.miniappUrl);
    await ctx.editMessageText(view.text, { reply_markup: view.reply_markup });
  } else if (data.startsWith("proj:del:")) {
    const projId = Number(data.slice("proj:del:".length));
    if (Number.isInteger(projId) && projId > 0) {
      db.deleteProject(ctx.from.id, projId);
    }
    const view = buildProjectsView(user, db, settings.miniappUrl);
    await ctx.editMessageText(view.text, { reply_markup: view.reply_markup });
  } else if (data === "nav:language") {
    await ctx.editMessageText(tr(lang, "choose_lang"), {
      reply_markup: languageKeyboard(lang),
    });
  } else if (data.startsWith("set_lang:")) {
    const newLang = data.slice("set_lang:".length);
    if (SUPPORTED_LANGUAGES[newLang]) {
      db.updateUserPref(ctx.from.id, "language", newLang);
      await ctx.editMessageText(
        `${tr(newLang, "lang_updated")}\n\n${tr(newLang, "welcome")}`,
        { reply_markup: mainMenuKeyboard(newLang, settings.miniappUrl) }
      );
    }
  } else if (data === "nav:settings") {
    await ctx.editMessageText(formatSettings(user), {
      reply_markup: settingsKeyboard(lang, user),
    });
  } else if (data.startsWith("set_toggle:")) {
    const field = data.slice("set_toggle:".length);
    if (["subtitles_enabled", "bg_audio_enabled", "notifications_enabled"].includes(field)) {
      const nextVal = user[field] ? 0 : 1;
      db.updateUserPref(ctx.from.id, field, nextVal);
      user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
    }
    await ctx.editMessageText(formatSettings(user), {
      reply_markup: settingsKeyboard(user.language, user),
    });
  } else if (data === "nav:format") {
    await ctx.editMessageText("Select video aspect ratio:", {
      reply_markup: formatKeyboard(lang),
    });
  } else if (data.startsWith("set_fmt:")) {
    const fmt = data.slice("set_fmt:".length);
    if (["9:16", "16:9", "1:1"].includes(fmt)) {
      db.updateUserPref(ctx.from.id, "preferred_format", fmt);
      user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
    }
    await ctx.editMessageText(formatSettings(user), {
      reply_markup: settingsKeyboard(user.language, user),
    });
  } else if (data === "nav:quality") {
    await ctx.editMessageText(
      "Select target video quality (limits are enforced honestly by plan & provider):",
      { reply_markup: qualityKeyboard(lang) }
    );
  } else if (data.startsWith("set_q:")) {
    const q = data.slice("set_q:".length);
    if (["480p", "720p", "1080p", "4k"].includes(q)) {
      db.updateUserPref(ctx.from.id, "preferred_quality", q);
      user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
    }
    await ctx.editMessageText(formatSettings(user), {
      reply_markup: settingsKeyboard(user.language, user),
    });
  } else if (data === "nav:voice") {
    await ctx.editMessageText("Select narration voice gender (where supported):", {
      reply_markup: voiceKeyboard(lang),
    });
  } else if (data.startsWith("set_voice:")) {
    const v = data.slice("set_voice:".length);
    if (v === "male" || v === "female") {
      db.updateUserPref(ctx.from.id, "preferred_voice", v);
      user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
    }
    await ctx.editMessageText(formatSettings(user), {
      reply_markup: settingsKeyboard(user.language, user),
    });
  } else if (data === "nav:genre") {
    await ctx.editMessageText("Choose default film genre (8 cinematic styles):", {
      reply_markup: genreKeyboard(lang),
    });
  } else if (data.startsWith("set_genre:")) {
    const g = data.slice("set_genre:".length);
    if (SUPPORTED_GENRES.includes(g)) {
      db.updateUserPref(ctx.from.id, "preferred_genre", g);
      user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
    }
    await ctx.editMessageText(formatSettings(user), {
      reply_markup: settingsKeyboard(user.language, user),
    });
  } else if (data === "nav:profile") {
    await ctx.editMessageText(formatProfile(user, db), {
      reply_markup: backKeyboard(lang),
    });
  } else if (data === "nav:plans") {
    await ctx.editMessageText(tr(lang, "plans_text"), {
      reply_markup: backKeyboard(lang),
    });
  } else if (data === "nav:help") {
    await ctx.editMessageText(tr(lang, "help_text"), {
      reply_markup: backKeyboard(lang),
    });
  }
}
