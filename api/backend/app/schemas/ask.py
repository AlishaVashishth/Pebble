"""Pydantic schemas for POST /ask endpoint."""

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field

from backend.app.schemas.lesson import Lesson
from backend.app.schemas.video import CreateVideoJobRequest


class AskRequest(BaseModel):
    """Payload for POST /ask."""

    text: str = Field(
        ...,
        min_length=1,
        max_length=5000,
        description="Query text: problem name, number, DSA concept, or pasted code",
    )
    programming_language: Literal["python", "java", "cpp"] = Field(
        default="python",
        description="Target programming language (python, java, cpp)",
    )
    #: Optional persisted context from a previous assistant message. Used to
    #: resolve contextual video-generation follow-ups ("Generate video").
    previous_context: Optional[Dict[str, Any]] = Field(
        default=None,
        description="Previous assistant message meta carrying lesson/video_request",
    )

    model_config = ConfigDict(extra="ignore")


class ProblemInfo(BaseModel):
    """Problem metadata."""

    id: int
    slug: str
    title: str
    source_url: Optional[str] = None


class SolutionInfo(BaseModel):
    """Code solution metadata and validation status."""

    language: str
    code: str
    validated: bool


class CandidateInfo(BaseModel):
    """Potential problem candidate for ambiguous queries."""

    id: int
    slug: str
    title: str


class AskResponse(BaseModel):
    """Response structure for POST /ask."""

    status: Literal["found", "no_solution", "clarify", "concept", "out_of_scope", "chitchat"]
    message: str
    problem: Optional[ProblemInfo] = None
    solution: Optional[SolutionInfo] = None
    available_languages: List[str] = Field(default_factory=list)
    candidates: Optional[List[CandidateInfo]] = None
    can_generate: bool
    video_request: Optional[CreateVideoJobRequest] = None
    video_payload: Optional[Dict[str, Any]] = None
    video_job_id: Optional[str] = None
    video_status: Optional[str] = None
    video_url: Optional[str] = None
    #: True when a video may be generated but only after the learner confirms.
    #: No job exists yet while this is True.
    video_confirmation_required: bool = False
    video_prompt: Optional[str] = None
    lesson: Optional[Lesson] = None
    lesson_status: Optional[Literal["generated", "failed", "disabled"]] = None
    lesson_error: Optional[str] = None
