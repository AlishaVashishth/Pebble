# Pebble API backend image.
# Multi-purpose image: the FastAPI server, the one-shot Alembic migration
# (`migrate` service) and the one-shot LeetCode ingest (`ingest` service)
# all run from this image.

FROM python:3.11-slim-bookworm AS runtime

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# System packages:
#  - default-jdk-headless : javac/java for the Java playground sandbox
#  - g++                  : C++ playground sandbox
#  - git                  : ingest service clones walkccc/LeetCode
#  - curl                 : container healthcheck
#  - procps               : `ps` inside the container for debugging
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        default-jdk-headless \
        g++ \
        git \
        curl \
        procps \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies first so this layer survives code changes.
COPY requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Application code (backend/, scripts/, tests/, alembic.ini).
# .dockerignore keeps .env, venv, data/ and caches out of the image.
COPY alembic.ini ./alembic.ini
COPY backend ./backend
COPY scripts ./scripts
COPY tests ./tests

# Non-root runtime user.
#  - /app/data: ingest repo cache + scratch
#  - /home/pebble: writable HOME (pip/Java/tmp needs)
#  - /tmp is world-writable already; the execution sandbox uses it via tempfile.
RUN useradd --create-home --shell /usr/sbin/nologin pebble \
    && mkdir -p /app/data \
    && chown -R pebble:pebble /app /home/pebble

USER pebble

EXPOSE 8000

# Uvicorn must run from /app (imports are `backend.app...`).
# --workers 1: the video polling threads and in-memory caches assume a single
# process; nginx is the only ingress, --proxy-headers trusts X-Forwarded-*.
CMD ["uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--proxy-headers", "--forwarded-allow-ips=*"]
