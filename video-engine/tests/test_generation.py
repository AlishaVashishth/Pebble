"""Generation: retry loop, retry prompt content, byte-for-byte solution restore."""

from __future__ import annotations

import json

import pytest

from pebble.config import Settings
from pebble.errors import GenerationError
from pebble.generation import generate
from pebble.models import VideoRequest
from pebble.workspace import JobWorkspace
from tests.conftest import (
    VALID_MANIM,
    VALID_META,
    VALID_SOLUTION,
    llm_reply,
    load_sample,
    make_response,
)

RAW_CODE = (
    "class Solution:\n"
    "    def twoSum(self, nums, target):   \n"
    "        seen = {}\n"
    "        for i, value in enumerate(nums):\n"
    "            need = target - value\n"
    "            if need in seen:\n"
    "                return [seen[need], i]\n"
    "            seen[value] = i\n"
    "        return []\n"
)


class FakeClient:
    """Stands in for pebble.generation.LLMClient."""

    def __init__(self, responses):
        self.responses = list(responses)
        self.prompts: list[str] = []

    def call_llm(self, prompt: str):
        self.prompts.append(prompt)
        if not self.responses:
            raise AssertionError("LLM called more times than expected")
        return llm_reply(self.responses.pop(0))


@pytest.fixture
def settings() -> Settings:
    return Settings(max_generation_attempts=3)


def _patch(monkeypatch, responses):
    client = FakeClient(responses)
    monkeypatch.setattr("pebble.generation.LLMClient", lambda _settings: client)
    return client


def test_retries_after_invalid_response(monkeypatch, tmp_path, settings, env_info):
    invalid = make_response(manim_code=VALID_MANIM + "\nimport os\n")
    valid = make_response()
    client = _patch(monkeypatch, [invalid, valid])

    workspace = JobWorkspace(f"test_{next_id()}")
    request = load_sample("two_sum.json")
    result = generate(request, workspace, settings, env_info)

    assert len(client.prompts) == 2
    retry = client.prompts[1]
    assert "YOUR PREVIOUS RESPONSE WAS REJECTED." in retry
    assert "import of 'os' is not allowed" in retry
    assert "Return the COMPLETE response again" in retry
    assert len(result.meta.scenes) == 2


def test_attempt_files_are_saved(monkeypatch, settings, env_info):
    client = _patch(monkeypatch, [make_response(manim_code=VALID_MANIM + "\nimport os\n"), make_response()])
    workspace = JobWorkspace(f"test_{next_id()}")
    generate(load_sample("two_sum.json"), workspace, settings, env_info)

    for attempt in (1, 2):
        prompt_path, response_path = workspace.attempt_paths(attempt)
        assert prompt_path.exists() and prompt_path.stat().st_size > 0
        assert response_path.exists() and response_path.stat().st_size > 0
    first_prompt = workspace.attempt_paths(1)[0].read_text(encoding="utf-8")
    first_response = workspace.attempt_paths(1)[1].read_text(encoding="utf-8")
    assert "import os" in first_response  # raw reply is preserved verbatim
    assert "REQUEST KIND: leetcode_problem" in first_prompt


def test_provided_solution_is_restored_byte_for_byte(monkeypatch, settings, env_info):
    client = _patch(monkeypatch, [make_response()])
    workspace = JobWorkspace(f"test_{next_id()}")

    request = VideoRequest.model_validate(
        {
            "question": {"id": 1, "slug": "two-sum", "title": "Two Sum"},
            "solution": {"code": RAW_CODE, "programming_language": "python", "validated": True},
        }
    )
    result = generate(request, workspace, settings, env_info)

    assert result.meta.solution_source == "provided"
    assert result.solution_code == RAW_CODE
    doc = json.loads(workspace.generation_path.read_text(encoding="utf-8"))
    assert doc["solution"] == RAW_CODE
    assert doc["style"] == "beginner_friendly"
    assert workspace.animation_path.read_text(encoding="utf-8").strip() == VALID_MANIM.strip()


def test_gives_up_after_max_attempts(monkeypatch, settings, env_info):
    bad = make_response(manim_code=VALID_MANIM + "\nimport subprocess\n")
    client = _patch(monkeypatch, [bad, bad, bad])
    workspace = JobWorkspace(f"test_{next_id()}")

    with pytest.raises(GenerationError) as excinfo:
        generate(load_sample("two_sum.json"), workspace, settings, env_info)

    assert len(client.prompts) == 3
    assert excinfo.value.problems
    assert any("subprocess" in problem for problem in excinfo.value.problems)
    assert not workspace.animation_path.exists()


def test_parse_failure_is_retried(monkeypatch, settings, env_info):
    client = _patch(monkeypatch, ["this is not the required format", make_response()])
    workspace = JobWorkspace(f"test_{next_id()}")
    result = generate(load_sample("two_sum.json"), workspace, settings, env_info)
    assert len(client.prompts) == 2
    assert len(result.meta.scenes) == 2


def test_missing_solution_requires_generated_source(monkeypatch, settings, env_info):
    meta = json.loads(json.dumps(VALID_META))
    meta["solution_source"] = "generated"
    meta["validation"] = {"performed": False, "is_correct": None, "issues": [], "notes": ""}

    # First reply wrongly claims "provided"; second one is consistent.
    client = _patch(monkeypatch, [make_response(), make_response(meta=meta)])
    workspace = JobWorkspace(f"test_{next_id()}")
    result = generate(load_sample("dijkstra_algorithm.json"), workspace, settings, env_info)

    assert len(client.prompts) == 2
    assert "YOUR PREVIOUS RESPONSE WAS REJECTED." in client.prompts[1]
    assert "solution_state is 'missing'" in client.prompts[1]
    assert result.meta.solution_source == "generated"
    assert result.solution_code == VALID_SOLUTION.strip()


_counter = {"n": 0}


def next_id() -> str:
    _counter["n"] += 1
    return f"{_counter['n']:06d}"


# ---------------------------------------------------------------------------
# hard vs soft problems (soft never kills a job)
# ---------------------------------------------------------------------------

# A soft, never-fatal presentation problem: on-screen text the kit did not place.
SOFT_ONLY_MANIM = VALID_MANIM + (
    "\n\ndef _onscreen():\n"
    "    return Text('a floating sentence', font_size=30)\n"
)

SUPER_SOFT_MANIM = SOFT_ONLY_MANIM.replace(
    "        nums = ArrayViz([value for _, value in trace])\n"
    "        self.play(nums.intro())\n",
    "",
)


def test_soft_problems_are_accepted_with_warnings(monkeypatch, settings, env_info):
    client = _patch(monkeypatch, [make_response(manim_code=SOFT_ONLY_MANIM)] * 3)
    workspace = JobWorkspace(f"test_{next_id()}")

    result = generate(load_sample("two_sum.json"), workspace, settings, env_info)

    # Soft problems are fed back, but the third attempt is accepted anyway.
    assert len(client.prompts) == 3
    assert "do not place on-screen text" in client.prompts[1]
    assert result.generation_warnings
    assert any(
        "do not place on-screen text" in warning
        for warning in result.generation_warnings
    )

    doc = json.loads(workspace.generation_path.read_text(encoding="utf-8"))
    assert doc["generation_warnings"] == result.generation_warnings
    assert (
        workspace.animation_path.read_text(encoding="utf-8").strip()
        == SOFT_ONLY_MANIM.strip()
    )


def test_a_clean_attempt_after_a_soft_one_wins(monkeypatch, settings, env_info):
    client = _patch(monkeypatch, [make_response(manim_code=SOFT_ONLY_MANIM), make_response()])
    workspace = JobWorkspace(f"test_{next_id()}")

    result = generate(load_sample("two_sum.json"), workspace, settings, env_info)

    assert len(client.prompts) == 2
    assert result.generation_warnings == []
    assert (
        workspace.animation_path.read_text(encoding="utf-8").strip()
        == VALID_MANIM.strip()
    )


def test_the_best_soft_attempt_is_kept(monkeypatch, settings, env_info):
    responses = [
        make_response(manim_code=SOFT_ONLY_MANIM),
        make_response(manim_code=VALID_MANIM + "\nimport os\n"),
        make_response(manim_code=SUPER_SOFT_MANIM),
    ]
    _patch(monkeypatch, responses)
    workspace = JobWorkspace(f"test_{next_id()}")

    result = generate(load_sample("two_sum.json"), workspace, settings, env_info)

    # The hard-broken attempt is unusable; of the two soft ones, one problem wins.
    assert len(result.generation_warnings) == 1
    assert (
        workspace.animation_path.read_text(encoding="utf-8").strip()
        == SOFT_ONLY_MANIM.strip()
    )
    assert result.meta.solution_source == "provided"


def test_hard_problems_still_fail_the_job(monkeypatch, settings, env_info):
    broken = make_response(manim_code=VALID_MANIM + "\nimport os\n")
    client = _patch(monkeypatch, [broken] * 3)
    workspace = JobWorkspace(f"test_{next_id()}")

    with pytest.raises(GenerationError) as excinfo:
        generate(load_sample("two_sum.json"), workspace, settings, env_info)

    assert len(client.prompts) == 3
    assert any("import of 'os'" in problem for problem in excinfo.value.problems)


def test_hard_beats_soft_in_the_retry_feedback(monkeypatch, settings, env_info):
    responses = [
        make_response(manim_code=SOFT_ONLY_MANIM),
        make_response(manim_code=VALID_MANIM + "\nimport os\n"),
        make_response(manim_code=VALID_MANIM + "\nimport os\n"),
    ]
    client = _patch(monkeypatch, responses)
    workspace = JobWorkspace(f"test_{next_id()}")

    generate(load_sample("two_sum.json"), workspace, settings, env_info)

    # Attempt 2's prompt carries the soft problem; attempt 3's carries the hard one.
    assert "do not place on-screen text" in client.prompts[1]
    assert "import of 'os' is not allowed" in client.prompts[2]


# ---------------------------------------------------------------------------
# per-scene repair after generation validation failure
# ---------------------------------------------------------------------------


def test_map_problems_to_scenes():
    from pebble.generation import _map_problems_to_scenes

    # Line inside Scene2_Trace maps to Scene2_Trace.
    scene2_line = next(
        idx
        for idx, line in enumerate(VALID_MANIM.splitlines(), start=1)
        if "class Scene2_Trace" in line
    ) + 2
    mapped = _map_problems_to_scenes(
        [f"line {scene2_line}: 'foo' is not a method of ArrayViz"], VALID_MANIM
    )
    assert mapped == {
        "Scene2_Trace": [f"line {scene2_line}: 'foo' is not a method of ArrayViz"]
    }

    # Soft "class 'SceneN_x'" message maps to that scene class.
    mapped_cls = _map_problems_to_scenes(
        ["class 'Scene1_Intro' uses compare_panels but solution_source is 'provided'"],
        VALID_MANIM,
    )
    assert mapped_cls == {
        "Scene1_Intro": [
            "class 'Scene1_Intro' uses compare_panels but solution_source is 'provided'"
        ]
    }

    # Global message (no line inside a scene or class name) returns None.
    assert (
        _map_problems_to_scenes(["solution_state is 'missing'"], VALID_MANIM) is None
    )

    # Syntax error in manim_code returns None.
    assert _map_problems_to_scenes(["line 1: bad"], "def broken(:\n") is None


def test_per_scene_repair_accepts_soft_only_result_without_whole_script_retry(
    monkeypatch, settings, env_info
):
    from pebble.cost import CostTracker

    # Hard problem localized inside Scene2_Trace (invented method on ArrayViz).
    bad_manim = VALID_MANIM.replace(
        "        self.play(nums.intro())",
        "        self.play(nums.intro())\n        self.play(nums.invented_method())",
    )
    # Per-scene repair fixes the hard problem but leaves a soft warning (raw Text).
    repaired_scene2 = (
        "class Scene2_Trace(Scene):\n"
        "    def construct(self):\n"
        "        show_title(self, 'Two Sum')\n"
        "        nums = ArrayViz([2, 7])\n"
        "        self.play(nums.intro())\n"
        "        self.add(Text('soft note', font_size=30))\n"
        "        set_caption(self, 'Done')\n"
        "        finish_scene(self)\n"
    )
    client = _patch(monkeypatch, [make_response(manim_code=bad_manim), repaired_scene2])
    workspace = JobWorkspace(f"test_{next_id()}")
    tracker = CostTracker(settings)

    result = generate(
        load_sample("two_sum.json"), workspace, settings, env_info, cost=tracker
    )

    # Only 2 LLM calls (initial generate + per-scene repair), no whole-script retry.
    assert len(client.prompts) == 2
    assert "FAILING SCENE: Scene2_Trace" in client.prompts[1]
    assert result.generation_warnings
    assert any("do not place on-screen text" in w for w in result.generation_warnings)
    table = tracker.format_table(60.0)
    assert "generation repairs (per-scene)" in table
    rows = {row["purpose"]: row for row in tracker.rows()}
    assert rows["generation_repair"]["calls"] == 1
    assert rows["repair"]["calls"] == 0


def test_unmappable_problem_falls_back_to_whole_script_regeneration(
    monkeypatch, settings, env_info
):
    unmappable = make_response(manim_code=VALID_MANIM + "\nimport os\n")
    valid = make_response()
    client = _patch(monkeypatch, [unmappable, valid])
    workspace = JobWorkspace(f"test_{next_id()}")

    result = generate(load_sample("two_sum.json"), workspace, settings, env_info)

    assert len(client.prompts) == 2
    assert "YOUR PREVIOUS RESPONSE WAS REJECTED." in client.prompts[1]
    assert "Return the COMPLETE response again" in client.prompts[1]
    assert len(result.meta.scenes) == 2


def test_parallel_per_scene_repair_fixes_multiple_scenes_and_tracks_cost(
    monkeypatch, settings, env_info
):
    from pebble.cost import CostTracker

    bad_manim = (
        VALID_MANIM
        .replace(
            "        finish_scene(self)",
            "        x = getattr(self, 'y', None)\n        finish_scene(self)",
            1,
        )
        .replace(
            "        self.play(nums.intro())",
            "        self.play(nums.intro())\n        self.play(nums.invented_method())",
        )
    )
    repaired_scene1 = (
        "class Scene1_Intro(Scene):\n"
        "    def construct(self):\n"
        "        show_title(self, 'Two Sum')\n"
        "        beat(self, 'Intro')\n"
        "        finish_scene(self)\n"
    )
    repaired_scene2 = (
        "class Scene2_Trace(Scene):\n"
        "    def construct(self):\n"
        "        show_title(self, 'Two Sum')\n"
        "        nums = ArrayViz([2, 7])\n"
        "        self.play(nums.intro())\n"
        "        beat(self, 'Trace')\n"
        "        finish_scene(self)\n"
    )

    # Order-independent lookup because ThreadPoolExecutor may run scenes in any order.
    class SceneAwareClient:
        def __init__(self):
            self.prompts: list[str] = []

        def call_llm(self, prompt: str):
            self.prompts.append(prompt)
            if "FAILING SCENE: Scene1_Intro" in prompt:
                return llm_reply(repaired_scene1)
            if "FAILING SCENE: Scene2_Trace" in prompt:
                return llm_reply(repaired_scene2)
            return llm_reply(make_response(manim_code=bad_manim))

    client = SceneAwareClient()
    monkeypatch.setattr("pebble.generation.LLMClient", lambda _settings: client)
    workspace = JobWorkspace(f"test_{next_id()}")
    tracker = CostTracker(settings)

    result = generate(
        load_sample("two_sum.json"), workspace, settings, env_info, cost=tracker
    )

    assert len(client.prompts) == 3  # 1 initial generate + 2 parallel scene repairs
    assert "Do not use any forbidden construct, even to be defensive." in client.prompts[1]
    assert result.generation_warnings == []
    rows = {row["purpose"]: row for row in tracker.rows()}
    assert rows["generation_repair"]["calls"] == 2
