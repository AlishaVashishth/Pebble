"""Service handling DSA problem queries, concept evaluation, and solution retrieval."""

import logging
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional, Tuple
from fastapi import BackgroundTasks, HTTPException
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.core.casual_chat import match_casual_rule
from backend.app.core.code_detection import detect_pasted_code, detect_underlying_algorithm
from backend.app.core.dsa_keywords import contains_dsa_keyword, has_prompt_injection
from backend.app.models.ask_history import AskHistory
from backend.app.models.user import User
from backend.app.repositories.conversation_repository import ConversationRepository
from backend.app.repositories.video_repository import VideoRepository
from backend.app.schemas.ask import (
    AskResponse,
    CandidateInfo,
    ProblemInfo,
    SolutionInfo,
)
from backend.app.schemas.video import CreateVideoJobRequest
from backend.app.services.cache_service import CacheService
from backend.app.services.explain_service import ExplainService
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
VIDEO_OFFER_QUESTION = "Do you want me to make a video for this?"
YES_PHRASES = {
    "yes",
    "yeah",
    "yep",
    "sure",
    "please",
    "please do",
    "haan",
    "ha",
    "bana do",
    "kar do",
    "make it",
    "generate",
}
YES_LEAD_WORDS = {"yes", "yeah", "yep", "sure", "haan", "ha"}
VIDEO_ACTION_WORDS = {"make", "want", "need", "generate", "create", "show", "watch", "please"}
NO_PHRASES = {"no", "nope", "nahi", "not now", "skip"}
OFFER_EXPIRY_MINUTES = 30
OFFER_EXPIRY_MESSAGES = 6


def _is_yes_confirmation(text: str) -> bool:
    """Detect short affirmative video confirmations without catching plain questions."""
    raw = (text or "").strip()
    if not raw:
        return False
    norm = re.sub(r"[.!?,]+", " ", raw.lower())
    norm = re.sub(r"\s+", " ", norm).strip()
    if not norm:
        return False
    words = norm.split()
    if len(words) > 10:
        return False
    if any(neg in words for neg in ("no", "nope", "nahi", "not", "skip", "dont", "don't")):
        return False
    if len(words) <= 6 and (norm in YES_PHRASES or words[0] in YES_LEAD_WORDS):
        return True
    if "video" in words and any(act in words for act in VIDEO_ACTION_WORDS):
        if not raw.endswith("?") or words[0] in YES_LEAD_WORDS or "want" in words or "need" in words:
            return True
    return False


def _is_no_rejection(text: str) -> bool:
    """Detect short negative responses to a pending video offer."""
    norm = re.sub(r"[.!?,]+", " ", (text or "").strip().lower())
    norm = re.sub(r"\s+", " ", norm).strip()
    if not norm:
        return False
    words = norm.split()
    if len(words) > 6:
        return False
    return norm in NO_PHRASES or words[0] in {"no", "nope", "nahi", "skip"}


def _looks_like_new_topic_or_problem(text: str) -> bool:
    """Return True if the query introduces a new DSA topic or problem rather than referring back."""
    raw = (text or "").strip()
    if not raw:
        return False
    low = raw.lower()
    # Explicit refer-back phrases are follow-ups, not new topics
    if re.match(
        r"^(?:what\s+is\s+(?:that|this|it)\b|explain\s+(?:that|this|it|more|again|step)\b|tell\s+me\s+more\b)",
        low,
    ):
        return False
    if re.search(
        r"^(?:what\s+is|what's|whats|define|explain|describe|tell\s+me\s+about|teach\s+me(?:\s+about)?|"
        r"how\s+does|how\s+do|how\s+to\s+solve|solve)\s+\S+",
        low,
    ):
        return True
    if re.search(r"\bkya\s+hai\b", low):
        return True
    if re.search(r"\b(?:leetcode|problem|question|lc)\s*#?\s*\d+\b", low) or "leetcode.com/problems/" in low:
        return True
    return False


def _detect_code_language_request(text: str) -> Optional[str]:
    """Detect a request for code in a specific language (e.g. 'i want code in java')."""
    low = (text or "").strip().lower()
    if not low or len(low.split()) > 15:
        return None
    if not re.search(r"\b(?:code|program|implement|implementation|write|show|give|convert)\b", low):
        return None
    m = re.search(r"\b(java|python|py|c\+\+|cpp)\b", low)
    if not m:
        return None
    lang = m.group(1)
    if lang == "py":
        return "python"
    if lang == "c++":
        return "cpp"
    return lang


def _recover_topic_from_history(
    history: List[Dict[str, str]],
    default_lang: str = "python",
) -> Tuple[Optional[str], str, Optional[str]]:
    """Recover (topic_text, language, code) from recent chat history."""
    recovered_lang: Optional[str] = None
    recovered_code: Optional[str] = None
    topic_text: Optional[str] = None

    for item in reversed(history):
        role = (item.get("role") or "").lower()
        content = (item.get("content") or "").strip()
        if not content:
            continue
        if role == "assistant":
            if recovered_code is None:
                has_c, code_c, lang_c, _ = detect_pasted_code(content)
                if has_c and code_c:
                    recovered_code = code_c[:20000]
                    if recovered_lang is None and lang_c in ("python", "java", "cpp"):
                        recovered_lang = lang_c
            continue
        if role != "user":
            continue

        req_lang = _detect_code_language_request(content)
        if req_lang and recovered_lang is None:
            recovered_lang = req_lang
            continue

        if match_casual_rule(content) is not None or _is_yes_confirmation(content) or _is_no_rejection(content):
            continue

        has_c, code_c, lang_c, rem = detect_pasted_code(content)
        if has_c and code_c:
            if recovered_code is None:
                recovered_code = code_c[:20000]
            if recovered_lang is None and lang_c in ("python", "java", "cpp"):
                recovered_lang = lang_c
            topic_text = (rem.strip() if rem and rem.strip() else None) or detect_underlying_algorithm(code_c) or "Algorithm explanation"
            break

        topic_text = content
        break

    return topic_text, (recovered_lang or default_lang), recovered_code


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
        explain_service: Optional[ExplainService] = None,
    ):
        self.problem_service = problem_service or ProblemService()
        self.intent_service = intent_service or IntentService()
        self.explain_service = explain_service or ExplainService()

    def _get_pending_offer_dict(
        self,
        db: Session,
        user: Optional[User],
        conversation_id: Optional[uuid.UUID],
    ) -> Optional[dict]:
        """Safely fetch pending_video_offer dict for an owned conversation."""
        if not conversation_id or not user:
            return None
        try:
            return ConversationRepository.get_pending_offer(db, conversation_id, user.id)
        except Exception as e:
            logger.warning("Pending offer check failed: %s: %s", type(e).__name__, e)
            return None

    def _has_pending_offer(
        self,
        db: Session,
        user: Optional[User],
        conversation_id: Optional[uuid.UUID],
    ) -> bool:
        """Safely check whether an owned conversation has an active pending video offer."""
        return self._get_pending_offer_dict(db, user, conversation_id) is not None

    def _load_chat_history(
        self,
        db: Session,
        user: Optional[User],
        conversation_id: Optional[uuid.UUID],
        current_text: str,
    ) -> List[Dict[str, str]]:
        """Load up to 8 recent messages (role + content, 600 chars each, 3500 total) if owned by user."""
        if not conversation_id or not user:
            return []
        try:
            conv = ConversationRepository.get_by_id(db, conversation_id, user.id)
        except Exception:
            return []
        if not conv or not conv.messages:
            return []

        msgs = list(conv.messages)
        if (
            msgs
            and msgs[-1].role.lower() == "user"
            and (msgs[-1].content or "").strip() == (current_text or "").strip()
        ):
            msgs = msgs[:-1]

        recent = msgs[-8:]
        selected: List[Dict[str, str]] = []
        total_chars = 0
        for msg in reversed(recent):
            snippet = (msg.content or "")[:600]
            if total_chars + len(snippet) > 3500 and selected:
                break
            selected.append({"role": msg.role, "content": snippet})
            total_chars += len(snippet)
        selected.reverse()
        return selected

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

    def _offer_video(
        self,
        db: Session,
        user: Optional[User],
        conversation_id: Optional[uuid.UUID],
        response: AskResponse,
        v_req: CreateVideoJobRequest,
    ) -> AskResponse:
        """Append the standard video offer question and persist pending_video_offer."""
        if v_req.user_code:
            v_req = v_req.model_copy(update={"user_code": v_req.user_code[:20000]})
        msg = (response.message or "").rstrip()
        if not msg.endswith(VIDEO_OFFER_QUESTION):
            response.message = f"{msg}\n\n{VIDEO_OFFER_QUESTION}" if msg else VIDEO_OFFER_QUESTION
        response.can_generate = True
        response.video_request = v_req
        response.video_job_id = None
        response.video_status = None
        response.video_url = None

        if conversation_id and user:
            try:
                ConversationRepository.set_pending_offer(
                    db,
                    conversation_id,
                    user.id,
                    {"video_request": v_req.model_dump(mode="json")},
                )
            except Exception as e:
                logger.warning("Failed to save pending video offer: %s: %s", type(e).__name__, e)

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
        conversation_id: Optional[uuid.UUID] = None,
        history: Optional[List[Dict[str, str]]] = None,
    ) -> AskResponse:
        """Explain first, save pending video offer, and return without starting a video job."""
        if response.can_generate and response.video_request:
            v_req = response.video_request
            if v_req.user_code:
                v_req = v_req.model_copy(update={"user_code": v_req.user_code[:20000]})
                response.video_request = v_req

            topic_title = (
                (response.problem.title if response.problem else None)
                or v_req.title
                or v_req.text
                or text[:300]
            )
            code_for_explain = (
                (response.solution.code if response.solution else None)
                or v_req.user_code
            )
            explanation = self.explain_service.explain_topic_or_code(
                title=topic_title,
                code=code_for_explain,
                programming_language=v_req.programming_language,
                history=history,
                is_user_code=bool(v_req.user_code),
            )
            if explanation:
                response.message = explanation

            self._offer_video(db, user, conversation_id, response, v_req)

        self._safe_save_history(db, user, text, response.status, problem_id_int, programming_language)
        return response

    def _handle_pending_offer(
        self,
        db: Session,
        user: Optional[User],
        conversation_id: Optional[uuid.UUID],
        text: str,
        background_tasks: Optional[BackgroundTasks],
    ) -> Optional[AskResponse]:
        """Check for an active pending video offer and handle short yes/no confirmations."""
        if not conversation_id or not user:
            return None
        try:
            conv = ConversationRepository.get_by_id(db, conversation_id, user.id)
        except Exception:
            return None
        if not conv or not conv.pending_video_offer:
            return None

        offer = conv.pending_video_offer
        msgs = list(conv.messages) if conv.messages else []
        current_count = len(msgs)
        if (
            msgs
            and msgs[-1].role.lower() == "user"
            and (msgs[-1].content or "").strip() == (text or "").strip()
        ):
            current_count -= 1

        # Expiry check: 30 minutes or 6 messages
        expired = False
        created_raw = offer.get("created_at")
        if isinstance(created_raw, str):
            try:
                created_dt = datetime.fromisoformat(created_raw)
                if created_dt.tzinfo is None:
                    created_dt = created_dt.replace(tzinfo=timezone.utc)
                if datetime.now(timezone.utc) - created_dt > timedelta(minutes=OFFER_EXPIRY_MINUTES):
                    expired = True
            except ValueError:
                expired = True
        else:
            expired = True

        offer_msg_count = offer.get("message_count", 0)
        if isinstance(offer_msg_count, int) and (current_count - offer_msg_count) > OFFER_EXPIRY_MESSAGES:
            expired = True

        if expired:
            ConversationRepository.clear_pending_offer(db, conversation_id, user.id)
            return None

        if _is_yes_confirmation(text):
            ConversationRepository.clear_pending_offer(db, conversation_id, user.id)
            try:
                v_req = CreateVideoJobRequest.model_validate(offer.get("video_request") or {})
            except Exception:
                return None

            v_job_id, v_status, v_url, v_error = self._resolve_video_job(
                db=db,
                v_req=v_req,
                user=user,
                background_tasks=background_tasks,
            )
            status_val = "found" if v_req.problem_id is not None else "concept"
            if v_status == "completed" and v_url:
                msg = "Here is your animation video!"
            elif v_error:
                msg = f"Video generation could not be started ({v_error})."
            else:
                msg = "Great, making your video now!"

            resp = AskResponse(
                status=status_val,
                message=msg,
                available_languages=[],
                can_generate=True,
                video_request=v_req,
                video_job_id=v_job_id,
                video_status=v_status,
                video_url=v_url,
            )
            self._safe_save_history(db, user, text, resp.status, v_req.problem_id, v_req.programming_language)
            return resp

        if _is_no_rejection(text):
            ConversationRepository.clear_pending_offer(db, conversation_id, user.id)
            resp = AskResponse(
                status="chitchat",
                message="No problem! Let me know if you have any other questions or want a video later.",
                available_languages=[],
                can_generate=False,
            )
            self._safe_save_history(db, user, text, "chitchat", None, None)
            return resp

        return None

    def ask(
        self,
        db: Session,
        text: str,
        programming_language: str = "python",
        user: Optional[User] = None,
        background_tasks: Optional[BackgroundTasks] = None,
        conversation_id: Optional[uuid.UUID] = None,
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

        # 1b. Pending video offer confirmation / rejection
        offer_response = self._handle_pending_offer(db, user, conversation_id, text, background_tasks)
        if offer_response is not None:
            logger.debug("AskService.ask branch=pending_offer status=%s", offer_response.status)
            return offer_response

        settings = get_settings()
        provider_name = (settings.INTENT_PROVIDER or "off").strip().lower()
        intent_enabled = provider_name != "off"

        # 1c. Deterministic casual / etiquette rule layer (no LLM, no video job)
        if intent_enabled:
            has_offer = self._has_pending_offer(db, user, conversation_id)
            casual_reply = match_casual_rule(text, has_pending_offer=has_offer)
            if casual_reply is not None:
                logger.debug("AskService.ask branch=casual_rule")
                resp = AskResponse(
                    status="chitchat",
                    message=casual_reply,
                    available_languages=[],
                    can_generate=False,
                )
                self._safe_save_history(db, user, text, "chitchat", None, programming_language)
                return resp

        history = self._load_chat_history(db, user, conversation_id, text)

        # 1d. Video request without a saved pending offer: recover topic & language from history
        if _is_yes_confirmation(text):
            topic_text, rec_lang, rec_code = _recover_topic_from_history(history, programming_language)
            if topic_text or rec_code:
                logger.debug("AskService.ask branch=video_without_offer_recovered")
                v_req = CreateVideoJobRequest(
                    text=(topic_text or "Algorithm explanation")[:300],
                    user_code=rec_code,
                    programming_language=rec_lang,
                )
                v_job_id, v_status, v_url, v_error = self._resolve_video_job(
                    db=db,
                    v_req=v_req,
                    user=user,
                    background_tasks=background_tasks,
                )
                if v_status == "completed" and v_url:
                    msg = "Here is your animation video!"
                elif v_error:
                    msg = f"Video generation could not be started ({v_error})."
                else:
                    msg = "Great, making your video now!"
                resp = AskResponse(
                    status="concept",
                    message=msg,
                    available_languages=[],
                    can_generate=True,
                    video_request=v_req,
                    video_job_id=v_job_id,
                    video_status=v_status,
                    video_url=v_url,
                )
                self._safe_save_history(db, user, text, resp.status, None, rec_lang)
                return resp

            logger.debug("AskService.ask branch=video_without_offer_no_topic")
            resp = AskResponse(
                status="clarify",
                message="Which topic should I make the video for?",
                available_languages=[],
                can_generate=False,
            )
            self._safe_save_history(db, user, text, resp.status, None, programming_language)
            return resp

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
                return self._finalize_response(db, user, text, response, prob_resolved.id, target_lang, background_tasks, conversation_id, history)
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
                return self._finalize_response(db, user, text, response, None, target_lang, background_tasks, conversation_id, history)

        # 2b. History-aware code request / followup / chitchat check BEFORE problem lookup
        is_new_topic = _looks_like_new_topic_or_problem(text)
        if history and intent_enabled and not is_new_topic:
            req_lang = _detect_code_language_request(text)
            if req_lang:
                logger.debug("AskService.ask branch=code_request lang=%s", req_lang)
                reply = self.explain_service.answer_code_request(text, history, req_lang)
                topic_text, _, rec_code = _recover_topic_from_history(history, req_lang)
                existing_offer = self._get_pending_offer_dict(db, user, conversation_id)
                existing_vreq = (existing_offer or {}).get("video_request") or {}
                gen_has_code, gen_code, _, _ = detect_pasted_code(reply or "")
                offer_code = gen_code if (gen_has_code and gen_code) else (existing_vreq.get("user_code") or rec_code)
                v_req = CreateVideoJobRequest(
                    problem_id=existing_vreq.get("problem_id"),
                    text=(existing_vreq.get("text") or topic_text or text)[:300]
                    if existing_vreq.get("problem_id") is None
                    else existing_vreq.get("text"),
                    title=existing_vreq.get("title"),
                    user_code=offer_code,
                    programming_language=req_lang,
                )
                response = AskResponse(
                    status="concept",
                    message=reply or f"Here is a concise {self._format_language(req_lang)} implementation.",
                    available_languages=[],
                    can_generate=True,
                )
                self._offer_video(db, user, conversation_id, response, v_req)
                self._safe_save_history(db, user, text, response.status, existing_vreq.get("problem_id"), req_lang)
                return response

            early_classification = self.intent_service.classify(text, history=history)
            if early_classification is not None:
                early_intent = _map_intent(early_classification.intent)
                effective_lang = early_classification.programming_language or programming_language
                if early_intent == "chitchat" and re.search(
                    r"\b(this|that|it|topic|question|more|deeper|example|step|why|else)\b",
                    text,
                    re.IGNORECASE,
                ):
                    early_intent = "followup"
                if early_intent == "followup":
                    logger.debug("AskService.ask branch=followup")
                    has_offer = self._has_pending_offer(db, user, conversation_id)
                    reply = self.explain_service.answer_followup(
                        text, history, has_pending_offer=has_offer
                    )
                    topic_text, rec_lang, rec_code = _recover_topic_from_history(history, effective_lang)
                    existing_offer = self._get_pending_offer_dict(db, user, conversation_id)
                    existing_vreq = (existing_offer or {}).get("video_request") or {}
                    v_req = CreateVideoJobRequest(
                        problem_id=existing_vreq.get("problem_id"),
                        text=(existing_vreq.get("text") or topic_text or text)[:300]
                        if existing_vreq.get("problem_id") is None
                        else existing_vreq.get("text"),
                        title=existing_vreq.get("title"),
                        user_code=existing_vreq.get("user_code") or rec_code,
                        programming_language=existing_vreq.get("programming_language") or rec_lang,
                    )
                    response = AskResponse(
                        status="concept",
                        message=reply,
                        available_languages=[],
                        can_generate=True,
                    )
                    self._offer_video(db, user, conversation_id, response, v_req)
                    self._safe_save_history(db, user, text, response.status, existing_vreq.get("problem_id"), v_req.programming_language)
                    return response
                if early_intent in ("chitchat", "off_topic"):
                    logger.debug("AskService.ask branch=early_%s", early_intent)
                    status_str = "chitchat" if early_intent == "chitchat" else "out_of_scope"
                    msg = (
                        self.explain_service.answer_casual_or_safe(text, history)
                        if provider_name != "mock"
                        else early_classification.reply
                    )
                    response = AskResponse(
                        status=status_str,
                        message=msg,
                        available_languages=[],
                        can_generate=False,
                    )
                    if status_str != "out_of_scope":
                        self._safe_save_history(db, user, text, status_str, None, effective_lang)
                    return response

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

        # If problem resolved via fuzzy trigram match (candidates is a list) and INTENT_PROVIDER != "off",
        # do NOT accept it yet: call the intent classifier first.
        if (
            resolve_result.resolved
            and resolve_result.problem
            and resolve_result.candidates is not None
            and intent_enabled
        ):
            classification = self.intent_service.classify(text, history=history)
            if classification is not None:
                effective_lang = classification.programming_language or programming_language
                intent = _map_intent(classification.intent)

                if intent in ("chitchat", "off_topic"):
                    status_str = "chitchat" if intent == "chitchat" else "out_of_scope"
                    msg = (
                        self.explain_service.answer_casual_or_safe(text, history)
                        if provider_name != "mock"
                        else classification.reply
                    )
                    response = AskResponse(
                        status=status_str,
                        message=msg,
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
                        return self._finalize_response(db, user, text, response, prob_info.id, effective_lang, background_tasks, conversation_id, history)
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
                        return self._finalize_response(db, user, text, response, None, effective_lang, background_tasks, conversation_id, history)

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
                    return self._finalize_response(db, user, text, response, None, effective_lang, background_tasks, conversation_id, history)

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

            return self._finalize_response(db, user, text, response, prob_info.id, programming_language, background_tasks, conversation_id, history)

        # 4. LLM Intent Classifier (if enabled)
        if intent_enabled:
            classification = self.intent_service.classify(text, history=history)
            if classification is not None:
                effective_lang = classification.programming_language or programming_language
                intent = _map_intent(classification.intent)

                if intent in ("chitchat", "off_topic"):
                    status_str = "chitchat" if intent == "chitchat" else "out_of_scope"
                    msg = (
                        self.explain_service.answer_casual_or_safe(text, history)
                        if provider_name != "mock"
                        else classification.reply
                    )
                    response = AskResponse(
                        status=status_str,
                        message=msg,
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
                        return self._finalize_response(db, user, text, response, prob_info.id, effective_lang, background_tasks, conversation_id, history)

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
                    return self._finalize_response(db, user, text, response, None, effective_lang, background_tasks, conversation_id, history)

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
        return self._finalize_response(db, user, text, response, None, programming_language, background_tasks, conversation_id, history)
