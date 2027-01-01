import dotenv from "dotenv";
dotenv.config();

import fs from "node:fs";
import path from "node:path";
import express from "express";
import JSZip from "jszip";
import { GoogleGenAI } from "@google/genai";
import { classifyBotFile, checkPromptSafety } from "./src/utils/studioLogic.ts";

const app = express();
const PORT = Number(process.env.PORT || 3000);
const BOT_ROOT = path.resolve(process.cwd(), "global_ai_studio_bot");
const DIST_ROOT = path.resolve(process.cwd(), "dist");

app.use(express.json({ limit: "64kb" }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface BotFileEntry {
  path: string;
  name: string;
  folder: string;
  sizeBytes: number;
  lines: number;
  stage: 1 | 2 | 3;
  group: string;
  description: string;
  language: string;
  content: string;
}

const SKIP_DIRS = new Set(["__pycache__", ".git", "data", "tmp_media", ".venv", "venv", ".pytest_cache", "node_modules"]);

function collectBotFiles(dir: string, acc: BotFileEntry[] = []): BotFileEntry[] {
  if (!fs.existsSync(dir)) return acc;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      collectBotFiles(path.join(dir, entry.name), acc);
    } else if (entry.isFile()) {
      if (entry.name === ".env" || entry.name.endsWith(".pyc") || entry.name.endsWith(".db")) continue;
      const fullPath = path.resolve(dir, entry.name);
      if (!fullPath.startsWith(BOT_ROOT + path.sep)) continue;
      const relPath = path.relative(BOT_ROOT, fullPath).replace(/\\/g, "/");
      const content = fs.readFileSync(fullPath, "utf8");
      const meta = classifyBotFile(relPath);
      const ext = path.extname(entry.name).toLowerCase();
      const language =
        ext === ".py"
          ? "python"
          : ext === ".md"
            ? "markdown"
            : ext === ".yaml" || ext === ".yml"
              ? "yaml"
              : entry.name === "Dockerfile"
                ? "dockerfile"
                : entry.name.includes("env")
                  ? "bash"
                  : ext === ".html"
                    ? "html"
                    : ext === ".css"
                      ? "css"
                      : ext === ".js"
                        ? "javascript"
                        : ext === ".json"
                          ? "json"
                          : "text";
      acc.push({
        path: relPath,
        name: entry.name,
        folder: path.dirname(relPath) === "." ? "" : path.dirname(relPath).replace(/\\/g, "/"),
        sizeBytes: Buffer.byteLength(content, "utf8"),
        lines: content.split(/\r?\n/).length,
        stage: meta.stage,
        group: meta.group,
        description: meta.description,
        language,
        content,
      });
    }
  }
  return acc;
}

app.get("/api/status", (_req, res) => {
  res.json({
    scriptConfigured: Boolean(process.env.GEMINI_API_KEY),
    scriptModel: "gemini-helium",
    imageConfigured: Boolean(process.env.HF_API_TOKEN),
    imageProvider: process.env.HF_API_TOKEN ? "huggingface" : "unconfigured",
    imageModel: process.env.HF_IMAGE_MODEL || "black-forest-labs/FLUX.1-schnell",
    videoConfigured: false,
    videoNote:
      "Real AI video (gemini-omni-1.2-flash or Replicate) requires a paid API key configured on Railway.",
  });
});

app.get("/api/bot-files", (_req, res) => {
  try {
    const files = collectBotFiles(BOT_ROOT).sort((a, b) => {
      if (a.stage !== b.stage) return a.stage - b.stage;
      return a.path.localeCompare(b.path);
    });
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.json({ rootFolder: "global_ai_studio_bot", files });
  } catch (err) {
    console.error("Failed to read bot files:", err);
    res.status(500).json({ error: "Could not read project files from disk." });
  }
});

app.get("/api/bot-files.zip", async (_req, res) => {
  try {
    const files = collectBotFiles(BOT_ROOT).sort((a, b) => a.path.localeCompare(b.path));
    const zip = new JSZip();
    const folder = zip.folder("global_ai_studio_bot");
    if (!folder) {
      res.status(500).json({ error: "Could not initialize zip archive." });
      return;
    }
    for (const file of files) {
      folder.file(file.path, file.content);
    }
    const zipBuffer = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="global_ai_studio_bot-railway-fix.zip"');
    res.setHeader("X-Bot-File-Count", String(files.length));
    res.send(zipBuffer);
  } catch (err) {
    console.error("Failed to build bot ZIP:", err);
    res.status(500).json({ error: "Could not generate project ZIP archive." });
  }
});

app.post("/api/script", async (req, res) => {
  try {
    const rawPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    const rawLang = typeof req.body?.language === "string" ? req.body.language : "en";
    const rawGenre = typeof req.body?.genre === "string" ? req.body.genre : "cinematic";
    const rawFormat = typeof req.body?.format === "string" ? req.body.format : "9:16";

    const safety = checkPromptSafety(rawPrompt, 600);
    if (!safety.allowed) {
      res.status(400).json({ error: safety.reason });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured in Settings > Secrets yet.",
      });
      return;
    }

    const langLabels: Record<string, string> = {
      ti: "Tigrinya (ትግርኛ)",
      am: "Amharic (አማርኛ)",
      en: "English",
    };
    const langLabel = langLabels[rawLang] ?? "English";
    const allowedFormats = new Set(["9:16", "16:9", "1:1"]);
    const safeFormat = allowedFormats.has(rawFormat) ? rawFormat : "9:16";
    const safeGenre = rawGenre.slice(0, 32);

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: `Create a short 3-scene video script for this idea: "${rawPrompt}".`,
      system_instruction:
        `You are the AI Script Writer for GLOBAL AI STUDIO. Write title, hook, heading, and narration strictly in ${langLabel}. ` +
        `Write visual prompts in English so video models understand them accurately. ` +
        `Genre: ${safeGenre}. Format: ${safeFormat}. Total length: 15-25 seconds, concise and mobile-friendly.`,
      generation_config: { thinking_level: "low" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            hook: { type: "string" },
            durationSeconds: { type: "integer" },
            scenes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  number: { type: "integer" },
                  heading: { type: "string" },
                  narration: { type: "string" },
                  visualPrompt: { type: "string" },
                },
                required: ["number", "heading", "narration", "visualPrompt"],
              },
            },
          },
          required: ["title", "hook", "durationSeconds", "scenes"],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: "The script service returned an empty response." });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({ script: parsed, model: "gemini-helium" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Script generation failed.";
    console.error("Script API error:", message);
    if (/429|RESOURCE_EXHAUSTED|quota/i.test(message)) {
      res.status(429).json({
        error: "Gemini API quota limit reached. Please wait a minute or check your billing tier in Settings > Secrets.",
      });
      return;
    }
    if (/401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
      res.status(403).json({
        error: "Gemini API key was rejected. Check GEMINI_API_KEY in Settings > Secrets.",
      });
      return;
    }
    res.status(502).json({ error: "Could not generate script right now. Please try again." });
  }
});

app.post("/api/image", async (req, res) => {
  try {
    const rawPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    const rawFormat = typeof req.body?.aspectRatio === "string" ? req.body.aspectRatio : "1:1";

    const safety = checkPromptSafety(rawPrompt, 600);
    if (!safety.allowed) {
      res.status(400).json({ error: safety.reason });
      return;
    }

    const hfToken = (process.env.HF_API_TOKEN || "").trim();
    if (!hfToken) {
      res.status(503).json({
        error:
          "Real AI Image Generation requires an image API key. Add a free HF_API_TOKEN (huggingface.co/settings/tokens) in Settings > Secrets, or enable a billing-enabled GEMINI_API_KEY on Railway for gemini-3.1-flash-lite-image.",
      });
      return;
    }

    const model = (process.env.HF_IMAGE_MODEL || "black-forest-labs/FLUX.1-schnell").trim();
    const dimMap: Record<string, [number, number]> = {
      "1:1": [1024, 1024],
      "9:16": [576, 1024],
      "16:9": [1024, 576],
    };
    const [width, height] = dimMap[rawFormat] ?? [1024, 1024];

    const upstream = await fetch(`https://api-inference.huggingface.co/models/${model}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${hfToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: rawPrompt,
        parameters: { width, height },
      }),
    });

    if (!upstream.ok) {
      if (upstream.status === 401 || upstream.status === 403) {
        res.status(403).json({ error: "HF_API_TOKEN was rejected. Check your Hugging Face token permissions." });
        return;
      }
      if (upstream.status === 402) {
        res.status(402).json({ error: "Hugging Face monthly free inference credits are exhausted." });
        return;
      }
      if (upstream.status === 503) {
        res.status(503).json({ error: "Hugging Face image model is loading. Retry in ~20 seconds." });
        return;
      }
      res.status(502).json({ error: `Image API returned HTTP ${upstream.status}.` });
      return;
    }

    const contentType = (upstream.headers.get("content-type") || "image/jpeg").split(";")[0];
    if (!contentType.startsWith("image/")) {
      res.status(502).json({ error: "Image provider returned an unexpected non-image response." });
      return;
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.setHeader("Content-Type", contentType);
    res.setHeader("X-Image-Model", model);
    res.send(buffer);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Image generation failed.";
    console.error("Image API error:", message);
    res.status(502).json({ error: "Could not reach the image generation API. Please try again." });
  }
});

app.post("/api/video", (_req, res) => {
  res.status(503).json({
    error:
      "Real AI Video Generation (Text-to-Video / Image-to-Video) requires a paid video API key. " +
      "On Railway, set VIDEO_PROVIDER=gemini_omni with a billing-enabled GEMINI_API_KEY, " +
      "or set VIDEO_PROVIDER=replicate with VIDEO_API_KEY and VIDEO_MODEL (e.g. minimax/video-01). " +
      "The preview frame on the right is a layout/watermark inspector only, not AI-generated video.",
  });
});

async function startServer() {
  app.get("/miniapp/api/status", (_req, res) => {
    res.json({
      brand: "GLOBAL AI STUDIO 2027",
      bot_username: "GlobalAIStudio2027Bot",
      runtime: "node",
      bot_running: false,
      bot_status: "preview",
      video_mode: "storyboard_demo",
      video_is_demo: true,
      gemini_configured: Boolean(process.env.GEMINI_API_KEY),
      gemini_model: "gemini-helium",
      image_provider: process.env.HF_API_TOKEN ? "huggingface" : "gemini",
      image_model: process.env.HF_IMAGE_MODEL || "black-forest-labs/FLUX.1-schnell",
      image_configured: Boolean(process.env.HF_API_TOKEN),
      ffmpeg_available: true,
      film_genres: [
        { id: "action", label: "Action", lighting: "high-contrast dynamic rim lighting, teal & amber", safetyNote: "fictional, PG-13 heroic stunt action, strictly non-graphic" },
        { id: "drama", label: "Drama", lighting: "naturalistic golden-hour window light", safetyNote: "emotionally authentic storytelling" },
        { id: "adventure", label: "Adventure", lighting: "sweeping sunlit vistas, volumetric clouds", safetyNote: "exciting exploration and discovery" },
        { id: "scifi", label: "Science Fiction", lighting: "futuristic blue and violet volumetric glow", safetyNote: "imaginative futuristic worldbuilding" },
        { id: "fantasy", label: "Fantasy", lighting: "ethereal moonlit mist and warm lanterns", safetyNote: "mythic wonder and adventure" },
        { id: "historical", label: "Historical", lighting: "warm torchlight and heritage textures", safetyNote: "respectful, historically inspired atmosphere" },
        { id: "mystery", label: "Mystery & Detective", lighting: "neo-noir rain-slicked reflections", safetyNote: "clever suspenseful detective tone, non-graphic" },
        { id: "documentary", label: "Nature & Documentary", lighting: "authentic dawn and dusk natural lighting", safetyNote: "educational, respectful real-world visual storytelling" },
      ],
    });
  });
  app.use("/miniapp", express.static(path.join(BOT_ROOT, "miniapp")));

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_ROOT));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(DIST_ROOT, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`GLOBAL AI STUDIO companion server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Server boot failed:", err);
  process.exit(1);
});
