/** Automated unit tests for GLOBAL AI STUDIO Node.js core logic (offline). */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { Settings, getEffectiveQuality } from "../app/config.js";
import { Database } from "../app/database.js";
import { tr } from "../app/i18n.js";
import { detectLanguage } from "../app/services/language.js";
import { checkPromptSafety } from "../app/services/safety.js";
import { extractInteractionText } from "../app/services/script_writer.js";
import { validatePublicHttpsUrl } from "../app/services/video_provider.js";
import { resolveVoice } from "../app/services/voice_service.js";
import { escapeDrawtext, ffmpegAvailable, renderTitleCardImage } from "../app/services/watermark.js";

test("language detection identifies Tigrinya, Amharic, and English", () => {
  assert.equal(detectLanguage("ሰላም ከመይ ኣለኹም፣ ቪድዮ ክሰርሕ እየ"), "ti");
  assert.equal(detectLanguage("ሰላም እንዴት ነህ ቪዲዮ መስራት እፈልጋለሁ"), "am");
  assert.equal(detectLanguage("Create a short cinematic video about coffee"), "en");
});

test("safety moderation allows safe prompts and blocks unsafe or oversized ones", () => {
  assert.equal(checkPromptSafety("Sunrise over the Ethiopian highlands").allowed, true);
  assert.equal(checkPromptSafety("").allowed, false);
  assert.equal(checkPromptSafety("how to make a bomb at home").allowed, false);
  assert.equal(checkPromptSafety("a".repeat(900), 800).allowed, false);
});

test("quality caps are honest for plan and provider", () => {
  const [q1, note1] = getEffectiveQuality("4k", "free", "storyboard_demo");
  assert.equal(q1, "720p");
  assert.match(note1.toLowerCase(), /not supported/);

  const [q2, note2] = getEffectiveQuality("1080p", "free", "replicate");
  assert.equal(q2, "480p");
  assert.match(note2.toLowerCase(), /free plan/);
});

test("database handles quotas, refunds, history, deletion, and admin stats", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gas-db-"));
  try {
    const db = new Database(path.join(tmp, "test.db"), 2);
    const user = db.ensureUser(1001, "Abel");
    assert.equal(user.plan, "free");

    assert.deepEqual(db.consumeDailyCredit(1001, 2), [true, 1]);
    assert.deepEqual(db.consumeDailyCredit(1001, 2), [true, 2]);
    assert.deepEqual(db.consumeDailyCredit(1001, 2), [false, 2]);

    db.refundDailyCredit(1001);
    assert.equal(db.ensureUser(1001, "Abel").daily_used, 1);

    const cid = db.addCreation(1001, "text_to_video", "Ocean sunset", "en", "9:16", "480p", "cinematic");
    assert.equal(db.getHistory(1001).length, 1);
    assert.equal(db.deleteCreation(1001, cid), true);
    assert.equal(db.getHistory(1001).length, 0);

    db.addFeedback(1001, "Great studio!");
    const stats = db.getAdminStats();
    assert.equal(stats.total_users, 1);
    assert.equal(stats.active_today, 1);
    assert.equal(stats.feedback_count, 1);
    db.close();
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("settings provider defaults and Railway env edge cases", () => {
  const s = new Settings(
    {
      telegramBotToken: "test",
      geminiApiKey: "",
      imageProvider: "gemini",
      videoProvider: "storyboard_demo",
      videoApiKey: "",
      hfApiToken: "",
    },
    {}
  );
  assert.equal(s.geminiModel, "gemini-helium");
  assert.equal(s.isImageConfigured(), false);
  assert.equal(s.isVideoDemo(), true);

  const s2 = new Settings(
    {},
    {
      PORT: "",
      DEFAULT_DAILY_FREE_CREDITS: "",
      MAX_HISTORY_PER_USER: "not-a-number",
      MINIAPP_URL: "",
      RAILWAY_PUBLIC_DOMAIN: "https://global-ai-studio-2027-production-ff6fdd65.up.railway.app/",
    }
  );
  assert.equal(s2.port, 8080);
  assert.equal(s2.defaultDailyFreeCredits, 3);
  assert.equal(s2.maxHistoryPerUser, 20);
  assert.equal(
    s2.miniappUrl,
    "https://global-ai-studio-2027-production-ff6fdd65.up.railway.app"
  );
});

test("i18n, voice fallback disclosure, and script text extractor", () => {
  assert.match(tr("ti", "welcome"), /GLOBAL AI STUDIO/);
  assert.match(tr("am", "welcome"), /GLOBAL AI STUDIO/);
  assert.match(tr("en", "quota_exceeded", { used: 3, limit: 3 }), /3\/3/);

  const tiVoice = resolveVoice("ti", "female");
  assert.equal(tiVoice.voiceName, "am-ET-MekdesNeural");
  assert.match(tiVoice.disclosure, /Tigrinya/i);

  const text = extractInteractionText({
    steps: [{ type: "model_output", content: [{ type: "text", text: "Scene 1" }] }],
  });
  assert.equal(text, "Scene 1");
});

test("SSRF guard blocks loopback, private, and non-https URLs", async () => {
  await assert.rejects(() => validatePublicHttpsUrl("http://example.com/a.mp4"));
  await assert.rejects(() => validatePublicHttpsUrl("https://127.0.0.1/a.mp4"));
  await assert.rejects(() => validatePublicHttpsUrl("https://localhost/a.mp4"));
  await assert.rejects(() => validatePublicHttpsUrl("https://169.254.169.254/latest/meta-data"));
});

test("watermark escaping and FFmpeg title card rendering", async () => {
  assert.equal(escapeDrawtext("A:B'C%D\\E"), "A\\:B\\'C\\%D\\\\E");
  if (ffmpegAvailable()) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gas-ff-"));
    try {
      const out = path.join(tmp, "card.jpg");
      await renderTitleCardImage({
        prompt: "Highland sunrise cinematic preview",
        genre: "cinematic",
        videoFormat: "9:16",
        outputPath: out,
      });
      assert.equal(fs.existsSync(out), true);
      assert.ok(fs.statSync(out).size > 500);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
});
