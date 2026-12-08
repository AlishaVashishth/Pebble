"""Phase 2.5: learning requests versus problem-solving requests.

Every routing test here uses a deterministic fake ProblemService (and a mock LLM only
where a classifier result is the thing under test), so these tests need no database
and no network. They verify routing decisions, not live LLM or live model behaviour.
"""

import pytest

from backend.app.config import Settings
from backend.app.core.dsa_keywords import (
    REQUEST_MODE_LEARN,
    REQUEST_MODE_NEUTRAL,
    REQUEST_MODE_SOLVE,
    classify_request_mode,
)
from backend.app.integrations.llm.mock import MockLLMProvider
from backend.app.schemas.problem import (
    CandidateItem,
    ProblemItem,
    ProblemResolveResponse,
    SolutionItem,
)
from backend.app.services.ask_service import AskService
from backend.app.services.intent_service import IntentService

TWO_SUM_SOLUTION = (
    "class Solution:\n"
    "    def twoSum(self, nums, target):\n"
    "        seen = {}\n"
    "        for i, n in enumerate(nums):\n"
    "            if target - n in seen:\n"
    "                return [seen[target - n], i]\n"
    "            seen[n] = i\n"
)


def _problem(problem_id, title, slug):
    return ProblemItem(id=problem_id, slug=slug, title=title)


def _unresolved():
    return ProblemResolveResponse(
        resolved=False, problem=None, solution=None, available_languages=[], candidates=[]
    )


def _exact(problem, with_solution=False):
    solution = None
    languages = []
    if with_solution:
        solution = SolutionItem(language="python", code=TWO_SUM_SOLUTION, validated=True)
        languages = ["python"]
    return ProblemResolveResponse(
        resolved=True,
        problem=problem,
        solution=solution,
        available_languages=languages,
        candidates=None,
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


def _ask(table, text, language="python", intent_service=None):
    service = AskService(
        problem_service=FakeProblemService(table), intent_service=intent_service
    )
    return service.ask(db=None, text=text, programming_language=language)


# ---------------------------------------------------------------------------
# Request framing: one cue is never enough on its own
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "phrase, expected",
    [
        # Learning framing
        ("explain two sum", REQUEST_MODE_LEARN),
        ("teach me sliding window", REQUEST_MODE_LEARN),
        ("what is a heap", REQUEST_MODE_LEARN),
        ("how does a hash map work", REQUEST_MODE_LEARN),
        ("help me understand recursion", REQUEST_MODE_LEARN),
        ("concept of dynamic programming", REQUEST_MODE_LEARN),
        ("give me an introduction to graphs", REQUEST_MODE_LEARN),
        # Problem-solving framing
        ("solve two sum", REQUEST_MODE_SOLVE),
        ("find the solution for two sum", REQUEST_MODE_SOLVE),
        ("write code for two sum", REQUEST_MODE_SOLVE),
        ("code for two sum", REQUEST_MODE_SOLVE),
        ("leetcode 1", REQUEST_MODE_SOLVE),
        ("explain LeetCode problem 1", REQUEST_MODE_SOLVE),
        ("https://leetcode.com/problems/two-sum/", REQUEST_MODE_SOLVE),
        # Bare titles carry no framing of their own
        ("two sum", REQUEST_MODE_NEUTRAL),
        ("binary search", REQUEST_MODE_NEUTRAL),
    ],
)
def test_classify_request_mode(phrase, expected):
    assert classify_request_mode(phrase) == expected


# ---------------------------------------------------------------------------
# Example A and B from the Phase 2.5 brief
# ---------------------------------------------------------------------------


def test_explain_two_sum_returns_a_concept_not_the_verified_solution():
    """Example A: "Explain two sum" is a lesson request, so no solution is returned."""
    table = {"two-sum": _exact(_problem(1, "Two Sum", "two-sum"), with_solution=True)}

    resp = _ask(table, "Explain two sum")

    assert resp.status == "concept"
    assert resp.problem is None
    assert resp.solution is None
    assert resp.can_generate is True
    assert resp.video_request is not None
    assert resp.video_request.problem_id is None
    assert resp.video_request.text == "Explain two sum"
    assert "two sum" in resp.message.lower()


def test_solve_two_sum_returns_the_verified_solution():
    """Example B: "Solve two sum" is a solving request and must still resolve."""
    table = {"two-sum": _exact(_problem(1, "Two Sum", "two-sum"), with_solution=True)}

    resp = _ask(table, "Solve two sum")

    assert resp.status == "found"
    assert resp.problem is not None
    assert resp.problem.id == 1
    assert resp.solution is not None
    assert resp.solution.validated is True


def test_solve_two_sum_without_stored_solution_still_names_the_problem():
    table = {"two-sum": _exact(_problem(1, "Two Sum", "two-sum"))}

    resp = _ask(table, "solve two sum")

    assert resp.status == "no_solution"
    assert resp.problem is not None
    assert resp.problem.id == 1


# ---------------------------------------------------------------------------
# Exact lookups that must keep working
# ---------------------------------------------------------------------------


@pytest.mark.parametrize("phrase", ["LeetCode 1", "leetcode 1", "problem 1"])
def test_explicit_problem_number_lookup_is_unaffected(phrase):
    table = {"1": _exact(_problem(1, "Two Sum", "two-sum"), with_solution=True)}

    resp = _ask(table, phrase)

    assert resp.status == "found"
    assert resp.problem is not None
    assert resp.problem.id == 1


def test_explain_with_an_explicit_problem_number_still_looks_up_the_problem():
    """"Explain LeetCode problem 1" names a problem, so the number wins."""
    table = {"1": _exact(_problem(1, "Two Sum", "two-sum"), with_solution=True)}

    resp = _ask(table, "Explain LeetCode problem 1")

    assert resp.status == "found"
    assert resp.problem is not None
    assert resp.problem.id == 1


def test_explain_binary_search_teaches_the_concept_not_problem_704():
    """LeetCode 704 is slugged "binary-search"; a lesson request must not return it."""
    table = {
        "binary-search": _exact(
            _problem(704, "Binary Search", "binary-search"), with_solution=True
        ),
        "binary search": _exact(
            _problem(704, "Binary Search", "binary-search"), with_solution=True
        ),
    }

    resp = _ask(table, "Explain binary search")

    assert resp.status == "concept"
    assert resp.problem is None
    assert resp.solution is None
    assert "Binary Search" in resp.message


def test_solve_sliding_window_median_returns_the_problem():
    table = {
        "sliding-window-median": _exact(
            _problem(480, "Sliding Window Median", "sliding-window-median"),
            with_solution=True,
        ),
    }

    resp = _ask(table, "Solve sliding window median")

    assert resp.status in ("found", "no_solution")
    assert resp.problem is not None
    assert resp.problem.id == 480


# ---------------------------------------------------------------------------
# Topics, typos and fuzzy matches
# ---------------------------------------------------------------------------


def test_explain_linked_list_still_routes_to_the_topic():
    table = {
        "linked-list": _unresolved(),
        "linked list": _fuzzy(
            _problem(328, "Odd Even Linked List", "odd-even-linked-list"), 0.423
        ),
    }

    resp = _ask(table, "Explain linked list")

    assert resp.status == "concept"
    assert resp.problem is None
    assert "Linked List" in resp.message


def test_explain_sldinh_window_still_recognises_the_topic_despite_the_typo():
    resp = _ask({}, "Explain sldinh window")

    assert resp.status == "concept"
    assert resp.problem is None
    assert resp.can_generate is True


def test_learning_request_with_weak_candidates_does_not_ask_to_clarify():
    """A lesson request is answered with an explanation, not a candidate list."""
    table = {
        "what-is-a-linked-list": _unresolved(),
        "what is a linked list": ProblemResolveResponse(
            resolved=False,
            problem=None,
            solution=None,
            available_languages=[],
            candidates=[
                CandidateItem(
                    problem=_problem(206, "Reverse Linked List", "reverse-linked-list"),
                    score=0.31,
                ),
                CandidateItem(
                    problem=_problem(141, "Linked List Cycle", "linked-list-cycle"),
                    score=0.29,
                ),
            ],
        ),
    }

    resp = _ask(table, "what is a linked list")

    assert resp.status == "concept"
    assert resp.candidates is None


# ---------------------------------------------------------------------------
# Flows that must stay ahead of every routing rule
# ---------------------------------------------------------------------------


def test_pasted_code_still_uses_the_user_code_flow():
    code = "```python\ndef f(x):\n    return x * 2\n```"

    resp = _ask({}, code)

    assert resp.status == "concept"
    assert resp.solution is not None
    assert resp.solution.code == "def f(x):\n    return x * 2"
    assert resp.video_request.user_code == "def f(x):\n    return x * 2"


def test_greeting_still_returns_chitchat(monkeypatch):
    monkeypatch.setattr(
        "backend.app.services.ask_service.get_settings",
        lambda: Settings(INTENT_PROVIDER="mock"),
    )
    mock_llm = MockLLMProvider()
    mock_llm.reset()

    resp = _ask({}, "hello friend", intent_service=IntentService(provider=mock_llm))

    assert resp.status == "chitchat"
    assert resp.can_generate is False
    assert resp.video_request is None


@pytest.mark.parametrize(
    "phrase",
    [
        "give me a recipe for pizza",
        "what is the weather in New York today",
        "tell me a joke",
    ],
)
def test_out_of_scope_messages_are_still_rejected(phrase):
    resp = _ask({}, phrase)

    assert resp.status == "out_of_scope"
    assert resp.can_generate is False
    assert resp.problem is None
