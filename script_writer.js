/** AI Script Writer powered by the Gemini Interactions API (gemini-helium). */

export const LANG_NAMES = Object.freeze({
  ti: "Tigrinya (ትግርኛ)",
  am: "Amharic (አማርኛ)",
  en: "English",
});

export const INTERACTIONS_URL =
  "https://generativelanguage.googleapis.com/v1beta/interactions";

export class ScriptServiceError extends Error {
  constructor(message) {
    super(message);
    this.name = "ScriptServiceError";
  }
}

export function extractInteractionText(data = {}) {
  if (typeof data.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }

  const chunks = [];
  for (const step of data.steps || []) {
    if (!step || typeof step !== "object" || step.type !== "model_output") continue;
    for (const block of step.content || []) {
      if (block && typeof block === "object" && block.type === "text" && typeof block.text === "string") {
        chunks.push(block.text);
      }
    }
  }
  if (chunks.length > 0) {
    return chunks.join("").trim();
  }

  for (const cand of data.candidates || []) {
    for (const part of cand?.content?.parts || []) {
      if (typeof part?.text === "string" && part.text) {
        chunks.push(part.text);
      }
    }
  }
  return chunks.join("").trim();
}

function formatHttpError(status, detail, model) {
  if (status === 401 || status === 403) {
    return `GEMINI_API_KEY was rejected (HTTP ${status}). Verify the key in Railway Variables.`;
  }
  if (status === 404) {
    return `Script model '${model}' was not found (HTTP 404). Set GEMINI_MODEL=gemini-helium in Railway Variables.`;
  }
  if (status === 429) {
    return "Gemini API quota reached (HTTP 429). Wait a minute or enable billing on your GEMINI_API_KEY.";
  }
  if (status === 400) {
    return `Gemini API rejected the request (HTTP 400). ${String(detail || "").slice(0, 140)}`.trim();
  }
  return `AI Script service returned HTTP ${status}. ${String(detail || "").slice(0, 120)}`.trim();
}

export async function generateScript({
  topic,
  language,
  genre,
  videoFormat,
  apiKey,
  model = "gemini-helium",
}) {
  if (!apiKey) {
    throw new ScriptServiceError(
      "GEMINI_API_KEY is not configured yet. Add your Gemini API key in Railway Variables " +
        "to enable live AI Script Writer responses."
    );
  }

  const safeModel = String(model || "gemini-helium").trim();
  const langLabel = LANG_NAMES[language] ?? "English";
  const systemPrompt =
    `You are the AI Script Writer for GLOBAL AI STUDIO. ` +
    `Write the title, hook, scene headings, and spoken narration strictly in ${langLabel}. ` +
    `Write visual prompts in English so video and image models understand them accurately. ` +
    `Target genre: ${genre}. Target aspect ratio: ${videoFormat}. ` +
    `Write exactly 3 short scenes (15-25 seconds total). ` +
    `For each scene clearly format: Scene #, Heading, Narration, Visual Prompt. ` +
    `Keep total output concise (under 240 words) so it reads cleanly on Android.`;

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
        input: `Write a short video script for this topic: ${String(topic || "").trim()}`,
        system_instruction: systemPrompt,
        generation_config: { thinking_level: "low" },
        store: false,
      }),
      signal: AbortSignal.timeout(45_000),
    });

    if (!resp.ok) {
      let detail = "";
      try {
        const errJson = await resp.json();
        detail = String(errJson?.error?.message || "");
      } catch {
        detail = (await resp.text()).slice(0, 160);
      }
      console.warn(`Gemini Interactions API error status=${resp.status} model=${safeModel}`);
      throw new ScriptServiceError(formatHttpError(resp.status, detail, safeModel));
    }
    data = await resp.json();
  } catch (err) {
    if (err instanceof ScriptServiceError) throw err;
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      throw new ScriptServiceError("Script Writer timed out. Please try a shorter prompt or retry.");
    }
    throw new ScriptServiceError("Could not reach the Gemini API. Please check connection and retry.");
  }

  const text = extractInteractionText(data);
  if (!text) {
    throw new ScriptServiceError(
      `Gemini returned an empty script (status: ${data?.status ?? "unknown"}). Please try again.`
    );
  }
  return text;
}
