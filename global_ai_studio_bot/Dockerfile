FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY app ./app
COPY bot.js ./
COPY miniapp_server.js ./

RUN mkdir -p data tmp_media

EXPOSE 8080

CMD ["npm", "start"]
