"""Batch-executes all catalog items through the real backend execute_code tracer."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
API_DIR = ROOT / "api"
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from backend.app.execution.runner import execute_code

CATALOG_DIR = Path(__file__).resolve().parent / "catalog"
OUT_PATH = Path(__file__).resolve().parent / "catalog_traces.json"


def main() -> None:
    results = {}
    for file_path in sorted(CATALOG_DIR.glob("*.json")):
        item = json.loads(file_path.read_text(encoding="utf-8"))
        lang = item.get("language", "python")
        code = item.get("code", "")
        res = execute_code(lang, code)
        steps = [
            s.model_dump() if hasattr(s, "model_dump") else dict(s)
            for s in (res.trace_steps or [])
        ]
        results[item["id"]] = {
            **item,
            "exec_status": res.status,
            "stdout": res.stdout,
            "stderr": res.stderr,
            "trace_steps": steps,
        }
        print(f"{item['id']}: status={res.status} steps={len(steps)} stdout={res.stdout.strip()[:40]}", flush=True)
    OUT_PATH.write_text(json.dumps(results), encoding="utf-8")
    print(f"Wrote {len(results)} traces to {OUT_PATH}", flush=True)


if __name__ == "__main__":
    main()
