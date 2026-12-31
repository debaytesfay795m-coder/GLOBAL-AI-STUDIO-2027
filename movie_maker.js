/** AI Movie Maker pipeline combining Script Writer + Voice Generator + Video Provider. */
import { ScriptServiceError, generateScript } from "./script_writer.js";
import { generateVideo } from "./video_provider.js";
import { synthesizeVoice } from "./voice_service.js";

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
