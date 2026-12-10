"""
Deterministic trace repair layer for Playground Problem mode.

Fixes common LLM JSON mistakes (string steps, null/nested steps, undeclared event
targets, unknown ops, missing narrations/ids/codeLines) before schema validation.
Never fails on warnings; fails only when fewer than 3 usable steps or no
structures remain.
"""

from __future__ import annotations

import copy
import re
from typing import Any, Dict, List, Optional, Tuple

ALLOWED_PATTERNS = frozenset(
    {
        "array_pointers",
        "sliding_window",
        "recursion",
        "tree",
        "linkedlist",
        "graph",
        "queue_bfs",
        "dijkstra",
        "matrix",
        "hashmap",
    }
)

ALLOWED_STRUCTURE_TYPES = frozenset(
    {
        "array",
        "stack",
        "queue",
        "recursion",
        "tree",
        "linkedlist",
        "heap",
        "graph",
        "matrix",
        "hashmap",
        "scalar",
    }
)

ALLOWED_OPS = frozenset(
    {
        "set_value",
        "highlight",
        "move_pointer",
        "set_window",
        "push",
        "pop",
        "enqueue",
        "dequeue",
        "visit_node",
        "mark_edge",
        "set_cell",
        "map_set",
        "map_get",
        "compare",
        "swap",
        "return_value",
    }
)

_GENERIC_UPDATE_RE = re.compile(r"^\s*Update\s+[A-Za-z_]\w*\b", re.IGNORECASE)

_DEFAULT_INITIAL_BY_TYPE: Dict[str, Any] = {
    "array": [],
    "stack": [],
    "queue": [],
    "recursion": [],
    "tree": [],
    "linkedlist": [],
    "heap": [],
    "graph": {"nodes": [], "edges": []},
    "matrix": [[]],
    "hashmap": {},
    "scalar": 0,
}


def _flatten_steps(raw_steps: Any) -> List[Any]:
    if not isinstance(raw_steps, list):
        return []
    flat: List[Any] = []
    for item in raw_steps:
        if isinstance(item, list):
            flat.extend(_flatten_steps(item))
        else:
            flat.append(item)
    return flat


def _synthesize_narration(events: List[Dict[str, Any]]) -> str:
    if not events:
        return "Inspect the current state."
    parts: List[str] = []
    for ev in events[:3]:
        op = ev.get("op", "step")
        target = ev.get("target", "value")
        if op == "move_pointer":
            ptr = ev.get("pointer", "ptr")
            idx = ev.get("index", ev.get("node", ""))
            parts.append(f"move {ptr} on {target} to {idx}")
        elif op == "map_set":
            parts.append(f"store {ev.get('key')} -> {ev.get('value')} in {target}")
        elif op == "map_get":
            parts.append(f"look up {ev.get('key')} in {target}")
        elif op == "return_value":
            parts.append(f"return {ev.get('value')}")
        elif op in ("push", "enqueue"):
            parts.append(f"{op} {ev.get('value', '')} onto {target}".strip())
        elif op in ("pop", "dequeue"):
            parts.append(f"{op} from {target}")
        elif op == "swap":
            parts.append(f"swap elements in {target}")
        elif op == "compare":
            parts.append(f"compare elements in {target}")
        else:
            parts.append(f"{op.replace('_', ' ')} on {target}")
    text = "; ".join(parts)
    return text[0].upper() + text[1:] + "."


def _infer_pattern(structures: List[Dict[str, Any]]) -> str:
    types = {s.get("type") for s in structures}
    if "hashmap" in types:
        return "hashmap"
    if "tree" in types and "queue" in types:
        return "queue_bfs"
    if "tree" in types:
        return "tree"
    if "graph" in types:
        return "graph"
    if "matrix" in types:
        return "matrix"
    if "linkedlist" in types:
        return "linkedlist"
    if "recursion" in types or "stack" in types:
        return "recursion"
    if "queue" in types:
        return "queue_bfs"
    return "array_pointers"


def _resolve_undeclared_target(
    ev: Dict[str, Any],
    structures: List[Dict[str, Any]],
    structure_map: Dict[str, Dict[str, Any]],
    warnings: List[str],
) -> Optional[Dict[str, Any]]:
    op = ev.get("op")
    target = ev.get("target")
    if not isinstance(target, str) or not target.strip():
        return None
    target = target.strip()

    if op in ("set_value", "return_value"):
        init_val = ev.get("value", 0)
        if isinstance(init_val, (list, dict)):
            init_val = 0
        s = {"id": target, "type": "scalar", "initial": init_val}
        structures.append(s)
        structure_map[target] = s
        warnings.append(f"Auto-declared scalar structure '{target}' for op '{op}'.")
        return ev

    if op in ("map_set", "map_get"):
        s = {"id": target, "type": "hashmap", "initial": {}}
        structures.append(s)
        structure_map[target] = s
        warnings.append(f"Auto-declared hashmap structure '{target}' for op '{op}'.")
        return ev

    if op in ("push", "pop"):
        s = {"id": target, "type": "stack", "initial": []}
        structures.append(s)
        structure_map[target] = s
        warnings.append(f"Auto-declared stack structure '{target}' for op '{op}'.")
        return ev

    if op in ("enqueue", "dequeue"):
        s = {"id": target, "type": "queue", "initial": []}
        structures.append(s)
        structure_map[target] = s
        warnings.append(f"Auto-declared queue structure '{target}' for op '{op}'.")
        return ev

    if op in ("move_pointer", "swap", "set_window", "compare"):
        first_array = next((s for s in structures if s.get("type") == "array"), None)
        if first_array is not None:
            rebound = dict(ev)
            rebound["target"] = first_array["id"]
            warnings.append(
                f"Remapped '{op}' target '{target}' to array structure '{first_array['id']}'."
            )
            return rebound
        s = {"id": target, "type": "array", "initial": []}
        structures.append(s)
        structure_map[target] = s
        warnings.append(f"Auto-declared array structure '{target}' for op '{op}'.")
        return ev

    if op in ("visit_node", "mark_edge"):
        first_graph_or_tree = next(
            (s for s in structures if s.get("type") in ("tree", "graph")), None
        )
        if first_graph_or_tree is not None:
            rebound = dict(ev)
            rebound["target"] = first_graph_or_tree["id"]
            warnings.append(
                f"Remapped '{op}' target '{target}' to '{first_graph_or_tree['id']}'."
            )
            return rebound
        s = {"id": target, "type": "graph", "initial": {"nodes": [], "edges": []}}
        structures.append(s)
        structure_map[target] = s
        warnings.append(f"Auto-declared graph structure '{target}' for op '{op}'.")
        return ev

    if op == "set_cell":
        first_matrix = next((s for s in structures if s.get("type") == "matrix"), None)
        if first_matrix is not None:
            rebound = dict(ev)
            rebound["target"] = first_matrix["id"]
            warnings.append(
                f"Remapped 'set_cell' target '{target}' to matrix '{first_matrix['id']}'."
            )
            return rebound
        s = {"id": target, "type": "matrix", "initial": [[]]}
        structures.append(s)
        structure_map[target] = s
        warnings.append(f"Auto-declared matrix structure '{target}' for op 'set_cell'.")
        return ev

    warnings.append(f"Dropped event with undeclared target '{target}' and op '{op}'.")
    return None


def repair_trace_payload(payload: Any) -> Dict[str, Any]:
    """
    Deterministically repair an LLM-generated trace payload.

    Returns:
        {
            "trace": Optional[Dict[str, Any]],
            "why": Optional[str],
            "warnings": List[str],
            "errors": List[str],
        }
    """
    warnings: List[str] = []
    if not isinstance(payload, dict):
        return {
            "trace": None,
            "why": None,
            "warnings": warnings,
            "errors": ["Payload must be a JSON object."],
        }

    why = payload.get("why") if isinstance(payload.get("why"), str) else None
    raw_trace = payload.get("trace") if isinstance(payload.get("trace"), dict) else payload

    # 1. Repair structures
    raw_structures = raw_trace.get("structures")
    if not isinstance(raw_structures, list):
        raw_structures = []
        warnings.append("Missing structures array; initialized empty list.")

    structures: List[Dict[str, Any]] = []
    structure_map: Dict[str, Dict[str, Any]] = {}
    for idx, item in enumerate(raw_structures):
        if not isinstance(item, dict):
            warnings.append(f"Dropped non-object structure at index {idx}.")
            continue
        stype = item.get("type")
        if not isinstance(stype, str) or stype not in ALLOWED_STRUCTURE_TYPES:
            stype = "scalar"
            warnings.append(f"Defaulted invalid structure type at index {idx} to 'scalar'.")
        sid = item.get("id")
        if not isinstance(sid, str) or not sid.strip():
            sid = f"{stype}_{idx}"
            warnings.append(f"Generated missing structure id '{sid}'.")
        else:
            sid = sid.strip()
        if sid in structure_map:
            sid = f"{sid}_{idx}"
            warnings.append(f"Deduplicated structure id to '{sid}'.")
        initial = (
            copy.deepcopy(item["initial"])
            if "initial" in item
            else copy.deepcopy(_DEFAULT_INITIAL_BY_TYPE.get(stype, 0))
        )
        if "initial" not in item:
            warnings.append(f"Filled missing initial value for structure '{sid}'.")
        clean_struct = {"id": sid, "type": stype, "initial": initial}
        structures.append(clean_struct)
        structure_map[sid] = clean_struct

    # 2. Repair steps (flatten nested lists, convert strings, drop nulls/non-dicts)
    flat_steps = _flatten_steps(raw_trace.get("steps"))
    if isinstance(raw_trace.get("steps"), list) and len(flat_steps) != len(raw_trace.get("steps", [])):
        warnings.append("Flattened nested step lists.")

    repaired_steps: List[Dict[str, Any]] = []
    for idx, step in enumerate(flat_steps):
        if step is None:
            warnings.append(f"Dropped null step at index {idx}.")
            continue
        if isinstance(step, str):
            text = step.strip()
            if not text:
                warnings.append(f"Dropped empty string step at index {idx}.")
                continue
            warnings.append(f"Converted string step at index {idx} to narration-only step.")
            repaired_steps.append({"narration": text, "events": []})
            continue
        if not isinstance(step, dict):
            warnings.append(f"Dropped non-object step at index {idx} ({type(step).__name__}).")
            continue

        raw_events = step.get("events")
        if not isinstance(raw_events, list):
            if raw_events is not None:
                warnings.append(f"Replaced non-list events at step {idx} with [].")
            raw_events = []

        clean_events: List[Dict[str, Any]] = []
        for e_idx, ev in enumerate(raw_events):
            if not isinstance(ev, dict):
                warnings.append(f"Dropped non-object event at step {idx} event {e_idx}.")
                continue
            op = ev.get("op")
            if not isinstance(op, str) or op not in ALLOWED_OPS:
                warnings.append(f"Dropped unknown op '{op}' at step {idx} event {e_idx}.")
                continue
            target = ev.get("target")
            if not isinstance(target, str) or not target.strip():
                warnings.append(f"Dropped event with missing target at step {idx} event {e_idx}.")
                continue
            target = target.strip()
            if target not in structure_map:
                resolved = _resolve_undeclared_target(ev, structures, structure_map, warnings)
                if resolved is None:
                    continue
                clean_events.append(resolved)
            else:
                ev_copy = dict(ev)
                ev_copy["target"] = target
                clean_events.append(ev_copy)

        narration = step.get("narration")
        if not isinstance(narration, str) or not narration.strip() or _GENERIC_UPDATE_RE.match(narration):
            narration = _synthesize_narration(clean_events)
            warnings.append(f"Synthesized narration for step {idx}.")
        else:
            narration = narration.strip()

        clean_step: Dict[str, Any] = {
            "narration": narration,
            "events": clean_events,
        }
        code_line = step.get("codeLine")
        if isinstance(code_line, int) and not isinstance(code_line, bool) and code_line >= 1:
            clean_step["codeLine"] = code_line
        repaired_steps.append(clean_step)

    # 3. Validate minimum viability (never fail on warnings alone)
    errors: List[str] = []
    if len(structures) == 0:
        errors.append("No usable structures remain after repair.")
    if len(repaired_steps) < 3:
        errors.append(
            f"Only {len(repaired_steps)} usable step(s) remain after repair (minimum 3 required)."
        )

    if errors:
        return {
            "trace": None,
            "why": why.strip() if why else None,
            "warnings": warnings,
            "errors": errors,
        }

    title = raw_trace.get("title")
    clean_title = title.strip() if isinstance(title, str) and title.strip() else "Algorithm Walkthrough"
    pattern = raw_trace.get("pattern")
    clean_pattern = (
        pattern if isinstance(pattern, str) and pattern in ALLOWED_PATTERNS else _infer_pattern(structures)
    )
    if clean_pattern != pattern:
        warnings.append(f"Inferred pattern '{clean_pattern}'.")

    clean_trace: Dict[str, Any] = {
        "title": clean_title,
        "pattern": clean_pattern,
        "structures": structures,
        "steps": repaired_steps,
    }
    return {
        "trace": clean_trace,
        "why": why.strip() if why else None,
        "warnings": warnings,
        "errors": [],
    }
