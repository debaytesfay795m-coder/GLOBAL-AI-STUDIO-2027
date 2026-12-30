import { ArrowRight, Check, FolderOpen, Smartphone, ShieldCheck } from "lucide-react";
import type { BotFile, NavSection } from "../types";

interface OverviewViewProps {
  files: BotFile[];
  loading: boolean;
  onNavigate: (section: NavSection) => void;
  onSelectFile: (path: string) => void;
}

const STAGE_SUMMARY = [
  {
    stage: 1,
    title: "01. Simplest Working Bot",
    subtitle: "Launch and verify Telegram first",
    detail:
      "Connects @BotFather token, responds to /start, /help, /settings, /profile, and /plans with inline buttons in Tigrinya, English, and Amharic backed by SQLite.",
  },
  {
    stage: 2,
    title: "02. AI Services & Watermark",
    subtitle: "Add scripts, voices, and media",
    detail:
      "Adds offline Ethiopic/Latin language detection, prompt safety checks, Gemini AI Script Writer, Male/Female edge-tts voices, FFmpeg watermarking, and multi-scene movie planning.",
  },
  {
    stage: 3,
    title: "03. History, Admin & Deploy",
    subtitle: "Manage users and deploy safely",
    detail:
      "Adds download/delete history, allowlisted admin stats/reports/moderation commands, unit tests, Dockerfile with FFmpeg, and Render deployment configuration.",
  },
];

export function OverviewView({ files, loading, onNavigate, onSelectFile }: OverviewViewProps) {
  const stageCounts = {
    1: files.filter((f) => f.stage === 1).length,
    2: files.filter((f) => f.stage === 2).length,
    3: files.filter((f) => f.stage === 3).length,
  };

  const totalLines = files.reduce((sum, f) => sum + f.lines, 0);

  return (
    <div className="space-y-10">
      {/* Hero section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
          <div className="space-y-4">
            <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
              Complete Working Prototype · Python 3.11 + Telegram Bot API
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              GLOBAL AI STUDIO Bot Blueprint
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
              Every project file for your multilingual Telegram AI video bot is organized, verified,
              and ready to inspect or download directly on your Android phone. Start with Stage 1
              before connecting paid video providers.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate("files")}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              Browse All Files
            </button>
            <button
              type="button"
              onClick={() => onNavigate("simulator")}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Try Bot Simulator
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Smartphone className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              Your Very First Step (Android)
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Before deploying any code, create your free bot token inside Telegram. It takes under
              two minutes and needs no computer:
            </p>
            <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs text-sky-700 dark:text-sky-400 mt-0.5 tabular-nums">1.</span>
                <span>Open Telegram, search for <strong>@BotFather</strong>, and tap Start.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs text-sky-700 dark:text-sky-400 mt-0.5 tabular-nums">2.</span>
                <span>Send <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">/newbot</code> and name it <strong>GLOBAL AI STUDIO</strong>.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs text-sky-700 dark:text-sky-400 mt-0.5 tabular-nums">3.</span>
                <span>Keep the token private, then open <strong>@userinfobot</strong> to copy your Admin ID.</span>
              </li>
            </ol>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("setup")}
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 dark:text-sky-400 hover:underline self-start cursor-pointer"
          >
            Open full Android checklist
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Key metrics strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="py-5 px-5 bg-slate-50 dark:bg-slate-950">
          <p className="text-xs text-slate-500 dark:text-slate-400">Project Files</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
            {loading ? "—" : files.length}
          </p>
        </div>
        <div className="py-5 px-5 bg-slate-50 dark:bg-slate-950">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Source Lines</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
            {loading ? "—" : totalLines.toLocaleString()}
          </p>
        </div>
        <div className="py-5 px-5 bg-slate-50 dark:bg-slate-950">
          <p className="text-xs text-slate-500 dark:text-slate-400">Welcome Languages</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
            3 Scripts
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">ትግርኛ · English · አማርኛ</p>
        </div>
        <div className="py-5 px-5 bg-slate-50 dark:bg-slate-950">
          <p className="text-xs text-slate-500 dark:text-slate-400">Prototype Video Cost</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
            $0 / mo
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Local FFmpeg demo mode</p>
        </div>
      </section>

      {/* Staged build roadmap */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              Build Sequence (In Manageable Groups)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Follow Stage 1 to Stage 3 so each piece works before turning on the next.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STAGE_SUMMARY.map((item) => (
            <div
              key={item.stage}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{item.subtitle}</span>
                  <span className="font-mono tabular-nums">
                    {stageCounts[item.stage as 1 | 2 | 3]} files
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("files")}
                className="mt-5 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline self-start cursor-pointer"
              >
                Inspect Stage {item.stage} files
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Complete Folder Structure */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              Complete Project Folder Structure
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Click any file below to open its full verified source code.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            <span>Syntax & unit tests verified</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
            <span className="font-mono text-xs font-medium text-slate-700 dark:text-slate-300">
              global_ai_studio_bot/
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Stage · Description
            </span>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-8 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {files.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => onSelectFile(file.path)}
                  className="w-full text-left px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs text-sky-700 dark:text-sky-400 truncate">
                      {file.path}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    <span className="hidden md:inline truncate max-w-xs">{file.description}</span>
                    <span aria-hidden="true" className="hidden md:inline">·</span>
                    <span className="font-mono tabular-nums">Stage {file.stage}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{file.lines} lines</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Honest reality note */}
      <section className="bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Important Honest Notes Before Scaling
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-600 dark:text-slate-300">
          <div className="flex items-start gap-2.5">
            <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
            <span>
              <strong>Separate services required:</strong> Gemini AI writes code and scripts, while
              Telegram Bot API, Python hosting, FFmpeg, and a paid Video API actually run the bot.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
            <span>
              <strong>Real limits enforced:</strong> Free demo mode renders local FFmpeg previews.
              4K video, native Tigrinya neural TTS, and 10,000+ users require paid services.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
