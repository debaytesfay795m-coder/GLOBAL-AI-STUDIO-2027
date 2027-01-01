/** Lightweight offline language detection for Tigrinya, Amharic, and English. */

const ETHIOPIC_RE = /[\u1200-\u137F]/g;

const TIGRINYA_MARKERS = [
  "እዩ", "እያ", "እዮም", "እየ", "ኣሎ", "ኣለኹ", "ከመይ", "የቐንየልና", "ብደሓን", "ንኹሉ", "ክት", "እንቋዕ", "ስለምንታይ",
];

const AMHARIC_MARKERS = [
  "ነው", "ናት", "ናቸው", "ነኝ", "እንዴት", "እናመሰግናለን", "እንኳን", "ፈልግ", "ይፈልጋሉ", "ምንድነው", "በጣም", "እባክዎ",
];

export function detectLanguage(text, fallback = "en") {
  const cleaned = String(text || "").trim();
  if (!cleaned) return fallback;

  const ethiopicChars = (cleaned.match(ETHIOPIC_RE) || []).length;
  const totalAlpha = (cleaned.match(/\p{L}/gu) || []).length;
  if (totalAlpha === 0) return fallback;

  if (ethiopicChars / Math.max(1, totalAlpha) >= 0.2) {
    const tiScore = TIGRINYA_MARKERS.filter((w) => cleaned.includes(w)).length;
    const amScore = AMHARIC_MARKERS.filter((w) => cleaned.includes(w)).length;
    if (tiScore > amScore) return "ti";
    if (amScore > tiScore) return "am";
    return fallback === "ti" || fallback === "am" ? fallback : "am";
  }

  return "en";
}
