# Pebble — Dockerization & Local Test Report (branch `docker-deploy`)

## 1. Summary

**Yes — `docker compose up --build -d` works from zero.** On a clean clone with only a
filled-in `.env`, a single command brings up Postgres (with `pg_trgm` + a separate test
DB), runs Alembic migrations, ingests 3,563 LeetCode problems / 9,109 solutions, starts
the FastAPI backend and the Manim video engine, and serves the SPA behind nginx on port
80 — every long-running service reports `healthy`, and register/login/chat (real Groq
LLM), full real video jobs (Azure OpenAI + Speech + Blob), and Python/Java/C++ playground
execution all work through `http://localhost`. This was proven twice (local cold start and
a clean-room clone in an empty directory, 16/16 smoke checks passed).

## 2. Environment tested

| Item | Value |
|---|---|
| Host | macOS (Apple M4, 10 cores, 16 GB RAM) — arm64 containers |
| Docker | 29.9.3 |
| Compose | v5.7.1 |
| Base images | `python:3.11-slim-bookworm`, `node:20-alpine`, `nginx:1.27-alpine`, `postgres:16-alpine`, `caddy:2.8-alpine` (all pinned) |
| Containers | `api`, `video-engine` run as non-root user `pebble`; `db`/`web` use their images' defaults (postgres user / nginx worker) |

## 3. Test results (numbering follows the task, §6)

| # | Test | Result | Evidence |
|---|---|---|---|
| 1 | `/` + assets | **PASS** | `GET /` 200; `GET /assets/index-tf7HY9QE.js` 200 (1,353,920 B); CSS 200 |
| 2 | Deep links | **PASS** | `/playground` 200, `/playground/gallery` 200 (SPA fallback). Note: app is hash-routed (`/#playground`); gallery view is DEV-only in the app |
| 3 | No secrets in bundle | **PASS** | grep of built `dist/` for `AZURE/sk-/GEMINI/JWT_SECRET/DATABASE_URL` → "NO SECRETS FOUND" |
| 4 | Register | **PASS** | 201 + `onboarding_completed:false`; duplicate email → 409 "already registered" (note: `email-validator` rejects reserved domains like `.test`; used `example.com`) |
| 5 | Login | **PASS** | `access_token` issued; wrong password → 401 |
| 6 | users/me | **PASS** | with token 200; no token 401; tampered token 401; `PATCH /users/me` renamed user |
| 7 | Google login | **PASS + MANUAL** | invalid credential → 401 `Invalid Google token`. Real sign-in: MANUAL (needs browser + authorized origin, see §7) |
| 8 | Conversations | **PASS** | `POST /api/conversations` → 201; list returns it. Code note: this endpoint only stores messages; resolution is `POST /api/ask` (prompt's description differs from code) |
| 9 | "Two Sum" resolves | **PASS** | `POST /api/ask` → `status:found`, problem "Two Sum" id 1, solution, `can_generate:true`, `video_request` present (INTENT_PROVIDER=groq, real key) |
| 10 | Misspelled "two summ" | **PASS** | → `found` Two Sum (pg_trgm similarity in container DB) |
| 11 | Number/code/chitchat/out-of-scope | **PASS** | "LeetCode 56" → Merge Intervals; pasted code → `concept`; "hello" → `chitchat`; weather → `out_of_scope` |
| 12 | Rename/delete conversation | **PASS** | PATCH renames; DELETE → 204 |
| 13 | >200 KB body | **PASS** | 210 KB POST → 413 `payload_too_large` |
| 14 | Rate limit | **PASS** | 33 parallel `/ask` calls → 23×200 then 10×429 |
| 15 | Engine auth | **PASS** | `exec api curl http://video-engine:8001/health` → ok; no key → 401; with `X-API-Key` → 200; real job completed (backend sent the key) |
| 16 | Job lifecycle | **PASS** | `queued → running(processing) → completed` observed via polls; 167 s |
| 17 | Result payload | **PASS** | `video_url` + `solution{origin:"repo"}` |
| 18 | Blob serving | **PASS** | HEAD 200 `video/mp4` (3.26 MB); Range → 206; ffprobe: h264 **video + aac audio**, 106.7 s |
| 19 | Blob layout | **PASS** | `videos/<fp>/final.mp4`, `metadata.json`, `result.json` all present |
| 20 | Cache hit | **PASS** | identical request → 1 s, same job id, no new engine job |
| 21 | Limits | **PASS** | second create while active → same job id returned; unmatched-text beyond limit → 429. Global 10-queue 503: NOT TESTED (needs 10 concurrent renders) |
| 22 | User-code job | **PASS** | pasted code (`validated=false`) → completed, `origin:user_code` |
| 23 | Generation ≤ 2 min | **FAIL (not met, not Docker's fault)** | measured 167/150/185/182/177/147/140 s (avg ≈ 168 s). Engine stage timings: **generate 105 s (Azure OpenAI latency), narrate 19 s, render 38 s, mux 10 s**. The container is not the bottleneck; the target cannot be met without changing the LLM call (out of scope) |
| 24 | Cost summary | **PASS** | engine log cost table (`TOTAL $0.0623`, `$0.0333/video-minute`) + `metadata.json` `cost.total_usd` |
| 25 | Workspace cleanup | **PASS** | after upload only `jobs.db` + `cost_log.jsonl` remain under `/data/workspace` |
| 26 | Python playground | **PASS** | two-sum loop → `ok`, 12 trace steps |
| 27 | Java + C++ | **PASS** (after sandbox fix, §5) | Java compile+run → `ok` `[0, 1]`, 4 trace steps; C++ → `ok`. Before the fix javac died (`RLIMIT_AS 256 MB`); **on `main` all Java tests fail (Linux), not just Docker** |
| 28 | Timeout / env isolation / big output | **PASS** (after fix) | infinite loop → `timeout` status, container healthy; `os.environ` in user code → `[]` sensitive vars (was leaking **all** secrets pre-fix, §6-1); 331 KB output handled |
| 29 | playground/problem + cache | **PASS** | real Groq trace (33 steps); identical second call → `cached:true` in 21 ms |
| 30 | UI pages | **PASS** (headless Chrome) | signup → `#home` → `#playground` → Visualize → step slider advanced; no 4xx/5xx requests; no console errors (only a THREE.js deprecation warning). Screenshots in `../shots/` (not committed) |
| 31 | api pytest | **PASS w/ pre-existing failures** | in-container vs `pebble_test`: **274 passed, 11 failed** — all 11 also fail on `main` (run in identical container from `main`: 20 failed; the sandbox fix repaired 9 Java tests). Failures are app/test drift, not Docker |
| 32 | engine pytest | **PASS w/ pre-existing failures** | in-container: **323 passed, 7 failed** — identical 7 fail from `main` code in the same image (`test_kit`, `test_prompt_builder`) |
| 33 | frontend checks | **PASS** | `npm run lint` (tsc --noEmit) ran inside the build stage and passed (build fails otherwise). No `test` script exists in `package.json` → nothing else to run, none invented |
| 34 | restart api | **PASS** | healthy 15 s after restart; `resume_uncompleted_jobs` runs at startup (no job was active at that moment; the mid-job case is #35) |
| 35 | restart video-engine idle + mid-job | **PASS** | idle: `jobs.db` survives (4 jobs still queryable from the volume); mid-job: engine logs `requeued 1 interrupted job(s) on startup`, backend kept polling, job **completed** |
| 36 | down / up (no -v) | **PASS** | users=2, video_jobs=5, identical before/after |
| 37 | down -v / up cold start | **PASS** | from zero: `up` returned after **78 s** (incl. clone+ingest), all healthy ≈ 100 s |
| 38 | db outage | **PASS** | killed `db` → `/api/health` → `{"status":"ok","db":false}`; started `db` again → `{"db":true}` without restarting api |
| 39 | Disk growth | **PASS** | 3 back-to-back renders: workspace stable at 9.1 MB (leftover `test_*` dirs are from the in-container pytest run, not renders; real renders cleaned) |
| 40 | Log secrets + rotation | **PASS** | grepped 750 log lines for every real secret value from `.env` → zero hits; all services use `json-file` rotation `max-size 10m × 3` |
| — | Clean-room (Phase 5) | **PASS** | fresh clone into empty dir + only `.env` → `up --build -d` → one-shots exit 0, 3,563 problems ingested, `../scripts/smoke.sh http://localhost 1` → **16 passed, 0 failed** (incl. real video job) |
| — | HTTPS profile (Phase 6) | **PASS (config only)** | `docker compose --profile https config` valid. Certificate issuance NOT TESTED (needs a public domain) |
| — | Daemon restart (Phase 6) | **PASS** | Docker daemon stopped/started → all services came back healthy (`restart: unless-stopped`) |
| — | Neon override | **PASS (config only)** | `../compose.neon.yml` override valid; removes `db`/`migrate`/`ingest` |

**Totals: PASS 33 · FAIL 1 (#23, app-inherent LLM latency) · BLOCKED 0 · MANUAL 1 (#7 real Google sign-in) · NOT TESTED 2 (global queue limit, HTTPS cert issuance)**

## 4. Measurements

| Item | Value |
|---|---|
| `pebble-api` image | 1.32 GB (JDK + g++ for the sandbox) |
| `pebble-video-engine` image | 1.58 GB (Manim + FFmpeg + cairo/pango; no LaTeX) |
| `pebble-web` image | 77.8 MB |
| Cold start (empty volumes) | 78 s to `up` return, ≈ 100 s to all-healthy (incl. ingest of 3,563 problems) |
| Video generation | 140–185 s per video (avg ≈ 168 s); breakdown: generate 105 s (Azure LLM), narrate 19 s, render 38 s, mux 10 s |
| Peak engine CPU/RAM during render | ~3.5 vCPU, ~0.5 GB (sampled via `docker stats`) |
| api steady-state | ~92 MB, ~0.3 vCPU |
| Disk after 3 videos | workspace 9.1 MB, stable |

## 5. Code changes outside the new Docker files

| File | What | Why |
|---|---|---|
| `api/backend/app/execution/sandbox.py` | `_apply_resource_limits` now takes an `as_limit`; JVM commands (`java`/`javac`) get a 5 GB RLIMIT_AS (virtual reservation only), Python/C++ keep 256 MB; CPU/NPROC limits unchanged | The fixed 256 MB cap can never start a JVM — Java was broken on **any** Linux (Render included), not just Docker. Decision taken after asking; kept as small as possible |
| `api/backend/app/execution/runner.py` | `execute_python` (trace path) now passes **only** `PYTHONPATH` as extra env instead of `dict(os.environ)` | The old code reintroduced the entire parent env past the sanitizer, so user-executed code could read `DATABASE_URL`, `JWT_SECRET`, `POSTGRES_PASSWORD`, all API keys. Pre-existing security bug, proven by test #28 before the fix |
| `api/scripts/docker_ingest.py` | new file | Docker-only helper (idempotent/resumable ingest entrypoint); app logic untouched |
| `video-engine/Dockerfile` | replaced the pre-existing one | It was unpinned (`python:3.11-slim`), ran as root and copied the workspace into the image |
| `frontend/Dockerfile`, `frontend/nginx.conf` | healthcheck uses `127.0.0.1` and nginx also listens on `[::]:80` | The container healthcheck connected to `::1` while nginx listened IPv4-only, so `web` reported `unhealthy` although the site worked (found during final checks) |

## 6. Pre-existing issues found (not caused by Docker)

1. **Secret leak to sandboxed user code** (severe) — fixed, see §5. Would have leaked on Render too.
2. **Java sandbox broken on Linux** (`RLIMIT_AS 256 MB` vs JVM) — fixed, see §5.
3. **11 api test failures also present on `main`**: `test_ask_*` (assertion vs changed response copy), `test_intent_groq_*` (Groq client no longer sends `response_format`; mock drift), `test_problems.py::test_resolve_by_typo_trgm` (expects data in the test DB), `test_universal_dsa.py::test_cpp_execution_sandbox` (expects no trace, gets one), `test_history` status set drift.
4. **7 video-engine test failures also present on `main`**: `test_kit.py` (3), `test_prompt_builder.py` (4) — code/prompt drift.
5. **Video generation takes ≈ 168 s**, over the 2-minute target — dominated by Azure OpenAI latency (105 s "generate" stage), identical outside Docker.
6. `frontend/.env.example` carries unused AI-Studio leftovers (`GEMINI_API_KEY`, `APP_URL`) — confirmed nothing in `frontend/src` reads them; only `VITE_API_URL` and `VITE_GOOGLE_CLIENT_ID` are consumed.
7. `express`, `dotenv`, `@google/genai` in frontend `package.json` are unused (no server file) — harmless; the production frontend is static files in nginx.
8. `POST /conversations/{id}/messages` only appends messages; problem resolution happens in `POST /ask` (the task description assumed otherwise).
9. The Playground gallery (`/playground/gallery` → `playground-gallery` view) is `import.meta.env.DEV`-gated in the app, so it renders as the landing page in production builds.

## 7. What you must do manually

1. **Real Google sign-in** (route proven by test #7, but a real token needs a browser):
   - open `http://localhost` in your browser (Google accepts `http://localhost` as an authorized origin),
   - in Google Cloud Console → Credentials → your OAuth client → *Authorized JavaScript origins* add `http://localhost` (and later `https://your-domain.com` for EC2),
   - click *Continue with Google*, sign in, verify the redirect lands in the app.
2. **HTTPS certificate issuance on EC2** — needs a real domain pointing at the instance (`WEB_PORT=8080 DOMAIN=… docker compose --profile https up -d`); the compose config is validated, the cert issuance is not (impossible locally).
3. **Eyeball one rendered frame** — `../shots/render_frame.png` (extracted from a real rendered video). Automated vision check was unavailable in this session; font inventory (6 DejaVu faces) and zero font/glyph warnings across all renders are the recorded evidence.
4. **EC2 deployment** — follow `DEPLOY_EC2.md`; then run `../scripts/smoke.sh http://localhost 1`.

## 8. Recommended EC2 instance

**c7g.xlarge (4 vCPU, 8 GB, ARM) — or c6i.xlarge (4 vCPU, 8 GB) for x86.**
Reason: the video render bursts to ~3.5 vCPU and ~0.5 GB; 4 vCPU covers the burst, 8 GB
leaves headroom for the api container's JVM sandbox (peak a few hundred MB committed) and
Postgres. 2 vCPU (t3.large) works but slows the CPU-bound Manim stage. EBS: 30 GB gp3
(see the amd64/2-vCPU section for the measured disk and 2-core profile).

For Google Cloud see `DEPLOY_GCP.md` (e2-standard-2, 2 vCPU / 8 GB — validated below).

## 9. amd64 and 2 vCPU results (GCP e2-standard-2 pre-check)

The original results above were measured on arm64 (Apple M4). Before deploying to a
2 vCPU / 8 GB amd64 GCP VM, the whole stack was rebuilt and run as `linux/amd64`.

### amd64 build + run proof (under emulation on the M4; timing not meaningful)

| Check | Result | Evidence |
|---|---|---|
| `docker compose build --no-cache` with `DOCKER_DEFAULT_PLATFORM=linux/amd64` | **PASS, no Dockerfile changes needed** | build log EXIT=0; zero compile failures for manimpango/pycairo/JDK/g++ |
| Image architectures | **PASS** | `docker image inspect` → `pebble-api`, `pebble-video-engine`, `pebble-web`, `db` all `linux/amd64` |
| Bring-up | **PASS** | all four services healthy; `migrate`/`ingest` exited 0; 3,563 problems / 9,109 solutions ingested under emulation |
| Full smoke on amd64 | **PASS** | register/login/chat (real Groq), playground Python `ok` + Java `ok` + C++ `ok` (C++ needed the in-schema `timeout_seconds=30` because g++ takes ~12.6 s under QEMU vs <1 s native — emulation slowness only; compile verified directly in-container: rc=0, run rc=0) |
| Real video job on amd64 | **PASS** | queued→running→completed; blob URL 200 `video/mp4`; stage timings under QEMU: generate 102 s / narrate 24 s / render 352 s / mux 149 s (render+mux inflated by emulation; generate identical to native — network-bound) |
| Security re-checks on amd64 | **PASS** | (a) `os.environ` in user code → `[]` sensitive names; (b) bundle grep → "NO SECRETS IN BUNDLE"; (c) 315 log lines scanned for all real secret values → zero hits |

Emulation note: with Docker Desktop's Rosetta mode the 256 MB `RLIMIT_AS` sandbox fails
(`rosetta error: mmap_anonymous_rw mmap failed`) — that is a Rosetta artifact, not an app
bug: the identical subprocess test passes with no limit / 2 GB limit, and passes with the
256 MB limit once Rosetta is disabled (QEMU). Real amd64 hardware has no Rosetta layer.
No code or Dockerfile change was made for this.

### 2 vCPU / 8 GB simulation (native arm64, `cpus: 2` / `mem_limit: 5g` on video-engine,
1 CPU / 1 GB api, 1 CPU / 768 MB db, 256 MB web — temporary uncommitted override)

| Run | PEBBLE_RENDER_WORKERS | Total | generate | narrate | render | mux | Peak engine CPU | Peak engine RAM | OOMKilled |
|---|---|---|---|---|---|---|---|---|---|
| problem 10 | 3 (default) | 305.7 s | 227.1 s | 21.3 s | 40.1 s | 16.3 s | 199.7 % (cap hit) | 791 MB | false |
| problem 12 | 2 | 264.0 s | 132.2 s | 27.4 s | 84.0 s | 19.5 s | 219.7 % (cap hit) | 655 MB | false |

- CPU is saturated at the 2-core cap with either worker count; the render-stage
  difference (40 s vs 84 s) is within per-video scene-count variance, so the speed
  comparison is inconclusive — but memory is measurably lower with 2 workers
  (655 MB vs 791 MB) and nothing was OOM-killed.
- **Default changed:** `PEBBLE_RENDER_WORKERS=2` in `../.env.example` (comment explains why).
  Raise to 3 only on 4+ vCPU.
- Budget ~3–5 minutes per video end-to-end on a 2 vCPU VM; the Azure "generate" stage
  (2+ minutes) dominates and is network-bound, so a bigger instance mainly shortens the
  CPU-bound render/mux stages.
- The temporary override used (not committed; recreate if needed):

```yaml
services:
  video-engine: {cpus: 2, mem_limit: 5g, environment: {PEBBLE_RENDER_WORKERS: "2"}}
  api: {cpus: 1, mem_limit: 1g}
  db: {cpus: 1, mem_limit: 768m}
  web: {mem_limit: 256m}
```

### VM-readiness checks

| Check | Result | Evidence |
|---|---|---|
| Compose feature level | **PASS** | `docker compose config` valid (default + neon + https profiles); newest feature used is `!reset` (compose.neon.yml), needs plugin ≥ 2.24.4 — Ubuntu 24.04's Docker apt repo ships far newer v2.x |
| restart policies | **PASS** | api/db/video-engine/web = `unless-stopped`; migrate/ingest/preflight = `no` (one-shots) |
| VM stop/start | **PASS** | `docker compose stop` → `start` → all services healthy again, `/api/health` = `{"status":"ok","db":true}` |
| Clean-room after changes | **PASS** | fresh clone + only `.env` → `up --build -d` → all healthy in ~45 s; smoke 12 PASS / 0 FAIL (video skipped with `WITH_VIDEO=0` to save Azure cost; video correctness proven above) |
| Disk footprint | **PASS (fits 40 GB)** | `docker system df`: images 5.5 GB + build cache 10.75 GB (6.67 GB reclaimable) + volumes 170 MB — a fresh VM lands ≈ 17–18 GB before data; 40 GB leaves ~20 GB for Postgres, logs and 10+ renders (~3 MB each) |
| CORS for a public IP | **PASS** | `Origin: http://203.0.113.10` not in `CORS_ORIGINS` → response has **no** `Access-Control-Allow-Origin` header; after adding it → `access-control-allow-origin: http://203.0.113.10` echoed. Documented in `../.env.example`; test origin removed afterwards |
| arm64 re-check after all changes | **PASS** | native stack rebuilt and healthy after every change; clean-room run above was native arm64 |

### Files changed in this phase (outside docs)

| File | Change | Reason |
|---|---|---|
| `../.env.example` | `PEBBLE_RENDER_WORKERS=2` default + measured rationale; CORS comment for `http://<static-ip>` / `https://<domain>` | 2-vCPU simulation data; verified CORS behaviour |
| `../scripts/gcp-create-vm.sh` | new | reviewable gcloud resource creation (never auto-run) |
| `DEPLOY_GCP.md` | new | GCP-specific deployment guide matching what was tested |
| `DEPLOY_EC2.md` | sizing section refreshed with 2-vCPU data; 30 GB EBS | keep accurate after new measurements |
| (no Dockerfile/compose/code changes were needed for amd64) | | |
