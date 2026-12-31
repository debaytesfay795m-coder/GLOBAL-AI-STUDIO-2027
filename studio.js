/** Stage 2 handlers: Text-to-Video, Image-to-Video, AI Image, Script Writer, Voice, Movie Maker. */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { InputFile } from "grammy";
import { PLANS } from "../config.js";
import { tr } from "../i18n.js";
import { backKeyboard, mainMenuKeyboard } from "../keyboards.js";
import { ImageServiceError, generateImage } from "../services/image_generator.js";
import { detectLanguage } from "../services/language.js";
import { createMiniMovie } from "../services/movie_maker.js";
import { checkPromptSafety } from "../services/safety.js";
import { ScriptServiceError, generateScript } from "../services/script_writer.js";
import { VideoServiceError, generateVideo } from "../services/video_provider.js";
import { synthesizeVoice } from "../services/voice_service.js";

const PROMPT_KEY_MAP = Object.freeze({
  text_to_video: "prompt_text_video",
  image_to_video: "prompt_image_video",
  image_gen: "prompt_image_gen",
  script_writer: "prompt_script",
  voice_gen: "prompt_voice",
  movie_maker: "prompt_movie",
});

function cleanupFiles(paths) {
  for (const p of paths) {
    if (p) {
      try {
        fs.rmSync(p, { force: true });
      } catch {
        // ignore cleanup errors
      }
    }
  }
}

export async function handleServiceCallback(ctx, { db, userState }) {
  const query = ctx.callbackQuery;
  if (!query || !ctx.from) return;
  await ctx.answerCallbackQuery();

  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  const lang = user.language;
  if (user.is_banned) {
    await ctx.editMessageText(tr(lang, "banned"));
    return;
  }

  const service = String(query.data || "").split(":")[1] || "text_to_video";
  userState.set(ctx.from.id, service);
  await ctx.editMessageText(tr(lang, PROMPT_KEY_MAP[service] ?? "prompt_text_video"), {
    reply_markup: backKeyboard(lang),
  });
}

async function editStatus(ctx, statusMsg, text, replyMarkup) {
  const opts = replyMarkup ? { reply_markup: replyMarkup } : undefined;
  await ctx.api.editMessageText(ctx.chat.id, statusMsg.message_id, text, opts);
}

async function deleteStatus(ctx, statusMsg) {
  try {
    await ctx.api.deleteMessage(ctx.chat.id, statusMsg.message_id);
  } catch {
    // ignore if already deleted
  }
}

export async function handleTextMessage(ctx, { settings, db, userState }) {
  if (!ctx.from || !ctx.message?.text || !ctx.chat) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  if (user.is_banned) {
    await ctx.reply(tr(user.language, "banned"));
    return;
  }

  if (!db.checkRateLimit(ctx.from.id, settings.maxRequestsPerMinute)) {
    await ctx.reply(tr(user.language, "rate_limited"));
    return;
  }

  const text = ctx.message.text.trim();
  const detectedLang = detectLanguage(text, user.language);
  if (detectedLang !== user.language) {
    db.updateUserPref(ctx.from.id, "language", detectedLang);
    user.language = detectedLang;
  }
  const lang = user.language;

  const action = userState.get(ctx.from.id);
  if (action === "feedback") {
    db.addFeedback(ctx.from.id, text);
    userState.delete(ctx.from.id);
    await ctx.reply(tr(lang, "feedback_saved"), {
      reply_markup: mainMenuKeyboard(lang, settings.miniappUrl),
    });
    return;
  }

  if (!action) {
    await ctx.reply(tr(lang, "welcome"), {
      reply_markup: mainMenuKeyboard(lang, settings.miniappUrl),
    });
    return;
  }

  const mod = checkPromptSafety(text, settings.maxPromptLength);
  if (!mod.allowed) {
    db.logModeration(ctx.from.id, text, mod.reason);
    await ctx.reply(tr(lang, "unsafe_prompt", { reason: mod.reason }));
    return;
  }

  const plan = PLANS[user.plan] ?? PLANS.free;
  const [allowed, used] = db.consumeDailyCredit(ctx.from.id, plan.daily_credits);
  if (!allowed) {
    await ctx.reply(tr(lang, "quota_exceeded", { used, limit: plan.daily_credits }), {
      reply_markup: backKeyboard(lang),
    });
    return;
  }

  const statusMsg = await ctx.reply(tr(lang, "progress_safety"));
  const tempFiles = [];
  let refunded = false;
  const refundOnce = () => {
    if (!refunded) {
      db.refundDailyCredit(ctx.from.id);
      refunded = true;
    }
  };

  try {
    if (action === "image_gen") {
      await editStatus(ctx, statusMsg, tr(lang, "progress_render"));
      let imgRes;
      try {
        imgRes = await generateImage({
          prompt: text,
          aspectRatio: user.preferred_format,
          settings,
        });
      } catch (err) {
        if (err instanceof ImageServiceError) {
          refundOnce();
          await editStatus(ctx, statusMsg, err.message, backKeyboard(lang));
          return;
        }
        throw err;
      }
      tempFiles.push(imgRes.imagePath);
      await editStatus(ctx, statusMsg, tr(lang, "progress_upload"));
      const caption = `${settings.brandWatermark} | ${imgRes.notice}`.slice(0, 1024);
      const sent = await ctx.replyWithPhoto(new InputFile(imgRes.imagePath), { caption });
      const fileId = sent.photo?.at(-1)?.file_id || "";
      db.addCreation(
        ctx.from.id,
        "image_gen",
        text,
        lang,
        user.preferred_format,
        "1K",
        user.preferred_genre,
        fileId,
        "",
        settings.maxHistoryPerUser
      );
      await deleteStatus(ctx, statusMsg);
    } else if (action === "script_writer") {
      await editStatus(ctx, statusMsg, tr(lang, "progress_script"));
      let script;
      try {
        script = await generateScript({
          topic: text,
          language: lang,
          genre: user.preferred_genre,
          videoFormat: user.preferred_format,
          apiKey: settings.geminiApiKey,
          model: settings.geminiModel,
        });
      } catch (err) {
        if (err instanceof ScriptServiceError) {
          refundOnce();
          await editStatus(ctx, statusMsg, err.message, backKeyboard(lang));
          return;
        }
        throw err;
      }
      db.addCreation(
        ctx.from.id,
        "script_writer",
        text,
        lang,
        user.preferred_format,
        user.preferred_quality,
        user.preferred_genre,
        "",
        script,
        settings.maxHistoryPerUser
      );
      await editStatus(
        ctx,
        statusMsg,
        script.slice(0, 3900),
        mainMenuKeyboard(lang, settings.miniappUrl)
      );
    } else if (action === "voice_gen") {
      await editStatus(ctx, statusMsg, tr(lang, "progress_render"));
      let voiceRes;
      try {
        voiceRes = await synthesizeVoice({
          text,
          language: lang,
          gender: user.preferred_voice,
          outputDir: settings.tempMediaDir,
        });
      } catch (err) {
        refundOnce();
        await editStatus(
          ctx,
          statusMsg,
          `Voice generation failed: ${err?.message || "unknown error"}`,
          backKeyboard(lang)
        );
        return;
      }
      tempFiles.push(voiceRes.audioPath);
      await editStatus(ctx, statusMsg, tr(lang, "progress_upload"));
      let caption = `${settings.brandWatermark} | Voice: ${voiceRes.voiceName}`;
      if (voiceRes.disclosure) caption += `\n\n${voiceRes.disclosure}`;
      const sent = await ctx.replyWithAudio(new InputFile(voiceRes.audioPath), {
        caption: caption.slice(0, 1024),
      });
      db.addCreation(
        ctx.from.id,
        "voice_gen",
        text,
        lang,
        user.preferred_format,
        user.preferred_quality,
        user.preferred_genre,
        sent.audio?.file_id || "",
        "",
        settings.maxHistoryPerUser
      );
      await deleteStatus(ctx, statusMsg);
    } else if (action === "movie_maker") {
      await editStatus(ctx, statusMsg, tr(lang, "progress_script"));
      let movie;
      try {
        movie = await createMiniMovie({
          idea: text,
          language: lang,
          genre: user.preferred_genre,
          videoFormat: user.preferred_format,
          quality: user.preferred_quality,
          voiceGender: user.preferred_voice,
          planKey: user.plan,
          settings,
          includeWatermark: plan.watermark_required,
        });
      } catch (err) {
        refundOnce();
        await editStatus(
          ctx,
          statusMsg,
          err instanceof Error ? err.message : "Movie creation failed.",
          backKeyboard(lang)
        );
        return;
      }
      tempFiles.push(movie.video.videoPath, movie.audioPath);
      await editStatus(ctx, statusMsg, tr(lang, "progress_upload"));
      let caption = `${settings.brandWatermark} | Mini Movie (${user.preferred_format}, ${movie.video.actualQuality})`;
      if (movie.video.notice) caption += `\n${movie.video.notice}`;
      const sent = await ctx.replyWithVideo(new InputFile(movie.video.videoPath), {
        caption: caption.slice(0, 1024),
      });
      db.addCreation(
        ctx.from.id,
        "movie_maker",
        text,
        lang,
        user.preferred_format,
        movie.video.actualQuality,
        user.preferred_genre,
        sent.video?.file_id || "",
        movie.script,
        settings.maxHistoryPerUser
      );
      let scriptOut = movie.script;
      if (movie.scriptNotice) scriptOut = `⚠️ ${movie.scriptNotice}\n\n${scriptOut}`;
      await editStatus(
        ctx,
        statusMsg,
        scriptOut.slice(0, 3900),
        mainMenuKeyboard(lang, settings.miniappUrl)
      );
    } else {
      // text_to_video default
      await editStatus(ctx, statusMsg, tr(lang, "progress_render"));
      let res;
      try {
        res = await generateVideo({
          prompt: text,
          videoFormat: user.preferred_format,
          requestedQuality: user.preferred_quality,
          genre: user.preferred_genre,
          planKey: user.plan,
          settings,
          includeWatermark: plan.watermark_required,
        });
      } catch (err) {
        refundOnce();
        if (err instanceof VideoServiceError || err instanceof Error) {
          await editStatus(ctx, statusMsg, err.message, backKeyboard(lang));
          return;
        }
        throw err;
      }
      tempFiles.push(res.videoPath);
      await editStatus(ctx, statusMsg, tr(lang, "progress_upload"));
      let caption = `${settings.brandWatermark} | ${user.preferred_format} | ${res.actualQuality}`;
      if (res.notice) caption += `\n${res.notice}`;
      const sent = await ctx.replyWithVideo(new InputFile(res.videoPath), {
        caption: caption.slice(0, 1024),
      });
      db.addCreation(
        ctx.from.id,
        "text_to_video",
        text,
        lang,
        user.preferred_format,
        res.actualQuality,
        user.preferred_genre,
        sent.video?.file_id || "",
        "",
        settings.maxHistoryPerUser
      );
      await deleteStatus(ctx, statusMsg);
    }
  } finally {
    userState.delete(ctx.from.id);
    cleanupFiles(tempFiles);
  }
}

export async function handlePhotoMessage(ctx, { settings, db }) {
  if (!ctx.from || !ctx.message?.photo?.length || !ctx.chat) return;
  const user = db.ensureUser(ctx.from.id, ctx.from.first_name || "");
  const lang = user.language;
  if (user.is_banned) {
    await ctx.reply(tr(lang, "banned"));
    return;
  }

  const caption = String(ctx.message.caption || "Animated image scene").trim();
  const mod = checkPromptSafety(caption, settings.maxPromptLength);
  if (!mod.allowed) {
    db.logModeration(ctx.from.id, caption, mod.reason);
    await ctx.reply(tr(lang, "unsafe_prompt", { reason: mod.reason }));
    return;
  }

  const plan = PLANS[user.plan] ?? PLANS.free;
  const [allowed, used] = db.consumeDailyCredit(ctx.from.id, plan.daily_credits);
  if (!allowed) {
    await ctx.reply(tr(lang, "quota_exceeded", { used, limit: plan.daily_credits }));
    return;
  }

  const statusMsg = await ctx.reply(tr(lang, "progress_render"));
  settings.ensureDirs();
  const photoPath = path.join(
    settings.tempMediaDir,
    `img_${crypto.randomBytes(5).toString("hex")}.jpg`
  );
  let videoPath = null;

  try {
    const file = await ctx.getFile();
    if (!file.file_path) throw new Error("Telegram did not provide a downloadable photo path.");
    const downloadUrl = `https://api.telegram.org/file/bot${settings.telegramBotToken}/${file.file_path}`;
    const resp = await fetch(downloadUrl, { signal: AbortSignal.timeout(30_000) });
    if (!resp.ok) throw new Error(`Photo download failed (HTTP ${resp.status}).`);
    fs.writeFileSync(photoPath, Buffer.from(await resp.arrayBuffer()));

    let res;
    try {
      res = await generateVideo({
        prompt: caption,
        videoFormat: user.preferred_format,
        requestedQuality: user.preferred_quality,
        genre: user.preferred_genre,
        planKey: user.plan,
        settings,
        sourceImage: photoPath,
        includeWatermark: plan.watermark_required,
      });
    } catch (err) {
      db.refundDailyCredit(ctx.from.id);
      await editStatus(
        ctx,
        statusMsg,
        err instanceof Error ? err.message : "Image-to-Video failed.",
        backKeyboard(lang)
      );
      return;
    }

    videoPath = res.videoPath;
    await editStatus(ctx, statusMsg, tr(lang, "progress_upload"));
    let replyCaption = `${settings.brandWatermark} | Image-to-Video (${user.preferred_format}, ${res.actualQuality})`;
    if (res.notice) replyCaption += `\n${res.notice}`;
    const sent = await ctx.replyWithVideo(new InputFile(videoPath), {
      caption: replyCaption.slice(0, 1024),
    });
    db.addCreation(
      ctx.from.id,
      "image_to_video",
      caption,
      lang,
      user.preferred_format,
      res.actualQuality,
      user.preferred_genre,
      sent.video?.file_id || "",
      "",
      settings.maxHistoryPerUser
    );
    await deleteStatus(ctx, statusMsg);
  } catch {
    db.refundDailyCredit(ctx.from.id);
    await editStatus(ctx, statusMsg, "Could not process uploaded photo. Please retry.", backKeyboard(lang));
  } finally {
    cleanupFiles([photoPath, videoPath]);
  }
}
