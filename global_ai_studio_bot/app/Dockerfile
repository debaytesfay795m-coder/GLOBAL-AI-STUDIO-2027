FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

# Install FFmpeg and DejaVu fonts for reliable video processing & watermarking
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Support BOTH Railway layouts:
# 1. Root Directory = global_ai_studio_bot, Dockerfile Path = Dockerfile (recommended)
# 2. Root Directory = / (repo root), Dockerfile Path = global_ai_studio_bot/Dockerfile
COPY . /tmp/build_ctx/
RUN if [ -f /tmp/build_ctx/global_ai_studio_bot/requirements.txt ]; then \
      cp -a /tmp/build_ctx/global_ai_studio_bot/. /app/; \
    elif [ -f /tmp/build_ctx/requirements.txt ]; then \
      cp -a /tmp/build_ctx/. /app/; \
    else \
      echo "ERROR: requirements.txt not found in build context or global_ai_studio_bot/" >&2; \
      exit 1; \
    fi \
    && rm -rf /tmp/build_ctx \
    && pip install --no-cache-dir -r /app/requirements.txt \
    && mkdir -p /app/data /app/tmp_media \
    && useradd --create-home appuser \
    && chown -R appuser:appuser /app

USER appuser

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD python -c "import os, urllib.request; raw = (os.getenv('PORT') or '').strip(); port = raw if raw.isdigit() and int(raw) > 0 else '8080'; urllib.request.urlopen(f'http://127.0.0.1:{port}/health', timeout=5).read()"

CMD ["python", "bot.py"]
