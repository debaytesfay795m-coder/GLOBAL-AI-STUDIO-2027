/** GLOBAL AI STUDIO 2027 — Telegram Mini App Film Studio Client.
 *
 * Security notes:
 * - Authenticates via Telegram WebApp initData -> POST /api/auth/login
 * - Revocable SHA-256-hashed Bearer sessionToken is held strictly in JS memory
 *   (NEVER stored in localStorage or sessionStorage).
 * - All user/server strings are rendered via safe textContent DOM nodes (no innerHTML XSS).
 */
(() => {
  "use strict";

  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  if (tg) {
    tg.ready();
    tg.expand();
  }

  const initData = (tg && tg.initData) || "";

  // Strictly in-memory session state
  let sessionToken = "";
  let currentUser = null;
  let currentLang = "en";
  let serverStatus = null;
  let filmGenres = [
    { id: "action", label: "Action", lighting: "high-contrast dynamic rim lighting", safetyNote: "fictional, PG-13 heroic stunt action, strictly non-graphic" },
    { id: "drama", label: "Drama", lighting: "naturalistic golden-hour window light", safetyNote: "emotionally authentic storytelling" },
    { id: "adventure", label: "Adventure", lighting: "sweeping sunlit vistas", safetyNote: "exciting exploration and discovery" },
    { id: "scifi", label: "Science Fiction", lighting: "futuristic blue and violet volumetric glow", safetyNote: "imaginative futuristic worldbuilding" },
    { id: "fantasy", label: "Fantasy", lighting: "ethereal moonlit mist", safetyNote: "mythic wonder and adventure" },
    { id: "historical", label: "Historical", lighting: "warm torchlight and overcast daylight", safetyNote: "respectful, historically inspired atmosphere" },
    { id: "mystery", label: "Mystery & Detective", lighting: "neo-noir rain-slicked reflections", safetyNote: "clever suspenseful detective tone, non-graphic" },
    { id: "documentary", label: "Nature & Documentary", lighting: "authentic dawn and dusk natural lighting", safetyNote: "educational, respectful real-world visual storytelling" },
  ];

  let activeProject = createBlankProject();
  let savedProjects = [];

  const I18N = {
    en: {
      nav_home: "Dashboard", nav_film: "Film Studio", nav_image: "Image Studio",
      nav_script: "Script Writer", nav_video: "Text-to-Video", nav_imgvideo: "Img-to-Video",
      nav_voice: "Voice Studio", nav_projects: "Projects", nav_settings: "Settings",
      title_home: "Production Dashboard", title_film: "Film Studio & Scene Editor",
      title_image: "AI Image Studio (8 Genres)", title_script: "AI Script Writer",
      title_video: "Text-to-Video", title_imgvideo: "Image-to-Video",
      title_voice: "AI Voice Studio", title_projects: "Saved Film Projects",
      title_settings: "Settings & Telegram Account",
      daily_credits: "Daily Credits", hero_heading: "Produce Complete Cinematic Films from Telegram",
      hero_sub: "Develop structured screenplays, edit scenes with character consistency across 8 film genres, add neural voice narration and SRT subtitles, and export watermarked MP4 reels.",
      cta_start_film: "Open Film Studio", cta_projects: "Saved Projects",
      stat_genres: "Film Genres", stat_projects: "Saved Projects", stat_creations: "Total Creations",
      sec_tools: "Production Tools", sec_genres: "8 Cinematic Film Genres", sec_engines: "Connected Engine Status",
      sec_account: "Telegram Account & Security",
      genres_hint: "Tap any style to set it in Film & Image Studio",
      desc_film: "Story to screenplay, scene editor, subtitles & MP4 export.",
      desc_image: "Cinematic stills across 8 film styles with character consistency.",
      desc_script: "Tigrinya, Amharic & English scripts with camera direction.",
      desc_video: "Create videos via configured API or watermarked storyboard.",
      desc_imgvideo: "Animate uploaded JPG, PNG, or WebP frames with motion.",
      desc_voice: "Male & female neural narration (English & Amharic native).",
      film_setup: "Film Production Setup", btn_new: "+ New", btn_save: "Save Project",
      btn_develop: "Develop Screenplay (AI)", btn_assemble: "Assemble & Preview MP4",
      btn_gen_image: "Generate Film Image", btn_gen_script: "Write Script",
      btn_send_film: "Open in Film Studio", btn_gen_video: "Generate Video",
      btn_animate: "Animate Image", btn_gen_voice: "Generate Voice MP3",
      btn_save_settings: "Save Preferences",
      lbl_title: "Project Title", lbl_story_idea: "Story Idea / Premise",
      lbl_genre: "Film Genre", lbl_format: "Aspect Ratio", lbl_voice: "Voice",
      lbl_quality: "Video Quality", lbl_language: "Language",
      lbl_characters: "Character & Visual Continuity Sheet",
      lbl_subtitles: "Include Subtitles (SRT)", lbl_bg_audio: "Ambient Background Audio",
      lbl_prompt: "Scene Description", lbl_topic: "Topic or Story Idea",
      lbl_scene_desc: "Scene Description", lbl_upload_img: "Reference Image",
      lbl_motion: "Motion Prompt", lbl_narration: "Narration Text",
      lbl_result: "Output Preview",
      preview_placeholder: "Assemble your scenes to preview the watermarked MP4 here.",
      image_placeholder: "Generated cinema stills will appear here.",
      exp_mp4: "Download MP4", exp_srt: "Export .SRT",
      exp_txt: "Screenplay .TXT", exp_json: "Project .JSON",
      scene_editor: "Scene Editor", btn_add_scene: "+ Add Scene",
      preview_export: "Video Preview & Export",
    },
    ti: {
      nav_home: "መእተዊ", nav_film: "ፊልም ስቱድዮ", nav_image: "AI ስእሊ",
      nav_script: "ስክሪፕት", nav_video: "ጽሑፍ ቪድዮ", nav_imgvideo: "ስእሊ ቪድዮ",
      nav_voice: "ድምጺ", nav_projects: "ፕሮጀክት", nav_settings: "ቅንብራት",
      title_home: "ዳሽቦርድ ምህርቲ", title_film: "ፊልም ስቱድዮን ኤዲተርን",
      title_image: "AI ሲኒማዊ ስእሊ", title_script: "AI ጸሓፊ ስክሪፕት",
      title_video: "ካብ ጽሑፍ ቪድዮ", title_imgvideo: "ካብ ስእሊ ቪድዮ",
      title_voice: "AI ድምጺ", title_projects: "ዝተዓቀቡ ፕሮጀክት",
      title_settings: "ቅንብራትን Telegram ኣካውንትን",
      daily_credits: "ናይ ሎሚ ክሬዲት", hero_heading: "ምሉእ ሲኒማዊ ፊልም ካብ Telegram ፍጠሩ",
      hero_sub: "ስክሪፕት፣ 8 ዓይነት ፊልም፣ ትርኢታት፣ ድምጺ፣ ሳብታይትልን MP4 ኤክስፖርትን።",
      cta_start_film: "ፊልም ስቱድዮ ክፈት", cta_projects: "ዝተዓቀቡ ፕሮጀክት",
      stat_genres: "ዓይነት ፊልም", stat_projects: "ዝተዓቀቡ ፕሮጀክት", stat_creations: "ጠቕላላ ስራሓት",
      sec_tools: "መሳርሒታት", sec_genres: "8 ዓይነታት ሲኒማዊ ፊልም", sec_engines: "ኩነታት ሞተራት",
      sec_account: "Telegram ኣካውንትን ድሕንነትን",
      genres_hint: "ቅርጺ ንምምራጽ ጠውቑ",
      desc_film: "ካብ ሓሳብ ናብ ስክሪፕት፣ ትርኢት ኤዲተር፣ ሳብታይትልን MP4።",
      desc_image: "8 ዓይነት ሲኒማዊ ስእሊ።",
      desc_script: "ብትግርኛ፣ ኣማርኛን እንግሊዘኛን ስክሪፕት።",
      desc_video: "ቪድዮ ብAPI ወይ ብstoryboard ፈተነ።",
      desc_imgvideo: "ዝሰቐልኩሞ ስእሊ ናብ ቪድዮ ቀይሩ።",
      desc_voice: "ናይ ወዲ/ጓል AI ድምጺ።",
      film_setup: "ቅንብር ፊልም", btn_new: "+ ሓድሽ", btn_save: "ዕቀብ",
      btn_develop: "ስክሪፕት ፍጠር (AI)", btn_assemble: "MP4 ኣዳሉ",
      btn_gen_image: "ስእሊ ፍጠር", btn_gen_script: "ስክሪፕት ጽሓፍ",
      btn_send_film: "ናብ ፊልም ስቱድዮ", btn_gen_video: "ቪድዮ ፍጠር",
      btn_animate: "ስእሊ ኣንቀሳቕስ", btn_gen_voice: "ድምጺ MP3 ፍጠር",
      btn_save_settings: "ቅንብራት ዕቀብ",
      lbl_title: "ኣርእስቲ ፕሮጀክት", lbl_story_idea: "ሓሳብ ዛንታ",
      lbl_genre: "ዓይነት ፊልም", lbl_format: "ቅርጺ", lbl_voice: "ድምጺ",
      lbl_quality: "ጽሬት", lbl_language: "ቋንቋ",
      lbl_characters: "መግለጺ ገጸ-ባህሪያት",
      lbl_subtitles: "ሳብታይትል (SRT)", lbl_bg_audio: "ድሕሪ ድምጺ",
      lbl_prompt: "መግለጺ ትርኢት", lbl_topic: "ኣርእስቲ",
      lbl_scene_desc: "መግለጺ ትርኢት", lbl_upload_img: "ስእሊ ምረጽ",
      lbl_motion: "መግለጺ ምንቅስቓስ", lbl_narration: "ጽሑፍ ድምጺ",
      lbl_result: "ውጽኢት",
      preview_placeholder: "MP4 ንምርኣይ ትርኢታትኩም ኣዳልዉ።",
      image_placeholder: "ዝተፈጥረ ስእሊ ኣብዚ ክረአ እዩ።",
      exp_mp4: "MP4 ኣውርድ", exp_srt: ".SRT ኣውርድ",
      exp_txt: "ስክሪፕት .TXT", exp_json: "ፕሮጀክት .JSON",
      scene_editor: "ኤዲተር ትርኢት", btn_add_scene: "+ ትርኢት ወስኽ",
      preview_export: "ምርኣይን ኤክስፖርትን",
    },
    am: {
      nav_home: "ዳሽቦርድ", nav_film: "ፊልም ስቱዲዮ", nav_image: "AI ምስል",
      nav_script: "ስክሪፕት", nav_video: "ጽሑፍ ቪዲዮ", nav_imgvideo: "ምስል ቪዲዮ",
      nav_voice: "ድምፅ", nav_projects: "ፕሮጀክቶች", nav_settings: "ቅንብሮች",
      title_home: "የምርት ዳሽቦርድ", title_film: "ፊልም ስቱዲዮ እና ኤዲተር",
      title_image: "AI ሲኒማዊ ምስል", title_script: "AI ስክሪፕት ጸሐፊ",
      title_video: "ከጽሑፍ ቪዲዮ", title_imgvideo: "ከምስል ቪዲዮ",
      title_voice: "AI ድምፅ", title_projects: "የተቀመጡ ፕሮጀክቶች",
      title_settings: "ቅንብሮች እና የTelegram መለያ",
      daily_credits: "የዛሬ ክሬዲት", hero_heading: "ሙሉ ሲኒማዊ ፊልሞችን በTelegram ይፍጠሩ",
      hero_sub: "ስክሪፕት፣ 8 የፊልም ዘውጎች፣ ትዕይንት ኤዲተር፣ ድምፅ፣ ንዑስ-ጽሑፍ እና MP4 ኤክስፖርት።",
      cta_start_film: "ፊልም ስቱዲዮ ክፈት", cta_projects: "የተቀመጡ ፕሮጀክቶች",
      stat_genres: "የፊልም ዘውጎች", stat_projects: "የተቀመጡ ፕሮጀክቶች", stat_creations: "ጠቅላላ ስራዎች",
      sec_tools: "መሳሪያዎች", sec_genres: "8 ሲኒማዊ የፊልም ዘውጎች", sec_engines: "የሞተር ሁኔታ",
      sec_account: "የTelegram መለያ እና ደህንነት",
      genres_hint: "ዘውግ ለመምረጥ ይጫኑ",
      desc_film: "ከታሪክ ወደ ስክሪፕት፣ ትዕይንት ኤዲተር፣ ንዑስ-ጽሑፍ እና MP4።",
      desc_image: "በ8 የፊልም ዘውጎች ሲኒማዊ ምስሎች።",
      desc_script: "በትግርኛ፣ አማርኛ እና እንግሊዝኛ ስክሪፕቶች።",
      desc_video: "በAPI ወይም በstoryboard ቅድመ-ዕይታ ቪዲዮ።",
      desc_imgvideo: "ምስሎችን ወደ እንቅስቃሴ ቪዲዮ ይቀይሩ።",
      desc_voice: "የወንድ እና ሴት AI ድምፅ።",
      film_setup: "የፊልም ቅንብር", btn_new: "+ አዲስ", btn_save: "አስቀምጥ",
      btn_develop: "ስክሪፕት ፍጠር (AI)", btn_assemble: "MP4 አዘጋጅ",
      btn_gen_image: "ምስል ፍጠር", btn_gen_script: "ስክሪፕት ጻፍ",
      btn_send_film: "ወደ ፊልም ስቱዲዮ", btn_gen_video: "ቪዲዮ ፍጠር",
      btn_animate: "ምስል አንቀሳቅስ", btn_gen_voice: "ድምፅ MP3 ፍጠር",
      btn_save_settings: "ቅንብሮችን አስቀምጥ",
      lbl_title: "የፕሮጀክት ርዕስ", lbl_story_idea: "የታሪክ ሀሳብ",
      lbl_genre: "የፊልም ዘውግ", lbl_format: "መጠን", lbl_voice: "ድምፅ",
      lbl_quality: "ጥራት", lbl_language: "ቋንቋ",
      lbl_characters: "የገጸ-ባህሪያት መግለጫ",
      lbl_subtitles: "ንዑስ-ጽሑፍ (SRT)", lbl_bg_audio: "ዳራ ድምፅ",
      lbl_prompt: "የትዕይንት መግለጫ", lbl_topic: "ርዕስ",
      lbl_scene_desc: "የትዕይንት መግለጫ", lbl_upload_img: "ምስል ይምረጡ",
      lbl_motion: "የእንቅስቃሴ መግለጫ", lbl_narration: "የድምፅ ጽሑፍ",
      lbl_result: "ውጤት",
      preview_placeholder: "MP4 ለማየት ትዕይንቶችዎን ያዘጋጁ።",
      image_placeholder: "የተፈጠረ ምስል እዚህ ይታያል።",
      exp_mp4: "MP4 አውርድ", exp_srt: ".SRT አውርድ",
      exp_txt: "ስክሪፕት .TXT", exp_json: "ፕሮጀክት .JSON",
      scene_editor: "የትዕይንት ኤዲተር", btn_add_scene: "+ ትዕይንት ጨምር",
      preview_export: "ቅድመ-ዕይታ እና ኤክስፖርት",
    },
  };

  function $(id) { return document.getElementById(id); }

  function createBlankProject() {
    return {
      id: null,
      title: "",
      story_idea: "",
      genre: "drama",
      video_format: "16:9",
      quality: "480p",
      voice_gender: "female",
      language: currentLang,
      subtitles_enabled: true,
      bg_audio_enabled: false,
      character_sheet: "",
      screenplay: "",
      scenes: [
        {
          number: 1,
          heading: "Opening Establishing Shot",
          durationSec: 5,
          narration: "",
          visualPrompt: "",
          cameraDirection: "Wide anamorphic establishing shot",
        },
      ],
      status: "draft",
    };
  }

  function t(key) {
    return (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || null;
  }

  function applyTranslations() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      const val = k ? t(k) : null;
      if (val) el.textContent = val;
    });
    const activeBtn = document.querySelector(".nav-item.active");
    if (activeBtn) {
      const titleVal = t(`title_${activeBtn.dataset.tab}`);
      if (titleVal) $("pageTitle").textContent = titleVal;
    }
    $("quickLangSelect").value = currentLang;
    $("setLang").value = currentLang;
  }

  function showNotice(id, msg, kind = "info") {
    const el = $(id);
    if (!el) return;
    el.textContent = msg;
    el.className = `notice${kind === "error" ? " error" : kind === "ok" ? " ok" : ""}`;
    el.classList.remove("hidden");
  }

  function hideNotice(id) {
    const el = $(id);
    if (el) el.classList.add("hidden");
  }

  function setBanner(msg) {
    const b = $("globalBanner");
    if (!msg) {
      b.classList.add("hidden");
      return;
    }
    b.textContent = msg;
    b.classList.remove("hidden");
  }

  function authHeaders(extra = {}) {
    const h = { ...extra };
    if (sessionToken) h.Authorization = `Bearer ${sessionToken}`;
    else if (initData) h["X-Telegram-Init-Data"] = initData;
    return h;
  }

  function apiBase() {
    // When previewed under /miniapp inside companion host, still resolve relative API cleanly
    return window.location.pathname.startsWith("/miniapp") ? "/miniapp" : "";
  }

  async function apiFetch(url, options = {}) {
    const fullUrl = `${apiBase()}${url}`;
    const opts = {
      ...options,
      headers: authHeaders(options.headers || {}),
    };
    return fetch(fullUrl, opts);
  }

  function switchTab(tab) {
    document.querySelectorAll(".nav-item").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tab);
    });
    document.querySelectorAll(".panel").forEach((p) => {
      p.classList.toggle("active", p.id === `panel-${tab}`);
    });
    $("pageTitle").textContent = t(`title_${tab}`);
    if (tab === "projects") loadProjects();
    if (tab === "settings" && currentUser) renderProfile();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function populateGenreSelects() {
    ["filmGenre", "imgGenre", "scriptGenre", "videoGenre", "setGenre"].forEach((id) => {
      const sel = $(id);
      if (!sel) return;
      const prev = sel.value;
      sel.textContent = "";
      filmGenres.forEach((g) => {
        const opt = document.createElement("option");
        opt.value = g.id;
        opt.textContent = g.label;
        sel.appendChild(opt);
      });
      if (prev && filmGenres.some((g) => g.id === prev)) sel.value = prev;
    });
    updateFilmGenreNote();
    renderDashGenres();
  }

  function updateFilmGenreNote() {
    const selId = $("filmGenre").value || "drama";
    const g = filmGenres.find((item) => item.id === selId) || filmGenres[0];
    $("filmGenreNote").textContent = `Style: ${g.label} · ${g.lighting} · Content rule: ${g.safetyNote}.`;
  }

  function renderDashGenres() {
    const grid = $("dashGenreGrid");
    grid.textContent = "";
    filmGenres.forEach((g) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "genre-card";
      const title = document.createElement("div");
      title.className = "genre-card-title";
      title.textContent = g.label;
      const sub = document.createElement("div");
      sub.className = "genre-card-sub";
      sub.textContent = g.id === "action" ? "Fictional, PG-13 non-graphic · " + g.lighting : g.lighting;
      card.append(title, sub);
      card.addEventListener("click", () => {
        $("filmGenre").value = g.id;
        $("imgGenre").value = g.id;
        activeProject.genre = g.id;
        updateFilmGenreNote();
        switchTab("film");
      });
      grid.appendChild(card);
    });
  }

  function renderEngineStatus() {
    const grid = $("statusGrid");
    grid.textContent = "";
    const s = serverStatus;
    if (!s) return;

    const items = [
      { name: "Bot Service", val: s.bot_running ? "Online" : s.bot_status || "Standalone", ok: Boolean(s.bot_running) },
      { name: "Script & Screenplay", val: s.gemini_configured ? `Gemini (${s.gemini_model})` : "Needs GEMINI_API_KEY", ok: Boolean(s.gemini_configured) },
      { name: "AI Image Studio", val: s.image_configured ? `${s.image_provider} ready` : "Needs Image API Key", ok: Boolean(s.image_configured) },
      { name: "Video Engine", val: s.video_is_demo ? "FFmpeg Storyboard Demo" : `${s.video_mode}`, ok: !s.video_is_demo },
      { name: "Voice Narration", val: "edge-tts (EN / AM native)", ok: true },
      { name: "FFmpeg Renderer", val: s.ffmpeg_available ? "Available" : "Missing", ok: Boolean(s.ffmpeg_available) },
    ];

    items.forEach((item) => {
      const card = document.createElement("div");
      card.className = "engine-card";
      const n = document.createElement("div");
      n.className = "engine-name";
      n.textContent = item.name;
      const v = document.createElement("div");
      v.className = `engine-val ${item.ok ? "engine-ok" : "engine-warn"}`;
      v.textContent = item.val;
      card.append(n, v);
      grid.appendChild(card);
    });

    $("imageConfigNote").textContent = s.image_configured
      ? `Connected image provider: ${s.image_provider} (${s.image_model}).`
      : "Image API not configured yet. Set a billing-enabled GEMINI_API_KEY or HF_API_TOKEN on Railway.";
    $("scriptConfigNote").textContent = s.gemini_configured
      ? `Connected to Gemini (${s.gemini_model}). Writes Tigrinya, Amharic & English scripts.`
      : "GEMINI_API_KEY is not set on Railway yet. Add it to enable live AI script writing.";
    $("videoModeNote").textContent = s.video_is_demo
      ? "Running in honest FFmpeg Storyboard Demo mode with GLOBAL AI STUDIO 2027 watermark. Connect a paid video API key on Railway for real AI video."
      : `Connected to live video provider: ${s.video_mode} (${s.video_model}).`;
  }

  function updateCreditUI() {
    if (!currentUser) {
      $("creditBadge").textContent = "Credits: —";
      $("railCreditText").textContent = "Sign in on Telegram";
      $("authBadge").textContent = initData ? "Auth pending" : "Preview Mode";
      $("authBadge").className = "status-chip";
      return;
    }
    const text = `${currentUser.daily_used}/${currentUser.daily_limit}`;
    $("creditBadge").textContent = `Credits: ${text}`;
    $("railCreditText").textContent = `${text} (${currentUser.plan_name})`;
    $("authBadge").textContent = currentUser.first_name
      ? `Signed in · ${currentUser.first_name}`
      : `ID ${currentUser.telegram_id}`;
    $("authBadge").className = "status-chip chip-ok";
    $("dashProjectsCount").textContent = String(currentUser.projects_count ?? savedProjects.length);
    $("dashCreationsCount").textContent = String(currentUser.total_created ?? 0);
  }

  function syncSettingsForm() {
    if (!currentUser) return;
    currentLang = currentUser.language || "en";
    $("setLang").value = currentLang;
    $("quickLangSelect").value = currentLang;
    $("setFormat").value = currentUser.preferred_format || "16:9";
    $("setQuality").value = currentUser.preferred_quality || "480p";
    $("setVoice").value = currentUser.preferred_voice || "female";
    $("setGenre").value = currentUser.preferred_genre || "drama";
    $("setSubtitles").checked = currentUser.subtitles_enabled !== false;
    $("setBgAudio").checked = Boolean(currentUser.bg_audio_enabled);
    $("setNotifications").checked = currentUser.notifications_enabled !== false;
    $("voiceGender").value = currentUser.preferred_voice || "female";
    $("imgRatio").value = currentUser.preferred_format || "16:9";
    applyTranslations();
  }

  function renderProfile() {
    const box = $("profileDetails");
    box.textContent = "";
    if (!currentUser) {
      const p = document.createElement("p");
      p.className = "muted-note";
      p.textContent = "Open via @GlobalAIStudio2027Bot on Telegram to authenticate your studio account.";
      box.appendChild(p);
      return;
    }
    const rows = [
      `Telegram ID: ${currentUser.telegram_id}`,
      `Name: ${currentUser.first_name || "Creator"}`,
      `Plan: ${currentUser.plan_name} (${currentUser.daily_used}/${currentUser.daily_limit} today)`,
      `Total Creations: ${currentUser.total_created} · Saved Projects: ${currentUser.projects_count ?? savedProjects.length}`,
      `Session: Active (${sessionToken ? "In-memory Bearer Token" : "Telegram initData"})`,
    ];
    rows.forEach((r) => {
      const div = document.createElement("div");
      div.textContent = r;
      box.appendChild(div);
    });

    const histList = $("recentHistoryList");
    histList.textContent = "";
    const hist = Array.isArray(currentUser.recent_history) ? currentUser.recent_history : [];
    if (hist.length === 0) {
      const empty = document.createElement("div");
      empty.className = "muted-note";
      empty.textContent = "No recent creations yet.";
      histList.appendChild(empty);
      return;
    }
    hist.forEach((item) => {
      const row = document.createElement("div");
      row.className = "history-item";
      const title = document.createElement("div");
      title.textContent = `${item.service} · ${String(item.prompt || "").slice(0, 70)}`;
      const meta = document.createElement("div");
      meta.className = "history-item-meta";
      meta.textContent = `${item.genre} · ${item.format} · ${item.quality} · ${String(item.created_at || "").slice(0, 16)}`;
      row.append(title, meta);
      histList.appendChild(row);
    });
  }

  // ---------- Film Studio / Scene Editor ----------

  function loadProjectIntoEditor(proj) {
    activeProject = {
      ...createBlankProject(),
      ...proj,
      scenes: Array.isArray(proj.scenes) && proj.scenes.length > 0 ? proj.scenes : createBlankProject().scenes,
    };
    $("filmTitle").value = activeProject.title || "";
    $("filmIdea").value = activeProject.story_idea || "";
    $("filmGenre").value = activeProject.genre || "drama";
    $("filmFormat").value = activeProject.video_format || "16:9";
    $("filmVoice").value = activeProject.voice_gender || "female";
    $("filmCharacters").value = activeProject.character_sheet || "";
    $("filmSubtitles").checked = activeProject.subtitles_enabled !== false;
    $("filmBgAudio").checked = Boolean(activeProject.bg_audio_enabled);
    updateFilmGenreNote();
    renderScenes();
  }

  function readEditorIntoProject() {
    activeProject.title = $("filmTitle").value.trim() || "Untitled Film Project";
    activeProject.story_idea = $("filmIdea").value.trim();
    activeProject.genre = $("filmGenre").value || "drama";
    activeProject.video_format = $("filmFormat").value || "16:9";
    activeProject.voice_gender = $("filmVoice").value || "female";
    activeProject.character_sheet = $("filmCharacters").value.trim();
    activeProject.subtitles_enabled = $("filmSubtitles").checked;
    activeProject.bg_audio_enabled = $("filmBgAudio").checked;
    activeProject.language = currentLang;
    return activeProject;
  }

  function renderScenes() {
    const list = $("sceneList");
    list.textContent = "";
    const scenes = activeProject.scenes || [];
    const totalSec = scenes.reduce((acc, s) => acc + (Number(s.durationSec) || 5), 0);
    $("sceneSummary").textContent = `${scenes.length} scene(s) · ~${totalSec}s total`;

    scenes.forEach((scene, idx) => {
      const card = document.createElement("div");
      card.className = "scene-item";

      const top = document.createElement("div");
      top.className = "scene-top";
      const badge = document.createElement("span");
      badge.className = "scene-badge";
      badge.textContent = `Scene ${idx + 1}`;
      const actions = document.createElement("div");
      actions.className = "inline-actions";

      const btnUp = document.createElement("button");
      btnUp.type = "button"; btnUp.className = "btn-ghost"; btnUp.textContent = "↑";
      btnUp.disabled = idx === 0;
      btnUp.addEventListener("click", () => {
        const tmp = scenes[idx - 1];
        scenes[idx - 1] = scenes[idx];
        scenes[idx] = tmp;
        renderScenes();
      });

      const btnDown = document.createElement("button");
      btnDown.type = "button"; btnDown.className = "btn-ghost"; btnDown.textContent = "↓";
      btnDown.disabled = idx === scenes.length - 1;
      btnDown.addEventListener("click", () => {
        const tmp = scenes[idx + 1];
        scenes[idx + 1] = scenes[idx];
        scenes[idx] = tmp;
        renderScenes();
      });

      const btnImg = document.createElement("button");
      btnImg.type = "button"; btnImg.className = "btn-secondary"; btnImg.textContent = "Gen Image";
      btnImg.addEventListener("click", () => generateSceneImage(idx, card, btnImg));

      const btnDel = document.createElement("button");
      btnDel.type = "button"; btnDel.className = "btn-danger"; btnDel.textContent = "Remove";
      btnDel.disabled = scenes.length <= 1;
      btnDel.addEventListener("click", () => {
        scenes.splice(idx, 1);
        renderScenes();
      });

      actions.append(btnUp, btnDown, btnImg, btnDel);
      top.append(badge, actions);

      const gridTop = document.createElement("div");
      gridTop.className = "grid-2";

      const headingRow = makeInputRow("Scene Heading", scene.heading || "", (val) => { scene.heading = val; });
      const durRow = makeNumberRow("Duration (sec)", scene.durationSec || 5, 3, 15, (val) => {
        scene.durationSec = Math.max(3, Math.min(15, Number(val) || 5));
        const sum = scenes.reduce((acc, s) => acc + (Number(s.durationSec) || 5), 0);
        $("sceneSummary").textContent = `${scenes.length} scene(s) · ~${sum}s total`;
      });
      gridTop.append(headingRow, durRow);

      const narRow = makeTextareaRow("Spoken Narration / Subtitles", scene.narration || "", 2, (val) => { scene.narration = val; });
      const visRow = makeTextareaRow("Visual Prompt (English for image/video models)", scene.visualPrompt || "", 2, (val) => { scene.visualPrompt = val; });
      const camRow = makeInputRow("Camera Direction", scene.cameraDirection || "", (val) => { scene.cameraDirection = val; });

      card.append(top, gridTop, narRow, visRow, camRow);
      list.appendChild(card);
    });
  }

  function makeInputRow(labelText, value, onInput) {
    const wrap = document.createElement("div");
    wrap.className = "form-row";
    const lbl = document.createElement("label");
    lbl.textContent = labelText;
    const inp = document.createElement("input");
    inp.type = "text";
    inp.value = value;
    inp.addEventListener("input", () => onInput(inp.value));
    wrap.append(lbl, inp);
    return wrap;
  }

  function makeNumberRow(labelText, value, min, max, onInput) {
    const wrap = document.createElement("div");
    wrap.className = "form-row";
    const lbl = document.createElement("label");
    lbl.textContent = labelText;
    const inp = document.createElement("input");
    inp.type = "number";
    inp.min = String(min);
    inp.max = String(max);
    inp.value = String(value);
    inp.addEventListener("input", () => onInput(inp.value));
    wrap.append(lbl, inp);
    return wrap;
  }

  function makeTextareaRow(labelText, value, rows, onInput) {
    const wrap = document.createElement("div");
    wrap.className = "form-row";
    const lbl = document.createElement("label");
    lbl.textContent = labelText;
    const ta = document.createElement("textarea");
    ta.rows = rows;
    ta.value = value;
    ta.addEventListener("input", () => onInput(ta.value));
    wrap.append(lbl, ta);
    return wrap;
  }

  async function saveCurrentProject(silent = false) {
    const payload = readEditorIntoProject();
    if (!currentUser) {
      if (!silent) showNotice("filmNotice", "Open via @GlobalAIStudio2027Bot on Telegram to save projects to your account.", "error");
      return null;
    }
    try {
      const url = payload.id ? `/api/projects/${payload.id}` : "/api/projects";
      const method = payload.id ? "PUT" : "POST";
      const resp = await apiFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) {
        if (!silent) showNotice("filmNotice", data.error || "Could not save project.", "error");
        return null;
      }
      activeProject = data.project;
      if (!silent) showNotice("filmNotice", `Saved project "${activeProject.title}".`, "ok");
      await loadProjects();
      return activeProject;
    } catch {
      if (!silent) showNotice("filmNotice", "Network error saving project.", "error");
      return null;
    }
  }

  async function generateSceneImage(idx, cardEl, btnEl) {
    hideNotice("filmNotice");
    const saved = await saveCurrentProject(true);
    if (!saved) {
      showNotice("filmNotice", "Sign in via Telegram to generate and save scene images.", "error");
      return;
    }
    btnEl.disabled = true;
    try {
      const resp = await apiFetch(`/api/projects/${saved.id}/scenes/${idx}/image`, { method: "POST" });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        showNotice("filmNotice", err.error || "Scene image generation unavailable.", "error");
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      let img = cardEl.querySelector("img.scene-thumb");
      if (!img) {
        img = document.createElement("img");
        img.className = "scene-thumb";
        cardEl.appendChild(img);
      }
      img.src = url;
      showNotice("filmNotice", resp.headers.get("X-Studio-Notice") || "Scene image generated.", "ok");
      refreshProfile();
    } catch {
      showNotice("filmNotice", "Could not reach image generator.", "error");
    } finally {
      btnEl.disabled = false;
    }
  }

  async function developProjectScreenplay() {
    hideNotice("filmNotice");
    const idea = $("filmIdea").value.trim();
    if (!idea) {
      showNotice("filmNotice", "Enter a story idea before developing a screenplay.", "error");
      return;
    }
    $("filmProgress").classList.remove("hidden");
    $("btnDevelopScreenplay").disabled = true;
    try {
      const saved = await saveCurrentProject(true);
      if (!saved) {
        showNotice("filmNotice", "Open via @GlobalAIStudio2027Bot on Telegram to develop and save screenplays.", "error");
        return;
      }
      const resp = await apiFetch(`/api/projects/${saved.id}/develop`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ story_idea: idea }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        showNotice("filmNotice", data.error || "Screenplay generation failed.", "error");
        return;
      }
      loadProjectIntoEditor(data.project);
      showNotice("filmNotice", `Screenplay developed (${data.project.scenes.length} scenes). ${data.logline || ""}`, "ok");
      refreshProfile();
    } catch {
      showNotice("filmNotice", "Network error developing screenplay.", "error");
    } finally {
      $("filmProgress").classList.add("hidden");
      $("btnDevelopScreenplay").disabled = false;
    }
  }

  async function assembleProjectFilm() {
    hideNotice("filmNotice");
    $("filmProgress").classList.remove("hidden");
    $("btnAssembleFilm").disabled = true;
    try {
      const saved = await saveCurrentProject(true);
      if (!saved) {
        showNotice("filmNotice", "Open via @GlobalAIStudio2027Bot on Telegram to assemble and export MP4.", "error");
        return;
      }
      const resp = await apiFetch(`/api/projects/${saved.id}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ include_voice: true }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        showNotice("filmNotice", err.error || "Film export failed.", "error");
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const box = $("filmPreviewBox");
      box.classList.remove("empty-preview");
      box.textContent = "";
      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.src = url;
      box.appendChild(video);

      const dl = $("filmDownloadMp4");
      dl.href = url;
      dl.download = `${(saved.title || "film").toLowerCase().replace(/[^a-z0-9]+/g, "_")}.mp4`;
      dl.classList.remove("disabled-link");

      showNotice("filmNotice", resp.headers.get("X-Studio-Notice") || "Film exported successfully.", "ok");
      refreshProfile();
    } catch {
      showNotice("filmNotice", "Network error assembling film.", "error");
    } finally {
      $("filmProgress").classList.add("hidden");
      $("btnAssembleFilm").disabled = false;
    }
  }

  function downloadClientBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function formatSrtTimeClient(totalSeconds) {
    const safe = Math.max(0, Number(totalSeconds) || 0);
    const h = String(Math.floor(safe / 3600)).padStart(2, "0");
    const m = String(Math.floor((safe % 3600) / 60)).padStart(2, "0");
    const s = String(Math.floor(safe % 60)).padStart(2, "0");
    const ms = String(Math.round((safe - Math.floor(safe)) * 1000)).padStart(3, "0");
    return `${h}:${m}:${s},${ms}`;
  }

  function exportLocalSrt() {
    const p = readEditorIntoProject();
    let cur = 0;
    const blocks = [];
    (p.scenes || []).forEach((s, i) => {
      const dur = Math.max(3, Math.min(15, Number(s.durationSec) || 5));
      const text = (s.narration || s.heading || `Scene ${i + 1}`).trim();
      blocks.push(`${i + 1}\n${formatSrtTimeClient(cur)} --> ${formatSrtTimeClient(cur + dur)}\n${text}`);
      cur += dur;
    });
    const slug = (p.title || "film").toLowerCase().replace(/[^a-z0-9]+/g, "_");
    downloadClientBlob(`${blocks.join("\n\n")}\n`, `${slug}.srt`, "application/x-subrip;charset=utf-8");
  }

  function exportLocalTxt() {
    const p = readEditorIntoProject();
    const lines = [
      "GLOBAL AI STUDIO 2027 — SCREENPLAY",
      "=".repeat(40),
      `Title: ${p.title}`,
      `Genre: ${p.genre} | Format: ${p.video_format}`,
      "",
      `STORY IDEA: ${p.story_idea}`,
      p.character_sheet ? `CHARACTERS: ${p.character_sheet}` : "",
      "",
    ];
    (p.scenes || []).forEach((s, i) => {
      lines.push(`SCENE ${i + 1} — ${s.heading || "Untitled"} (${s.durationSec || 5}s)`);
      lines.push(`Camera: ${s.cameraDirection || ""}`);
      lines.push(`Narration: ${s.narration || ""}`);
      lines.push(`Visual Prompt: ${s.visualPrompt || ""}\n`);
    });
    const slug = (p.title || "film").toLowerCase().replace(/[^a-z0-9]+/g, "_");
    downloadClientBlob(lines.join("\n"), `${slug}_screenplay.txt`, "text/plain;charset=utf-8");
  }

  function exportLocalJson() {
    const p = readEditorIntoProject();
    const slug = (p.title || "film").toLowerCase().replace(/[^a-z0-9]+/g, "_");
    downloadClientBlob(JSON.stringify(p, null, 2), `${slug}.json`, "application/json");
  }

  // ---------- Projects List ----------

  async function loadProjects() {
    const container = $("projectsList");
    container.textContent = "";
    if (!currentUser) {
      const p = document.createElement("p");
      p.className = "muted-note";
      p.textContent = "Open inside @GlobalAIStudio2027Bot on Telegram to load your saved projects.";
      container.appendChild(p);
      return;
    }
    try {
      const resp = await apiFetch("/api/projects");
      if (!resp.ok) return;
      const data = await resp.json();
      savedProjects = Array.isArray(data.projects) ? data.projects : [];
      $("dashProjectsCount").textContent = String(savedProjects.length);
      if (savedProjects.length === 0) {
        const empty = document.createElement("p");
        empty.className = "muted-note";
        empty.textContent = "No saved projects yet. Start one in Film Studio!";
        container.appendChild(empty);
        return;
      }
      savedProjects.forEach((proj) => {
        const card = document.createElement("div");
        card.className = "project-card";
        const title = document.createElement("div");
        title.className = "project-title";
        title.textContent = proj.title;
        const meta = document.createElement("div");
        meta.className = "project-meta";
        const gObj = filmGenres.find((g) => g.id === proj.genre);
        meta.textContent = `${gObj ? gObj.label : proj.genre} · ${proj.video_format} · ${(proj.scenes || []).length} scenes · ${proj.status}`;
        const btns = document.createElement("div");
        btns.className = "inline-actions";
        const btnOpen = document.createElement("button");
        btnOpen.type = "button"; btnOpen.className = "btn-secondary"; btnOpen.textContent = "Open in Editor";
        btnOpen.addEventListener("click", () => {
          loadProjectIntoEditor(proj);
          switchTab("film");
        });
        const btnDel = document.createElement("button");
        btnDel.type = "button"; btnDel.className = "btn-danger"; btnDel.textContent = "Delete";
        btnDel.addEventListener("click", async () => {
          await apiFetch(`/api/projects/${proj.id}`, { method: "DELETE" });
          await loadProjects();
        });
        btns.append(btnOpen, btnDel);
        card.append(title, meta, btns);
        container.appendChild(card);
      });
    } catch {
      // ignore load failure
    }
  }

  // ---------- Auth & Boot ----------

  async function loginWithTelegram() {
    if (!initData) {
      setBanner("Preview Mode: Open this Mini App inside @GlobalAIStudio2027Bot on Telegram to sign in and run AI generations.");
      updateCreditUI();
      return;
    }
    try {
      const resp = await fetch(`${apiBase()}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initData }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBanner(data.error || "Telegram authentication failed. Please reopen from the bot.");
        return;
      }
      sessionToken = data.session_token || "";
      currentUser = data.user || null;
      setBanner("");
      syncSettingsForm();
      updateCreditUI();
      renderProfile();
      await loadProjects();
    } catch {
      setBanner("Could not reach the authentication server.");
    }
  }

  async function refreshProfile() {
    if (!sessionToken && !initData) return;
    try {
      const resp = await apiFetch("/api/me");
      if (!resp.ok) return;
      currentUser = await resp.json();
      updateCreditUI();
      renderProfile();
    } catch {
      // ignore
    }
  }

  async function logoutSession() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    sessionToken = "";
    currentUser = null;
    savedProjects = [];
    updateCreditUI();
    renderProfile();
    showNotice("settingsNotice", "Signed out and revoked your active session token.", "ok");
  }

  async function savePreferences(overrides = {}) {
    if (!currentUser) {
      if (overrides.language) {
        currentLang = overrides.language;
        applyTranslations();
      }
      return;
    }
    const body = {
      language: $("setLang").value,
      preferred_format: $("setFormat").value,
      preferred_quality: $("setQuality").value,
      preferred_voice: $("setVoice").value,
      preferred_genre: $("setGenre").value,
      subtitles_enabled: $("setSubtitles").checked,
      bg_audio_enabled: $("setBgAudio").checked,
      notifications_enabled: $("setNotifications").checked,
      ...overrides,
    };
    const resp = await apiFetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      showNotice("settingsNotice", data.error || "Could not save settings.", "error");
      return;
    }
    currentUser = data.user || currentUser;
    syncSettingsForm();
    updateCreditUI();
    showNotice("settingsNotice", "Studio preferences saved.", "ok");
  }

  // ---------- Individual Tools ----------

  async function runMediaEndpoint(url, opts, { btnId, progId, noticeId, resultId, kind, dlName }) {
    hideNotice(noticeId);
    $(progId).classList.remove("hidden");
    $(btnId).disabled = true;
    try {
      const resp = await apiFetch(url, opts);
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        showNotice(noticeId, err.error || "Request failed.", "error");
        return;
      }
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const box = $(resultId);
      box.classList.remove("empty-preview");
      box.textContent = "";

      if (kind === "image") {
        const img = document.createElement("img");
        img.src = objUrl;
        box.appendChild(img);
      } else if (kind === "video") {
        const v = document.createElement("video");
        v.controls = true; v.playsInline = true; v.src = objUrl;
        box.appendChild(v);
      } else if (kind === "audio") {
        const a = document.createElement("audio");
        a.controls = true; a.src = objUrl;
        box.appendChild(a);
      }
      const link = document.createElement("a");
      link.href = objUrl;
      link.download = dlName;
      link.className = "btn-secondary";
      link.textContent = `Download ${dlName}`;
      box.appendChild(link);

      showNotice(noticeId, resp.headers.get("X-Studio-Notice") || "Generation completed.", "ok");
      refreshProfile();
    } catch {
      showNotice(noticeId, "Network error reaching studio server.", "error");
    } finally {
      $(progId).classList.add("hidden");
      $(btnId).disabled = false;
    }
  }

  function wireEvents() {
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll("[data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.goto));
    });
    $("quickLangSelect").addEventListener("change", (e) => {
      currentLang = e.target.value;
      $("setLang").value = currentLang;
      applyTranslations();
      if (currentUser) savePreferences({ language: currentLang });
    });
    $("filmGenre").addEventListener("change", updateFilmGenreNote);

    $("btnNewProject").addEventListener("click", () => {
      loadProjectIntoEditor(createBlankProject());
      showNotice("filmNotice", "Started a fresh film project draft.", "ok");
    });
    $("btnCreateFromProjects").addEventListener("click", () => {
      loadProjectIntoEditor(createBlankProject());
      switchTab("film");
    });
    $("btnSaveProject").addEventListener("click", () => saveCurrentProject(false));
    $("btnAddScene").addEventListener("click", () => {
      if ((activeProject.scenes || []).length >= 8) {
        showNotice("filmNotice", "Maximum 8 scenes per project.", "error");
        return;
      }
      activeProject.scenes.push({
        number: activeProject.scenes.length + 1,
        heading: `Scene ${activeProject.scenes.length + 1}`,
        durationSec: 5,
        narration: "",
        visualPrompt: "",
        cameraDirection: "Medium cinema shot",
      });
      renderScenes();
    });
    $("btnDevelopScreenplay").addEventListener("click", developProjectScreenplay);
    $("btnAssembleFilm").addEventListener("click", assembleProjectFilm);
    $("btnExportSrt").addEventListener("click", exportLocalSrt);
    $("btnExportTxt").addEventListener("click", exportLocalTxt);
    $("btnExportJson").addEventListener("click", exportLocalJson);

    $("btnImage").addEventListener("click", () => {
      const prompt = $("imgPrompt").value.trim();
      if (!prompt) { showNotice("imageNotice", "Enter a scene description first.", "error"); return; }
      runMediaEndpoint(
        "/api/image",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt,
            genre: $("imgGenre").value,
            character_sheet: $("imgCharacters").value.trim(),
            aspect_ratio: $("imgRatio").value,
          }),
        },
        { btnId: "btnImage", progId: "imageProgress", noticeId: "imageNotice", resultId: "imageResult", kind: "image", dlName: "studio_scene.png" }
      );
    });

    $("btnScript").addEventListener("click", async () => {
      const prompt = $("scriptPrompt").value.trim();
      if (!prompt) { showNotice("scriptNotice", "Enter a topic first.", "error"); return; }
      hideNotice("scriptNotice");
      $("scriptProgress").classList.remove("hidden");
      $("btnScript").disabled = true;
      try {
        const resp = await apiFetch("/api/script", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, genre: $("scriptGenre").value }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          showNotice("scriptNotice", data.error || "Script generation unavailable.", "error");
          return;
        }
        $("scriptResult").textContent = data.script || "";
        showNotice("scriptNotice", `Generated via Gemini (${data.model}).`, "ok");
        refreshProfile();
      } catch {
        showNotice("scriptNotice", "Network error generating script.", "error");
      } finally {
        $("scriptProgress").classList.add("hidden");
        $("btnScript").disabled = false;
      }
    });

    $("btnCopyScript").addEventListener("click", () => {
      const text = $("scriptResult").textContent || "";
      if (navigator.clipboard && text) navigator.clipboard.writeText(text).catch(() => {});
      showNotice("scriptNotice", "Copied script text to clipboard.", "ok");
    });

    $("btnScriptToFilm").addEventListener("click", () => {
      $("filmIdea").value = $("scriptPrompt").value.trim() || $("scriptResult").textContent.slice(0, 600);
      $("filmGenre").value = $("scriptGenre").value;
      updateFilmGenreNote();
      switchTab("film");
    });

    $("btnVideo").addEventListener("click", () => {
      const prompt = $("videoPrompt").value.trim();
      if (!prompt) { showNotice("videoNotice", "Enter a scene description first.", "error"); return; }
      runMediaEndpoint(
        "/api/video",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, genre: $("videoGenre").value }),
        },
        { btnId: "btnVideo", progId: "videoProgress", noticeId: "videoNotice", resultId: "videoResult", kind: "video", dlName: "studio_video.mp4" }
      );
    });

    $("btnImgVideo").addEventListener("click", () => {
      const file = $("imgFile").files && $("imgFile").files[0];
      if (!file) { showNotice("imgVideoNotice", "Select an image file first.", "error"); return; }
      const form = new FormData();
      form.append("image", file);
      form.append("prompt", $("imgVideoPrompt").value.trim() || "Animated camera push-in");
      runMediaEndpoint(
        "/api/image-video",
        { method: "POST", body: form },
        { btnId: "btnImgVideo", progId: "imgVideoProgress", noticeId: "imgVideoNotice", resultId: "imgVideoResult", kind: "video", dlName: "animated_scene.mp4" }
      );
    });

    $("btnVoice").addEventListener("click", () => {
      const text = $("voiceText").value.trim();
      if (!text) { showNotice("voiceNotice", "Enter narration text first.", "error"); return; }
      runMediaEndpoint(
        "/api/voice",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, gender: $("voiceGender").value }),
        },
        { btnId: "btnVoice", progId: "voiceProgress", noticeId: "voiceNotice", resultId: "voiceResult", kind: "audio", dlName: "narration.mp3" }
      );
    });

    $("btnSaveSettings").addEventListener("click", () => savePreferences());
    $("btnLoginSession").addEventListener("click", loginWithTelegram);
    $("btnLogoutSession").addEventListener("click", logoutSession);
  }

  async function boot() {
    populateGenreSelects();
    loadProjectIntoEditor(activeProject);
    applyTranslations();
    wireEvents();

    try {
      const resp = await fetch(`${apiBase()}/api/status`);
      if (resp.ok) {
        serverStatus = await resp.json();
        if (Array.isArray(serverStatus.film_genres) && serverStatus.film_genres.length > 0) {
          filmGenres = serverStatus.film_genres;
          populateGenreSelects();
        }
        renderEngineStatus();
      }
    } catch {
      // ignore status error
    }

    await loginWithTelegram();
  }

  boot();
})();
