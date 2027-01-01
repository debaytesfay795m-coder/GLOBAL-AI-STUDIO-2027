/** Central configuration, plan definitions, film genres, and real provider limits. */
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BASE_DIR = path.resolve(__dirname, "..");

function parseAdminIds(raw = "") {
  const ids = new Set();
  for (const part of String(raw).split(",")) {
    const item = part.trim();
    if (/^\d+$/.test(item)) {
      ids.add(Number(item));
    }
  }
  return ids;
}

export function envInt(name, defaultValue, minimum = 1, env = process.env) {
  const raw = String(env[name] ?? "").trim();
  if (!raw) return defaultValue;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || !/^-?\d+$/.test(raw)) {
    return defaultValue;
  }
  return Math.max(minimum, parsed);
}

export function normalizeHttpsUrl(rawUrl = "") {
  let cleaned = String(rawUrl || "").trim().replace(/\/+$/, "");
  if (!cleaned) return "";
  while (cleaned.toLowerCase().startsWith("https://")) {
    cleaned = cleaned.slice(8).replace(/^\/+/, "");
  }
  while (cleaned.toLowerCase().startsWith("http://")) {
    cleaned = cleaned.slice(7).replace(/^\/+/, "");
  }
  cleaned = cleaned.replace(/\/+$/, "");
  if (!cleaned) return "";
  return `https://${cleaned}`;
}

function resolvePath(envName, defaultRel, env = process.env) {
  const raw = String(env[envName] ?? "").trim();
  const candidate = raw || defaultRel;
  return path.isAbsolute(candidate) ? candidate : path.resolve(BASE_DIR, candidate);
}

export const PLANS = Object.freeze({
  free: Object.freeze({
    name: "Free",
    daily_credits: 3,
    max_quality: "480p",
    max_duration_sec: 5,
    watermark_required: true,
    monthly_price_usd: 0.0,
    notes: "Prototype tier — daily limit enforced.",
  }),
  creator: Object.freeze({
    name: "Creator",
    daily_credits: 15,
    max_quality: "720p",
    max_duration_sec: 10,
    watermark_required: true,
    monthly_price_usd: 9.0,
    notes: "Future paid plan (Telebirr / Bank of Abyssinia / CBE).",
  }),
  pro: Object.freeze({
    name: "Pro",
    daily_credits: 40,
    max_quality: "1080p",
    max_duration_sec: 15,
    watermark_required: false,
    monthly_price_usd: 24.0,
    notes: "4K only when the connected provider explicitly supports it.",
  }),
});

export const QUALITY_OPTIONS = Object.freeze({
  "480p": Object.freeze({
    code: "480p",
    label: "480p (Fast)",
    supported_on_demo: true,
    min_plan: "free",
    note: "Supported on prototype & all plans.",
  }),
  "720p": Object.freeze({
    code: "720p",
    label: "720p (HD)",
    supported_on_demo: true,
    min_plan: "creator",
    note: "Supported with HD video provider key.",
  }),
  "1080p": Object.freeze({
    code: "1080p",
    label: "1080p (Full HD)",
    supported_on_demo: false,
    min_plan: "pro",
    note: "Requires paid video API tier.",
  }),
  "4k": Object.freeze({
    code: "4k",
    label: "4K (Ultra HD)",
    supported_on_demo: false,
    min_plan: "pro",
    note: "Unavailable on current prototype provider.",
  }),
});

export const SUPPORTED_FORMATS = Object.freeze({
  "9:16": Object.freeze([480, 854]),
  "16:9": Object.freeze([854, 480]),
  "1:1": Object.freeze([640, 640]),
});

export const FILM_GENRES = Object.freeze({
  action: Object.freeze({
    id: "action",
    label: "Action",
    lighting: "high-contrast dynamic rim lighting, atmospheric haze, teal and amber palette",
    camera: "wide anamorphic tracking shot, crisp motion energy, dramatic depth of field",
    safetyNote: "fictional, PG-13 heroic stunt action, strictly non-graphic",
  }),
  drama: Object.freeze({
    id: "drama",
    label: "Drama",
    lighting: "naturalistic golden-hour window light, soft shadows, rich skin tones",
    camera: "intimate medium close-up, shallow 50mm bokeh, expressive framing",
    safetyNote: "emotionally authentic storytelling",
  }),
  adventure: Object.freeze({
    id: "adventure",
    label: "Adventure",
    lighting: "sweeping sunlit vistas, volumetric clouds, vibrant natural earth tones",
    camera: "epic aerial establishing shot, vast scale foreground-to-horizon composition",
    safetyNote: "exciting exploration and discovery",
  }),
  scifi: Object.freeze({
    id: "scifi",
    label: "Science Fiction",
    lighting: "futuristic blue and violet volumetric glow, sleek reflective architectural surfaces",
    camera: "symmetrical wide-angle cinema frame, subtle anamorphic lens flare",
    safetyNote: "imaginative futuristic worldbuilding",
  }),
  fantasy: Object.freeze({
    id: "fantasy",
    label: "Fantasy",
    lighting: "ethereal moonlit mist, warm lantern highlights, magical floating embers",
    camera: "painterly wide establishing frame, intricate layered medieval-mystic set design",
    safetyNote: "mythic wonder and adventure",
  }),
  historical: Object.freeze({
    id: "historical",
    label: "Historical",
    lighting: "warm torchlight and overcast daylight, authentic period textures and patina",
    camera: "classic 35mm cinema framing, detailed heritage architecture and costumes",
    safetyNote: "respectful, historically inspired atmosphere",
  }),
  mystery: Object.freeze({
    id: "mystery",
    label: "Mystery & Detective",
    lighting: "neo-noir rain-slicked reflections, Venetian blind shadows, moody sodium streetlights",
    camera: "angled Dutch-tilt or over-the-shoulder suspense framing, crisp focal point",
    safetyNote: "clever suspenseful detective tone, non-graphic",
  }),
  documentary: Object.freeze({
    id: "documentary",
    label: "Nature & Documentary",
    lighting: "authentic dawn and dusk natural lighting, rich ecological textures",
    camera: "steady telephoto wildlife or cultural portrait framing, razor-sharp realism",
    safetyNote: "educational, respectful real-world visual storytelling",
  }),
});

export const SUPPORTED_GENRES = Object.freeze([
  "action",
  "drama",
  "adventure",
  "scifi",
  "fantasy",
  "historical",
  "mystery",
  "documentary",
  // Legacy aliases kept for backwards compatibility with existing records
  "cinematic",
  "education",
  "music",
  "news",
  "story",
  "business",
]);

export const QUALITY_ORDER = Object.freeze({
  "480p": 1,
  "720p": 2,
  "1080p": 3,
  "4k": 4,
});

export class Settings {
  constructor(overrides = {}, env = process.env) {
    this.telegramBotToken = String(
      overrides.telegramBotToken ?? env.TELEGRAM_BOT_TOKEN ?? ""
    ).trim();
    this.adminUserIds =
      overrides.adminUserIds instanceof Set
        ? overrides.adminUserIds
        : parseAdminIds(overrides.adminUserIds ?? env.ADMIN_USER_IDS ?? "");

    // Script Writer (Gemini Interactions API — gemini-helium)
    this.geminiApiKey = String(overrides.geminiApiKey ?? env.GEMINI_API_KEY ?? "").trim();
    this.geminiModel = String(
      overrides.geminiModel ?? (env.GEMINI_MODEL || "gemini-helium")
    ).trim();

    // AI Image Generator ("gemini" | "huggingface" | "disabled")
    this.imageProvider = String(
      overrides.imageProvider ?? (env.IMAGE_PROVIDER || "gemini")
    )
      .trim()
      .toLowerCase();
    this.imageModel = String(
      overrides.imageModel ?? (env.IMAGE_MODEL || "gemini-3.1-flash-lite-image")
    ).trim();
    this.hfApiToken = String(overrides.hfApiToken ?? env.HF_API_TOKEN ?? "").trim();
    this.hfImageModel = String(
      overrides.hfImageModel ?? (env.HF_IMAGE_MODEL || "black-forest-labs/FLUX.1-schnell")
    ).trim();

    // Video Generator ("gemini_omni" | "replicate" | "storyboard_demo")
    this.videoProvider = String(
      overrides.videoProvider ?? (env.VIDEO_PROVIDER || "storyboard_demo")
    )
      .trim()
      .toLowerCase();
    this.videoModel = String(
      overrides.videoModel ?? (env.VIDEO_MODEL || "gemini-omni-1.2-flash")
    ).trim();
    this.videoApiKey = String(overrides.videoApiKey ?? env.VIDEO_API_KEY ?? "").trim();
    this.videoApiBaseUrl = String(
      overrides.videoApiBaseUrl ?? env.VIDEO_API_BASE_URL ?? ""
    ).trim();

    this.databasePath = overrides.databasePath
      ? path.resolve(String(overrides.databasePath))
      : resolvePath("DATABASE_PATH", "data/global_ai_studio.db", env);
    this.tempMediaDir = overrides.tempMediaDir
      ? path.resolve(String(overrides.tempMediaDir))
      : resolvePath("TEMP_MEDIA_DIR", "tmp_media", env);

    this.maxHistoryPerUser =
      overrides.maxHistoryPerUser ?? envInt("MAX_HISTORY_PER_USER", 20, 5, env);
    this.brandWatermark = String(
      overrides.brandWatermark ?? (env.BRAND_WATERMARK || "GLOBAL AI STUDIO 2027")
    ).trim();
    this.defaultDailyFreeCredits =
      overrides.defaultDailyFreeCredits ?? envInt("DEFAULT_DAILY_FREE_CREDITS", 3, 1, env);
    this.maxPromptLength =
      overrides.maxPromptLength ?? envInt("MAX_PROMPT_LENGTH", 800, 100, env);
    this.maxRequestsPerMinute =
      overrides.maxRequestsPerMinute ?? envInt("MAX_REQUESTS_PER_MINUTE", 10, 2, env);
    this.port = overrides.port ?? envInt("PORT", 8080, 1, env);
    this.miniappUrl =
      overrides.miniappUrl !== undefined
        ? normalizeHttpsUrl(overrides.miniappUrl)
        : normalizeHttpsUrl(env.MINIAPP_URL || "") ||
          normalizeHttpsUrl(env.RAILWAY_PUBLIC_DOMAIN || "");
    this.logLevel = String(overrides.logLevel ?? (env.LOG_LEVEL || "INFO"))
      .trim()
      .toUpperCase() || "INFO";
  }

  ensureDirs() {
    fs.mkdirSync(path.dirname(this.databasePath), { recursive: true });
    fs.mkdirSync(this.tempMediaDir, { recursive: true });
  }

  isImageConfigured() {
    if (this.imageProvider === "huggingface") return Boolean(this.hfApiToken);
    if (this.imageProvider === "gemini") return Boolean(this.geminiApiKey);
    return false;
  }

  isVideoApiConfigured() {
    if (this.videoProvider === "gemini_omni") {
      return Boolean(this.videoApiKey || this.geminiApiKey);
    }
    if (this.videoProvider === "replicate") {
      return Boolean(this.videoApiKey);
    }
    return false;
  }

  isVideoDemo() {
    return this.videoProvider === "storyboard_demo" || !this.isVideoApiConfigured();
  }

  validateForBot() {
    if (
      !this.telegramBotToken ||
      this.telegramBotToken === "YOUR_TELEGRAM_BOT_TOKEN_HERE"
    ) {
      throw new Error(
        "TELEGRAM_BOT_TOKEN is missing. Open @BotFather in Telegram, copy your token, " +
          "and add it to your .env file or Railway Variables panel."
      );
    }
  }
}

export function getEffectiveQuality(requested, planKey, provider) {
  const plan = PLANS[planKey] ?? PLANS.free;
  const maxAllowed = plan.max_quality;

  if (
    provider === "storyboard_demo" &&
    (QUALITY_ORDER[requested] ?? 1) > QUALITY_ORDER["720p"]
  ) {
    return [
      "720p",
      `${String(requested).toUpperCase()} is not supported by the free storyboard demo provider. Adjusted to 720p preview.`,
    ];
  }

  if (provider === "gemini_omni" && requested === "480p") {
    return ["720p", "Gemini Omni Flash generates 360p/720p/1080p/4K; adjusted to 720p."];
  }

  if ((QUALITY_ORDER[requested] ?? 1) > (QUALITY_ORDER[maxAllowed] ?? 1)) {
    return [
      maxAllowed,
      `Your ${plan.name} plan supports up to ${maxAllowed}. Adjusted from ${requested} to ${maxAllowed}.`,
    ];
  }

  return [requested, ""];
}
