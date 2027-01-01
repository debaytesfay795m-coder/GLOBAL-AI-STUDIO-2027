import { useEffect, useState } from "react";
import { CheckCircle2, Circle, RotateCcw } from "lucide-react";

interface SetupStep {
  id: string;
  title: string;
  stage: string;
  summary: string;
  actions: string[];
  command?: string;
}

const STORAGE_KEY = "global_ai_studio_setup_done_v1";

const SETUP_STEPS: SetupStep[] = [
  {
    id: "botfather",
    title: "1. Create your bot token with @BotFather",
    stage: "Stage 1 · Free · 2 min",
    summary: "Telegram's official BotFather gives you the secret key that connects your code to your bot.",
    actions: [
      "Open Telegram on your Android phone and search for @BotFather (verified blue check).",
      "Tap Start and send /newbot.",
      "Enter the display name: GLOBAL AI STUDIO.",
      "Choose a unique username ending in bot (example: GlobalAIStudioDemoBot).",
      "Copy the HTTP API token into a private note. Never share it publicly.",
    ],
  },
  {
    id: "admin-id",
    title: "2. Copy your numeric Admin ID",
    stage: "Stage 1 · Free · 1 min",
    summary: "Only Telegram user IDs listed in ADMIN_USER_IDS can run /admin, /stats, /ban, and /broadcast.",
    actions: [
      "Search for @userinfobot inside Telegram and tap Start.",
      "Copy your numeric Id (for example: 123456789).",
      "Save it for the ADMIN_USER_IDS secret when deploying.",
    ],
  },
  {
    id: "gemini-key",
    title: "3. Get a free Gemini API key (Optional for Script Writer)",
    stage: "Stage 2 · Free tier · 2 min",
    summary: "Powers the AI Script Writer inside your Telegram bot. Stage 1 works even before you add this.",
    actions: [
      "Open Chrome on Android and visit aistudio.google.com.",
      "Sign in with Google, tap Get API key, and copy it privately.",
      "Paste it into the GEMINI_API_KEY secret in your host dashboard.",
    ],
  },
  {
    id: "deploy",
    title: "4. Upload and deploy from your Android phone",
    stage: "Stage 1–3 · No computer needed",
    summary: "Download the ZIP from this studio and run it using either a free cloud host or Termux on Android.",
    actions: [
      "Option A (Recommended): Tap Download ZIP in the top bar, unzip on Android, upload to a private GitHub repository, and deploy via Render (uses the included Dockerfile with FFmpeg).",
      "Add TELEGRAM_BOT_TOKEN, ADMIN_USER_IDS, and GEMINI_API_KEY in Render's Environment tab.",
      "Option B (Direct phone test): Install Termux from F-Droid and run the commands below.",
    ],
    command: `pkg update && pkg install python ffmpeg git\npip install -r requirements.txt\ncp .env.example .env\nnano .env\npython bot.py`,
  },
  {
    id: "verify",
    title: "5. Verify Stage 1 before enabling paid APIs",
    stage: "Testing · 3 min",
    summary: "Confirm the simplest working Telegram bot responds cleanly before upgrading video providers.",
    actions: [
      "Open your bot in Telegram and tap /start.",
      "Switch language between ትግርኛ, English, and አማርኛ inside Settings.",
      "Send a test prompt under Text-to-Video (defaults to free local FFmpeg preview).",
      "Run /history and verify both Download and Delete buttons work.",
      "Run /admin and /stats to verify only your ID has admin access.",
    ],
    command: "python3 -m unittest discover -s tests -v",
  },
];

export function SetupGuideView() {
  const [doneIds, setDoneIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(doneIds));
    } catch {
      // Ignore storage errors in restricted iframes
    }
  }, [doneIds]);

  const toggle = (id: string) => {
    setDoneIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const progress = Math.round((doneIds.length / SETUP_STEPS.length) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Android Setup Guide
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Zero-coding step-by-step instructions designed for an Android phone. Your progress saves locally.
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200 font-mono tabular-nums">
            {doneIds.length}/{SETUP_STEPS.length} complete ({progress}%)
          </span>
          {doneIds.length > 0 && (
            <button
              type="button"
              onClick={() => setDoneIds([])}
              className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-blue-600 to-violet-600 transition-transform duration-300 origin-left"
          style={{ transform: `scaleX(${progress / 100})` }}
        />
      </div>

      <div className="space-y-4">
        {SETUP_STEPS.map((step) => {
          const isDone = doneIds.includes(step.id);
          return (
            <article
              key={step.id}
              className="bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <button
                  type="button"
                  onClick={() => toggle(step.id)}
                  className="flex items-start gap-3 text-left cursor-pointer group"
                >
                  {isDone ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <h2
                      className={`text-base font-semibold ${
                        isDone
                          ? "line-through text-slate-500 dark:text-slate-400"
                          : "text-slate-900 dark:text-white"
                      }`}
                    >
                      {step.title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{step.stage}</p>
                  </div>
                </button>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 sm:pl-8">{step.summary}</p>

              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200 sm:pl-8">
                {step.actions.map((action, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-slate-400 mt-0.5 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span>{action}</span>
                  </li>
                ))}
              </ul>

              {step.command && (
                <div className="sm:pl-8">
                  <pre className="bg-[#060910] border border-[#1B243B] text-slate-100 rounded-lg p-4 text-xs font-mono overflow-x-auto leading-6">
                    <code>{step.command}</code>
                  </pre>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
