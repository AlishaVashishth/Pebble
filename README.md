# Pebble — AI DSA Learning Platform

Pebble is an AI tutor for Data Structures & Algorithms. Students ask questions
in plain English ("two summ", "LeetCode 56", or pasted code), get
beginner-friendly explanations backed by a library of 3,500+ LeetCode
problems, watch their code execute step by step, and generate **narrated
animation videos** that explain an algorithm — built end-to-end by AI.

| | |
|---|---|
| **Frontend** | React 19 · TypeScript · Vite · Tailwind CSS |
| **Backend** | Python · FastAPI · SQLAlchemy 2 · PostgreSQL 16 (psycopg 3) · Alembic |
| **Video engine** | Python · FastAPI · Manim · ffmpeg · Azure OpenAI + Speech + Blob |
| **AI models** | Groq **Llama 3.1 8B** (intent) · Azure **gpt-5-mini** (video scenes) · Azure Speech (voice) |
| **Deployment** | Docker Compose — one command, one VM, four containers |

## Screenshots

| Landing | Playground (step-by-step trace) |
|---|---|
| ![Landing](docs/images/home.png) | ![Playground](docs/images/playground.png) |

| Sign in / Sign up | AI-generated video frame |
|---|---|
| ![Auth](docs/images/login.png) | ![Video](docs/images/video-frame.png) |

## What it does

- **Ask anything** — "two summ" (typo? trigram search still finds *Two Sum*),
  "LeetCode 56", or paste code. A fast LLM classifies the intent; PostgreSQL
  fuzzy-matching finds the problem.
- **Generate explainer videos** — the engine asks Azure OpenAI to write a
  7-scene storyboard *with working Manim code*, repairs broken scenes
  automatically, renders, adds an Azure Speech voice-over, and publishes to
  Azure Blob Storage. Cached by content fingerprint: the same request never
  renders twice.
- **Playground** — paste Python, Java or C++ and watch it run line by line.
  User code executes in a hardened sandbox: CPU/memory/process limits, hard
  timeout, no access to secrets, output capped.
- **Accounts** — email/password (Argon2 + JWT) and Google sign-in.
- **Roadmaps & progress** — onboarding provisions a personal DSA roadmap with
  progress tracking.

## Quick start (local)

```bash
cp .env.example .env      # fill in secrets once (every variable is commented)
docker compose up --build -d
```

That's it. The stack self-orchestrates:

```text
preflight (checks .env) → db → migrate (schema) → ingest (3,563 problems, 9,109 solutions)
                        → video-engine → api → web
```

Then open **http://localhost** and check `http://localhost/api/health` →
`{"status":"ok","db":true}`. Verify everything with:

```bash
./scripts/smoke.sh http://localhost 1   # register, chat, playground ×3, one real video
```

> Generate secrets with `openssl rand -hex 32`. The video pipeline needs Azure
> credentials; chat needs a Groq key (`INTENT_PROVIDER=groq`). Without them,
> every other feature still works.

## Architecture

```mermaid
flowchart LR
    U["Browser"] -->|port 80| W["web · nginx<br>SPA + /api proxy"]
    W -->|/api/ prefix stripped| A["api · FastAPI<br>auth · chat · playground"]
    A --> D[("PostgreSQL 16<br>pg_trgm")]
    A -->|"X-API-Key"| V["video-engine<br>Manim + ffmpeg"]
    V --> Q[("jobs.db on volume")]
    V --> O["Azure OpenAI"]
    V --> S["Azure Speech"]
    V --> B["Azure Blob"]
    U -->|"plays mp4"| B
```

Only `web` is exposed — everything else lives on a private Docker network,
which removes CORS headaches and shrinks the attack surface. Database tables
are built and LeetCode solutions are imported by one-shot containers, so a
cold start needs **zero manual steps**.

## Deploy to the cloud

Tested end-to-end on **Google Cloud e2-standard-2** (2 vCPU / 8 GB / 40 GB,
Ubuntu 24.04) — amd64 build proven, clean-room verified, ~18 GB disk used
after the first build.

| Guide | Use it for |
|---|---|
| [docs/DEPLOY_GCP.md](docs/DEPLOY_GCP.md) | Google Cloud, step by step |
| [docs/DEPLOY_EC2.md](docs/DEPLOY_EC2.md) | AWS EC2, step by step |
| [docs/GCP_DEPLOYMENT_EXPLAINED.md](docs/GCP_DEPLOYMENT_EXPLAINED.md) | how the deployment works, in plain language |
| [docs/PROJECT_EXPLAINED.md](docs/PROJECT_EXPLAINED.md) | the whole project explained simply |

**Measured performance on 2 vCPU / 8 GB:** one video ≈ **4–5 min** (~$0.06 of
Azure usage, cost logged per video), engine peaks at ~0.8 GB RAM, no OOM
kills. All long-running services restart themselves after a crash or VM
reboot; data survives `down`/`up`.

## Tests

```bash
make test    # backend + video-engine suites, inside their containers
make smoke   # full end-to-end check through nginx
```

Backend: **274 passing** · Engine: **323 passing** — full evidence, honest
notes on pre-existing failures, and all measurements in
[docs/DOCKER_TEST_REPORT.md](docs/DOCKER_TEST_REPORT.md).

## Repository map

```text
frontend/        React SPA + nginx config + Dockerfile
api/             FastAPI backend + Alembic migrations + LeetCode ingest + tests
video-engine/    Manim video pipeline + HTTP API + SQLite job queue
scripts/         check_env.sh · smoke.sh · gcp-create-vm.sh · db-init/
caddy/           optional HTTPS profile (profile: https)
docs/            deployment guides · test report · explainers · API contracts
```

| Handy commands | |
|---|---|
| `make up` / `make down` | start / stop |
| `make logs` | follow all logs |
| `make ps` | service status |
| `make test` / `make smoke` | run the suites / end-to-end check |
| `make reset` | ⚠️ delete all data (asks first) |

## Security by default

- Secrets only in gitignored `.env`; never in images, bundle or logs (verified).
- 200 KB request cap · SlowAPI rate limits · 1 active video job per user ·
  10-job global queue.
- Sandboxed code execution with no access to app secrets.
- Log rotation (10 MB × 3) on every container; non-root container users.

## Docs & contracts

API contract, video contract, OpenAPI spec: [`api/docs/`](api/docs) ·
Engine API: [`video-engine/API.md`](video-engine/API.md) ·
System diagram: [docs/SYSTEM_DESIGN_MERMAID.md](docs/SYSTEM_DESIGN_MERMAID.md)
(exportable to Excalidraw).
