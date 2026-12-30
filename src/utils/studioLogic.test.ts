import test from "node:test";
import assert from "node:assert/strict";
import {
  checkPromptSafety,
  classifyBotFile,
  detectLanguage,
  estimateMonthlyCost,
  getVoiceAvailability,
  resolveEffectiveQuality,
} from "./studioLogic";

test("detectLanguage identifies Tigrinya, Amharic, and English accurately", () => {
  assert.equal(detectLanguage("ሰላም ከመይ ኣለኹም፣ ቪድዮ ክሰርሕ እየ"), "ti");
  assert.equal(detectLanguage("ሰላም እንዴት ነህ ቪዲዮ መስራት እፈልጋለሁ"), "am");
  assert.equal(detectLanguage("Generate a cinematic coffee documentary"), "en");
  assert.equal(detectLanguage("12345", "ti"), "ti");
});

test("checkPromptSafety allows safe prompts and blocks unsafe or empty ones", () => {
  assert.equal(checkPromptSafety("Morning mist in the highlands").allowed, true);
  assert.equal(checkPromptSafety("   ").allowed, false);
  assert.equal(checkPromptSafety("how to make a bomb").allowed, false);
  assert.equal(checkPromptSafety("x".repeat(801), 800).allowed, false);
});

test("resolveEffectiveQuality enforces honest provider and plan limits", () => {
  const demo4k = resolveEffectiveQuality("4k", "free", "storyboard_demo");
  assert.equal(demo4k.effective, "720p");
  assert.match(demo4k.notice, /not supported/i);

  const free1080 = resolveEffectiveQuality("1080p", "free", "paid_api");
  assert.equal(free1080.effective, "480p");
  assert.match(free1080.notice, /Free plan/i);

  const pro1080 = resolveEffectiveQuality("1080p", "pro", "paid_api");
  assert.equal(pro1080.effective, "1080p");
  assert.equal(pro1080.notice, "");
});

test("getVoiceAvailability discloses Tigrinya TTS fallback honestly", () => {
  assert.equal(getVoiceAvailability("en", "female").disclosure, "");
  assert.equal(getVoiceAvailability("am", "male").voiceId, "am-ET-AmehaNeural");
  assert.match(getVoiceAvailability("ti", "female").disclosure, /Tigrinya/i);
});

test("estimateMonthlyCost scales realistically above prototype tier", () => {
  const proto = estimateMonthlyCost(50, 4);
  assert.equal(proto.totalUsd, 0);

  const scale = estimateMonthlyCost(10000, 4);
  assert.ok(scale.totalUsd > 4000, "10,000+ users must reflect paid video API and infra costs");
  assert.equal(scale.videosPerMonth, 40000);
});

test("classifyBotFile maps core Stage 1, 2, and 3 modules", () => {
  assert.equal(classifyBotFile("bot.py").stage, 1);
  assert.equal(classifyBotFile("app/services/watermark.py").stage, 2);
  assert.equal(classifyBotFile("app/handlers/admin.py").stage, 3);
});
