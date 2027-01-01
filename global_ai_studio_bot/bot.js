/** GLOBAL AI STUDIO — Telegram AI Video Bot & Mini App Entry Point (Node.js / grammY).
 *
 * Start:
 *   1. Copy .env.example to .env and set TELEGRAM_BOT_TOKEN.
 *   2. Run: npm install && npm start
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Bot, GrammyError, HttpError } from "grammy";
import { Settings } from "./app/config.js";
import { Database } from "./app/database.js";
import {
  adminCommand,
  banCommand,
  broadcastCommand,
  reportCommand,
  statsCommand,
  unbanCommand,
} from "./app/handlers/admin.js";
import {
  feedbackCommand,
  handleNavCallback,
  helpCommand,
  loginCommand,
  logoutCommand,
  plansCommand,
  profileCommand,
  projectsCommand,
  settingsCommand,
  startCommand,
} from "./app/handlers/core.js";
import { handleHistoryCallback, historyCommand } from "./app/handlers/history.js";
import {
  handlePhotoMessage,
  handleServiceCallback,
  handleTextMessage,
} from "./app/handlers/studio.js";
import { startMiniAppServer } from "./miniapp_server.js";

export function buildBot(settings, db, botState = { running: false, status: "built" }) {
  settings.ensureDirs();
  settings.validateForBot();

  const userState = new Map();
  const deps = { settings, db, userState, botState };
  const bot = new Bot(settings.telegramBotToken);

  // Stage 1 — Core commands
  bot.command("start", (ctx) => startCommand(ctx, deps));
  bot.command("create", (ctx) => startCommand(ctx, deps));
  bot.command("login", (ctx) => loginCommand(ctx, deps));
  bot.command("logout", (ctx) => logoutCommand(ctx, deps));
  bot.command("projects", (ctx) => projectsCommand(ctx, deps));
  bot.command("help", (ctx) => helpCommand(ctx, deps));
  bot.command("settings", (ctx) => settingsCommand(ctx, deps));
  bot.command("profile", (ctx) => profileCommand(ctx, deps));
  bot.command("plans", (ctx) => plansCommand(ctx, deps));
  bot.command("feedback", (ctx) => feedbackCommand(ctx, deps));

  // Stage 3 — History & Admin commands
  bot.command("history", (ctx) => historyCommand(ctx, deps));
  bot.command("admin", (ctx) => adminCommand(ctx, deps));
  bot.command("stats", (ctx) => statsCommand(ctx, deps));
  bot.command("report", (ctx) => reportCommand(ctx, deps));
  bot.command("ban", (ctx) => banCommand(ctx, deps));
  bot.command("unban", (ctx) => unbanCommand(ctx, deps));
  bot.command("broadcast", (ctx) => broadcastCommand(ctx, deps));

  // Inline callbacks (register hist:/nav:history before generic nav:)
  bot.callbackQuery(/^(hist:|nav:history$)/, (ctx) => handleHistoryCallback(ctx, deps));
  bot.callbackQuery(/^(nav:|set_|auth:|proj:)/, (ctx) => handleNavCallback(ctx, deps));
  bot.callbackQuery(/^svc:/, (ctx) => handleServiceCallback(ctx, deps));

  // Stage 2 — Photos & text prompts
  bot.on("message:photo", (ctx) => handlePhotoMessage(ctx, deps));
  bot.on("message:text", (ctx) => {
    if (ctx.message.text.startsWith("/")) return;
    return handleTextMessage(ctx, deps);
  });

  bot.catch(async (err) => {
    const e = err.error;
    if (e instanceof GrammyError) {
      if (e.error_code === 401) {
        botState.running = false;
        botState.status = "invalid_token";
        console.error("TELEGRAM_BOT_TOKEN rejected by Telegram API. Check Railway Variables.");
        return;
      }
      if (e.error_code === 409) {
        botState.running = false;
        botState.status = "conflict";
        console.error("Telegram polling conflict: another bot instance is running with the same token.");
        return;
      }
      console.error(`Telegram API error (${e.error_code}): ${e.description}`);
    } else if (e instanceof HttpError) {
      console.error("Could not contact Telegram API:", e.message);
    } else {
      console.error("Unhandled bot error:", e instanceof Error ? e.message : String(e));
    }
    try {
      await err.ctx?.reply(
        "Sorry, something went wrong while processing your request. Please try again."
      );
    } catch {
      // ignore reply failures
    }
  });

  return bot;
}

async function runService() {
  const settings = new Settings();
  settings.ensureDirs();
  const db = new Database(settings.databasePath, settings.defaultDailyFreeCredits);
  const botState = { running: false, status: "starting" };

  // Bind Express Mini App & /health on 0.0.0.0:$PORT FIRST (decoupled from Telegram auth)
  const server = await startMiniAppServer(settings, db, botState);
  console.log(
    `Startup config | runtime=node port=${settings.port} miniapp_url_set=${Boolean(
      settings.miniappUrl
    )} token_set=${Boolean(settings.telegramBotToken)} gemini_set=${Boolean(
      settings.geminiApiKey
    )} image_provider=${settings.imageProvider} video_provider=${settings.videoProvider}`
  );

  let bot = null;
  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Shutting down GLOBAL AI STUDIO service (${signal})...`);
    botState.running = false;
    if (bot) {
      try {
        await bot.stop();
      } catch {
        // ignore stop errors
      }
    }
    server.close(() => {
      db.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));

  try {
    settings.validateForBot();
  } catch (err) {
    botState.status = "missing_token";
    console.error(`Telegram bot disabled until configured: ${err.message}`);
    return;
  }

  bot = buildBot(settings, db, botState);
  try {
    await bot.start({
      allowed_updates: ["message", "callback_query"],
      onStart: () => {
        botState.running = true;
        botState.status = "running";
        console.log("GLOBAL AI STUDIO Node.js bot polling started successfully.");
      },
    });
  } catch (err) {
    botState.running = false;
    if (err instanceof GrammyError && err.error_code === 401) {
      botState.status = "invalid_token";
      console.error("TELEGRAM_BOT_TOKEN was rejected by Telegram. Update it in Railway Variables.");
    } else if (err instanceof GrammyError && err.error_code === 409) {
      botState.status = "conflict";
      console.error("Telegram polling conflict: another instance is already polling this token.");
    } else {
      botState.status = "error";
      console.error("Error starting Telegram bot:", err instanceof Error ? err.message : String(err));
    }
  }
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  runService().catch((err) => {
    console.error("Fatal startup error:", err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
