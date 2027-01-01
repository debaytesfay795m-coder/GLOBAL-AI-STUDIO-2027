/** AI Movie Maker & Film Project Exporter combining Script Writer, Voice, Subtitles, and FFmpeg assembly. */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { buildSrtSubtitles } from "./film_prompts.js";
import { ScriptServiceError, generateScript } from "./script_writer.js";
import { generateVideo } from "./video_provider.js";
import { synthesizeVoice } from "./voice_service.js";
import { assembleFilmProject } from "./watermark.js";

export async function createMiniMovie({
  idea,
  language,
  genre,
  videoFormat,
  quality,
  voiceGender,
  planKey,
  settings,
  includeWatermark = true,
}) {
  let scriptIsFallback = false;
  let scriptNotice = "";
  let script = "";
  let narrationText = "";

  try {
    script = await generateScript({
      topic: idea,
      language,
      genre,
      videoFormat,
      apiKey: settings.geminiApiKey,
      model: settings.geminiModel,
    });
    narrationText = script.slice(0, 280);
  } catch (err) {
    if (!(err instanceof ScriptServiceError)) throw err;
    scriptIsFallback = true;
    scriptNotice = `Script fallback outline used (Gemini unavailable: ${err.message})`;
    script =
      `[OUTLINE FALLBACK — NOT AI-GENERATED]\n` +
      `Scene 1 — Opening (${genre})\n` +
      `Visual: Wide establishing shot inspired by '${String(idea).slice(0, 90)}'.\n` +
      `Narration: ${String(idea).slice(0, 120)}\n\n` +
      `Scene 2 — Turning Point\n` +
      `Visual: Closer angle showing action and atmosphere.\n\n` +
      `Scene 3 — Closing Frame\n` +
      `Visual: Fade to ${settings.brandWatermark} end card.`;
    narrationText = String(idea).slice(0, 240);
  }

  const voiceRes = await synthesizeVoice({
    text: narrationText,
    language,
    gender: voiceGender,
    outputDir: settings.tempMediaDir,
  });

  const videoRes = await generateVideo({
    prompt: idea,
    videoFormat,
    requestedQuality: quality,
    genre,
    planKey,
    settings,
    audioPath: voiceRes.audioPath,
    includeWatermark,
  });

  return {
    script,
    scriptIsFallback,
    scriptNotice,
    video: videoRes,
    voiceDisclosure: voiceRes.disclosure,
    audioPath: voiceRes.audioPath,
  };
}

/**
 * Assemble a saved multi-scene Film Project into a real downloadable MP4 with
 * optional voice narration (where reachable), SRT subtitles, background audio,
 * and GLOBAL AI STUDIO 2027 watermark.
 */
export async function exportFilmProject({
  project,
  settings,
  includeWatermark = true,
  includeVoice = true,
}) {
  settings.ensureDirs();
  const rawScenes = Array.isArray(project?.scenes) && project.scenes.length > 0
    ? project.scenes
    : [
        {
          number: 1,
          heading: project?.title || "Opening Scene",
          durationSec: 5,
          narration: project?.story_idea || "Untitled film project",
          visualPrompt: project?.story_idea || "Cinematic establishing shot",
        },
      ];

  const runId = crypto.randomBytes(5).toString("hex");
  const workDir = path.join(settings.tempMediaDir, `film_${runId}`);
  fs.mkdirSync(workDir, { recursive: true });

  const preparedScenes = [];
  const voiceDisclosures = [];
  let voiceGeneratedCount = 0;

  try {
    for (let i = 0; i < rawScenes.length; i += 1) {
      const s = rawScenes[i] || {};
      let audioPath = null;
      const narration = String(s.narration || "").trim();

      if (includeVoice && narration) {
        try {
          const voiceRes = await synthesizeVoice({
            text: narration.slice(0, 320),
            language: project.language || "en",
            gender: project.voice_gender || "female",
            outputDir: workDir,
          });
          audioPath = voiceRes.audioPath;
          voiceGeneratedCount += 1;
          if (voiceRes.disclosure && !voiceDisclosures.includes(voiceRes.disclosure)) {
            voiceDisclosures.push(voiceRes.disclosure);
          }
        } catch {
          // Graceful fallback: proceed without narration if TTS service is unreachable
        }
      }

      preparedScenes.push({
        heading: String(s.heading || `Scene ${i + 1}`),
        narration,
        visualPrompt: String(s.visualPrompt || s.visual_prompt || ""),
        durationSec: Math.max(3, Math.min(15, Number(s.durationSec ?? s.duration_sec) || 5)),
        genre: project.genre || "drama",
        audioPath,
        imagePath: null,
      });
    }

    let subtitlesPath = null;
    if (project.subtitles_enabled !== false) {
      const srtText = buildSrtSubtitles(preparedScenes);
      if (srtText) {
        subtitlesPath = path.join(workDir, "subtitles.srt");
        fs.writeFileSync(subtitlesPath, srtText, "utf8");
      }
    }

    const outputPath = path.join(settings.tempMediaDir, `export_${runId}.mp4`);
    const assembled = await assembleFilmProject({
      scenes: preparedScenes,
      outputPath,
      workDir,
      videoFormat: project.video_format || "16:9",
      watermarkText: settings.brandWatermark,
      includeWatermark,
      subtitlesPath,
      bgAudioEnabled: Boolean(project.bg_audio_enabled),
    });

    const noticeParts = [
      `Assembled ${assembled.sceneCount} scene(s) (${assembled.durationSec}s) via FFmpeg storyboard renderer.`,
      voiceGeneratedCount > 0 ? `Narration added to ${voiceGeneratedCount} scene(s).` : "No voice narration attached.",
      project.subtitles_enabled !== false
        ? assembled.subtitlesBurned
          ? "Subtitles burned into video."
          : "Download separate .SRT file for subtitles."
        : "Subtitles disabled.",
      assembled.bgAudioMixed ? "Subtle ambient background audio mixed." : "",
      voiceDisclosures.join(" "),
    ].filter(Boolean);

    return {
      videoPath: outputPath,
      sceneCount: assembled.sceneCount,
      durationSec: assembled.durationSec,
      subtitlesBurned: assembled.subtitlesBurned,
      bgAudioMixed: assembled.bgAudioMixed,
      voiceGeneratedCount,
      isDemo: true,
      notice: noticeParts.join(" "),
    };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
