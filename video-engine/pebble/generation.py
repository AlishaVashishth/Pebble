"""The generation stage: prompt -> LLM -> parse -> validate -> workspace files."""

from __future__ import annotations

import ast
import concurrent.futures
import json
import logging
import re

from pebble.caption_normalizer import normalize_captions
from pebble.config import Settings
from pebble.cost import CostTracker, log_llm_call
from pebble.environment import EnvInfo
from pebble.errors import GenerationError
from pebble.kit_api import get_allowed_api_reference
from pebble.llm import LLMClient
from pebble.models import GenerationResult, VideoRequest
from pebble.parsing import parse_response
from pebble.prompt_builder import build_fixer_prompt, build_prompt
from pebble.renderer import extract_scene_code, replace_scene_code, strip_markdown_fences
from pebble.styles import get_style
from pebble.validators import scene_class_names, validate_generation_split
from pebble.workspace import JobWorkspace

logger = logging.getLogger(__name__)

RETRY_HEADER = "YOUR PREVIOUS RESPONSE WAS REJECTED."
RETRY_FOOTER = (
    "Return the COMPLETE response again in the required format, fixing these problems."
)


def _retry_prompt(base_prompt: str, problems: list[str]) -> str:
    listed = "\n".join(f"- {problem}" for problem in problems)
    reminders = []
    if any("is not a method of" in p for p in problems):
        reminders.append(
            f"{get_allowed_api_reference()}\n"
            "CRITICAL RULE: Call ONLY the methods listed above for visualization structures. "
            "Never invent methods."
        )
    if any("caption" in p.lower() for p in problems):
        reminders.append(
            "CRITICAL RULE: Every set_caption(text) call must be at most 70 characters. "
            "Keep captions to one concise sentence; never exceed 70 characters."
        )
    extra = ("\n\n" + "\n\n".join(reminders)) if reminders else ""
    return (
        f"{base_prompt}\n\n{RETRY_HEADER} Problems:\n{listed}{extra}\n{RETRY_FOOTER}"
    )


_LINE_RE = re.compile(r"\bline\s+(\d+)\b")
_CLASS_OR_SCENE_RE = re.compile(
    r"\b(?:class\s+'(Scene\d+_[A-Za-z0-9_]+)'|scene\s+(Scene\d+_[A-Za-z0-9_]+)\b)"
)


def _map_problems_to_scenes(
    problems: list[str], manim_code: str
) -> dict[str, list[str]] | None:
    """Map every validator problem to its Scene class, or None if any is global."""
    if not problems:
        return None
    try:
        tree = ast.parse(manim_code)
    except SyntaxError:
        return None

    expected = scene_class_names(manim_code)
    expected_set = set(expected)
    if not expected:
        return None

    ranges: list[tuple[int, int, str]] = []
    for node in tree.body:
        if (
            isinstance(node, ast.ClassDef)
            and node.name in expected_set
            and node.end_lineno is not None
        ):
            ranges.append((node.lineno, node.end_lineno, node.name))

    mapped: dict[str, list[str]] = {}
    for problem in problems:
        target: str | None = None
        line_match = _LINE_RE.search(problem)
        if line_match:
            lineno = int(line_match.group(1))
            for start, end, name in ranges:
                if start <= lineno <= end:
                    target = name
                    break
        else:
            cls_match = _CLASS_OR_SCENE_RE.search(problem)
            if cls_match:
                candidate = cls_match.group(1) or cls_match.group(2)
                if candidate in expected_set:
                    target = candidate

        if target is None:
            return None
        mapped.setdefault(target, []).append(problem)

    return {name: mapped[name] for name in expected if name in mapped} or None


def _try_per_scene_repair(
    result: GenerationResult,
    problems_by_scene: dict[str, list[str]],
    request: VideoRequest,
    settings: Settings,
    env_info: EnvInfo,
    client: LLMClient,
    cost: CostTracker | None,
    attempt: int,
) -> tuple[GenerationResult | None, list[str]]:
    """Repair only the failing Scene classes in parallel and re-validate once."""
    updated_code = result.manim_code
    model_name = settings.azure_deployment or "unknown"

    jobs: list[tuple[str, str, str]] = []
    for class_name, scene_problems in problems_by_scene.items():
        scene_code = extract_scene_code(updated_code, class_name)
        if not scene_code:
            logger.warning(
                "per-scene repair skipped for %s: could not extract scene class",
                class_name,
            )
            return None, []
        error_tail = "\n".join(f"- {problem}" for problem in scene_problems)
        prompt = build_fixer_prompt(scene_code, class_name, error_tail, env_info)
        jobs.append((class_name, scene_code, prompt))

    workers = min(3, len(jobs))
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as executor:
        submitted = [
            (class_name, scene_code, executor.submit(client.call_llm, prompt))
            for class_name, scene_code, prompt in jobs
        ]
        responses = [
            (class_name, scene_code, future.result())
            for class_name, scene_code, future in submitted
        ]

    repaired_scenes: list[tuple[str, str, str]] = []
    for class_name, scene_code, response in responses:
        rec = None
        if cost is not None:
            rec = cost.record_llm(
                "generation_repair", model_name, response.usage, response.seconds
            )
            log_llm_call(logger, "generation_repair", attempt, response, cost)

        logger.info(
            "per-scene repair for %s finished in %.2fs (cost=$%.4f)",
            class_name,
            response.seconds,
            rec.unit_usd if rec is not None else 0.0,
        )

        candidate = strip_markdown_fences(response.text).strip()
        candidate = normalize_captions(candidate)
        repaired_scene = extract_scene_code(candidate, class_name) or (
            candidate if f"class {class_name}" in candidate else None
        )
        if not repaired_scene:
            logger.warning("per-scene repair for %s returned no class definition", class_name)
            return None, []
        repaired_scenes.append((class_name, scene_code, repaired_scene))

    for class_name, scene_code, repaired_scene in repaired_scenes:
        new_code = replace_scene_code(updated_code, class_name, repaired_scene)
        if new_code == updated_code and repaired_scene.strip() != scene_code.strip():
            logger.warning("per-scene repair for %s could not splice scene code", class_name)
            return None, []
        updated_code = new_code

    repaired_result = result.model_copy(update={"manim_code": updated_code})
    revalidated = validate_generation_split(repaired_result, request, env_info)
    if not revalidated.hard and not revalidated.soft:
        return repaired_result, []
    return repaired_result if not revalidated.hard else None, revalidated.all


def _finalize(
    result: GenerationResult,
    request: VideoRequest,
    workspace: JobWorkspace,
    style_name: str,
) -> GenerationResult:
    """Restore the provided solution, write the workspace files and return."""
    # The pipeline never trusts the LLM to copy a provided solution verbatim.
    if result.meta.solution_source == "provided":
        result.solution_code = request.raw_solution_code
    result.style_name = style_name

    workspace.animation_path.write_text(result.manim_code, encoding="utf-8")
    generation_doc = {
        "fingerprint": request.request_fingerprint(),
        "request_kind": request.request_kind,
        "solution_state": request.solution_state,
        "style": style_name,
        "meta": result.meta.model_dump(),
        "solution": result.solution_code,
        "generation_warnings": list(result.generation_warnings),
    }
    workspace.generation_path.write_text(
        json.dumps(generation_doc, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return result


def generate(
    request: VideoRequest,
    workspace: JobWorkspace,
    settings: Settings,
    env_info: EnvInfo,
    cost: CostTracker | None = None,
) -> GenerationResult:
    """Run up to MAX_GENERATION_ATTEMPTS, returning a validated GenerationResult."""
    style_name, _ = get_style(request.preferences_or_default.explanation_style)
    base_prompt = build_prompt(request, env_info)
    client = LLMClient(settings)

    all_problems: list[str] = []
    attempts = settings.max_generation_attempts
    # Best attempt so far: (hard count, soft count) plus the accepted result.
    best: tuple[int, int, GenerationResult] | None = None
    per_scene_tried = False

    for attempt in range(1, attempts + 1):
        if attempt == 1:
            prompt = base_prompt
        else:
            logger.info(
                "generation attempt %d/%d: using whole-script regeneration",
                attempt,
                attempts,
            )
            prompt = _retry_prompt(base_prompt, all_problems)

        response = client.call_llm(prompt)
        purpose = "generate" if attempt == 1 else "regenerate"
        if cost is not None:
            cost.record_llm(
                purpose,
                settings.azure_deployment or "unknown",
                response.usage,
                response.seconds,
            )
            log_llm_call(logger, purpose, attempt, response, cost)

        prompt_path, response_path = workspace.attempt_paths(attempt)
        prompt_path.write_text(prompt, encoding="utf-8")
        response_path.write_text(response.text, encoding="utf-8")

        try:
            result = parse_response(response.text)
            result.manim_code = normalize_captions(result.manim_code)
        except Exception as exc:
            all_problems = [str(exc)]
            logger.warning("attempt %d/%d parse failed: %s", attempt, attempts, exc)
            continue

        problems = validate_generation_split(result, request, env_info)
        if not problems.hard and not problems.soft:
            logger.info(
                "generation succeeded on attempt %d/%d (%d scenes)",
                attempt,
                attempts,
                len(result.meta.scenes),
            )
            return _finalize(result, request, workspace, style_name)

        if not problems.hard:
            # Only style guidance: remember it, keep retrying, never fatal.
            result.generation_warnings = problems.soft
            if best is None or len(problems.soft) < best[1]:
                best = (0, len(problems.soft), result)
            logger.warning(
                "attempt %d/%d has %d soft problem(s) (not fatal); first: %s",
                attempt,
                attempts,
                len(problems.soft),
                "; ".join(problems.soft[:3]),
            )
        else:
            logger.warning(
                "attempt %d/%d rejected with %d hard problem(s); first: %s",
                attempt,
                attempts,
                len(problems.hard),
                "; ".join(problems.hard[:3]),
            )

        all_problems = problems.all

        if settings.per_scene_repair and not per_scene_tried:
            mapped = _map_problems_to_scenes(all_problems, result.manim_code)
            if mapped is not None:
                per_scene_tried = True
                logger.info(
                    "generation attempt %d/%d: using per-scene repair for %d scene(s): %s",
                    attempt,
                    attempts,
                    len(mapped),
                    ", ".join(mapped),
                )
                repaired, remaining = _try_per_scene_repair(
                    result,
                    mapped,
                    request,
                    settings,
                    env_info,
                    client,
                    cost,
                    attempt,
                )
                if repaired is not None:
                    if remaining:
                        repaired.generation_warnings = remaining
                        logger.warning(
                            "per-scene repair accepted after attempt %d/%d with %d soft warning(s): %s",
                            attempt,
                            attempts,
                            len(remaining),
                            "; ".join(remaining[:3]),
                        )
                    else:
                        logger.info(
                            "per-scene repair succeeded after attempt %d/%d (%d scenes)",
                            attempt,
                            attempts,
                            len(repaired.meta.scenes),
                        )
                    return _finalize(repaired, request, workspace, style_name)
                if remaining:
                    all_problems = remaining
                logger.warning(
                    "per-scene repair did not resolve all problems; falling back to whole-script regeneration"
                )
            else:
                logger.info(
                    "generation attempt %d/%d: problems are global or unmappable; falling back to whole-script regeneration",
                    attempt,
                    attempts,
                )

    if best is not None:
        hard_free = best[2]
        logger.warning(
            "accepting attempt with %d generation warning(s): %s",
            len(hard_free.generation_warnings),
            "; ".join(hard_free.generation_warnings[:3]),
        )
        return _finalize(hard_free, request, workspace, style_name)

    raise GenerationError(
        f"Generation failed after {attempts} attempt(s); "
        f"last problems: " + "; ".join(all_problems),
        problems=all_problems,
    )
