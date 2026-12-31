/** Stage 3 admin commands protected by numeric Telegram user ID allowlist. */
import { tr } from "../i18n.js";

function isAdmin(ctx, settings) {
  return Boolean(ctx.from && settings.adminUserIds.has(ctx.from.id));
}

async function rejectIfNotAdmin(ctx, { settings, db }) {
  if (isAdmin(ctx, settings)) return false;
  if (ctx.from && ctx.message) {
    const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
    await ctx.reply(tr(user.language, "admin_only"));
  }
  return true;
}

export async function adminCommand(ctx, deps) {
  if ((await rejectIfNotAdmin(ctx, deps)) || !ctx.message) return;
  await ctx.reply(
    "GLOBAL AI STUDIO Admin Controls\n\n" +
      "/stats — Live user & creation statistics\n" +
      "/report — Recent user feedback & moderation count\n" +
      "/ban <telegram_id> — Suspend a user\n" +
      "/unban <telegram_id> — Restore a user\n" +
      "/broadcast <message> — Send an announcement to active users"
  );
}

export async function statsCommand(ctx, deps) {
  if ((await rejectIfNotAdmin(ctx, deps)) || !ctx.message) return;
  const s = deps.db.getAdminStats();
  const svcLines =
    Object.entries(s.by_service)
      .map(([k, v]) => `  - ${k}: ${v}`)
      .join("\n") || "  - none yet";
  const langLines =
    Object.entries(s.by_language)
      .map(([k, v]) => `  - ${k}: ${v}`)
      .join("\n") || "  - none yet";
  await ctx.reply(
    `Usage Statistics\n\n` +
      `Total users: ${s.total_users}\n` +
      `Active today: ${s.active_today}\n` +
      `Total creations: ${s.total_creations}\n` +
      `Feedback items: ${s.feedback_count}\n` +
      `Moderation flags: ${s.moderation_flags}\n` +
      `Banned users: ${s.banned_users}\n\n` +
      `By service:\n${svcLines}\n\n` +
      `By language:\n${langLines}`
  );
}

export async function reportCommand(ctx, deps) {
  if ((await rejectIfNotAdmin(ctx, deps)) || !ctx.message) return;
  const feedback = deps.db.getRecentFeedback(5);
  if (feedback.length === 0) {
    await ctx.reply("No feedback reports yet.");
    return;
  }
  const lines = ["Recent Feedback Reports:"];
  for (const item of feedback) {
    lines.push(`• User ${item.telegram_id}: ${String(item.message).slice(0, 180)}`);
  }
  await ctx.reply(lines.join("\n"));
}

export async function banCommand(ctx, deps) {
  if ((await rejectIfNotAdmin(ctx, deps)) || !ctx.message) return;
  const arg = String(ctx.match || "").trim().split(/\s+/)[0];
  if (!arg || !/^\d+$/.test(arg)) {
    await ctx.reply("Usage: /ban <numeric_telegram_id>");
    return;
  }
  const targetId = Number(arg);
  deps.db.setBanned(targetId, true);
  await ctx.reply(`User ${targetId} has been suspended.`);
}

export async function unbanCommand(ctx, deps) {
  if ((await rejectIfNotAdmin(ctx, deps)) || !ctx.message) return;
  const arg = String(ctx.match || "").trim().split(/\s+/)[0];
  if (!arg || !/^\d+$/.test(arg)) {
    await ctx.reply("Usage: /unban <numeric_telegram_id>");
    return;
  }
  const targetId = Number(arg);
  deps.db.setBanned(targetId, false);
  await ctx.reply(`User ${targetId} has been restored.`);
}

export async function broadcastCommand(ctx, deps) {
  if ((await rejectIfNotAdmin(ctx, deps)) || !ctx.message) return;
  const msg = String(ctx.match || "").trim().slice(0, 1000);
  if (!msg) {
    await ctx.reply("Usage: /broadcast <announcement message>");
    return;
  }
  let sent = 0;
  let failed = 0;
  for (const uid of deps.db.getAllUserIds()) {
    try {
      await ctx.api.sendMessage(uid, `[GLOBAL AI STUDIO]\n${msg}`);
      sent += 1;
    } catch {
      failed += 1;
    }
  }
  await ctx.reply(`Broadcast finished. Sent: ${sent}, Failed: ${failed}.`);
}
