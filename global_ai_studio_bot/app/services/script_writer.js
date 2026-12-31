
const LANG_NAMES = {
  ti: "Tigrinya (ትግርኛ)",
  am: "Amharic (አማርኛ)",
  en: "English",
};

export class ScriptServiceError extends Error {
  constructor(message) {
    super(message);
    this.name = "ScriptServiceError";
  }
}

export async function generateScript(
  topic,
  language,
  genre,
  videoFormat,
  apiKey,
  model = "gemini-2.5-flash"
) {
  if (!apiKey) {
    throw new ScriptServiceError(
      "GEMINI_API_KEY is not configured. Add your Gemini API key."
    );
  }

  const langLabel = LANG_NAMES[language] || "English";

  const systemPrompt = [
    "You are a concise short-form video script writer for GLOBAL AI STUDIO.",
    `Write strictly in ${langLabel}.`,
    `Target genre: ${genre}.`,
    `Target aspect ratio: ${videoFormat}.`,
    "Keep the script to 3 short scenes (15-30 seconds total).",
    "For each scene include: Scene Title, Spoken Narration, and Visual Prompt.",
    "Keep total output under 260 words."
  ].join(" ");

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  let response;

  try {
    response = await fetch(`${url}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemPrompt }]
        },
        contents: [{
          parts: [{ text: String(topic || "").trim() }]
        }],
        generationConfig: {
          maxOutputTokens: 600
        }
      }),
      signal: AbortSignal.timeout(30000)
    });
  } catch (error) {
    throw new ScriptServiceError(
      "Could not reach the AI Script service. Please try again."
    );
  }

  if (!response.ok) {
    console.warn("Gemini API error status:", response.status);
    throw new ScriptServiceError(
      `AI Script service returned HTTP ${response.status}. Check your key or quota.`
    );
  }

  let data;

  try {
    data = await response.json();
  } catch {
    throw new ScriptServiceError(
      "AI Script service returned an invalid response."
    );
  }

  const candidates = data.candidates || [];

  if (!candidates.length) {
    throw new ScriptServiceError(
      "AI Script service returned no content for that prompt."
    );
  }

  const parts = candidates[0].content?.parts || [];
  const result = parts
    .map(part => part.text || "")
    .join("")
    .trim();

  if (!result) {
    throw new ScriptServiceError(
      "AI Script service returned an empty script."
    );
  }

  return result;
}
