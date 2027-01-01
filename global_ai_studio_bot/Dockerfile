

FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY . .

WORKDIR /app/global_ai_studio_bot

RUN npm install

RUN mkdir -p data tmp_media

EXPOSE 8080

CMD ["npm", "start"]
