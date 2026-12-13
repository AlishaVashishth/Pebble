#!/usr/bin/env python3
"""Docker entrypoint for the one-shot `ingest` compose service.

Idempotent and resumable:
  - If the `problems` and `solutions` tables already have rows, exit 0
    (re-running `docker compose up` never duplicates data).
  - Otherwise run scripts/ingest_solutions.py with retries. The git clone of
    walkccc/LeetCode is cached on the `ingest_cache` volume, so a failed or
    interrupted run resumes from the existing clone.

Reads DATABASE_URL from the environment (set by compose).
"""

from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

REPO_PATH = Path("/app/data/source_repo")
REPO_URL = "https://github.com/walkccc/LeetCode"
MAX_ATTEMPTS = 3


def table_count(engine, table: str) -> int:
    from sqlalchemy import text

    with engine.connect() as conn:
        return int(conn.execute(text(f"SELECT COUNT(*) FROM {table}")).scalar() or 0)


def already_ingested() -> bool:
    from backend.app.db.session import get_engine

    engine = get_engine()
    if engine is None:
        print("[ERROR] DATABASE_URL is not set.", file=sys.stderr)
        sys.exit(1)
    problems = table_count(engine, "problems")
    solutions = table_count(engine, "solutions")
    print(f"[INFO] Current row counts: problems={problems}, solutions={solutions}")
    return problems > 0 and solutions > 0


def run_ingest() -> int:
    cmd = [
        sys.executable,
        str(PROJECT_ROOT / "scripts" / "ingest_solutions.py"),
        "--repo-path",
        str(REPO_PATH),
        "--repo-url",
        REPO_URL,
    ]
    for attempt in range(1, MAX_ATTEMPTS + 1):
        print(f"[INFO] Ingest attempt {attempt}/{MAX_ATTEMPTS} ...")
        result = subprocess.run(cmd)
        if result.returncode == 0:
            print("[SUCCESS] Ingestion completed.")
            return 0
        print(f"[WARN] Ingest attempt {attempt} failed with exit code {result.returncode}.", file=sys.stderr)
        if attempt < MAX_ATTEMPTS:
            time.sleep(5 * attempt)
    print("[ERROR] Ingestion failed after retries.", file=sys.stderr)
    return 1


def main() -> int:
    if already_ingested():
        print("[INFO] Tables already populated; nothing to do.")
        return 0
    return run_ingest()


if __name__ == "__main__":
    sys.exit(main())
