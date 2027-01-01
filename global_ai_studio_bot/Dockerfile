
FROM node:22-bookworm-slim

ENV NODE_ENV=production

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    fonts-dejavu-core \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy the bot files from the repository root
COPY package*.json ./
COPY bot.js ./
COPY miniapp_server.js ./
COPY app ./app

# Copy the Mini App folder if it exists
COPY miniapp ./miniapp

RUN npm ci --omit=dev --no-audit --no-fund \
    && mkdir -p /app/data /app/tmp_media \
    && chown -R node:node /app

USER node

EXPOSE 8080

CMD ["npm", "start"]
