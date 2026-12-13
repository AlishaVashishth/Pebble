# Pebble system design — Mermaid diagram (export to Excalidraw)

## How to export to Excalidraw

1. Go to https://excalidraw.com
2. Menu (☰) → **More tools** → **Mermaid to Excalidraw**
3. Paste the code block below (the text between the two fence lines) into the panel
4. Click **Insert** — the diagram lands on the canvas as editable Excalidraw shapes

## The diagram

```mermaid
flowchart LR
    U["User browser"]

    subgraph GCPVM["GCP VM e2-standard-2 - one Docker network"]
        W["web container - nginx - port 80 only public door"]
        A["api container - FastAPI the brain"]
        V["video-engine container - Manim + ffmpeg the studio"]
        D[("db container - PostgreSQL persistent disk")]
        Q[("ve_data volume - jobs queue SQLite")]
    end

    subgraph AZ["Azure cloud"]
        LLM["Azure OpenAI - writes scenes"]
        TTS["Azure Speech - voice-over"]
        BLOB["Azure Blob - finished videos"]
    end

    GH["GitHub - LeetCode solutions"]
    GG["Google - sign-in check"]

    U -->|http://34.173.151.242| W
    U -->|plays video from link| BLOB
    W -->|"/api/... prefix stripped"| A
    A --> D
    A -->|"POST /generate-video + X-API-Key"| V
    A -->|"polls /video-status every 5s"| V
    V --> Q
    V --> LLM
    V --> TTS
    V -->|uploads final.mp4| BLOB
    GH -.->|one-time ingest| D
    GG -.->|verifies Google login token| A
```

## What the shapes mean (so you can colour them in Excalidraw)

- **Boxes inside the big box** = the five containers running on the VM; the big
  box is the private Docker network. Only `web` is reachable from outside.
- **Cylinder shapes** (db, jobs queue) = places where data is stored on
  persistent disks, so they survive restarts.
- **Solid arrows** = request paths that run all the time.
- **Dotted arrows** = things that happen only sometimes (the one-time data
  import, and the Google token check during login).
- **Boxes in the Azure cloud** = external services Pebble calls; nothing runs
  there, the VM just talks to them.

If you want an even simpler version for a slide, delete the `AZ` subgraph and
merge its three boxes into one box labelled "Azure AI services".
