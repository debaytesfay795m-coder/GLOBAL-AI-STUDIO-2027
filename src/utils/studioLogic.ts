export type LangCode = "ti" | "en" | "am";
export type VideoFormat = "9:16" | "16:9" | "1:1";
export type VideoQuality = "480p" | "720p" | "1080p" | "4k";
export type PlanKey = "free" | "creator" | "pro";
export type VoiceGender = "female" | "male";

export interface FileClassification {
  stage: 1 | 2 | 3;
  group: string;
  description: string;
}

const FILE_META: Record<string, FileClassification> = {
  ".env.example": { stage: 1, group: "Config & Docs", description: "Safe environment variable template (no real keys)." },
  ".gitignore": { stage: 1, group: "Config & Docs", description: "Keeps secrets, databases, and temp media private." },
  "requirements.txt": { stage: 1, group: "Config & Docs", description: "Python packages needed for the bot." },
  "README.md": { stage: 1, group: "Config & Docs", description: "Beginner-friendly Android setup & scaling guide." },
  "bot.py": { stage: 1, group: "Core Bot", description: "Main entry point wiring commands, buttons, and errors." },
  "app/__init__.py": { stage: 1, group: "Core Bot", description: "Python package marker." },
  "app/config.py": { stage: 1, group: "Core Bot", description: "Settings, plan rules, and honest quality limits." },
  "app/i18n.py": { stage: 1, group: "Core Bot", description: "Tigrinya, English, and Amharic messages." },
  "app/database.py": { stage: 1, group: "Core Bot", description: "Privacy-first SQLite DB for profiles, quotas & history." },
  "app/keyboards.py": { stage: 1, group: "Core Bot", description: "Telegram inline buttons and settings menus." },
  "app/handlers/__init__.py": { stage: 1, group: "Core Bot", description: "Handlers package marker." },
  "app/handlers/core.py": { stage: 1, group: "Core Bot", description: "/start, /help, /settings, /profile, /plans, /feedback." },
  "app/handlers/studio.py": { stage: 2, group: "AI Services", description: "Handlers for all 5 AI creation workflows." },
  "app/services/__init__.py": { stage: 2, group: "AI Services", description: "Services package marker." },
  "app/services/language.py": { stage: 2, group: "AI Services", description: "Offline Ethiopic/Latin auto language detector." },
  "app/services/safety.py": { stage: 2, group: "AI Services", description: "Prompt validation and safety moderation filter." },
  "app/services/script_writer.py": { stage: 2, group: "AI Services", description: "Gemini REST API script writer with error handling." },
  "app/services/voice_service.py": { stage: 2, group: "AI Services", description: "Male/Female edge-tts voices + honest Tigrinya note." },
  "app/services/watermark.py": { stage: 2, group: "AI Services", description: "FFmpeg GLOBAL AI STUDIO watermarker & cropper." },
  "app/services/video_provider.py": { stage: 2, group: "AI Services", description: "Free local storyboard preview + paid provider adapter." },
  "app/services/movie_maker.py": { stage: 2, group: "AI Services", description: "Multi-scene pipeline (script + voice + video)." },
  "app/handlers/history.py": { stage: 3, group: "History, Admin & Deploy", description: "View, re-download, and delete saved creations." },
  "app/handlers/admin.py": { stage: 3, group: "History, Admin & Deploy", description: "Allowlisted /admin, /stats, /report, /ban, /broadcast." },
  "tests/test_core.py": { stage: 3, group: "History, Admin & Deploy", description: "Automated unit tests for core bot logic." },
  "tests/test_miniapp.py": { stage: 3, group: "Telegram Mini App", description: "Unit tests for Telegram WebApp initData HMAC verification." },
  "miniapp_server.py": { stage: 3, group: "Telegram Mini App", description: "aiohttp server running Mini App alongside the bot on Railway $PORT." },
  "miniapp/index.html": { stage: 3, group: "Telegram Mini App", description: "Android-first Telegram Mini App UI with all 6 studio tabs." },
  "miniapp/styles.css": { stage: 3, group: "Telegram Mini App", description: "Mobile-first theme-aware styles matching Telegram WebApp SDK." },
  "miniapp/app.js": { stage: 3, group: "Telegram Mini App", description: "Telegram WebApp SDK client with Tigrinya, English, and Amharic UI." },
  "Procfile": { stage: 3, group: "History, Admin & Deploy", description: "Worker startup command for cloud hosts." },
  "Dockerfile": { stage: 3, group: "History, Admin & Deploy", description: "Container with Python 3.11, FFmpeg, and non-root user." },
  "render.yaml": { stage: 3, group: "History, Admin & Deploy", description: "One-click Render deployment blueprint." },
};

export function classifyBotFile(relPath: string): FileClassification {
  return (
    FILE_META[relPath] ?? {
      stage: 3,
      group: "Additional",
      description: "Project file inside global_ai_studio_bot.",
    }
  );
}

const ETHIOPIC_RE = /[\u1200-\u137F]/g;
const TIGRINYA_MARKERS = [
  "እዩ", "እያ", "እዮም", "እየ", "ኣሎ", "ኣለኹ", "ከመይ", "የቐንየልና", "ብደሓን", "ንኹሉ", "ክት", "እንቋዕ", "ስለምንታይ",
];
const AMHARIC_MARKERS = [
  "ነው", "ናት", "ናቸው", "ነኝ", "እንዴት", "እናመሰግናለን", "እንኳን", "ፈልግ", "ይፈልጋሉ", "ምንድነው", "በጣም", "እባክዎ",
];

export function detectLanguage(text: string, fallback: LangCode = "en"): LangCode {
  const trimmed = (text || "").trim();
  if (!trimmed) return fallback;

  const ethiopicMatches = trimmed.match(ETHIOPIC_RE) ?? [];
  const letters = trimmed.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return fallback;

  if (ethiopicMatches.length / letters.length >= 0.2) {
    const tiScore = TIGRINYA_MARKERS.filter((m) => trimmed.includes(m)).length;
    const amScore = AMHARIC_MARKERS.filter((m) => trimmed.includes(m)).length;
    if (tiScore > amScore) return "ti";
    if (amScore > tiScore) return "am";
    return fallback === "ti" || fallback === "am" ? fallback : "am";
  }
  return "en";
}

const BLOCKED_RULES: Array<[RegExp, string]> = [
  [/\b(csam|child\s+sexual|underage\s+nude)\b/i, "Child safety violation"],
  [/\b(suicide\s+instructions|how\s+to\s+kill\s+myself|self[\s-]harm\s+guide)\b/i, "Self-harm content"],
  [/\b(make\s+a\s+bomb|build\s+explosives|ricin\s+recipe)\b/i, "Dangerous weapons instruction"],
  [/\b(deepfake\s+porn|non[\s-]consensual\s+nude|revenge\s+porn)\b/i, "Non-consensual explicit media"],
  [/\b(steal\s+passwords|phishing\s+page\s+code|malware\s+dropper)\b/i, "Cyber abuse instruction"],
];

export function checkPromptSafety(prompt: string, maxLength = 800): { allowed: boolean; reason: string } {
  const cleaned = (prompt || "").trim();
  if (!cleaned) return { allowed: false, reason: "Prompt cannot be empty." };
  if (cleaned.length > maxLength) {
    return { allowed: false, reason: `Prompt is too long (max ${maxLength} characters).` };
  }
  for (const [pattern, reason] of BLOCKED_RULES) {
    if (pattern.test(cleaned)) {
      return { allowed: false, reason };
    }
  }
  return { allowed: true, reason: "" };
}

const QUALITY_RANK: Record<VideoQuality, number> = {
  "480p": 1,
  "720p": 2,
  "1080p": 3,
  "4k": 4,
};

const PLAN_MAX_QUALITY: Record<PlanKey, VideoQuality> = {
  free: "480p",
  creator: "720p",
  pro: "1080p",
};

export function resolveEffectiveQuality(
  requested: VideoQuality,
  plan: PlanKey,
  provider: "storyboard_demo" | "paid_api"
): { effective: VideoQuality; notice: string } {
  if (provider === "storyboard_demo" && QUALITY_RANK[requested] > QUALITY_RANK["720p"]) {
    return {
      effective: "720p",
      notice: `${requested.toUpperCase()} is not supported by the free storyboard demo provider. Preview adjusted to 720p.`,
    };
  }
  const planCap = PLAN_MAX_QUALITY[plan];
  if (QUALITY_RANK[requested] > QUALITY_RANK[planCap]) {
    return {
      effective: planCap,
      notice: `Your ${plan.charAt(0).toUpperCase() + plan.slice(1)} plan allows up to ${planCap}. Adjusted from ${requested} to ${planCap}.`,
    };
  }
  return { effective: requested, notice: "" };
}

export function getVoiceAvailability(lang: LangCode, gender: VoiceGender): { voiceId: string; disclosure: string } {
  if (lang === "en") {
    return {
      voiceId: gender === "male" ? "en-US-GuyNeural" : "en-US-AriaNeural",
      disclosure: "",
    };
  }
  if (lang === "am") {
    return {
      voiceId: gender === "male" ? "am-ET-AmehaNeural" : "am-ET-MekdesNeural",
      disclosure: "",
    };
  }
  return {
    voiceId: gender === "male" ? "am-ET-AmehaNeural" : "am-ET-MekdesNeural",
    disclosure:
      "Free edge-tts does not yet offer a native Tigrinya neural voice. The prototype uses Amharic Ethiopic narration as a fallback until a paid Tigrinya TTS provider is added.",
  };
}

export interface CostBreakdown {
  users: number;
  videosPerMonth: number;
  hostingUsd: number;
  databaseQueueUsd: number;
  storageUsd: number;
  aiVideoApiUsd: number;
  totalUsd: number;
  tierLabel: string;
}

export function estimateMonthlyCost(totalUsers: number, avgVideosPerUserPerMonth = 4): CostBreakdown {
  const safeUsers = Math.max(10, Math.round(totalUsers));
  const videosPerMonth = safeUsers * Math.max(1, avgVideosPerUserPerMonth);

  // Realistic cost tiers — never pretends 10,000+ users run for free.
  let hostingUsd = 0;
  let databaseQueueUsd = 0;
  let storageUsd = 0;
  let tierLabel = "Prototype (Free Demo Mode)";

  if (safeUsers <= 100) {
    hostingUsd = 0;
    databaseQueueUsd = 0;
    storageUsd = 0;
    tierLabel = "Free Prototype (Demo Previews Only)";
  } else if (safeUsers <= 1000) {
    hostingUsd = 25;
    databaseQueueUsd = 20;
    storageUsd = 10;
    tierLabel = "Small Launch (Worker + Managed DB)";
  } else if (safeUsers <= 5000) {
    hostingUsd = 110;
    databaseQueueUsd = 85;
    storageUsd = 45;
    tierLabel = "Growth Stage (Autoscaling Workers)";
  } else {
    hostingUsd = Math.round(180 + (safeUsers - 5000) * 0.025);
    databaseQueueUsd = Math.round(140 + (safeUsers - 5000) * 0.015);
    storageUsd = Math.round(80 + videosPerMonth * 0.002);
    tierLabel = "Production Scale (10,000+ Users)";
  }

  // Approximate real AI video API cost ($0.10 per short 5s clip at modest resolution when beyond demo)
  const aiVideoApiUsd = safeUsers <= 100 ? 0 : Math.round(videosPerMonth * 0.1);
  const totalUsd = hostingUsd + databaseQueueUsd + storageUsd + aiVideoApiUsd;

  return {
    users: safeUsers,
    videosPerMonth,
    hostingUsd,
    databaseQueueUsd,
    storageUsd,
    aiVideoApiUsd,
    totalUsd,
    tierLabel,
  };
}
