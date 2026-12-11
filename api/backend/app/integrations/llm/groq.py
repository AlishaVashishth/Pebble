"""Groq LLM chat completion provider implementation with model discovery and 403/404 fallback."""

import logging
import os
import time
from typing import Dict, List, Optional, Tuple
import httpx

from backend.app.integrations.llm.base import LLMProvider
from backend.app.integrations.llm.retry import execute_with_retry

logger = logging.getLogger(__name__)

_MODELS_URL = "https://api.groq.com/openai/v1/models"
_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"
_MODELS_CACHE_TTL_SECONDS = 3600

# Cached available models per API key: api_key -> (fetched_at_monotonic, [model_ids])
_models_cache: Dict[str, Tuple[float, List[str]]] = {}

_NON_CHAT_KEYWORDS = ("whisper", "tts", "guard", "embed", "moderation", "safeguard", "distil-whisper")
# Non-reasoning instruct models ranked ahead of reasoning models (faster, deterministic JSON).
_PREFERRED_PREFIXES = (
    "llama-3.3-70b",
    "llama-3.1-70b",
    "llama-3.1-8b",
    "llama3-70b",
    "llama3-8b",
    "gemma2",
    "mixtral",
    "qwen",
    "gpt-oss",
)


def _is_reasoning_model(model_name: str) -> bool:
    lower = model_name.lower()
    return "gpt-oss" in lower or "qwen3" in lower


class GroqRequestError(RuntimeError):
    """Readable error raised when Groq returns a 4xx/5xx error."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.user_message = message


def clear_models_cache() -> None:
    """Clear the cached Groq /v1/models list (used in tests)."""
    _models_cache.clear()


def _extract_groq_error_message(response: httpx.Response) -> str:
    try:
        data = response.json()
        err = data.get("error")
        if isinstance(err, dict) and isinstance(err.get("message"), str):
            return err["message"].strip()
    except Exception:
        pass
    text = (response.text or "").strip()
    return text[:220] if text else f"HTTP {response.status_code}"


def _rank_chat_model(model_id: str) -> Tuple[int, int, str]:
    lower = model_id.lower()
    if any(bad in lower for bad in _NON_CHAT_KEYWORDS):
        return (999, 0, lower)
    for idx, prefix in enumerate(_PREFERRED_PREFIXES):
        if prefix in lower:
            is_larger = 0 if ("70b" in lower or "120b" in lower or "32b" in lower) else 1
            return (idx, is_larger, lower)
    return (len(_PREFERRED_PREFIXES), 1, lower)


def _fetch_available_models(api_key: str, timeout_seconds: float) -> List[str]:
    now = time.monotonic()
    cached = _models_cache.get(api_key)
    if cached and (now - cached[0]) < _MODELS_CACHE_TTL_SECONDS:
        return list(cached[1])

    try:
        with httpx.Client(timeout=min(timeout_seconds, 10.0)) as client:
            resp = client.get(
                _MODELS_URL,
                headers={"Authorization": f"Bearer {api_key}"},
            )
            if resp.status_code >= 400:
                logger.warning("GroqProvider /v1/models returned HTTP %d", resp.status_code)
                return []
            payload = resp.json()
            data = payload.get("data") if isinstance(payload, dict) else None
            if not isinstance(data, list):
                return []
            ids = [
                str(item["id"]).strip()
                for item in data
                if isinstance(item, dict) and isinstance(item.get("id"), str)
            ]
            chat_ids = [
                m for m in ids
                if not any(bad in m.lower() for bad in _NON_CHAT_KEYWORDS)
            ]
            chat_ids.sort(key=_rank_chat_model)
            _models_cache[api_key] = (now, chat_ids)
            return list(chat_ids)
    except Exception as exc:
        logger.warning("GroqProvider /v1/models discovery failed: %s", type(exc).__name__)
        return []


class GroqProvider(LLMProvider):
    """Groq completion provider using REST API with httpx and dynamic model resilience."""

    def __init__(
        self,
        api_key: str,
        model: Optional[str] = None,
        timeout_seconds: float = 30.0,
        fallback_models: Optional[List[str]] = None,
    ) -> None:
        self.api_key = api_key
        env_primary = os.getenv("PLAYGROUND_LLM_MODEL", "").strip()
        self.model = (env_primary or (model or "").strip())
        self.timeout_seconds = timeout_seconds

        if fallback_models is not None:
            self.fallback_models = [m.strip() for m in fallback_models if m and m.strip()]
        else:
            raw_fallbacks = os.getenv("PLAYGROUND_LLM_FALLBACK_MODELS", "")
            self.fallback_models = [m.strip() for m in raw_fallbacks.split(",") if m.strip()]

    def _build_candidate_models(self) -> List[str]:
        configured: List[str] = []
        for m in [self.model, *self.fallback_models]:
            if m and m not in configured:
                configured.append(m)

        available = _fetch_available_models(self.api_key, self.timeout_seconds)
        if not available:
            return configured

        candidates: List[str] = []
        available_set = set(available)
        for m in configured:
            if m in available_set and m not in candidates:
                candidates.append(m)
        for m in available:
            if m not in candidates:
                candidates.append(m)

        if candidates:
            logger.info("GroqProvider selected model '%s' (available=%d)", candidates[0], len(available))
        return candidates

    def _single_completion(
        self,
        model_name: str,
        system_prompt: str,
        user_prompt: str,
        *,
        max_completion_tokens: int,
        use_json_format: bool,
        reasoning_effort: Optional[str],
        temperature: float,
    ) -> Tuple[str, Optional[str]]:
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        has_json_word = "json" in system_prompt.lower() or "json" in user_prompt.lower()
        response_format = {"type": "json_object"} if (use_json_format and has_json_word) else None
        prompt_chars = len(system_prompt) + len(user_prompt)

        payload: dict = {
            "model": model_name,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
            "max_completion_tokens": max_completion_tokens,
        }
        if reasoning_effort is not None:
            payload["reasoning_effort"] = reasoning_effort
        if response_format is not None:
            payload["response_format"] = response_format

        def _do_request() -> Tuple[str, Optional[str]]:
            with httpx.Client(timeout=self.timeout_seconds) as client:
                response = client.post(_CHAT_URL, headers=headers, json=payload)
                if response.status_code >= 400:
                    body_preview = (response.text or "")[:500]
                    logger.error(
                        "GroqProvider HTTP %d | model=%s max_completion_tokens=%d reasoning_effort=%s prompt_chars=%d response_format=%s | body=%s",
                        response.status_code,
                        model_name,
                        max_completion_tokens,
                        reasoning_effort,
                        prompt_chars,
                        response_format,
                        body_preview,
                    )
                    if 400 <= response.status_code < 500 and response.status_code != 429:
                        reason = _extract_groq_error_message(response)
                        is_json_validate_failed = "json_validate_failed" in body_preview.lower()
                        err = GroqRequestError(
                            response.status_code,
                            f"LLM request rejected (HTTP {response.status_code}): {reason}",
                        )
                        setattr(err, "is_json_validate_failed", is_json_validate_failed)
                        raise err
                    response.raise_for_status()

                data = response.json()
                choices = data.get("choices")
                if not choices:
                    raise RuntimeError("Groq response contained no choices")
                choice = choices[0]
                finish_reason = choice.get("finish_reason")
                content = choice.get("message", {}).get("content") or ""
                usage = data.get("usage") if isinstance(data.get("usage"), dict) else {}
                completion_tokens = usage.get("completion_tokens")
                empty_content = not content.strip()
                logger.info(
                    "GroqProvider completion | model=%s max_completion_tokens=%d reasoning_effort=%s finish_reason=%s completion_tokens=%s empty_content=%s",
                    model_name,
                    max_completion_tokens,
                    reasoning_effort,
                    finish_reason,
                    completion_tokens,
                    empty_content,
                )
                if empty_content and finish_reason == "length":
                    logger.warning(
                        "GroqProvider returned empty content with finish_reason=length (model=%s, max_completion_tokens=%d); raising budget on retry.",
                        model_name,
                        max_completion_tokens,
                    )
                return content, finish_reason

        return execute_with_retry(_do_request, provider_name="GroqProvider")

    def _call_model(self, model_name: str, system_prompt: str, user_prompt: str) -> str:
        is_reasoning = _is_reasoning_model(model_name)
        initial_budget = 8192 if is_reasoning else 4096
        temperature = 0.2 if is_reasoning else 0.1
        reasoning_effort = "low" if is_reasoning else None

        # Attempt 1: normal budget with json_object
        try:
            content, finish_reason = self._single_completion(
                model_name,
                system_prompt,
                user_prompt,
                max_completion_tokens=initial_budget,
                use_json_format=True,
                reasoning_effort=reasoning_effort,
                temperature=temperature,
            )
            if content.strip():
                return content
            retry_reason = (
                "empty content with finish_reason=length"
                if finish_reason == "length"
                else "empty content"
            )
            logger.warning("GroqProvider %s on attempt 1; retrying with larger budget 12288.", retry_reason)
        except GroqRequestError as exc:
            if not getattr(exc, "is_json_validate_failed", False):
                raise
            logger.warning("GroqProvider json_validate_failed on attempt 1; retrying with budget 12288.")

        # Attempt 2: larger budget (12288) with reasoning_effort="low"
        try:
            content, _ = self._single_completion(
                model_name,
                system_prompt,
                user_prompt,
                max_completion_tokens=12288,
                use_json_format=True,
                reasoning_effort="low" if is_reasoning else None,
                temperature=temperature,
            )
            if content.strip():
                return content
            logger.warning("GroqProvider empty content on attempt 2; retrying without response_format.")
        except GroqRequestError as exc:
            if not getattr(exc, "is_json_validate_failed", False):
                raise
            logger.warning("GroqProvider json_validate_failed on attempt 2; retrying without response_format.")

        # Attempt 3: without response_format, explicit plain-JSON instruction
        fallback_prompt = f"{user_prompt}\n\nReturn ONLY one JSON object, no markdown."
        content, _ = self._single_completion(
            model_name,
            system_prompt,
            fallback_prompt,
            max_completion_tokens=12288,
            use_json_format=False,
            reasoning_effort="low" if is_reasoning else None,
            temperature=temperature,
        )
        return content

    def complete(self, system_prompt: str, user_prompt: str) -> str:
        """Call Groq chat completions with model discovery and 403/404 fallback."""
        candidates = self._build_candidate_models()
        if not candidates:
            raise GroqRequestError(
                404,
                "No available model for this API key. Check Groq console model access.",
            )

        last_exc: Optional[GroqRequestError] = None
        for idx, model_name in enumerate(candidates[:4]):
            try:
                return self._call_model(model_name, system_prompt, user_prompt)
            except GroqRequestError as exc:
                last_exc = exc
                if exc.status_code in (403, 404) and idx + 1 < len(candidates[:4]):
                    logger.warning(
                        "GroqProvider model '%s' failed with HTTP %d; switching to '%s'.",
                        model_name,
                        exc.status_code,
                        candidates[idx + 1],
                    )
                    continue
                if exc.status_code in (403, 404):
                    raise GroqRequestError(
                        exc.status_code,
                        "No available model for this API key. Check Groq console model access.",
                    ) from exc
                raise

        raise last_exc or GroqRequestError(
            404,
            "No available model for this API key. Check Groq console model access.",
        )
