"""Unit tests for PlaygroundProblemService (validation, codeLine normalization, min-steps retry, caching)."""

import json
import sys
from pathlib import Path
from unittest.mock import patch

API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from backend.app.services.playground_problem_service import (
    PlaygroundProblemService,
    ProblemTraceRequest,
)


class _StubProvider:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []

    def complete(self, system_prompt: str, user_prompt: str) -> str:
        self.calls.append((system_prompt, user_prompt))
        return self.responses.pop(0)


VALID_RESPONSE = json.dumps(
    {
        "why": "Sliding window, because we need the best contiguous subarray.",
        "trace": {
            "title": "Max Sum Subarray",
            "pattern": "sliding_window",
            "structures": [{"id": "arr", "type": "array", "initial": [2, 1, 5, 1]}],
            "steps": [
                {
                    "narration": "Start with window [0..1] holding 2 and 1, sum = 3.",
                    "codeLine": 0,
                    "events": [{"op": "set_window", "target": "arr", "start": 0, "end": 1}],
                },
                {
                    "narration": "Slide window to [1..2] holding 1 and 5, sum = 6.",
                    "codeLine": None,
                    "events": [{"op": "set_window", "target": "arr", "start": 1, "end": 2}],
                },
                {
                    "narration": "Slide window to [2..3] holding 5 and 1, sum = 6.",
                    "codeLine": 3,
                    "events": [{"op": "set_window", "target": "arr", "start": 2, "end": 3}],
                },
                {
                    "narration": "Return best window sum 6.",
                    "codeLine": 4,
                    "events": [{"op": "return_value", "target": "arr", "value": 6}],
                },
            ],
        },
    }
)


def test_problem_service_caches_by_hash_and_normalizes_codeline():
    PlaygroundProblemService.clear_cache()
    # Explicit code path uses LLM-trace + repair + validation (normalizes codeLine)
    stub = _StubProvider([VALID_RESPONSE])
    service = PlaygroundProblemService()

    with patch("backend.app.services.playground_problem_service.get_llm_provider", return_value=stub):
        req = ProblemTraceRequest(
            statement="Max sum subarray of size 2",
            code="def max_sum(arr): pass",
            language="cpp",
            sampleInput="[2, 1, 5, 1]",
        )
        first = service.generate(req)
        second = service.generate(req)

    assert first.status == "ok"
    assert first.cached is False
    assert "codeLine" not in first.trace["steps"][0]
    assert "codeLine" not in first.trace["steps"][1]
    assert first.trace["steps"][2]["codeLine"] == 3

    assert second.status == "ok"
    assert second.cached is True
    assert len(stub.calls) == 1


def test_problem_service_retries_once_when_too_few_steps():
    PlaygroundProblemService.clear_cache()
    one_step_response = json.dumps(
        {
            "trace": {
                "title": "Too Short",
                "pattern": "sliding_window",
                "structures": [{"id": "arr", "type": "array", "initial": [2, 1, 5, 1]}],
                "steps": [
                    {
                        "narration": "Only one step.",
                        "codeLine": 1,
                        "events": [{"op": "highlight", "target": "arr", "index": 0}],
                    }
                ],
            }
        }
    )
    stub = _StubProvider([one_step_response, VALID_RESPONSE])
    service = PlaygroundProblemService()

    with patch("backend.app.services.playground_problem_service.get_llm_provider", return_value=stub):
        req = ProblemTraceRequest(
            statement="Find max sum subarray",
            code="def f(): pass",
            language="cpp",
            sampleInput="[2, 1, 5, 1]",
        )
        res = service.generate(req)

    assert res.status == "ok"
    assert len(res.trace["steps"]) == 4
    assert len(stub.calls) == 2
    assert "Allowed ops ONLY" in stub.calls[1][1]


def test_problem_service_returns_friendly_error_after_retry_fails():
    PlaygroundProblemService.clear_cache()
    stub = _StubProvider(["not json", "still not json", "nope"])
    service = PlaygroundProblemService()

    with patch("backend.app.services.playground_problem_service.get_llm_provider", return_value=stub):
        req = ProblemTraceRequest(statement="Impossible problem", sampleInput="123")
        res = service.generate(req)

    assert res.status == "error"
    assert res.error is not None
    assert len(stub.calls) == 3


def test_quality_gate_rejects_generic_update_and_node_hash_and_missing_tree():
    PlaygroundProblemService.clear_cache()
    bad_narration = json.dumps(
        {
            "trace": {
                "title": "Bad Narration",
                "pattern": "array_pointers",
                "structures": [{"id": "arr", "type": "array", "initial": [1, 2]}],
                "steps": [
                    {
                        "narration": "Update curr = Main$Node@1fb3ebeb",
                        "codeLine": 1,
                        "events": [{"op": "highlight", "target": "arr", "index": 0}],
                    },
                    {
                        "narration": "Step 2",
                        "codeLine": 2,
                        "events": [{"op": "highlight", "target": "arr", "index": 1}],
                    },
                    {
                        "narration": "Step 3",
                        "codeLine": 3,
                        "events": [{"op": "highlight", "target": "arr", "index": 0}],
                    },
                ],
            }
        }
    )
    good_tree = json.dumps(
        {
            "why": "Tree BFS visits level by level.",
            "trace": {
                "title": "Tree BFS",
                "pattern": "queue_bfs",
                "structures": [
                    {"id": "tree", "type": "tree", "initial": [{"id": "1", "val": 1, "leftId": "2", "rightId": None}, {"id": "2", "val": 2, "leftId": None, "rightId": None}]},
                    {"id": "queue", "type": "queue", "initial": ["1"]},
                ],
                "steps": [
                    {"narration": "Start with node 1 in the queue.", "codeLine": 1, "events": [{"op": "highlight", "target": "tree", "node": "1"}]},
                    {"narration": "Pop node 1 from queue.", "codeLine": 2, "events": [{"op": "dequeue", "target": "queue"}, {"op": "visit_node", "target": "tree", "node": "1"}]},
                    {"narration": "Enqueue child 2.", "codeLine": 3, "events": [{"op": "enqueue", "target": "queue", "item": "2"}]},
                    {"narration": "Pop node 2 and visit it.", "codeLine": 4, "events": [{"op": "dequeue", "target": "queue"}, {"op": "visit_node", "target": "tree", "node": "2"}]},
                ],
            },
        }
    )

    java_node_code = "class Node { int val; Node left; Node right; }\nwhile (!q.isEmpty()) { Node curr = q.poll(); }"
    stub = _StubProvider([bad_narration, good_tree])
    service = PlaygroundProblemService()

    with patch("backend.app.services.playground_problem_service.get_llm_provider", return_value=stub):
        req = ProblemTraceRequest(code=java_node_code, language="java", sampleInput="[1,2]")
        res = service.generate(req)

    assert res.status == "ok"
    assert len(stub.calls) == 2
    assert res.trace["structures"][0]["type"] == "tree"


def test_groq_provider_does_not_retry_4xx_and_falls_back_once():
    import httpx
    from backend.app.integrations.llm.groq import GroqProvider, clear_models_cache

    clear_models_cache()
    provider = GroqProvider(
        api_key="test-key",
        model="bad-model",
        fallback_models=["llama-3.3-70b-versatile"],
    )
    called_models = []

    class _FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def get(self, url, headers=None):
            req = httpx.Request("GET", url)
            return httpx.Response(
                200,
                request=req,
                json={"data": [{"id": "bad-model"}, {"id": "llama-3.3-70b-versatile"}]},
            )

        def post(self, url, headers=None, json=None):
            model = json["model"]
            called_models.append(model)
            req = httpx.Request("POST", url)
            if model == "bad-model":
                return httpx.Response(
                    404,
                    request=req,
                    json={"error": {"message": "The model bad-model does not exist"}},
                )
            return httpx.Response(
                200,
                request=req,
                json={"choices": [{"message": {"content": "{\"ok\": true}"}}]},
            )

    with patch("backend.app.integrations.llm.groq.httpx.Client", _FakeClient):
        out = provider.complete("Return JSON", "Solve two sum")

    assert out == '{"ok": true}'
    assert called_models == ["bad-model", "llama-3.3-70b-versatile"]


def test_groq_provider_retries_json_validate_failed_and_falls_back_to_plain_json():
    import httpx
    from backend.app.integrations.llm.groq import GroqProvider, clear_models_cache

    clear_models_cache()
    provider = GroqProvider(api_key="test-key", model="openai/gpt-oss-20b")
    payloads = []

    class _FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def get(self, url, headers=None):
            req = httpx.Request("GET", url)
            return httpx.Response(200, request=req, json={"data": [{"id": "openai/gpt-oss-20b"}]})

        def post(self, url, headers=None, json=None):
            payloads.append(json)
            req = httpx.Request("POST", url)
            if len(payloads) <= 2:
                return httpx.Response(
                    400,
                    request=req,
                    json={"error": {"message": "Failed to generate JSON", "code": "json_validate_failed"}},
                )
            return httpx.Response(
                200,
                request=req,
                json={"choices": [{"finish_reason": "stop", "message": {"content": "{\"trace\": {}}"}}]},
            )

    with patch("backend.app.integrations.llm.groq.httpx.Client", _FakeClient):
        out = provider.complete("Return JSON", "BFS of a graph")

    assert out == '{"trace": {}}'
    assert len(payloads) == 3
    assert payloads[0]["max_completion_tokens"] == 8192
    assert payloads[0]["reasoning_effort"] == "low"
    assert payloads[1]["max_completion_tokens"] == 12288
    assert "response_format" not in payloads[2]


def test_groq_provider_raises_budget_when_reasoning_model_returns_empty_length():
    import httpx
    from backend.app.integrations.llm.groq import GroqProvider, clear_models_cache

    clear_models_cache()
    provider = GroqProvider(api_key="test-key", model="qwen/qwen3-32b")
    payloads = []

    class _FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def get(self, url, headers=None):
            req = httpx.Request("GET", url)
            return httpx.Response(200, request=req, json={"data": [{"id": "qwen/qwen3-32b"}]})

        def post(self, url, headers=None, json=None):
            payloads.append(json)
            req = httpx.Request("POST", url)
            if len(payloads) == 1:
                return httpx.Response(
                    200,
                    request=req,
                    json={
                        "choices": [{"finish_reason": "length", "message": {"content": ""}}],
                        "usage": {"completion_tokens": 8192},
                    },
                )
            return httpx.Response(
                200,
                request=req,
                json={
                    "choices": [{"finish_reason": "stop", "message": {"content": "{\"ok\": 1}"}}],
                    "usage": {"completion_tokens": 500},
                },
            )

    with patch("backend.app.integrations.llm.groq.httpx.Client", _FakeClient):
        out = provider.complete("Return JSON", "Solve BFS")

    assert out == '{"ok": 1}'
    assert payloads[0]["max_completion_tokens"] == 8192
    assert payloads[1]["max_completion_tokens"] == 12288


def test_extract_json_strips_fences_and_takes_first_balanced_object():
    from backend.app.services.playground_problem_service import _extract_json

    raw = 'Here is the trace:\n```json\n{"a": 1, "b": "{not closed"}\n```\nExtra trailing {"c": 2}'
    parsed = _extract_json(raw)
    assert parsed == {"a": 1, "b": "{not closed"}

    raw_unwrapped = 'Preface text {"title": "BFS", "steps": []} and trailing {"other": true}'
    assert _extract_json(raw_unwrapped) == {"title": "BFS", "steps": []}


def test_problem_service_failure_exposes_real_reason_and_details():
    PlaygroundProblemService.clear_cache()
    service = PlaygroundProblemService()
    stub = _StubProvider(["not valid json at all", "still not json", "also not json"])

    with patch("backend.app.services.playground_problem_service.get_llm_provider", return_value=stub):
        req = ProblemTraceRequest(statement="Two Sum", sampleInput="[2,7], 9")
        res = service.generate(req)

    assert res.status == "error"
    assert res.error == "Model returned invalid JSON."
    assert res.details is not None
    assert "Model returned invalid JSON." in res.details
    assert "Payload summary:" in res.details


def test_code_first_silent_retry_on_runtime_error_and_fallback_to_repaired_trace():
    PlaygroundProblemService.clear_cache()
    broken_code = json.dumps(
        {
            "title": "Two Sum",
            "pattern": "hashmap",
            "language": "python",
            "functionName": "two_sum",
            "solutionCode": "def two_sum(nums, target):\n    return 1 / 0\n",
            "sampleInput": {"nums": [2, 7, 11, 15], "target": 9},
            "why": "Hash map lookup.",
        }
    )
    fixed_code = json.dumps(
        {
            "title": "Two Sum",
            "pattern": "hashmap",
            "language": "python",
            "functionName": "two_sum",
            "solutionCode": (
                "def two_sum(nums, target):\n"
                "    seen = {}\n"
                "    for i, x in enumerate(nums):\n"
                "        need = target - x\n"
                "        if need in seen:\n"
                "            return [seen[need], i]\n"
                "        seen[x] = i\n"
                "    return []\n"
            ),
            "sampleInput": {"nums": [2, 7, 11, 15], "target": 9},
            "why": "Hash map stores seen numbers for O(1) complement lookup.",
        }
    )
    stub = _StubProvider([broken_code, fixed_code])
    service = PlaygroundProblemService()
    with patch("backend.app.services.playground_problem_service.get_llm_provider", return_value=stub):
        res = service.generate(ProblemTraceRequest(statement="Two Sum", sampleInput="nums=[2,7,11,15], target=9"))

    assert res.status == "ok"
    assert res.trace_steps is not None and len(res.trace_steps) >= 3
    assert len(stub.calls) == 2
    assert "Your previous code raised:" in stub.calls[1][1]

    # Now test falling through both code-first attempts into Strategy 3 (LLM-trace + repair)
    PlaygroundProblemService.clear_cache()
    failing_trace_fixture = (
        Path(__file__).resolve().parent / "fixtures" / "two_sum_failing_payload.json"
    ).read_text(encoding="utf-8")
    stub_fallback = _StubProvider(["not json", "still bad", failing_trace_fixture])
    with patch("backend.app.services.playground_problem_service.get_llm_provider", return_value=stub_fallback):
        res2 = service.generate(ProblemTraceRequest(statement="Two Sum fallback", sampleInput="nums=[2,7], target=9"))

    assert res2.status == "ok"
    assert res2.trace is not None
    assert len(res2.trace["steps"]) == 4
    assert len(stub_fallback.calls) == 3


def test_problem_mode_code_first_five_canonical_problems():
    service = PlaygroundProblemService()
    cases = [
        (
            "Two Sum",
            "nums=[2,7,11,15], target=9",
            {
                "title": "Two Sum",
                "pattern": "hashmap",
                "language": "python",
                "functionName": "two_sum",
                "solutionCode": (
                    "def two_sum(nums, target):\n"
                    "    seen = {}\n"
                    "    for i, x in enumerate(nums):\n"
                    "        need = target - x\n"
                    "        if need in seen:\n"
                    "            return [seen[need], i]\n"
                    "        seen[x] = i\n"
                    "    return []\n"
                ),
                "sampleInput": {"nums": [2, 7, 11, 15], "target": 9},
                "why": "Hash map lookup.",
            },
        ),
        (
            "Valid Parentheses",
            "s='({[]})'",
            {
                "title": "Valid Parentheses",
                "pattern": "recursion",
                "language": "python",
                "functionName": "is_valid",
                "solutionCode": (
                    "def is_valid(s):\n"
                    "    stack = []\n"
                    "    pairs = {')': '(', ']': '[', '}': '{'}\n"
                    "    for ch in s:\n"
                    "        if ch in pairs:\n"
                    "            if not stack or stack.pop() != pairs[ch]:\n"
                    "                return False\n"
                    "        else:\n"
                    "            stack.append(ch)\n"
                    "    return len(stack) == 0\n"
                ),
                "sampleInput": {"s": "({[]})"},
                "why": "Stack matches opening and closing brackets.",
            },
        ),
        (
            "Binary Tree Level Order Traversal",
            "root=[3,9,20,None,None,15,7]",
            {
                "title": "Binary Tree Level Order",
                "pattern": "queue_bfs",
                "language": "python",
                "functionName": "level_order",
                "solutionCode": (
                    "from collections import deque\n"
                    "class TreeNode:\n"
                    "    def __init__(self, val=0, left=None, right=None):\n"
                    "        self.val = val\n"
                    "        self.left = left\n"
                    "        self.right = right\n"
                    "def level_order(vals):\n"
                    "    nodes = [TreeNode(v) if v is not None else None for v in vals]\n"
                    "    for i, n in enumerate(nodes):\n"
                    "        if n:\n"
                    "            if 2*i+1 < len(nodes): n.left = nodes[2*i+1]\n"
                    "            if 2*i+2 < len(nodes): n.right = nodes[2*i+2]\n"
                    "    root = nodes[0] if nodes else None\n"
                    "    if not root: return []\n"
                    "    q = deque([root])\n"
                    "    res = []\n"
                    "    while q:\n"
                    "        level = []\n"
                    "        for _ in range(len(q)):\n"
                    "            node = q.popleft()\n"
                    "            level.append(node.val)\n"
                    "            if node.left: q.append(node.left)\n"
                    "            if node.right: q.append(node.right)\n"
                    "        res.append(level)\n"
                    "    return res\n"
                ),
                "sampleInput": {"vals": [3, 9, 20, None, None, 15, 7]},
                "why": "Queue processes nodes level by level.",
            },
        ),
        (
            "Number of Islands",
            "grid=[['1','1','0'],['1','0','0'],['0','0','1']]",
            {
                "title": "Number of Islands",
                "pattern": "matrix",
                "language": "python",
                "functionName": "num_islands",
                "solutionCode": (
                    "def num_islands(grid):\n"
                    "    rows, cols = len(grid), len(grid[0])\n"
                    "    count = 0\n"
                    "    def dfs(r, c):\n"
                    "        if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != '1':\n"
                    "            return\n"
                    "        grid[r][c] = '0'\n"
                    "        dfs(r+1, c); dfs(r-1, c); dfs(r, c+1); dfs(r, c-1)\n"
                    "    for r in range(rows):\n"
                    "        for c in range(cols):\n"
                    "            if grid[r][c] == '1':\n"
                    "                count += 1\n"
                    "                dfs(r, c)\n"
                    "    return count\n"
                ),
                "sampleInput": {"grid": [["1", "1", "0"], ["1", "0", "0"], ["0", "0", "1"]]},
                "why": "Matrix DFS floods each connected land component.",
            },
        ),
        (
            "Climbing Stairs",
            "n=5",
            {
                "title": "Climbing Stairs",
                "pattern": "array_pointers",
                "language": "python",
                "functionName": "climb_stairs",
                "solutionCode": (
                    "def climb_stairs(n):\n"
                    "    dp = [1] * (n + 1)\n"
                    "    for i in range(2, n + 1):\n"
                    "        dp[i] = dp[i - 1] + dp[i - 2]\n"
                    "    return dp[n]\n"
                ),
                "sampleInput": {"n": 5},
                "why": "Bottom-up DP array builds ways from base cases.",
            },
        ),
    ]

    for statement, sample_input, payload_obj in cases:
        PlaygroundProblemService.clear_cache()
        stub = _StubProvider([json.dumps(payload_obj)])
        with patch("backend.app.services.playground_problem_service.get_llm_provider", return_value=stub):
            res = service.generate(ProblemTraceRequest(statement=statement, sampleInput=sample_input))
        assert res.status == "ok", f"{statement} failed: {res.error}"
        assert res.trace_steps is not None and len(res.trace_steps) >= 3, f"{statement} had too few steps"
