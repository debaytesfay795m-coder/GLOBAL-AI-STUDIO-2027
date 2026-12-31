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
