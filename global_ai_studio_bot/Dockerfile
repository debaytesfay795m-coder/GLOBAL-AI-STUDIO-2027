FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    PORT=8080

# Install FFmpeg, DejaVu fonts (for drawtext/watermarking), and CA certs for HTTPS APIs
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    fonts-dejavu-core \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Stage build context so this single Dockerfile works with EITHER layout:
#   1. Render Root Directory = global_ai_studio_bot, Dockerfile Path = Dockerfile
#   2. Render Root Directory = (empty / repo root), Dockerfile Path = global_ai_studio_bot/Dockerfile
#   3. Standalone repo where package.json, bot.js, and app/ are at the repository root
COPY . /tmp/build_ctx/

RUN set -eu; \
    if [ -f /tmp/build_ctx/global_ai_studio_bot/bot.js ] && [ -f /tmp/build_ctx/global_ai_studio_bot/app/config.js ]; then \
      SRC="/tmp/build_ctx/global_ai_studio_bot"; \
    elif [ -f /tmp/build_ctx/bot.js ] && [ -f /tmp/build_ctx/app/config.js ]; then \
      SRC="/tmp/build_ctx"; \
    else \
      echo "ERROR: Required files (bot.js and app/config.js) not found in build context or global_ai_studio_bot/." >&2; \
      echo "Top-level build context contents:" >&2; \
      ls -la /tmp/build_ctx >&2; \
      exit 1; \
    fi; \
    echo "Using application source directory: $SRC"; \
    if [ ! -f "$SRC/package.json" ]; then \
      echo "ERROR: package.json not found in $SRC." >&2; \
      exit 1; \
    fi; \
    cp "$SRC/package.json" /app/package.json; \
    if [ -f "$SRC/package-lock.json" ]; then \
      cp "$SRC/package-lock.json" /app/package-lock.json; \
    fi; \
    cp "$SRC/bot.js" /app/bot.js; \
    cp -a "$SRC/app" /app/app; \
    if [ -f "$SRC/miniapp_server.js" ]; then \
      cp "$SRC/miniapp_server.js" /app/miniapp_server.js; \
    elif grep -Eq '^[[:space:]]*(import|export)[[:space:]].*miniapp_server\.js' /app/bot.js; then \
      echo "ERROR: bot.js imports miniapp_server.js, but miniapp_server.js was not found in $SRC." >&2; \
      exit 1; \
    fi; \
    if [ -d "$SRC/miniapp" ]; then \
      cp -a "$SRC/miniapp" /app/miniapp; \
    fi; \
    if [ -f "$SRC/.env.example" ]; then \
      cp "$SRC/.env.example" /app/.env.example; \
    fi; \
    rm -rf /tmp/build_ctx; \
    find /app/app -type d -name '__pycache__' -exec rm -rf {} + 2>/dev/null || true; \
    find /app/app -type f \( -name '*.pyc' -o -name '*.pyo' -o -name '*.db' -o -name '*.db-journal' -o -name '.env' \) -delete; \
    if [ -f /app/package-lock.json ]; then \
      npm ci --omit=dev --no-audit --no-fund; \
    else \
      npm install --omit=dev --no-audit --no-fund; \
    fi; \
    npm cache clean --force; \
    mkdir -p /app/data /app/tmp_media; \
    test -f /app/app/config.js; \
    for f in /app/bot.js /app/app/config.js /app/miniapp_server.js; do \
      if [ -f "$f" ]; then node --check "$f"; fi; \
    done; \
    chown -R node:node /app

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=25s --retries=3 \
  CMD node -e "const raw = (process.env.PORT || '').trim(); const port = /^\d+$/.test(raw) && Number(raw) > 0 ? raw : '8080'; fetch('http://127.0.0.1:' + port + '/health', { signal: AbortSignal.timeout(5000) }).then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1));"

CMD ["npm", "start"]
