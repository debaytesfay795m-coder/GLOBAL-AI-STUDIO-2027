
import "dotenv/config";
import path from "node:path";

function parseAdminIds(raw = "") {
  return new Set(
    raw.split(",")
      .map(item => item.trim())
      .filter(item => /^\d+$/.test(item))
      .map(Number)
  );
}

export const PLANS = {
  free: {
    name: "Free",
    daily_credits: 3,
    max_quality: "480p",
    max_duration_sec: 5,
    watermark_required: true,
    monthly_price_usd: 0,
    notes: "Prototype tier — 480p demo previews, daily limit enforced."
  },
  creator: {
    name: "Creator",
    daily_credits: 15,
    max_quality: "720p",
    max_duration_sec: 10,
    watermark_required: true,
    monthly_price_usd: 9,
    notes: "Future paid plan (Telebirr / Bank of Abyssinia / CBE)."
  },
  pro: {
    name: "Pro",
    daily_credits: 40,
    max_quality: "1080p",
    max_duration_sec: 15,
    watermark_required: false,
    monthly_price_usd: 24,
    notes: "4K only when the connected provider explicitly supports it."
  }
};

export const QUALITY_OPTIONS = {
  "480p": {
    code: "480p",
    label: "480p (Fast)",
    supported_on_demo: true,
    min_plan: "free",
    note: "Supported on prototype & all plans."
  },
  "720p": {
    code: "720p",
    label: "720p (HD)",
    supported_on_demo: true,
    min_plan: "creator",
    note: "Supported with HD video provider key."
  },
  "1080p": {
    code: "1080p",
    label: "1080p (Full HD)",
    supported_on_demo: false,
    min_plan: "pro",
    note: "Requires paid video API tier."
  },
  "4k": {
    code: "4k",
    label: "4K (Ultra HD)",
    supported_on_demo: false,
    min_plan: "pro",
    note: "Unavailable on current prototype provider."
  }
};

export const SUPPORTED_FORMATS = {
  "9:16": [480, 854],
  "16:9": [854, 480],
  "1:1": [640, 640]
};

export const SUPPORTED_GENRES = [
  "cinematic",
  "documentary",
  "education",
  "music",
  "news",
  "story",
  "business"
];

export const FILM_GENRES = {
  drama: { id: "drama", label: "Drama", lighting: "soft natural light", camera: "close-up emotional shots", safetyNote: "family friendly drama" },
  cinematic: { id: "cinematic", label: "Cinematic", lighting: "dramatic cinematic light", camera: "wide establishing shots", safetyNote: "PG-13 cinematic story" },
  documentary: { id: "documentary", label: "Documentary", lighting: "natural daylight", camera: "handheld realistic shots", safetyNote: "factual and respectful" },
  education: { id: "education", label: "Education", lighting: "bright clear light", camera: "clear instructional framing", safetyNote: "educational and safe" },
  music: { id: "music", label: "Music", lighting: "colorful stage light", camera: "dynamic moving shots", safetyNote: "musical and joyful" },
  news: { id: "news", label: "News", lighting: "clean studio light", camera: "straight news framing", safetyNote: "neutral news style" },
  story: { id: "story", label: "Story", lighting: "warm storytelling light", camera: "medium narrative shots", safetyNote: "family friendly story" },
  business: { id: "business", label: "Business", lighting: "modern office light", camera: "professional corporate shots", safetyNote: "professional business style" }
};
  
    

    
    

export const QUALITY_ORDER = {
  "480p": 1,
  "720p": 2,
  "1080p": 3,
  "4k": 4
};

export class Settings {
  constructor() {
    this.telegramBotToken =
      (process.env.TELEGRAM_BOT_TOKEN || "").trim();

    this.adminUserIds =
      parseAdminIds(process.env.ADMIN_USER_IDS || "");

    this.geminiApiKey =
      (process.env.GEMINI_API_KEY || "").trim();

    this.geminiModel =
      (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();

    this.videoProvider =
      (process.env.VIDEO_PROVIDER || "storyboard_demo").trim().toLowerCase();

    this.videoApiKey =
      (process.env.VIDEO_API_KEY || "").trim();

    this.videoApiBaseUrl =
      (process.env.VIDEO_API_BASE_URL || "").trim();

    this.databasePath =
      process.env.DATABASE_PATH || "data/global_ai_studio.db";

    this.tempMediaDir =
      process.env.TEMP_MEDIA_DIR || "tmp_media";

    this.maxHistoryPerUser = Math.max(
      5, Number.parseInt(process.env.MAX_HISTORY_PER_USER || "20", 10)
    );

    this.brandWatermark =
      (process.env.BRAND_WATERMARK || "GLOBAL AI STUDIO").trim();

    this.defaultDailyFreeCredits = Math.max(
      1, Number.parseInt(process.env.DEFAULT_DAILY_FREE_CREDITS || "3", 10)
    );

    this.maxPromptLength = Math.max(
      100, Number.parseInt(process.env.MAX_PROMPT_LENGTH || "800", 10)
    );

    this.maxRequestsPerMinute = Math.max(
      2, Number.parseInt(process.env.MAX_REQUESTS_PER_MINUTE || "10", 10)
    );

    this.port = Number.parseInt(process.env.PORT || "8080", 10);

    const railwayDomain =
      (process.env.RAILWAY_PUBLIC_DOMAIN || "").trim();

    this.miniappUrl =
      (process.env.MINIAPP_URL || "").trim() ||
      (railwayDomain ? `https://${railwayDomain}` : "");

    this.logLevel =
      (process.env.LOG_LEVEL || "INFO").toUpperCase();
  }

  ensureDirs() {
    const fs = awaitImportFs();
    fs.mkdirSync(path.dirname(this.databasePath), { recursive: true });
    fs.mkdirSync(this.tempMediaDir, { recursive: true });
  }

  validateForBot() {
    if (
      !this.telegramBotToken ||
      this.telegramBotToken === "YOUR_TELEGRAM_BOT_TOKEN_HERE"
    ) {
      throw new Error("TELEGRAM_BOT_TOKEN is missing. Set it in your host environment variables.");
    }
  }
}

import fs from "node:fs";

function awaitImportFs() {
  return fs;
}

export function getEffectiveQuality(requested, planKey, provider) {
  const plan = PLANS[planKey] || PLANS.free;
  const maxAllowed = plan.max_quality;

  if (
    provider === "storyboard_demo" &&
    (QUALITY_ORDER[requested] || 1) > QUALITY_ORDER["720p"]
  ) {
    return [
      "720p",
      `${requested.toUpperCase()} is not supported by the free storyboard demo provider. Adjusted to 720p preview.`
    ];
  }

  if (
    (QUALITY_ORDER[requested] || 1) >
    (QUALITY_ORDER[maxAllowed] || 1)
  ) {
    return [
      maxAllowed,
      `Your ${plan.name} plan supports up to ${maxAllowed}. Adjusted from ${requested} to ${maxAllowed}.`
    ];
  }

  return [requested, ""];
}
