/** Stage 3 user history handler: browse creations, re-download via Telegram file_id, or delete. */
import { InlineKeyboard } from "grammy";
import { tr } from "../i18n.js";
import { backKeyboard } from "../keyboards.js";

function titleCase(str) {
  return String(str || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function buildHistoryView(db, userId, lang) {
  const items = db.getHistory(userId, 8);
  if (items.length === 0) {
    return { text: tr(lang, "history_empty"), replyMarkup: backKeyboard(lang) };
  }

  const lines = ["Your Recent Creations (oldest auto-trimmed at limit):"];
  const kb = new InlineKeyboard();
  for (const item of items) {
    const label = titleCase(item.service);
    lines.push(
      `#${item.id} — ${label} (${item.format}, ${item.quality}): ${String(item.prompt).slice(0, 42)}`
    );
    kb.text(`Download #${item.id}`, `hist:get:${item.id}`)
      .text(`Delete #${item.id}`, `hist:del:${item.id}`)
      .row();
  }
  kb.text(tr(lang, "menu_back"), "nav:home");
  return { text: lines.join("\n"), replyMarkup: kb };
}

export async function historyCommand(ctx, { db }) {
  if (!ctx.from || !ctx.message) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  const { text, replyMarkup } = buildHistoryView(db, ctx.from.id, user.language);
  await ctx.reply(text, { reply_markup: replyMarkup });
}

export async function handleHistoryCallback(ctx, { db }) {
  const query = ctx.callbackQuery;
  if (!query || !ctx.from) return;
  await ctx.answerCallbackQuery();

  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  const lang = user.language;
  const data = query.data || "";

  if (data === "nav:history") {
    const { text, replyMarkup } = buildHistoryView(db, ctx.from.id, lang);
    await ctx.editMessageText(text, { reply_markup: replyMarkup });
    return;
  }

  if (data.startsWith("hist:del:")) {
    const rawId = data.split(":")[2];
    if (!/^\d+$/.test(rawId || "")) return;
    db.deleteCreation(ctx.from.id, Number(rawId));
    const { text, replyMarkup } = buildHistoryView(db, ctx.from.id, lang);
    await ctx.editMessageText(`${tr(lang, "history_deleted")}\n\n${text}`, {
      reply_markup: replyMarkup,
    });
    return;
  }

  if (data.startsWith("hist:get:")) {
    const rawId = data.split(":")[2];
    if (!/^\d+$/.test(rawId || "")) return;
    const item = db.getCreation(ctx.from.id, Number(rawId));
    if (!item) {
      await ctx.editMessageText("Item not found.", { reply_markup: backKeyboard(lang) });
      return;
    }
    if (item.telegram_file_id) {
      if (item.service === "voice_gen") {
        await ctx.replyWithAudio(item.telegram_file_id, {
          caption: `#${item.id} • ${String(item.prompt).slice(0, 120)}`,
        });
      } else if (item.service === "image_gen") {
        await ctx.replyWithPhoto(item.telegram_file_id, {
          caption: `#${item.id} • ${item.format} • ${item.quality}\n${String(item.prompt).slice(0, 120)}`,
        });
      } else {
        await ctx.replyWithVideo(item.telegram_file_id, {
          caption: `#${item.id} • ${item.format} • ${item.quality}\n${String(item.prompt).slice(0, 120)}`,
        });
      }
    } else if (item.result_summary) {
      await ctx.reply(String(item.result_summary).slice(0, 3500));
    }
  }
}
