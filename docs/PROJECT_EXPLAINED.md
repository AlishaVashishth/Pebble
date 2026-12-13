# Pebble — the whole project, explained simply

One document that explains what Pebble is, how each part works, which AI
models it uses, how it is deployed, and how it is run day to day — in plain
language. Where a number or claim matters, it comes from the actual test
report (`DOCKER_TEST_REPORT.md`) in this repository.

---

## 1. What Pebble is

Pebble is an **AI tutor for data structures and algorithms (DSA)**. A student
can:

- **Ask questions** — type "Two Sum", "LeetCode 56", a misspelled title, or
  paste their own code, and Pebble finds the matching problem and explains it
  in beginner-friendly language.
- **Visualise code** — paste code into the Playground and watch it execute
  step by step (arrays, linked lists, trees, recursion, stacks, queues).
- **Generate videos** — ask for a video explanation of a problem and Pebble's
  video engine writes, draws, narrates and publishes a short animated video.

---

## 2. The three parts

The repository contains three applications plus a database. Each is packaged
as a Docker container (see section 5).

| Part | Folder | What it does | Technology |
|---|---|---|---|
| Frontend | `frontend/` | The website the student sees and clicks | React 19, TypeScript, Vite, Tailwind CSS |
| Backend API | `api/` | The "brain": logins, chat, search, playground, video job tracking | Python, FastAPI, SQLAlchemy 2, PostgreSQL (psycopg 3), Alembic |
| Video engine | `video-engine/` | The "film studio": writes scenes, renders animation, adds narration, uploads video | Python, FastAPI, Manim, ffmpeg, Azure SDKs |
| Database | (provided by Docker) | Stores everything | PostgreSQL 16 with the `pg_trgm` fuzzy-search extension |

---

## 3. The AI models it uses

Pebble uses three different AI services, each for a different job. All model
choices are set in the `.env` file, so they can be changed without touching
code.

### a) Understanding the user — Groq (Llama 3.1 8B)

- **Model:** `llama-3.1-8b-instant`, served by Groq (very fast, very cheap).
- **Job:** when a user types something, this model decides what the user
  wants: a specific problem ("two summ"), a problem number ("LeetCode 56"),
  pasted code, small talk ("hello"), or something unrelated ("what's the
  weather").
- **Why this model:** intent classification needs speed and low cost, not
  creativity. It answers in a few hundred milliseconds.

### b) Writing the video script — Azure OpenAI (gpt-5-mini)

- **Model:** the `gpt-5-mini` deployment on Azure OpenAI.
- **Job:** for each video, this model writes the entire storyboard: 7 scenes
  (hook, question, idea, dry runs, edge case, recap) with beginner-friendly
  narration text **and working Manim animation code** for every scene.
- **Why Azure OpenAI:** the video pipeline depends on a specific Azure
  deployment owned by the team, with tracked costs.
- **Extra trick:** if a generated scene fails to render, the engine sends the
  error back to the same model, which repairs the animation code (up to 3
  attempts). In the deployed build this repair loop fixed all scene errors
  automatically.

### c) The voice — Azure Speech

- **Model/service:** Azure Text-to-Speech, voice `en-IN-ArjunNeural`
  (configurable in `.env`).
- **Job:** reads the narration for every scene, producing the audio track
  that gets glued onto the animation.

There is also an optional **Gemini** path for the intent job (set
`INTENT_PROVIDER=gemini`), but the deployed configuration uses Groq.

### What the AI does *not* do

It never touches the database, never sees other users' data, and never runs
the user's code. The Playground executes code in a hardened sandbox (see
section 7) — the LLM only helps explain it.

---

## 4. How the three main features work

### Chat / Ask

1. The user types a question.
2. Groq classifies the intent in milliseconds.
3. If it looks like a problem name or number, PostgreSQL's trigram similarity
   (`pg_trgm`) finds the closest match among 3,563 stored problems — even with
   typos ("two summ" finds "Two Sum").
4. The matching stored solution is returned with a beginner-friendly
   explanation, plus a "make a video?" offer.

### Playground

1. The user pastes code (Python, Java or C++).
2. The backend writes it to a temporary folder, instruments it so every line
   produces a "trace step", and runs it in a **sandbox**: a separate process
   with CPU, memory and process-count limits and a hard timeout.
3. The sandbox sees a minimal environment — it cannot read database passwords
   or API keys (this was verified by test).
4. The trace steps are sent back and drawn as interactive visualisations.
   Java is compiled with `javac`, C++ with `g++`; both compilers are installed
   inside the api container.

### Video generation

1. The user accepts the video offer (or requests one).
2. The backend checks limits (one active job per user, 10 jobs in the global
   queue, rate limits) and creates a job record.
3. The video engine picks the job up and runs five stages:
   - **generate** — gpt-5-mini writes the storyboard + Manim code (~1.5–2 min,
     network-bound),
   - **narrate** — Azure Speech creates the voice-over (~20 s),
   - **render** — Manim draws every scene (~40–130 s depending on machine),
   - **mux** — ffmpeg glues picture and voice per scene,
   - **stitch** — everything becomes one mp4.
4. The finished video is uploaded to Azure Blob Storage under a content
   fingerprint. The public link goes back to the backend.
5. If the same video is requested again, the fingerprint matches and the
   stored link is returned instantly — no second render, no second cost.
6. The engine deletes its scratch files after upload, so disk use stays flat.

A full video takes **4–5 minutes** on the deployed machine and costs about
**$0.05–0.07** in Azure usage; the engine logs an exact cost table for every
video.

---

## 5. How it is deployed

**One machine, one command.** Everything runs as Docker containers on a
Google Cloud VM (e2-standard-2: 2 vCPU, 8 GB RAM, 40 GB disk, Ubuntu 24.04):

```text
Browser → web (nginx, the only public door, port 80)
        → api  (FastAPI, the brain)
        → db   (PostgreSQL 16, persistent disk)

api → video-engine (Manim studio, private network)
api → Azure OpenAI / Azure Speech / Azure Blob (cloud calls)
```

- `../docker-compose.yml` describes all four containers plus three **one-shot
  jobs** that run once at startup: a checklist (`preflight`), the table
  builder (`migrate`) and the LeetCode importer (`ingest`).
- Startup order is enforced: database ready → tables built → data loaded →
  api healthy → web opens the door.
- **Only `web` is reachable from the internet**; the rest live on a private
  Docker network. This removes CORS problems and shrinks the attack surface.
- All secrets live in a single `.env` file (gitignored, never baked into
  images), injected into the containers at start time.
- The first start builds the images, creates the tables and imports 3,563
  problems with 9,109 solutions; later starts are fast and idempotent.
- A clean-room check (fresh clone + only `.env`) was run and passed, so
  nothing depends on files that exist only on a developer's laptop.

Detailed guides: `DEPLOY_GCP.md` (GCP, step by step), `DEPLOY_EC2.md`
(equivalent for AWS), `GCP_DEPLOYMENT_EXPLAINED.md` (plain-language tour).

---

## 6. Accounts and login

- **Email + password** accounts, with passwords stored as secure hashes
  (Argon2). Sessions use short-lived JWT tokens.
- **Google sign-in** via Google Identity Services: the frontend gets a Google
  token, and the backend verifies it against the configured Google client id.
- Onboarding asks a few preference questions and provisions a personal
  learning roadmap.

---

## 7. The database

PostgreSQL 16 with two important features:

- **`pg_trgm`** — trigram similarity, used for the "did you mean?" problem
  search that tolerates typos.
- **Unique constraints** on problems and solutions, so re-running the importer
  never duplicates data.

Tables include users, conversations and messages (with structured metadata),
problems, multi-language solutions, video jobs, generated videos, ask history
and roadmap progress. A separate empty `pebble_test` database is created
automatically so the test suite can never touch real data.

---

## 8. Safety and limits (already built in)

- **Request size limit:** bodies over 200 KB are rejected (413).
- **Rate limits:** e.g. 30 messages/minute on the chat endpoints — spamming
  returns 429.
- **Video limits:** 1 active job per user; 10 jobs global; unmatched-text
  jobs capped per hour.
- **Code sandbox:** user code runs in a separate process with CPU/memory/
  process limits and a timeout; infinite loops are killed; secrets are not in
  its environment; output size is capped.
- **Safe errors:** internal stack traces never reach the user; errors return
  a generic, friendly message.
- **Secret hygiene:** verified — no secrets in git, in the images, in the
  frontend bundle, or in the logs.
- **Log rotation:** every container rotates its logs (10 MB × 3 files), so
  logs cannot fill the disk.
- **Auto-recovery:** all long-running containers restart themselves after a
  crash or VM reboot (`restart: unless-stopped`), and a mid-render restart
  requeues the interrupted job.

---

## 9. How it was tested (highlights)

The full evidence is in `DOCKER_TEST_REPORT.md`; in short:

- The entire stack was built and run as **amd64** images (matching the cloud
  VM) — all services healthy, all smoke checks passing, including Python,
  Java and C++ in the playground and a real video end-to-end.
- A **2-vCPU / 8 GB profile simulation** was run: ~4–5 minutes per video,
  peak engine memory under 800 MB, no container OOM-killed.
- Data survives `down`/`up`, container restarts, and a Docker daemon restart.
- Both test suites were run inside their containers (274 + 323 tests passing;
  the failures that exist were proven to fail on the original `main` branch
  too — they are pre-existing, not caused by Dockerisation).
- Security re-checks on the final build: sandbox env isolation, bundle secret
  scan, log secret scan — all clean.

---

## 10. Running it day to day

| Task | How (concept) |
|---|---|
| Start / update | `docker compose up --build -d` after pulling the code |
| Watch logs | `docker compose logs -f api` (or any service) |
| Check health | open `/api/health` — should say status ok, db true |
| Full check | `../scripts/smoke.sh` — registers a user, chats, tests the playground, optionally makes a video |
| Backup | dump the database with `pg_dump` to a file kept outside the machine |
| Free disk | `docker system prune` (safe form) |

Measured running costs on the VM: ~18 GB of the 40 GB disk after the first
build; the engine uses ~0.5–0.8 GB RAM and briefly saturates ~2 CPUs while
rendering; everything else is lightweight.

---

## 11. Known limits (honesty section)

- Video length is dominated by the AI writing stage — a bigger machine
  speeds up rendering, not the AI.
- Google login requires a domain with HTTPS: Google rejects raw-IP and plain
  http:// origins (only http://localhost works locally). An optional HTTPS
  profile with automatic free certificates is included.
- The database lives on the same VM; for very valuable data take regular
  `pg_dump` backups or move to a managed database (supported by changing
  one `.env` value).
- A small number of pre-existing test failures exist on the original `main`
  branch (documented in the report); they are not caused by the deployment.

---

## 12. Where to look in the repo

| File | What it is |
|---|---|
| `../docker-compose.yml` | the definition of every container, volume and startup order |
| `../.env.example` | every configuration variable, commented |
| `DEPLOY_GCP.md` / `DEPLOY_EC2.md` | step-by-step cloud deployment guides |
| `GCP_DEPLOYMENT_EXPLAINED.md` | the plain-language deployment tour |
| `DOCKER_TEST_REPORT.md` | all test evidence, measurements and honest limits |
| `../scripts/smoke.sh` | one command that checks a deployment is fully working |
| `../Makefile` | shortcuts: `make up`, `make logs`, `make test`, `make smoke`, `make reset` |
| `SYSTEM_DESIGN_MERMAID.md` | the system diagram (exportable to Excalidraw) |
