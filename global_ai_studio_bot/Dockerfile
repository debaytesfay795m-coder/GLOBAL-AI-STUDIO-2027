FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    PORT=8080

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg python3 make g++ \
    fonts-dejavu-core \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY . /tmp/build_ctx/

RUN set -eu; \
    if [ -f /tmp/build_ctx/global_ai_studio_bot/bot.js ] && [ -f /tmp/build_ctx/global_ai_studio_bot/app/config.js ]; then \
      SRC="/tmp/build_ctx/global_ai_studio_bot"; \
    elif [ -f /tmp/build_ctx/bot.js ] && [ -f /tmp/build_ctx/app/config.js ]; then \
      SRC="/tmp/build_ctx"; \
    else \
      echo "ERROR: Required files (bot.js and app/config.js) not found." >&2; \
      ls -la /tmp/build_ctx >&2; \
      exit 1; \
    fi; \
    echo "Using application source directory: $SRC"; \
    cp "$SRC/package.json" /app/package.json; \
    cp "$SRC/bot.js" /app/bot.js; \
    cp -a "$SRC/app" /app/app; \
    if [ -f "$SRC/miniapp_server.js" ]; then \
      cp "$SRC/miniapp_server.js" /app/miniapp_server.js; \
    fi; \
    if [ -d "$SRC/miniapp" ]; then \
      cp -a "$SRC/miniapp" /app/miniapp; \
    fi; \
    rm -rf /tmp/build_ctx; \
    find /app/app -type f \( -name '*.pyc' -o -name '*.db' -o -name '.env' \) -delete; \
    npm install --omit=dev --no-audit --no-fund; \
    npm cache clean --force; \
    mkdir -p /app/data /app/tmp_media; \
    test -f /app/app/config.js; \
    chown -R node:node /app

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=25s --retries=3 \
  CMD node -e "const raw = (process.env.PORT || '').trim(); const port = /^\d+$/.test(raw) && Number(raw) > 0 ? raw : '8080'; fetch('http://127.0.0.1:' + port + '/health', { signal: AbortSignal.timeout(5000) }).then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1));"

CMD ["npm", "start"]
