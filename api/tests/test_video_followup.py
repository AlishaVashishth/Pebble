"""Contextual video-generation follow-ups.

These tests prove that follow-up messages ("Generate video", ...) reuse the
previous lesson's video request instead of going through DSA routing, and that
they never become an out-of-scope response.
"""

import json
from types import SimpleNamespace

import pytest

from backend.app.config import Settings
from backend.app.integrations.llm.base import LLMProvider
from backend.app.schemas.problem import ProblemItem, ProblemResolveResponse, SolutionItem
from backend.app.services.ask_service import AskService
from backend.app.services.lesson_service import LessonService
from backend.app.core.video_followup import is_video_followup


CODE = (
    "class Node:\n"
    "    def __init__(self, val):\n"
    "        self.val = val\n"
    "        self.next = None\n"
)


def lesson_payload(topic="Linked List", language="python"):
    return {
        "topic": topic,
        "introduction": {
            "what_is": f"{topic} is a linear structure of connected nodes.",
            "why_use": "It grows and shrinks without shifting elements.",
            "problem_it_solves": "Fixed-size arrays make middle inserts costly.",
        },
        "theory": "Each node stores a value and a reference to the next node.",
        "real_life_example": "A treasure hunt where each clue points to the next one.",
        "code_example": {
            "language": language,
            "code": CODE,
            "explanation": [
                "A node stores its value.",
                "The next reference links to another node.",
            ],
        },
        "dry_run": {
            "sample_input": "1 -> 2 -> 3",
            "steps": [
                {"description": "Start at head (1).", "state": "current=1"},
                {"description": "Move to next (2).", "state": "current=2"},
                {"description": "Move to next (3).", "state": "current=3"},
            ],
            "result": "Visited 1, 2, 3",
        },
        "complexity": {
            "time": "O(n)",
            "space": "O(1)",
            "explanation": "Traversal visits each node once with constant extra space.",
        },
    }


class CannedProvider(LLMProvider):
    def __init__(self, response):
        self.response = response
        self.calls = 0

    def complete(self, system_prompt: str, user_prompt: str, max_tokens=None) -> str:
        self.calls += 1
        return json.dumps(self.response)


class FakeProblemService:
    def __init__(self, table=None):
        self._table = table or {}

    def resolve_problem(self, db, q, language=None):
        return self._table.get(q.strip().lower(), _unresolved())


def _problem(problem_id=1, title="Two Sum", slug="two-sum"):
    return ProblemItem(id=problem_id, slug=slug, title=title)


def _solution(code="def twoSum(nums, target):\n    return []\n"):
    return SolutionItem(language="python", code=code, validated=True)


def _unresolved():
    return ProblemResolveResponse(
        resolved=False, problem=None, solution=None, available_languages=[], candidates=[]
    )


def _exact():
    return ProblemResolveResponse(
        resolved=True,
        problem=_problem(),
        solution=_solution(),
        available_languages=["python"],
        candidates=None,
    )


@pytest.fixture(autouse=True)
def intent_off(monkeypatch):
    monkeypatch.setattr(
        "backend.app.services.ask_service.get_settings",
        lambda: Settings(INTENT_PROVIDER="off"),
    )


def _service(table=None, lesson_topic="Linked List", language="python"):
    provider = CannedProvider(lesson_payload(lesson_topic, language))
    lesson_service = LessonService(provider=provider)
    return AskService(problem_service=FakeProblemService(table), lesson_service=lesson_service), provider


def _context_from_response(resp):
    """Shape the previous_context the frontend would persist/pass."""
    return {
        "lesson": resp.lesson.model_dump() if resp.lesson else None,
        "video_request": resp.video_request.model_dump() if resp.video_request else None,
        "topic": resp.lesson.topic if resp.lesson else None,
        "programming_language": (resp.video_request.programming_language if resp.video_request else None),
    }


class FakeVideoJobService(AskService):
    """AskService that records video job creation instead of touching the DB."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.video_jobs = []

    def _resolve_video_job(self, db, v_req, user, background_tasks):
        if not v_req:
            return None, None, None
        # Deduplicate by identical request payload (mirrors real cache behavior).
        key = v_req.model_dump_json()
        for job in self.video_jobs:
            if job["key"] == key:
                return job["id"], "completed", "https://cdn.example.com/video.mp4"
        job_id = f"job-{len(self.video_jobs) + 1}"
        self.video_jobs.append({"id": job_id, "key": key, "request": v_req})
        return job_id, "processing", None


def _fake_service(table=None, lesson_topic="Linked List", language="python"):
    provider = CannedProvider(lesson_payload(lesson_topic, language))
    lesson_service = LessonService(provider=provider)
    svc = FakeVideoJobService(problem_service=FakeProblemService(table), lesson_service=lesson_service)
    return svc, provider


# --- detection ---


def test_followup_detector_matches_expected_phrases():
    positives = [
        "Generate video",
        "Generate video for above topic",
        "Make a video on this",
        "Explain this topic through animation",
        "Yes, generate it",
        "generate a video for this",
        "make an animation of the above",
        "explain it visually",
        "create video for this topic",
    ]
    for text in positives:
        assert is_video_followup(text), text


def test_followup_detector_does_not_match_normal_dsa_requests():
    negatives = [
        "Explain Stack",
        "Solve Two Sum",
        "Explain Binary Search",
        "What is a linked list?",
        "Generate code for two sum",
        "",
    ]
    for text in negatives:
        assert not is_video_followup(text), text


# --- 1. Explain Linked List → Generate video ---


def test_explain_linked_list_then_generate_video_reuses_lesson():
    svc, provider = _fake_service()
    lesson_resp = svc.ask(db=None, text="Explain Linked List", programming_language="python")
    assert lesson_resp.lesson is not None
    assert lesson_resp.video_confirmation_required is True
    assert lesson_resp.video_job_id is None

    ctx = _context_from_response(lesson_resp)
    video_resp = svc.ask(
        db=None, text="Generate video", programming_language="python", previous_context=ctx
    )

    assert video_resp.status != "out_of_scope"
    assert video_resp.can_generate is True
    assert video_resp.video_job_id == "job-1"
    assert video_resp.lesson is not None
    assert video_resp.lesson.topic == "Linked List"
    assert video_resp.video_request is not None
    assert video_resp.video_request.text == lesson_resp.video_request.text
    assert video_resp.video_request.programming_language == "python"
    # No new lesson generation happened (only the initial explain call).
    assert provider.calls == 1


# --- 2. Explain Stack → Generate video for above topic ---


def test_explain_stack_then_generate_video_for_above_topic():
    svc, provider = _fake_service(lesson_topic="Stack")
    lesson_resp = svc.ask(db=None, text="Explain Stack", programming_language="python")
    ctx = _context_from_response(lesson_resp)

    video_resp = svc.ask(
        db=None,
        text="Generate video for above topic",
        programming_language="python",
        previous_context=ctx,
    )

    assert video_resp.status != "out_of_scope"
    assert video_resp.video_job_id == "job-1"
    assert video_resp.lesson.topic == "Stack"
    assert video_resp.video_request.text == lesson_resp.video_request.text
    assert provider.calls == 1


# --- 3. Explain Sliding Window → Make a video on this ---


def test_explain_sliding_window_then_make_video_on_this():
    svc, provider = _fake_service(lesson_topic="Sliding Window")
    lesson_resp = svc.ask(db=None, text="Explain Sliding Window", programming_language="python")
    ctx = _context_from_response(lesson_resp)

    video_resp = svc.ask(
        db=None, text="Make a video on this", programming_language="python", previous_context=ctx
    )

    assert video_resp.status != "out_of_scope"
    assert video_resp.video_job_id == "job-1"
    assert video_resp.lesson.topic == "Sliding Window"
    assert provider.calls == 1


# --- 4. Explain Two Sum → No → Generate video ---


def test_decline_then_generate_video_counts_as_explicit_consent():
    svc, provider = _fake_service(lesson_topic="Two Sum")
    lesson_resp = svc.ask(db=None, text="Explain Two Sum", programming_language="python")
    assert lesson_resp.video_confirmation_required is True
    assert lesson_resp.video_job_id is None  # "No" means no job was created

    # User later explicitly asks for video; context still carries the lesson.
    ctx = _context_from_response(lesson_resp)
    ctx["declined"] = True  # persisted decline flag (frontend state)
    video_resp = svc.ask(
        db=None, text="Generate video", programming_language="python", previous_context=ctx
    )

    assert video_resp.can_generate is True
    assert video_resp.video_job_id == "job-1"
    assert video_resp.lesson.topic == "Two Sum"
    assert provider.calls == 1


# --- 5. Reload conversation → Generate video (persisted context) ---


def test_reload_then_generate_video_uses_persisted_context():
    svc, provider = _fake_service(lesson_topic="Linked List")
    lesson_resp = svc.ask(db=None, text="Explain Linked List", programming_language="python")

    # Simulate reload: only persisted message meta is available.
    persisted_context = {
        "lesson": lesson_resp.lesson.model_dump(),
        "video_request": lesson_resp.video_request.model_dump(),
        "topic": lesson_resp.lesson.topic,
        "programming_language": "python",
    }
    video_resp = svc.ask(
        db=None, text="Generate video", programming_language="python", previous_context=persisted_context
    )

    assert video_resp.status != "out_of_scope"
    assert video_resp.video_job_id == "job-1"
    assert video_resp.lesson.topic == "Linked List"
    assert provider.calls == 1


# --- 6. No previous lesson → ask for a topic ---


def test_generate_video_with_no_previous_lesson_asks_for_topic():
    svc, _provider = _fake_service()
    resp = svc.ask(db=None, text="Generate video", programming_language="python", previous_context=None)

    assert resp.status == "clarify"
    assert resp.can_generate is False
    assert resp.video_job_id is None
    assert "topic" in resp.message.lower()
    assert resp.status != "out_of_scope"


# --- 7. Previous lesson exists but no valid video request → clear error ---


def test_lesson_without_video_request_returns_clear_error():
    svc, _provider = _fake_service(lesson_topic="Stack")
    lesson_resp = svc.ask(db=None, text="Explain Stack", programming_language="python")
    ctx = {
        "lesson": lesson_resp.lesson.model_dump(),
        "video_request": None,
        "topic": "Stack",
        "programming_language": "python",
    }

    resp = svc.ask(db=None, text="Generate video", programming_language="python", previous_context=ctx)

    assert resp.status != "out_of_scope"
    assert resp.can_generate is False
    assert resp.video_job_id is None
    assert "video request" in resp.message.lower() or "couldn't generate" in resp.message.lower()


# --- 8. Repeated Generate video requests → no duplicate job ---


def test_repeated_generate_video_does_not_create_duplicate_job():
    svc, _provider = _fake_service(lesson_topic="Linked List")
    lesson_resp = svc.ask(db=None, text="Explain Linked List", programming_language="python")
    ctx = _context_from_response(lesson_resp)

    first = svc.ask(db=None, text="Generate video", programming_language="python", previous_context=ctx)
    second = svc.ask(
        db=None, text="Generate video for above topic", programming_language="python", previous_context=ctx
    )

    assert first.video_job_id == "job-1"
    assert second.video_job_id == "job-1"
    assert len(svc.video_jobs) == 1


# --- 9. Generate video must not become an out-of-scope response ---


def test_generate_video_never_out_of_scope():
    svc, _provider = _fake_service()
    # No context at all.
    resp = svc.ask(db=None, text="Generate video", programming_language="python", previous_context=None)
    assert resp.status != "out_of_scope"
    # Other phrasings.
    for text in ["Make a video on this", "Explain this topic through animation", "Generate video for above topic"]:
        r = svc.ask(db=None, text=text, programming_language="python", previous_context=None)
        assert r.status != "out_of_scope", text


# --- 10. Solve Two Sum → Generate video must not use unrelated old lesson ---


def test_solve_two_sum_then_generate_video_does_not_use_old_lesson(monkeypatch):
    """Backend guard: a follow-up with NO context (frontend filtered it out)
    must not invent a video. The frontend selection logic is verified separately,
    but the backend must also be safe when context is absent."""
    svc, provider = _fake_service(table={"two-sum": _exact()}, lesson_topic="Linked List")

    # A lesson existed earlier (simulated) but the user then solved Two Sum.
    solve_resp = svc.ask(db=None, text="Solve Two Sum", programming_language="python")
    assert solve_resp.status == "found"
    assert solve_resp.solution is not None

    # Follow-up arrives with no valid lesson context (frontend excluded the old one).
    resp = svc.ask(db=None, text="Generate video", programming_language="python", previous_context=None)
    assert resp.status == "clarify"
    assert resp.video_job_id is None
    assert "topic" in resp.message.lower()


def test_followup_preserves_original_language():
    svc, provider = _fake_service(lesson_topic="Linked List", language="java")
    lesson_resp = svc.ask(db=None, text="Explain Linked List", programming_language="java")
    ctx = _context_from_response(lesson_resp)

    resp = svc.ask(db=None, text="Generate video", programming_language="python", previous_context=ctx)
    assert resp.video_request.programming_language == "java"
    assert resp.video_job_id == "job-1"
