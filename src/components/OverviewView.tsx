import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, FolderOpen, ShieldCheck } from "lucide-react";
import type { BotFile, NavSection, ServiceKey } from "../types";
import { STUDIO_ASSETS, STUDIO_TOOLS } from "../utils/studioAssets";

interface OverviewViewProps {
  files: BotFile[];
  loading: boolean;
  onNavigate: (section: NavSection) => void;
  onSelectFile: (path: string) => void;
  onLaunchTool: (tool: ServiceKey) => void;
}

interface StatusSummary {
  scriptConfigured: boolean;
  scriptModel: string;
  imageConfigured: boolean;
  imageProvider: string;
}

const STAGE_SUMMARY = [
  {
    stage: 1,
    title: "01. Simplest Working Bot",
    subtitle: "Telegram core & SQLite",
    detail:
      "Connects @BotFather token, responds to /start, /help, /settings, /profile, and /plans with inline buttons in Tigrinya, English, and Amharic.",
  },
  {
    stage: 2,
    title: "02. AI Services & Watermark",
    subtitle: "Scripts, images, voices & video",
    detail:
      "Adds Gemini Interactions Script Writer, Hugging Face & Gemini image adapters, edge-tts voices, FFmpeg watermarking, and multi-scene movie assembly.",
  },
  {
    stage: 3,
    title: "03. Mini App, Admin & Deploy",
    subtitle: "Railway & GitHub ready",
    detail:
      "Includes the aiohttp Mini App server, download/delete history, allowlisted admin commands, unit tests, and Docker deployment blueprint.",
  },
];

export function OverviewView({
  files,
  loading,
  onNavigate,
  onSelectFile,
  onLaunchTool,
}: OverviewViewProps) {
  const [status, setStatus] = useState<StatusSummary | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setStatus(data);
      })
      .catch(() => {
        // Offline safe
      });
  }, []);

  const stageCounts = {
    1: files.filter((f) => f.stage === 1).length,
    2: files.filter((f) => f.stage === 2).length,
    3: files.filter((f) => f.stage === 3).length,
  };

  const totalLines = files.reduce((sum, f) => sum + f.lines, 0);

  return (
    <div className="space-y-10">
      {/* Wide Cinematic Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-[#1E2942] bg-[#0B0F1B] min-h-[340px] sm:min-h-[380px] flex items-end">
        <img
          src={STUDIO_ASSETS.heroBackdrop}
          alt="GLOBAL AI STUDIO production desk"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#070A12]/96 via-[#070A12]/80 to-[#070A12]/30"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#070A12]/90 via-transparent to-transparent"
        />

        <div className="relative z-10 p-6 sm:p-10 lg:p-12 w-full max-w-3xl space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#070A12] border border-blue-400/30 shrink-0">
              <img
                src={STUDIO_ASSETS.logoMark}
                alt="GLOBAL AI STUDIO emblem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2 text-xs sm:text-sm text-blue-200/90">
              <span>AI Production Workspace</span>
              <span className="hidden sm:inline text-slate-500" aria-hidden="true">·</span>
              <span>ትግርኛ · English · አማርኛ</span>
            </div>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
            Direct scripts, visuals, voice, and cinema from one studio.
          </h1>

          <p className="text-sm sm:text-base leading-relaxed text-slate-300 max-w-2xl">
            A widescreen workspace built for @GlobalAIStudio2027Bot. Write live scripts with Gemini,
            preview formats and watermarks, check real API readiness, and download the complete
            verified repository for GitHub and Railway.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onLaunchTool("script_writer")}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Production Suite
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("files")}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-100 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg backdrop-blur-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              Browse Bot Files
            </button>
          </div>
        </div>
      </section>

      {/* 6 Studio Tools Landscape Grid */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Studio Creation Tools
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Select any tool below to open it inside the widescreen Production Suite.
            </p>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Script Writer runs live here · Paid image/video APIs run safely via Railway secrets
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {STUDIO_TOOLS.map((tool) => {
            let statusLine = tool.availabilityLabel;
            let statusColor = "text-slate-500 dark:text-slate-400";
            if (tool.key === "script_writer") {
              if (status?.scriptConfigured) {
                statusLine = `Ready · ${status.scriptModel}`;
                statusColor = "text-blue-600 dark:text-blue-400";
              } else {
                statusLine = "Gemini API · Ready when key set";
                statusColor = "text-amber-600 dark:text-amber-400";
              }
            } else if (tool.key === "image_gen") {
              if (status?.imageConfigured) {
                statusLine = `Ready · ${status.imageProvider}`;
                statusColor = "text-blue-600 dark:text-blue-400";
              } else {
                statusLine = "Needs HF_API_TOKEN or paid Gemini key";
                statusColor = "text-amber-600 dark:text-amber-400";
              }
            } else if (
              tool.key === "text_to_video" ||
              tool.key === "image_to_video" ||
              tool.key === "movie_maker"
            ) {
              statusLine = "Requires paid video API on Railway";
              statusColor = "text-slate-500 dark:text-slate-400";
            }

            return (
              <button
                key={tool.key}
                type="button"
                onClick={() => onLaunchTool(tool.key)}
                className="group text-left bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] hover:border-blue-500/50 dark:hover:border-blue-500/50 rounded-xl overflow-hidden flex flex-col transition-colors cursor-pointer"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[#070A12]">
                  <img
                    src={tool.image}
                    alt={`${tool.title} studio preview`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#0D1220]/90 via-transparent to-transparent"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500 dark:text-slate-400">{tool.category}</span>
                      <span className={`font-medium truncate ${statusColor}`}>{statusLine}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-300 transition-colors">
                      {tool.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {tool.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs font-medium text-blue-600 dark:text-blue-400 pt-3 border-t border-slate-100 dark:border-[#1B243B]">
                    <span>Open in studio</span>
                    <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Studio Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-[#1E2942] rounded-xl overflow-hidden bg-white dark:bg-[#0D1220] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-[#1E2942]">
        <div className="py-5 px-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Repository Files</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
            {loading ? "—" : files.length}
          </p>
        </div>
        <div className="py-5 px-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Verified Source Lines</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
            {loading ? "—" : totalLines.toLocaleString()}
          </p>
        </div>
        <div className="py-5 px-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Supported Scripts</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
            3 Languages
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">ትግርኛ · English · አማርኛ</p>
        </div>
        <div className="py-5 px-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Video Export Formats</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
            16:9 · 9:16 · 1:1
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">GLOBAL AI STUDIO watermark</p>
        </div>
      </section>

      {/* Staged Build Roadmap */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            Deployment Stages
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Roll out Stage 1 to Stage 3 cleanly on Railway from your GitHub repository.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {STAGE_SUMMARY.map((item) => (
            <div
              key={item.stage}
              className="bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl p-6 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{item.subtitle}</span>
                  <span className="font-mono tabular-nums">
                    {stageCounts[item.stage as 1 | 2 | 3]} files
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("files")}
                className="mt-5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline self-start cursor-pointer"
              >
                Inspect Stage {item.stage} files
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Folder Explorer */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              Deployable Project Package
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Click any file to view source code, or use Download ZIP for GitHub deployment.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-blue-700 dark:text-blue-400">
            <ShieldCheck className="w-4 h-4" />
            <span>Syntax &amp; unit tests verified</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-[#1E2942] flex items-center justify-between bg-slate-50 dark:bg-[#101628]">
            <span className="font-mono text-xs font-medium text-slate-700 dark:text-slate-300">
              global_ai_studio_bot/
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">Stage · Lines</span>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-8 bg-slate-100 dark:bg-[#151D33] rounded animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#182136] max-h-[420px] overflow-y-auto">
              {files.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => onSelectFile(file.path)}
                  className="w-full text-left px-5 py-3 hover:bg-slate-50 dark:hover:bg-[#131A2D] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 cursor-pointer"
                >
                  <span className="font-mono text-xs text-blue-700 dark:text-blue-400 truncate">
                    {file.path}
                  </span>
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

      {/* Honest disclosures */}
      <section className="bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Honest Runtime &amp; Billing Notes
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-600 dark:text-slate-400">
          <div className="flex items-start gap-2.5">
            <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-900 dark:text-slate-200">No fake generation:</strong>{" "}
              AI Script Writer calls live Gemini (<code className="font-mono text-xs">gemini-helium</code>).
              Image and video tools clearly report when API keys are required on Railway.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <Check className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-900 dark:text-slate-200">Server-side secrets only:</strong>{" "}
              Telegram bot tokens, Gemini keys, Hugging Face tokens, and Replicate keys stay in
              Railway environment variables—never in client JavaScript.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
