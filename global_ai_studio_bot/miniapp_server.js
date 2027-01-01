/** Express web server for the GLOBAL AI STUDIO 2027 Telegram Mini App.
 *
 * Runs inside the exact same Node.js event loop as grammY so both the bot
 * and the HTTPS Mini App share one Railway service on 0.0.0.0:$PORT.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import multer from "multer";
import { FILM_GENRES, PLANS, SUPPORTED_FORMATS, SUPPORTED_GENRES } from "./app/config.js";
import { SUPPORTED_LANGUAGES } from "./app/i18n.js";
import {
  buildCinematicImagePrompt,
  buildSrtSubtitles,
  developScreenplay,
  formatScreenplayText,
} from "./app/services/film_prompts.js";
import { ALLOWED_ASPECT_RATIOS, ImageServiceError, generateImage } from "./app/services/image_generator.js";
import { detectLanguage } from "./app/services/language.js";
import { createMiniMovie, exportFilmProject } from "./app/services/movie_maker.js";
import { checkPromptSafety } from "./app/services/safety.js";
import { ScriptServiceError, generateScript } from "./app/services/script_writer.js";
import { generateVideo } from "./app/services/video_provider.js";
import { synthesizeVoice } from "./app/services/voice_service.js";
import { ffmpegAvailable } from "./app/services/watermark.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const MINIAPP_DIR = path.resolve(__dirname, "miniapp");
export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;
export const INIT_DATA_MAX_AGE_SEC = 24 * 3600;

function sniffImageExt(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ".jpg";
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return ".png";
  }
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return ".webp";
  }
  return null;
}

function safeHeader(text) {
  return String(text || "").replace(/[\r\n]+/g, " ").slice(0, 400);
}

function safeFilenameSlug(title, fallback = "film_project") {
  const slug = String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return slug || fallback;
}

function serializeUserProfile(user, db) {
  const plan = PLANS[user.plan] ?? PLANS.free;
  const projects = db.listProjects(user.telegram_id, 50);
  const recentHistory = db.getHistory(user.telegram_id, 8).map((item) => ({
    id: item.id,
    service: item.service,
    prompt: item.prompt,
    language: item.language,
    format: item.format,
    quality: item.quality,
    genre: item.genre,
    created_at: item.created_at,
  }));
  return {
    telegram_id: user.telegram_id,
    first_name: user.first_name || "",
    language: user.language,
    preferred_format: user.preferred_format,
    preferred_quality: user.preferred_quality,
    preferred_voice: user.preferred_voice,
    preferred_genre: user.preferred_genre,
    subtitles_enabled: user.subtitles_enabled !== 0,
    bg_audio_enabled: Boolean(user.bg_audio_enabled),
    notifications_enabled: user.notifications_enabled !== 0,
    plan: user.plan,
    plan_name: plan.name,
    daily_used: user.daily_used,
    daily_limit: plan.daily_credits,
    total_created: user.total_created,
    projects_count: projects.length,
    recent_history: recentHistory,
  };
}

export function verifyTelegramInitData(
  initData,
  botToken,
  maxAgeSec = INIT_DATA_MAX_AGE_SEC,
  nowTs = null
) {
  if (!initData || !botToken) return null;

  let params;
  try {
    params = new URLSearchParams(initData);
  } catch {
    return null;
  }

  const receivedHash = params.get("hash") || "";
  if (!receivedHash || !/^[0-9a-f]{64}$/i.test(receivedHash)) return null;
  params.delete("hash");

  const authDateRaw = params.get("auth_date") || "";
  if (!/^\d+$/.test(authDateRaw)) return null;
  const authDate = Number(authDateRaw);
  const current = nowTs !== null ? Number(nowTs) : Math.floor(Date.now() / 1000);
  if (current - authDate > maxAgeSec || authDate > current + 60) return null;

  const entries = [];
  for (const [k, v] of params.entries()) entries.push([k, v]);
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join("\n");

  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken, "utf8").digest();
  const expectedHash = crypto
    .createHmac("sha256", secretKey)
    .update(dataCheckString, "utf8")
    .digest("hex");

  const a = Buffer.from(expectedHash, "hex");
  const b = Buffer.from(receivedHash, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  const userRaw = params.get("user");
  if (!userRaw) return null;
  let userObj;
  try {
    userObj = JSON.parse(userRaw);
  } catch {
    return null;
  }
  if (!userObj || typeof userObj !== "object" || !Number.isInteger(userObj.id)) {
    return null;
  }
  return userObj;
}

function extractBearerToken(req) {
  const auth = String(req.headers.authorization || "").trim();
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

function authenticate(req, res, { settings, db }) {
  let user = null;
  const bearer = extractBearerToken(req);
  if (bearer) {
    user = db.getSessionUser(bearer);
    if (!user) {
      res.status(401).json({
        error: "Session expired or signed out. Please log in again from @GlobalAIStudio2027Bot.",
      });
      return null;
    }
  } else {
    const initData = String(req.headers["x-telegram-init-data"] || "").trim();
    const tgUser = verifyTelegramInitData(initData, settings.telegramBotToken);
    if (!tgUser) {
      res.status(401).json({
        error: "Please open this Mini App inside @GlobalAIStudio2027Bot on Telegram.",
      });
      return null;
    }
    user = db.ensureUser(Number(tgUser.id), String(tgUser.first_name || ""));
  }

  if (user.is_banned) {
    res.status(403).json({ error: "Your account is currently suspended." });
    return null;
  }
  if (!db.checkRateLimit(Number(user.telegram_id), settings.maxRequestsPerMinute)) {
    res.status(429).json({ error: "Too many requests. Please wait a minute." });
    return null;
  }
  return user;
}

function consumeCreditOrError(res, db, user) {
  const plan = PLANS[user.plan] ?? PLANS.free;
  const [allowed, used] = db.consumeDailyCredit(user.telegram_id, plan.daily_credits);
  if (!allowed) {
    res.status(429).json({
      error: `Daily allowance reached (${used}/${plan.daily_credits}). Resets tomorrow UTC.`,
    });
    return false;
  }
  return true;
}

function parseProjectId(raw) {
  if (!/^\d+$/.test(String(raw || ""))) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function serveStaticFile(filename, contentType) {
  return (_req, res) => {
    const resolved = path.resolve(MINIAPP_DIR, filename);
    if (!resolved.startsWith(MINIAPP_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).send("Not Found");
      return;
    }
    res.setHeader("Content-Type", contentType);
    res.send(fs.readFileSync(resolved));
  };
}

export function createMiniAppExpressApp(settings, db, botState = { running: false, status: "standalone" }) {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_IMAGE_UPLOAD_BYTES },
  });

  app.get("/", serveStaticFile("index.html", "text/html; charset=utf-8"));
  app.get("/index.html", serveStaticFile("index.html", "text/html; charset=utf-8"));
  app.get("/styles.css", serveStaticFile("styles.css", "text/css; charset=utf-8"));
  app.get("/app.js", serveStaticFile("app.js", "application/javascript; charset=utf-8"));

  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      service: "global-ai-studio-2027-miniapp",
      runtime: "node",
      port: settings.port,
      bot_running: Boolean(botState.running),
      bot_status: String(botState.status || "unknown"),
    });
  });

  app.get("/api/status", (_req, res) => {
    res.json({
      brand: "GLOBAL AI STUDIO 2027",
      bot_username: "GlobalAIStudio2027Bot",
      runtime: "node",
      bot_running: Boolean(botState.running),
      bot_status: String(botState.status || "unknown"),
      miniapp_url_configured: Boolean(settings.miniappUrl),
      video_mode: settings.videoProvider,
      video_model: settings.videoModel,
      video_is_demo: settings.isVideoDemo(),
      gemini_configured: Boolean(settings.geminiApiKey),
      gemini_model: settings.geminiModel,
      image_provider: settings.imageProvider,
      image_model:
        settings.imageProvider === "huggingface" ? settings.hfImageModel : settings.imageModel,
      image_configured: settings.isImageConfigured(),
      ffmpeg_available: ffmpegAvailable(),
      voice_available: true,
      voice_note:
        "English & Amharic neural voices via node-edge-tts; Tigrinya falls back to Amharic voice.",
      payments_enabled: false,
      supported_languages: Object.keys(SUPPORTED_LANGUAGES),
      supported_formats: Object.keys(SUPPORTED_FORMATS),
      film_genres: Object.values(FILM_GENRES),
    });
  });

  app.get("/api/genres", (_req, res) => {
    res.json({ genres: Object.values(FILM_GENRES) });
  });

  // ---------- Secure Telegram Session Auth ----------

  app.post("/api/auth/login", (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const initData = String(body.initData || req.headers["x-telegram-init-data"] || "").trim();
    const tgUser = verifyTelegramInitData(initData, settings.telegramBotToken);
    if (!tgUser) {
      res.status(401).json({
        error: "Invalid or expired Telegram authentication data. Reopen from @GlobalAIStudio2027Bot.",
      });
      return;
    }
    const user = db.ensureUser(Number(tgUser.id), String(tgUser.first_name || ""));
    if (user.is_banned) {
      res.status(403).json({ error: "Your account is currently suspended." });
      return;
    }
    const session = db.createSession(user.telegram_id, 24);
    res.json({
      session_token: session.token,
      expires_at: session.expiresAt,
      user: serializeUserProfile(user, db),
    });
  });

  app.post("/api/auth/logout", (req, res) => {
    const bearer = extractBearerToken(req);
    if (bearer) {
      db.revokeSession(bearer);
    }
    res.json({ ok: true });
  });

  // ---------- Profile & Settings ----------

  app.get("/api/me", (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    res.json(serializeUserProfile(user, db));
  });

  app.post("/api/settings", (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const uid = user.telegram_id;

    if (SUPPORTED_LANGUAGES[body.language]) {
      db.updateUserPref(uid, "language", body.language);
    }
    if (SUPPORTED_FORMATS[body.preferred_format]) {
      db.updateUserPref(uid, "preferred_format", body.preferred_format);
    }
    if (["480p", "720p", "1080p", "4k"].includes(body.preferred_quality)) {
      db.updateUserPref(uid, "preferred_quality", body.preferred_quality);
    }
    if (body.preferred_voice === "male" || body.preferred_voice === "female") {
      db.updateUserPref(uid, "preferred_voice", body.preferred_voice);
    }
    if (SUPPORTED_GENRES.includes(body.preferred_genre)) {
      db.updateUserPref(uid, "preferred_genre", body.preferred_genre);
    }
    if (typeof body.subtitles_enabled === "boolean") {
      db.updateUserPref(uid, "subtitles_enabled", body.subtitles_enabled ? 1 : 0);
    }
    if (typeof body.bg_audio_enabled === "boolean") {
      db.updateUserPref(uid, "bg_audio_enabled", body.bg_audio_enabled ? 1 : 0);
    }
    if (typeof body.notifications_enabled === "boolean") {
      db.updateUserPref(uid, "notifications_enabled", body.notifications_enabled ? 1 : 0);
    }

    const updated = db.ensureUser(uid, user.first_name);
    res.json({ ok: true, user: serializeUserProfile(updated, db), language: updated.language });
  });

  // ---------- Saved Film Projects & Complete Movie Production ----------

  app.get("/api/projects", (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    res.json({ projects: db.listProjects(user.telegram_id, 50) });
  });

  app.post("/api/projects", (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const title = String(body.title || "Untitled Film Project").trim();
    const storyIdea = String(body.story_idea || "").trim();

    if (storyIdea) {
      const mod = checkPromptSafety(storyIdea, 1200);
      if (!mod.allowed) {
        db.logModeration(user.telegram_id, storyIdea, mod.reason);
        res.status(400).json({ error: mod.reason });
        return;
      }
    }

    const project = db.createProject(user.telegram_id, {
      title,
      story_idea: storyIdea,
      genre: SUPPORTED_GENRES.includes(body.genre) ? body.genre : user.preferred_genre,
      video_format: SUPPORTED_FORMATS[body.video_format] ? body.video_format : user.preferred_format,
      quality: ["480p", "720p", "1080p", "4k"].includes(body.quality) ? body.quality : user.preferred_quality,
      voice_gender: body.voice_gender === "male" ? "male" : user.preferred_voice,
      language: SUPPORTED_LANGUAGES[body.language] ? body.language : user.language,
      subtitles_enabled:
        typeof body.subtitles_enabled === "boolean"
          ? body.subtitles_enabled
          : user.subtitles_enabled !== 0,
      bg_audio_enabled:
        typeof body.bg_audio_enabled === "boolean"
          ? body.bg_audio_enabled
          : Boolean(user.bg_audio_enabled),
      character_sheet: String(body.character_sheet || ""),
      screenplay: String(body.screenplay || ""),
      scenes: Array.isArray(body.scenes) ? body.scenes : [],
      status: "draft",
    });
    res.status(201).json({ project });
  });

  app.get("/api/projects/:id", (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const pid = parseProjectId(req.params.id);
    if (!pid) {
      res.status(400).json({ error: "Invalid project ID." });
      return;
    }
    const project = db.getProject(user.telegram_id, pid);
    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.json({ project });
  });

  app.put("/api/projects/:id", (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const pid = parseProjectId(req.params.id);
    if (!pid) {
      res.status(400).json({ error: "Invalid project ID." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updated = db.updateProject(user.telegram_id, pid, body);
    if (!updated) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.json({ project: updated });
  });

  app.delete("/api/projects/:id", (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const pid = parseProjectId(req.params.id);
    if (!pid) {
      res.status(400).json({ error: "Invalid project ID." });
      return;
    }
    const deleted = db.deleteProject(user.telegram_id, pid);
    if (!deleted) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.json({ ok: true });
  });

  app.post("/api/projects/:id/develop", async (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const pid = parseProjectId(req.params.id);
    if (!pid) {
      res.status(400).json({ error: "Invalid project ID." });
      return;
    }
    const project = db.getProject(user.telegram_id, pid);
    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const idea = String(req.body?.story_idea || project.story_idea || "").trim();
    const mod = checkPromptSafety(idea, 1200);
    if (!mod.allowed) {
      db.logModeration(user.telegram_id, idea, mod.reason);
      res.status(400).json({ error: mod.reason });
      return;
    }
    if (!settings.geminiApiKey) {
      res.status(503).json({
        error:
          "GEMINI_API_KEY is not configured on Railway yet. Add it in Variables to automatically develop screenplays and scene breakdowns.",
      });
      return;
    }
    if (!consumeCreditOrError(res, db, user)) return;

    try {
      const lang = detectLanguage(idea, project.language || user.language);
      const result = await developScreenplay({
        idea,
        genre: project.genre,
        language: lang,
        videoFormat: project.video_format,
        characterSheet: project.character_sheet,
        apiKey: settings.geminiApiKey,
        model: settings.geminiModel,
      });

      const updated = db.updateProject(user.telegram_id, pid, {
        title: result.title || project.title,
        story_idea: idea,
        language: lang,
        character_sheet: result.characterSheet,
        screenplay: formatScreenplayText({
          ...project,
          title: result.title,
          story_idea: idea,
          character_sheet: result.characterSheet,
          scenes: result.scenes,
        }),
        scenes: result.scenes,
        status: "scripted",
      });
      res.json({ project: updated, logline: result.logline, source: "gemini" });
    } catch (err) {
      db.refundDailyCredit(user.telegram_id);
      res.status(502).json({
        error: err instanceof ScriptServiceError ? err.message : "Screenplay development failed.",
      });
    }
  });

  app.post("/api/projects/:id/scenes/:idx/image", async (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const pid = parseProjectId(req.params.id);
    const idx = Number.parseInt(String(req.params.idx || ""), 10);
    if (!pid || !Number.isInteger(idx) || idx < 0) {
      res.status(400).json({ error: "Invalid project or scene index." });
      return;
    }
    const project = db.getProject(user.telegram_id, pid);
    if (!project || !project.scenes[idx]) {
      res.status(404).json({ error: "Project scene not found." });
      return;
    }
    if (!settings.isImageConfigured()) {
      res.status(503).json({
        error:
          "Image Generator is not configured yet. Set a billing-enabled GEMINI_API_KEY (IMAGE_PROVIDER=gemini) or IMAGE_PROVIDER=huggingface with HF_API_TOKEN.",
      });
      return;
    }
    const scene = project.scenes[idx];
    const baseDesc = String(scene.visualPrompt || scene.narration || scene.heading || "").trim();
    const mod = checkPromptSafety(baseDesc, settings.maxPromptLength);
    if (!mod.allowed) {
      db.logModeration(user.telegram_id, baseDesc, mod.reason);
      res.status(400).json({ error: mod.reason });
      return;
    }
    if (!consumeCreditOrError(res, db, user)) return;

    const cinematicPrompt = buildCinematicImagePrompt({
      description: baseDesc,
      genre: project.genre,
      characterSheet: project.character_sheet,
    });
    const ratio = ALLOWED_ASPECT_RATIOS.has(project.video_format) ? project.video_format : "16:9";

    let imgPath = null;
    try {
      const result = await generateImage({ prompt: cinematicPrompt, aspectRatio: ratio, settings });
      imgPath = result.imagePath;
      const data = fs.readFileSync(imgPath);
      res.setHeader("Content-Type", result.mimeType);
      res.setHeader("X-Image-Provider", safeHeader(result.providerUsed));
      res.setHeader("X-Image-Model", safeHeader(result.modelUsed));
      res.setHeader("X-Studio-Notice", safeHeader(result.notice));
      res.send(data);
    } catch (err) {
      db.refundDailyCredit(user.telegram_id);
      res.status(502).json({
        error: err instanceof ImageServiceError ? err.message : "Scene image generation failed.",
      });
    } finally {
      if (imgPath) fs.rmSync(imgPath, { force: true });
    }
  });

  app.get("/api/projects/:id/subtitles.srt", (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const pid = parseProjectId(req.params.id);
    if (!pid) {
      res.status(400).json({ error: "Invalid project ID." });
      return;
    }
    const project = db.getProject(user.telegram_id, pid);
    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const srt = buildSrtSubtitles(project.scenes);
    const slug = safeFilenameSlug(project.title);
    res.setHeader("Content-Type", "application/x-subrip; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${slug}.srt"`);
    res.send(srt);
  });

  app.get("/api/projects/:id/screenplay.txt", (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const pid = parseProjectId(req.params.id);
    if (!pid) {
      res.status(400).json({ error: "Invalid project ID." });
      return;
    }
    const project = db.getProject(user.telegram_id, pid);
    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const txt = formatScreenplayText(project);
    const slug = safeFilenameSlug(project.title);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${slug}_screenplay.txt"`);
    res.send(txt);
  });

  app.post("/api/projects/:id/export", async (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const pid = parseProjectId(req.params.id);
    if (!pid) {
      res.status(400).json({ error: "Invalid project ID." });
      return;
    }
    const project = db.getProject(user.telegram_id, pid);
    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    if (!consumeCreditOrError(res, db, user)) return;

    const plan = PLANS[user.plan] ?? PLANS.free;
    let videoPath = null;
    try {
      const result = await exportFilmProject({
        project,
        settings,
        includeWatermark: plan.watermark_required,
        includeVoice: req.body?.include_voice !== false,
      });
      videoPath = result.videoPath;
      const data = fs.readFileSync(videoPath);
      db.updateProject(user.telegram_id, pid, { status: "exported" });
      db.addCreation(
        user.telegram_id,
        "movie_maker",
        project.title,
        project.language,
        project.video_format,
        project.quality,
        project.genre,
        "",
        `${result.sceneCount} scenes · ${result.durationSec}s`,
        settings.maxHistoryPerUser
      );
      const slug = safeFilenameSlug(project.title);
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("Content-Disposition", `attachment; filename="${slug}.mp4"`);
      res.setHeader("X-Video-Is-Demo", "true");
      res.setHeader("X-Studio-Notice", safeHeader(result.notice));
      res.send(data);
    } catch (err) {
      db.refundDailyCredit(user.telegram_id);
      res.status(503).json({
        error: err instanceof Error ? err.message : "Film export failed.",
      });
    } finally {
      if (videoPath) fs.rmSync(videoPath, { force: true });
    }
  });

  // ---------- Individual Studio Tools ----------

  app.post("/api/image", async (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const prompt = String(body.prompt || "").trim();
    const genre = SUPPORTED_GENRES.includes(body.genre) ? body.genre : user.preferred_genre;
    const characterSheet = String(body.character_sheet || "").trim();
    let ratio = String(body.aspect_ratio || user.preferred_format || "1:1").trim();
    if (!ALLOWED_ASPECT_RATIOS.has(ratio)) ratio = "1:1";

    const mod = checkPromptSafety(prompt, settings.maxPromptLength);
    if (!mod.allowed) {
      db.logModeration(user.telegram_id, prompt, mod.reason);
      res.status(400).json({ error: mod.reason });
      return;
    }
    if (!settings.isImageConfigured()) {
      res.status(503).json({
        error:
          "Image Generator is not configured yet. On Railway, set a billing-enabled " +
          "GEMINI_API_KEY (IMAGE_PROVIDER=gemini) or set IMAGE_PROVIDER=huggingface with HF_API_TOKEN.",
      });
      return;
    }
    if (!consumeCreditOrError(res, db, user)) return;

    const finalPrompt = buildCinematicImagePrompt({
      description: prompt,
      genre,
      characterSheet,
    });

    let imgPath = null;
    try {
      const result = await generateImage({ prompt: finalPrompt, aspectRatio: ratio, settings });
      imgPath = result.imagePath;
      const data = fs.readFileSync(imgPath);
      db.addCreation(
        user.telegram_id,
        "image_gen",
        prompt,
        user.language,
        ratio,
        "1K",
        genre,
        "",
        "",
        settings.maxHistoryPerUser
      );
      res.setHeader("Content-Type", result.mimeType);
      res.setHeader("X-Image-Provider", safeHeader(result.providerUsed));
      res.setHeader("X-Image-Model", safeHeader(result.modelUsed));
      res.setHeader("X-Studio-Notice", safeHeader(result.notice));
      res.send(data);
    } catch (err) {
      db.refundDailyCredit(user.telegram_id);
      const msg = err instanceof ImageServiceError ? err.message : "Image generation failed.";
      res.status(502).json({ error: msg });
    } finally {
      if (imgPath) fs.rmSync(imgPath, { force: true });
    }
  });

  app.post("/api/script", async (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const prompt = String(body.prompt || "").trim();
    const genre = SUPPORTED_GENRES.includes(body.genre) ? body.genre : user.preferred_genre;

    const mod = checkPromptSafety(prompt, settings.maxPromptLength);
    if (!mod.allowed) {
      db.logModeration(user.telegram_id, prompt, mod.reason);
      res.status(400).json({ error: mod.reason });
      return;
    }
    if (!settings.geminiApiKey) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not set on Railway yet. Add it in Variables to enable Script Writer.",
      });
      return;
    }
    if (!consumeCreditOrError(res, db, user)) return;

    const lang = detectLanguage(prompt, user.language);
    let script;
    try {
      script = await generateScript({
        topic: prompt,
        language: lang,
        genre,
        videoFormat: user.preferred_format,
        apiKey: settings.geminiApiKey,
        model: settings.geminiModel,
      });
    } catch (err) {
      db.refundDailyCredit(user.telegram_id);
      res.status(502).json({
        error: err instanceof ScriptServiceError ? err.message : "Script generation failed.",
      });
      return;
    }

    db.addCreation(
      user.telegram_id,
      "script_writer",
      prompt,
      lang,
      user.preferred_format,
      user.preferred_quality,
      genre,
      "",
      script,
      settings.maxHistoryPerUser
    );
    res.json({ script, language: lang, model: settings.geminiModel, source: "gemini" });
  });

  app.post("/api/voice", async (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const text = String(body.text || "").trim();
    const gender = body.gender === "male" ? "male" : "female";

    const mod = checkPromptSafety(text, 600);
    if (!mod.allowed) {
      db.logModeration(user.telegram_id, text, mod.reason);
      res.status(400).json({ error: mod.reason });
      return;
    }
    if (!consumeCreditOrError(res, db, user)) return;

    const lang = detectLanguage(text, user.language);
    let audioPath = null;
    try {
      const result = await synthesizeVoice({
        text,
        language: lang,
        gender,
        outputDir: settings.tempMediaDir,
      });
      audioPath = result.audioPath;
      const data = fs.readFileSync(audioPath);
      db.addCreation(
        user.telegram_id,
        "voice_gen",
        text,
        lang,
        user.preferred_format,
        user.preferred_quality,
        user.preferred_genre,
        "",
        "",
        settings.maxHistoryPerUser
      );
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("X-Voice-Name", safeHeader(result.voiceName));
      res.setHeader("X-Studio-Notice", safeHeader(result.disclosure));
      res.send(data);
    } catch {
      db.refundDailyCredit(user.telegram_id);
      res.status(502).json({ error: "Voice generation failed. Please try again." });
    } finally {
      if (audioPath) fs.rmSync(audioPath, { force: true });
    }
  });

  app.post("/api/video", async (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const prompt = String(body.prompt || "").trim();
    const genre = SUPPORTED_GENRES.includes(body.genre) ? body.genre : user.preferred_genre;

    const mod = checkPromptSafety(prompt, settings.maxPromptLength);
    if (!mod.allowed) {
      db.logModeration(user.telegram_id, prompt, mod.reason);
      res.status(400).json({ error: mod.reason });
      return;
    }
    if (!consumeCreditOrError(res, db, user)) return;

    const plan = PLANS[user.plan] ?? PLANS.free;
    let videoPath = null;
    try {
      const result = await generateVideo({
        prompt,
        videoFormat: user.preferred_format,
        requestedQuality: user.preferred_quality,
        genre,
        planKey: user.plan,
        settings,
        includeWatermark: plan.watermark_required,
      });
      videoPath = result.videoPath;
      const data = fs.readFileSync(videoPath);
      db.addCreation(
        user.telegram_id,
        "text_to_video",
        prompt,
        user.language,
        user.preferred_format,
        result.actualQuality,
        genre,
        "",
        "",
        settings.maxHistoryPerUser
      );
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("X-Video-Provider", safeHeader(result.providerUsed));
      res.setHeader("X-Video-Is-Demo", result.isDemo ? "true" : "false");
      res.setHeader("X-Studio-Notice", safeHeader(result.notice));
      res.send(data);
    } catch (err) {
      db.refundDailyCredit(user.telegram_id);
      res.status(503).json({
        error: err instanceof Error ? err.message : "Video generation failed.",
      });
    } finally {
      if (videoPath) fs.rmSync(videoPath, { force: true });
    }
  });

  app.post("/api/image-video", upload.single("image"), async (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    if (!req.file?.buffer?.length) {
      res.status(400).json({ error: "Please upload an image file." });
      return;
    }
    const ext = sniffImageExt(req.file.buffer);
    if (!ext) {
      res.status(400).json({ error: "Only valid JPG, PNG, or WebP images are accepted." });
      return;
    }

    const prompt = String(req.body?.prompt || "Animated image preview").trim();
    const mod = checkPromptSafety(prompt, settings.maxPromptLength);
    if (!mod.allowed) {
      db.logModeration(user.telegram_id, prompt, mod.reason);
      res.status(400).json({ error: mod.reason });
      return;
    }
    if (!consumeCreditOrError(res, db, user)) return;

    settings.ensureDirs();
    const imgPath = path.join(
      settings.tempMediaDir,
      `up_${crypto.randomBytes(5).toString("hex")}${ext}`
    );
    let videoPath = null;
    const plan = PLANS[user.plan] ?? PLANS.free;
    try {
      fs.writeFileSync(imgPath, req.file.buffer);
      const result = await generateVideo({
        prompt,
        videoFormat: user.preferred_format,
        requestedQuality: user.preferred_quality,
        genre: user.preferred_genre,
        planKey: user.plan,
        settings,
        sourceImage: imgPath,
        includeWatermark: plan.watermark_required,
      });
      videoPath = result.videoPath;
      const data = fs.readFileSync(videoPath);
      db.addCreation(
        user.telegram_id,
        "image_to_video",
        prompt,
        user.language,
        user.preferred_format,
        result.actualQuality,
        user.preferred_genre,
        "",
        "",
        settings.maxHistoryPerUser
      );
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("X-Video-Provider", safeHeader(result.providerUsed));
      res.setHeader("X-Video-Is-Demo", result.isDemo ? "true" : "false");
      res.setHeader("X-Studio-Notice", safeHeader(result.notice));
      res.send(data);
    } catch (err) {
      db.refundDailyCredit(user.telegram_id);
      res.status(503).json({
        error: err instanceof Error ? err.message : "Image-to-Video failed.",
      });
    } finally {
      fs.rmSync(imgPath, { force: true });
      if (videoPath) fs.rmSync(videoPath, { force: true });
    }
  });

  app.post("/api/movie", async (req, res) => {
    const user = authenticate(req, res, { settings, db });
    if (!user) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const idea = String(body.idea || "").trim();
    const genre = SUPPORTED_GENRES.includes(body.genre) ? body.genre : user.preferred_genre;

    const mod = checkPromptSafety(idea, settings.maxPromptLength);
    if (!mod.allowed) {
      db.logModeration(user.telegram_id, idea, mod.reason);
      res.status(400).json({ error: mod.reason });
      return;
    }
    if (!consumeCreditOrError(res, db, user)) return;

    const lang = detectLanguage(idea, user.language);
    const plan = PLANS[user.plan] ?? PLANS.free;
    let videoPath = null;
    let audioPath = null;
    try {
      const movie = await createMiniMovie({
        idea,
        language: lang,
        genre,
        videoFormat: user.preferred_format,
        quality: user.preferred_quality,
        voiceGender: user.preferred_voice,
        planKey: user.plan,
        settings,
        includeWatermark: plan.watermark_required,
      });
      videoPath = movie.video.videoPath;
      audioPath = movie.audioPath;
      const encoded = fs.readFileSync(videoPath).toString("base64");
      db.addCreation(
        user.telegram_id,
        "movie_maker",
        idea,
        lang,
        user.preferred_format,
        movie.video.actualQuality,
        genre,
        "",
        movie.script,
        settings.maxHistoryPerUser
      );
      res.json({
        video_base64: encoded,
        video_is_demo: movie.video.isDemo,
        video_provider: movie.video.providerUsed,
        script: movie.script,
        script_is_fallback: movie.scriptIsFallback,
        script_notice: movie.scriptNotice,
        notice: movie.video.notice,
        voice_disclosure: movie.voiceDisclosure,
      });
    } catch (err) {
      db.refundDailyCredit(user.telegram_id);
      res.status(503).json({
        error: err instanceof Error ? err.message : "Movie creation failed.",
      });
    } finally {
      if (videoPath) fs.rmSync(videoPath, { force: true });
      if (audioPath) fs.rmSync(audioPath, { force: true });
    }
  });

  // Safe multer error handler (e.g., > 5MB upload)
  app.use((err, _req, res, _next) => {
    if (err && err.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({ error: "Image too large (max 5 MB)." });
      return;
    }
    res.status(400).json({ error: "Invalid request payload." });
  });

  return app;
}

export function startMiniAppServer(settings, db, botState) {
  const app = createMiniAppExpressApp(settings, db, botState);
  return new Promise((resolve, reject) => {
    const server = app.listen(settings.port, "0.0.0.0", () => {
      console.log(
        `GLOBAL AI STUDIO 2027 Mini App server listening on http://0.0.0.0:${settings.port}`
      );
      resolve(server);
    });
    server.on("error", reject);
  });
}
