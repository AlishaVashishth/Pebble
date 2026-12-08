"""Pydantic schemas for AI-generated beginner lessons.

A lesson is the structured teaching content Pebble returns for a learning request
("explain two pointers"), as opposed to a LeetCode solution. Every field is required
so an incomplete provider response is rejected instead of being shown as a lesson.
"""

from typing import Any, List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


def _as_text(value: Any) -> Optional[str]:
    """Render one field as readable text.

    Providers describe a sample input or a step's state as an object or a list
    almost as often as a sentence ({"nums": [2, 7], "target": 9}), and that is
    still a complete lesson. Flattening it keeps the lesson while the frontend
    keeps one plain string per field.
    """
    if value is None:
        return None
    if isinstance(value, str):
        return value
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, (list, tuple)):
        parts = [_as_text(item) for item in value]
        return ", ".join(part for part in parts if part) or None
    if isinstance(value, dict):
        parts = []
        for key, item in value.items():
            text = _as_text(item)
            if text:
                parts.append(f"{key}: {text}")
        return "; ".join(parts) or None
    return str(value)


def _as_prose(value: Any) -> Optional[str]:
    """Like _as_text, but joins a list of paragraphs with spaces, not commas."""
    if isinstance(value, (list, tuple)):
        parts = [_as_text(item) for item in value]
        return " ".join(part for part in parts if part) or None
    return _as_text(value)


LANGUAGE_ALIASES = {
    "py": "python",
    "python3": "python",
    "c++": "cpp",
    "cplusplus": "cpp",
    "c": "cpp",
}


def decode_escaped_newlines(value: Any) -> Any:
    """Turn escaped newline sequences in a code snippet into real line breaks.

    A provider sometimes double-encodes the code string, so JSON decoding leaves a
    literal ``\\n`` in the middle of the snippet and the lesson renders as one long
    line. The decode runs only when the value has no real line break at all, which
    makes it impossible to destroy genuine multi-line code and avoids decoding the
    same text twice.
    """
    if not isinstance(value, str):
        return value
    if "\n" in value or "\r" in value:
        return value
    if "\\n" not in value and "\\r" not in value:
        return value
    return (
        value.replace("\\r\\n", "\n")
        .replace("\\n", "\n")
        .replace("\\r", "\n")
        .replace("\\t", "\t")
    )


class LessonIntroduction(BaseModel):
    """Section 1: what the topic is, why it is used, and what it solves."""

    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    what_is: str = Field(..., min_length=1)
    why_use: str = Field(..., min_length=1)
    problem_it_solves: str = Field(..., min_length=1)

    @field_validator("what_is", "why_use", "problem_it_solves", mode="before")
    @classmethod
    def _prose(cls, value: Any) -> Any:
        return _as_prose(value)


class LessonCodeExample(BaseModel):
    """Section 4: a small commented snippet, not a full problem solution."""

    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    language: str = Field(default="python", min_length=1)
    code: str = Field(..., min_length=1)
    explanation: List[str] = Field(default_factory=list)

    @field_validator("language", mode="before")
    @classmethod
    def _language_name(cls, value: Any) -> Any:
        """Accept py / python3 / c++ and store the canonical name."""
        if not isinstance(value, str):
            return value
        clean = value.strip().lower()
        return LANGUAGE_ALIASES.get(clean, clean)

    @field_validator("explanation", mode="before")
    @classmethod
    def _explanation_as_list(cls, value: Any) -> Any:
        """Providers sometimes send one prose paragraph instead of a list."""
        if value is None:
            return []
        if isinstance(value, str):
            lines = [line.strip() for line in value.splitlines() if line.strip()]
            return lines or [value.strip()]
        return value

    @field_validator("code", mode="before")
    @classmethod
    def _code_lines(cls, value: Any) -> Any:
        """Accept a snippet split into a list of lines, then decode escapes once."""
        if isinstance(value, (list, tuple)):
            value = "\n".join(str(line) for line in value)
        return decode_escaped_newlines(value)


class LessonDryRunStep(BaseModel):
    """One step of the worked example."""

    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    description: str = Field(..., min_length=1)
    state: Optional[str] = None

    @field_validator("description", "state", mode="before")
    @classmethod
    def _text_fields(cls, value: Any) -> Any:
        return _as_text(value)


class LessonDryRun(BaseModel):
    """Section 5: a small sample input traced step by step."""

    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    sample_input: str = Field(..., min_length=1)
    steps: List[LessonDryRunStep] = Field(..., min_length=2)
    result: Optional[str] = None

    @field_validator("sample_input", "result", mode="before")
    @classmethod
    def _text_fields(cls, value: Any) -> Any:
        return _as_text(value)

    @field_validator("steps", mode="before")
    @classmethod
    def _steps_as_objects(cls, value: Any) -> Any:
        """Accept plain strings for steps: they are complete steps, just unlabelled.

        A list with fewer than two real steps is still rejected by min_length, so
        this widens accepted shapes without accepting an incomplete lesson.
        """
        if not isinstance(value, list):
            return value
        return [
            {"description": item} if isinstance(item, str) else item for item in value
        ]


class LessonComplexity(BaseModel):
    """Section 6: time and space complexity in plain language."""

    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    time: str = Field(..., min_length=1)
    space: str = Field(..., min_length=1)
    explanation: str = Field(..., min_length=1)

    @field_validator("time", "space", "explanation", mode="before")
    @classmethod
    def _text_fields(cls, value: Any) -> Any:
        return _as_text(value)


class Lesson(BaseModel):
    """A complete beginner-friendly lesson."""

    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    topic: str = Field(..., min_length=1)
    introduction: LessonIntroduction
    theory: str = Field(..., min_length=1)
    real_life_example: str = Field(..., min_length=1)

    @field_validator("topic", "theory", "real_life_example", mode="before")
    @classmethod
    def _prose(cls, value: Any) -> Any:
        return _as_prose(value)
    code_example: LessonCodeExample
    dry_run: LessonDryRun
    complexity: LessonComplexity

    def video_brief(self, max_length: int = 300) -> str:
        """Compact teaching brief for the video engine.

        The video engine only accepts the documented request fields and narrates
        from ``question.title``, so the lesson's teaching beats are packed into
        that title: what the topic is, a worked example, an analogy and its
        complexity. Parts are added in priority order while they fit the 300
        character limit of the request text field, so a sentence is never cut in
        the middle.
        """
        header = f"Teach {self.topic.strip()}"
        steps = [
            step.description.strip()
            for step in self.dry_run.steps[:2]
            if step.description.strip()
        ]
        parts = [
            self.introduction.what_is.strip(),
            f"Dry run: {'; '.join(steps)}" if steps else "",
            f"Analogy: {self.real_life_example.strip()}",
            f"Complexity: time {self.complexity.time.strip()}, "
            f"space {self.complexity.space.strip()}",
            self.introduction.why_use.strip(),
        ]

        brief = " ".join(header.split())
        for part in parts:
            # Sentences are joined once, so trailing punctuation is removed first
            # instead of producing "...memory..".
            part = " ".join(part.split()).rstrip(" .;:,")
            if not part:
                continue
            candidate = f"{brief}. {part}"
            if len(candidate) > max_length:
                continue
            brief = candidate

        if len(brief) > max_length:
            clipped = brief[:max_length].rstrip()
            last_space = clipped.rfind(" ")
            if last_space > max_length // 2:
                clipped = clipped[:last_space]
            brief = clipped.rstrip(" ,;:-.")
        return brief

    def to_video_payload(self) -> dict:
        """Plain dict form of the lesson (conversation metadata, not engine input)."""
        return self.model_dump()
