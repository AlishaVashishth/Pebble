"""
Playground Problem-to-Trace service.

Accepts { statement, sampleInput }, selects the optimal DSA pattern via the
configured LLM provider, validates the returned JSON against the Trace schema
(retrying once with validation feedback if needed), and caches by input hash.
"""

from __future__ import annotations

import ast
import hashlib
import json
import logging
import re
from collections import OrderedDict
from typing import Any, Dict, List, Optional, Tuple

from pydantic import BaseModel, Field

from backend.app.execution.runner import execute_code
from backend.app.integrations.llm import get_llm_provider
from backend.app.services.trace_repair import repair_trace_payload

logger = logging.getLogger(__name__)

ALLOWED_PATTERNS = frozenset(
    {
        "array_pointers",
        "sliding_window",
        "recursion",
        "tree",
        "linkedlist",
        "graph",
        "queue_bfs",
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

MAX_STEPS = 25
MAX_CACHE_SIZE = 256
_ALLOWED_PYTHON_IMPORTS = frozenset({"collections", "heapq", "typing"})

_CODE_FIRST_SYSTEM_PROMPT = """You are Pebble, an expert DSA tutor.
Given a programming problem statement and optional sample input, return ONLY a compact JSON object (no markdown fences, no commentary):
{
  "title": "<short problem title>",
  "pattern": "<one of: array_pointers, sliding_window, recursion, tree, linkedlist, graph, queue_bfs, matrix, hashmap>",
  "language": "python",
  "functionName": "<exact python function name>",
  "solutionCode": "<optimal, plain, readable Python 3 code defining functionName>",
  "sampleInput": { "<argName>": <parsed JSON value> },
  "why": "<short 1-sentence reason why this approach fits>"
}

Rules for solutionCode:
- Write optimal, plain, readable Python 3 code with one main function matching functionName and a clear loop (or recursion).
- No external imports except collections or heapq (do not import numpy, pandas, sys, os, etc.).
- Keep sampleInput small and clear (e.g. {"nums": [2, 7, 11, 15], "target": 9}).
- For tree problems, include `class TreeNode:` and a small helper in solutionCode if sampleInput passes a list.
- Return ONLY valid JSON."""

_SYSTEM_PROMPT = """You are Pebble, an expert DSA tutor and algorithm visualizer.
Given a programming problem statement and a sample input:
1. Pick the BEST pattern from this exact list:
   "array_pointers", "sliding_window", "recursion", "tree", "linkedlist", "graph", "queue_bfs", "matrix", "hashmap"
2. Solve the problem on the sample input using the OPTIMAL approach.
3. Return ONLY valid JSON (no markdown fences, no commentary) matching this exact schema:
{
  "why": "<short 1-sentence reason why this visual pattern fits, e.g. 'Sliding window, because we need the best contiguous subarray.'>",
  "trace": {
    "title": "<short title>",
    "pattern": "<one of the 9 allowed patterns>",
    "structures": [
      { "id": "<short_id>", "type": "<array|stack|queue|recursion|tree|linkedlist|heap|graph|matrix|hashmap|scalar>", "initial": <initial value> }
    ],
    "steps": [
      {
        "narration": "<1-2 plain, beginner-friendly sentences explaining WHY this step happens, not only WHAT>",
        "codeLine": 1,
        "events": [
          { "op": "<allowed op>", "target": "<structure id>", ...args }
        ]
      }
    ]
  }
}

Rules:
- Maximum 25 steps in trace.steps.
- codeLine must be an integer >= 1 (never 0 or null).
- First step MUST show the initial state (pointers, window, queue, or stack before the first iteration).
- Produce ONE step per loop iteration; every queue push/pop, stack push/pop, pointer move, and map insert must be its own step.
- Narration must name the actual values (e.g. "need = 9 - 2 = 7, is 7 in the map? No"). Never write generic "Update <var>" captions or raw object hashes like "Node@1fb3ebeb".
- If the code defines or uses Node/TreeNode/ListNode with left/right/next pointers, you MUST model it as a "tree" or "linkedlist" structure with node objects, and use move_pointer with "node": "<id>" for curr/prev/next/root pointers.
- Allowed ops ONLY: set_value, highlight, move_pointer, set_window, push, pop, enqueue, dequeue, visit_node, mark_edge, set_cell, map_set, map_get, compare, swap, return_value.
- Every event.target MUST match one of the declared structures[].id values.
- For move_pointer use { "op": "move_pointer", "target": "<id>", "pointer": "<name>", "index": <int> } (or "node": "<id>" for tree/linkedlist).
- For set_window use { "op": "set_window", "target": "<id>", "start": <int>, "end": <int> }.
- For compare / swap use { "op": "compare"|"swap", "target": "<id>", "indices": [<int>, <int>] }.
- For map_set / map_get use { "op": "map_set"|"map_get", "target": "<id>", "key": "<str>", "value": <any> }.
- For tree structures, initial is an array of { "id": "<str>", "val": <any>, "leftId": "<str|null>", "rightId": "<str|null>" }.
- For linkedlist structures, initial is an array of { "id": "<str>", "val": <any>, "nextId": "<str|null>" }.
- For graph structures, initial is { "nodes": [{ "id": "<str>" }], "edges": [{ "from": "<str>", "to": "<str>" }] }.
"""


class ProblemTraceRequest(BaseModel):
    statement: str = Field(default="", max_length=8000)
    code: str = Field(default="", max_length=12000)
    language: str = Field(default="", max_length=32)
    sampleInput: str = Field(default="", max_length=2000)


class ProblemTraceResponse(BaseModel):
    status: str
    trace: Optional[Dict[str, Any]] = None
    trace_steps: Optional[List[Dict[str, Any]]] = None
    code: Optional[str] = None
    language: Optional[str] = None
    title: Optional[str] = None
    why: Optional[str] = None
    cached: bool = False
    error: Optional[str] = None
    details: Optional[str] = None


def _extract_first_balanced_json_object(text: str) -> Optional[str]:
    """Return the first balanced {...} JSON object substring, respecting strings/escapes."""
    start = text.find("{")
    if start == -1:
        return None
    depth = 0
    in_string = False
    escape = False
    for idx in range(start, len(text)):
        ch = text[idx]
        if in_string:
            if escape:
                escape = False
            elif ch == "\\":
                escape = True
            elif ch == '"':
                in_string = False
            continue
        if ch == '"':
            in_string = True
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[start : idx + 1]
    return None


def _extract_json(raw: str) -> Optional[Dict[str, Any]]:
    """Parse JSON from raw LLM text, stripping optional markdown fences."""
    if not raw:
        return None
    text = raw.strip()
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        pass

    if "```" in text:
        match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, re.DOTALL)
        if match:
            try:
                parsed = json.loads(match.group(1))
                return parsed if isinstance(parsed, dict) else None
            except Exception:
                pass

    balanced = _extract_first_balanced_json_object(text)
    if balanced:
        try:
            parsed = json.loads(balanced)
            return parsed if isinstance(parsed, dict) else None
        except Exception:
            pass
    return None


_GENERIC_UPDATE_RE = re.compile(r"^\s*Update\s+[A-Za-z_]\w*\b", re.IGNORECASE)
_OBJECT_HASH_RE = re.compile(r"(@[0-9a-fA-F]{4,}|<[^>]*\bobject at 0x[0-9a-fA-F]+>)")


def _code_defines_node_pointers(code: str) -> bool:
    if not code:
        return False
    has_node_class = bool(re.search(r"\bclass\s+\w*Node\b", code))
    has_pointers = bool(re.search(r"\b(left|right|next)\b", code))
    return has_node_class and has_pointers


def _code_has_loop(code: str) -> bool:
    return bool(code and re.search(r"\b(for|while)\s*[\(\s]", code))


def validate_trace_payload(
    payload: Any,
    min_steps: int = 1,
    code: str = "",
) -> Tuple[Optional[Dict[str, Any]], Optional[str], List[str]]:
    """Validate LLM output against { why?, trace } or raw Trace schema."""
    errors: List[str] = []
    if not isinstance(payload, dict):
        return None, None, ["Response must be a JSON object."]

    why = payload.get("why") if isinstance(payload.get("why"), str) else None
    trace = payload.get("trace") if isinstance(payload.get("trace"), dict) else payload

    if not isinstance(trace.get("title"), str) or not trace["title"].strip():
        errors.append('trace.title must be a non-empty string.')

    pattern = trace.get("pattern")
    if not isinstance(pattern, str) or pattern not in ALLOWED_PATTERNS:
        errors.append(f"trace.pattern must be one of: {', '.join(sorted(ALLOWED_PATTERNS))}.")

    structures = trace.get("structures")
    structure_ids: set[str] = set()
    if not isinstance(structures, list) or len(structures) == 0:
        errors.append("trace.structures must be a non-empty array.")
    else:
        for idx, s in enumerate(structures):
            if not isinstance(s, dict):
                errors.append(f"structures[{idx}] must be an object.")
                continue
            sid = s.get("id")
            stype = s.get("type")
            if not isinstance(sid, str) or not sid.strip():
                errors.append(f"structures[{idx}].id must be a non-empty string.")
            elif sid in structure_ids:
                errors.append(f"Duplicate structure id '{sid}'.")
            else:
                structure_ids.add(sid)

            if not isinstance(stype, str) or stype not in ALLOWED_STRUCTURE_TYPES:
                errors.append(f"structures[{idx}].type '{stype}' is invalid.")
            if "initial" not in s:
                errors.append(f"structures[{idx}].initial is required.")

    steps = trace.get("steps")
    normalized_steps: List[Dict[str, Any]] = []
    if not isinstance(steps, list) or len(steps) == 0:
        errors.append("trace.steps must be a non-empty array.")
    else:
        if len(steps) < min_steps:
            errors.append(
                f"trace.steps has only {len(steps)} step(s); include at least {min_steps} steps "
                "(first step = initial state, one step per iteration/operation)."
            )
        if len(steps) > MAX_STEPS:
            errors.append(f"trace.steps has {len(steps)} steps, which exceeds the maximum of {MAX_STEPS}.")
        for s_idx, step in enumerate(steps):
            if not isinstance(step, dict):
                errors.append(f"steps[{s_idx}] must be an object.")
                continue
            narration = step.get("narration")
            if not isinstance(narration, str) or not narration.strip():
                errors.append(f"steps[{s_idx}].narration must be a non-empty string.")
            else:
                if _GENERIC_UPDATE_RE.match(narration):
                    errors.append(
                        f"steps[{s_idx}].narration '{narration}' is too generic; explain WHY with real values instead of 'Update <var>'."
                    )
                if _OBJECT_HASH_RE.search(narration):
                    errors.append(
                        f"steps[{s_idx}].narration contains a raw object hash; use readable node labels like 'node 3'."
                    )
            events = step.get("events")
            clean_events: List[Dict[str, Any]] = []
            if not isinstance(events, list):
                errors.append(f"steps[{s_idx}].events must be an array.")
            else:
                for e_idx, ev in enumerate(events):
                    if not isinstance(ev, dict):
                        errors.append(f"steps[{s_idx}].events[{e_idx}] must be an object.")
                        continue
                    target = ev.get("target")
                    if not isinstance(target, str) or not target.strip():
                        errors.append(f"steps[{s_idx}].events[{e_idx}].target is required.")
                        continue
                    if structure_ids and target not in structure_ids:
                        errors.append(
                            f"steps[{s_idx}].events[{e_idx}].target '{target}' is not in structures."
                        )
                        continue
                    op = ev.get("op")
                    if not isinstance(op, str) or op not in ALLOWED_OPS:
                        logger.warning(
                            "Skipping unknown trace op '%s' at steps[%d].events[%d]",
                            op,
                            s_idx,
                            e_idx,
                        )
                        continue
                    clean_events.append(ev)

            clean_step: Dict[str, Any] = {
                "narration": narration.strip() if isinstance(narration, str) else "",
                "events": clean_events,
            }
            raw_line = step.get("codeLine")
            if isinstance(raw_line, int) and not isinstance(raw_line, bool) and raw_line >= 1:
                clean_step["codeLine"] = raw_line
            normalized_steps.append(clean_step)

    # Quality gate checks
    if _code_defines_node_pointers(code):
        struct_types = {s.get("type") for s in (structures or []) if isinstance(s, dict)}
        if "tree" not in struct_types and "linkedlist" not in struct_types:
            errors.append(
                "Code defines a Node class with left/right/next pointers; trace must include a 'tree' or 'linkedlist' structure."
            )

    if _code_has_loop(code) and isinstance(steps, list) and len(steps) < 3:
        errors.append(
            "Code contains a loop; trace must include at least 3 steps covering the loop iterations."
        )

    if errors:
        return None, None, errors

    clean_trace = {
        "title": trace["title"].strip(),
        "pattern": pattern,
        "structures": structures,
        "steps": normalized_steps,
    }
    return clean_trace, why.strip() if why else None, []


def _validate_solution_code(solution_code: str, function_name: str) -> Optional[str]:
    """Validate LLM-generated Python solutionCode before running it."""
    if not isinstance(solution_code, str) or not solution_code.strip():
        return "solutionCode must be a non-empty Python string."
    if not isinstance(function_name, str) or not function_name.strip().isidentifier():
        return f"functionName '{function_name}' is not a valid Python identifier."

    try:
        tree = ast.parse(solution_code)
    except SyntaxError as exc:
        return f"SyntaxError at line {exc.lineno}: {exc.msg}"

    has_fn = any(
        isinstance(node, ast.FunctionDef) and node.name == function_name
        for node in tree.body
    )
    if not has_fn:
        return f"solutionCode does not define function '{function_name}'."

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                root_pkg = alias.name.split(".")[0]
                if root_pkg not in _ALLOWED_PYTHON_IMPORTS:
                    return f"Disallowed import '{alias.name}' (only collections/heapq allowed)."
        elif isinstance(node, ast.ImportFrom):
            mod = (node.module or "").split(".")[0]
            if mod not in _ALLOWED_PYTHON_IMPORTS:
                return f"Disallowed import from '{node.module}' (only collections/heapq allowed)."
    return None


def _build_python_runner_code(
    solution_code: str,
    function_name: str,
    sample_input: Any,
) -> str:
    """Append a single invocation of function_name with sample_input and print its result."""
    clean_code = solution_code.rstrip()
    if isinstance(sample_input, dict):
        call_expr = f"{function_name}(**{repr(sample_input)})"
    elif isinstance(sample_input, list):
        call_expr = f"{function_name}(*{repr(sample_input)})"
    elif sample_input is None:
        call_expr = f"{function_name}()"
    else:
        call_expr = f"{function_name}({repr(sample_input)})"
    return f"{clean_code}\n\n_pebble_result = {call_expr}\nprint(_pebble_result)\n"


class PlaygroundProblemService:
    """Generates and caches validated Traces for Problem mode."""

    _cache: OrderedDict[str, ProblemTraceResponse] = OrderedDict()

    @classmethod
    def clear_cache(cls) -> None:
        cls._cache.clear()

    @staticmethod
    def _cache_key(statement: str, code: str, language: str, sample_input: str) -> str:
        normalized = f"{statement.strip()}\n---\n{language.strip()}\n---\n{code.strip()}\n---\n{sample_input.strip()}"
        return hashlib.sha256(normalized.encode("utf-8")).hexdigest()

    @staticmethod
    def _provider_model(provider: Any) -> str:
        return str(
            getattr(provider, "model", None)
            or getattr(provider, "_model", None)
            or type(provider).__name__
        )

    def _put_cache(self, key: str, resp: ProblemTraceResponse) -> None:
        self._cache[key] = resp
        if len(self._cache) > MAX_CACHE_SIZE:
            self._cache.popitem(last=False)

    def _try_code_first(
        self,
        provider: Any,
        statement: str,
        sample_input: str,
        previous_error: Optional[str] = None,
    ) -> Tuple[Optional[ProblemTraceResponse], str, str]:
        """
        Ask the LLM for compact Python code + sampleInput and run it through
        the real My Code tracer (execute_code).
        Returns (response_or_none, error_summary, raw_preview).
        """
        prompt = (
            f"Problem Statement:\n{statement}\n\n"
            f"Sample Input:\n{sample_input or '(choose a small, clear sample input)'}\n\n"
            "Return ONLY the compact JSON."
        )
        if previous_error:
            prompt = (
                f"{prompt}\n\n"
                f"Your previous code raised: {previous_error}. Fix it and return ONLY the compact JSON."
            )

        raw = provider.complete(_CODE_FIRST_SYSTEM_PROMPT, prompt)
        raw_text = (raw or "").strip()
        parsed = _extract_json(raw_text)
        if parsed is None:
            logger.warning(
                "Code-first invalid JSON | model=%s | raw_payload=%s",
                self._provider_model(provider),
                raw_text,
            )
            return None, "Model returned invalid JSON for code-first generation.", raw_text[:400]

        fn_name = parsed.get("functionName")
        sol_code = parsed.get("solutionCode")
        args_obj = parsed.get("sampleInput")
        why = parsed.get("why") if isinstance(parsed.get("why"), str) else None
        title = parsed.get("title") if isinstance(parsed.get("title"), str) else statement[:60]

        ast_err = _validate_solution_code(sol_code or "", fn_name or "")
        if ast_err:
            logger.warning(
                "Code-first AST validation failed | model=%s | error=%s | raw_payload=%s",
                self._provider_model(provider),
                ast_err,
                raw_text,
            )
            return None, ast_err, raw_text[:400]

        wrapped = _build_python_runner_code(sol_code, fn_name, args_obj)
        exec_res = execute_code("python", wrapped)
        if exec_res.status != "ok" or not exec_res.trace_available or not exec_res.trace_steps:
            err_msg = getattr(exec_res, "error_message", None) or exec_res.stderr or f"Execution status={exec_res.status}"
            logger.warning(
                "Code-first execution failed | model=%s | error=%s | raw_payload=%s",
                self._provider_model(provider),
                err_msg,
                raw_text,
            )
            return None, err_msg, raw_text[:400]

        steps_dicts = [
            s.model_dump() if hasattr(s, "model_dump") else dict(s)
            for s in exec_res.trace_steps
        ]
        if len(steps_dicts) < 2:
            err_msg = f"Execution produced only {len(steps_dicts)} trace step(s)."
            logger.warning(
                "Code-first too few steps | model=%s | error=%s | raw_payload=%s",
                self._provider_model(provider),
                err_msg,
                raw_text,
            )
            return None, err_msg, raw_text[:400]

        return (
            ProblemTraceResponse(
                status="ok",
                trace_steps=steps_dicts,
                code=wrapped,
                language="python",
                title=title.strip() if title else "Problem Walkthrough",
                why=why.strip() if why else None,
                cached=False,
            ),
            "",
            raw_text[:400],
        )

    def _try_llm_trace_with_repair(
        self,
        provider: Any,
        base_prompt: str,
        min_steps: int,
        code: str,
        previous_errors: Optional[List[str]] = None,
        previous_structure_ids: Optional[List[str]] = None,
    ) -> Tuple[Optional[ProblemTraceResponse], List[str], str]:
        """Last-resort LLM-written-trace path, always passed through trace_repair."""
        prompt = base_prompt
        if previous_errors:
            short_summary = "; ".join(previous_errors[:4])[:280]
            valid_ops = ", ".join(sorted(ALLOWED_OPS))
            struct_hint = (
                f" Valid structure ids: {', '.join(previous_structure_ids)}."
                if previous_structure_ids
                else ""
            )
            prompt = (
                f"{base_prompt}\n\n"
                f"Previous attempt failed ({short_summary}).{struct_hint} "
                f"Allowed ops ONLY: {valid_ops}. Fix these issues and return ONLY valid JSON."
            )

        raw = provider.complete(_SYSTEM_PROMPT, prompt)
        raw_text = (raw or "").strip()
        parsed = _extract_json(raw_text)
        if parsed is None:
            logger.warning(
                "LLM-trace invalid JSON | model=%s | raw_payload=%s",
                self._provider_model(provider),
                raw_text,
            )
            return None, ["Model returned invalid JSON."], raw_text[:400]

        # Run deterministic repair layer before strict validation
        repaired = repair_trace_payload(parsed)
        if repaired["warnings"]:
            logger.info(
                "Trace repair applied %d warning(s) | model=%s | warnings=%s",
                len(repaired["warnings"]),
                self._provider_model(provider),
                repaired["warnings"][:6],
            )

        candidate_payload: Any = (
            {"why": repaired["why"], "trace": repaired["trace"]}
            if repaired["trace"] is not None
            else parsed
        )
        clean_trace, why, errors = validate_trace_payload(
            candidate_payload, min_steps=min_steps, code=code
        )
        if clean_trace is not None:
            return (
                ProblemTraceResponse(
                    status="ok",
                    trace=clean_trace,
                    why=why,
                    cached=False,
                ),
                [],
                raw_text[:400],
            )

        logger.error(
            "LLM-trace failed validation even after repair | model=%s | errors=%s | full_payload=%s",
            self._provider_model(provider),
            errors,
            raw_text,
        )
        return None, errors, raw_text[:400]

    def generate(self, req: ProblemTraceRequest) -> ProblemTraceResponse:
        statement = (req.statement or "").strip()
        code = (req.code or "").strip()
        language = (req.language or "").strip()
        sample_input = (req.sampleInput or "").strip()

        if not statement and not code:
            return ProblemTraceResponse(
                status="error",
                error="Please enter a problem statement or code before visualizing.",
            )

        key = self._cache_key(statement, code, language, sample_input)
        if key in self._cache:
            cached_resp = self._cache[key]
            self._cache.move_to_end(key)
            return cached_resp.model_copy(update={"cached": True})

        provider = get_llm_provider()
        if provider is None:
            return ProblemTraceResponse(
                status="error",
                error="AI trace generation is not configured yet. Please configure INTENT_PROVIDER in the backend environment.",
            )

        min_steps = 4 if len(sample_input) > 3 else 1
        last_errors: List[str] = []
        last_provider_error: Optional[str] = None
        last_raw_preview: str = ""

        # Code-first path for Problem mode (3 silent attempts across strategies):
        # 1) code-first, 2) code-first retry with error, 3) LLM-trace + repair fallback
        if not code:
            prev_err: Optional[str] = None
            for attempt in range(2):
                try:
                    resp, err_summary, preview = self._try_code_first(
                        provider, statement, sample_input, previous_error=prev_err
                    )
                except Exception as exc:
                    logger.warning(
                        "Code-first LLM call failed on attempt %d | model=%s | exc=%s",
                        attempt + 1,
                        self._provider_model(provider),
                        type(exc).__name__,
                    )
                    user_msg = getattr(exc, "user_message", None)
                    if isinstance(user_msg, str) and user_msg.strip():
                        last_provider_error = user_msg.strip()
                        break
                    prev_err = "The AI service did not respond in time."
                    last_errors = [prev_err]
                    continue

                if preview:
                    last_raw_preview = preview
                if resp is not None:
                    self._put_cache(key, resp)
                    return resp
                prev_err = err_summary
                last_errors = [err_summary]

            # Strategy 3: last-resort LLM-written-trace + deterministic repair
            if last_provider_error is None:
                fallback_prompt = (
                    f"Problem Statement:\n{statement}\n\n"
                    f"Sample Input:\n{sample_input or '(choose a small, clear sample input)'}\n\n"
                    "Return ONLY the JSON matching the schema."
                )
                try:
                    resp, trace_errors, preview = self._try_llm_trace_with_repair(
                        provider,
                        fallback_prompt,
                        min_steps=min_steps,
                        code="",
                        previous_errors=last_errors,
                    )
                    if preview:
                        last_raw_preview = preview
                    if resp is not None:
                        self._put_cache(key, resp)
                        return resp
                    if trace_errors:
                        last_errors = trace_errors
                except Exception as exc:
                    logger.warning(
                        "Fallback LLM-trace call failed | model=%s | exc=%s",
                        self._provider_model(provider),
                        type(exc).__name__,
                    )
                    user_msg = getattr(exc, "user_message", None)
                    if isinstance(user_msg, str) and user_msg.strip():
                        last_provider_error = user_msg.strip()
        else:
            # Explicit code fallback (e.g. unsupported language in My Code mode)
            base_prompt = (
                f"Language: {language or 'unknown'}\n\n"
                f"User Code:\n```\n{code}\n```\n\n"
                f"Sample Input:\n{sample_input or '(use the sample/hardcoded input in the code)'}\n\n"
                "Trace the execution of this exact code step by step and return ONLY the JSON matching the schema."
            )
            for attempt in range(2):
                try:
                    resp, trace_errors, preview = self._try_llm_trace_with_repair(
                        provider,
                        base_prompt,
                        min_steps=min_steps,
                        code=code,
                        previous_errors=last_errors if attempt == 1 else None,
                    )
                except Exception as exc:
                    logger.warning("LLM call failed on attempt %d: %s", attempt + 1, type(exc).__name__)
                    user_msg = getattr(exc, "user_message", None)
                    if isinstance(user_msg, str) and user_msg.strip():
                        last_provider_error = user_msg.strip()
                        break
                    last_errors = ["The AI service did not respond in time."]
                    continue

                if preview:
                    last_raw_preview = preview
                if resp is not None:
                    self._put_cache(key, resp)
                    return resp
                last_errors = trace_errors

        real_reason = last_provider_error or (
            last_errors[0]
            if last_errors
            else "Could not build a valid visualization trace for this problem."
        )
        detail_parts: List[str] = []
        if last_provider_error:
            detail_parts.append(f"Provider error: {last_provider_error}")
        if last_errors:
            detail_parts.append("Technical details:\n- " + "\n- ".join(last_errors))
        if last_raw_preview:
            detail_parts.append(f"Payload summary:\n{last_raw_preview}")
        details_text = "\n\n".join(detail_parts) if detail_parts else None

        logger.error(
            "PlaygroundProblemService failed after all retries | model=%s | reason=%s | errors=%s",
            self._provider_model(provider),
            real_reason,
            last_errors,
        )

        return ProblemTraceResponse(
            status="error",
            error=real_reason,
            details=details_text,
        )
