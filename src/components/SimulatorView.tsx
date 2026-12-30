import { useState } from "react";
import { Download, Loader2, Send, Trash2, AlertCircle } from "lucide-react";
import type { GeneratedScript } from "../types";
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

const BOT_AVATAR = "/src/assets/images/global_ai_avatar_1798616008887.jpg";
const SCENE_PREVIEW = "/src/assets/images/ethiopia_highlands_scene_1798616008926.jpg";

interface HistoryItem {
  id: number;
  service: string;
  prompt: string;
  format: VideoFormat;
  quality: VideoQuality;
  language: LangCode;
  genre: string;
}

const WELCOME_COPY: Record<LangCode, { title: string; body: string; langLabel: string }> = {
  ti: {
    title: "እንቋዕ ብደሓን መጻእኩም ናብ GLOBAL AI STUDIO",
    body: "ብቐጥታ ኣብ Telegram AI ስክሪፕት፣ ድምጺን ሓጸርቲ ቪድዮታትን (ምስ GLOBAL AI STUDIO ማርክ) ፍጠሩ።",
    langLabel: "ትግርኛ (Tigrinya)",
  },
  en: {
    title: "Welcome to GLOBAL AI STUDIO",
    body: "Create AI scripts, voices, and short watermarked videos right from Telegram. Language is detected automatically or chosen manually.",
    langLabel: "English",
  },
  am: {
    title: "ወደ GLOBAL AI STUDIO እንኳን በደህና መጡ",
    body: "በቀጥታ በTelegram AI ስክሪፕት፣ ድምፅ እና አጭር ቪዲዮዎችን (ከGLOBAL AI STUDIO ምልክት ጋር) ይፍጠሩ።",
    langLabel: "አማርኛ (Amharic)",
  },
};

const INITIAL_HISTORY: HistoryItem[] = [
  {
    id: 102,
    service: "Text-to-Video",
    prompt: "Sunrise over sunlit green highlands at golden hour",
    format: "9:16",
    quality: "480p",
    language: "en",
    genre: "Cinematic",
  },
  {
    id: 101,
    service: "AI Script Writer",
    prompt: "ሰላም ከመይ ኣለኹም፣ ታሪኽ ቡን ኢትዮጵያ",
    format: "16:9",
    quality: "480p",
    language: "ti",
    genre: "Documentary",
  },
];

export function SimulatorView() {
  const [lang, setLang] = useState<LangCode>("en");
  const [autoDetect, setAutoDetect] = useState(true);
  const [service, setService] = useState<"text_to_video" | "script_writer" | "voice_gen" | "image_to_video" | "movie_maker">("text_to_video");
  const [format, setFormat] = useState<VideoFormat>("9:16");
  const [quality, setQuality] = useState<VideoQuality>("480p");
  const [voice, setVoice] = useState<VoiceGender>("female");
  const [genre, setGenre] = useState("Cinematic");
  const [plan, setPlan] = useState<PlanKey>("free");
  const [prompt, setPrompt] = useState("Golden hour aerial shot over East African highlands");
  const [history, setHistory] = useState<HistoryItem[]>(INITIAL_HISTORY);
  const [usedToday, setUsedToday] = useState(1);
  const [statusNotice, setStatusNotice] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [isRunning, setIsRunning] = useState(false);
  const [scriptResult, setScriptResult] = useState<GeneratedScript | null>(null);
  const [previewPrompt, setPreviewPrompt] = useState("Golden hour aerial shot over East African highlands");

  const dailyLimit = plan === "free" ? 3 : plan === "creator" ? 15 : 40;
  const qualityCheck = resolveEffectiveQuality(quality, plan, "storyboard_demo");
  const voiceInfo = getVoiceAvailability(lang, voice);

  const aspectClass =
    format === "9:16"
      ? "aspect-[9/16] max-w-[200px]"
      : format === "1:1"
        ? "aspect-square max-w-[240px]"
        : "aspect-video w-full";

  const handleRun = async () => {
    setErrorMsg("");
    setStatusNotice("");

    const safety = checkPromptSafety(prompt, 600);
    if (!safety.allowed) {
      setErrorMsg(`Blocked by safety check: ${safety.reason}`);
      return;
    }

    if (usedToday >= dailyLimit) {
      setErrorMsg(`Daily allowance reached (${usedToday}/${dailyLimit}). Switch plan or wait until tomorrow UTC.`);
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
            prompt,
            format,
            quality: qualityCheck.effective,
            language: activeLang,
            genre,
          },
          ...prev,
        ]);
        setStatusNotice(`Live script generated in ${WELCOME_COPY[activeLang].langLabel}.`);
      } catch {
        setErrorMsg("Network error contacting the script server.");
      } finally {
        setIsRunning(false);
      }
      return;
    }

    // Local prototype preview simulation for media services (clearly labeled as preview)
    setPreviewPrompt(prompt);
    setUsedToday((u) => u + 1);
    const labelMap: Record<string, string> = {
      text_to_video: "Text-to-Video",
      image_to_video: "Image-to-Video",
      voice_gen: "AI Voice Generator",
      movie_maker: "AI Movie Maker",
      script_writer: "AI Script Writer",
    };
    setHistory((prev) => [
      {
        id: (prev[0]?.id ?? 100) + 1,
        service: labelMap[service],
        prompt,
        format,
        quality: qualityCheck.effective,
        language: activeLang,
        genre,
      },
      ...prev,
    ]);
    setStatusNotice(
      `Preview added (${labelMap[service]} · ${format} · ${qualityCheck.effective}). ` +
        (qualityCheck.notice || "Watermark enabled for GLOBAL AI STUDIO.")
    );
  };

  const handleDelete = (id: number) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    setStatusNotice(`Deleted creation #${id} from history.`);
  };

  const handleDownloadPreview = (item: HistoryItem) => {
    const summary = [
      `GLOBAL AI STUDIO — Export Summary`,
      `ID: #${item.id}`,
      `Service: ${item.service}`,
      `Language: ${item.language}`,
      `Format: ${item.format}`,
      `Quality: ${item.quality}`,
      `Genre: ${item.genre}`,
      `Prompt: ${item.prompt}`,
      `Note: In Telegram, the bot resends your stored telegram_file_id MP4/MP3 directly.`,
    ].join("\n");
    const blob = new Blob([summary], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `global_ai_studio_${item.id}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Interactive Bot Simulator
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Test the Tigrinya, English, and Amharic bot menus, honest quality limits, watermarked format preview, and live Gemini Script Writer.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Controls panel */}
        <div className="xl:col-span-6 space-y-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sim-lang" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Language
              </label>
              <select
                id="sim-lang"
                value={lang}
                onChange={(e) => setLang(e.target.value as LangCode)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="ti">ትግርኛ (Tigrinya)</option>
                <option value="en">English</option>
                <option value="am">አማርኛ (Amharic)</option>
              </select>
            </div>

            <div>
              <label htmlFor="sim-service" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Bot Service
              </label>
              <select
                id="sim-service"
                value={service}
                onChange={(e) => setService(e.target.value as typeof service)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="text_to_video">Text-to-Video</option>
                <option value="image_to_video">Image-to-Video</option>
                <option value="script_writer">AI Script Writer (Live Gemini)</option>
                <option value="voice_gen">AI Voice Generator</option>
                <option value="movie_maker">AI Movie Maker</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sim-format" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Format
              </label>
              <select
                id="sim-format"
                value={format}
                onChange={(e) => setFormat(e.target.value as VideoFormat)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="9:16">9:16 Vertical</option>
                <option value="16:9">16:9 Landscape</option>
                <option value="1:1">1:1 Square</option>
              </select>
            </div>

            <div>
              <label htmlFor="sim-quality" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Quality
              </label>
              <select
                id="sim-quality"
                value={quality}
                onChange={(e) => setQuality(e.target.value as VideoQuality)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="480p">480p (Fast)</option>
                <option value="720p">720p (HD)</option>
                <option value="1080p">1080p (Full HD)</option>
                <option value="4k">4K (Ultra HD)</option>
              </select>
            </div>

            <div>
              <label htmlFor="sim-voice" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Voice
              </label>
              <select
                id="sim-voice"
                value={voice}
                onChange={(e) => setVoice(e.target.value as VoiceGender)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>

            <div>
              <label htmlFor="sim-plan" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Plan
              </label>
              <select
                id="sim-plan"
                value={plan}
                onChange={(e) => setPlan(e.target.value as PlanKey)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="free">Free (3/day)</option>
                <option value="creator">Creator (15/day)</option>
                <option value="pro">Pro (40/day)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="sim-genre" className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Genre
              </label>
              <select
                id="sim-genre"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {["Cinematic", "Documentary", "Education", "Music", "News", "Story", "Business"].map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoDetect}
                onChange={(e) => setAutoDetect(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              Auto-detect language
            </label>
          </div>

          {(qualityCheck.notice || voiceInfo.disclosure) && (
            <div className="space-y-2 p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200">
              {qualityCheck.notice && <p>{qualityCheck.notice}</p>}
              {voiceInfo.disclosure && <p>{voiceInfo.disclosure}</p>}
            </div>
          )}

          <div>
            <label htmlFor="sim-prompt" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Message / Prompt
            </label>
            <textarea
              id="sim-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Try typing in ትግርኛ, አማርኛ, or English..."
              className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Daily allowance used: {usedToday}/{dailyLimit}
            </span>
            <button
              type="button"
              disabled={isRunning}
              onClick={handleRun}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {service === "script_writer" ? "Generate Script" : "Send to Bot Preview"}
            </button>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusNotice && (
            <p className="text-xs text-emerald-700 dark:text-emerald-400">{statusNotice}</p>
          )}

          {/* History list */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                User History ({history.length})
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Download or delete items
              </span>
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                History is empty. Send a prompt above to create an item.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        #{item.id} · {item.service} · {item.format} · {item.quality}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.prompt}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDownloadPreview(item)}
                        aria-label={`Download creation ${item.id}`}
                        className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label={`Delete creation ${item.id}`}
                        className="p-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Telegram Phone Frame Preview */}
        <div className="xl:col-span-6 flex justify-center">
          <div className="w-full max-w-[420px] bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-2xl overflow-hidden">
            {/* Telegram Header */}
            <div className="bg-sky-700 dark:bg-slate-900 px-4 py-3 flex items-center gap-3 text-white border-b border-sky-800/40 dark:border-slate-800">
              <img
                src={BOT_AVATAR}
                alt="GLOBAL AI STUDIO bot avatar"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover shrink-0 bg-sky-900"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">GLOBAL AI STUDIO</p>
                <p className="text-xs text-sky-100 dark:text-slate-400 truncate">
                  bot · {WELCOME_COPY[lang].langLabel}
                </p>
              </div>
            </div>

            {/* Chat canvas */}
            <div className="p-4 space-y-4">
              {/* Welcome bubble */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2 text-sm">
                <p className="font-semibold text-slate-900 dark:text-white leading-snug">
                  {WELCOME_COPY[lang].title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {WELCOME_COPY[lang].body}
                </p>
                <div className="pt-2 grid grid-cols-2 gap-1.5 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setService("text_to_video")}
                    className="py-1.5 px-2 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-sky-100 dark:hover:bg-sky-950/60 cursor-pointer truncate"
                  >
                    Text-to-Video
                  </button>
                  <button
                    type="button"
                    onClick={() => setService("image_to_video")}
                    className="py-1.5 px-2 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-sky-100 dark:hover:bg-sky-950/60 cursor-pointer truncate"
                  >
                    Image-to-Video
                  </button>
                  <button
                    type="button"
                    onClick={() => setService("script_writer")}
                    className="py-1.5 px-2 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-sky-100 dark:hover:bg-sky-950/60 cursor-pointer truncate"
                  >
                    AI Script Writer
                  </button>
                  <button
                    type="button"
                    onClick={() => setService("voice_gen")}
                    className="py-1.5 px-2 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-sky-100 dark:hover:bg-sky-950/60 cursor-pointer truncate"
                  >
                    AI Voice ({voice})
                  </button>
                </div>
              </div>

              {/* Live Script Result or Watermarked Video Preview */}
              {scriptResult ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white text-sm">
                      {scriptResult.title}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {scriptResult.durationSeconds}s · {format} · {genre}
                    </p>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 italic">{scriptResult.hook}</p>
                  <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {scriptResult.scenes.map((scene) => (
                      <div key={scene.number} className="space-y-0.5">
                        <p className="font-semibold text-sky-700 dark:text-sky-400">
                          Scene {scene.number}: {scene.heading}
                        </p>
                        <p className="text-slate-800 dark:text-slate-200">{scene.narration}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Visual: {scene.visualPrompt}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5">
                  <div className="flex justify-center">
                    <div className={`relative w-full ${aspectClass} rounded-lg overflow-hidden bg-slate-900`}>
                      <img
                        src={SCENE_PREVIEW}
                        alt="Sample watermarked video preview frame"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />
                      <span className="absolute top-2 left-2 text-[10px] font-medium text-white bg-black/45 px-1.5 py-0.5 rounded">
                        {genre} · {format}
                      </span>
                      <span className="absolute bottom-2 right-2 text-[10px] font-mono font-semibold text-white bg-black/60 px-1.5 py-0.5 rounded">
                        GLOBAL AI STUDIO
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {previewPrompt}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    Quality: {qualityCheck.effective} · Voice: {voiceInfo.voiceId} · Watermark: On
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
