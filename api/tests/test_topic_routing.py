"""Phase 2: topic-versus-problem routing in AskService.

These tests use a deterministic fake ProblemService, so they need no database and no
network. They verify routing decisions, not live LLM behaviour.
"""

import json

import pytest

from backend.app.config import Settings
from backend.app.integrations.llm.mock import MockLLMProvider
from backend.app.schemas.problem import CandidateItem, ProblemItem, ProblemResolveResponse
from backend.app.services.ask_service import AskService
from backend.app.services.intent_service import IntentService


def _problem(problem_id, title, slug):
    return ProblemItem(id=problem_id, slug=slug, title=title)


def _unresolved():
    return ProblemResolveResponse(
        resolved=False, problem=None, solution=None, available_languages=[], candidates=[]
    )


def _exact(problem):
    return ProblemResolveResponse(
        resolved=True, problem=problem, solution=None, available_languages=[], candidates=None
    )


def _fuzzy(problem, score):
    return ProblemResolveResponse(
        resolved=True,
        problem=problem,
        solution=None,
        available_languages=[],
        candidates=[CandidateItem(problem=problem, score=score)],
    )


class FakeProblemService:
    """Deterministic stand-in for ProblemService that never touches a database."""

    def __init__(self, table):
        self._table = table

    def resolve_problem(self, db, q, language=None):
        return self._table.get(q.strip().lower(), _unresolved())


@pytest.fixture(autouse=True)
def intent_off(monkeypatch):
    """Default: no classifier, so routing is proven without any LLM help."""
    monkeypatch.setattr(
        "backend.app.services.ask_service.get_settings",
        lambda: Settings(INTENT_PROVIDER="off"),
    )


def _ask(table, text, language="python"):
    service = AskService(problem_service=FakeProblemService(table))
    return service.ask(db=None, text=text, programming_language=language)


# ---------------------------------------------------------------------------
# Topic learning must beat a weak fuzzy problem match
# ---------------------------------------------------------------------------


def test_explain_linked_list_routes_to_topic_not_fuzzy_problem():
    """Regression: "explain linked list" must not return a barely-related problem."""
    table = {
        "linked-list": _unresolved(),
        "linked list": _fuzzy(
            _problem(328, "Odd Even Linked List", "odd-even-linked-list"), 0.423
        ),
    }

    resp = _ask(table, "explain linked list")

    assert resp.status == "concept"
    assert resp.problem is None
    assert resp.can_generate is True
    assert resp.video_request is not None
    assert resp.video_request.problem_id is None
    assert "Linked List" in resp.message


def test_topic_route_preserves_requested_language():
    table = {
        "linked-list": _unresolved(),
        "linked list": _fuzzy(
            _problem(328, "Odd Even Linked List", "odd-even-linked-list"), 0.423
        ),
    }

    resp = _ask(table, "explain linked list", language="cpp")

    assert resp.status == "concept"
    assert resp.video_request.programming_language == "cpp"
    assert resp.video_payload["solution"]["programming_language"] == "cpp"


def test_explain_sliding_window_typo_passes_scope_gate():
    """A misspelled topic that resolves to nothing still reaches the concept path."""
    table = {"sldinh-window": _unresolved(), "sldinh window": _unresolved()}

    resp = _ask(table, "explain sldinh window")

    assert resp.status == "concept"
    assert resp.can_generate is True
    assert resp.problem is None


# ---------------------------------------------------------------------------
# Exact problem references keep winning
# ---------------------------------------------------------------------------


def test_learning_framing_beats_an_exact_slug_match():
    """Phase 2.5: "explain two sum" asks for a lesson, not the verified solution.

    Phase 2 only guarded fuzzy matches, so the exact slug "two-sum" won and the
    solver answer came back. Learning framing now wins for exact matches too.
    """
    table = {"two-sum": _exact(_problem(1, "Two Sum", "two-sum"))}

    resp = _ask(table, "explain two sum")

    assert resp.status == "concept"
    assert resp.problem is None
    assert resp.solution is None


def test_solve_two_sum_still_resolves_the_problem():
    table = {"two-sum": _exact(_problem(1, "Two Sum", "two-sum"))}

    resp = _ask(table, "solve two sum")

    assert resp.status in ("found", "no_solution")
    assert resp.problem.id == 1


def test_leetcode_number_lookup_unaffected():
    table = {"56": _exact(_problem(56, "Merge Intervals", "merge-intervals"))}

    resp = _ask(table, "LeetCode 56")

    assert resp.problem is not None
    assert resp.problem.id == 56


def test_leetcode_url_lookup_unaffected():
    url = "https://leetcode.com/problems/two-sum/"
    # _extract_problem_query keeps the URL without its trailing slash, so accept both.
    table = {
        url: _exact(_problem(1, "Two Sum", "two-sum")),
        "https://leetcode.com/problems/two-sum": _exact(_problem(1, "Two Sum", "two-sum")),
    }

    resp = _ask(table, url)

    assert resp.problem is not None
    assert resp.problem.id == 1


def test_explicit_problem_reference_keeps_problem_routing(monkeypatch):
    """"... median problem" names a problem, so the classifier's repo_question wins."""
    table = {
        "sliding-window-median-problem": _unresolved(),
        "sliding window median problem": _unresolved(),
        "sliding window median": _exact(
            _problem(480, "Sliding Window Median", "sliding-window-median")
        ),
    }
    mock_llm = MockLLMProvider()
    mock_llm.reset()
    mock_llm.set_override(
        json.dumps(
            {
                "intent": "repo_question",
                "clean_title": "Sliding Window Median",
                "reply": "Found matching problem.",
                "programming_language": "python",
            }
        )
    )
    monkeypatch.setattr(
        "backend.app.services.ask_service.get_settings",
        lambda: Settings(INTENT_PROVIDER="mock"),
    )

    service = AskService(
        problem_service=FakeProblemService(table),
        intent_service=IntentService(provider=mock_llm),
    )
    resp = service.ask(
        db=None, text="explain sliding window median problem", programming_language="python"
    )

    assert resp.problem is not None
    assert resp.problem.id == 480
    assert resp.status in ("found", "no_solution")


# ---------------------------------------------------------------------------
# Pasted code still wins over every routing rule above
# ---------------------------------------------------------------------------


def test_pasted_code_still_returns_user_code_flow():
    code = "```python\ndef f(x):\n    return x * 2\n```"

    resp = _ask({}, code)

    assert resp.status == "concept"
    assert resp.can_generate is True
    assert resp.solution is not None
    assert resp.solution.code == "def f(x):\n    return x * 2"
    assert resp.video_request.user_code == "def f(x):\n    return x * 2"
