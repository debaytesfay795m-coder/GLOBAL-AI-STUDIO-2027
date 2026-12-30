import dotenv from "dotenv";
dotenv.config();

import fs from "node:fs";
import path from "node:path";
import express from "express";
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

const SKIP_DIRS = new Set(["__pycache__", ".git", "data", "tmp_media", ".venv", "venv"]);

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

app.get("/api/bot-files", (_req, res) => {
  try {
    const files = collectBotFiles(BOT_ROOT).sort((a, b) => {
      if (a.stage !== b.stage) return a.stage - b.stage;
      return a.path.localeCompare(b.path);
    });
    res.json({ rootFolder: "global_ai_studio_bot", files });
  } catch (err) {
    console.error("Failed to read bot files:", err);
    res.status(500).json({ error: "Could not read project files from disk." });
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
        error: "GEMINI_API_KEY is not configured in the server environment.",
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
        `You are the AI Script Writer for GLOBAL AI STUDIO. Write title, hook, narration, and caption strictly in ${langLabel}. ` +
        `Write visual prompts in English so video models understand them accurately. ` +
        `Genre: ${safeGenre}. Format: ${safeFormat}. Total length: 15-25 seconds, concise and mobile-friendly.`,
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
    res.json({ script: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Script generation failed.";
    console.error("Script API error:", message);
    res.status(502).json({ error: "Could not generate script right now. Please check the API key quota and retry." });
  }
});

async function startServer() {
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
