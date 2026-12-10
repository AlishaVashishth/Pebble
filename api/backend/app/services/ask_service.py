"""Service handling DSA problem queries, concept evaluation, and solution retrieval."""

import logging
import re
from typing import Optional, Tuple
from fastapi import BackgroundTasks, HTTPException
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.core.code_detection import detect_pasted_code, detect_underlying_algorithm
from backend.app.core.dsa_keywords import contains_dsa_keyword, has_prompt_injection
from backend.app.models.ask_history import AskHistory
from backend.app.models.user import User
from backend.app.repositories.video_repository import VideoRepository
from backend.app.schemas.ask import (
    AskResponse,
    CandidateInfo,
    ProblemInfo,
    SolutionInfo,
)
from backend.app.schemas.video import CreateVideoJobRequest
from backend.app.services.cache_service import CacheService
from backend.app.services.intent_service import IntentService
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


def _map_intent(raw_intent: str) -> str:
    """Map intent_service output names to ask_service flow categories."""
    s = (raw_intent or "").strip().lower()
    if s in (
        "repo_question",
        "repo question",
        "described_problem",
        "described problem",
        "dsa_problem",
    ):
        return "dsa_problem"
    if s in ("topic_request", "topic request", "algorithm_concept"):
        return "algorithm_concept"
    if s in ("out_of_scope", "out of scope", "off_topic"):
        return "off_topic"
    return s


class AskService:
    """Service handling /ask queries and optional history persistence."""

    def __init__(
        self,
        problem_service: Optional[ProblemService] = None,
        intent_service: Optional[IntentService] = None,
    ):
        self.problem_service = problem_service or ProblemService()
        self.intent_service = intent_service or IntentService()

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
    ) -> Tuple[Optional[str], Optional[str], Optional[str], Optional[str]]:
        """Check for existing completed video or asynchronously trigger generation.

        Returns:
            Tuple[video_job_id, video_status, video_url, error_message]
        """
        if not v_req:
            return None, None, None, None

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
                    return str(existing.video_job_id), "completed", existing.video_url, None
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
                return job_resp.id, v_status, job_resp.video_url, None
            except Exception as e:
                logger.warning("Asynchronous video job initiation failed: %s", e)
                if isinstance(e, HTTPException):
                    detail = e.detail
                    if isinstance(detail, dict):
                        reason = str(detail.get("message") or detail.get("detail") or "Video generation could not be started.")
                    else:
                        reason = str(detail) if detail else "Video generation could not be started."
                else:
                    reason = "Video generation could not be started right now. Please try again later."
                return None, "failed", None, reason

        return None, None, None, None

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
        if response.can_generate and response.video_request:
            v_job_id, v_status, v_url, v_error = self._resolve_video_job(
                db=db,
                v_req=response.video_request,
                user=user,
                background_tasks=background_tasks,
            )
            response.video_job_id = v_job_id
            response.video_status = v_status
            response.video_url = v_url
            if v_error:
                response.message = f"{response.message}\n\nNote: Video generation could not be started ({v_error})."

        self._safe_save_history(db, user, text, response.status, problem_id_int, programming_language)
        return response

    def ask(
        self,
        db: Session,
        text: str,
        programming_language: str = "python",
        user: Optional[User] = None,
        background_tasks: Optional[BackgroundTasks] = None,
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

        # 2. Pasted Code Handling
        has_code, code_content, code_lang, remaining_text = self._extract_code_block(text)
        if has_code and code_content:
            code_content = code_content[:20000]
            target_lang = code_lang if code_lang in ("python", "java", "cpp") else programming_language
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
                    db=db, q=query_candidate, language=target_lang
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
                    programming_language=target_lang,
                    title=prob_resolved.title,
                )
                v_pl = PayloadBuilder.build_payload(
                    problem_id=prob_resolved.id,
                    slug=prob_resolved.slug,
                    title=prob_resolved.title,
                    code=code_content,
                    programming_language=target_lang,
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
                return self._finalize_response(db, user, text, response, prob_resolved.id, target_lang, background_tasks)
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
                intent = _map_intent(classification.intent)

                if intent in ("chitchat", "off_topic"):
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

                if intent == "dsa_problem":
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
                        return self._finalize_response(db, user, text, response, None, effective_lang, background_tasks)

                if intent == "algorithm_concept":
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
                intent = _map_intent(classification.intent)

                if intent in ("chitchat", "off_topic"):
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

                if intent == "dsa_problem" and classification.clean_title:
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

                # algorithm_concept or unresolved dsa_problem
                if intent in ("algorithm_concept", "dsa_problem"):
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

        # Matches DSA keyword: check if it's clarify (fuzzy score in [0.4, 0.75) or weak multi-match)
        clarify_threshold = settings.PROBLEM_FUZZY_CLARIFY_THRESHOLD
        if resolve_result.candidates and (
            resolve_result.candidates[0].score >= clarify_threshold
            or (
                len(resolve_result.candidates) >= 2
                and resolve_result.candidates[0].score >= 0.25
            )
        ):
            top_title = resolve_result.candidates[0].problem.title
            candidates = [
                CandidateInfo(
                    id=c.problem.id,
                    slug=c.problem.slug,
                    title=c.problem.title,
                )
                for c in resolve_result.candidates[:3]
            ]
            clarify_msg = (
                f"Did you mean '{top_title}'? Please clarify or select a candidate."
                if resolve_result.candidates[0].score >= clarify_threshold
                else "Multiple matching problems found. Please clarify your request or select a candidate."
            )
            response = AskResponse(
                status="clarify",
                message=clarify_msg,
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
        return self._finalize_response(db, user, text, response, None, programming_language, background_tasks)
