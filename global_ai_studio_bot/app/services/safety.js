/** Basic content safety moderation applied before calling any AI/media service. */

const BLOCKED_PATTERNS = [
  [/\b(csam|child\s+sexual|underage\s+nude)\b/i, "Child safety violation"],
  [/\b(suicide\s+instructions|how\s+to\s+kill\s+myself|self[\s-]harm\s+guide)\b/i, "Self-harm content"],
  [/\b(make\s+a\s+bomb|build\s+explosives|ricin\s+recipe)\b/i, "Dangerous weapons instruction"],
  [/\b(deepfake\s+porn|non[\s-]consensual\s+nude|revenge\s+porn)\b/i, "Non-consensual explicit media"],
  [/\b(steal\s+passwords|phishing\s+page\s+code|malware\s+dropper)\b/i, "Cyber abuse instruction"],
];

export function checkPromptSafety(prompt, maxLength = 800) {
  const cleaned = String(prompt || "").trim();
  if (!cleaned) {
    return { allowed: false, reason: "Prompt cannot be empty." };
  }
  if (cleaned.length > maxLength) {
    return { allowed: false, reason: `Prompt is too long (max ${maxLength} characters).` };
  }
  for (const [pattern, reason] of BLOCKED_PATTERNS) {
    if (pattern.test(cleaned)) {
      return { allowed: false, reason };
    }
  }
  return { allowed: true, reason: "" };
}
