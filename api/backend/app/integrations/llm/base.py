"""Base interface for LLM completion providers."""

from abc import ABC, abstractmethod
from typing import Optional


class LLMProvider(ABC):
    """Abstract interface for LLM completions."""

    @abstractmethod
    def complete(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: Optional[int] = None,
    ) -> str:
        """Execute chat completion and return the response string.

        Args:
            system_prompt: System prompt with persona and output instructions.
            user_prompt: User data content to process.
            max_tokens: Optional completion-token budget for this call. Long
                structured answers (lessons) need more than a short intent reply;
                None keeps the provider's own default.

        Returns:
            Raw completion text (typically a JSON string).
        """
        pass
