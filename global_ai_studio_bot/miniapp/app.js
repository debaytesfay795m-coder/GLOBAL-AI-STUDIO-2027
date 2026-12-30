/* GLOBAL AI STUDIO — Telegram Mini App Client (Android-first) */
(() => {
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;

  if (tg) {
    tg.ready();
    tg.expand();
    if (tg.colorScheme === "light") {
      document.body.classList.add("light-theme");
    }
    tg.onEvent("themeChanged", () => {
      document.body.classList.toggle("light-theme", tg.colorScheme === "light");
    });
  }

  const I18N = {
    en: {
      tv_title: "Text-to-Video",
      iv_title: "Image-to-Video",
      sc_title: "AI Script Writer",
      vo_title: "AI Voice Generator",
      vo_desc:
        "Real MP3 speech via edge-tts for English & Amharic (Male/Female). Tigrinya currently falls back to Amharic voice with a notice.",
      mv_title: "AI Movie Maker",
      mv_desc:
        "Combines a 3-scene script, voice narration, and watermarked storyboard MP4 preview in one run.",
      st_title: "Language Settings",
      st_desc: "Your choices sync directly with @GlobalAIStudio2027Bot on Railway.",
      prompt_label: "Scene Description",
      photo_label: "Choose Photo",
      caption_label: "Motion / Scene Note",
      topic_label: "Video Topic or Idea",
      voice_text_label: "Text to Speak (max 600 chars)",
      voice_gender_label: "Voice Gender",
      story_label: "Story Idea",
      lang_label: "Language",
      format_label: "Format",
      quality_label: "Quality",
      genre_label: "Genre",
      tv_cta: "Generate Preview Video",
      iv_cta: "Animate Preview Video",
      sc_cta: "Write Script",
      vo_cta: "Generate Voice MP3",
      mv_cta: "Create Mini Movie Preview",
      save_cta: "Save Settings",
      payments_note:
        "Payments (Telebirr, Bank of Abyssinia, CBE) are not enabled yet during this prototype stage.",
      nav_tv: "Video",
      nav_iv: "Image",
      nav_sc: "Script",
      nav_vo: "Voice",
      nav_mv: "Movie",
      nav_st: "Lang",
      saved_ok: "Settings saved to your Telegram profile.",
      working: "Working... please wait",
    },
    ti: {
      tv_title: "ካብ ጽሑፍ ቪድዮ",
      iv_title: "ካብ ስእሊ ቪድዮ",
      sc_title: "AI ጸሓፊ ስክሪፕት",
      vo_title: "AI ድምጺ",
      vo_desc:
        "ብ edge-tts ናይ እንግሊዝኛን ኣማርኛን ድምጺ MP3 ይፈጥር (ኣንስተይቲ/ተባዕታይ)። ንትግርኛ ግን ክሳብ ሕጂ ብኣማርኛ fallback እዩ።",
      mv_title: "AI ፊልም",
      mv_desc: "ስክሪፕት፣ ድምጽን ምስ GLOBAL AI STUDIO ማርክ ዝተሰርሐ storyboard MP4 ቅድመ-ዕይታን የዋህድ።",
      st_title: "ቋንቋን ቅንብራትን",
      st_desc: "ቅንብራትኩም ምስ @GlobalAIStudio2027Bot ኣብ Railway ብቐጥታ ይዛመድ።",
      prompt_label: "መግለጺ ትርኢት",
      photo_label: "ስእሊ ምረጹ",
      caption_label: "መግለጺ ምንቅስቓስ",
      topic_label: "ኣርእስቲ ወይ ሓሳብ",
      voice_text_label: "ናብ ድምጺ ዝቕየር ጽሑፍ (ክሳብ 600 ፊደላት)",
      voice_gender_label: "ዓይነት ድምጺ",
      story_label: "ናይ ዛንታ ሓሳብ",
      lang_label: "ቋንቋ",
      format_label: "ቅርጺ",
      quality_label: "ጽሬት",
      genre_label: "ዓይነት",
      tv_cta: "ቅድመ-ዕይታ ቪድዮ ፍጠር",
      iv_cta: "ካብ ስእሊ ቅድመ-ዕይታ ፍጠር",
      sc_cta: "ስክሪፕት ጽሓፍ",
      vo_cta: "ድምጺ MP3 ፍጠር",
      mv_cta: "ሓጺር ፊልም ቅድመ-ዕይታ ፍጠር",
      save_cta: "ቅንብራት ዓቅብ",
      payments_note: "ክፍሊታት (Telebirr፣ ባንክ ኣቢሲንያ፣ CBE) ኣብዚ ፈተነ መድረኽ ኣይተኸፍቱን።",
      nav_tv: "ቪድዮ",
      nav_iv: "ስእሊ",
      nav_sc: "ስክሪፕት",
      nav_vo: "ድምጺ",
      nav_mv: "ፊልም",
      nav_st: "ቋንቋ",
      saved_ok: "ቅንብራትኩም ኣብ Telegram ፕሮፋይልኩም ተዓቂቡ ኣሎ።",
      working: "ይስራሕ ኣሎ... በጃኹም ተጸበዩ",
    },
    am: {
      tv_title: "ከጽሑፍ ቪዲዮ",
      iv_title: "ከምስል ቪዲዮ",
      sc_title: "AI ስክሪፕት",
      vo_title: "AI ድምፅ",
      vo_desc:
        "በ edge-tts ለእንግሊዝኛ እና ለአማርኛ ትክክለኛ MP3 ድምፅ ይሰራል (ሴት/ወንድ)። ትግርኛ ለጊዜው የአማርኛ ድምፅን እንደ fallback ይጠቀማል።",
      mv_title: "AI ፊልም",
      mv_desc: "ስክሪፕት፣ ድምፅ እና GLOBAL AI STUDIO ምልክት ያለው storyboard MP4 ቅድመ-ዕይታ ያዘጋጃል።",
      st_title: "ቋንቋ እና ቅንብሮች",
      st_desc: "ምርጫዎችዎ በRailway ላይ ከ@GlobalAIStudio2027Bot ጋር በቀጥታ ይመሳሰላሉ።",
      prompt_label: "የትዕይንት መግለጫ",
      photo_label: "ፎቶ ይምረጡ",
      caption_label: "የእንቅስቃሴ መግለጫ",
      topic_label: "ርዕስ ወይም ሀሳብ",
      voice_text_label: "ወደ ድምፅ የሚቀየር ጽሑፍ (እስከ 600 ፊደላት)",
      voice_gender_label: "የድምፅ ምርጫ",
      story_label: "የታሪክ ሀሳብ",
      lang_label: "ቋንቋ",
      format_label: "መጠን",
      quality_label: "ጥራት",
      genre_label: "ዘውግ",
      tv_cta: "ቅድመ-ዕይታ ቪዲዮ ፍጠር",
      iv_cta: "ከፎቶ ቅድመ-ዕይታ ፍጠር",
      sc_cta: "ስክሪፕት ጻፍ",
      vo_cta: "ድምፅ MP3 ፍጠር",
      mv_cta: "አጭር ፊልም ቅድመ-ዕይታ ፍጠር",
      save_cta: "ቅንብሮችን አስቀምጥ",
      payments_note: "ክፍያዎች (Telebirr፣ አቢሲንያ ባንክ፣ CBE) በዚህ የሙከራ ደረጃ ገና አልተከፈቱም።",
      nav_tv: "ቪዲዮ",
      nav_iv: "ምስል",
      nav_sc: "ስክሪፕት",
      nav_vo: "ድምፅ",
      nav_mv: "ፊልም",
      nav_st: "ቋንቋ",
      saved_ok: "ቅንብሮችዎ በTelegram መገለጫዎ ተቀምጠዋል።",
      working: "እየተሰራ ነው... እባክዎ ይጠብቁ",
    },
  };

  let currentLang = "en";
  let currentPrefs = {
    language: "en",
    preferred_format: "9:16",
    preferred_quality: "480p",
    preferred_voice: "female",
    preferred_genre: "cinematic",
  };
  let activeBlobUrls = [];

  const getInitData = () => (tg && tg.initData ? tg.initData : "");
  const authHeaders = () => ({
    "X-Telegram-Init-Data": getInitData(),
  });

  function haptic() {
    try {
      if (tg && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
    } catch {
      // Ignore outside Telegram
    }
  }

  function applyLanguage(lang) {
    currentLang = I18N[lang] ? lang : "en";
    const dict = I18N[currentLang];
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (dict[key]) el.textContent = dict[key];
    });
    updateMetaRow();
  }

  function updateMetaRow() {
    const row = document.getElementById("tv-meta-row");
    if (!row) return;
    row.textContent = `${currentPrefs.preferred_format} · ${currentPrefs.preferred_quality} · ${currentPrefs.preferred_genre}`;
  }

  function showTab(target) {
    haptic();
    document.querySelectorAll(".panel").forEach((panel) => {
      panel.classList.toggle("active", panel.getAttribute("data-tab") === target);
    });
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-target") === target);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => showTab(btn.getAttribute("data-target")));
  });
  document.getElementById("quick-lang-btn").addEventListener("click", () => showTab("settings"));

  function setResultMessage(id, text, kind = "") {
    const box = document.getElementById(id);
    if (!box) return;
    box.className = `result-box ${kind}`.trim();
    box.textContent = text;
    box.classList.remove("hidden");
  }

  function renderMediaResult(id, blob, mime, filename, notice) {
    const box = document.getElementById(id);
    if (!box) return;
    const url = URL.createObjectURL(blob);
    activeBlobUrls.push(url);
    box.className = "result-box";
    box.innerHTML = "";

    const tag = mime.startsWith("audio/") ? "audio" : "video";
    const media = document.createElement(tag);
    media.src = url;
    media.controls = true;
    media.playsInline = true;
    media.className = "result-media";
    box.appendChild(media);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.className = "download-link";
    link.textContent = `Download ${filename}`;
    box.appendChild(link);

    if (notice) {
      const note = document.createElement("div");
      note.className = "result-note";
      note.textContent = notice;
      box.appendChild(note);
    }
    box.classList.remove("hidden");
  }

  function updateQuotaLabel(used, limit, plan) {
    const el = document.getElementById("quota-label");
    if (!el) return;
    el.textContent = `${plan} · ${used}/${limit} today`;
  }

  async function loadBackendStatus() {
    const banner = document.getElementById("backend-banner");
    try {
      const res = await fetch("/api/status");
      const data = await res.json();
      const videoStatus =
        data.video_mode === "storyboard_demo"
          ? "Video: Storyboard Demo (FFmpeg)"
          : `Video: ${data.video_mode}`;
      const scriptStatus = data.gemini_configured ? "Script: Gemini Ready" : "Script: Add GEMINI_API_KEY";
      const voiceStatus = data.voice_available ? "Voice: edge-tts (EN/AM)" : "Voice: Unavailable";
      banner.textContent = `${videoStatus} · ${scriptStatus} · ${voiceStatus}`;
    } catch {
      banner.textContent = "Could not reach backend status endpoint.";
    }
  }

  async function loadProfile() {
    if (!getInitData()) {
      document.getElementById("telegram-warning").classList.remove("hidden");
      return;
    }
    try {
      const res = await fetch("/api/me", { headers: authHeaders() });
      if (!res.ok) {
        document.getElementById("telegram-warning").classList.remove("hidden");
        return;
      }
      const user = await res.json();
      currentPrefs = {
        language: user.language || "en",
        preferred_format: user.preferred_format || "9:16",
        preferred_quality: user.preferred_quality || "480p",
        preferred_voice: user.preferred_voice || "female",
        preferred_genre: user.preferred_genre || "cinematic",
      };
      document.getElementById("set-lang").value = currentPrefs.language;
      document.getElementById("set-format").value = currentPrefs.preferred_format;
      document.getElementById("set-quality").value = currentPrefs.preferred_quality;
      document.getElementById("set-voice").value = currentPrefs.preferred_voice;
      document.getElementById("set-genre").value = currentPrefs.preferred_genre;
      document.getElementById("vo-gender").value = currentPrefs.preferred_voice;
      applyLanguage(currentPrefs.language);
      updateQuotaLabel(user.daily_used, user.daily_limit, user.plan_name);
    } catch {
      document.getElementById("telegram-warning").classList.remove("hidden");
    }
  }

  async function refreshQuota() {
    if (!getInitData()) return;
    try {
      const res = await fetch("/api/me", { headers: authHeaders() });
      if (res.ok) {
        const user = await res.json();
        updateQuotaLabel(user.daily_used, user.daily_limit, user.plan_name);
      }
    } catch {
      // Ignore silent refresh failures
    }
  }

  // Image preview
  document.getElementById("iv-file").addEventListener("change", (ev) => {
    const file = ev.target.files && ev.target.files[0];
    const preview = document.getElementById("iv-preview");
    if (!file) {
      preview.classList.add("hidden");
      return;
    }
    const url = URL.createObjectURL(file);
    activeBlobUrls.push(url);
    preview.src = url;
    preview.classList.remove("hidden");
  });

  // Save Settings
  document.getElementById("form-settings").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = document.getElementById("btn-save-settings");
    const payload = {
      language: document.getElementById("set-lang").value,
      preferred_format: document.getElementById("set-format").value,
      preferred_quality: document.getElementById("set-quality").value,
      preferred_voice: document.getElementById("set-voice").value,
      preferred_genre: document.getElementById("set-genre").value,
    };

    currentPrefs = payload;
    applyLanguage(payload.language);
    document.getElementById("vo-gender").value = payload.preferred_voice;

    if (!getInitData()) {
      setResultMessage("res-settings", "Preview language updated locally. Open inside Telegram to save to your profile.", "");
      return;
    }

    btn.disabled = true;
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setResultMessage("res-settings", data.error || "Could not save settings.", "error");
        return;
      }
      setResultMessage("res-settings", I18N[currentLang].saved_ok, "ok");
    } catch {
      setResultMessage("res-settings", "Network error while saving settings.", "error");
    } finally {
      btn.disabled = false;
    }
  });

  // Text-to-Video
  document.getElementById("form-text-video").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = document.getElementById("btn-text-video");
    const prompt = document.getElementById("tv-prompt").value.trim();
    btn.disabled = true;
    setResultMessage("res-text-video", I18N[currentLang].working);
    try {
      const res = await fetch("/api/video", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ prompt }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setResultMessage("res-text-video", err.error || "Video preview failed.", "error");
        return;
      }
      const notice = res.headers.get("X-Studio-Notice") || "";
      const blob = await res.blob();
      renderMediaResult("res-text-video", blob, "video/mp4", "global_ai_studio_preview.mp4", notice);
      refreshQuota();
    } catch {
      setResultMessage("res-text-video", "Network error reaching the bot server.", "error");
    } finally {
      btn.disabled = false;
    }
  });

  // Image-to-Video
  document.getElementById("form-image-video").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = document.getElementById("btn-image-video");
    const fileInput = document.getElementById("iv-file");
    const file = fileInput.files && fileInput.files[0];
    if (!file) {
      setResultMessage("res-image-video", "Please select a photo first.", "error");
      return;
    }
    const formData = new FormData();
    formData.append("image", file);
    formData.append("prompt", document.getElementById("iv-prompt").value.trim() || "Animated image preview");

    btn.disabled = true;
    setResultMessage("res-image-video", I18N[currentLang].working);
    try {
      const res = await fetch("/api/image-video", {
        method: "POST",
        headers: authHeaders(),
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setResultMessage("res-image-video", err.error || "Image preview failed.", "error");
        return;
      }
      const notice = res.headers.get("X-Studio-Notice") || "";
      const blob = await res.blob();
      renderMediaResult("res-image-video", blob, "video/mp4", "global_ai_studio_image.mp4", notice);
      refreshQuota();
    } catch {
      setResultMessage("res-image-video", "Network error uploading image.", "error");
    } finally {
      btn.disabled = false;
    }
  });

  // Script Writer
  document.getElementById("form-script").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = document.getElementById("btn-script");
    const prompt = document.getElementById("sc-prompt").value.trim();
    btn.disabled = true;
    setResultMessage("res-script", I18N[currentLang].working);
    try {
      const res = await fetch("/api/script", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResultMessage("res-script", data.error || "Script generation failed.", "error");
        return;
      }
      setResultMessage("res-script", data.script || "", "");
      refreshQuota();
    } catch {
      setResultMessage("res-script", "Network error contacting script writer.", "error");
    } finally {
      btn.disabled = false;
    }
  });

  // Voice Generator
  document.getElementById("form-voice").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = document.getElementById("btn-voice");
    const text = document.getElementById("vo-text").value.trim();
    const gender = document.getElementById("vo-gender").value;
    btn.disabled = true;
    setResultMessage("res-voice", I18N[currentLang].working);
    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ text, gender }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setResultMessage("res-voice", err.error || "Voice generation failed.", "error");
        return;
      }
      const voiceName = res.headers.get("X-Voice-Name") || "";
      const disclosure = res.headers.get("X-Studio-Notice") || "";
      const blob = await res.blob();
      renderMediaResult(
        "res-voice",
        blob,
        "audio/mpeg",
        "global_ai_studio_voice.mp3",
        `Voice: ${voiceName}${disclosure ? "\n" + disclosure : ""}`
      );
      refreshQuota();
    } catch {
      setResultMessage("res-voice", "Network error generating voice.", "error");
    } finally {
      btn.disabled = false;
    }
  });

  // AI Movie Maker
  document.getElementById("form-movie").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = document.getElementById("btn-movie");
    const idea = document.getElementById("mv-idea").value.trim();
    btn.disabled = true;
    setResultMessage("res-movie", I18N[currentLang].working);
    try {
      const res = await fetch("/api/movie", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ idea }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResultMessage("res-movie", data.error || "Mini movie preview failed.", "error");
        return;
      }

      const binStr = atob(data.video_base64 || "");
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i += 1) {
        bytes[i] = binStr.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: "video/mp4" });
      const notice = [data.notice, data.voice_disclosure, data.script].filter(Boolean).join("\n\n");
      renderMediaResult("res-movie", blob, "video/mp4", "global_ai_studio_movie_preview.mp4", notice);
      refreshQuota();
    } catch {
      setResultMessage("res-movie", "Network error creating movie preview.", "error");
    } finally {
      btn.disabled = false;
    }
  });

  window.addEventListener("beforeunload", () => {
    activeBlobUrls.forEach((u) => URL.revokeObjectURL(u));
  });

  loadBackendStatus();
  loadProfile();
})();
