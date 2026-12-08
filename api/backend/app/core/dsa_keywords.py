"""Curated list of Data Structures and Algorithms (DSA) keywords for rule-based scope checks."""

import re
from typing import Dict, Optional, Set, Tuple

# Prompt-injection phrases to strictly reject before processing
PROMPT_INJECTION_PHRASES: Tuple[str, ...] = (
    "ignore previous",
    "system prompt",
    "you are now",
)

DSA_KEYWORDS: Set[str] = {
    # Linear Data Structures
    "array",
    "arrays",
    "dynamic array",
    "vector",
    "string",
    "strings",
    "string reversal",
    "reverse",
    "reversal",
    "reversed",
    "slicing",
    "slice",
    "loop",
    "loops",
    "for loop",
    "while loop",
    "sorting",
    "sort",
    "searching",
    "search",
    "sliding window",
    "matrix",
    "2d array",
    "linked list",
    "singly linked list",
    "doubly linked list",
    "circular linked list",
    "skip list",
    "stack",
    "monotonic stack",
    "queue",
    "deque",
    "double ended queue",
    "circular queue",
    "priority queue",
    "monotonic queue",
    "heap",
    "min heap",
    "max heap",
    "binary heap",
    "fibonacci heap",
    "d-ary heap",
    "hash table",
    "hash map",
    "hash set",
    "hashmap",
    "hashset",
    "hashing",
    "hash function",
    "collision resolution",
    "open addressing",
    "separate chaining",

    # Trees and Hierarchical
    "tree",
    "binary tree",
    "bst",
    "binary search tree",
    "avl tree",
    "red black tree",
    "balanced tree",
    "balanced binary search tree",
    "b-tree",
    "b+ tree",
    "segment tree",
    "fenwick tree",
    "binary indexed tree",
    "bit tree",
    "trie",
    "prefix tree",
    "suffix tree",
    "suffix array",
    "suffix automaton",
    "quad tree",
    "octree",
    "cartesian tree",
    "treap",
    "splay tree",
    "kd tree",
    "interval tree",
    "binary lifting",
    "lowest common ancestor",
    "lca",
    "tree traversal",
    "inorder",
    "preorder",
    "postorder",
    "level order",
    "level order traversal",
    "morris traversal",
    "euler tour",
    "subtree",
    "leaf node",
    "root node",
    "tree diameter",
    "tree height",

    # Graphs
    "graph",
    "directed graph",
    "undirected graph",
    "dag",
    "directed acyclic graph",
    "bipartite graph",
    "bipartite",
    "weighted graph",
    "unweighted graph",
    "cyclic graph",
    "acyclic graph",
    "adjacency list",
    "adjacency matrix",
    "disjoint set",
    "disjoint set union",
    "union find",
    "dsu",
    "connected components",
    "strongly connected components",
    "scc",
    "bridge",
    "articulation point",
    "cut vertex",
    "topological sort",
    "topological ordering",
    "shortest path",
    "single source shortest path",
    "all pairs shortest path",
    "minimum spanning tree",
    "mst",
    "maximum flow",
    "min cut",
    "network flow",
    "bipartite matching",
    "eulerian path",
    "eulerian circuit",
    "hamiltonian path",
    "hamiltonian cycle",
    "graph coloring",
    "in-degree",
    "out-degree",
    "vertex",
    "vertices",
    "edge",
    "edges",

    # Paradigms & Patterns
    "binary search",
    "ternary search",
    "two pointers",
    "fast and slow pointers",
    "sliding window",
    "divide and conquer",
    "recursion",
    "recursive",
    "recurrence relation",
    "backtracking",
    "greedy",
    "greedy algorithm",
    "dynamic programming",
    "dp",
    "memoization",
    "tabulation",
    "state transition",
    "optimal substructure",
    "overlapping subproblems",
    "bit manipulation",
    "bitmask",
    "bitmasking",
    "bitwise",
    "bitwise operation",
    "bitwise and",
    "bitwise or",
    "bitwise xor",
    "prefix sum",
    "suffix sum",
    "difference array",
    "2d prefix sum",
    "line sweep",
    "coordinate compression",
    "meet in the middle",

    # Classic Algorithms
    "bfs",
    "breadth first search",
    "dfs",
    "depth first search",
    "dijkstra",
    "dijkstra algorithm",
    "dijkstra's algorithm",
    "bellman ford",
    "bellman-ford",
    "floyd warshall",
    "floyd-warshall",
    "a* search",
    "kruskal",
    "kruskal algorithm",
    "kruskal's algorithm",
    "prim",
    "prim algorithm",
    "prim's algorithm",
    "kahn's algorithm",
    "tarjan",
    "tarjan's algorithm",
    "kosaraju",
    "kosaraju's algorithm",
    "kadane",
    "kadane's algorithm",
    "quickselect",
    "kmp",
    "knuth morris pratt",
    "rabin karp",
    "rabin-karp",
    "z algorithm",
    "manacher",
    "manacher's algorithm",
    "boyer moore",
    "boyer-moore",
    "aho corasick",
    "edmonds karp",
    "dinic",
    "dinic's algorithm",
    "ford fulkerson",
    "floyd cycle detection",
    "hare and tortoise",

    # Sorting & Searching
    "sort",
    "sorting",
    "quicksort",
    "quick sort",
    "mergesort",
    "merge sort",
    "heapsort",
    "heap sort",
    "bubble sort",
    "insertion sort",
    "selection sort",
    "counting sort",
    "radix sort",
    "bucket sort",
    "timsort",
    "shell sort",
    "linear search",
    "interpolation search",
    "inversion count",
    "order statistics",

    # Classic Phrases, Constraints & Keywords
    "add up to",
    "target",
    "two numbers",
    "subarray",
    "substring",
    "pair",
    "pairs",
    "k-th",
    "kth",
    "longest",
    "shortest",
    "maximum subarray",
    "minimum window",
    "contiguous subarray",
    "non-overlapping",
    "palindrome",
    "palindromic",
    "anagram",
    "anagrams",
    "parenthese",
    "parentheses",
    "valid parentheses",
    "monotonic",
    "monotonic increasing",
    "monotonic decreasing",
    "sliding window maximum",
    "interval",
    "merge intervals",
    "insert interval",
    "interval scheduling",
    "meeting rooms",
    "prefix",
    "suffix",
    "cycle detection",
    "path finding",
    "shortest path",
    "two sum",
    "3sum",
    "three sum",
    "4sum",
    "four sum",
    "knapsack",
    "0/1 knapsack",
    "unbounded knapsack",
    "fractional knapsack",
    "coin change",
    "longest common subsequence",
    "lcs",
    "longest increasing subsequence",
    "lis",
    "longest common substring",
    "edit distance",
    "levenshtein distance",
    "matrix chain multiplication",
    "n queens",
    "sudoku solver",
    "word ladder",
    "trapping rain water",
    "course schedule",
    "lru cache",
    "lfu cache",
    "median of two sorted arrays",
    "clone graph",
    "number of islands",
    "subsets",
    "permutations",
    "combination sum",
    "generate parentheses",
    "reverse linked list",
    "merge two sorted lists",
    "house robber",
    "climb stairs",
    "climbing stairs",
    "jump game",
    "unique paths",
    "word break",
    "decode ways",
    "partition equal subset sum",
    "coin change 2",
    "target sum",
    "daily temperatures",
    "min stack",

    # Math & Number Theory
    "gcd",
    "lcm",
    "greatest common divisor",
    "least common multiple",
    "euclidean algorithm",
    "extended euclidean",
    "sieve of eratosthenes",
    "prime factorization",
    "primality test",
    "modular arithmetic",
    "modular inverse",
    "fast exponentiation",
    "binary exponentiation",
    "matrix exponentiation",
    "catalan number",
    "binomial coefficient",
    "combinatorics",
    "permutation",
    "combination",
    "pigeonhole principle",
    "inclusion exclusion",
    "power of two",
    "bit count",
    "hamming distance",
    "counting bits",

    # Complexity & DSA Terminology
    "leetcode",
    "dsa",
    "time complexity",
    "space complexity",
    "big o",
    "big-o",
    "omega",
    "theta",
    "amortized complexity",
    "asymptotic analysis",
    "optimal",
    "brute force",
    "worst case",
    "best case",
    "average case",
    "recursion depth",
    "call stack",
    "edge case",
    "base case",
    "boundary condition",
    "off-by-one",
    "in-place",
    "out-of-place",
    "pivot",
    "memo",
    "state space",
    "decision tree",
    "lookup table",
}


def has_prompt_injection(text: str) -> bool:
    """Check if the text contains known prompt-injection attempt phrases."""
    normalized = text.lower()
    return any(phrase in normalized for phrase in PROMPT_INJECTION_PHRASES)


def contains_dsa_keyword(text: str) -> bool:
    """Check if the given text contains any known DSA keyword.

    Multi-word phrases and hyphenated terms are matched as substrings.
    Single-word tokens and acronyms are matched using word boundaries.
    Text that names a known DSA topic -- including a guarded typo-tolerant match
    such as "sldinh window" -- also counts.
    """
    normalized = text.lower()
    for kw in DSA_KEYWORDS:
        if " " in kw or "-" in kw:
            if kw in normalized:
                return True
        else:
            if re.search(r"\b" + re.escape(kw) + r"(?:s|es)?\b", normalized):
                return True
    return find_dsa_topic(text) is not None


# ---------------------------------------------------------------------------
# Topic detection: neat input handling, aliases and guarded typo tolerance
# ---------------------------------------------------------------------------

#: Canonical learning topics mapped to the spellings that refer to them. This is the
#: vocabulary used to tell "explain <topic>" apart from "solve <problem>".
DSA_TOPICS: Dict[str, Tuple[str, ...]] = {
    "Array": ("array", "arrays", "dynamic array", "2d array"),
    "String": ("string", "strings", "substring", "substrings"),
    "Matrix": ("matrix", "matrices"),
    "Linked List": (
        "linked list",
        "linked lists",
        "singly linked list",
        "doubly linked list",
        "linkedlist",
    ),
    "Stack": ("stack", "stacks", "monotonic stack"),
    "Queue": ("queue", "queues", "deque", "priority queue", "circular queue"),
    "Heap": ("heap", "heaps", "min heap", "max heap", "binary heap"),
    "HashMap": (
        "hashmap",
        "hash map",
        "hash table",
        "hashtable",
        "hash set",
        "hashset",
        "hashing",
    ),
    "Tree": ("tree", "trees", "binary tree"),
    "Binary Search Tree": ("bst", "binary search tree", "binary search trees"),
    "Trie": ("trie", "prefix tree"),
    "Graph": (
        "graph",
        "graphs",
        "directed graph",
        "undirected graph",
        "adjacency list",
        "adjacency matrix",
    ),
    "Binary Search": ("binary search", "binary searching"),
    "Sliding Window": ("sliding window", "sliding windows"),
    "Two Pointers": ("two pointers", "two pointer", "fast and slow pointers"),
    "Recursion": ("recursion", "recursive", "recursive function"),
    "Backtracking": ("backtracking", "backtrack"),
    "Dynamic Programming": ("dynamic programming", "dp", "memoization", "tabulation"),
    "Greedy": ("greedy", "greedy algorithm"),
    "Sorting": (
        "sorting",
        "sort",
        "quicksort",
        "quick sort",
        "mergesort",
        "merge sort",
        "bubble sort",
        "insertion sort",
        "selection sort",
        "heap sort",
        "heapsort",
    ),
    "Breadth First Search": ("bfs", "breadth first search"),
    "Depth First Search": ("dfs", "depth first search"),
    "Dijkstra": ("dijkstra", "dijkstra s algorithm", "dijkstras algorithm"),
    "Union Find": ("union find", "dsu", "disjoint set"),
    "Topological Sort": ("topological sort", "topological ordering"),
    "Prefix Sum": ("prefix sum", "prefix sums"),
    "Bit Manipulation": ("bit manipulation", "bitmask", "bitwise"),
    "Divide and Conquer": ("divide and conquer",),
    "Segment Tree": ("segment tree",),
    "Kadane": ("kadane", "kadane s algorithm"),
}

_LEARNING_CUE_PATTERN = re.compile(
    r"\b(?:explain|explains|explaining|explanation|explanations|what\s+is|whats|what's|"
    r"what\s+are|how\s+does|how\s+do|teach\s+me|learn|learning|understand|"
    r"help\s+me\s+understand|describe|description|introduction|intro|basics|basic|"
    r"overview|concept|concepts|tutorial|walkthrough|guide\s+to|difference\s+between)\b",
    re.IGNORECASE,
)

_PROBLEM_REFERENCE_PATTERN = re.compile(
    r"\b(?:leetcode|lc|problem|question)\s*#?\s*\d+|\b(?:problem|question)\b|"
    r"leetcode\.com/problems/",
    re.IGNORECASE,
)


def normalize_query(text: str) -> str:
    """Lowercase and fold punctuation so case, spacing and apostrophes do not matter."""
    lowered = text.lower()
    cleaned = re.sub(r"[^a-z0-9+#]+", " ", lowered)
    return re.sub(r"\s+", " ", cleaned).strip()


def _levenshtein(a: str, b: str) -> int:
    """Plain edit distance between two short tokens."""
    if a == b:
        return 0
    if not a or not b:
        return max(len(a), len(b))
    previous = list(range(len(b) + 1))
    for i, char_a in enumerate(a, start=1):
        current = [i]
        for j, char_b in enumerate(b, start=1):
            current.append(
                min(
                    previous[j] + 1,
                    current[j - 1] + 1,
                    previous[j - 1] + (char_a != char_b),
                )
            )
        previous = current
    return previous[-1]


def _token_matches(token: str, target: str) -> bool:
    """Compare one query token against one alias token.

    Deliberately conservative: exact matches, plus small edits that keep the first
    letter and roughly the same length. This catches "sldinh"/"sliding",
    "stackk"/"stack" and "hasmap"/"hashmap" without turning ordinary words into
    topics ("cheap"/"heap" is rejected because the first letter differs).
    """
    if token == target:
        return True
    if len(token) < 3 or len(target) < 3:
        return False
    if token[0] != target[0] or abs(len(token) - len(target)) > 2:
        return False
    allowed_edits = 1 if max(len(token), len(target)) <= 5 else 2
    return _levenshtein(token, target) <= allowed_edits


def find_dsa_topic(text: str) -> Optional[str]:
    """Return the canonical DSA topic a query refers to, or None.

    Longer aliases win, so "binary search tree" is preferred over "binary search".
    """
    tokens = normalize_query(text).split()
    if not tokens:
        return None

    best_size = 0
    best_topic: Optional[str] = None
    for topic, aliases in DSA_TOPICS.items():
        for alias in aliases:
            alias_tokens = alias.split()
            size = len(alias_tokens)
            if size > len(tokens) or size < best_size:
                continue
            for start in range(len(tokens) - size + 1):
                window = tokens[start : start + size]
                if all(
                    _token_matches(token, target)
                    for token, target in zip(window, alias_tokens)
                ):
                    best_size = size
                    best_topic = topic
                    break
    return best_topic


def is_topic_learning_request(text: str) -> bool:
    """True when the query is framed as learning/explaining rather than solving."""
    return bool(_LEARNING_CUE_PATTERN.search(text))


def has_explicit_problem_reference(text: str) -> bool:
    """True when the query names a specific problem rather than a general topic."""
    return bool(_PROBLEM_REFERENCE_PATTERN.search(text.lower()))


#: Wording that asks for an answer rather than for understanding. "solution" is
#: included on purpose: "explain the solution to two sum" is still a request for the
#: solution, not for a lesson on the technique.
_SOLVE_CUE_PATTERN = re.compile(
    r"\b(?:solve|solves|solving|solution|solutions|find\s+(?:the\s+)?solution|"
    r"code\s+for|write\s+(?:the\s+)?code|implement|implementation|"
    r"program\s+for|algorithm\s+for|give\s+me\s+the\s+code|answer\s+for)\b",
    re.IGNORECASE,
)

REQUEST_MODE_LEARN = "learn"
REQUEST_MODE_SOLVE = "solve"
REQUEST_MODE_NEUTRAL = "neutral"


def classify_request_mode(text: str) -> str:
    """Classify *what the user is asking for*: a lesson, a solution, or neither.

    This is independent of which problem a query happens to resolve to. Solving
    framing wins over learning framing ("explain the solution" still asks for the
    solution), and an explicit problem reference -- a number, a URL, or the words
    "problem"/"question" -- is always solving framing, so exact lookups keep working.

    Returns REQUEST_MODE_LEARN, REQUEST_MODE_SOLVE or REQUEST_MODE_NEUTRAL.
    """
    if has_explicit_problem_reference(text) or _SOLVE_CUE_PATTERN.search(text):
        return REQUEST_MODE_SOLVE
    if _LEARNING_CUE_PATTERN.search(text):
        return REQUEST_MODE_LEARN
    return REQUEST_MODE_NEUTRAL
