"""Transient retry utility for LLM providers."""

import logging
import random
import time
from typing import Any, Callable, Set
import httpx

logger = logging.getLogger(__name__)

TRANSIENT_STATUS_CODES: Set[int] = {429, 500, 502, 503, 504}

#: Groq answers HTTP 400 with this code when JSON mode could not close a valid
#: document in the token budget. It is a generation failure, not a bad request,
#: so it is retried like a transient error instead of failing the feature.
JSON_VALIDATION_ERROR_CODE = "json_validate_failed"

MAX_ERROR_BODY_CHARS = 300


def _error_body(response: object) -> str:
    """A short, single-line provider error body for logs (never credentials)."""
    text = getattr(response, "text", "") or ""
    return " ".join(str(text).split())[:MAX_ERROR_BODY_CHARS]


def execute_with_retry(
    fn: Callable[[], Any],
    max_retries: int = 2,
    base_delay: float = 0.5,
    max_delay: float = 3.0,
    provider_name: str = "LLMProvider",
) -> Any:
    """Execute a callable with exponential backoff on transient HTTP and network errors.

    Retries only on HTTP 429, 500, 502, 503, 504 and network/timeout exceptions.
    Never retries infinitely and never logs sensitive prompts or API keys.
    """
    attempt = 0
    while True:
        try:
            return fn()
        except httpx.HTTPStatusError as exc:
            status_code = exc.response.status_code if exc.response is not None else 0
            body = _error_body(exc.response)
            malformed_json = status_code == 400 and JSON_VALIDATION_ERROR_CODE in body
            if (
                status_code not in TRANSIENT_STATUS_CODES and not malformed_json
            ) or attempt >= max_retries:
                logger.error(
                    f"{provider_name} request failed with HTTP {status_code} "
                    f"(attempt {attempt + 1}/{max_retries + 1}): {type(exc).__name__}"
                    + (f"; provider error: {body}" if body else "")
                )
                raise
            attempt += 1
            delay = min(base_delay * (2 ** (attempt - 1)) + random.uniform(0.05, 0.2), max_delay)
            reason = "invalid JSON generation" if malformed_json else "transient"
            logger.warning(
                f"{provider_name} {reason} HTTP {status_code}; retrying in {delay:.2f}s "
                f"(attempt {attempt}/{max_retries})..."
                + (f" provider error: {body}" if body else "")
            )
            time.sleep(delay)
        except (httpx.TimeoutException, httpx.NetworkError) as exc:
            if attempt >= max_retries:
                logger.error(
                    f"{provider_name} network/timeout failure "
                    f"(attempt {attempt + 1}/{max_retries + 1}): {type(exc).__name__}"
                )
                raise
            attempt += 1
            delay = min(base_delay * (2 ** (attempt - 1)) + random.uniform(0.05, 0.2), max_delay)
            logger.warning(
                f"{provider_name} network/timeout error; retrying in {delay:.2f}s "
                f"(attempt {attempt}/{max_retries})..."
            )
            time.sleep(delay)
