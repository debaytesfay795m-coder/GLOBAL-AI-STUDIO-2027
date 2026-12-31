
function isAdmin(ctx, settings) {
  return Boolean(
    ctx.from &&
    settings.adminUserIds.includes(ctx.from.id)
  );
}

async function rejectIfNotAdmin(ctx) {
  const { settings, db } = ctx.bot;

  if (isAdmin(ctx, settings)) return false;

  if (ctx.from) {
    const user = db.ensureUser(
      ctx.from.id,
      ctx.from.first_name || ""
    );

    await ctx.reply(
      user.language === "ti"
        ? "እዚ ትእዛዝ ንኣመሓደርቲ ጥራይ እዩ።"
        : "This command is for administrators only."
    );
  }

  return true;
}

export async function adminCommand(ctx) {
  if (await rejectIfNotAdmin(ctx)) return;

  await ctx.reply(
    "GLOBAL AI STUDIO Admin Controls\n\n" +
    "/stats — User statistics\n" +
    "/report — Recent feedback\n" +
    "/ban <telegram_id> — Suspend a user\n" +
    "/unban <telegram_id> — Restore a user\n" +
    "/broadcast <message> — Send announcement"
  );
}

export async function statsCommand(ctx) {
  if (await rejectIfNotAdmin(ctx)) return;

  const { db } = ctx.bot;
  const s = db.getAdminStats();

  const services = Object.entries(s.by_service)
    .map(([k, v]) => `  - ${k}: ${v}`)
    .join("\n") || "  - none yet";

  const languages = Object.entries(s.by_language)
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
    `By service:\n${services}\n\n` +
    `By language:\n${languages}`
  );
}

export async function reportCommand(ctx) {
  if (await rejectIfNotAdmin(ctx)) return;

  const feedback = ctx.bot.db.getRecentFeedback(5);

  if (!feedback.length) {
    await ctx.reply("No feedback reports yet.");
    return;
  }

  const lines = ["Recent Feedback Reports:"];
  for (const item of feedback) {
    lines.push(
      `• User ${item.telegram_id}: ${String(item.message).slice(0, 180)}`
    );
  }

  await ctx.reply(lines.join("\n"));
}

export async function banCommand(ctx) {
  if (await rejectIfNotAdmin(ctx)) return;

  const id = ctx.match?.trim();

  if (!id || !/^\d+$/.test(id)) {
    await ctx.reply("Usage: /ban <numeric_telegram_id>");
    return;
  }

  ctx.bot.db.setBanned(Number(id), true);
  await ctx.reply(`User ${id} has been suspended.`);
}

export async function unbanCommand(ctx) {
  if (await rejectIfNotAdmin(ctx)) return;

  const id = ctx.match?.trim();

  if (!id || !/^\d+$/.test(id)) {
    await ctx.reply("Usage: /unban <numeric_telegram_id>");
    return;
  }

  ctx.bot.db.setBanned(Number(id), false);
  await ctx.reply(`User ${id} has been restored.`);
}

export async function broadcastCommand(ctx) {
  if (await rejectIfNotAdmin(ctx)) return;

  const msg = ctx.match?.trim();

  if (!msg) {
    await ctx.reply("Usage: /broadcast <announcement message>");
    return;
  }

  const users = ctx.bot.db.getAllUserIds();
  let sent = 0;
  let failed = 0;

  for (const uid of users) {
    try {
      await ctx.api.sendMessage(
        uid,
        `[GLOBAL AI STUDIO]\n${msg.slice(0, 1000)}`
      );
      sent++;
    } catch {
      failed++;
    }
  }

  await ctx.reply(
    `Broadcast finished. Sent: ${sent}, Failed: ${failed}.`
  );
}
