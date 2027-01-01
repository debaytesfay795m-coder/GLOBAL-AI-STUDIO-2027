/** Safe FFmpeg wrapper for aspect-ratio formatting, title cards, and GLOBAL AI STUDIO watermarking. */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import { SUPPORTED_FORMATS } from "../config.js";

export class MediaError extends Error {
  constructor(message) {
    super(message);
    this.name = "MediaError";
  }
}

export function ffmpegAvailable() {
  const res = spawnSync("ffmpeg", ["-version"], {
    stdio: "ignore",
    shell: false,
    timeout: 5_000,
  });
  return res.status === 0;
}

export function escapeDrawtext(text) {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'")
    .replace(/%/g, "\\%")
    .replace(/\r?\n/g, " ");
}

function runFfmpeg(args, timeoutMs = 90_000) {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", args, {
      stdio: ["ignore", "ignore", "pipe"],
      shell: false,
    });
    let stderr = "";
    const timer = setTimeout(() => {
      proc.kill("SIGKILL");
      reject(new MediaError("FFmpeg operation timed out."));
    }, timeoutMs);

    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
      if (stderr.length > 4000) stderr = stderr.slice(-4000);
    });
    proc.on("error", (err) => {
      clearTimeout(timer);
      reject(new MediaError(`Failed to run FFmpeg: ${err.message}`));
    });
    proc.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new MediaError(`FFmpeg failed (exit ${code}): ${stderr.slice(-300)}`));
      } else {
        resolve();
      }
    });
  });
}

function wrapLines(text, maxChars = 42, maxLines = 5) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length > maxChars) {
      if (current) lines.push(current);
      current = w.slice(0, maxChars);
    } else {
      current = candidate;
    }
    if (lines.length >= maxLines) break;
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

export async function renderTitleCardImage({
  prompt,
  genre = "cinematic",
  videoFormat = "9:16",
  outputPath,
  baseImage = null,
}) {
  if (!ffmpegAvailable()) {
    throw new MediaError("FFmpeg is not installed on this server.");
  }

  const [width, height] = SUPPORTED_FORMATS[videoFormat] ?? SUPPORTED_FORMATS["9:16"];
  const overlayH = Math.max(160, Math.floor(height / 3));
  const safeHeader = escapeDrawtext(
    `DEMO STORYBOARD  |  ${String(genre).toUpperCase()}  |  ${videoFormat}`
  );
  const lines = wrapLines(prompt, 36, 4);

  const filters = [];
  if (baseImage && fs.existsSync(baseImage)) {
    filters.push(`scale=${width}:${height}:force_original_aspect_ratio=increase`);
    filters.push(`crop=${width}:${height}`);
  }
  filters.push(
    `drawbox=x=0:y=${height - overlayH}:w=${width}:h=${overlayH}:color=0x0b1120@0.78:t=fill`
  );
  filters.push(
    `drawtext=text='${safeHeader}':fontcolor=0x7dd3fc:fontsize=16:x=24:y=${height - overlayH + 22}`
  );
  lines.forEach((line, idx) => {
    filters.push(
      `drawtext=text='${escapeDrawtext(line)}':fontcolor=0xf1f5f9:fontsize=18:x=24:y=${
        height - overlayH + 56 + idx * 24
      }`
    );
  });

  const args = ["-y"];
  if (baseImage && fs.existsSync(baseImage)) {
    args.push("-i", String(baseImage));
  } else {
    args.push("-f", "lavfi", "-i", `color=c=0x0f172a:s=${width}x${height}:d=1`);
  }
  args.push("-frames:v", "1", "-vf", filters.join(","), "-q:v", "2", String(outputPath));

  await runFfmpeg(args, 30_000);
  return outputPath;
}

export async function applyWatermarkAndFormat({
  inputPath,
  outputPath,
  videoFormat = "9:16",
  watermarkText = "GLOBAL AI STUDIO",
  includeWatermark = true,
}) {
  if (!ffmpegAvailable()) {
    throw new MediaError(
      "FFmpeg is not installed on this server. Install ffmpeg (or use the included Dockerfile)."
    );
  }

  const [width, height] = SUPPORTED_FORMATS[videoFormat] ?? SUPPORTED_FORMATS["9:16"];
  const vfParts = [
    `scale=${width}:${height}:force_original_aspect_ratio=increase`,
    `crop=${width}:${height}`,
  ];
  if (includeWatermark && watermarkText) {
    const safeWm = escapeDrawtext(watermarkText);
    vfParts.push(
      `drawtext=text='${safeWm}':fontcolor=white@0.85:fontsize=22:` +
        `box=1:boxcolor=black@0.45:boxborderw=8:x=w-tw-18:y=h-th-18`
    );
  }

  const args = [
    "-y",
    "-i",
    String(inputPath),
    "-vf",
    vfParts.join(","),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "-c:a",
    "aac",
    "-shortest",
    String(outputPath),
  ];
  await runFfmpeg(args, 90_000);
  return outputPath;
}

export async function createStoryboardVideo({
  imagePath,
  outputPath,
  durationSec = 5,
  videoFormat = "9:16",
  watermarkText = "GLOBAL AI STUDIO",
  includeWatermark = true,
  audioPath = null,
}) {
  if (!ffmpegAvailable()) {
    throw new MediaError(
      "FFmpeg is not installed. Run `pkg install ffmpeg` (Termux) or deploy via Dockerfile."
    );
  }

  const [width, height] = SUPPORTED_FORMATS[videoFormat] ?? SUPPORTED_FORMATS["9:16"];
  const safeDuration = Math.max(3, Math.min(15, Number(durationSec) || 5));
  const vfParts = [
    `scale=${width}:${height}:force_original_aspect_ratio=increase`,
    `crop=${width}:${height}`,
    `zoompan=z='min(zoom+0.0012,1.12)':d=125:s=${width}x${height}`,
  ];
  if (includeWatermark && watermarkText) {
    const safeWm = escapeDrawtext(watermarkText);
    vfParts.push(
      `drawtext=text='${safeWm}':fontcolor=white@0.88:fontsize=22:` +
        `box=1:boxcolor=black@0.48:boxborderw=8:x=w-tw-18:y=h-th-18`
    );
  }

  const hasAudio = Boolean(audioPath && fs.existsSync(audioPath));
  const args = ["-y", "-loop", "1", "-t", String(safeDuration), "-i", String(imagePath)];
  if (hasAudio) {
    args.push("-i", String(audioPath));
  }
  args.push(
    "-vf",
    vfParts.join(","),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart"
  );
  if (hasAudio) {
    args.push("-c:a", "aac", "-shortest");
  }
  args.push(String(outputPath));

  await runFfmpeg(args, 120_000);
  return outputPath;
}

/**
 * Normalize a single scene clip (image or video + optional audio) to consistent codecs,
 * dimensions, frame rate, and mono 24kHz audio so multi-scene concatenation never fails.
 */
async function renderNormalizedSceneClip({
  imagePath,
  audioPath = null,
  outputPath,
  durationSec = 5,
  width,
  height,
}) {
  const safeDuration = Math.max(3, Math.min(15, Number(durationSec) || 5));
  const hasAudio = Boolean(audioPath && fs.existsSync(audioPath));

  const args = ["-y", "-loop", "1", "-t", String(safeDuration), "-i", String(imagePath)];
  if (hasAudio) {
    args.push("-i", String(audioPath));
  } else {
    args.push("-f", "lavfi", "-t", String(safeDuration), "-i", "anullsrc=channel_layout=mono:sample_rate=24000");
  }

  const vf = [
    `scale=${width}:${height}:force_original_aspect_ratio=increase`,
    `crop=${width}:${height}`,
    "fps=24",
    `zoompan=z='min(zoom+0.0009,1.08)':d=${Math.round(safeDuration * 24)}:s=${width}x${height}:fps=24`,
    "format=yuv420p",
  ].join(",");

  args.push(
    "-vf",
    vf,
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-ar",
    "24000",
    "-ac",
    "1",
    "-t",
    String(safeDuration),
    String(outputPath)
  );
  await runFfmpeg(args, 90_000);
  return outputPath;
}

function escapeConcatPath(filePath) {
  return String(filePath).replace(/'/g, "'\\''");
}

function escapeSubtitlePath(filePath) {
  return String(filePath)
    .replace(/\\/g, "/")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'");
}

export async function assembleFilmProject({
  scenes,
  outputPath,
  workDir,
  videoFormat = "16:9",
  watermarkText = "GLOBAL AI STUDIO 2027",
  includeWatermark = true,
  subtitlesPath = null,
  bgAudioEnabled = false,
}) {
  if (!ffmpegAvailable()) {
    throw new MediaError(
      "FFmpeg is not installed on this server. Install ffmpeg (or deploy via the included Dockerfile)."
    );
  }
  const safeScenes = Array.isArray(scenes) ? scenes : [];
  if (safeScenes.length === 0) {
    throw new MediaError("Add at least one scene before assembling a film project.");
  }

  const [width, height] = SUPPORTED_FORMATS[videoFormat] ?? SUPPORTED_FORMATS["16:9"];
  fs.mkdirSync(workDir, { recursive: true });

  const tempFiles = [];
  const clipPaths = [];
  let totalDuration = 0;

  try {
    for (let i = 0; i < safeScenes.length; i += 1) {
      const s = safeScenes[i];
      const dur = Math.max(3, Math.min(15, Number(s.durationSec) || 5));
      totalDuration += dur;

      const cardPath = `${workDir}/film_card_${i}_${Date.now()}.jpg`;
      const clipPath = `${workDir}/film_clip_${i}_${Date.now()}.mp4`;
      tempFiles.push(cardPath, clipPath);

      const labelText = [
        `SCENE ${i + 1}: ${String(s.heading || "Untitled Scene").trim()}`,
        String(s.narration || s.visualPrompt || "").trim(),
      ]
        .filter(Boolean)
        .join(" — ");

      await renderTitleCardImage({
        prompt: labelText,
        genre: s.genre || "drama",
        videoFormat,
        outputPath: cardPath,
        baseImage: s.imagePath && fs.existsSync(s.imagePath) ? s.imagePath : null,
      });

      await renderNormalizedSceneClip({
        imagePath: cardPath,
        audioPath: s.audioPath || null,
        outputPath: clipPath,
        durationSec: dur,
        width,
        height,
      });
      clipPaths.push(clipPath);
    }

    const concatListPath = `${workDir}/concat_${Date.now()}.txt`;
    const mergedPath = `${workDir}/merged_${Date.now()}.mp4`;
    tempFiles.push(concatListPath, mergedPath);

    fs.writeFileSync(
      concatListPath,
      clipPaths.map((p) => `file '${escapeConcatPath(p)}'`).join("\n"),
      "utf8"
    );

    await runFfmpeg(
      ["-y", "-f", "concat", "-safe", "0", "-i", concatListPath, "-c", "copy", mergedPath],
      120_000
    );

    const buildFinalArgs = (withSubtitles) => {
      const vfParts = [];
      if (withSubtitles && subtitlesPath && fs.existsSync(subtitlesPath)) {
        const subFilter =
          `subtitles='${escapeSubtitlePath(subtitlesPath)}'` +
          `:force_style='FontSize=18,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=3,Outline=1,MarginV=28'`;
        vfParts.push(subFilter);
      }
      if (includeWatermark && watermarkText) {
        const safeWm = escapeDrawtext(watermarkText);
        vfParts.push(
          `drawtext=text='${safeWm}':fontcolor=white@0.88:fontsize=20:` +
            `box=1:boxcolor=black@0.48:boxborderw=7:x=w-tw-16:y=h-th-16`
        );
      }

      const args = ["-y", "-i", mergedPath];
      if (bgAudioEnabled) {
        const safeDur = Math.max(3, Math.ceil(totalDuration));
        args.push(
          "-f",
          "lavfi",
          "-i",
          `sine=frequency=110:sample_rate=24000:duration=${safeDur}`
        );
        args.push(
          "-filter_complex",
          "[1:a]volume=0.05,lowpass=f=420[bg];[0:a][bg]amix=inputs=2:duration=first:dropout_transition=2[aout]",
          "-map",
          "0:v:0",
          "-map",
          "[aout]"
        );
      } else {
        args.push("-map", "0:v:0", "-map", "0:a:0");
      }

      if (vfParts.length > 0) {
        args.push("-vf", vfParts.join(","));
      }
      args.push(
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "-c:a",
        "aac",
        "-shortest",
        String(outputPath)
      );
      return args;
    };

    let subtitlesBurned = false;
    if (subtitlesPath && fs.existsSync(subtitlesPath)) {
      try {
        await runFfmpeg(buildFinalArgs(true), 120_000);
        subtitlesBurned = true;
      } catch {
        // Fallback cleanly if host FFmpeg was compiled without libass/subtitles filter
        await runFfmpeg(buildFinalArgs(false), 120_000);
      }
    } else {
      await runFfmpeg(buildFinalArgs(false), 120_000);
    }

    return {
      outputPath,
      sceneCount: clipPaths.length,
      durationSec: totalDuration,
      subtitlesBurned,
      bgAudioMixed: Boolean(bgAudioEnabled),
    };
  } finally {
    for (const f of tempFiles) {
      fs.rmSync(f, { force: true });
    }
  }
}

