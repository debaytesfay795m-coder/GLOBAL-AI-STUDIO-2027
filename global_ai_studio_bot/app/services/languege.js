
const ETHIOPIC_RE = /[\u1200-\u137F]/g;

const TIGRINYA_MARKERS = [
  "እዩ", "እያ", "እዮም", "እየ", "ኣሎ", "ኣለኹ",
  "ከመይ", "የቐንየልና", "ብደሓን", "ንኹሉ",
  "ክት", "እንቋዕ", "ስለምንታይ"
];

const AMHARIC_MARKERS = [
  "ነው", "ናት", "ናቸው", "ነኝ", "እንዴት",
  "እናመሰግናለን", "እንኳን", "ፈልግ",
  "ይፈልጋሉ", "ምንድነው", "በጣም", "እባክዎ"
];

export function detectLanguage(text, fallback = "en") {
  if (!text || !text.trim()) {
    return fallback;
  }

  const ethiopicChars = (text.match(ETHIOPIC_RE) || []).length;
  const totalAlpha = [...text].filter(ch => /\p{L}/u.test(ch)).length;

  if (totalAlpha === 0) {
    return fallback;
  }

  if (ethiopicChars / Math.max(1, totalAlpha) >= 0.2) {
    const tiScore = TIGRINYA_MARKERS.filter(word =>
      text.includes(word)
    ).length;

    const amScore = AMHARIC_MARKERS.filter(word =>
      text.includes(word)
    ).length;

    if (tiScore > amScore) return "ti";
    if (amScore > tiScore) return "am";

    return ["ti", "am"].includes(fallback) ? fallback : "am";
  }

  return "en";
}
