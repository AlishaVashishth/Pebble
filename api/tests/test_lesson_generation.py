"""Phase 3: AI lesson generation for learning requests.

Every test here is deterministic: lessons are produced by a canned provider through
the real ``LessonService``, and routing uses a fake ``ProblemService``. No database
and no live LLM provider is touched, so these tests prove the pipeline, not that a
paid provider is currently reachable.
"""

import json
import uuid
from types import SimpleNamespace

import httpx
import pytest
from fastapi import BackgroundTasks

from backend.app.config import Settings
from backend.app.integrations.llm.base import LLMProvider
from backend.app.integrations.llm.retry import execute_with_retry
from backend.app.integrations.video.mock import MockVideoProvider
from backend.app.schemas.problem import ProblemItem, ProblemResolveResponse, SolutionItem
from backend.app.schemas.video import CreateVideoJobRequest
from backend.app.services.ask_service import AskService
from backend.app.services.lesson_service import LessonService
from backend.app.services.payload_builder import PayloadBuilder
from backend.app.services.video_service import VideoService

CODE_SAMPLE = {
    "python": (
        "class Node:\n"
        "    def __init__(self, val):\n"
        "        self.val = val  # store the value\n"
        "        self.next = None  # and the link forward"
    ),
    "java": (
        "class Node {\n"
        "    int val;\n"
        "    Node next;\n"
        "    Node(int val) { this.val = val; }\n"
        "}"
    ),
    "cpp": (
        "struct Node {\n"
        "    int val;\n"
        "    Node* next;\n"
        "    Node(int v) : val(v), next(nullptr) {}\n"
        "};"
    ),
}

TWO_SUM_SOLUTION = (
    "class Solution:\n"
    "    def twoSum(self, nums, target):\n"
    "        seen = {}\n"
    "        for i, n in enumerate(nums):\n"
    "            if target - n in seen:\n"
    "                return [seen[target - n], i]\n"
    "            seen[n] = i\n"
)


# ---------------------------------------------------------------------------
# Fixtures and helpers
# ---------------------------------------------------------------------------


class CannedProvider(LLMProvider):
    """Returns a fixed completion (or raises) while recording the prompts."""

    def __init__(self, response=None, error=None, raw=None):
        self.response = response
        self.error = error
        self.raw = raw
        self.calls = 0
        self.system_prompts = []
        self.user_prompts = []
        self.max_tokens = []

    def complete(
        self, system_prompt: str, user_prompt: str, max_tokens: int | None = None
    ) -> str:
        self.calls += 1
        self.system_prompts.append(system_prompt)
        self.user_prompts.append(user_prompt)
        self.max_tokens.append(max_tokens)
        if self.error is not None:
            raise self.error
        if self.raw is not None:
            return self.raw
        return json.dumps(self.response)


def lesson_payload(topic="HashMap", *, steps=4, include_theory=True, language="python"):
    """A complete lesson payload as a provider would return it."""
    data = {
        "topic": topic,
        "introduction": {
            "what_is": f"{topic} keeps data organised so lookups stay fast.",
            "why_use": "It replaces a slow scan with a near-instant lookup.",
            "problem_it_solves": "Searching the same list again and again.",
        },
        "theory": (
            "You store each value with a key. The key is hashed to a bucket, so the "
            "lookup jumps straight to the right place instead of walking the list."
        ),
        "real_life_example": (
            "A coat check gives you a ticket with a number. Later you hand back the "
            "ticket and the attendant goes straight to your coat."
        ),
        "code_example": {
            "language": language,
            "code": CODE_SAMPLE[language],
            "explanation": [
                "The dictionary stores a key with its value.",
                "Reading a key by name is a constant-time lookup.",
            ],
        },
        "dry_run": {
            "sample_input": "scores = {}; scores['amit'] = 10",
            "steps": [
                {
                    "description": f"Step {index}: update the map.",
                    "state": f"step={index}, size={index}",
                }
                for index in range(1, steps + 1)
            ],
            "result": "10",
        },
        "complexity": {
            "time": "O(1)",
            "space": "O(n)",
            "explanation": "Each lookup touches one bucket, and every stored pair needs space.",
        },
    }
    if not include_theory:
        data.pop("theory")
    return data


def _problem(problem_id=1, title="Two Sum", slug="two-sum"):
    return ProblemItem(id=problem_id, slug=slug, title=title)


def _unresolved():
    return ProblemResolveResponse(
        resolved=False, problem=None, solution=None, available_languages=[], candidates=[]
    )


def _exact(with_solution=True):
    solution = None
    languages = []
    if with_solution:
        solution = SolutionItem(language="python", code=TWO_SUM_SOLUTION, validated=True)
        languages = ["python"]
    return ProblemResolveResponse(
        resolved=True,
        problem=_problem(),
        solution=solution,
        available_languages=languages,
        candidates=None,
    )


class FakeProblemService:
    def __init__(self, table=None):
        self._table = table or {}

    def resolve_problem(self, db, q, language=None):
        return self._table.get(q.strip().lower(), _unresolved())


@pytest.fixture(autouse=True)
def intent_off(monkeypatch):
    """Routing is proven without any classifier."""
    monkeypatch.setattr(
        "backend.app.services.ask_service.get_settings",
        lambda: Settings(INTENT_PROVIDER="off"),
    )


def _ask(table, text, lesson_service, language="python"):
    service = AskService(
        problem_service=FakeProblemService(table), lesson_service=lesson_service
    )
    return service.ask(db=None, text=text, programming_language=language)


# ---------------------------------------------------------------------------
# Lesson parsing and validation
# ---------------------------------------------------------------------------


def test_valid_response_is_parsed_into_every_required_section():
    provider = CannedProvider(lesson_payload("Two Pointers"))
    lesson = LessonService(provider=provider).generate("Two Pointers", "explain two pointers")

    assert lesson is not None
    assert lesson.topic == "Two Pointers"
    assert lesson.introduction.what_is
    assert lesson.introduction.why_use
    assert lesson.introduction.problem_it_solves
    assert lesson.theory
    assert lesson.real_life_example
    assert lesson.code_example.code.strip()
    assert lesson.code_example.explanation
    assert lesson.dry_run.sample_input
    assert len(lesson.dry_run.steps) >= 2
    assert lesson.dry_run.steps[0].state
    assert lesson.complexity.time and lesson.complexity.space and lesson.complexity.explanation
    assert provider.calls == 1


def test_json_wrapped_in_a_markdown_fence_is_still_parsed():
    raw = "```json\n" + json.dumps(lesson_payload()) + "\n```"

    lesson = LessonService.parse(raw)

    assert lesson is not None
    assert lesson.topic == "HashMap"


def test_malformed_json_is_rejected():
    assert LessonService.parse("Sure! Here is your lesson about hash maps.") is None
    assert LessonService.parse('{"topic": "HashMap", ') is None


def test_non_object_json_is_rejected():
    assert LessonService.parse('["not", "a", "lesson"]') is None


def test_incomplete_lesson_missing_a_section_is_rejected():
    incomplete = lesson_payload(include_theory=False)

    assert LessonService.parse(json.dumps(incomplete)) is None


def test_lesson_without_enough_dry_run_steps_is_rejected():
    thin = lesson_payload(steps=1)

    assert LessonService.parse(json.dumps(thin)) is None


def test_empty_provider_response_is_rejected():
    assert LessonService.parse("") is None
    assert LessonService.parse("   ") is None


def test_provider_failure_yields_no_lesson(monkeypatch):
    provider = CannedProvider(error=RuntimeError("provider down"))
    service = LessonService(provider=provider)

    assert service.is_available() is True
    assert service.generate("HashMap", "explain hashmap") is None


def test_generate_returns_none_when_no_provider_is_configured(monkeypatch):
    monkeypatch.setattr("backend.app.services.lesson_service.get_llm_provider", lambda: None)
    service = LessonService()

    assert service.is_available() is False
    assert service.generate("HashMap", "explain hashmap") is None


def test_prompt_carries_the_topic_language_and_untrusted_request():
    provider = CannedProvider(lesson_payload("Two Pointers", language="java"))
    LessonService(provider=provider).generate("Two Pointers", "explain two pointers", "java")

    system_prompt = provider.system_prompts[0]
    user_prompt = provider.user_prompts[0]
    assert "JSON" in system_prompt
    assert "<user_data>" in user_prompt
    assert "topic: Two Pointers" in user_prompt
    assert "preferred programming language: java" in user_prompt
    # The tutor prompt names the requested language as mandatory, not a default.
    assert "MUST be exactly the preferred programming language" in system_prompt


def test_video_brief_is_short_and_teaching_oriented():
    lesson = LessonService.parse(json.dumps(lesson_payload("Sliding Window")))

    brief = lesson.video_brief()

    assert 0 < len(brief) <= 300
    assert brief.startswith("Teach Sliding Window")
    assert "Analogy:" in brief
    # Beats are joined once, so no sentence ends up with doubled punctuation.
    assert ".." not in brief
    assert "Dry run:" in brief


# ---------------------------------------------------------------------------
# Routing: learning requests produce lessons, solving requests do not
# ---------------------------------------------------------------------------


def test_explain_two_sum_returns_a_lesson_and_no_solution():
    provider = CannedProvider(lesson_payload("HashMap"))
    solution = LessonService(provider=provider)

    resp = _ask({"two-sum": _exact()}, "Explain two sum", solution)

    assert resp.status == "concept"
    assert resp.problem is None
    assert resp.solution is None
    assert resp.lesson_status == "generated"
    assert resp.lesson is not None
    assert resp.lesson.topic == "HashMap"
    assert resp.lesson.dry_run.steps
    # The verified Two Sum solution must not leak into a teaching response.
    assert "class Solution" not in resp.message
    assert "seen[target - n]" not in json.dumps(resp.video_payload)


def test_lesson_video_request_and_payload_use_the_lesson_brief():
    provider = CannedProvider(lesson_payload("HashMap", language="java"))
    solution = LessonService(provider=provider)

    resp = _ask({"two-sum": _exact()}, "Explain two sum", solution, language="java")

    brief = resp.lesson.video_brief()
    assert resp.can_generate is True
    assert resp.video_request is not None
    assert resp.video_request.problem_id is None
    assert resp.video_request.text == brief
    assert resp.video_request.programming_language == "java"

    payload = resp.video_payload
    # Only the documented engine fields: the restored engine has no lesson field.
    assert set(payload) == {"question", "solution", "preferences"}
    assert payload["question"] == {"id": None, "slug": None, "title": brief}
    assert brief.startswith("Teach HashMap")
    # A lesson video is teaching content, not a LeetCode solution.
    assert payload["solution"] == {"programming_language": "java"}


def test_written_lesson_does_not_start_a_video_job():
    provider = CannedProvider(lesson_payload("Linked List"))
    solution = LessonService(provider=provider)

    resp = _ask({"linked-list": _exact(with_solution=False)}, "Explain linked list", solution)

    assert resp.lesson_status == "generated"
    assert resp.can_generate is True
    # No job exists yet: the learner has not confirmed anything.
    assert resp.video_job_id is None
    assert resp.video_status is None
    assert resp.video_url is None
    assert resp.video_confirmation_required is True
    assert resp.video_prompt == (
        "Would you like me to generate an animated video explaining Linked List?"
    )


# ---------------------------------------------------------------------------
# Provider token budget, error reporting and tolerant validation
# ---------------------------------------------------------------------------


def test_lesson_generation_uses_a_token_budget_larger_than_intent_replies():
    provider = CannedProvider(lesson_payload())

    LessonService(provider=provider).generate("HashMap", "explain hashmap")

    # 2048 tokens is enough for an intent reply but truncates a lesson document;
    # Groq then answers HTTP 400 json_validate_failed and the lesson is lost.
    assert provider.max_tokens == [4096]


def test_string_steps_and_a_prose_explanation_are_normalized_not_rejected():
    data = lesson_payload()
    data["dry_run"]["steps"] = [
        "Start with an empty map.",
        "Store the first key.",
        "Read the key back instantly.",
    ]
    data["code_example"]["explanation"] = (
        "The dictionary stores a key with its value.\nReading a key is constant time."
    )

    lesson = LessonService.parse(json.dumps(data))

    assert lesson is not None
    assert lesson.dry_run.steps[0].description == "Start with an empty map."
    assert lesson.dry_run.steps[2].description == "Read the key back instantly."
    assert lesson.code_example.explanation == [
        "The dictionary stores a key with its value.",
        "Reading a key is constant time.",
    ]


def test_structured_sample_input_result_and_state_are_flattened():
    data = lesson_payload()
    data["dry_run"]["sample_input"] = {"nums": [2, 7, 11], "target": 9}
    data["dry_run"]["result"] = ["0", "1"]
    data["dry_run"]["steps"][0]["state"] = {"seen": {}, "index": 0}

    lesson = LessonService.parse(json.dumps(data))

    assert lesson is not None
    assert lesson.dry_run.sample_input == "nums: 2, 7, 11; target: 9"
    assert lesson.dry_run.result == "0, 1"
    assert lesson.dry_run.steps[0].state == "index: 0"


def test_code_split_into_lines_and_prose_split_into_paragraphs_are_joined():
    data = lesson_payload()
    data["code_example"]["code"] = ["scores = {}", "scores['amit'] = 10"]
    data["theory"] = ["A map stores pairs.", "A lookup jumps to the bucket."]

    lesson = LessonService.parse(json.dumps(data))

    assert lesson is not None
    assert lesson.code_example.code == "scores = {}\nscores['amit'] = 10"
    assert lesson.theory == "A map stores pairs. A lookup jumps to the bucket."


def test_a_single_string_step_is_still_rejected_as_incomplete():
    data = lesson_payload()
    data["dry_run"]["steps"] = ["Only one step here."]

    assert LessonService.parse(json.dumps(data)) is None


def test_missing_fields_are_named_in_the_backend_log(monkeypatch):
    from backend.app.services import lesson_service as lesson_module

    messages = []
    monkeypatch.setattr(
        lesson_module.logger,
        "warning",
        lambda message, *args: messages.append(message % args),
    )
    data = lesson_payload()
    data["complexity"].pop("space")

    assert LessonService.parse(json.dumps(data)) is None

    assert "complexity.space" in " ".join(messages)


def _http_error(status_code: int, body: dict) -> httpx.HTTPStatusError:
    request = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    response = httpx.Response(status_code, json=body, request=request)
    return httpx.HTTPStatusError(
        f"Client error '{status_code}'", request=request, response=response
    )


def test_json_mode_validation_failure_is_retried(monkeypatch):
    monkeypatch.setattr("backend.app.integrations.llm.retry.time.sleep", lambda _: None)
    attempts = {"count": 0}

    def call():
        attempts["count"] += 1
        if attempts["count"] == 1:
            raise _http_error(
                400,
                {
                    "error": {
                        "message": "Failed to generate JSON.",
                        "code": "json_validate_failed",
                    }
                },
            )
        return "ok"

    assert execute_with_retry(call, provider_name="GroqProvider") == "ok"
    assert attempts["count"] == 2


def test_other_client_errors_are_not_retried(monkeypatch):
    monkeypatch.setattr("backend.app.integrations.llm.retry.time.sleep", lambda _: None)
    attempts = {"count": 0}

    def call():
        attempts["count"] += 1
        raise _http_error(401, {"error": {"message": "invalid api key"}})

    with pytest.raises(httpx.HTTPStatusError):
        execute_with_retry(call, provider_name="GroqProvider")
    assert attempts["count"] == 1


def test_provider_error_body_is_logged_without_any_request_content(monkeypatch):
    from backend.app.integrations.llm import retry as retry_module

    monkeypatch.setattr(retry_module.time, "sleep", lambda _: None)
    messages = []
    monkeypatch.setattr(
        retry_module.logger,
        "error",
        lambda message, *args: messages.append(message % args),
    )

    def call():
        raise _http_error(
            400,
            {"error": {"message": "bad parameter", "code": "invalid_request_error"}},
        )

    with pytest.raises(httpx.HTTPStatusError):
        execute_with_retry(call, provider_name="GroqProvider")

    logged = " ".join(messages)
    assert "HTTP 400" in logged
    assert "invalid_request_error" in logged


def test_solve_two_sum_still_returns_the_verified_solution():
    provider = CannedProvider(lesson_payload("HashMap"))
    solution = LessonService(provider=provider)

    resp = _ask({"two-sum": _exact()}, "Solve two sum", solution)

    assert resp.status == "found"
    assert resp.problem is not None and resp.problem.id == 1
    assert resp.solution is not None and resp.solution.validated is True
    assert resp.lesson is None
    assert resp.lesson_status is None
    assert provider.calls == 0


def test_lesson_generation_failure_reports_a_friendly_error():
    provider = CannedProvider(error=RuntimeError("provider down"))
    solution = LessonService(provider=provider)

    resp = _ask({"two-sum": _exact()}, "Explain two sum", solution)

    assert resp.status == "concept"
    assert resp.lesson is None
    assert resp.lesson_status == "failed"
    assert resp.lesson_error
    assert "could not" in resp.message.lower()
    # Nothing is fabricated, and no video is started from a lesson that failed:
    # an animation made from the bare sentence would not teach the lesson.
    assert resp.solution is None
    assert resp.can_generate is False
    assert resp.video_request is None
    assert resp.video_payload is None


def test_disabled_lesson_generation_keeps_the_existing_concept_flow(monkeypatch):
    monkeypatch.setattr("backend.app.services.lesson_service.get_llm_provider", lambda: None)

    resp = _ask({"two-sum": _exact()}, "Explain two sum", LessonService())

    assert resp.status == "concept"
    assert resp.lesson is None
    assert resp.lesson_status == "disabled"
    assert resp.message == "Pebble will explain two sum."
    assert resp.video_request.text == "Explain two sum"


def test_unresolved_learning_request_gets_a_lesson():
    provider = CannedProvider(lesson_payload("Sliding Window"))
    solution = LessonService(provider=provider)

    resp = _ask({}, "Explain sldinh window", solution)

    assert resp.status == "concept"
    assert resp.lesson_status == "generated"
    assert resp.lesson is not None
    assert resp.lesson.topic == "Sliding Window"
    assert resp.video_request.text.startswith("Teach Sliding Window")


def test_topic_lesson_is_never_a_leetcode_solution():
    provider = CannedProvider(lesson_payload("Linked List"))
    solution = LessonService(provider=provider)

    resp = _ask({"linked-list": _exact(with_solution=False)}, "Explain linked list", solution)

    assert resp.status == "concept"
    assert resp.problem is None
    assert resp.solution is None
    assert resp.lesson.topic == "Linked List"
    assert "solution" not in resp.message.lower()


# ---------------------------------------------------------------------------
# Video pipeline receives the lesson context
# ---------------------------------------------------------------------------


def test_payload_builder_emits_only_the_documented_contract_fields():
    payload = PayloadBuilder.build_payload(
        text="Teach Two Pointers", programming_language="java"
    )

    assert set(payload) == {"question", "solution", "preferences"}
    assert payload["question"]["title"] == "Teach Two Pointers"
    assert payload["solution"] == {"programming_language": "java"}


class FakeVideoRepo:
    """Minimal VideoRepository stand-in for the create_job flow."""

    def __init__(self):
        self.created = None
        self.completed = None

    def get_completed_video_by_cache_key(self, db, cache_key):
        return self.completed

    def get_active_job_for_user(self, db, user_id):
        return None

    def count_active_jobs_global(self, db):
        return 0

    def count_unmatched_jobs_for_user_in_last_hour(self, db, user_id):
        return 0

    def create_job(self, db, user_id, cache_key, provider_job_id, problem_id, solution_id, status, stage):
        job = SimpleNamespace(
            id=uuid.uuid4(),
            status=status,
            stage=stage,
            fingerprint=cache_key,
            provider_job_id=provider_job_id,
        )
        self.created = job
        return job

    def get_queue_position_and_elapsed(self, db, job):
        return 1, 0


class FakeDb:
    def __init__(self):
        self.commits = 0

    def commit(self):
        self.commits += 1


def test_video_service_forwards_the_lesson_brief_to_the_video_engine():
    brief = "Teach Two Pointers. They walk inward. Complexity: time O(n), space O(1)"
    request = CreateVideoJobRequest(text=brief, programming_language="cpp")

    provider = MockVideoProvider()
    repo = FakeVideoRepo()
    service = VideoService(
        video_repo=repo,
        problem_repo=SimpleNamespace(get_by_external_id=lambda db, external_id: None),
        solution_repo=SimpleNamespace(get_by_problem_id=lambda db, pid, lang=None: []),
        provider=provider,
    )

    response = service.create_video_job(
        db=FakeDb(),
        user=SimpleNamespace(id=uuid.uuid4()),
        req=request,
        background_tasks=BackgroundTasks(),
    )

    assert response.status == "queued"
    payload = provider.jobs[repo.created.provider_job_id]["payload"]
    assert set(payload) == {"question", "solution", "preferences"}
    assert payload["question"]["id"] is None
    assert payload["question"]["title"] == brief
    assert payload["solution"] == {"programming_language": "cpp"}
    # The engine explains the topic from the brief instead of a stored solution.
    assert "code" not in payload["solution"]


# ---------------------------------------------------------------------------
# Code formatting: escaped newlines and indentation
# ---------------------------------------------------------------------------


def test_escaped_newlines_in_code_are_decoded_with_indentation_and_blank_lines():
    data = lesson_payload("Linked List")
    data["code_example"]["code"] = (
        "class Node:\\n"
        "    def __init__(self, val):\\n"
        "        self.val = val\\n"
        "\\n"
        "        self.next = None"
    )

    lesson = LessonService.parse(json.dumps(data))

    assert lesson is not None
    code = lesson.code_example.code
    assert "\\n" not in code
    assert code.split("\n") == [
        "class Node:",
        "    def __init__(self, val):",
        "        self.val = val",
        "",
        "        self.next = None",
    ]


def test_real_newlines_are_never_decoded_twice():
    data = lesson_payload("Strings")
    # One real line break (between statements) and one literal backslash-n that
    # belongs to a string in the code: only the real break survives unchanged.
    data["code_example"]["code"] = 'print("a\\nb")\nprint("done")'

    lesson = LessonService.parse(json.dumps(data))

    assert lesson is not None
    assert lesson.code_example.code == 'print("a\\nb")\nprint("done")'
    assert lesson.code_example.code.count("\n") == 1


# ---------------------------------------------------------------------------
# Programming language selection and validation
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "language, marker",
    [("python", "def "), ("java", "int val;"), ("cpp", "struct ")],
)
def test_lesson_code_is_generated_in_the_requested_language(language, marker):
    provider = CannedProvider(lesson_payload("Linked List", language=language))

    lesson = LessonService(provider=provider).generate(
        "Linked List", "explain linked list", language
    )

    assert lesson is not None
    assert lesson.code_example.language == language
    assert marker in lesson.code_example.code
    # A correctly labelled snippet needs exactly one completion.
    assert provider.calls == 1


def test_missing_language_selection_uses_the_application_default():
    provider = CannedProvider(lesson_payload("Linked List"))

    lesson = LessonService(provider=provider).generate("Linked List", "explain linked list")

    assert lesson is not None
    assert lesson.code_example.language == "python"


def test_python_is_not_silently_substituted_when_java_is_requested():
    provider = CannedProvider(lesson_payload("Linked List", language="python"))

    lesson = LessonService(provider=provider).generate(
        "Linked List", "explain linked list", "java"
    )

    assert lesson is None
    # One corrective attempt, then a clear failure instead of Python shown as Java.
    assert provider.calls == 2
    assert "not written in java" in provider.user_prompts[1]


def test_correct_code_with_a_wrong_label_is_relabelled_not_regenerated():
    data = lesson_payload("Linked List", language="java")
    data["code_example"]["language"] = "python"
    provider = CannedProvider(data)

    lesson = LessonService(provider=provider).generate(
        "Linked List", "explain linked list", "java"
    )

    assert lesson is not None
    assert lesson.code_example.language == "java"
    assert provider.calls == 1


def test_selected_language_propagates_from_the_request_to_the_lesson_and_video():
    provider = CannedProvider(lesson_payload("Linked List", language="cpp"))
    solution = LessonService(provider=provider)

    resp = _ask({}, "Explain linked list", solution, language="cpp")

    assert resp.lesson is not None
    assert resp.lesson.code_example.language == "cpp"
    assert "struct Node" in resp.lesson.code_example.code
    assert resp.video_request.programming_language == "cpp"
    assert resp.video_payload["solution"] == {"programming_language": "cpp"}


def test_the_prompt_asks_for_the_students_language():
    provider = CannedProvider(lesson_payload("Linked List", language="cpp"))
    LessonService(provider=provider).generate("Linked List", "explain linked list", "cpp")

    assert "preferred programming language: cpp" in provider.user_prompts[0]


# ---------------------------------------------------------------------------
# Video opt-in: no job before the learner confirms, one job afterwards
# ---------------------------------------------------------------------------


def test_confirmed_video_request_is_exactly_the_lesson_request():
    provider = CannedProvider(lesson_payload("Linked List"))
    solution = LessonService(provider=provider)

    resp = _ask({}, "Explain linked list", solution)

    # This is what the frontend submits after "Yes": the same topic and lesson.
    assert resp.video_request.text == resp.lesson.video_brief()
    assert resp.lesson.topic == "Linked List"
    assert resp.video_request.text.startswith("Teach Linked List")


def test_confirming_twice_reuses_the_same_video_job(monkeypatch):
    monkeypatch.setattr(VideoService, "_verify_video_url_live", lambda self, url: True)
    brief = "Teach Linked List. Nodes hold data and a next pointer."
    request = CreateVideoJobRequest(text=brief, programming_language="python")

    provider = MockVideoProvider()
    repo = FakeVideoRepo()
    service = VideoService(
        video_repo=repo,
        problem_repo=SimpleNamespace(get_by_external_id=lambda db, external_id: None),
        solution_repo=SimpleNamespace(get_by_problem_id=lambda db, pid, lang=None: []),
        provider=provider,
    )
    user = SimpleNamespace(id=uuid.uuid4())

    first = service.create_video_job(
        db=FakeDb(), user=user, req=request, background_tasks=BackgroundTasks()
    )
    # The engine finished that job; a repeated confirmation must not queue another.
    repo.completed = SimpleNamespace(
        video_job_id=first.id, video_url="https://cdn.example.com/lesson.mp4"
    )
    second = service.create_video_job(
        db=FakeDb(), user=user, req=request, background_tasks=BackgroundTasks()
    )

    assert first.id == second.id
    assert second.status == "completed"
    assert len(provider.jobs) == 1


def test_solve_requests_never_ask_for_video_confirmation():
    provider = CannedProvider(lesson_payload("HashMap"))
    solution = LessonService(provider=provider)

    resp = _ask({"two-sum": _exact()}, "Solve two sum", solution)

    assert resp.status == "found"
    assert resp.solution is not None and resp.solution.validated is True
    assert resp.lesson is None
    assert resp.video_confirmation_required is False
    assert resp.video_prompt is None
