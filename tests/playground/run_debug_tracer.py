"""Phase B & C Backend Tracer Runner for Playground Debug Oracle."""

import json
import re
import shutil
import sys
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[2]
API_DIR = ROOT / "api"
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from backend.app.execution.runner import execute_code

CATALOG_DIR = Path(__file__).resolve().parent / "catalog"
REAL_DIR = Path(__file__).resolve().parent / "real"
OUT_PATH = Path(__file__).resolve().parent / "debug_traces.json"


def _ser(r: Any) -> Dict[str, Any]:
    return r.model_dump() if hasattr(r, "model_dump") else vars(r)


def make_crlf_comment_variant(code: str, lang: str) -> str:
    comment = "# debug-blank-comment" if lang == "python" else "// debug-blank-comment"
    lines = code.replace("\r\n", "\n").split("\n")
    out: List[str] = []
    inserted = 0
    for i, line in enumerate(lines):
        out.append(line)
        stripped = line.strip()
        # Insert a blank line + comment after a simple statement or import, without breaking else/elif/indented blocks
        if (
            inserted < 2
            and i > 0
            and i + 1 < len(lines)
            and stripped
            and not stripped.startswith(("#", "//", "/*", "*"))
            and (lang == "java" and stripped.endswith(";") and not lines[i + 1].strip().startswith("else"))
        ):
            indent = " " * (len(line) - len(line.lstrip()))
            out.append("")
            out.append(f"{indent}{comment}")
            inserted += 1
        elif (
            inserted < 2
            and lang == "python"
            and i > 0
            and i + 1 < len(lines)
            and stripped
            and not line.startswith(" ")
            and not line.startswith("\t")
            and not stripped.startswith(("#", "def ", "class ", "if ", "for ", "while ", "else", "elif"))
            and not lines[i + 1].strip().startswith(("else", "elif"))
        ):
            out.append("")
            out.append(comment)
            inserted += 1
    return "\r\n".join(out)


def main() -> None:
    has_gpp = shutil.which("g++") is not None
    programs: List[Dict[str, Any]] = []

    for p in sorted(CATALOG_DIR.glob("*.json")):
        item = json.loads(p.read_text(encoding="utf-8"))
        if item.get("mode") != "code":
            continue
        programs.append({
            "id": item["id"],
            "base_id": item["id"],
            "variant_kind": "original",
            "category": item.get("category", "other"),
            "language": item["language"],
            "code": item["code"],
            "sampleInput": item.get("sampleInput", ""),
            "expectedPanels": item.get("expectedPanels", []),
            "expectedOutput": item.get("expectedOutput", ""),
            "expectedChip": item.get("expectedChip", ""),
        })

    real_specs = [
        ("real_p1_bfs_graph", "java", REAL_DIR / "p1_bfs_graph.java", "graphs", ["panel-graph", "panel-queue"], "BFS Traversal:", "BFS on a graph"),
        ("real_p2_spiral_matrix", "cpp", REAL_DIR / "p2_spiral_matrix.cpp", "matrix_dp", ["panel-matrix"], "Spiral Order:", "Matrix"),
        ("real_p3_factorial", "java", REAL_DIR / "p3_factorial.java", "recursion", ["panel-callStack"], "Factorial: 120", "Recursion"),
    ]
    for rid, lang, path, cat, panels, out_str, chip in real_specs:
        if path.exists():
            programs.append({
                "id": rid,
                "base_id": rid,
                "variant_kind": "original",
                "category": cat,
                "language": lang,
                "code": path.read_text(encoding="utf-8"),
                "sampleInput": "",
                "expectedPanels": panels,
                "expectedOutput": out_str,
                "expectedChip": chip,
            })

    # Add Phase C metamorphic CRLF + comment variants for representative syllabus items + real programs
    meta_targets = [
        "bfs_graph_py", "bubble_sort_py", "two_sum_py", "valid_parentheses_py",
        "bst_insert_py", "heap_min_py", "matrix_spiral_py", "fibonacci_py",
        "factorial_java", "bfs_tree_java", "real_p1_bfs_graph", "real_p3_factorial",
    ]
    by_id = {p["id"]: p for p in programs}
    for tid in meta_targets:
        if tid in by_id:
            base = by_id[tid]
            programs.append({
                **base,
                "id": f"{tid}__crlf_comments",
                "base_id": tid,
                "variant_kind": "crlf_comments",
                "code": make_crlf_comment_variant(base["code"], base["language"]),
            })

    results: Dict[str, Any] = {}
    for prog in programs:
        if prog["language"] == "cpp" and not has_gpp:
            results[prog["id"]] = {
                **prog,
                "exec_status": "BLOCKED",
                "blocked_reason": "g++ not found on PATH",
                "stdout": "",
                "stderr": "",
                "trace_steps": [],
            }
            print(f"{prog['id']:38s} | BLOCKED (g++ not on PATH)", flush=True)
            continue

        res = _ser(execute_code(prog["language"], prog["code"], timeout=20))
        steps = res.get("trace_steps") or []
        results[prog["id"]] = {
            **prog,
            "exec_status": res.get("status", "error"),
            "stdout": res.get("stdout", ""),
            "stderr": res.get("stderr", ""),
            "trace_steps": steps,
        }
        print(f"{prog['id']:38s} | {res.get('status'):10s} | steps={len(steps):3d}", flush=True)

    OUT_PATH.write_text(json.dumps(results), encoding="utf-8")
    print(f"Wrote {len(results)} debug traces to {OUT_PATH}")


if __name__ == "__main__":
    main()
