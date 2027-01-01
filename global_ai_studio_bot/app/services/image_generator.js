/** Real AI Image Generator supporting Gemini Interactions API and Hugging Face Inference API. */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const INTERACTIONS_URL =
  "https://generativelanguage.googleapis.com/v1beta/interactions";
const HF_API_BASE = "https://api-inference.huggingface.co/models";

export const ALLOWED_ASPECT_RATIOS = new Set(["1:1", "9:16", "16:9", "4:3", "3:4"]);

export class ImageServiceError extends Error {
  constructor(message) {
    super(message);
    this.name = "ImageServiceError";
  }
}

function extractImageBlock(data = {}) {
  const direct = data.output_image;
  if (direct && typeof direct === "object" && typeof direct.data === "string" && direct.data) {
    return [direct.data, String(direct.mime_type || "image/png")];
  }
  for (const step of data.steps || []) {
    if (!step || typeof step !== "object" || step.type !== "model_output") continue;
    for (const block of step.content || []) {
      if (block && typeof block === "object" && block.type === "image" && block.data) {
        return [String(block.data), String(block.mime_type || "image/png")];
      }
    }
  }
  return ["", ""];
}

async function generateViaGemini(prompt, aspectRatio, settings) {
  if (!settings.geminiApiKey) {
    throw new ImageServiceError(
      "GEMINI_API_KEY is not set on Railway. Add a billing-enabled GEMINI_API_KEY in Railway Variables " +
        "(or switch IMAGE_PROVIDER=huggingface with a free HF_API_TOKEN)."
    );
  }

  const model = settings.imageModel || "gemini-3.1-flash-lite-image";
  const safeRatio = ALLOWED_ASPECT_RATIOS.has(aspectRatio) ? aspectRatio : "1:1";

  let resp;
  try {
    resp = await fetch(INTERACTIONS_URL, {
      method: "POST",
      headers: {
        "x-goog-api-key": settings.geminiApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: String(prompt || "").trim(),
        response_format: {
          type: "image",
          aspect_ratio: safeRatio,
        },
        store: false,
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      throw new ImageServiceError("Image generation timed out. Please try again.");
    }
    throw new ImageServiceError("Network error contacting Gemini image API.");
  }

  if (!resp.ok) {
    let detail = "";
    try {
      const errJson = await resp.json();
      detail = String(errJson?.error?.message || "");
    } catch {
      detail = (await resp.text()).slice(0, 160);
    }
    console.warn(`Gemini image error status=${resp.status} model=${model}`);
    if (resp.status === 401 || resp.status === 403) {
      throw new ImageServiceError(
        `Gemini image API access denied (HTTP ${resp.status}). Model '${model}' requires a billing-enabled GEMINI_API_KEY.`
      );
    }
    if (resp.status === 429) {
      throw new ImageServiceError(
        `Gemini image quota exceeded (HTTP 429). '${model}' requires a paid/billing-enabled GEMINI_API_KEY, or switch IMAGE_PROVIDER=huggingface with HF_API_TOKEN.`
      );
    }
    throw new ImageServiceError(
      `Gemini image API failed (HTTP ${resp.status}). ${detail.slice(0, 120)}`.trim()
    );
  }

  const data = await resp.json();
  const [b64Data, mimeType] = extractImageBlock(data);
  if (!b64Data) {
    throw new ImageServiceError(
      `Gemini returned no image (status: ${data?.status ?? "unknown"}). Try rephrasing your prompt.`
    );
  }

  const ext = mimeType.includes("jpeg") ? "jpg" : "png";
  settings.ensureDirs();
  const outPath = path.join(
    settings.tempMediaDir,
    `img_gen_${crypto.randomBytes(5).toString("hex")}.${ext}`
  );
  fs.writeFileSync(outPath, Buffer.from(b64Data, "base64"));

  return {
    imagePath: outPath,
    mimeType,
    providerUsed: "gemini",
    modelUsed: model,
    notice: `Generated via Gemini (${model}) · ${safeRatio}`,
  };
}

async function generateViaHuggingFace(prompt, aspectRatio, settings) {
  if (!settings.hfApiToken) {
    throw new ImageServiceError(
      "HF_API_TOKEN is not set on Railway. Create a free token at huggingface.co/settings/tokens " +
        "and add it as HF_API_TOKEN in Railway Variables."
    );
  }

  const model = String(settings.hfImageModel || "black-forest-labs/FLUX.1-schnell").trim();
  const dimMap = {
    "1:1": [1024, 1024],
    "9:16": [576, 1024],
    "16:9": [1024, 576],
    "4:3": [1024, 768],
    "3:4": [768, 1024],
  };
  const [width, height] = dimMap[aspectRatio] ?? [1024, 1024];

  let resp;
  try {
    resp = await fetch(`${HF_API_BASE}/${encodeURI(model)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.hfApiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: String(prompt || "").trim(),
        parameters: { width, height },
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      throw new ImageServiceError("Hugging Face image request timed out. Please retry.");
    }
    throw new ImageServiceError("Network error contacting Hugging Face Inference API.");
  }

  if (!resp.ok) {
    if (resp.status === 401 || resp.status === 403) {
      throw new ImageServiceError(
        "HF_API_TOKEN was rejected. Check your token permissions on Hugging Face."
      );
    }
    if (resp.status === 402) {
      throw new ImageServiceError("Hugging Face Inference free credits exhausted for this month.");
    }
    if (resp.status === 503) {
      throw new ImageServiceError(
        "Image model is waking up on Hugging Face. Please retry in ~20 seconds."
      );
    }
    throw new ImageServiceError(`Hugging Face image API failed (HTTP ${resp.status}).`);
  }

  const contentType = (resp.headers.get("content-type") || "image/jpeg")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!contentType.startsWith("image/")) {
    throw new ImageServiceError("Hugging Face returned a non-image response. Please try again.");
  }

  const ext = contentType.includes("png") ? "png" : "jpg";
  settings.ensureDirs();
  const outPath = path.join(
    settings.tempMediaDir,
    `img_gen_${crypto.randomBytes(5).toString("hex")}.${ext}`
  );
  const buffer = Buffer.from(await resp.arrayBuffer());
  fs.writeFileSync(outPath, buffer);

  return {
    imagePath: outPath,
    mimeType: contentType,
    providerUsed: "huggingface",
    modelUsed: model,
    notice: `Generated via Hugging Face (${model}) · ${aspectRatio}`,
  };
}

export async function generateImage({ prompt, aspectRatio, settings }) {
  const provider = String(settings.imageProvider || "gemini").trim().toLowerCase();
  if (provider === "gemini") {
    return generateViaGemini(prompt, aspectRatio, settings);
  }
  if (provider === "huggingface") {
    return generateViaHuggingFace(prompt, aspectRatio, settings);
  }
  throw new ImageServiceError(
    "Image generation is disabled (IMAGE_PROVIDER=disabled). " +
      "Set IMAGE_PROVIDER=gemini with a billing-enabled GEMINI_API_KEY, " +
      "or IMAGE_PROVIDER=huggingface with HF_API_TOKEN on Railway."
  );
}
