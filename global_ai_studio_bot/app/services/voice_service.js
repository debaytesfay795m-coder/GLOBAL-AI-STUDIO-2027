/** AI Voice Generator using free node-edge-tts Neural voices with honest language limits. */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const VOICE_MAP = Object.freeze({
  "en:female": "en-US-AriaNeural",
  "en:male": "en-US-GuyNeural",
  "am:female": "am-ET-MekdesNeural",
  "am:male": "am-ET-AmehaNeural",
  // Honest fallback for Tigrinya: use Amharic Ethiopic voice with a clear disclosure note.
  "ti:female": "am-ET-MekdesNeural",
  "ti:male": "am-ET-AmehaNeural",
});

export function resolveVoice(language, gender) {
  const safeGender = gender === "male" ? "male" : "female";
  const voiceName = VOICE_MAP[`${language}:${safeGender}`] ?? VOICE_MAP[`en:${safeGender}`];
  const disclosure =
    language === "ti"
      ? "Note: Free edge-tts does not currently include a native Tigrinya neural voice. " +
        "Generated using the closest Ethiopic voice (Amharic). Switch to English or connect a " +
        "paid multilingual TTS provider when scaling."
      : "";
  return { voiceName, disclosure };
}

export async function synthesizeVoice({ text, language, gender, outputDir }) {
  fs.mkdirSync(outputDir, { recursive: true });
  const { voiceName, disclosure } = resolveVoice(language, gender);
  const outPath = path.join(outputDir, `voice_${crypto.randomBytes(5).toString("hex")}.mp3`);

  let EdgeTTS;
  try {
    ({ EdgeTTS } = await import("node-edge-tts"));
  } catch {
    throw new Error(
      "Voice package 'node-edge-tts' is not installed. Run `npm install` inside global_ai_studio_bot."
    );
  }

  const tts = new EdgeTTS({
    voice: voiceName,
    lang: language === "en" ? "en-US" : "am-ET",
    outputFormat: "audio-24khz-48kbitrate-mono-mp3",
    timeout: 30_000,
  });
  await tts.ttsPromise(String(text || "").slice(0, 600), outPath);

  return {
    audioPath: outPath,
    voiceName,
    disclosure,
  };
}
