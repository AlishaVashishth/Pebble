"""Phase 2: topic detection, typo tolerance and non-DSA guard rails."""

import pytest

from backend.app.core.dsa_keywords import (
    contains_dsa_keyword,
    find_dsa_topic,
    has_explicit_problem_reference,
    is_topic_learning_request,
    normalize_query,
)


@pytest.mark.parametrize(
    "phrase, expected",
    [
        # Misspellings / missing letters / extra letters
        ("explain sldinh window", "Sliding Window"),
        ("explain binary serch", "Binary Search"),
        ("explain linked lst", "Linked List"),
        ("explain recusrion", "Recursion"),
        ("explain hasmap", "HashMap"),
        ("explain stackk", "Stack"),
        ("explain two pointrs", "Two Pointers"),
        ("teach me dynamic programing", "Dynamic Programming"),
        # Correctly spelled terms
        ("explain sliding window", "Sliding Window"),
        ("explain binary search", "Binary Search"),
        ("explain linked list", "Linked List"),
        ("explain recursion", "Recursion"),
        ("what is a hash map", "HashMap"),
        ("explain dp", "Dynamic Programming"),
        ("explain the bst", "Binary Search Tree"),
    ],
)
def test_find_dsa_topic_handles_typos_and_correct_spellings(phrase, expected):
    """Both misspelled and correctly spelled topic requests resolve to a topic."""
    assert find_dsa_topic(phrase) == expected


def test_longest_topic_alias_wins():
    assert find_dsa_topic("explain binary search tree") == "Binary Search Tree"
    assert find_dsa_topic("explain binary search") == "Binary Search"


def test_normalize_query_folds_case_punctuation_and_spacing():
    assert normalize_query("  Explain   Sliding-Window!! ") == "explain sliding window"
    assert normalize_query("Dijkstra's algorithm") == "dijkstra s algorithm"
    assert normalize_query("") == ""


@pytest.mark.parametrize(
    "phrase",
    [
        "tell me a joke",
        "I am on holiday",
        "what is the weather in New York today",
        "how to cook a delicious chocolate cake recipe",
        "who is running in the presidential election",
        "book a cheap flight and hotel for vacation",
        "explain the history of Rome",
        "write a poem about the ocean",
        "explain my tax return",
        "how do I host a website",
        "what is the capital of France",
        "give me a recipe for pizza",
    ],
)
def test_unrelated_text_is_never_treated_as_a_dsa_topic(phrase):
    """Typo tolerance must not drag ordinary language into DSA scope.

    "cheap"/"heap" and "host"/"hosting" are the deliberately tricky cases: each is
    one edit away from a topic, so the first-letter guard has to reject them.
    """
    assert find_dsa_topic(phrase) is None
    assert contains_dsa_keyword(phrase) is False


@pytest.mark.parametrize(
    "phrase",
    [
        "explain sldinh window",
        "explain binary serch",
        "explain linked lst",
        "explain hasmap",
    ],
)
def test_typo_tolerant_topic_detection_passes_the_keyword_gate(phrase):
    """The scope gate (video jobs, playground) recognises misspelled topics too."""
    assert contains_dsa_keyword(phrase) is True


@pytest.mark.parametrize(
    "phrase, expected",
    [
        ("explain linked list", True),
        ("what is a heap", True),
        ("teach me recursion", True),
        ("solve two sum", False),
        ("write code for two sum", False),
        ("leetcode 56", False),
    ],
)
def test_learning_cues(phrase, expected):
    """Only learning framings count as topic-learning requests."""
    assert is_topic_learning_request(phrase) is expected


@pytest.mark.parametrize(
    "phrase, expected",
    [
        ("explain linked list", False),
        ("explain binary search", False),
        ("explain sliding window median problem", True),
        ("leetcode 56", True),
        ("explain LeetCode 141", True),
        ("https://leetcode.com/problems/two-sum/", True),
    ],
)
def test_explicit_problem_references(phrase, expected):
    """A named problem keeps the query on the problem path."""
    assert has_explicit_problem_reference(phrase) is expected
