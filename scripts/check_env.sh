#!/usr/bin/env bash
# Fail fast if .env is incomplete or still contains placeholders.
# Runs as the `preflight` one-shot compose service before anything else starts.

set -u

errors=0
warnings=0

err()  { echo "PREFLIGHT ERROR: $*" >&2; errors=$((errors+1)); }
warn() { echo "PREFLIGHT WARNING: $*" >&2; warnings=$((warnings+1)); }

require_non_empty() {
    # $1 = var name, $2 = human label
    local name="$1" label="$2"
    local value
    eval "value=\"\${$name:-}\""
    if [ -z "$value" ]; then
        err "$label ($name) is empty. Set it in .env."
        return 1
    fi
    return 0
}

reject_placeholder() {
    # $1 = var name, $2 = human label
    local name="$1" label="$2"
    local value
    eval "value=\"\${$name:-}\""
    case "$value" in
        *change-me*|*CHANGEME*|*changeme*|*PLACEHOLDER*|*placeholder*|*your-*|*YOUR_*|*dev-secret-key*|*dev-jwt-secret*|*xxx*)
            err "$label ($name) still looks like a placeholder. Set a real value in .env."
            ;;
    esac
}

echo "== Pebble preflight: checking .env =="

# ── Database ────────────────────────────────────────────────────────────────
require_non_empty POSTGRES_USER      "Postgres user"            || true
require_non_empty POSTGRES_PASSWORD  "Postgres password"        || true
require_non_empty POSTGRES_DB        "Postgres database"        || true
require_non_empty DATABASE_URL       "Database URL"             || true
if [ -n "${POSTGRES_PASSWORD:-}" ]; then
    case "$POSTGRES_PASSWORD" in
        *change-me*) err "POSTGRES_PASSWORD still contains 'change-me'." ;;
        *'$'*) warn "POSTGRES_PASSWORD contains '\$' — compose interpolates it. Escape as '\$\$' or pick another password." ;;
    esac
fi
reject_placeholder POSTGRES_PASSWORD "Postgres password"

# ── Secrets ─────────────────────────────────────────────────────────────────
require_non_empty SECRET_KEY "Secret key"   || true
require_non_empty JWT_SECRET "JWT secret"   || true
if [ -n "${SECRET_KEY:-}" ] && [ "${#SECRET_KEY}" -lt 32 ]; then
    err "SECRET_KEY must be at least 32 chars (generate with: openssl rand -hex 32)."
fi
if [ -n "${JWT_SECRET:-}" ] && [ "${#JWT_SECRET}" -lt 32 ]; then
    err "JWT_SECRET must be at least 32 chars (generate with: openssl rand -hex 32)."
fi

# ── Video engine shared key (backend X-API-Key == engine PEBBLE_API_KEY) ────
require_non_empty VIDEO_ENGINE_API_KEY "Video engine API key" || true
if [ -n "${VIDEO_ENGINE_API_KEY:-}" ] && [ "${#VIDEO_ENGINE_API_KEY}" -lt 16 ]; then
    err "VIDEO_ENGINE_API_KEY must be at least 16 chars (generate with: openssl rand -hex 32)."
fi

# ── CORS / origins ──────────────────────────────────────────────────────────
require_non_empty CORS_ORIGINS "CORS origins" || true

# ── Optional-but-recommended (warn only; features degrade gracefully) ───────
if [ -z "${GOOGLE_CLIENT_ID:-}" ]; then
    warn "GOOGLE_CLIENT_ID is empty — Google sign-in will be disabled."
fi
if [ -n "${GOOGLE_CLIENT_ID:-}" ] && [ -n "${VITE_GOOGLE_CLIENT_ID:-}" ] \
   && [ "$GOOGLE_CLIENT_ID" != "$VITE_GOOGLE_CLIENT_ID" ]; then
    err "GOOGLE_CLIENT_ID and VITE_GOOGLE_CLIENT_ID must be the same value."
fi
if [ -z "${VITE_GOOGLE_CLIENT_ID:-}" ]; then
    warn "VITE_GOOGLE_CLIENT_ID is empty — Google sign-in button will not work."
fi
if [ -z "${GROQ_API_KEY:-}" ] && [ -z "${GEMINI_API_KEY:-}" ] && [ -z "${AZURE_OPENAI_API_KEY:-}" ]; then
    warn "No LLM key found (GROQ_API_KEY / GEMINI_API_KEY / AZURE_OPENAI_API_KEY). Chat intent classification will be limited; set INTENT_PROVIDER=off or mock."
fi
if [ -z "${AZURE_SPEECH_KEY:-}" ] || [ -z "${AZURE_STORAGE_CONNECTION_STRING:-}" ]; then
    warn "Azure Speech / Blob credentials missing — real video generation will fail (VIDEO_PROVIDER=mock still works)."
fi
if [ -z "${AZURE_STORAGE_ACCOUNT_NAME:-}" ] && [ -n "${AZURE_STORAGE_CONNECTION_STRING:-}" ]; then
    : # connection string alone is enough
fi

echo "== Preflight: $errors error(s), $warnings warning(s) =="
if [ "$errors" -gt 0 ]; then
    echo "Fix the errors above in .env and run 'docker compose up --build -d' again." >&2
    exit 1
fi
exit 0
