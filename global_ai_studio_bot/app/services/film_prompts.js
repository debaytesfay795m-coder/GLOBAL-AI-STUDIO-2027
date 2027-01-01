/** Cinematic film prompt builder, screenplay generator (Gemini Interactions API), SRT & TXT exporters. */
import { FILM_GENRES } from "../config.js";
import { INTERACTIONS_URL, LANG_NAMES, ScriptServiceError, extractInteractionText } from "./script_writer.js";

export function resolveFilmGenre(genreId) {
  const key = String(genreId || "drama").trim().toLowerCase();
  if (FILM_GENRES[key]) return FILM_GENRES[key];
  // Map legacy aliases cleanly
  const aliasMap = {
    cinematic: "drama",
    story: "adventure",
    education: "documentary",
    news: "documentary",
    music: "fantasy",
    business: "drama",
  };
  return FILM_GENRES[aliasMap[key] || "drama"];
}

export function buildCinematicImagePrompt({ description, genre = "drama", characterSheet = "" }) {
  const g = resolveFilmGenre(genre);
  const cleanDesc = String(description || "").trim();
  const cleanChar = String(characterSheet || "").trim();

  const parts = [
    `${g.label} film still, ${cleanDesc}`,
    cleanChar ? `Consistent character design: ${cleanChar}` : "",
    `Lighting: ${g.lighting}`,
    `Camera & composition: ${g.camera}`,
    "Rich detailed background, movie-grade color grading, 35mm cinema depth, crisp focal clarity, no text or watermarks in image",
    `Content style: ${g.safetyNote}`,
  ].filter(Boolean);

  return parts.join(". ");
}

function normalizeScene(raw, index) {
  const number = index + 1;
  const heading = String(raw?.heading || `SCENE ${number}`).trim().slice(0, 120);
  const durationSec = Math.max(3, Math.min(15, Number(raw?.durationSec ?? raw?.duration_sec) || 5));
  const narration = String(raw?.narration || "").trim().slice(0, 500);
  const visualPrompt = String(raw?.visualPrompt || raw?.visual_prompt || heading).trim().slice(0, 500);
  const cameraDirection = String(raw?.cameraDirection || raw?.camera_direction || "Medium cinema tracking shot")
    .trim()
    .slice(0, 180);

  return {
    number,
    heading,
    durationSec,
    narration,
    visualPrompt,
    cameraDirection,
  };
}

export async function developScreenplay({
  idea,
  genre = "drama",
  language = "en",
  videoFormat = "16:9",
  characterSheet = "",
  apiKey,
  model = "gemini-helium",
}) {
  if (!apiKey) {
    throw new ScriptServiceError(
      "GEMINI_API_KEY is not configured yet. Add your Gemini API key in Railway Variables to enable automatic screenplay development."
    );
  }

  const g = resolveFilmGenre(genre);
  const safeModel = String(model || "gemini-helium").trim();
  const langLabel = LANG_NAMES[language] ?? "English";

  const systemInstruction =
    `You are the Lead Screenwriter for GLOBAL AI STUDIO 2027. ` +
    `Develop a short cinematic film screenplay in ${langLabel} for the genre "${g.label}". ` +
    `Content rule: ${g.safetyNote}. Keep any action strictly fictional and non-graphic (PG-13). ` +
    `Write title, logline, scene headings, and spoken narration in ${langLabel}. ` +
    `Write characterSheet, visualPrompt, and cameraDirection in English so image/video models render accurately. ` +
    `Target aspect ratio: ${videoFormat}. ` +
    `Produce 3 to 5 cohesive scenes (each 4 to 8 seconds). Keep total narration concise and dramatic. ` +
    `Return ONLY valid JSON matching this schema: ` +
    `{"title": string, "logline": string, "characterSheet": string, "scenes": [{"number": number, "heading": string, "durationSec": number, "narration": string, "visualPrompt": string, "cameraDirection": string}]}`;

  const inputPrompt =
    `Story idea: ${String(idea || "").trim()}` +
    (characterSheet ? `\nExisting character notes: ${String(characterSheet).trim()}` : "");

  let data;
  try {
    const resp = await fetch(INTERACTIONS_URL, {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: safeModel,
        input: inputPrompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "json_object",
        },
        store: false,
      }),
      signal: AbortSignal.timeout(60_000),
    });

    if (!resp.ok) {
      let detail = "";
      try {
        const errJson = await resp.json();
        detail = String(errJson?.error?.message || "");
      } catch {
        detail = (await resp.text()).slice(0, 160);
      }
      throw new ScriptServiceError(`Gemini screenplay API failed (HTTP ${resp.status}). ${detail.slice(0, 140)}`.trim());
    }
    data = await resp.json();
  } catch (err) {
    if (err instanceof ScriptServiceError) throw err;
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      throw new ScriptServiceError("Screenplay generation timed out. Please retry with a shorter idea.");
    }
    throw new ScriptServiceError("Could not reach the Gemini API to develop the screenplay.");
  }

  const rawText = extractInteractionText(data);
  if (!rawText) {
    throw new ScriptServiceError("Gemini returned an empty screenplay response.");
  }

  // Strip optional markdown code fences if returned
  const jsonText = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new ScriptServiceError("Gemini returned malformed screenplay JSON. Please retry.");
  }

  const rawScenes = Array.isArray(parsed?.scenes) ? parsed.scenes.slice(0, 8) : [];
  if (rawScenes.length === 0) {
    throw new ScriptServiceError("Screenplay contained no scenes. Please retry.");
  }

  const scenes = rawScenes.map((s, idx) => normalizeScene(s, idx));
  return {
    title: String(parsed?.title || "Untitled Film").trim().slice(0, 100),
    logline: String(parsed?.logline || "").trim().slice(0, 400),
    characterSheet: String(parsed?.characterSheet || characterSheet || "").trim().slice(0, 1200),
    scenes,
  };
}

function formatSrtTime(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const millis = Math.round((safe - Math.floor(safe)) * 1000);
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  return `${pad(hours)}:${pad(mins)}:${pad(secs)},${pad(millis, 3)}`;
}

export function buildSrtSubtitles(scenes = []) {
  const list = Array.isArray(scenes) ? scenes : [];
  const blocks = [];
  let cursorSec = 0;

  for (let i = 0; i < list.length; i += 1) {
    const scene = list[i] || {};
    const duration = Math.max(3, Math.min(15, Number(scene.durationSec ?? scene.duration_sec) || 5));
    const start = cursorSec;
    const end = cursorSec + duration;
    const text = String(scene.narration || scene.heading || `Scene ${i + 1}`).trim();
    if (text) {
      blocks.push(
        `${blocks.length + 1}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${text}`
      );
    }
    cursorSec = end;
  }

  return blocks.length > 0 ? `${blocks.join("\n\n")}\n` : "";
}

export function formatScreenplayText(project = {}) {
  const g = resolveFilmGenre(project.genre);
  const lines = [
    "GLOBAL AI STUDIO 2027 — SCREENPLAY EXPORT",
    "=".repeat(44),
    `Title: ${project.title || "Untitled Film Project"}`,
    `Genre: ${g.label}`,
    `Aspect Ratio: ${project.video_format || "16:9"} | Quality: ${project.quality || "480p"}`,
    `Language: ${String(project.language || "en").toUpperCase()}`,
    "",
  ];

  if (project.story_idea) {
    lines.push("STORY IDEA", "-".repeat(20), String(project.story_idea).trim(), "");
  }
  if (project.character_sheet) {
    lines.push("CHARACTER & VISUAL CONTINUITY SHEET", "-".repeat(36), String(project.character_sheet).trim(), "");
  }

  const scenes = Array.isArray(project.scenes) ? project.scenes : [];
  if (scenes.length > 0) {
    lines.push("SCENES", "-".repeat(20));
    scenes.forEach((s, idx) => {
      const dur = Math.max(3, Math.min(15, Number(s.durationSec ?? s.duration_sec) || 5));
      lines.push(
        ``,
        `SCENE ${idx + 1} — ${String(s.heading || "Untitled Scene").toUpperCase()} (${dur}s)`,
        `Camera: ${s.cameraDirection || s.camera_direction || "Standard framing"}`,
        `Narration: ${s.narration || "(No narration)"}`,
        `Visual Prompt: ${s.visualPrompt || s.visual_prompt || ""}`
      );
    });
  } else if (project.screenplay) {
    lines.push("SCREENPLAY", "-".repeat(20), String(project.screenplay).trim());
  }

  lines.push("", "=".repeat(44), "Produced with GLOBAL AI STUDIO 2027");
  return `${lines.join("\n")}\n`;
}
