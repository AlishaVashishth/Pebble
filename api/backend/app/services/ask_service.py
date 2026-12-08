"""Service handling DSA problem queries, concept evaluation, and solution retrieval."""

import logging
import re
from typing import Any, Dict, Optional, Tuple
from fastapi import BackgroundTasks
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.core.code_detection import detect_pasted_code, detect_underlying_algorithm
from backend.app.core.dsa_keywords import (
    REQUEST_MODE_LEARN,
    classify_request_mode,
    contains_dsa_keyword,
    find_dsa_topic,
    has_prompt_injection,
)
from backend.app.core.video_followup import is_video_followup
from backend.app.models.ask_history import AskHistory
from backend.app.models.user import User
from backend.app.repositories.video_repository import VideoRepository
from backend.app.schemas.ask import (
    AskResponse,
    CandidateInfo,
    ProblemInfo,
    SolutionInfo,
)
from backend.app.schemas.lesson import Lesson
from backend.app.schemas.video import CreateVideoJobRequest
from backend.app.services.cache_service import CacheService
from backend.app.services.intent_service import IntentService
from backend.app.services.lesson_service import LessonService
from backend.app.services.payload_builder import PayloadBuilder
from backend.app.services.problem_service import ProblemService
from backend.app.services.video_service import VideoService

logger = logging.getLogger(__name__)

OUT_OF_SCOPE_MESSAGE = (
    "Sorry, I can only help with data structures and algorithms. "
    "Try a LeetCode number, a problem name, a topic like arrays, trees or graphs, or paste your own code."
)
CONCEPT_MESSAGE = "Pebble will generate the explanation from your description."
USER_CODE_MESSAGE = "Pebble will explain the algorithm behind your code."

#: How a concept response relates to lesson generation.
LESSON_GENERATED_STATUS = "generated"
LESSON_FAILED_STATUS = "failed"
LESSON_DISABLED_STATUS = "disabled"
LESSON_FAILURE_MESSAGE = (
    "Pebble could not finish that lesson right now. Please try again in a moment."
)


class AskService:
    """Service handling /ask queries and optional history persistence."""

    def __init__(
        self,
        problem_service: Optional[ProblemService] = None,
        intent_service: Optional[IntentService] = None,
        lesson_service: Optional[LessonService] = None,
    ):
        self.problem_service = problem_service or ProblemService()
        self.intent_service = intent_service or IntentService()
        self.lesson_service = lesson_service or LessonService()

    def _extract_code_block(self, text: str) -> Tuple[bool, Optional[str], Optional[str], str]:
        """Detect and extract fenced or pasted code blocks."""
        return detect_pasted_code(text)

    def _extract_problem_query(self, text: str) -> Optional[str]:
        """Extract candidate problem query from conversational text."""
        raw = text.strip()
        if not raw:
            return None

        # Check LeetCode URL
        url_match = re.search(r"https?://(?:www\.)?leetcode\.com/problems/([^/?#\s]+)", raw, re.IGNORECASE)
        if url_match:
            return url_match.group(0)

        # Check explicit problem number pattern like "problem 1", "leetcode 1", "#1"
        num_match = re.search(r"\b(?:problem|leetcode|question|lc|#)\s*#?\s*(\d+)\b", raw, re.IGNORECASE)
        if num_match:
            return num_match.group(1)

        # Check if text is just an integer
        if raw.isdigit():
            return raw

        # Strip common prompt phrases
        cleaned = re.sub(
            r"\b(?:solve|explain|solution(?:\s+for)?|can\s+you\s+solve|how\s+to\s+solve|code\s+for|in\s+[a-zA-Z0-9#+]+)\b",
            "",
            raw,
            flags=re.IGNORECASE,
        ).strip()

        if cleaned.isdigit():
            return cleaned

        return cleaned if cleaned else raw

    def _format_language(self, lang: str) -> str:
        """Format language name for user messages."""
        if lang.lower() in ("cpp", "c++"):
            return "C++"
        return lang.capitalize()

    def _save_history(
        self,
        db: Session,
        user: Optional[User],
        text: str,
        status: str,
        problem_id_int: Optional[int],
        programming_language: Optional[str],
    ) -> None:
        """Record an ask_history entry. Failures are caught and logged."""
        if not user or status == "out_of_scope":
            return

        resolved_problem_uuid = None
        if problem_id_int is not None:
            try:
                prob = self.problem_service.problem_repo.get_by_external_id(db, str(problem_id_int))
                if prob:
                    resolved_problem_uuid = prob.id
            except Exception as e:
                logger.error("Failed to lookup problem for history: %s", type(e).__name__)

        try:
            history_entry = AskHistory(
                user_id=user.id,
                text=text,
                status=status,
                problem_id=resolved_problem_uuid,
                programming_language=programming_language,
            )
            db.add(history_entry)
            db.commit()
        except Exception as e:
            try:
                db.rollback()
            except Exception:
                pass
            logger.error("Failed to record ask history: %s", type(e).__name__)

    def _safe_save_history(
        self,
        db: Session,
        user: Optional[User],
        text: str,
        status: str,
        problem_id_int: Optional[int],
        programming_language: Optional[str],
    ) -> None:
        """Wrapper ensuring history recording never raises exceptions."""
        try:
            self._save_history(db, user, text, status, problem_id_int, programming_language)
        except Exception as e:
            logger.error("Failed to record ask history: %s", type(e).__name__)

    def _resolve_video_job(
        self,
        db: Session,
        v_req: Optional[CreateVideoJobRequest],
        user: Optional[User],
        background_tasks: Optional[BackgroundTasks],
    ) -> Tuple[Optional[str], Optional[str], Optional[str]]:
        """Check for existing completed video or asynchronously trigger generation.

        Returns:
            Tuple[video_job_id, video_status, video_url]
        """
        if not v_req:
            return None, None, None

        # 1. Check if video already exists in cache/DB
        try:
            cache_key = CacheService.compute_cache_key(
                problem_id=v_req.problem_id,
                text=v_req.text if not v_req.problem_id else None,
                programming_language=v_req.programming_language,
                user_code=v_req.user_code.strip() if v_req.user_code else None,
                is_user_code=bool(v_req.user_code and v_req.user_code.strip()),
            )
            video_repo = VideoRepository()
            existing = video_repo.get_completed_video_by_cache_key(db, cache_key)
            if existing and existing.video_url:
                video_service = VideoService()
                if video_service._verify_video_url_live(existing.video_url):
                    return str(existing.video_job_id), "completed", existing.video_url
        except Exception as e:
            logger.warning("Error checking existing video cache: %s", e)

        # 2. Trigger asynchronous generation if user is authenticated and background_tasks available
        if user and background_tasks is not None:
            try:
                video_service = VideoService()
                job_resp = video_service.create_video_job(
                    db=db,
                    user=user,
                    req=v_req,
                    background_tasks=background_tasks,
                )
                v_status = "completed" if job_resp.status == "completed" else "processing"
                return job_resp.id, v_status, job_resp.video_url
            except Exception as e:
                logger.warning("Asynchronous video job initiation failed: %s", e)
                return None, None, None

        return None, None, None

    def _attach_lesson(
        self,
        response: AskResponse,
        topic: str,
        text: str,
        programming_language: str,
    ) -> AskResponse:
        """Attach a generated lesson to a concept response, or record why not.

        A learning request becomes a real lesson through the configured LLM provider.
        With no provider configured the concept response is left exactly as before, and
        a failed generation says so instead of being presented as a finished lesson.

        A failed lesson also stops the video: building an animation from the bare
        request text cannot teach the lesson that was asked for, and a generic video
        shown next to a lesson error reads as a success that did not happen.
        """
        if not self.lesson_service.is_available():
            response.lesson_status = LESSON_DISABLED_STATUS
            return response

        lesson = self.lesson_service.generate(
            topic=topic,
            text=text,
            programming_language=programming_language,
        )
        if lesson is None:
            logger.warning(
                "Lesson generation failed for %r; no video will be started",
                topic[:80],
            )
            response.lesson_status = LESSON_FAILED_STATUS
            response.lesson_error = LESSON_FAILURE_MESSAGE
            response.message = (
                f"Pebble could not prepare a lesson on {topic.strip()[:60]} right now. "
                "Please try again in a moment."
            )
            response.can_generate = False
            response.video_request = None
            response.video_payload = None
            return response

        brief = lesson.video_brief()
        language = lesson.code_example.language or programming_language
        response.lesson = lesson
        response.lesson_status = LESSON_GENERATED_STATUS
        response.message = f"Here is a beginner-friendly lesson on {lesson.topic}."
        # The video is built from the lesson, not from the raw sentence, so it can
        # teach the concept, the analogy and the worked steps. Within the existing
        # engine contract the only free-text channel is question.title, so the
        # lesson brief is packed into it (<= 300 chars, no solution code).
        response.video_request = CreateVideoJobRequest(text=brief, programming_language=language)
        response.video_payload = PayloadBuilder.build_payload(
            text=brief, programming_language=language
        )
        # Writing the lesson must not start a video. The job is created only when
        # the learner confirms, from the video_request kept in this response.
        response.can_generate = True
        response.video_confirmation_required = True
        response.video_prompt = (
            f"Would you like me to generate an animated video explaining {lesson.topic}?"
        )
        return response

    def _finalize_response(
        self,
        db: Session,
        user: Optional[User],
        text: str,
        response: AskResponse,
        problem_id_int: Optional[int],
        programming_language: Optional[str],
        background_tasks: Optional[BackgroundTasks] = None,
    ) -> AskResponse:
        """Enrich response with asynchronous or cached video job details and record history."""
        if (
            response.can_generate
            and response.video_request
            and not response.video_confirmation_required
        ):
            v_job_id, v_status, v_url = self._resolve_video_job(
                db=db,
                v_req=response.video_request,
                user=user,
                background_tasks=background_tasks,
            )
            response.video_job_id = v_job_id
            response.video_status = v_status
            response.video_url = v_url

        self._safe_save_history(db, user, text, response.status, problem_id_int, programming_language)
        return response

    def ask(
        self,
        db: Session,
        text: str,
        programming_language: str = "python",
        user: Optional[User] = None,
        background_tasks: Optional[BackgroundTasks] = None,
        previous_context: Optional[Dict[str, Any]] = None,
    ) -> AskResponse:
        """Process an /ask query conforming to status specification.

        Persists to ask_history for valid statuses without raising on DB failure.
        """
        # 1. Prompt Injection rejection (immediate out_of_scope, no lookup)
        if has_prompt_injection(text):
            return AskResponse(
                status="out_of_scope",
                message=OUT_OF_SCOPE_MESSAGE,
                available_languages=[],
                can_generate=False,
            )

        # 1b. Contextual video-generation follow-up ("Generate video", ...).
        # These refer to a lesson already produced in the conversation and must
        # NOT go through DSA topic detection or the out-of-scope classifier.
        if is_video_followup(text):
            ctx = previous_context if isinstance(previous_context, dict) else None
            lesson = None
            if ctx is not None:
                raw_lesson = ctx.get("lesson")
                if isinstance(raw_lesson, dict):
                    try:
                        lesson = Lesson.model_validate(raw_lesson)
                    except Exception:
                        lesson = None
                elif raw_lesson is not None:
                    lesson = raw_lesson

            topic = None
            if ctx is not None:
                topic = ctx.get("topic")
            if not topic and lesson is not None:
                topic = getattr(lesson, "topic", None)
            if not topic:
                topic = "this topic"

            lang = programming_language
            if ctx is not None and ctx.get("programming_language"):
                lang = ctx.get("programming_language")

            v_req_raw = ctx.get("video_request") if ctx is not None else None
            v_req: Optional[CreateVideoJobRequest] = None
            if isinstance(v_req_raw, CreateVideoJobRequest):
                v_req = v_req_raw
            elif isinstance(v_req_raw, dict):
                try:
                    v_req = CreateVideoJobRequest.model_validate(v_req_raw)
                except Exception:
                    v_req = None

            if v_req is not None:
                # Reuse the lesson's programming language if the request omits it.
                if not v_req.programming_language:
                    v_req.programming_language = lang
                brief = v_req.text
                if v_req.problem_id is not None:
                    payload = PayloadBuilder.build_payload(
                        problem_id=v_req.problem_id,
                        slug=None,
                        title=v_req.title,
                        code=v_req.user_code,
                        programming_language=v_req.programming_language,
                        validated=None,
                        text=brief,
                    )
                else:
                    payload = PayloadBuilder.build_payload(
                        text=brief,
                        programming_language=v_req.programming_language,
                    )
                response = AskResponse(
                    status="concept",
                    message=f"Generating an animated video explaining {topic}.",
                    available_languages=[],
                    can_generate=True,
                    video_request=v_req,
                    video_payload=payload,
                    lesson=lesson,
                    lesson_status="generated" if lesson is not None else None,
                    video_confirmation_required=False,
                    video_prompt=None,
                )
                return self._finalize_response(
                    db, user, text, response, None, lang, background_tasks
                )

            # Lesson exists but no valid video request -> clear error.
            if lesson is not None:
                response = AskResponse(
                    status="concept",
                    message=(
                        "I couldn't generate a video for this lesson because no "
                        "video request is available. Please regenerate the lesson."
                    ),
                    available_languages=[],
                    can_generate=False,
                    lesson=lesson,
                    lesson_status="generated",
                )
                self._safe_save_history(db, user, text, response.status, None, lang)
                return response

            # No previous lesson -> ask for a topic (never out_of_scope).
            response = AskResponse(
                status="clarify",
                message="Which topic would you like a video about?",
                available_languages=[],
                can_generate=False,
            )
            self._safe_save_history(db, user, text, response.status, None, lang)
            return response

        # 2. Pasted Code Handling
        has_code, code_content, code_lang, remaining_text = self._extract_code_block(text)
        if has_code and code_content:
            target_lang = code_lang or programming_language
            user_solution = SolutionInfo(
                language=target_lang,
                code=code_content,
                validated=False,
            )

            # Check if a problem resolves from remaining text or query
            prob_resolved = None
            avail_languages = []
            query_candidate = self._extract_problem_query(remaining_text if remaining_text else text)
            if query_candidate:
                resolve_result = self.problem_service.resolve_problem(
                    db=db, q=query_candidate, language=programming_language
                )
                if resolve_result.resolved and resolve_result.problem:
                    prob_resolved = ProblemInfo(
                        id=resolve_result.problem.id,
                        slug=resolve_result.problem.slug,
                        title=resolve_result.problem.title,
                        source_url=resolve_result.problem.source_url,
                    )
                    avail_languages = resolve_result.available_languages

            if prob_resolved:
                v_req = CreateVideoJobRequest(
                    problem_id=prob_resolved.id,
                    user_code=code_content,
                    programming_language=programming_language,
                    title=prob_resolved.title,
                )
                v_pl = PayloadBuilder.build_payload(
                    problem_id=prob_resolved.id,
                    slug=prob_resolved.slug,
                    title=prob_resolved.title,
                    code=code_content,
                    programming_language=programming_language,
                    validated=False,
                )
                response = AskResponse(
                    status="found",
                    message=f"Found problem '{prob_resolved.title}' for your submitted code.",
                    problem=prob_resolved,
                    solution=user_solution,
                    available_languages=avail_languages,
                    can_generate=True,
                    video_request=v_req,
                    video_payload=v_pl,
                )
                return self._finalize_response(db, user, text, response, prob_resolved.id, programming_language, background_tasks)
            else:
                underlying = detect_underlying_algorithm(code_content)
                default_desc = underlying or text
                c_text = (remaining_text.strip() if remaining_text and remaining_text.strip() else default_desc)[:300]
                v_req = CreateVideoJobRequest(
                    text=c_text,
                    user_code=code_content,
                    programming_language=target_lang,
                )
                v_pl = PayloadBuilder.build_payload(
                    text=c_text,
                    code=code_content,
                    programming_language=target_lang,
                    validated=False,
                )
                response = AskResponse(
                    status="concept",
                    message=USER_CODE_MESSAGE,
                    solution=user_solution,
                    available_languages=[],
                    can_generate=True,
                    video_request=v_req,
                    video_payload=v_pl,
                )
                return self._finalize_response(db, user, text, response, None, target_lang, background_tasks)

        # 3. Standard Text Query Processing
        query_candidate = self._extract_problem_query(text)
        query = query_candidate or text.strip()

        # Check if query matches an exact slug directly (e.g. "two sum" -> "two-sum")
        resolve_result = None
        if " " in query:
            slug_candidate = re.sub(r"\s+", "-", query.strip()).lower()
            slug_res = self.problem_service.resolve_problem(
                db=db, q=slug_candidate, language=programming_language
            )
            if slug_res.resolved and slug_res.candidates is None:
                resolve_result = slug_res

        if resolve_result is None:
            resolve_result = self.problem_service.resolve_problem(
                db=db, q=query, language=programming_language
            )

        settings = get_settings()
        intent_enabled = (settings.INTENT_PROVIDER or "off").strip().lower() != "off"

        # Learning-vs-solving guard: a query framed as learning -- "explain two sum",
        # "what is binary search", "teach me sliding window" -- asks for a concept
        # explanation, so it must not be answered with the verified solution of a
        # problem whose slug or number the words happen to match. That includes exact
        # matches ("two sum" -> "two-sum", "binary search" -> "binary-search"), not
        # just weak fuzzy candidates, so the guard applies to every resolved problem.
        # Solving framing ("solve ...", "code for ...", "find the solution") and
        # explicit problem references (a number, a URL, or the words
        # "problem"/"question") are classified as solve requests and skip the guard,
        # which keeps "solve two sum", "LeetCode 1" and "problem 56" on the problem
        # path. Unresolved learning requests are handled by the classifier below and,
        # for queries the classifier cannot help with, by the clarify/concept section.
        if (
            resolve_result.resolved
            and resolve_result.problem
            and classify_request_mode(text) == REQUEST_MODE_LEARN
            and contains_dsa_keyword(text[:300])
        ):
            topic = find_dsa_topic(text)
            label = (topic or query).strip()[:80]
            c_text = text[:300]
            v_req = CreateVideoJobRequest(
                text=c_text,
                programming_language=programming_language,
            )
            v_pl = PayloadBuilder.build_payload(
                text=c_text,
                programming_language=programming_language,
            )
            response = AskResponse(
                status="concept",
                message=f"Pebble will explain {label}.",
                available_languages=[],
                can_generate=True,
                video_request=v_req,
                video_payload=v_pl,
            )
            response = self._attach_lesson(
                response=response,
                topic=label,
                text=text,
                programming_language=programming_language,
            )
            return self._finalize_response(
                db, user, text, response, None, programming_language, background_tasks
            )

        # If problem resolved via fuzzy trigram match (candidates is a list) and INTENT_PROVIDER != "off",
        # do NOT accept it yet: call the intent classifier first.
        if (
            resolve_result.resolved
            and resolve_result.problem
            and resolve_result.candidates is not None
            and intent_enabled
        ):
            classification = self.intent_service.classify(text)
            if classification is not None:
                effective_lang = classification.programming_language or programming_language

                intent = classification.canonical_intent

                if intent in ("chitchat", "out_of_scope"):
                    status_str = "chitchat" if intent == "chitchat" else "out_of_scope"
                    response = AskResponse(
                        status=status_str,
                        message=classification.reply,
                        available_languages=[],
                        can_generate=False,
                    )
                    if status_str != "out_of_scope":
                        self._safe_save_history(db, user, text, status_str, None, effective_lang)
                    return response

                if intent in ("repo_question", "described_problem"):
                    clean_title = classification.clean_title or query
                    clean_res = self.problem_service.resolve_problem(
                        db=db, q=clean_title, language=effective_lang
                    )
                    if not clean_res.resolved and " " in clean_title:
                        clean_res = self.problem_service.resolve_problem(
                            db=db, q=clean_title.replace(" ", "-"), language=effective_lang
                        )

                    # Accept only if it resolves via an exact match or the top candidate score >= 0.6
                    accepted = False
                    if clean_res.resolved and clean_res.problem:
                        if clean_res.candidates is None:
                            accepted = True
                        elif len(clean_res.candidates) > 0 and clean_res.candidates[0].score >= 0.6:
                            accepted = True

                    if accepted:
                        prob_info = ProblemInfo(
                            id=clean_res.problem.id,
                            slug=clean_res.problem.slug,
                            title=clean_res.problem.title,
                            source_url=clean_res.problem.source_url,
                        )
                        v_req = CreateVideoJobRequest(
                            problem_id=clean_res.problem.id,
                            programming_language=effective_lang,
                            title=clean_res.problem.title,
                        )
                        if clean_res.solution:
                            v_pl = PayloadBuilder.build_payload(
                                problem_id=clean_res.problem.id,
                                slug=clean_res.problem.slug,
                                title=clean_res.problem.title,
                                code=clean_res.solution.code,
                                programming_language=effective_lang,
                                validated=clean_res.solution.validated,
                            )
                            response = AskResponse(
                                status="found",
                                message=f"Found verified {self._format_language(clean_res.solution.language)} solution for '{clean_res.problem.title}'.",
                                problem=prob_info,
                                solution=SolutionInfo(
                                    language=clean_res.solution.language,
                                    code=clean_res.solution.code,
                                    validated=True,
                                ),
                                available_languages=clean_res.available_languages,
                                can_generate=True,
                                video_request=v_req,
                                video_payload=v_pl,
                            )
                        else:
                            v_pl = PayloadBuilder.build_payload(
                                problem_id=clean_res.problem.id,
                                slug=clean_res.problem.slug,
                                title=clean_res.problem.title,
                                programming_language=effective_lang,
                            )
                            response = AskResponse(
                                status="no_solution",
                                message=f"No stored {self._format_language(effective_lang)} solution for this problem. Pebble will generate one with the video.",
                                problem=prob_info,
                                solution=None,
                                available_languages=clean_res.available_languages,
                                can_generate=True,
                                video_request=v_req,
                                video_payload=v_pl,
                            )
                        return self._finalize_response(db, user, text, response, prob_info.id, effective_lang, background_tasks)
                    else:
                        c_text = (classification.clean_title or text)[:300]
                        v_req = CreateVideoJobRequest(
                            text=c_text,
                            programming_language=effective_lang,
                        )
                        v_pl = PayloadBuilder.build_payload(
                            text=c_text,
                            programming_language=effective_lang,
                        )
                        response = AskResponse(
                            status="concept",
                            message=classification.reply or CONCEPT_MESSAGE,
                            available_languages=[],
                            can_generate=True,
                            video_request=v_req,
                            video_payload=v_pl,
                        )
                        response = self._attach_lesson(
                            response=response,
                            topic=(classification.clean_title or query),
                            text=text,
                            programming_language=effective_lang,
                        )
                        return self._finalize_response(db, user, text, response, None, effective_lang, background_tasks)

                # topic_request (and user_code, which the deterministic code pre-check
                # normally handles earlier) is an explanation request, not a problem match.
                if intent in ("topic_request", "user_code"):
                    c_text = (classification.clean_title or text)[:300]
                    v_req = CreateVideoJobRequest(
                        text=c_text,
                        programming_language=effective_lang,
                    )
                    v_pl = PayloadBuilder.build_payload(
                        text=c_text,
                        programming_language=effective_lang,
                    )
                    response = AskResponse(
                        status="concept",
                        message=classification.reply or CONCEPT_MESSAGE,
                        available_languages=[],
                        can_generate=True,
                        video_request=v_req,
                        video_payload=v_pl,
                    )
                    response = self._attach_lesson(
                        response=response,
                        topic=(classification.clean_title or query),
                        text=text,
                        programming_language=effective_lang,
                    )
                    return self._finalize_response(db, user, text, response, None, effective_lang, background_tasks)

        # Case A: Problem Resolved (exact matches, classifier failure, or INTENT_PROVIDER == "off")
        if resolve_result.resolved and resolve_result.problem:
            prob_info = ProblemInfo(
                id=resolve_result.problem.id,
                slug=resolve_result.problem.slug,
                title=resolve_result.problem.title,
                source_url=resolve_result.problem.source_url,
            )

            if resolve_result.solution:
                # found: problem resolved and a stored solution exists for the chosen language
                v_req = CreateVideoJobRequest(
                    problem_id=resolve_result.problem.id,
                    programming_language=programming_language,
                    title=resolve_result.problem.title,
                )
                v_pl = PayloadBuilder.build_payload(
                    problem_id=resolve_result.problem.id,
                    slug=resolve_result.problem.slug,
                    title=resolve_result.problem.title,
                    code=resolve_result.solution.code,
                    programming_language=programming_language,
                    validated=resolve_result.solution.validated,
                )
                response = AskResponse(
                    status="found",
                    message=f"Found verified {self._format_language(resolve_result.solution.language)} solution for '{resolve_result.problem.title}'.",
                    problem=prob_info,
                    solution=SolutionInfo(
                        language=resolve_result.solution.language,
                        code=resolve_result.solution.code,
                        validated=True,
                    ),
                    available_languages=resolve_result.available_languages,
                    can_generate=True,
                    video_request=v_req,
                    video_payload=v_pl,
                )
            else:
                # no_solution: problem resolved but not in that language
                lang_disp = self._format_language(programming_language)
                v_req = CreateVideoJobRequest(
                    problem_id=resolve_result.problem.id,
                    programming_language=programming_language,
                    title=resolve_result.problem.title,
                )
                v_pl = PayloadBuilder.build_payload(
                    problem_id=resolve_result.problem.id,
                    slug=resolve_result.problem.slug,
                    title=resolve_result.problem.title,
                    programming_language=programming_language,
                )
                response = AskResponse(
                    status="no_solution",
                    message=f"No stored {lang_disp} solution for this problem. Pebble will generate one with the video.",
                    problem=prob_info,
                    solution=None,
                    available_languages=resolve_result.available_languages,
                    can_generate=True,
                    video_request=v_req,
                    video_payload=v_pl,
                )

            return self._finalize_response(db, user, text, response, prob_info.id, programming_language, background_tasks)

        # 4. LLM Intent Classifier (if enabled)
        if intent_enabled:
            classification = self.intent_service.classify(text)
            if classification is not None:
                effective_lang = classification.programming_language or programming_language

                intent = classification.canonical_intent

                if intent in ("chitchat", "out_of_scope"):
                    status_str = "chitchat" if intent == "chitchat" else "out_of_scope"
                    response = AskResponse(
                        status=status_str,
                        message=classification.reply,
                        available_languages=[],
                        can_generate=False,
                    )
                    if status_str != "out_of_scope":
                        self._safe_save_history(db, user, text, status_str, None, effective_lang)
                    return response

                if intent in ("repo_question", "described_problem") and classification.clean_title:
                    clean_res = self.problem_service.resolve_problem(
                        db=db, q=classification.clean_title, language=effective_lang
                    )
                    if not clean_res.resolved and " " in classification.clean_title:
                        clean_res = self.problem_service.resolve_problem(
                            db=db, q=classification.clean_title.replace(" ", "-"), language=effective_lang
                        )
                    if clean_res.resolved and clean_res.problem:
                        prob_info = ProblemInfo(
                            id=clean_res.problem.id,
                            slug=clean_res.problem.slug,
                            title=clean_res.problem.title,
                            source_url=clean_res.problem.source_url,
                        )
                        v_req = CreateVideoJobRequest(
                            problem_id=clean_res.problem.id,
                            programming_language=effective_lang,
                            title=clean_res.problem.title,
                        )
                        if clean_res.solution:
                            v_pl = PayloadBuilder.build_payload(
                                problem_id=clean_res.problem.id,
                                slug=clean_res.problem.slug,
                                title=clean_res.problem.title,
                                code=clean_res.solution.code,
                                programming_language=effective_lang,
                                validated=clean_res.solution.validated,
                            )
                            response = AskResponse(
                                status="found",
                                message=f"Found verified {self._format_language(clean_res.solution.language)} solution for '{clean_res.problem.title}'.",
                                problem=prob_info,
                                solution=SolutionInfo(
                                    language=clean_res.solution.language,
                                    code=clean_res.solution.code,
                                    validated=True,
                                ),
                                available_languages=clean_res.available_languages,
                                can_generate=True,
                                video_request=v_req,
                                video_payload=v_pl,
                            )
                        else:
                            v_pl = PayloadBuilder.build_payload(
                                problem_id=clean_res.problem.id,
                                slug=clean_res.problem.slug,
                                title=clean_res.problem.title,
                                programming_language=effective_lang,
                            )
                            response = AskResponse(
                                status="no_solution",
                                message=f"No stored {self._format_language(effective_lang)} solution for this problem. Pebble will generate one with the video.",
                                problem=prob_info,
                                solution=None,
                                available_languages=clean_res.available_languages,
                                can_generate=True,
                                video_request=v_req,
                                video_payload=v_pl,
                            )
                        return self._finalize_response(db, user, text, response, prob_info.id, effective_lang, background_tasks)

                # Every remaining canonical intent -- topic_request, user_code, or a
                # repo_question/described_problem whose clean_title did not resolve --
                # becomes a concept explanation. Listing all of them keeps the dispatch
                # exhaustive so a classifier result can never reach the keyword gate.
                if intent in ("topic_request", "user_code", "repo_question", "described_problem"):
                    c_title = (classification.clean_title or text)[:300]
                    v_req = CreateVideoJobRequest(
                        text=c_title,
                        programming_language=effective_lang,
                    )
                    v_pl = PayloadBuilder.build_payload(
                        text=c_title,
                        programming_language=effective_lang,
                    )
                    response = AskResponse(
                        status="concept",
                        message=classification.reply or CONCEPT_MESSAGE,
                        available_languages=[],
                        can_generate=True,
                        video_request=v_req,
                        video_payload=v_pl,
                    )
                    response = self._attach_lesson(
                        response=response,
                        topic=(classification.clean_title or query),
                        text=text,
                        programming_language=effective_lang,
                    )
                    return self._finalize_response(db, user, text, response, None, effective_lang, background_tasks)

        # Case B: Problem NOT Resolved
        # Scope gate: cap text at 300 characters for concept checking
        concept_sample = text[:300]
        if not contains_dsa_keyword(concept_sample):
            return AskResponse(
                status="out_of_scope",
                message=OUT_OF_SCOPE_MESSAGE,
                available_languages=[],
                can_generate=False,
            )

        # Matches DSA keyword: check if it's clarify (several weak matches) or concept.
        # A learning request is never answered with a list of candidate problems: the
        # user asked to understand something, so it falls through to the concept route.
        if (
            resolve_result.candidates
            and len(resolve_result.candidates) >= 2
            and resolve_result.candidates[0].score >= 0.25
            and classify_request_mode(text) != REQUEST_MODE_LEARN
        ):
            candidates = [
                CandidateInfo(
                    id=c.problem.id,
                    slug=c.problem.slug,
                    title=c.problem.title,
                )
                for c in resolve_result.candidates[:3]
            ]
            response = AskResponse(
                status="clarify",
                message="Multiple matching problems found. Please clarify your request or select a candidate.",
                candidates=candidates,
                available_languages=[],
                can_generate=False,
            )
            self._safe_save_history(db, user, text, response.status, None, programming_language)
            return response

        # concept: text resolves to no problem but passes the keyword gate
        c_text = text[:300]
        v_req = CreateVideoJobRequest(
            text=c_text,
            programming_language=programming_language,
        )
        v_pl = PayloadBuilder.build_payload(
            text=c_text,
            programming_language=programming_language,
        )
        response = AskResponse(
            status="concept",
            message=CONCEPT_MESSAGE,
            available_languages=[],
            can_generate=True,
            video_request=v_req,
            video_payload=v_pl,
        )
        response = self._attach_lesson(
            response=response,
            topic=(find_dsa_topic(text) or query),
            text=text,
            programming_language=programming_language,
        )
        return self._finalize_response(db, user, text, response, None, programming_language, background_tasks)
