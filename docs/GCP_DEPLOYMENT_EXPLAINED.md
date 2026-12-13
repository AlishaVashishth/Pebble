# Pebble on Google Cloud — explained simply

This document explains, in plain language, how the Pebble app is deployed on a
Google Cloud virtual machine, how the pieces fit together, and what happens
when you start it. It avoids commands on purpose — for the exact commands see
`DEPLOY_GCP.md`.

---

## 1. The big idea

The whole application runs as **Docker containers** on one small Google Cloud
machine. That means every piece of Pebble (the website, the server that thinks,
the video factory, and the database) is packed into its own sealed box with
everything it needs inside. You never install Python, Node, nginx or a database
on the machine itself — you install only Docker, and Docker runs the boxes.

Because of this, the machine needs exactly three things:

1. Docker installed
2. The project code (a git clone)
3. One hidden file called `.env` that holds all the passwords and keys

Everything else — building, starting, updating — is one command.

---

## 2. What is Docker, in one paragraph?

Normally, putting an app on a server means installing lots of software on that
server and hoping all the versions agree with each other. **Docker** solves
this by packaging an application together with everything it needs — its
programming language, its libraries, its tools — into a sealed box called a
**container**. The server only needs Docker itself; the containers bring their
own world with them. A container is not a full virtual machine: it is much
smaller and starts in seconds, because it shares the machine's operating
system kernel and only isolates the files and processes. The recipe for
building a box is written in a file called a **Dockerfile**, and a file called
**docker-compose.yml** describes several boxes at once — which ones exist,
how they talk to each other, and in what order they start. The practical
benefit: the app runs identically on a laptop and on the cloud machine,
because it is the same box, not a re-installation.

## 3. The architecture, in simple terms

Pebble uses a classic **layered, single-entry-point architecture**:

- **One public door.** Exactly one container (web) is connected to the
  internet. Everything else lives on a private internal network. This is the
  "reverse proxy" pattern: visitors see one address, while the real work
  happens behind the door.

- **Splitting the app by job.** Instead of one giant program, the system is
  divided by responsibility: showing pages (web), thinking and answering (api),
  making videos (video-engine), and remembering (db). Each piece can be
  restarted, updated or moved without touching the others.

- **Stateless servers, stateful storage.** The web and api boxes can be
  destroyed and recreated at any moment because they keep no important data
  inside themselves. All lasting information lives in two places designed for
  it: the PostgreSQL database (users, chats, problems) on a persistent disk,
  and Azure Blob Storage (finished videos) in the cloud. This is why data
  survives restarts and updates.

- **Worker behind a queue.** Video making is slow (minutes), so it is pulled
  out of the normal request path. The api drops a job into the engine's queue
  and checks back every few seconds; the website polls the api the same way.
  Users never wait on an open connection while a video renders.

- **One-time setup jobs.** Building database tables and importing the
  LeetCode library are not web services, so they run as short-lived containers
  that start, finish and exit — before the main app is allowed to start.

- **Configuration from outside.** Every password, key and address is injected
  into the containers from a single `.env` file at start time. The same image
  can run in development or production; only the file differs.

## 4. The machine

| Thing | What we use | Why |
|---|---|---|
| Provider | Google Cloud Compute Engine | it was chosen for this deployment |
| Machine type | e2-standard-2 | 2 virtual CPUs and 8 GB of memory |
| Disk | 40 GB | the software needs about 18 GB; the rest holds the database and videos |
| Operating system | Ubuntu 24.04 | a standard, well-supported Linux |
| IP address | a static public IP (34.173.151.242) | so the address never changes when the machine restarts, and Google login keeps working |

This machine size was chosen after measuring the app: the heavy part (making
videos) needs roughly two full processors while it runs, and about half a
gigabyte of memory. 8 GB gives comfortable room for everything at once.

---

## 5. The four running boxes (containers)

Think of the app as a small company with four employees:

- **web (the doorman).** It shows the website to visitors and passes every
  request that starts with `/api` to the server box. It is the only box
  connected to the internet. It also adds security headers, compresses large
  files, and caches the website's assets so pages load fast.

- **api (the brain).** The FastAPI server. It handles accounts and logins,
  answers questions about coding problems, runs the playground where users
  execute Python, Java and C++ code (safely, in a locked-down sandbox), and
  talks to the database. It is not reachable from the internet directly — only
  through the doorman.

- **video-engine (the film studio).** A separate server that turns a coding
  explanation into a narrated video. It asks Azure's AI to write animation code,
  renders it with a library called Manim, adds a spoken voice-over from Azure
  Speech, glues everything together with ffmpeg, and uploads the finished video
  to Azure's cloud storage. It works on one video at a time and keeps its
  notes (a small work log) on a persistent disk so nothing is lost on restart.

- **db (the memory).** A PostgreSQL database that stores users, conversations,
  coding problems and solutions. Its data lives on a persistent disk, so it
  survives restarts. A special extension (`pg_trgm`) lets the app find
  problems even when the user misspells them.

Three short-lived helpers run once and then disappear:

- **preflight** — a checklist. Before anything starts, it checks that `.env`
  is complete (no missing or placeholder passwords) and refuses to continue
  with a clear message if something is wrong.
- **migrate** — builds the empty tables in the database (the skeleton the app
  needs).
- **ingest** — downloads a public collection of LeetCode solutions from GitHub
  and fills the tables (about 3,500 problems, 9,000 solutions). It only does
  this if the tables are empty, so restarting never duplicates anything.

They start in a strict order: checklist → database ready → tables built →
data filled → brain healthy → doorman open.

---

## 6. How the pieces talk

- Your browser only ever talks to the doorman (web) on port 80.
- The doorman forwards anything under `/api` to the brain (api).
- The brain reads and writes to the memory (db) over a private network that
  no outsider can reach.
- When a video is requested, the brain sends the job to the film studio
  (video-engine) with a shared secret key, and politely asks every few seconds
  whether the video is ready.
- When the video is finished, the studio uploads it to Azure Blob Storage and
  hands back a public link; the browser plays it directly from there.

Because the browser talks to one single address, there are no cross-origin
complications — the allowed origins are listed in `.env` and the server
rejects anyone not on the list.

---

## 7. The deployment steps, in words

1. **Create the machine.** A small Google Cloud instance is created with
   Ubuntu, a 40 GB disk, and firewall doors for web traffic (port 80, later
   443). A static IP is reserved so the address stays the same. All of this is
   written down in `../scripts/gcp-create-vm.sh`, which shows what it will create
   and asks before doing anything.

2. **Install Docker.** The machine gets Docker from Docker's official
   repository. Nothing else is installed.

3. **Get the code.** The project is cloned from GitHub, and the branch with
   the Docker setup is checked out.

4. **Fill in the secrets.** The file `.env` is created in the project folder.
   It holds the database password, the login-signing secrets, the Google
   client id, the Groq key used to understand user questions, all the Azure
   keys used for video making, and one shared key that the brain and the film
   studio use to recognise each other. This file never goes into git and never
   goes into the containers' images — it is injected at start time.

5. **Start everything.** One command (`docker compose up --build -d`) builds
   the boxes and starts them in the right order. On the very first start this
   takes a few minutes: the boxes are built from source, the tables are
   created, and the LeetCode library is downloaded and stored. Every later
   start is fast, because everything is already in place.

6. **Check it.** A ready-made test script (`../scripts/smoke.sh`) registers a
   test user, logs in, sends a question, runs the playground in all three
   languages, and (if Azure keys are present) creates one real video and
   checks that it plays. If it all passes, the deployment is done.

---

## 8. What a video costs in time and money on this machine

Making one educational video takes about **4 to 5 minutes** on this 2-CPU
machine. Most of that time the app is waiting for Azure's AI to write the
animation code (about one and a half to two minutes); the actual drawing and
voice work happen on the machine afterwards. Each video costs a few US cents
(typically 5–7 cents) in Azure usage, which the system tracks and reports in
its logs. If faster videos are ever needed, the answer is a bigger machine,
not different software.

---

## 9. Why this setup is safe

- Only the doorman is exposed to the internet; the brain, studio and database
  are on a private network.
- No passwords are stored in the code, in the images, or in the logs — the
  log files were checked line by line for leaked secrets.
- The containers run as an unprivileged user, not as the machine's root.
- Code that users paste into the playground runs in a locked sandbox with
  time, memory and process limits, and it cannot see the app's secrets.
- Traffic limits are built in: request sizes are capped, and spamming any
  endpoint returns a polite "too many requests".

---

## 10. Living with it day to day

- **Updating:** pull the latest code and run the same start command; the boxes
  are rebuilt and replaced while the data stays.
- **Restarting the machine:** everything comes back by itself, because every
  running box is told to always restart unless someone deliberately stopped it.
- **Looking at what's happening:** each box writes simple, rotating logs; you
  can follow them live per box.
- **Backups:** one command dumps the entire database to a file; keep copies of
  that file somewhere safe (it holds all users and conversations).
- **Freeing space:** old build leftovers can be cleared with Docker's built-in
  cleanup; this machine rarely needs it — the disk was sized with room to spare.

---

## 11. The honest limits

- Video generation cannot beat the AI's writing time — expect 4–5 minutes per
  video on this machine, no matter what.
- Google login works on the plain HTTP address, but a real domain with HTTPS
  is recommended before sharing the app widely; the setup has an optional
  one-box HTTPS add-on that fetches and renews a free certificate.
- The database lives on the same machine. For very valuable data, take regular
  backups (see above) or move to a managed database later — the app supports
  that with one file change.
