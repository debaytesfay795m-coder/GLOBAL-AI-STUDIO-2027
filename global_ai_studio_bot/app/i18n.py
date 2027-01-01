"""Multilingual UI strings for Tigrinya (ti), English (en), and Amharic (am)."""
from __future__ import annotations

from typing import Dict

SUPPORTED_LANGUAGES: Dict[str, str] = {
    "ti": "ትግርኛ",
    "en": "English",
    "am": "አማርኛ",
}

STRINGS: Dict[str, Dict[str, str]] = {
    "en": {
        "welcome": (
            "Welcome to GLOBAL AI STUDIO\n\n"
            "Create AI scripts, voices, and short watermarked videos right from Telegram.\n"
            "Choose a service below or send any prompt (we detect your language automatically)."
        ),
        "choose_lang": "Choose your preferred language:",
        "lang_updated": "Language updated to English.",
        "menu_text_video": "Text-to-Video",
        "menu_image_video": "Image-to-Video",
        "menu_image_gen": "AI Image Generator",
        "menu_script": "AI Script Writer",
        "menu_voice": "AI Voice Generator",
        "menu_movie": "AI Movie Maker",
        "menu_profile": "Profile",
        "menu_history": "My History",
        "menu_settings": "Settings",
        "menu_plans": "Plans",
        "menu_help": "Help",
        "menu_back": "Back to Menu",
        "prompt_text_video": "Send a short description of the video scene you want to create.",
        "prompt_image_video": "Send a photo with a short caption describing how it should move.",
        "prompt_image_gen": "Describe the image you want the AI Image Generator to create.",
        "prompt_script": "Send your topic or idea and I will write a video script with scenes.",
        "prompt_voice": "Send the text you want converted to speech (Male or Female voice).",
        "prompt_movie": "Send your story idea and I will plan a multi-scene mini movie.",
        "prompt_feedback": "Send your feedback or bug report. Admins will review it privately.",
        "feedback_saved": "Thank you! Your feedback has been saved for the GLOBAL AI STUDIO team.",
        "quota_exceeded": "You reached your daily free limit ({used}/{limit}). It resets tomorrow UTC. Use /plans to view future upgrades.",
        "rate_limited": "Please slow down. You sent too many requests in one minute.",
        "banned": "Your account is currently suspended. Contact an admin if you believe this is a mistake.",
        "unsafe_prompt": "This prompt cannot be processed because it violates safety rules: {reason}",
        "help_text": (
            "GLOBAL AI STUDIO Commands\n"
            "/start — Open main menu\n"
            "/create — Start a video, script, or voice\n"
            "/settings — Language, format, quality & voice\n"
            "/profile — Your plan and daily allowance\n"
            "/history — View, download, or delete past items\n"
            "/plans — Free & future paid plans\n"
            "/feedback — Send suggestions to the team\n"
            "/help — Show this guide\n\n"
            "Privacy: We only store your Telegram ID, preferences, usage counts, and creation metadata."
        ),
        "plans_text": (
            "GLOBAL AI STUDIO Plans (Prototype)\n\n"
            "• Free — 3 credits/day, 480p demo preview, GLOBAL AI STUDIO watermark.\n"
            "• Creator (Coming Soon) — 15 credits/day, up to 720p HD.\n"
            "• Pro (Coming Soon) — 40 credits/day, up to 1080p Full HD (4K only where supported).\n\n"
            "Future local payments: Telebirr, Bank of Abyssinia, and CBE.\n"
            "Payments are disabled during this prototype phase."
        ),
        "settings_text": (
            "Your Studio Settings\n\n"
            "• Language: {lang}\n"
            "• Format: {fmt}\n"
            "• Quality: {quality}\n"
            "• Voice: {voice}\n"
            "• Genre: {genre}\n\n"
            "Note: Dark/light mode follows your Telegram app theme."
        ),
        "profile_text": (
            "Your Profile\n\n"
            "• Telegram ID: {user_id}\n"
            "• Plan: {plan}\n"
            "• Used today: {used}/{limit}\n"
            "• Total creations: {total}\n"
            "• Language: {lang}"
        ),
        "history_empty": "You have no saved creations yet. Tap /start to create your first item!",
        "history_deleted": "Item deleted from your history.",
        "progress_safety": "Step 1/4: Checking prompt safety...",
        "progress_script": "Step 2/4: Writing scenes & script...",
        "progress_render": "Step 3/4: Preparing media & watermark...",
        "progress_upload": "Step 4/4: Sending to Telegram...",
        "admin_only": "This command is restricted to GLOBAL AI STUDIO administrators.",
    },
    "ti": {
        "welcome": (
            "እንቋዕ ብደሓን መጻእኩም ናብ GLOBAL AI STUDIO\n\n"
            "ብቐጥታ ኣብ Telegram AI ስክሪፕት፣ ድምጺን ሓጸርቲ ቪድዮታትን (ምስ GLOBAL AI STUDIO ማርክ) ፍጠሩ።\n"
            "ካብ ታሕቲ ኣገልግሎት ምረጹ ወይ ሓሳብኩም ልኣኹ (ቋንቋኹም ብኣውቶማቲክ ክንፍለጦ ኢና)።"
        ),
        "choose_lang": "ዝመረጽኩሞ ቋንቋ ምረጹ:",
        "lang_updated": "ቋንቋ ናብ ትግርኛ ተቐይሩ ኣሎ።",
        "menu_text_video": "ካብ ጽሑፍ ቪድዮ",
        "menu_image_video": "ካብ ስእሊ ቪድዮ",
        "menu_image_gen": "AI ስእሊ ፍጠር",
        "menu_script": "AI ጸሓፊ ስክሪፕት",
        "menu_voice": "AI ድምጺ",
        "menu_movie": "AI ፊልም",
        "menu_profile": "ፕሮፋይል",
        "menu_history": "ታሪኸይ",
        "menu_settings": "ቅንብራት",
        "menu_plans": "መደባት",
        "menu_help": "ሓገዝ",
        "menu_back": "ናብ መጀመርታ",
        "prompt_text_video": "ክትፈጥሩዎ እትደልዩ ናይ ቪድዮ ትርኢት ብሓጺሩ ግለጹ።",
        "prompt_image_video": "ስእሊ ምስ ሓጺር መግለጺ ምንቅስቓስ ልኣኹ።",
        "prompt_image_gen": "AI ክፈጥሮ እትደልዩ ስእሊ ብሓጺሩ ግለጹ።",
        "prompt_script": "ኣርእስትኹም ልኣኹ፣ ስክሪፕት ምስ ትርኢታት ክጽሕፈልኩም እየ።",
        "prompt_voice": "ናብ ድምጺ ክቕየር እትደልዩ ጽሑፍ ልኣኹ።",
        "prompt_movie": "ናይ ዛንታ ሓሳብኩም ልኣኹ፣ ብብዙሕ ትርኢት ዝተሰርሐ ፊልም ክመድብ እየ።",
        "prompt_feedback": "ርኢቶኹም ወይ ጸገም ልኣኹ። ኣመሓደርቲ ብውልቂ ክርእይዎ እዮም።",
        "feedback_saved": "የቐንየልና! ርኢቶኹም ንጉጅለ GLOBAL AI STUDIO ተቐሚጡ ኣሎ።",
        "quota_exceeded": "ናይ ሎሚ ነጻ ዕቀንኩም ({used}/{limit}) ተወዲኡ ኣሎ። ጽባሕ ክሕደስ እዩ።",
        "rate_limited": "በጃኹም ቁሩብ ተጸበዩ፣ ኣብ ሓንቲ ደቂቕ ብዙሕ ሕቶ ልኢኽኩም።",
        "banned": "ኣካውንትኩም ንግዚኡ ተዓጊቱ ኣሎ።",
        "unsafe_prompt": "እዚ ሕቶ ብመሰረት ሕጊ ድሕንነት ክስራሕ ኣይክእልን: {reason}",
        "help_text": (
            "GLOBAL AI STUDIO ትእዛዛት\n"
            "/start — ቀንዲ ዝርዝር\n"
            "/settings — ቋንቋ፣ ቅርጺ፣ ጽሬትን ድምጽን\n"
            "/profile — መደብን ናይ ሎሚ ዕቀንን\n"
            "/history — ዝተፈጥሩ ስራሓት ምርኣይን ምድምሳስን\n"
            "/plans — ነጻን ዝመጹ ክፍሊት መደባትን\n"
            "/feedback — ርኢቶ ምልኣኽ\n"
            "/help — እዚ መምርሒ"
        ),
        "plans_text": (
            "GLOBAL AI STUDIO መደባት\n\n"
            "• ነጻ (Free) — 3 ክሬዲት/መዓልቲ፣ 480p ፈተነ፣ ምስ GLOBAL AI STUDIO ማርክ።\n"
            "• Creator (ብቐረባ) — 15 ክሬዲት/መዓልቲ፣ ክሳብ 720p HD።\n"
            "• Pro (ብቐረባ) — 40 ክሬዲት/መዓልቲ፣ ክሳብ 1080p።\n\n"
            "ዝመጹ ኣገባባት ክፍሊት: Telebirr፣ ባንክ ኣቢሲንያ (BOA)፣ ንግዲ ባንክ ኢትዮጵያ (CBE)።"
        ),
        "settings_text": (
            "ናይ ስቱድዮ ቅንብራትኩም\n\n"
            "• ቋንቋ: {lang}\n"
            "• ቅርጺ: {fmt}\n"
            "• ጽሬት: {quality}\n"
            "• ድምጺ: {voice}\n"
            "• ዓይነት: {genre}"
        ),
        "profile_text": (
            "ፕሮፋይልኩም\n\n"
            "• Telegram ID: {user_id}\n"
            "• መደብ: {plan}\n"
            "• ሎሚ ዝተጠቐምኩሞ: {used}/{limit}\n"
            "• ጠቕላላ ስራሓት: {total}\n"
            "• ቋንቋ: {lang}"
        ),
        "history_empty": "ክሳብ ሕጂ ዝተቐመጠ ስራሕ የብልኩምን።",
        "history_deleted": "እቲ ስራሕ ካብ ታሪኽኩም ተደምሲሱ ኣሎ።",
        "progress_safety": "ደረጃ 1/4: ድሕንነት ጽሑፍ ይምርመር ኣሎ...",
        "progress_script": "ደረጃ 2/4: ስክሪፕት ይዳሎ ኣሎ...",
        "progress_render": "ደረጃ 3/4: ቪድዮን ማርክን ይዳሎ ኣሎ...",
        "progress_upload": "ደረጃ 4/4: ናብ Telegram ይልኣኽ ኣሎ...",
        "admin_only": "እዚ ትእዛዝ ንኣመሓደርቲ ጥራይ እዩ።",
    },
    "am": {
        "welcome": (
            "ወደ GLOBAL AI STUDIO እንኳን በደህና መጡ\n\n"
            "በቀጥታ በTelegram AI ስክሪፕት፣ ድምፅ እና አጭር ቪዲዮዎችን (ከGLOBAL AI STUDIO ምልክት ጋር) ይፍጠሩ።\n"
            "ከታች አገልግሎት ይምረጡ ወይም ሀሳብዎን ይላኩ (ቋንቋዎን በራስ-ሰር እናውቃለን)።"
        ),
        "choose_lang": "የሚመርጡትን ቋንቋ ይምረጡ:",
        "lang_updated": "ቋንቋ ወደ አማርኛ ተቀይሯል።",
        "menu_text_video": "ከጽሑፍ ቪዲዮ",
        "menu_image_video": "ከምስል ቪዲዮ",
        "menu_image_gen": "AI ምስል ፍጠር",
        "menu_script": "AI ስክሪፕት",
        "menu_voice": "AI ድምፅ",
        "menu_movie": "AI ፊልም",
        "menu_profile": "መገለጫ",
        "menu_history": "ታሪኬ",
        "menu_settings": "ቅንብሮች",
        "menu_plans": "ዕቅዶች",
        "menu_help": "እገዛ",
        "menu_back": "ወደ ዋና ምናሌ",
        "prompt_text_video": "ሊፈጥሩት የሚፈልጉትን የቪዲዮ ትዕይንት በአጭሩ ይግለጹ።",
        "prompt_image_video": "ፎቶ ከአጭር የእንቅስቃሴ መግለጫ ጋር ይላኩ።",
        "prompt_image_gen": "AI እንዲፈጥርዎት የሚፈልጉትን ምስል በአጭሩ ይግለጹ።",
        "prompt_script": "ርዕስዎን ይላኩ፣ ስክሪፕት ከትዕይንቶች ጋር እጽፍልዎታለሁ።",
        "prompt_voice": "ወደ ድምፅ እንዲቀየር የሚፈልጉትን ጽሑፍ ይላኩ።",
        "prompt_movie": "የታሪክ ሀሳብዎን ይላኩ፣ ባለብዙ ትዕይንት አጭር ፊልም እነድፋለሁ።",
        "prompt_feedback": "አስተያየትዎን ወይም ያጋጠመዎትን ችግር ይላኩ።",
        "feedback_saved": "እናመሰግናለን! አስተያየትዎ ለGLOBAL AI STUDIO ቡድን ተቀምጧል።",
        "quota_exceeded": "የዛሬው ነጻ ገደብዎ ({used}/{limit}) አልቋል። ነገ ይታደሳል።",
        "rate_limited": "እባክዎ ትንሽ ይቆዩ፣ በአንድ ደቂቃ ውስጥ ብዙ ጥያቄ ልከዋል።",
        "banned": "መለያዎ ለጊዜው ታግዷል።",
        "unsafe_prompt": "ይህ ጥያቄ በደህንነት ህጎች ምክንያት ሊሰራ አይችልም: {reason}",
        "help_text": (
            "GLOBAL AI STUDIO ትዕዛዞች\n"
            "/start — ዋና ምናሌ\n"
            "/settings — ቋንቋ፣ መጠን፣ ጥራት እና ድምፅ\n"
            "/profile — ዕቅድ እና የዛሬው ገደብ\n"
            "/history — የተፈጠሩ ስራዎችን ማየትና መሰረዝ\n"
            "/plans — ነጻ እና የወደፊት ክፍያ ዕቅዶች\n"
            "/feedback — አስተያየት መላክ\n"
            "/help — ይህ መመሪያ"
        ),
        "plans_text": (
            "GLOBAL AI STUDIO ዕቅዶች\n\n"
            "• ነጻ (Free) — 3 ክሬዲት/ቀን፣ 480p ቅድመ-ዕይታ፣ ከGLOBAL AI STUDIO ምልክት ጋር።\n"
            "• Creator (በቅርቡ) — 15 ክሬዲት/ቀን፣ እስከ 720p HD።\n"
            "• Pro (በቅርቡ) — 40 ክሬዲት/ቀን፣ እስከ 1080p።\n\n"
            "የወደፊት ክፍያ ዘዴዎች: Telebirr፣ አቢሲንያ ባንክ (BOA)፣ የኢትዮጵያ ንግድ ባንክ (CBE)።"
        ),
        "settings_text": (
            "የስቱዲዮ ቅንብሮችዎ\n\n"
            "• ቋንቋ: {lang}\n"
            "• መጠን: {fmt}\n"
            "• ጥራት: {quality}\n"
            "• ድምፅ: {voice}\n"
            "• ዘውግ: {genre}"
        ),
        "profile_text": (
            "መገለጫዎ\n\n"
            "• Telegram ID: {user_id}\n"
            "• ዕቅድ: {plan}\n"
            "• ዛሬ የተጠቀሙት: {used}/{limit}\n"
            "• ጠቅላላ ስራዎች: {total}\n"
            "• ቋንቋ: {lang}"
        ),
        "history_empty": "እስካሁን የተቀመጠ ስራ የለዎትም።",
        "history_deleted": "ስራው ከታሪክዎ ተሰርዟል።",
        "progress_safety": "ደረጃ 1/4: የጽሑፍ ደህንነት እየተፈተሸ ነው...",
        "progress_script": "ደረጃ 2/4: ስክሪፕት እየተዘጋጀ ነው...",
        "progress_render": "ደረጃ 3/4: ቪዲዮ እና ምልክት እየተዘጋጀ ነው...",
        "progress_upload": "ደረጃ 4/4: ወደ Telegram እየተላከ ነው...",
        "admin_only": "ይህ ትዕዛዝ ለአስተዳዳሪዎች ብቻ ነው።",
    },
}


def tr(lang: str, key: str, **kwargs: object) -> str:
    """Translate a UI key with safe English fallback."""
    bucket = STRINGS.get(lang, STRINGS["en"])
    template = bucket.get(key, STRINGS["en"].get(key, key))
    return template.format(**kwargs) if kwargs else template
