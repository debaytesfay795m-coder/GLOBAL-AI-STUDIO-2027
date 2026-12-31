/** Video provider adapter supporting Gemini Omni Flash, Replicate, and honest FFmpeg storyboard preview. */
import crypto from "node:crypto";
import dns from "node:dns/promises";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { getEffectiveQuality } from "../config.js";
import {
  applyWatermarkAndFormat,
  createStoryboardVideo,
  ffmpegAvailable,
  renderTitleCardImage,
} from "./watermark.js";

const INTERACTIONS_URL =
  "https://generativelanguage.googleapis.com/v1beta/interactions";
const REPLICATE_PREDICTIONS_URL = "https://api.replicate.com/v1/predictions";

export class VideoServiceError extends Error {
  constructor(message) {
    super(message);
    this.name = "VideoServiceError";
  }
}

function isPrivateOrReservedIp(ip) {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::") return true;
  if (lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) return true;
  if (lower.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(lower.slice(7));
  }
  return false;
}

export async function validatePublicHttpsUrl(rawUrl, allowedHosts = null) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new VideoServiceError("Upstream provider returned an invalid download URL.");
  }
  if (parsed.protocol !== "https:" || !parsed.hostname) {
    throw new VideoServiceError("Upstream provider returned an invalid download URL.");
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local")) {
    throw new VideoServiceError("Blocked non-public upstream video address.");
  }
  if (allowedHosts && !allowedHosts.has(host)) {
    throw new VideoServiceError(`Unexpected upstream video host: ${host}`);
  }
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new VideoServiceError("Blocked non-public upstream video address.");
    }
    return rawUrl;
  }
  try {
    const addrs = await dns.lookup(host, { all: true });
    for (const entry of addrs) {
      if (isPrivateOrReservedIp(entry.address)) {
        throw new VideoServiceError("Blocked non-public upstream video address.");
      }
    }
  } catch (err) {
    if (err instanceof VideoServiceError) throw err;
    throw new VideoServiceError("Could not resolve upstream video host.");
  }
  return rawUrl;
}

function guessImageMime(filePath) {
  const ext = path.extname(String(filePath)).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  return "image/jpeg";
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateViaGeminiOmni({
  prompt,
  videoFormat,
  actualQuality,
  settings,
  sourceImage,
  rawVideoPath,
}) {
  const apiKey = settings.videoApiKey || settings.geminiApiKey;
  if (!apiKey) {
    throw new VideoServiceError(
      "VIDEO_PROVIDER=gemini_omni requires a billing-enabled GEMINI_API_KEY (or VIDEO_API_KEY) on Railway."
    );
  }

  const aspect = videoFormat === "9:16" ? "9:16" : "16:9";
  const extraNote =
    videoFormat === "1:1"
      ? "1:1 is not natively supported by Gemini Omni Flash; rendered in 16:9."
      : "";
  const resolutionMap = { "480p": "720p", "720p": "720p", "1080p": "1080p", "4k": "4k" };
  const resolution = resolutionMap[actualQuality] ?? "720p";
  const model = settings.videoModel || "gemini-omni-1.2-flash";

  let inputPayload;
  if (sourceImage && fs.existsSync(sourceImage)) {
    const mimeType = guessImageMime(sourceImage);
    const b64Img = fs.readFileSync(sourceImage).toString("base64");
    inputPayload = [
      { type: "image", mime_type: mimeType, data: b64Img },
      { type: "text", text: String(prompt || "").trim() },
    ];
  } else {
    inputPayload = String(prompt || "").trim();
  }

  let resp;
  try {
    resp = await fetch(INTERACTIONS_URL, {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: inputPayload,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: "video",
          aspect_ratio: aspect,
          duration: "5s",
          resolution,
        },
      }),
      signal: AbortSignal.timeout(300_000),
    });
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      throw new VideoServiceError("Real AI video generation timed out (5 min limit). Please try again.");
    }
    throw new VideoServiceError("Network error reaching Gemini Video API.");
  }

  if (!resp.ok) {
    let detail = "";
    try {
      const errJson = await resp.json();
      detail = String(errJson?.error?.message || "");
    } catch {
      detail = (await resp.text()).slice(0, 160);
    }
    console.warn(`Gemini Omni video error status=${resp.status}`);
    if (resp.status === 401 || resp.status === 403) {
      throw new VideoServiceError(
        `Gemini Video API denied (HTTP ${resp.status}). '${model}' requires a billing-enabled GEMINI_API_KEY.`
      );
    }
    if (resp.status === 429) {
      throw new VideoServiceError(
        `Gemini Video API quota reached (HTTP 429). '${model}' requires a paid Gemini API tier.`
      );
    }
    throw new VideoServiceError(
      `Gemini Video API failed (HTTP ${resp.status}). ${detail.slice(0, 120)}`.trim()
    );
  }

  const data = await resp.json();
  const videoPart = data?.output_video || {};
  if (videoPart.data) {
    fs.writeFileSync(rawVideoPath, Buffer.from(videoPart.data, "base64"));
  } else if (videoPart.uri) {
    const safeUri = await validatePublicHttpsUrl(
      String(videoPart.uri),
      new Set(["generativelanguage.googleapis.com"])
    );
    const dl = await fetch(safeUri, {
      headers: { "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(120_000),
    });
    if (!dl.ok) {
      throw new VideoServiceError(`Video download failed (HTTP ${dl.status}).`);
    }
    fs.writeFileSync(rawVideoPath, Buffer.from(await dl.arrayBuffer()));
  } else {
    throw new VideoServiceError(
      `Gemini returned no video output (status: ${data?.status ?? "unknown"}).`
    );
  }

  return [`Generated with Gemini Omni Flash (${model}, ${resolution}).`, extraNote];
}

async function generateViaReplicate({
  prompt,
  videoFormat,
  settings,
  sourceImage,
  rawVideoPath,
}) {
  if (!settings.videoApiKey) {
    throw new VideoServiceError(
      "VIDEO_PROVIDER=replicate requires VIDEO_API_KEY (your Replicate token) in Railway Variables."
    );
  }
  if (!settings.videoModel || !settings.videoModel.includes("/")) {
    throw new VideoServiceError(
      "Set VIDEO_MODEL to a valid Replicate model (for example 'minimax/video-01') in Railway Variables."
    );
  }

  const inputBody = { prompt: String(prompt || "").trim() };
  if (sourceImage && fs.existsSync(sourceImage)) {
    const mimeType = guessImageMime(sourceImage);
    const b64Img = fs.readFileSync(sourceImage).toString("base64");
    inputBody.first_frame_image = `data:${mimeType};base64,${b64Img}`;
  } else {
    inputBody.aspect_ratio = ["9:16", "16:9", "1:1"].includes(videoFormat) ? videoFormat : "9:16";
  }

  const headers = {
    Authorization: `Bearer ${settings.videoApiKey}`,
    "Content-Type": "application/json",
  };

  try {
    const start = await fetch(REPLICATE_PREDICTIONS_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ model: settings.videoModel, input: inputBody }),
      signal: AbortSignal.timeout(60_000),
    });
    if (start.status !== 200 && start.status !== 201) {
      throw new VideoServiceError(`Replicate API rejected request (HTTP ${start.status}).`);
    }
    let pred = await start.json();
    let pollUrl = pred?.urls?.get;
    if (!pollUrl) {
      throw new VideoServiceError("Replicate returned no prediction polling URL.");
    }
    pollUrl = await validatePublicHttpsUrl(pollUrl, new Set(["api.replicate.com"]));

    let finished = false;
    for (let i = 0; i < 45; i += 1) {
      if (pred.status === "succeeded") {
        finished = true;
        break;
      }
      if (pred.status === "failed" || pred.status === "canceled") {
        throw new VideoServiceError(
          `Replicate video job ${pred.status}: ${pred.error || "unknown error"}`
        );
      }
      await sleep(3000);
      const p = await fetch(pollUrl, { headers, signal: AbortSignal.timeout(30_000) });
      if (!p.ok) {
        throw new VideoServiceError(`Replicate polling error (HTTP ${p.status}).`);
      }
      pred = await p.json();
    }
    if (!finished) {
      throw new VideoServiceError("Replicate video generation timed out.");
    }

    const output = pred.output;
    const videoUrl = Array.isArray(output) ? output[0] : output;
    if (typeof videoUrl !== "string") {
      throw new VideoServiceError("Replicate completed without a video URL.");
    }
    const safeUrl = await validatePublicHttpsUrl(videoUrl);
    const dl = await fetch(safeUrl, { signal: AbortSignal.timeout(120_000) });
    if (!dl.ok) {
      throw new VideoServiceError(`Failed to download Replicate video (HTTP ${dl.status}).`);
    }
    fs.writeFileSync(rawVideoPath, Buffer.from(await dl.arrayBuffer()));
  } catch (err) {
    if (err instanceof VideoServiceError) throw err;
    throw new VideoServiceError("Network error contacting Replicate video API.");
  }

  return `Generated with Replicate (${settings.videoModel}).`;
}

export async function generateVideo({
  prompt,
  videoFormat,
  requestedQuality,
  genre,
  planKey,
  settings,
  sourceImage = null,
  audioPath = null,
  includeWatermark = true,
}) {
  const [actualQuality, notice] = getEffectiveQuality(
    requestedQuality,
    planKey,
    settings.videoProvider
  );

  const jobId = crypto.randomBytes(5).toString("hex");
  const cardPath = path.join(settings.tempMediaDir, `card_${jobId}.jpg`);
  const rawVideoPath = path.join(settings.tempMediaDir, `raw_${jobId}.mp4`);
  const videoPath = path.join(settings.tempMediaDir, `video_${jobId}.mp4`);
  settings.ensureDirs();

  if (settings.videoProvider === "gemini_omni") {
    const [providerMsg, extraNote] = await generateViaGeminiOmni({
      prompt,
      videoFormat,
      actualQuality,
      settings,
      sourceImage,
      rawVideoPath,
    });
    try {
      if (includeWatermark && ffmpegAvailable()) {
        await applyWatermarkAndFormat({
          inputPath: rawVideoPath,
          outputPath: videoPath,
          videoFormat,
          watermarkText: settings.brandWatermark,
          includeWatermark: true,
        });
        fs.rmSync(rawVideoPath, { force: true });
      } else {
        fs.renameSync(rawVideoPath, videoPath);
      }
    } catch {
      fs.renameSync(rawVideoPath, videoPath);
    }
    return {
      videoPath,
      actualQuality,
      providerUsed: "gemini_omni",
      isDemo: false,
      notice: [providerMsg, extraNote, notice].filter(Boolean).join(" "),
    };
  }

  if (settings.videoProvider === "replicate") {
    const providerMsg = await generateViaReplicate({
      prompt,
      videoFormat,
      settings,
      sourceImage,
      rawVideoPath,
    });
    try {
      if (includeWatermark && ffmpegAvailable()) {
        await applyWatermarkAndFormat({
          inputPath: rawVideoPath,
          outputPath: videoPath,
          videoFormat,
          watermarkText: settings.brandWatermark,
          includeWatermark: true,
        });
        fs.rmSync(rawVideoPath, { force: true });
      } else {
        fs.renameSync(rawVideoPath, videoPath);
      }
    } catch {
      fs.renameSync(rawVideoPath, videoPath);
    }
    return {
      videoPath,
      actualQuality,
      providerUsed: "replicate",
      isDemo: false,
      notice: [providerMsg, notice].filter(Boolean).join(" "),
    };
  }

  if (settings.videoProvider === "storyboard_demo") {
    const providerNote =
      "DEMO STORYBOARD PREVIEW (FFmpeg) — Not real AI video. " +
      "Set VIDEO_PROVIDER=gemini_omni (with billing-enabled GEMINI_API_KEY) " +
      "or VIDEO_PROVIDER=replicate (with VIDEO_API_KEY + VIDEO_MODEL) on Railway.";
    const combinedNotice = [notice, providerNote].filter(Boolean).join(" ").trim();
    await renderTitleCardImage({
      prompt,
      genre,
      videoFormat,
      outputPath: cardPath,
      baseImage: sourceImage,
    });
    try {
      await createStoryboardVideo({
        imagePath: cardPath,
        outputPath: videoPath,
        durationSec: 5,
        videoFormat,
        watermarkText: settings.brandWatermark,
        includeWatermark,
        audioPath,
      });
    } finally {
      fs.rmSync(cardPath, { force: true });
    }
    return {
      videoPath,
      actualQuality,
      providerUsed: "storyboard_demo",
      isDemo: true,
      notice: combinedNotice,
    };
  }

  throw new VideoServiceError(
    `Unknown VIDEO_PROVIDER '${settings.videoProvider}'. Use 'gemini_omni', 'replicate', or 'storyboard_demo'.`
  );
}
