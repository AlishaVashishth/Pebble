# Deploying Pebble on Google Cloud Compute Engine (Ubuntu 24.04, amd64)

Tested configuration: **e2-standard-2 (2 vCPU, 8 GB, x86_64), 40 GB boot disk**.
The full stack was built and run as `linux/amd64` images before this guide was
written — see the "amd64 and 2 vCPU results" section of `DOCKER_TEST_REPORT.md`.

Everything runs as Docker containers started by one command; the only host
software is Docker. `../scripts/gcp-create-vm.sh` contains the `gcloud` commands
from section 2–4 as a reviewable script (it asks for confirmation and is not
run automatically).

## 1. Create the VM (from your workstation with gcloud)

```bash
gcloud compute instances create pebble-vm \
  --zone=us-central1-a \
  --machine-type=e2-standard-2 \
  --image-family=ubuntu-2404-lts-amd64 \
  --image-project=ubuntu-os-cloud \
  --boot-disk-size=40GB \
  --boot-disk-type=pd-balanced \
  --tags=http-server,https-server

# static IP (survives stop/start, needed for Google OAuth origins)
gcloud compute addresses create pebble-ip --region=us-central1
gcloud compute addresses describe pebble-ip --region=us-central1 --format='value(address)'

# firewall: ports 80/443 only; SSH stays restricted to your IP
gcloud compute firewall-rules create allow-pebble-http \
  --direction=INGRESS --action=ALLOW --rules=tcp:80,tcp:443 \
  --target-tags=http-server,https-server --source-ranges=0.0.0.0/0
gcloud compute firewall-rules create allow-pebble-ssh \
  --direction=INGRESS --action=ALLOW --rules=tcp:22 \
  --source-ranges=YOUR_IP/32

ssh -i ~/.ssh/your_key alisha@<STATIC_IP>
```

Or run `../scripts/gcp-create-vm.sh` (edit `PROJECT`, `REGION`, `ZONE` at the top first).

## 2. Install Docker + Compose plugin on the VM

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
echo "deb [arch=amd64 signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER && newgrp docker
docker compose version
```

The compose files use nothing newer than plugin v2.24 (`!reset` in the optional
`../compose.neon.yml` override needs v2.24.4+; the apt repo always ships a recent v2).

## 3. Get the code and configure

```bash
git clone git@github.com:AlishaVashishth/Pebble.git
cd Pebble && git checkout docker-deploy    # or main once merged
cp .env.example .env && nano .env
```

Secrets (generate each with `openssl rand -hex 32`): `SECRET_KEY`, `JWT_SECRET`,
`VIDEO_ENGINE_API_KEY`, `POSTGRES_PASSWORD`. Then:

- `GOOGLE_CLIENT_ID` + `VITE_GOOGLE_CLIENT_ID` (same value). Google sign-in
  requires HTTPS: add `https://<your-domain>` as an Authorized JavaScript
  origin in Google Cloud Console. Google rejects raw-IP origins and plain
  http:// (only http://localhost is accepted, for local development)
- `INTENT_PROVIDER` + `GROQ_API_KEY` (recommended) for chat
- all `AZURE_*` values for real video generation (or leave empty for mock mode)
- `CORS_ORIGINS` — **must include `https://<your-domain>`** once you have one
  (the plain IP works for the app itself, but not for Google sign-in). Requests
  from origins not in this list are rejected (verified).
- `PEBBLE_RENDER_WORKERS=2` (safe for 2 vCPU; see report)

Sanity check, then start:

```bash
docker compose run --rm preflight
docker compose up --build -d
docker compose ps          # api/db/video-engine/web healthy; migrate+ingest exited (0)
curl http://localhost/api/health   # {"status":"ok","db":true}
./scripts/smoke.sh http://localhost 1
```

First start takes several minutes (image pulls + LeetCode ingest of 3,563
problems). Later starts are fast and idempotent.

Expected disk usage after the first build: ~5.5 GB images + ~11 GB build cache
(~6.7 GB reclaimable with `docker system prune`) + volumes — fits a 40 GB disk
with ample room for Postgres, logs and video renders.

## 4. 2 vCPU behaviour (measured, see report)

With the engine capped at 2 CPUs / 5 GB (simulated profile): a full video job
took **192–306 s** end-to-end; the Manim render stage stayed at 34–84 s and
**PEBBLE_RENDER_WORKERS=2** kept peak engine memory at ~655 MB (vs ~791 MB with
3 workers). No container was OOM-killed. Budget ~3–5 minutes per video on this
instance size; the LLM "generate" stage (2+ min) dominates and is network-bound.

## 5. HTTPS and Google login

Google sign-in does **not** work on the plain `http://<STATIC_IP>` origin:
Google requires a secure context and rejects raw-IP and plain-http origins in
the console. A domain with HTTPS is required. Once you have a domain:

```bash
gcloud compute instances add-tags pebble-vm --tags=https-server --zone=us-central1-a
WEB_PORT=8080 DOMAIN=pebble.example.com docker compose --profile https up -d
```

Caddy obtains a Let's Encrypt certificate for `$DOMAIN` (requires the DNS A
record to point at the static IP; cert issuance itself is NOT TESTED).
Add `https://<domain>` to `CORS_ORIGINS` and the Google authorized origins.

## 6. Day-2 operations

```bash
git pull && docker compose up --build -d   # update
docker compose logs -f --tail=100          # logs
docker compose exec -T db pg_dump -U pebble -d pebble > pebble-$(date +%F).sql   # backup
docker system prune -f                     # free disk (safe form)
make down                                  # stop, keep data
make reset                                 # DANGER: delete all data (asks first)
```

All long-running services use `restart: unless-stopped`: the stack comes back
by itself after a VM stop/start (tested via `docker compose stop` / `start`).

## 7. Using external Neon PostgreSQL instead (optional)

```bash
docker compose -f docker-compose.yml -f compose.neon.yml up --build -d
```

Removes the local `db`, `migrate`, `ingest` services; run migrations manually
with `docker compose run --rm migrate` against the Neon `DATABASE_URL`.
