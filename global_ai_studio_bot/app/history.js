
export async function historyCommand(ctx) {
  const db = ctx.db;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name);

  const history = db.getUserHistory(ctx.from.id);

  if (!history || history.length === 0) {
    await ctx.reply(
      "📂 ገና ምንም ዝተፈጥረ ስራሕ የለን።"
    );
    return;
  }

  let message = "📂 **Your Creation History**\n\n";

  for (const item of history) {
    message += `🎬 ${item.title || "Untitled"}\n`;
    message += `📅 ${item.created_at}\n`;
    message += `📌 ${item.status || "Completed"}\n\n`;
  }

  await ctx.reply(message, { parse_mode: "Markdown" });
}

export async function handleHistoryCallback(ctx) {
  await ctx.answerCallbackQuery();

  const data = ctx.callbackQuery.data;

  if (data === "nav:history") {
    await historyCommand(ctx);
  }
}
