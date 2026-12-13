# Pebble video engine image: FastAPI + background worker + Manim renderer.
# No LaTeX on purpose (Text-only scenes) to keep the image small.

FROM python:3.11-slim-bookworm

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Stage the requirements file first for layer caching.
COPY requirements.txt ./requirements.txt

# Build toolchain (-dev packages, build-essential, pkg-config, python3-dev) is
# only needed while pip compiles pycairo / manimpango; it is purged again in
# the same RUN so it never lands in a final layer. The runtime libraries
# (libcairo2, libpango, ffmpeg, fonts) stay because Manim needs them to render.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ffmpeg \
        libcairo2 \
        libpango-1.0-0 \
        libpangocairo-1.0-0 \
        libffi8 \
        fonts-dejavu-core \
        curl \
        pkg-config \
        build-essential \
        libcairo2-dev \
        libpango1.0-dev \
        libffi-dev \
        python3-dev \
    && pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt \
    && apt-get purge -y --auto-remove \
        pkg-config build-essential libcairo2-dev libpango1.0-dev libffi-dev python3-dev \
    && rm -rf /var/lib/apt/lists/*

COPY . .

ENV PEBBLE_HOST=0.0.0.0 \
    PEBBLE_PORT=8001 \
    PEBBLE_WORKSPACE_DIR=/data/workspace

# Non-root user; /data (workspace + jobs.db SQLite queue) must be writable.
RUN useradd --create-home --shell /usr/sbin/nologin pebble \
    && mkdir -p /data/workspace \
    && chown -R pebble:pebble /app /data /home/pebble

USER pebble

EXPOSE 8001

# run_server.py starts the worker thread and uvicorn.
CMD ["python", "run_server.py"]
