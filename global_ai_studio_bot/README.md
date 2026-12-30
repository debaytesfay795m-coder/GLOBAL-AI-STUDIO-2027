# GLOBAL AI STUDIO — Telegram AI Video Bot

A beginner-friendly, multilingual Telegram bot prototype designed to grow in stages from a **free Stage 1 working bot** into a **full AI Video Studio**.

## What languages are supported?
- **ትግርኛ (Tigrinya)**
- **English**
- **አማርኛ (Amharic)**

The bot detects Ethiopic/Latin text automatically and also lets every user pick their language manually inside `/settings`.

## Quick Reality Check (Before You Start)
- **Gemini AI** helped design and write this code, and its free tier can power the **AI Script Writer**.
- **Separate services are required** to actually run the bot:
  1. **Telegram Bot API (Free):** Create your bot with `@BotFather` inside Telegram.
  2. **Python Hosting (Free small tier to start):** Render, Railway, PythonAnywhere, or Termux on Android.
  3. **FFmpeg (Free open-source tool):** Burns the `GLOBAL AI STUDIO` watermark onto videos and formats `9:16`, `16:9`, and `1:1`.
  4. **Free Prototype Video Engine:** Defaults to `VIDEO_PROVIDER=storyboard_demo` so you can test the whole workflow with zero video API bills! Real generative video (Text-to-Video / Image-to-Video at 480p–1080p) requires a paid provider API key later.
  5. **Voice Generator:** Uses `edge-tts` (free Neural voices for English & Amharic). Native Tigrinya neural TTS is limited on free providers, so the bot honestly informs users and offers English/Amharic narration fallback until a paid Tigrinya voice model is connected.

## Android-Only Step-by-Step Setup (No Computer Needed)

### Step 1: Create your Telegram Bot
1. Open **Telegram** on your Android phone.
2. Search for **`@BotFather`** (verified blue checkmark).
3. Tap **Start**, send `/newbot`.
4. Name it: `GLOBAL AI STUDIO`
5. Pick a unique username ending in `bot` (for example: `GlobalAIStudioProtoBot`).
6. Copy the **HTTP API Token** privately. Never post it online or inside code.

### Step 2: Find Your Admin User ID
1. In Telegram, search for **`@userinfobot`**.
2. Tap **Start** and copy your numeric **Id** (e.g., `123456789`).

### Step 3: Get a Free Gemini API Key (for Stage 2 Script Writer)
1. Open Chrome on Android and visit `https://aistudio.google.com`.
2. Sign in with Google, tap **Get API key**, and copy it privately.

### Step 4: Upload & Run (Choose One Android Option)
- **Option A — Replit / Render (Recommended for beginners):**
  1. Create a free GitHub account in Chrome, create a private repo, and upload the files from this folder.
  2. Sign in to **Render** (`render.com`) or **Railway** (`railway.app`) with GitHub.
  3. Add your secrets (`TELEGRAM_BOT_TOKEN`, `ADMIN_USER_IDS`, `GEMINI_API_KEY`) in the **Environment / Secrets** tab.
  4. Deploy using the included `Dockerfile` (includes Python + FFmpeg automatically).
- **Option B — Termux on Android (Free local testing while phone is awake):**
  1. Install **Termux** from F-Droid (avoid the outdated Play Store version).
  2. Run:
     ```bash
     pkg update && pkg install python ffmpeg git
     pip install -r requirements.txt
     cp .env.example .env
     nano .env   # paste your TELEGRAM_BOT_TOKEN, press Ctrl+O, Enter, Ctrl+X
     python bot.py
     ```

### Step 5: Test Stage 1 First
Open your new bot in Telegram and tap `/start`. Confirm:
- Welcome message switches cleanly between **ትግርኛ**, **English**, and **አማርኛ**.
- `/help`, `/settings`, `/profile`, and `/history` buttons respond immediately.
- `/admin` works only for your `ADMIN_USER_IDS`.

### Step 6: Run Automated Tests
```bash
python3 -m unittest discover -s tests -v
```

## Privacy & Security
- Stores only `telegram_id`, language preference, selected format/quality/voice, plan, usage counters, and video history metadata.
- Never collects phone numbers, contacts, or passwords.
- Uses parameterized SQLite queries, input length validation, safe `ffmpeg` calls (`shell=False`), and temporary file deletion after sending.

## Scaling Beyond Prototype (10,000+ Users)
A free tier **cannot** serve 10,000+ AI video users. When you grow, migrate in this order:
1. SQLite → PostgreSQL (managed) + Redis job queue (Celery/RQ)
2. Local temp files → Cloudflare R2 / S3 with 24–72h lifecycle expiry
3. Polling → Webhook deployment behind HTTPS with horizontal worker autoscaling
4. Paid payments → Telebirr, Bank of Abyssinia, and CBE merchant APIs
5. Dedicated web admin dashboard connected to the PostgreSQL database
