/** Automated unit tests for GLOBAL AI STUDIO Node.js core logic (offline). */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { FILM_GENRES, Settings, getEffectiveQuality } from "../app/config.js";
import { Database } from "../app/database.js";
import { tr } from "../app/i18n.js";
import {
  buildCinematicImagePrompt,
  buildSrtSubtitles,
  formatScreenplayText,
} from "../app/services/film_prompts.js";
import { detectLanguage } from "../app/services/language.js";
import { checkPromptSafety } from "../app/services/safety.js";
import { extractInteractionText } from "../app/services/script_writer.js";
import { validatePublicHttpsUrl } from "../app/services/video_provider.js";
import { resolveVoice } from "../app/services/voice_service.js";
import {
  assembleFilmProject,
  escapeDrawtext,
  ffmpegAvailable,
  renderTitleCardImage,
} from "../app/services/watermark.js";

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

test("sessions support create, verify, revoke, and revokeAll with hashed tokens", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gas-sess-"));
  try {
    const db = new Database(path.join(tmp, "test.db"), 3);
    db.ensureUser(2001, "Selam");

    const s1 = db.createSession(2001, 24);
    assert.ok(s1.token.length >= 32);
    const u = db.getSessionUser(s1.token);
    assert.equal(u.telegram_id, 2001);

    // Ensure raw token is NOT stored in SQLite (only SHA-256 hash)
    const rawCheck = db._db
      .prepare("SELECT token_hash FROM sessions WHERE token_hash = ?")
      .get(s1.token);
    assert.equal(rawCheck, undefined);

    assert.equal(db.revokeSession(s1.token), true);
    assert.equal(db.getSessionUser(s1.token), null);

    const s2 = db.createSession(2001, 24);
    const s3 = db.createSession(2001, 24);
    assert.equal(db.revokeAllUserSessions(2001), 2);
    assert.equal(db.getSessionUser(s2.token), null);
    assert.equal(db.getSessionUser(s3.token), null);

    // Expired session returns null
    const s4 = db.createSession(2001, -1);
    assert.equal(db.getSessionUser(s4.token), null);
    db.close();
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("projects CRUD enforces strict user ownership isolation and preferences persist", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gas-proj-"));
  try {
    const db = new Database(path.join(tmp, "test.db"), 3);
    db.ensureUser(3001, "Hana");
    db.ensureUser(3002, "Dawit");

    db.updateUserPref(3001, "subtitles_enabled", 0);
    db.updateUserPref(3001, "bg_audio_enabled", 1);
    db.updateUserPref(3001, "notifications_enabled", 0);
    const u1 = db.ensureUser(3001, "Hana");
    assert.equal(u1.subtitles_enabled, 0);
    assert.equal(u1.bg_audio_enabled, 1);
    assert.equal(u1.notifications_enabled, 0);

    const created = db.createProject(3001, {
      title: "Highland Echoes",
      story_idea: "A mystery unfolds in the mist.",
      genre: "mystery",
      video_format: "16:9",
      scenes: [{ number: 1, heading: "Mist Arrival", durationSec: 4, narration: "The fog lifts." }],
    });
    assert.equal(created.title, "Highland Echoes");
    assert.equal(created.scenes.length, 1);

    // Ownership isolation: user 3002 cannot read, update, or delete 3001's project
    assert.equal(db.getProject(3002, created.id), null);
    assert.equal(db.updateProject(3002, created.id, { title: "Hijack" }), null);
    assert.equal(db.deleteProject(3002, created.id), false);

    const updated = db.updateProject(3001, created.id, { title: "Highland Echoes II", status: "scripted" });
    assert.equal(updated.title, "Highland Echoes II");
    assert.equal(updated.status, "scripted");
    assert.equal(db.getAdminStats().total_projects, 1);

    assert.equal(db.deleteProject(3001, created.id), true);
    assert.equal(db.listProjects(3001).length, 0);
    db.close();
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("all 8 film genres, non-graphic action guardrail, prompts, SRT, and screenplay text export", () => {
  const keys = Object.keys(FILM_GENRES);
  assert.deepEqual(
    keys.sort(),
    ["action", "adventure", "documentary", "drama", "fantasy", "historical", "mystery", "scifi"]
  );
  assert.match(FILM_GENRES.action.safetyNote, /non-graphic/i);

  const imgPrompt = buildCinematicImagePrompt({
    description: "Hero leaps across sunlit rooftop",
    genre: "action",
    characterSheet: "Selam wearing cobalt jacket",
  });
  assert.match(imgPrompt, /Action film still/i);
  assert.match(imgPrompt, /Selam wearing cobalt jacket/);
  assert.match(imgPrompt, /non-graphic/i);

  const scenes = [
    { heading: "Dawn", durationSec: 4, narration: "Morning rises over Asmara." },
    { heading: "Departure", durationSec: 5, narration: "The journey begins." },
  ];
  const srt = buildSrtSubtitles(scenes);
  assert.match(srt, /00:00:00,000 --> 00:00:04,000/);
  assert.match(srt, /00:00:04,000 --> 00:00:09,000/);
  assert.match(srt, /Morning rises over Asmara\./);

  const txt = formatScreenplayText({
    title: "Test Film",
    genre: "scifi",
    video_format: "16:9",
    story_idea: "Explorers find a signal.",
    scenes,
  });
  assert.match(txt, /GLOBAL AI STUDIO 2027/);
  assert.match(txt, /Science Fiction/);
  assert.match(txt, /SCENE 2 — DEPARTURE/);
});

test("FFmpeg assembleFilmProject builds real multi-scene MP4 with watermark and ambient audio", async () => {
  if (!ffmpegAvailable()) return;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gas-film-"));
  try {
    const outPath = path.join(tmp, "assembled.mp4");
    const srtPath = path.join(tmp, "subs.srt");
    const scenes = [
      { heading: "Opening", durationSec: 3, narration: "First scene narration.", genre: "drama" },
      { heading: "Finale", durationSec: 3, narration: "Second scene closing.", genre: "scifi" },
    ];
    fs.writeFileSync(srtPath, buildSrtSubtitles(scenes), "utf8");

    const res = await assembleFilmProject({
      scenes,
      outputPath: outPath,
      workDir: path.join(tmp, "work"),
      videoFormat: "16:9",
      watermarkText: "GLOBAL AI STUDIO 2027",
      includeWatermark: true,
      subtitlesPath: srtPath,
      bgAudioEnabled: true,
    });
    assert.equal(res.sceneCount, 2);
    assert.equal(res.durationSec, 6);
    assert.equal(res.bgAudioMixed, true);
    assert.equal(fs.existsSync(outPath), true);
    assert.ok(fs.statSync(outPath).size > 5000);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

