"""Detection of contextual video-generation follow-up messages.

A follow-up such as "Generate video" or "Make a video on this" is NOT a normal
DSA request: it refers to a lesson already produced in the conversation. These
helpers let both the backend and the frontend recognise such messages without
sending them through DSA topic detection or the out-of-scope classifier.
"""

import re

# Phrases that (case-insensitively) indicate the user wants a video generated
# from a previously produced lesson. Kept deliberately specific so ordinary
# requests such as "Explain Stack" never match.
_FOLLOWUP_PATTERNS = [
    r"\bgenerate\s+(a\s+)?video\b",
    r"\bmake\s+(a\s+)?video\b",
    r"\bcreate\s+(a\s+)?video\b",
    r"\bbuild\s+(a\s+)?video\b",
    r"\brender\s+(a\s+)?video\b",
    r"\bvideo\s+(on|for|of)\s+(this|that|above|it|topic|lesson)\b",
    r"\bexplain\b.*\b(animation|animate|visually)\b",
    r"\banimate\b",
    r"\bmake\b.*\banimation\b",
    r"\bgenerate\s+it\b",
    r"\byes[,\s]+generate\b",
    r"\bvisuali[sz]e\b.*\b(lesson|topic|this)\b",
]


def is_video_followup(text: str) -> bool:
    """Return True when ``text`` is a contextual video-generation follow-up."""
    t = (text or "").strip().lower()
    if not t:
        return False
    return any(re.search(pattern, t) for pattern in _FOLLOWUP_PATTERNS)
