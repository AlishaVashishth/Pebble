"""Deterministic normaliser and rule-based replies for casual chat and etiquette."""

import random
import re
from typing import Optional, Set

_GREETING_REPLIES = (
    "Hey! Great to see you. What DSA topic or problem would you like to explore today?",
    "Hi there! Ready when you are—want to try a problem, concept, or paste some code?",
    "Hello! What algorithm or coding question are we tackling today?",
    "Namaste! Tell me a problem, a DSA topic, or paste your code and we'll jump right in.",
)

_HOW_ARE_YOU_REPLIES = (
    "I'm doing great, thanks for asking! What DSA topic or coding problem would you like to learn today?",
    "Doing awesome and ready to help! What algorithm or problem would you like to explore?",
    "I'm doing really well! What would you like to learn or practice today?",
)

_THANKS_REPLIES = (
    "You're very welcome! Let me know what you'd like to explore next.",
    "Anytime! Feel free to ask another question or paste more code.",
    "Glad that helped! What would you like to look at next?",
    "You're welcome! Happy to help whenever you want to keep learning.",
)

_WEAK_OK_REPLIES = (
    "Sounds good! What would you like to try next?",
    "Got it! Feel free to ask a follow-up, a new topic, or paste some code.",
    "Awesome—let me know what you want to work on next!",
)

_PENDING_OFFER_OK_REPLY = "Shall I make the video for this? Just say yes or no 😊"

_BYE_REPLIES = (
    "Bye! Come back anytime you want to practice algorithms or coding.",
    "See you later! Happy coding!",
    "Goodnight and take care! Feel free to drop by whenever you want to learn.",
    "Take care! I'll be right here whenever you're ready for the next topic.",
)

_LAUGH_REPLIES = (
    "Haha, glad you're having fun! What should we look at next?",
    "😄 Always nice to share a smile! Ready for the next coding question?",
    "Haha! Whenever you're ready, we can dive into another problem or concept.",
)

_WHO_ARE_YOU_REPLIES = (
    "I'm Pebble, your AI DSA tutor! I explain algorithms in simple words, show code, make animated videos, and run dry runs.",
    "I'm Pebble! I help you learn Data Structures and Algorithms with simple explanations, code examples, dry runs, and animated videos.",
    "I'm Pebble, a coding tutor for DSA—I break down problems simply, walk through code, run dry runs, and generate explanation videos.",
)

_GREETINGS = {
    "hi", "hii", "hello", "hey", "heya", "yo",
    "good morning", "good afternoon", "good evening", "namaste",
}
_HOW_ARE_YOU = {
    "how are you", "how are you doing", "how r u", "how are u", "kaise ho", "kaisa hai",
    "whats up", "what is up", "wassup", "sup", "how do you do",
}
_THANKS = {
    "thanks", "thank you", "thank u", "thx", "ty", "shukriya", "dhanyawad", "tysm",
}
_WEAK_ACKS = {
    "ok", "okay", "k", "kk", "fine", "cool", "hm", "hmm",
    "got it", "nice", "acha", "achha", "theek hai", "alright",
}
_BYES = {
    "bye", "goodbye", "goodnight", "good night", "see you", "see ya", "cya", "gn", "take care",
}
_LAUGHS = {"lol", "haha", "hehe", "lmao", "rofl"}
_WHO_ARE_YOU = {
    "who are you", "who r u", "what can you do", "what do you do", "tell me about yourself",
}


def _collapse_repeats(text: str) -> str:
    """Collapse every run of identical letters to a single letter."""
    return re.sub(r"([a-z])\1+", r"\1", text)


_GREETINGS_COLLAPSED: Set[str] = {_collapse_repeats(p) for p in _GREETINGS}
_HOW_ARE_YOU_COLLAPSED: Set[str] = {_collapse_repeats(p) for p in _HOW_ARE_YOU}
_THANKS_COLLAPSED: Set[str] = {_collapse_repeats(p) for p in _THANKS}
_WEAK_ACKS_COLLAPSED: Set[str] = {_collapse_repeats(p) for p in _WEAK_ACKS}
_BYES_COLLAPSED: Set[str] = {_collapse_repeats(p) for p in _BYES}
_LAUGHS_COLLAPSED: Set[str] = {_collapse_repeats(p) for p in _LAUGHS}
_WHO_ARE_YOU_COLLAPSED: Set[str] = {_collapse_repeats(p) for p in _WHO_ARE_YOU}


def normalize_casual_text(text: str) -> str:
    """Lowercase, trim, strip punctuation/emojis, and collapse 3+ repeated letters."""
    raw = (text or "").strip().lower()
    if not raw:
        return ""
    # Preserve laughing emojis as 'haha' before stripping non-ASCII symbols
    raw = raw.replace("😂", " haha ").replace("🤣", " haha ")
    # Keep ASCII letters, digits, and whitespace; strip punctuation & emojis
    cleaned = re.sub(r"[^a-z0-9\s]", " ", raw)
    # Collapse 3+ repeated letters to 1 (e.g. "okayyy" -> "okay", "heyyy" -> "hey", "thankssss" -> "thanks")
    cleaned = re.sub(r"([a-z])\1{2,}", r"\1", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def match_casual_rule(text: str, has_pending_offer: bool = False) -> Optional[str]:
    """Return a warm rule-based reply for short casual/etiquette messages, or None."""
    norm = normalize_casual_text(text)
    if not norm:
        return None
    collapsed = _collapse_repeats(norm)

    if norm in _GREETINGS or collapsed in _GREETINGS_COLLAPSED:
        return random.choice(_GREETINGS_REPLIES)
    if norm in _HOW_ARE_YOU or collapsed in _HOW_ARE_YOU_COLLAPSED:
        return random.choice(_HOW_ARE_YOU_REPLIES)
    if norm in _THANKS or collapsed in _THANKS_COLLAPSED:
        return random.choice(_THANKS_REPLIES)
    if norm in _WEAK_ACKS or collapsed in _WEAK_ACKS_COLLAPSED:
        if has_pending_offer:
            return _PENDING_OFFER_OK_REPLY
        return random.choice(_WEAK_OK_REPLIES)
    if norm in _BYES or collapsed in _BYES_COLLAPSED:
        return random.choice(_BYE_REPLIES)
    if norm in _LAUGHS or collapsed in _LAUGHS_COLLAPSED or (len(norm.split()) <= 2 and "haha" in norm.split()):
        return random.choice(_LAUGH_REPLIES)
    if norm in _WHO_ARE_YOU or collapsed in _WHO_ARE_YOU_COLLAPSED:
        return random.choice(_WHO_ARE_YOU_REPLIES)
    return None


# Typo fix alias for _GREETING_REPLIES
_GREETINGS_REPLIES = _GREETING_REPLIES
