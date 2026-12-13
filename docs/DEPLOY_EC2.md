# Deploying Pebble on a fresh AWS EC2 instance (Ubuntu 22.04 / 24.04)

The whole stack runs as Docker containers started by one command. Nothing else is
installed on the host except Docker.

## 0. Instance recommendation (measured, see DOCKER_TEST_REPORT.md)

Measured during real video renders inside the containers:

| Service | Peak CPU | Peak RAM |
|---|---|---|
| video-engine (Manim render) | ~3.5 vCPU uncapped; saturates a 2-CPU cap | 0.5–0.8 GB |
| api (uvicorn + sandbox) | ~0.3 vCPU | ~0.1 GB (JVM sandbox peaks a few hundred MB) |
| db + web | negligible | ~0.1 GB |

Recommended: **c7g.xlarge (4 vCPU ARM, 8 GB)** for the fastest renders, or the 2 vCPU /
8 GB minimum verified in the capped simulation (renders take ~3–5 min instead of ~2.5).
Both amd64 and arm64 builds are tested. EBS: **30 GB** gp3 (images ~5.5 GB + build
cache ~11 GB during the first build, ~6.7 GB reclaimable + Postgres + logs + renders).

For Google Cloud the equivalent steps are in `DEPLOY_GCP.md` (e2-standard-2 tested).

## 1. Install Docker + Compose plugin

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER && newgrp docker
docker compose version   # must print v2.x
```

## 2. Get the code

```bash
git clone git@github.com:AlishaVashishth/Pebble.git   # or HTTPS
cd Pebble
git checkout docker-deploy       # or main once merged
```

## 3. Create `.env` (the only file you edit)

```bash
cp .env.example .env
nano .env
```

Generate the secrets:

```bash
openssl rand -hex 32   # -> SECRET_KEY
openssl rand -hex 32   # -> JWT_SECRET
openssl rand -hex 32   # -> VIDEO_ENGINE_API_KEY  (used as engine PEBBLE_API_KEY too)
```

Fill in, per the comments in `../.env.example`:
- `POSTGRES_*` + `DATABASE_URL` / `TEST_DATABASE_URL` (keep the local `@db:5432` form;
  replace `SET-ME-strong-db-password` with your real password in both places)
- `SECRET_KEY`, `JWT_SECRET`
- `GOOGLE_CLIENT_ID` + `VITE_GOOGLE_CLIENT_ID` (same value)
- `INTENT_PROVIDER` + the matching key (`GROQ_API_KEY` recommended)
- all `AZURE_*` values (video generation) — or leave empty for mock mode
- `CORS_ORIGINS` — add `https://your-domain.com` if you use one

Sanity-check it:

```bash
docker compose run --rm preflight   # exits non-zero with a clear message if something is missing
```

## 4. Start everything

```bash
docker compose up --build -d
docker compose ps            # api/db/video-engine/web healthy; migrate+ingest exited (0)
curl http://localhost/api/health   # {"status":"ok","db":true}
./scripts/smoke.sh http://localhost 1   # full smoke incl. one real video job
```

First start takes a few minutes (image pulls + `git clone` of the LeetCode solutions
repo + ingest of 3.5k problems). Every later start is fast and idempotent: ingest
skips when the tables are already filled.

## 5. Security group

| Port | Source | Purpose |
|---|---|---|
| 22 | your IP only | SSH |
| 80 | 0.0.0.0/0 | HTTP (app + API) |
| 443 | 0.0.0.0/0 | HTTPS (only if using the `https` profile) |

Do NOT open 5432 or 8000/8001 — the database and both backends are internal to the
compose network; only nginx (`web`) publishes a port.

## 6. HTTPS + Google login (required for real Google sign-in)

Google rejects a raw EC2 IP as an authorized JavaScript origin, so
`http://<ec2-ip>` can only use email/password login. For Google sign-in you need a
domain + HTTPS:

1. Point a DNS A record (e.g. `pebble.example.com`) at the EC2 public IP.
2. Add `https://pebble.example.com` to the authorized JavaScript origins of your
   Google OAuth client, and to `CORS_ORIGINS` in `.env`.
3. Start with the HTTPS profile (Caddy gets a real Let's Encrypt certificate):

```bash
WEB_PORT=8080 DOMAIN=pebble.example.com docker compose --profile https up -d
```

Caddy then owns ports 80/443 and proxies to the web container. Certificate
issuance requires the public domain — the local test only validated the compose
config (`docker compose --profile https config`).

## 7. Day-2 operations

```bash
# update
git pull && docker compose up --build -d

# logs
docker compose logs -f --tail=100          # everything
docker compose logs -f api                 # one service

# service status
docker compose ps
make ps        # same

# database backup (run from the host)
docker compose exec -T db pg_dump -U pebble -d pebble > pebble-$(date +%F).sql

# restore
cat pebble-2026-12-14.sql | docker compose exec -T db psql -U pebble -d pebble

# free disk (safe form: only dangling build cache + stopped containers)
docker system prune -f
# more aggressive (removes unused images too — re-pulls next update):
docker image prune -a -f

# stop / delete
make down      # keeps data
make reset     # DANGER: deletes all data (asks first)
```

Reboot survival: all long-running services use `restart: unless-stopped`, so the
stack comes back automatically after an EC2 reboot (tested locally by restarting
the Docker daemon).

## 8. Using an external Neon PostgreSQL instead (optional)

```bash
# .env: point DATABASE_URL / TEST_DATABASE_URL at Neon, then:
docker compose -f docker-compose.yml -f compose.neon.yml up --build -d
```

This removes the local `db`, `migrate` and `ingest` services. Apply migrations
manually: `docker compose run --rm migrate` (with the Neon `DATABASE_URL`).

## 9. Troubleshooting

| Symptom | Check |
|---|---|
| `preflight` exits non-zero | its message names the missing/placeholder `.env` variable |
| api unhealthy | `docker compose logs api` — usually `DATABASE_URL` wrong or DB not up |
| `db:false` in /health | Postgres restarting; recovers by itself |
| ingest fails | outbound internet to github.com required; rerun `docker compose up -d ingest` (resumable) |
| video job stuck | `docker compose logs video-engine` — Azure credentials/network |
| 503 `busy` on video jobs | 10-job global queue full; wait for jobs to finish |
