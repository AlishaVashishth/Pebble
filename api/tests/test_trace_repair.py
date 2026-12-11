import json
import sys
from pathlib import Path

API_DIR = Path(__file__).resolve().parents[1]
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from backend.app.services.playground_problem_service import validate_trace_payload
from backend.app.services.trace_repair import repair_trace_payload

FIXTURE_PATH = Path(__file__).resolve().parent / "fixtures" / "two_sum_failing_payload.json"


def test_two_sum_failing_payload_reproduces_validation_errors():
    payload = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    clean_trace, _why, errors = validate_trace_payload(payload, min_steps=3)
    assert clean_trace is None
    assert "steps[2] must be an object." in errors
    assert "steps[3].events[1].target 'result' is not in structures." in errors


def test_two_sum_failing_payload_becomes_valid_after_repair():
    payload = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    repaired = repair_trace_payload(payload)
    assert repaired["errors"] == []
    assert repaired["trace"] is not None
    assert len(repaired["warnings"]) >= 2

    # Repaired trace passes strict schema validation
    clean_trace, why, errors = validate_trace_payload(
        {"why": repaired["why"], "trace": repaired["trace"]},
        min_steps=3,
    )
    assert errors == []
    assert clean_trace is not None
    assert why is not None
    assert any(s["id"] == "result" and s["type"] == "scalar" for s in clean_trace["structures"])
    assert len(clean_trace["steps"]) == 4


def test_repair_handles_string_step_null_step_nested_list_and_undeclared_targets():
    messy_payload = {
        "trace": {
            "title": "Messy Trace",
            "pattern": "array_pointers",
            "structures": [
                {"id": "nums", "type": "array", "initial": [1, 2, 3]},
            ],
            "steps": [
                None,
                "Initialize left pointer at index 0.",
                [
                    {
                        "narration": "",
                        "codeLine": 0,
                        "events": [
                            {"op": "move_pointer", "target": "arr", "pointer": "L", "index": 0},
                            {"op": "made_up_op", "target": "nums"},
                        ],
                    },
                    {
                        "narration": "Push onto undeclared stack and highlight unknown.",
                        "events": [
                            {"op": "push", "target": "st", "value": 1},
                            {"op": "highlight", "target": "ghost", "indices": [0]},
                        ],
                    },
                ],
            ],
        }
    }

    repaired = repair_trace_payload(messy_payload)
    assert repaired["errors"] == []
    trace = repaired["trace"]
    assert trace is not None
    assert len(trace["steps"]) == 3
    # String step became narration-only
    assert trace["steps"][0]["narration"] == "Initialize left pointer at index 0."
    assert trace["steps"][0]["events"] == []
    # Missing narration was synthesized, invalid codeLine=0 omitted
    assert len(trace["steps"][1]["narration"]) > 0
    assert "codeLine" not in trace["steps"][1]
    # move_pointer on undeclared 'arr' remapped to first array 'nums'
    assert trace["steps"][1]["events"] == [
        {"op": "move_pointer", "target": "nums", "pointer": "L", "index": 0}
    ]
    # push on undeclared 'st' auto-declared stack, highlight on 'ghost' dropped
    assert any(s["id"] == "st" and s["type"] == "stack" for s in trace["structures"])
    assert trace["steps"][2]["events"] == [{"op": "push", "target": "st", "value": 1}]

