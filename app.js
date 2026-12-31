/* GLOBAL AI STUDIO — Telegram Mini App Client (Android-first) */
(function () {
  "use strict";

  var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  var ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
  var VALID_TABS = [
    "text-video",
    "image-video",
    "image-gen",
    "script",
    "voice",
    "movie",
    "settings",
  ];

  var I18N = {
    en: {
      tv_title: "Text-to-Video",
      iv_title: "Image-to-Video",
      ig_title: "AI Image Generator",
      sc_title: "AI Script Writer",
      vo_title: "AI Voice Generator",
      vo_desc:
        "Real MP3 speech via edge-tts for English & Amharic (Male/Female). Tigrinya currently falls back to Amharic voice with a notice.",
      mv_title: "AI Movie Maker",
      mv_desc:
        "Combines a 3-scene script, voice narration, and video (real API or labeled FFmpeg storyboard preview). Always discloses fallbacks honestly.",
      st_title: "Language & Settings",
      st_desc: "Your choices sync directly with @GlobalAIStudio2027Bot on Railway.",
      prompt_label: "Scene Description",
      photo_label: "Choose Photo (max 5 MB)",
      caption_label: "Motion / Scene Note",
      ig_prompt_label: "Image Description",
      topic_label: "Video Topic or Idea",
      voice_text_label: "Text to Speak (max 600 chars)",
      voice_gender_label: "Voice Gender",
      story_label: "Story Idea",
      lang_label: "Language",
      format_label: "Format",
      quality_label: "Quality",
      genre_label: "Genre",
      tv_cta: "Generate Video",
      iv_cta: "Animate Photo",
      ig_cta: "Generate Image",
      sc_cta: "Write Script",
      vo_cta: "Generate Voice MP3",
      mv_cta: "Create Mini Movie",
      save_cta: "Save Settings",
      payments_note:
        "Payments (Telebirr, Bank of Abyssinia, CBE) are not enabled yet during this prototype stage.",
      nav_tv: "Video",
      nav_iv: "Img→Vid",
      nav_ig: "AI Img",
      nav_sc: "Script",
      nav_vo: "Voice",
      nav_mv: "Movie",
      saved_ok: "Settings saved to your Telegram profile.",
      working: "Working... please wait",
      need_prompt: "Please enter a prompt or description first.",
      need_image: "Please choose a JPG, PNG, or WebP photo first.",
      image_too_big: "Image is larger than 5 MB. Please choose a smaller photo.",
      image_bad_type: "Unsupported image format. Please choose JPG, PNG, or WebP.",
      open_in_tg:
        "This action requires Telegram authentication. Open @GlobalAIStudio2027Bot in Telegram and tap Open Studio Mini App.",
    },
    ti: {
      tv_title: "ካብ ጽሑፍ ቪድዮ",
      iv_title: "ካብ ስእሊ ቪድዮ",
      ig_title: "AI ስእሊ ፍጠር",
      sc_title: "AI ጸሓፊ ስክሪፕት",
      vo_title: "AI ድምጺ",
      vo_desc:
        "ብ edge-tts ናይ እንግሊዝኛን ኣማርኛን ድምጺ MP3 ይፈጥር (ኣንስተይቲ/ተባዕታይ)። ንትግርኛ ግን ክሳብ ሕጂ ብኣማርኛ fallback እዩ።",
      mv_title: "AI ፊልም",
      mv_desc: "ስክሪፕት፣ ድምጽን ቪድዮን (ናይ ብሓቂ API ወይ FFmpeg storyboard ቅድመ-ዕይታ) የዋህድ።",
      st_title: "ቋንቋን ቅንብራትን",
      st_desc: "ቅንብራትኩም ምስ @GlobalAIStudio2027Bot ኣብ Railway ብቐጥታ ይዛመድ።",
      prompt_label: "መግለጺ ትርኢት",
      photo_label: "ስእሊ ምረጹ (ክሳብ 5 MB)",
      caption_label: "መግለጺ ምንቅስቓስ",
      ig_prompt_label: "መግለጺ ስእሊ",
      topic_label: "ኣርእስቲ ወይ ሓሳብ",
      voice_text_label: "ናብ ድምጺ ዝቕየር ጽሑፍ (ክሳብ 600 ፊደላት)",
      voice_gender_label: "ዓይነት ድምጺ",
      story_label: "ናይ ዛንታ ሓሳብ",
      lang_label: "ቋንቋ",
      format_label: "ቅርጺ",
      quality_label: "ጽሬት",
      genre_label: "ዓይነት",
      tv_cta: "ቪድዮ ፍጠር",
      iv_cta: "ስእሊ ኣንቀሳቕስ",
      ig_cta: "AI ስእሊ ፍጠር",
      sc_cta: "ስክሪፕት ጽሓፍ",
      vo_cta: "ድምጺ MP3 ፍጠር",
      mv_cta: "ሓጺር ፊልም ፍጠር",
      save_cta: "ቅንብራት ዓቅብ",
      payments_note: "ክፍሊታት (Telebirr፣ ባንክ ኣቢሲንያ፣ CBE) ኣብዚ ፈተነ መድረኽ ኣይተኸፍቱን።",
      nav_tv: "ቪድዮ",
      nav_iv: "ስእሊ→ቪድዮ",
      nav_ig: "AI ስእሊ",
      nav_sc: "ስክሪፕት",
      nav_vo: "ድምጺ",
      nav_mv: "ፊልም",
      saved_ok: "ቅንብራትኩም ኣብ Telegram ፕሮፋይልኩም ተዓቂቡ ኣሎ።",
      working: "ይስራሕ ኣሎ... በጃኹም ተጸበዩ",
      need_prompt: "በጃኹም መጀመርታ ጽሑፍ ወይ መግለጺ ኣእትዉ።",
      need_image: "በጃኹም መጀመርታ JPG/PNG/WebP ስእሊ ምረጹ።",
      image_too_big: "እቲ ስእሊ ካብ 5 MB ዝዓቢ እዩ። ንእሽቶ ስእሊ ምረጹ።",
      image_bad_type: "ዘይድገፍ ዓይነት ስእሊ እዩ። JPG፣ PNG ወይ WebP ምረጹ።",
      open_in_tg:
        "እዚ ስራሕ ናይ Telegram ምርግጋጽ የድልዮ። ኣብ Telegram ናብ @GlobalAIStudio2027Bot ኣቲኹም Open Studio Mini App ጠውቑ።",
    },
    am: {
      tv_title: "ከጽሑፍ ቪዲዮ",
      iv_title: "ከምስል ቪዲዮ",
      ig_title: "AI ምስል ፍጠር",
      sc_title: "AI ስክሪፕት",
      vo_title: "AI ድምፅ",
      vo_desc:
        "በ edge-tts ለእንግሊዝኛ እና ለአማርኛ ትክክለኛ MP3 ድምፅ ይሰራል (ሴት/ወንድ)። ትግርኛ ለጊዜው የአማርኛ ድምፅን እንደ fallback ይጠቀማል።",
      mv_title: "AI ፊልም",
      mv_desc: "ስክሪፕት፣ ድምፅ እና ቪዲዮን (እውነተኛ API ወይም FFmpeg storyboard ቅድመ-ዕይታ) ያዘጋጃል።",
      st_title: "ቋንቋ እና ቅንብሮች",
      st_desc: "ምርጫዎችዎ በRailway ላይ ከ@GlobalAIStudio2027Bot ጋር በቀጥታ ይመሳሰላሉ።",
      prompt_label: "የትዕይንት መግለጫ",
      photo_label: "ፎቶ ይምረጡ (እስከ 5 MB)",
      caption_label: "የእንቅስቃሴ መግለጫ",
      ig_prompt_label: "የምስል መግለጫ",
      topic_label: "ርዕስ ወይም ሀሳብ",
      voice_text_label: "ወደ ድምፅ የሚቀየር ጽሑፍ (እስከ 600 ፊደላት)",
      voice_gender_label: "የድምፅ ምርጫ",
      story_label: "የታሪክ ሀሳብ",
      lang_label: "ቋንቋ",
      format_label: "መጠን",
      quality_label: "ጥራት",
      genre_label: "ዘውግ",
      tv_cta: "ቪዲዮ ፍጠር",
      iv_cta: "ፎቶ አንቀሳቅስ",
      ig_cta: "AI ምስል ፍጠር",
      sc_cta: "ስክሪፕት ጻፍ",
      vo_cta: "ድምፅ MP3 ፍጠር",
      mv_cta: "አጭር ፊልም ፍጠር",
      save_cta: "ቅንብሮችን አስቀምጥ",
      payments_note: "ክፍያዎች (Telebirr፣ አቢሲንያ ባንክ፣ CBE) በዚህ የሙከራ ደረጃ ገና አልተከፈቱም።",
      nav_tv: "ቪዲዮ",
      nav_iv: "ምስል→ቪዲዮ",
      nav_ig: "AI ምስል",
      nav_sc: "ስክሪፕት",
      nav_vo: "ድምፅ",
      nav_mv: "ፊልም",
      saved_ok: "ቅንብሮችዎ በTelegram መገለጫዎ ተቀምጠዋል።",
      working: "እየተሰራ ነው... እባክዎ ይጠብቁ",
      need_prompt: "እባክዎ መጀመሪያ ጽሑፍ ወይም መግለጫ ያስገቡ።",
      need_image: "እባክዎ መጀመሪያ JPG/PNG/WebP ፎቶ ይምረጡ።",
      image_too_big: "ፎቶው ከ5 MB በላይ ነው። እባክዎ ትንሽ ፎቶ ይምረጡ።",
      image_bad_type: "ያልተደገፈ የፎቶ አይነት ነው። JPG፣ PNG ወይም WebP ይምረጡ።",
      open_in_tg:
        "ይህ ተግባር የTelegram ማረጋገጫ ያስፈልገዋል። በTelegram ወደ @GlobalAIStudio2027Bot ገብተው Open Studio Mini App ይጫኑ።",
    },
  };

  function init() {
    var tg = null;
    try {
      tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
      if (tg) {
        if (typeof tg.ready === "function") tg.ready();
        if (typeof tg.expand === "function") tg.expand();
        if (tg.colorScheme === "light") {
          document.body.classList.add("light-theme");
        }
        if (typeof tg.onEvent === "function") {
          tg.onEvent("themeChanged", function () {
            document.body.classList.toggle("light-theme", tg.colorScheme === "light");
          });
        }
      }
    } catch (err) {
      console.warn("Telegram WebApp init warning:", err);
    }

    var currentLang = "en";
    var currentPrefs = {
      language: "en",
      preferred_format: "9:16",
      preferred_quality: "480p",
      preferred_voice: "female",
      preferred_genre: "cinematic",
    };
    var activeBlobUrls = [];

    function t(key) {
      var bucket = I18N[currentLang] || I18N.en;
      return bucket[key] || I18N.en[key] || key;
    }

    function getInitData() {
      return tg && typeof tg.initData === "string" ? tg.initData : "";
    }

    function authHeaders() {
      var headers = {};
      var initData = getInitData();
      if (initData) headers["X-Telegram-Init-Data"] = initData;
      return headers;
    }

    function apiUrl(path) {
      return "./" + path.replace(/^\/+/, "");
    }

    function haptic() {
      try {
        if (
          tg &&
          tg.HapticFeedback &&
          typeof tg.HapticFeedback.selectionChanged === "function" &&
          typeof tg.isVersionAtLeast === "function" &&
          tg.isVersionAtLeast("6.1")
        ) {
          tg.HapticFeedback.selectionChanged();
        }
      } catch (err) {
        // Ignore outside Telegram
      }
    }

    function safeScrollTop() {
      try {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (err) {
        window.scrollTo(0, 0);
      }
    }

    function setTag(id, text, cls) {
      var el = document.getElementById(id);
      if (!el) return;
      el.textContent = text;
      el.className = "mode-tag " + cls;
    }

    function updateMetaRow() {
      var row = document.getElementById("tv-meta-row");
      if (!row) return;
      row.textContent =
        currentPrefs.preferred_format +
        " · " +
        currentPrefs.preferred_quality +
        " · " +
        currentPrefs.preferred_genre;
    }

    function applyLanguage(lang) {
      currentLang = I18N[lang] ? lang : "en";
      var dict = I18N[currentLang];
      var nodes = document.querySelectorAll("[data-i18n]");
      for (var i = 0; i < nodes.length; i += 1) {
        var el = nodes[i];
        var key = el.getAttribute("data-i18n");
        if (dict[key]) el.textContent = dict[key];
      }
      updateMetaRow();
    }

    function showTab(target, shouldScroll) {
      if (VALID_TABS.indexOf(target) === -1) return;
      haptic();

      var panels = document.querySelectorAll(".panel");
      for (var i = 0; i < panels.length; i += 1) {
        panels[i].classList.toggle("active", panels[i].getAttribute("data-tab") === target);
      }

      var navButtons = document.querySelectorAll(".nav-btn");
      for (var j = 0; j < navButtons.length; j += 1) {
        var active = navButtons[j].getAttribute("data-target") === target;
        navButtons[j].classList.toggle("active", active);
        navButtons[j].setAttribute("aria-selected", active ? "true" : "false");
      }

      var quickButtons = document.querySelectorAll(".quick-btn");
      for (var k = 0; k < quickButtons.length; k += 1) {
        quickButtons[k].classList.toggle(
          "active",
          quickButtons[k].getAttribute("data-target") === target
        );
      }

      if (window.location.hash !== "#" + target) {
        try {
          window.history.replaceState(null, "", "#" + target);
        } catch (err) {
          // Ignore restricted history APIs
        }
      }

      if (shouldScroll !== false) safeScrollTop();
    }

    var bottomNav = document.querySelector(".bottom-nav");
    if (bottomNav) {
      bottomNav.addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest(".nav-btn") : null;
        if (btn) showTab(btn.getAttribute("data-target"), true);
      });
    }

    var quickActions = document.querySelector(".quick-actions");
    if (quickActions) {
      quickActions.addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest(".quick-btn") : null;
        if (btn) showTab(btn.getAttribute("data-target"), true);
      });
    }

    var quickLangBtn = document.getElementById("quick-lang-btn");
    if (quickLangBtn) {
      quickLangBtn.addEventListener("click", function () {
        showTab("settings", true);
      });
    }

    window.addEventListener("hashchange", function () {
      var hashTab = window.location.hash.replace(/^#/, "");
      if (VALID_TABS.indexOf(hashTab) !== -1) showTab(hashTab, false);
    });

    function setResultMessage(id, text, kind) {
      var box = document.getElementById(id);
      if (!box) return;
      box.className = "result-box" + (kind ? " " + kind : "");
      box.textContent = text;
      box.classList.remove("hidden");
    }

    function readApiError(res, fallback) {
      return res
        .text()
        .then(function (raw) {
          try {
            var parsed = JSON.parse(raw);
            if (parsed && parsed.error) return String(parsed.error);
          } catch (err) {
            // Non-JSON HTML error page
          }
          if (res.status === 401) return t("open_in_tg");
          if (res.status === 404) {
            return "Backend endpoint not found (HTTP 404). Make sure Railway is running the latest bot.py with miniapp_server.py.";
          }
          if (res.status === 413) return t("image_too_big");
          if (res.status === 429) return "Rate limit or daily allowance reached. Please try again later.";
          if (res.status === 503) return "Service requires API configuration on Railway.";
          return fallback + " (HTTP " + res.status + ")";
        })
        .catch(function () {
          return fallback + " (HTTP " + res.status + ")";
        });
    }

    function renderMediaResult(id, blob, mime, filename, notice) {
      var box = document.getElementById(id);
      if (!box) return;
      var url = URL.createObjectURL(blob);
      activeBlobUrls.push(url);
      box.className = "result-box";
      box.innerHTML = "";

      if (mime.indexOf("image/") === 0) {
        var img = document.createElement("img");
        img.src = url;
        img.alt = filename;
        img.className = "result-img";
        box.appendChild(img);
      } else {
        var tag = mime.indexOf("audio/") === 0 ? "audio" : "video";
        var media = document.createElement(tag);
        media.src = url;
        media.controls = true;
        media.playsInline = true;
        media.className = "result-media";
        box.appendChild(media);
      }

      var link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.className = "download-link";
      link.textContent = "Download " + filename;
      box.appendChild(link);

      if (notice) {
        var note = document.createElement("div");
        note.className = "result-note";
        note.textContent = notice;
        box.appendChild(note);
      }
      box.classList.remove("hidden");
    }

    function renderScriptResult(id, scriptText, metaText) {
      var box = document.getElementById(id);
      if (!box) return;
      box.className = "result-box ok";
      box.innerHTML = "";

      var content = document.createElement("div");
      content.textContent = scriptText;
      box.appendChild(content);

      if (metaText) {
        var meta = document.createElement("div");
        meta.className = "result-note";
        meta.textContent = metaText;
        box.appendChild(meta);
      }

      var copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "copy-btn";
      copyBtn.textContent = "Copy Script";
      copyBtn.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard
            .writeText(scriptText)
            .then(function () {
              copyBtn.textContent = "Copied!";
              setTimeout(function () {
                copyBtn.textContent = "Copy Script";
              }, 1500);
            })
            .catch(function () {
              copyBtn.textContent = "Select text to copy";
            });
        } else {
          copyBtn.textContent = "Select text to copy";
        }
      });
      box.appendChild(copyBtn);
      box.classList.remove("hidden");
    }

    function updateQuotaLabel(used, limit, plan) {
      var el = document.getElementById("quota-label");
      if (!el) return;
      el.textContent = plan + " · " + used + "/" + limit + " today";
    }

    function loadBackendStatus() {
      var banner = document.getElementById("backend-banner");
      if (!banner) return;
      fetch(apiUrl("api/status"))
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then(function (data) {
          var isDemo = data.video_is_demo || data.video_mode === "storyboard_demo";
          var videoStatus = isDemo
            ? "Video: Storyboard Demo (not AI)"
            : "Video: " + data.video_mode;
          var imageStatus = data.image_configured
            ? "Image: " + data.image_provider
            : "Image: Key Needed";
          var scriptStatus = data.gemini_configured
            ? "Script: Gemini Ready"
            : "Script: Add GEMINI_API_KEY";
          banner.textContent = videoStatus + " · " + imageStatus + " · " + scriptStatus;

          if (isDemo) {
            setTag("tv-mode-tag", "Demo Storyboard", "demo");
            setTag("iv-mode-tag", "Demo Storyboard", "demo");
            setTag("mv-mode-tag", "Demo Video", "demo");
            document.getElementById("tv-mode-note").textContent =
              "Demo mode active: renders a watermarked FFmpeg MP4 storyboard preview (NOT real AI video). Set VIDEO_PROVIDER=gemini_omni or replicate on Railway for real video.";
            document.getElementById("iv-mode-note").textContent =
              "Demo mode active: upload a JPG/PNG/WebP photo (max 5 MB) for an FFmpeg zoom preview (NOT real AI video). Set VIDEO_PROVIDER=gemini_omni or replicate on Railway.";
          } else {
            setTag("tv-mode-tag", data.video_mode, "ok");
            setTag("iv-mode-tag", data.video_mode, "ok");
            setTag("mv-mode-tag", data.video_mode, "ok");
            document.getElementById("tv-mode-note").textContent =
              "Real video provider active: " + data.video_mode + " (" + (data.video_model || "configured") + ").";
            document.getElementById("iv-mode-note").textContent =
              "Real image-to-video provider active: " + data.video_mode + ". Upload a JPG/PNG/WebP photo (max 5 MB).";
          }

          if (data.image_configured) {
            setTag("ig-mode-tag", data.image_provider, "ok");
            document.getElementById("ig-mode-note").textContent =
              "Real image generator configured: " + data.image_provider + " (" + (data.image_model || "") + ").";
          } else {
            setTag("ig-mode-tag", "Key Required", "warn");
            document.getElementById("ig-mode-note").textContent =
              "Not configured yet. Set a billing-enabled GEMINI_API_KEY (IMAGE_PROVIDER=gemini) or set IMAGE_PROVIDER=huggingface + HF_API_TOKEN on Railway.";
          }

          if (data.gemini_configured) {
            setTag("sc-mode-tag", "Gemini Ready", "ok");
            document.getElementById("sc-mode-note").textContent =
              "Connected to Gemini Interactions API (" + (data.gemini_model || "gemini-helium") + ").";
          } else {
            setTag("sc-mode-tag", "Key Required", "warn");
            document.getElementById("sc-mode-note").textContent =
              "Add GEMINI_API_KEY in Railway Variables to enable real script generation.";
          }
        })
        .catch(function () {
          banner.textContent =
            "Backend API not reachable right now. UI buttons work, and generation requires the Railway server (bot.py + miniapp_server.py).";
          setTag("ig-mode-tag", "Offline", "warn");
          setTag("sc-mode-tag", "Offline", "warn");
        });
    }

    function loadProfile() {
      var warning = document.getElementById("telegram-warning");
      if (!getInitData()) {
        if (warning) warning.classList.remove("hidden");
        return;
      }
      fetch(apiUrl("api/me"), { headers: authHeaders() })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then(function (user) {
          if (warning) warning.classList.add("hidden");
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
        })
        .catch(function () {
          if (warning) warning.classList.remove("hidden");
        });
    }

    function refreshQuota() {
      if (!getInitData()) return;
      fetch(apiUrl("api/me"), { headers: authHeaders() })
        .then(function (res) {
          return res.ok ? res.json() : null;
        })
        .then(function (user) {
          if (user) updateQuotaLabel(user.daily_used, user.daily_limit, user.plan_name);
        })
        .catch(function () {
          // Silent refresh failure
        });
    }

    // Image preview & validation
    var ivFileInput = document.getElementById("iv-file");
    if (ivFileInput) {
      ivFileInput.addEventListener("change", function (ev) {
        var file = ev.target.files && ev.target.files[0];
        var preview = document.getElementById("iv-preview");
        var meta = document.getElementById("iv-file-meta");
        if (!file) {
          preview.classList.add("hidden");
          meta.classList.add("hidden");
          return;
        }
        if (file.type && ALLOWED_IMAGE_TYPES.indexOf(file.type) === -1) {
          setResultMessage("res-image-video", t("image_bad_type"), "error");
          ev.target.value = "";
          preview.classList.add("hidden");
          meta.classList.add("hidden");
          return;
        }
        if (file.size > MAX_IMAGE_BYTES) {
          setResultMessage("res-image-video", t("image_too_big"), "error");
          ev.target.value = "";
          preview.classList.add("hidden");
          meta.classList.add("hidden");
          return;
        }
        var url = URL.createObjectURL(file);
        activeBlobUrls.push(url);
        preview.src = url;
        preview.classList.remove("hidden");
        meta.textContent = file.name + " (" + (file.size / 1024).toFixed(0) + " KB)";
        meta.classList.remove("hidden");
        var resBox = document.getElementById("res-image-video");
        if (resBox && resBox.classList.contains("error")) resBox.classList.add("hidden");
      });
    }

    // Instant language preview when changing Language dropdown
    var setLangEl = document.getElementById("set-lang");
    if (setLangEl) {
      setLangEl.addEventListener("change", function () {
        currentPrefs.language = setLangEl.value;
        applyLanguage(setLangEl.value);
      });
    }

    // Save Settings
    var formSettings = document.getElementById("form-settings");
    if (formSettings) {
      formSettings.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var btn = document.getElementById("btn-save-settings");
        var payload = {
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
          setResultMessage(
            "res-settings",
            "Language updated in preview. " + t("open_in_tg"),
            ""
          );
          return;
        }

        btn.disabled = true;
        fetch(apiUrl("api/settings"), {
          method: "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()),
          body: JSON.stringify(payload),
        })
          .then(function (res) {
            if (!res.ok) {
              return readApiError(res, "Could not save settings").then(function (msg) {
                setResultMessage("res-settings", msg, "error");
              });
            }
            setResultMessage("res-settings", t("saved_ok"), "ok");
          })
          .catch(function () {
            setResultMessage("res-settings", "Network error while saving settings.", "error");
          })
          .finally(function () {
            btn.disabled = false;
          });
      });
    }

    // AI Image Generator
    var formImageGen = document.getElementById("form-image-gen");
    if (formImageGen) {
      formImageGen.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var promptEl = document.getElementById("ig-prompt");
        var prompt = promptEl ? promptEl.value.trim() : "";
        if (!prompt) {
          setResultMessage("res-image-gen", t("need_prompt"), "error");
          if (promptEl) promptEl.focus();
          return;
        }
        if (!getInitData()) {
          setResultMessage("res-image-gen", t("open_in_tg"), "error");
          return;
        }

        var ratio = document.getElementById("ig-ratio").value || "1:1";
        var btn = document.getElementById("btn-image-gen");
        btn.disabled = true;
        setResultMessage("res-image-gen", t("working"));
        fetch(apiUrl("api/image"), {
          method: "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()),
          body: JSON.stringify({ prompt: prompt, aspect_ratio: ratio }),
        })
          .then(function (res) {
            if (!res.ok) {
              return readApiError(res, "Image generation failed").then(function (msg) {
                setResultMessage("res-image-gen", msg, "error");
              });
            }
            var mime = (res.headers.get("Content-Type") || "image/png").split(";")[0];
            var ext = mime.indexOf("jpeg") !== -1 ? "jpg" : "png";
            var notice = res.headers.get("X-Studio-Notice") || "";
            return res.blob().then(function (blob) {
              renderMediaResult(
                "res-image-gen",
                blob,
                mime,
                "global_ai_studio_image." + ext,
                notice
              );
              refreshQuota();
            });
          })
          .catch(function () {
            setResultMessage(
              "res-image-gen",
              "Network error contacting AI Image Generator.",
              "error"
            );
          })
          .finally(function () {
            btn.disabled = false;
          });
      });
    }

    // Text-to-Video
    var formTextVideo = document.getElementById("form-text-video");
    if (formTextVideo) {
      formTextVideo.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var promptEl = document.getElementById("tv-prompt");
        var prompt = promptEl ? promptEl.value.trim() : "";
        if (!prompt) {
          setResultMessage("res-text-video", t("need_prompt"), "error");
          if (promptEl) promptEl.focus();
          return;
        }
        if (!getInitData()) {
          setResultMessage("res-text-video", t("open_in_tg"), "error");
          return;
        }

        var btn = document.getElementById("btn-text-video");
        btn.disabled = true;
        setResultMessage("res-text-video", t("working"));
        fetch(apiUrl("api/video"), {
          method: "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()),
          body: JSON.stringify({ prompt: prompt }),
        })
          .then(function (res) {
            if (!res.ok) {
              return readApiError(res, "Video generation failed").then(function (msg) {
                setResultMessage("res-text-video", msg, "error");
              });
            }
            var notice = res.headers.get("X-Studio-Notice") || "";
            return res.blob().then(function (blob) {
              renderMediaResult(
                "res-text-video",
                blob,
                "video/mp4",
                "global_ai_studio_video.mp4",
                notice
              );
              refreshQuota();
            });
          })
          .catch(function () {
            setResultMessage(
              "res-text-video",
              "Network error reaching the Railway bot server. Please check your connection and retry.",
              "error"
            );
          })
          .finally(function () {
            btn.disabled = false;
          });
      });
    }

    // Image-to-Video
    var formImageVideo = document.getElementById("form-image-video");
    if (formImageVideo) {
      formImageVideo.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var file = ivFileInput && ivFileInput.files ? ivFileInput.files[0] : null;
        if (!file) {
          setResultMessage("res-image-video", t("need_image"), "error");
          return;
        }
        if (file.size > MAX_IMAGE_BYTES) {
          setResultMessage("res-image-video", t("image_too_big"), "error");
          return;
        }
        if (!getInitData()) {
          setResultMessage("res-image-video", t("open_in_tg"), "error");
          return;
        }

        var prompt =
          document.getElementById("iv-prompt").value.trim() || "Animated image scene";
        var formData = new FormData();
        formData.append("image", file);
        formData.append("prompt", prompt);

        var btn = document.getElementById("btn-image-video");
        btn.disabled = true;
        setResultMessage("res-image-video", t("working"));
        fetch(apiUrl("api/image-video"), {
          method: "POST",
          headers: authHeaders(),
          body: formData,
        })
          .then(function (res) {
            if (!res.ok) {
              return readApiError(res, "Image-to-Video failed").then(function (msg) {
                setResultMessage("res-image-video", msg, "error");
              });
            }
            var notice = res.headers.get("X-Studio-Notice") || "";
            return res.blob().then(function (blob) {
              renderMediaResult(
                "res-image-video",
                blob,
                "video/mp4",
                "global_ai_studio_image_video.mp4",
                notice
              );
              refreshQuota();
            });
          })
          .catch(function () {
            setResultMessage(
              "res-image-video",
              "Network error uploading image. Please check your connection and retry.",
              "error"
            );
          })
          .finally(function () {
            btn.disabled = false;
          });
      });
    }

    // Script Writer
    var formScript = document.getElementById("form-script");
    if (formScript) {
      formScript.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var promptEl = document.getElementById("sc-prompt");
        var prompt = promptEl ? promptEl.value.trim() : "";
        if (!prompt) {
          setResultMessage("res-script", t("need_prompt"), "error");
          if (promptEl) promptEl.focus();
          return;
        }
        if (!getInitData()) {
          setResultMessage("res-script", t("open_in_tg"), "error");
          return;
        }

        var btn = document.getElementById("btn-script");
        btn.disabled = true;
        setResultMessage("res-script", t("working"));
        fetch(apiUrl("api/script"), {
          method: "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()),
          body: JSON.stringify({ prompt: prompt }),
        })
          .then(function (res) {
            if (!res.ok) {
              return readApiError(res, "Script generation failed").then(function (msg) {
                setResultMessage("res-script", msg, "error");
              });
            }
            return res.json().then(function (data) {
              var meta = "Generated by Gemini (" + (data.model || "gemini-helium") + ")";
              renderScriptResult("res-script", data.script || "", meta);
              refreshQuota();
            });
          })
          .catch(function () {
            setResultMessage("res-script", "Network error contacting script writer.", "error");
          })
          .finally(function () {
            btn.disabled = false;
          });
      });
    }

    // Voice Generator
    var formVoice = document.getElementById("form-voice");
    if (formVoice) {
      formVoice.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var textEl = document.getElementById("vo-text");
        var text = textEl ? textEl.value.trim() : "";
        if (!text) {
          setResultMessage("res-voice", t("need_prompt"), "error");
          if (textEl) textEl.focus();
          return;
        }
        if (!getInitData()) {
          setResultMessage("res-voice", t("open_in_tg"), "error");
          return;
        }

        var gender = document.getElementById("vo-gender").value;
        var btn = document.getElementById("btn-voice");
        btn.disabled = true;
        setResultMessage("res-voice", t("working"));
        fetch(apiUrl("api/voice"), {
          method: "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()),
          body: JSON.stringify({ text: text, gender: gender }),
        })
          .then(function (res) {
            if (!res.ok) {
              return readApiError(res, "Voice generation failed").then(function (msg) {
                setResultMessage("res-voice", msg, "error");
              });
            }
            var voiceName = res.headers.get("X-Voice-Name") || "";
            var disclosure = res.headers.get("X-Studio-Notice") || "";
            return res.blob().then(function (blob) {
              renderMediaResult(
                "res-voice",
                blob,
                "audio/mpeg",
                "global_ai_studio_voice.mp3",
                "Voice: " + voiceName + (disclosure ? "\n" + disclosure : "")
              );
              refreshQuota();
            });
          })
          .catch(function () {
            setResultMessage("res-voice", "Network error generating voice.", "error");
          })
          .finally(function () {
            btn.disabled = false;
          });
      });
    }

    // AI Movie Maker
    var formMovie = document.getElementById("form-movie");
    if (formMovie) {
      formMovie.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var ideaEl = document.getElementById("mv-idea");
        var idea = ideaEl ? ideaEl.value.trim() : "";
        if (!idea) {
          setResultMessage("res-movie", t("need_prompt"), "error");
          if (ideaEl) ideaEl.focus();
          return;
        }
        if (!getInitData()) {
          setResultMessage("res-movie", t("open_in_tg"), "error");
          return;
        }

        var btn = document.getElementById("btn-movie");
        btn.disabled = true;
        setResultMessage("res-movie", t("working"));
        fetch(apiUrl("api/movie"), {
          method: "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()),
          body: JSON.stringify({ idea: idea }),
        })
          .then(function (res) {
            if (!res.ok) {
              return readApiError(res, "Mini movie creation failed").then(function (msg) {
                setResultMessage("res-movie", msg, "error");
              });
            }
            return res.json().then(function (data) {
              var binStr = atob(data.video_base64 || "");
              var bytes = new Uint8Array(binStr.length);
              for (var i = 0; i < binStr.length; i += 1) {
                bytes[i] = binStr.charCodeAt(i);
              }
              var blob = new Blob([bytes], { type: "video/mp4" });
              var notice = [
                data.script_notice,
                data.notice,
                data.voice_disclosure,
                data.script,
              ]
                .filter(Boolean)
                .join("\n\n");
              renderMediaResult(
                "res-movie",
                blob,
                "video/mp4",
                "global_ai_studio_movie.mp4",
                notice
              );
              refreshQuota();
            });
          })
          .catch(function () {
            setResultMessage("res-movie", "Network error creating movie.", "error");
          })
          .finally(function () {
            btn.disabled = false;
          });
      });
    }

    window.addEventListener("beforeunload", function () {
      activeBlobUrls.forEach(function (u) {
        URL.revokeObjectURL(u);
      });
    });

    var initialTab = window.location.hash.replace(/^#/, "");
    if (VALID_TABS.indexOf(initialTab) !== -1) {
      showTab(initialTab, false);
    }

    loadBackendStatus();
    loadProfile();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
