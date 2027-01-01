import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Mic,
  Send,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import type { GeneratedScript, ServiceKey } from "../types";
import { STUDIO_ASSETS, STUDIO_TOOLS } from "../utils/studioAssets";
import {
  checkPromptSafety,
  detectLanguage,
  getVoiceAvailability,
  resolveEffectiveQuality,
  type LangCode,
  type PlanKey,
  type VideoFormat,
  type VideoQuality,
  type VoiceGender,
} from "../utils/studioLogic";

interface SimulatorViewProps {
  initialService?: ServiceKey;
  onServiceChange?: (service: ServiceKey) => void;
}

interface HistoryItem {
  id: number;
  service: string;
  serviceKey: ServiceKey;
  prompt: string;
  format: VideoFormat;
  quality: VideoQuality;
  language: LangCode;
  genre: string;
  thumb: string;
}

interface BackendStatus {
  scriptConfigured: boolean;
  scriptModel: string;
  imageConfigured: boolean;
  imageProvider: string;
  imageModel: string;
  videoConfigured: boolean;
  videoNote: string;
}

const TOOL_ICONS: Record<ServiceKey, typeof FileText> = {
  script_writer: FileText,
  image_gen: ImageIcon,
  text_to_video: Video,
  image_to_video: Layers,
  voice_gen: Mic,
  movie_maker: Film,
};

const LANG_LABELS: Record<LangCode, string> = {
  en: "English",
  ti: "ትግርኛ (Tigrinya)",
  am: "አማርኛ (Amharic)",
};

export function SimulatorView({ initialService = "script_writer", onServiceChange }: SimulatorViewProps) {
  const [lang, setLang] = useState<LangCode>("en");
  const [autoDetect, setAutoDetect] = useState(true);
  const [service, setService] = useState<ServiceKey>(initialService);
  const [format, setFormat] = useState<VideoFormat>("16:9");
  const [quality, setQuality] = useState<VideoQuality>("720p");
  const [voice, setVoice] = useState<VoiceGender>("female");
  const [genre, setGenre] = useState("Cinematic");
  const [plan, setPlan] = useState<PlanKey>("creator");
  const [prompt, setPrompt] = useState("Golden hour aerial view over East African highlands");
  const [sourcePhotoUrl, setSourcePhotoUrl] = useState<string>("");
  const [sourcePhotoName, setSourcePhotoName] = useState<string>("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [usedToday, setUsedToday] = useState(0);
  const [statusNotice, setStatusNotice] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [isRunning, setIsRunning] = useState(false);
  const [scriptResult, setScriptResult] = useState<GeneratedScript | null>(null);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string>("");
  const [generatedImageMeta, setGeneratedImageMeta] = useState<string>("");
  const [copiedScript, setCopiedScript] = useState(false);
  const [apiStatus, setApiStatus] = useState<BackendStatus | null>(null);

  useEffect(() => {
    setService(initialService);
    setErrorMsg("");
    setStatusNotice("");
  }, [initialService]);

  useEffect(() => {
    fetch("/api/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setApiStatus(data);
      })
      .catch(() => {
        // Offline safe
      });
  }, []);

  useEffect(() => {
    return () => {
      if (sourcePhotoUrl) URL.revokeObjectURL(sourcePhotoUrl);
      if (generatedImageUrl) URL.revokeObjectURL(generatedImageUrl);
    };
  }, [sourcePhotoUrl, generatedImageUrl]);

  const activeToolMeta = STUDIO_TOOLS.find((t) => t.key === service) ?? STUDIO_TOOLS[0];
  const dailyLimit = plan === "free" ? 3 : plan === "creator" ? 15 : 40;
  const qualityCheck = resolveEffectiveQuality(quality, plan, "storyboard_demo");
  const voiceInfo = getVoiceAvailability(lang, voice);

  const selectService = (next: ServiceKey) => {
    setService(next);
    setErrorMsg("");
    setStatusNotice("");
    onServiceChange?.(next);
  };

  const handlePhotoSelect = (file: File | null) => {
    setErrorMsg("");
    if (!file) {
      if (sourcePhotoUrl) URL.revokeObjectURL(sourcePhotoUrl);
      setSourcePhotoUrl("");
      setSourcePhotoName("");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrorMsg("Unsupported image format. Choose JPG, PNG, or WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("Photo is larger than 5 MB. Choose a smaller photo.");
      return;
    }
    if (sourcePhotoUrl) URL.revokeObjectURL(sourcePhotoUrl);
    setSourcePhotoUrl(URL.createObjectURL(file));
    setSourcePhotoName(file.name);
  };

  const handleCopyScript = async () => {
    if (!scriptResult) return;
    const text = [
      scriptResult.title,
      scriptResult.hook,
      ...scriptResult.scenes.map(
        (s) => `Scene ${s.number}: ${s.heading}\n${s.narration}\nVisual: ${s.visualPrompt}`
      ),
    ].join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1500);
    } catch {
      setErrorMsg("Clipboard access blocked — select the script text manually to copy.");
    }
  };

  const handleRun = async () => {
    setErrorMsg("");
    setStatusNotice("");

    const safety = checkPromptSafety(prompt, 600);
    if (!safety.allowed) {
      setErrorMsg(`Blocked by safety check: ${safety.reason}`);
      return;
    }

    if (service === "image_to_video" && !sourcePhotoUrl) {
      setErrorMsg("Please select a JPG, PNG, or WebP photo first.");
      return;
    }

    if (usedToday >= dailyLimit) {
      setErrorMsg(
        `Daily allowance reached (${usedToday}/${dailyLimit}). Switch plan or wait until tomorrow UTC.`
      );
      return;
    }

    let activeLang = lang;
    if (autoDetect) {
      activeLang = detectLanguage(prompt, lang);
      if (activeLang !== lang) setLang(activeLang);
    }

    if (service === "script_writer") {
      setIsRunning(true);
      setScriptResult(null);
      try {
        const res = await fetch("/api/script", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, language: activeLang, genre, format }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Could not generate script.");
          return;
        }
        setScriptResult(data.script);
        setUsedToday((u) => u + 1);
        setHistory((prev) => [
          {
            id: (prev[0]?.id ?? 100) + 1,
            service: "AI Script Writer",
            serviceKey: "script_writer",
            prompt,
            format,
            quality: qualityCheck.effective,
            language: activeLang,
            genre,
            thumb: STUDIO_ASSETS.heroBackdrop,
          },
          ...prev,
        ]);
        setStatusNotice(
          `Live script generated with ${data.model || "gemini-helium"} in ${LANG_LABELS[activeLang]}.`
        );
      } catch {
        setErrorMsg("Network error contacting the script server.");
      } finally {
        setIsRunning(false);
      }
      return;
    }

    if (service === "image_gen") {
      setIsRunning(true);
      try {
        const res = await fetch("/api/image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, aspectRatio: format }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          setErrorMsg(errData.error || `Image generation failed (HTTP ${res.status}).`);
          return;
        }
        const blob = await res.blob();
        if (generatedImageUrl) URL.revokeObjectURL(generatedImageUrl);
        const url = URL.createObjectURL(blob);
        setGeneratedImageUrl(url);
        setGeneratedImageMeta(res.headers.get("X-Image-Model") || "Real Image API");
        setScriptResult(null);
        setUsedToday((u) => u + 1);
        setHistory((prev) => [
          {
            id: (prev[0]?.id ?? 100) + 1,
            service: "AI Image Generator",
            serviceKey: "image_gen",
            prompt,
            format,
            quality: "1080p",
            language: activeLang,
            genre,
            thumb: STUDIO_ASSETS.imageStudio,
          },
          ...prev,
        ]);
        setStatusNotice("Real image generated successfully.");
      } catch {
        setErrorMsg("Network error contacting the image generation API.");
      } finally {
        setIsRunning(false);
      }
      return;
    }

    if (service === "text_to_video" || service === "image_to_video" || service === "movie_maker") {
      setIsRunning(true);
      try {
        const res = await fetch("/api/video", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, format }),
        });
        const data = await res.json().catch(() => ({}));
        setErrorMsg(
          data.error ||
            "Real AI video generation requires a paid video API key configured on Railway."
        );
      } catch {
        setErrorMsg("Could not reach backend video status endpoint.");
      } finally {
        setIsRunning(false);
      }
      return;
    }

    setErrorMsg(
      "AI Voice Generator (MP3 via edge-tts) runs on the Python Railway server (global_ai_studio_bot). Deploy your bot and open @GlobalAIStudio2027Bot to synthesize real MP3 speech."
    );
  };

  const handleDelete = (id: number) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    setStatusNotice(`Removed item #${id} from session history.`);
  };

  const ctaLabel =
    service === "script_writer"
      ? "Generate Live Script"
      : service === "image_gen"
        ? "Generate Real Image"
        : service === "text_to_video"
          ? "Run Text-to-Video"
          : service === "image_to_video"
            ? "Run Image-to-Video"
            : service === "voice_gen"
              ? "Voice (Runs on Railway)"
              : "Run Movie Maker";

  const monitorFrameClass =
    format === "9:16"
      ? "aspect-[9/16] h-[360px] sm:h-[430px] w-auto"
      : format === "1:1"
        ? "aspect-square h-[340px] sm:h-[420px] w-auto"
        : "aspect-video w-full";

  const monitorImage =
    service === "image_to_video" && sourcePhotoUrl ? sourcePhotoUrl : activeToolMeta.image;

  return (
    <div className="space-y-6">
      {/* Studio Header & Honest API Status Summary */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Production Suite
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Widescreen studio workspace for live Gemini scripts, real image/video API checks, and
            export layout framing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span
            className={`whitespace-nowrap ${
              apiStatus?.scriptConfigured
                ? "text-blue-600 dark:text-blue-400 font-medium"
                : "text-amber-600 dark:text-amber-400 font-medium"
            }`}
          >
            Script: {apiStatus?.scriptConfigured ? `Ready (${apiStatus.scriptModel})` : "Needs GEMINI_API_KEY"}
          </span>
          <span
            className={`whitespace-nowrap ${
              apiStatus?.imageConfigured
                ? "text-blue-600 dark:text-blue-400 font-medium"
                : "text-amber-600 dark:text-amber-400 font-medium"
            }`}
          >
            Image: {apiStatus?.imageConfigured ? apiStatus.imageProvider : "Needs HF_API_TOKEN / paid Gemini"}
          </span>
          <span className="whitespace-nowrap text-slate-600 dark:text-slate-400">
            Video: Paid API on Railway
          </span>
        </div>
      </div>

      {/* Horizontal Tool Switcher Bar */}
      <div
        role="tablist"
        aria-label="Production studio tools"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-[#1B243B]"
      >
        {STUDIO_TOOLS.map((tool) => {
          const Icon = TOOL_ICONS[tool.key];
          const active = service === tool.key;
          return (
            <button
              key={tool.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectService(tool.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium rounded-t-lg border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? "border-blue-500 text-blue-700 dark:text-white bg-blue-50/70 dark:bg-[#11182B]"
                  : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-[#0D1220]"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? "text-blue-500 dark:text-blue-400" : ""}`} />
              <span>{tool.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Wide 2-Column Landscape Studio Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Dominant Left/Center Stage Monitor + Storyboard Strip */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {/* Master Production Monitor */}
          <div className="bg-white dark:bg-[#0B0F1B] border border-slate-200 dark:border-[#1E2942] rounded-2xl overflow-hidden">
            {/* Monitor Top Bar */}
            <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-[#1B243B] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-slate-900 dark:text-white truncate">
                  {activeToolMeta.title}
                </span>
                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-500 dark:text-slate-400 truncate">
                  {LANG_LABELS[lang]}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                <span>{format}</span>
                <span aria-hidden="true">·</span>
                <span>{qualityCheck.effective.toUpperCase()}</span>
                <span aria-hidden="true">·</span>
                <span>{genre}</span>
              </div>
            </div>

            {/* Active Monitor Viewport */}
            <div className="bg-[#05080F] p-3.5 sm:p-6 sm:min-h-[360px] flex items-center justify-center">
              {scriptResult ? (
                <div className="w-full bg-[#0C1222] border border-[#1E2942] rounded-xl p-5 sm:p-6 space-y-5 text-slate-100 max-h-[540px] overflow-y-auto">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#1B243B]">
                    <div className="space-y-1">
                      <p className="text-xs text-blue-400 font-medium">
                        Live Gemini Script · {scriptResult.durationSeconds}s · {format} · {genre}
                      </p>
                      <h2 className="text-xl font-bold text-white leading-snug">
                        {scriptResult.title}
                      </h2>
                      <p className="text-sm text-slate-300 italic">{scriptResult.hook}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyScript}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161F36] hover:bg-[#1E2B4A] border border-[#263455] text-slate-100 text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {copiedScript ? <Check className="w-3.5 h-3.5 text-blue-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedScript ? "Copied" : "Copy Script"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {scriptResult.scenes.map((scene) => (
                      <div
                        key={scene.number}
                        className="p-4 rounded-xl bg-[#080C17] border border-[#1B243B] space-y-2"
                      >
                        <p className="text-xs font-semibold text-blue-400 font-mono tabular-nums">
                          Scene {String(scene.number).padStart(2, "0")} · {scene.heading}
                        </p>
                        <p className="text-sm text-slate-100 leading-relaxed">{scene.narration}</p>
                        <p className="text-xs text-slate-400 leading-relaxed pt-1 border-t border-[#151D33]">
                          Visual direction: {scene.visualPrompt}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : generatedImageUrl ? (
                <div className="w-full space-y-3">
                  <div className="flex justify-center">
                    <img
                      src={generatedImageUrl}
                      alt={prompt}
                      className="max-h-[460px] w-auto rounded-lg object-contain border border-[#1E2942]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-2 text-xs text-slate-400">
                    <span className="truncate">Generated with {generatedImageMeta}</span>
                    <a
                      href={generatedImageUrl}
                      download="global_ai_studio_image.png"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 text-white font-medium shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download PNG
                    </a>
                  </div>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center gap-4">
                  <div className={`relative rounded-xl overflow-hidden bg-[#0A0F1D] border border-[#1E2942] ${monitorFrameClass}`}>
                    <img
                      src={monitorImage}
                      alt={`${activeToolMeta.title} framing reference`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#05080F]/85 via-transparent to-[#05080F]/35"
                    />
                    <div className="absolute top-3 left-3 text-[11px] font-medium text-slate-100 bg-[#070A12]/75 backdrop-blur-sm px-2.5 py-1 rounded-md border border-white/10">
                      Reference Frame · Not AI Video
                    </div>
                    <div className="absolute bottom-3 right-3 text-[11px] font-mono font-semibold text-white bg-[#070A12]/75 backdrop-blur-sm px-2.5 py-1 rounded-md border border-white/10">
                      GLOBAL AI STUDIO
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Monitor Footer Bar */}
            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-[#1B243B] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {activeToolMeta.subtitle}
              </span>
              <span className="font-mono tabular-nums shrink-0">
                Watermark: On
              </span>
            </div>
          </div>

          {/* Storyboard / Session Filmstrip */}
          <div className="bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Session Production Timeline
              </h2>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {history.length} {history.length === 1 ? "item" : "items"}
              </span>
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                Completed live scripts and generated images appear here during your session. Run AI
                Script Writer on the right to create your first multi-scene breakdown.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="group rounded-lg overflow-hidden border border-slate-200 dark:border-[#1B243B] bg-slate-50 dark:bg-[#080C17] flex flex-col"
                  >
                    <div className="relative aspect-video bg-[#05080F] overflow-hidden">
                      <img
                        src={item.thumb}
                        alt={item.prompt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-80"
                      />
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label={`Delete item ${item.id}`}
                        className="absolute top-2 right-2 p-1.5 rounded-md bg-black/70 text-rose-300 hover:text-white hover:bg-rose-600/90 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="p-3 space-y-0.5">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        #{item.id} · {item.service} · {item.format}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.prompt}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Studio Inspector / Controls Deck */}
        <aside className="xl:col-span-4 space-y-5 bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-[#1B243B]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Inspector Controls
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {usedToday}/{dailyLimit} used
            </span>
          </div>

          {/* Prompt */}
          <div>
            <label
              htmlFor="sim-prompt"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Prompt / Topic
            </label>
            <textarea
              id="sim-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe your scene in English, ትግርኛ, or አማርኛ..."
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-[#080C17] border border-slate-200 dark:border-[#1E2942] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Conditional Image Upload for Image-to-Video */}
          {service === "image_to_video" && (
            <div className="space-y-2">
              <label
                htmlFor="sim-photo"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Source Photo (JPG / PNG / WebP, max 5 MB)
              </label>
              <label
                htmlFor="sim-photo"
                className="flex items-center justify-center gap-2 px-4 py-3 text-xs font-medium rounded-lg border border-dashed border-slate-300 dark:border-[#2C3C63] bg-slate-50 dark:bg-[#080C17] text-slate-700 dark:text-slate-300 hover:border-blue-500 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4 text-blue-500" />
                <span className="truncate">{sourcePhotoName || "Choose reference image"}</span>
              </label>
              <input
                id="sim-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handlePhotoSelect(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
              {sourcePhotoName && (
                <button
                  type="button"
                  onClick={() => handlePhotoSelect(null)}
                  className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  Remove photo
                </button>
              )}
            </div>
          )}

          {/* Aspect Ratio Segmented Buttons */}
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Aspect Ratio
            </p>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-[#080C17] border border-slate-200 dark:border-[#1B243B] rounded-lg">
              {(["16:9", "9:16", "1:1"] as const).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setFormat(ratio)}
                  className={`py-2 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
                    format === ratio
                      ? "bg-white dark:bg-[#19233D] text-blue-700 dark:text-white border border-slate-200 dark:border-blue-500/40"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          {/* Language + Auto-detect */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="sim-lang"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Language
                </label>
                <select
                  id="sim-lang"
                  value={lang}
                  onChange={(e) => setLang(e.target.value as LangCode)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#080C17] border border-slate-200 dark:border-[#1E2942] rounded-lg text-slate-900 dark:text-slate-100"
                >
                  <option value="en">English</option>
                  <option value="ti">ትግርኛ</option>
                  <option value="am">አማርኛ</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="sim-genre"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Genre
                </label>
                <select
                  id="sim-genre"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#080C17] border border-slate-200 dark:border-[#1E2942] rounded-lg text-slate-900 dark:text-slate-100"
                >
                  {["Cinematic", "Documentary", "Education", "Music", "News", "Story", "Business"].map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoDetect}
                onChange={(e) => setAutoDetect(e.target.checked)}
                className="rounded border-slate-300 dark:border-[#2C3C63] accent-blue-600"
              />
              Auto-detect language from prompt
            </label>
          </div>

          {/* Quality, Voice & Plan */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="sim-quality"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Quality
              </label>
              <select
                id="sim-quality"
                value={quality}
                onChange={(e) => setQuality(e.target.value as VideoQuality)}
                className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#080C17] border border-slate-200 dark:border-[#1E2942] rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="480p">480p</option>
                <option value="720p">720p</option>
                <option value="1080p">1080p</option>
                <option value="4k">4K</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sim-voice"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Voice
              </label>
              <select
                id="sim-voice"
                value={voice}
                onChange={(e) => setVoice(e.target.value as VoiceGender)}
                className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#080C17] border border-slate-200 dark:border-[#1E2942] rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sim-plan"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Plan
              </label>
              <select
                id="sim-plan"
                value={plan}
                onChange={(e) => setPlan(e.target.value as PlanKey)}
                className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#080C17] border border-slate-200 dark:border-[#1E2942] rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="free">Free</option>
                <option value="creator">Creator</option>
                <option value="pro">Pro</option>
              </select>
            </div>
          </div>

          {(qualityCheck.notice || voiceInfo.disclosure) && (
            <div className="space-y-1.5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-900 dark:text-amber-200">
              {qualityCheck.notice && <p>{qualityCheck.notice}</p>}
              {voiceInfo.disclosure && <p>{voiceInfo.disclosure}</p>}
            </div>
          )}

          {/* Primary Action Button */}
          <button
            type="button"
            disabled={isRunning}
            onClick={handleRun}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {ctaLabel}
          </button>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-800 dark:text-rose-200 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusNotice && (
            <p className="text-xs text-blue-700 dark:text-blue-400">{statusNotice}</p>
          )}
        </aside>
      </div>
    </div>
  );
}
