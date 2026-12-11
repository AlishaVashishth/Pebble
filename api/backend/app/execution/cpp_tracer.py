"""
C++ source code instrumentation and tracing engine for Pebble Playground 2.0.

Provides line-by-line runtime tracing for C++17 algorithms (vectors, matrices,
queues, stacks, priority_queues, maps, sets, Node* pointer trees/lists,
and recursive call frames) by injecting a C++17 `pebble_tracer` namespace
and scoped trace calls before compiling with `g++`.

Emits PEBBLE_TRACE:{"line_number": <N>, "local_vars": {...}} lines parsed by
runner.py::_parse_trace_lines.
"""

from __future__ import annotations

import re
from typing import List, Optional, Set, Tuple

_HAS_MAIN_RE = re.compile(r"\bint\s+main\s*\(")

_CPP_TYPE_PATTERN = (
    r"(?:const\s+)?"
    r"(?:int|long(?:\s+long)?|double|float|bool|char|size_t|auto|string|std::string|"
    r"(?:std::)?(?:vector|array|list|deque|queue|stack|priority_queue|set|unordered_set|"
    r"map|unordered_map|pair)\s*<[^<>]*(?:<[^<>]*>[^<>]*)*>|"
    r"(?:struct\s+)?(?:Node|TreeNode|ListNode)\s*\*?)"
)

_VAR_DECL_RE = re.compile(
    rf"^\s*{_CPP_TYPE_PATTERN}\s+([A-Za-z_]\w*)\s*(?:=|;|\[)"
)

_FOR_LOOP_VAR_RE = re.compile(
    r"\bfor\s*\(\s*(?:(?:const\s+)?[\w:<>*&\s]+?\s+)?([A-Za-z_]\w*)\s*[:=]"
)

_FUNC_DECL_RE = re.compile(
    r"^(?:(?:inline|static|virtual|const)\s+)*"
    r"([\w:<>*&\s]+?)\s+"
    r"([A-Za-z_]\w*)\s*"
    r"\(([^)]*)\)\s*\{"
)

PEBBLE_CPP_TRACER_HEADER = r"""
#include <algorithm>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>
#include <array>
#include <list>
#include <deque>
#include <queue>
#include <stack>
#include <set>
#include <unordered_set>
#include <map>
#include <unordered_map>
#include <type_traits>
#include <utility>

namespace pebble_tracer {

struct Frame {
    std::string frameId;
    std::string parentFrameId;
    std::string funcName;
    int depth;
    int line;
    std::string status;
    std::string returnValue;
    std::vector<std::pair<std::string, std::string>> args;
};

inline int step = 0;
inline constexpr int MAX_STEPS = 1000;
inline int frameCounter = 0;
inline std::vector<Frame> callStack;
inline std::unordered_map<const void*, int> persistentIds;
inline int nextNodeId = 1;

inline std::string escape_json(const std::string& s) {
    std::string out;
    out.reserve(s.size() + 4);
    for (unsigned char c : s) {
        if (c == '"') out += "\\\"";
        else if (c == '\\') out += "\\\\";
        else if (c == '\n') out += "\\n";
        else if (c == '\r') out += "\\r";
        else if (c == '\t') out += "\\t";
        else if (c < 32) {
            char buf[8];
            snprintf(buf, sizeof(buf), "\\u%04x", c);
            out += buf;
        } else {
            out += static_cast<char>(c);
        }
    }
    return out;
}

template <typename T, typename = void>
struct has_val_member : std::false_type {};
template <typename T>
struct has_val_member<T, std::void_t<decltype(std::declval<T>().val)>> : std::true_type {};

template <typename T, typename = void>
struct has_data_member : std::false_type {};
template <typename T>
struct has_data_member<T, std::void_t<decltype(std::declval<T>().data)>> : std::true_type {};

template <typename T, typename = void>
struct has_left_member : std::false_type {};
template <typename T>
struct has_left_member<T, std::void_t<decltype(std::declval<T>().left)>> : std::true_type {};

template <typename T, typename = void>
struct has_right_member : std::false_type {};
template <typename T>
struct has_right_member<T, std::void_t<decltype(std::declval<T>().right)>> : std::true_type {};

template <typename T, typename = void>
struct has_next_member : std::false_type {};
template <typename T>
struct has_next_member<T, std::void_t<decltype(std::declval<T>().next)>> : std::true_type {};

inline std::string to_json(bool v, int = 0) { return v ? "true" : "false"; }
inline std::string to_json(int v, int = 0) { return std::to_string(v); }
inline std::string to_json(long v, int = 0) { return std::to_string(v); }
inline std::string to_json(long long v, int = 0) { return std::to_string(v); }
inline std::string to_json(unsigned int v, int = 0) { return std::to_string(v); }
inline std::string to_json(unsigned long v, int = 0) { return std::to_string(v); }
inline std::string to_json(unsigned long long v, int = 0) { return std::to_string(v); }
inline std::string to_json(double v, int = 0) {
    std::ostringstream oss; oss << v; return oss.str();
}
inline std::string to_json(float v, int = 0) {
    std::ostringstream oss; oss << v; return oss.str();
}
inline std::string to_json(char c, int = 0) {
    return "\"" + escape_json(std::string(1, c)) + "\"";
}
inline std::string to_json(const std::string& s, int = 0) {
    return "\"" + escape_json(s.substr(0, 120)) + "\"";
}
inline std::string to_json(const char* s, int = 0) {
    return s ? ("\"" + escape_json(std::string(s).substr(0, 120)) + "\"") : "null";
}
inline std::string to_json(std::nullptr_t, int = 0) { return "null"; }

template <typename A, typename B>
inline std::string to_json(const std::pair<A, B>& p, int depth = 0);
template <typename T>
inline std::string to_json(const std::vector<T>& v, int depth = 0);
template <typename T, std::size_t N>
inline std::string to_json(const std::array<T, N>& v, int depth = 0);
template <typename T>
inline std::string to_json(const std::list<T>& v, int depth = 0);
template <typename T>
inline std::string to_json(const std::deque<T>& v, int depth = 0);
template <typename T>
inline std::string to_json(std::queue<T> q, int depth = 0);
template <typename T>
inline std::string to_json(std::stack<T> st, int depth = 0);
template <typename T, typename C, typename Cmp>
inline std::string to_json(std::priority_queue<T, C, Cmp> pq, int depth = 0);
template <typename T>
inline std::string to_json(const std::set<T>& s, int depth = 0);
template <typename T>
inline std::string to_json(const std::unordered_set<T>& s, int depth = 0);
template <typename K, typename V>
inline std::string to_json(const std::map<K, V>& m, int depth = 0);
template <typename K, typename V>
inline std::string to_json(const std::unordered_map<K, V>& m, int depth = 0);

template <typename T>
inline std::string to_json(T* ptr, int depth = 0) {
    if (!ptr) return "null";
    if (depth >= 8) return "null";
    const void* raw = static_cast<const void*>(ptr);
    auto it = persistentIds.find(raw);
    int id = 0;
    if (it == persistentIds.end()) {
        id = nextNodeId++;
        persistentIds[raw] = id;
    } else {
        id = it->second;
    }
    if constexpr (has_val_member<T>::value || has_data_member<T>::value ||
                  has_left_member<T>::value || has_right_member<T>::value ||
                  has_next_member<T>::value) {
        std::string out = "{\"$id\":" + std::to_string(id) + ",\"$class\":\"Node\",\"fields\":{";
        bool first = true;
        if constexpr (has_val_member<T>::value) {
            out += "\"val\":" + to_json(ptr->val, depth + 1);
            first = false;
        } else if constexpr (has_data_member<T>::value) {
            out += "\"val\":" + to_json(ptr->data, depth + 1);
            first = false;
        }
        if constexpr (has_left_member<T>::value) {
            if (!first) out += ",";
            out += "\"left\":" + to_json(ptr->left, depth + 1);
            first = false;
        }
        if constexpr (has_right_member<T>::value) {
            if (!first) out += ",";
            out += "\"right\":" + to_json(ptr->right, depth + 1);
            first = false;
        }
        if constexpr (has_next_member<T>::value) {
            if (!first) out += ",";
            out += "\"next\":" + to_json(ptr->next, depth + 1);
        }
        out += "}}";
        return out;
    } else {
        return "\"ptr@" + std::to_string(id) + "\"";
    }
}

template <typename A, typename B>
inline std::string to_json(const std::pair<A, B>& p, int depth) {
    if (depth >= 8) return "null";
    return "[" + to_json(p.first, depth + 1) + "," + to_json(p.second, depth + 1) + "]";
}

template <typename Iter>
inline std::string seq_to_json(Iter begin, Iter end, int depth) {
    if (depth >= 8) return "[]";
    std::string out = "[";
    int c = 0;
    for (auto it = begin; it != end && c < 30; ++it, ++c) {
        if (c > 0) out += ",";
        out += to_json(*it, depth + 1);
    }
    return out + "]";
}

template <typename T>
inline std::string to_json(const std::vector<T>& v, int depth) {
    return seq_to_json(v.begin(), v.end(), depth);
}
template <typename T, std::size_t N>
inline std::string to_json(const std::array<T, N>& v, int depth) {
    return seq_to_json(v.begin(), v.end(), depth);
}
template <typename T>
inline std::string to_json(const std::list<T>& v, int depth) {
    return seq_to_json(v.begin(), v.end(), depth);
}
template <typename T>
inline std::string to_json(const std::deque<T>& v, int depth) {
    return "{\"$type\":\"queue\",\"items\":" + seq_to_json(v.begin(), v.end(), depth) + "}";
}
template <typename T>
inline std::string to_json(std::queue<T> q, int depth) {
    std::vector<T> items;
    while (!q.empty() && items.size() < 30) { items.push_back(q.front()); q.pop(); }
    return "{\"$type\":\"queue\",\"items\":" + seq_to_json(items.begin(), items.end(), depth) + "}";
}
template <typename T>
inline std::string to_json(std::stack<T> st, int depth) {
    std::vector<T> items;
    while (!st.empty() && items.size() < 30) { items.push_back(st.top()); st.pop(); }
    std::reverse(items.begin(), items.end());
    return "{\"$type\":\"stack\",\"items\":" + seq_to_json(items.begin(), items.end(), depth) + "}";
}
template <typename T, typename C, typename Cmp>
inline std::string to_json(std::priority_queue<T, C, Cmp> pq, int depth) {
    std::vector<T> items;
    while (!pq.empty() && items.size() < 30) { items.push_back(pq.top()); pq.pop(); }
    return "{\"$type\":\"heap\",\"items\":" + seq_to_json(items.begin(), items.end(), depth) + "}";
}
template <typename T>
inline std::string to_json(const std::set<T>& s, int depth) {
    return "{\"$type\":\"set\",\"items\":" + seq_to_json(s.begin(), s.end(), depth) + "}";
}
template <typename T>
inline std::string to_json(const std::unordered_set<T>& s, int depth) {
    return "{\"$type\":\"set\",\"items\":" + seq_to_json(s.begin(), s.end(), depth) + "}";
}
template <typename K, typename V>
inline std::string to_json(const std::map<K, V>& m, int depth) {
    if (depth >= 8) return "{}";
    std::string out = "{";
    int c = 0;
    for (const auto& kv : m) {
        if (c++ >= 20) break;
        if (c > 1) out += ",";
        std::ostringstream ks; ks << kv.first;
        out += "\"" + escape_json(ks.str()) + "\":" + to_json(kv.second, depth + 1);
    }
    return out + "}";
}
template <typename K, typename V>
inline std::string to_json(const std::unordered_map<K, V>& m, int depth) {
    if (depth >= 8) return "{}";
    std::string out = "{";
    int c = 0;
    for (const auto& kv : m) {
        if (c++ >= 20) break;
        if (c > 1) out += ",";
        std::ostringstream ks; ks << kv.first;
        out += "\"" + escape_json(ks.str()) + "\":" + to_json(kv.second, depth + 1);
    }
    return out + "}";
}

inline void emit(int line, const std::string& eventType, const std::string& varsJson) {
    std::cout << "PEBBLE_TRACE:{\"step\":" << step
              << ",\"line_number\":" << line
              << ",\"event_type\":\"" << eventType << "\""
              << ",\"local_vars\":" << varsJson
              << ",\"call_stack\":[";
    for (size_t i = 0; i < callStack.size(); ++i) {
        if (i > 0) std::cout << ",";
        const auto& f = callStack[i];
        std::cout << "{\"frame_id\":\"" << escape_json(f.frameId) << "\""
                  << ",\"func_name\":\"" << escape_json(f.funcName) << "\""
                  << ",\"depth\":" << f.depth
                  << ",\"line_number\":" << f.line
                  << ",\"status\":\"" << f.status << "\"";
        if (!f.returnValue.empty()) {
            std::cout << ",\"return_value\":" << f.returnValue;
        }
        std::cout << ",\"args\":{";
        for (size_t j = 0; j < f.args.size(); ++j) {
            if (j > 0) std::cout << ",";
            std::cout << "\"" << escape_json(f.args[j].first) << "\":" << f.args[j].second;
        }
        std::cout << "}}";
    }
    std::cout << "]}\n";
}

inline void trace(int line, const std::vector<std::pair<std::string, std::string>>& vars) {
    if (step >= MAX_STEPS) return;
    ++step;
    std::string vj = "{";
    for (size_t i = 0; i < vars.size(); ++i) {
        if (i > 0) vj += ",";
        vj += "\"" + escape_json(vars[i].first) + "\":" + vars[i].second;
    }
    vj += "}";
    emit(line, "line", vj);
}

inline void push_frame(const std::string& fn, int line, const std::vector<std::pair<std::string, std::string>>& args) {
    if (step >= MAX_STEPS) return;
    ++step;
    std::string pid = callStack.empty() ? "" : callStack.back().frameId;
    std::string fid = fn + "_" + std::to_string(++frameCounter);
    Frame f{fid, pid, fn, static_cast<int>(callStack.size()), line, "active", "", args};
    callStack.push_back(f);
    std::string vj = "{";
    for (size_t i = 0; i < args.size(); ++i) {
        if (i > 0) vj += ",";
        vj += "\"" + escape_json(args[i].first) + "\":" + args[i].second;
    }
    vj += "}";
    emit(line, "call", vj);
}

template <typename T>
inline T pop_frame(const std::string& fn, int line, T retVal) {
    if (!callStack.empty()) {
        callStack.back().status = "returned";
        callStack.back().returnValue = to_json(retVal);
        if (step < MAX_STEPS) {
            ++step;
            emit(line, "return", "{}");
        }
        callStack.pop_back();
    }
    return retVal;
}

inline void pop_frame_void(const std::string& fn, int line) {
    if (!callStack.empty()) {
        callStack.back().status = "returned";
        if (step < MAX_STEPS) {
            ++step;
            emit(line, "return", "{}");
        }
        callStack.pop_back();
    }
}

} // namespace pebble_tracer
"""


def _count_braces(line: str) -> Tuple[int, int]:
    clean = re.sub(r'"(?:\\.|[^"\\])*"', '""', line)
    clean = re.sub(r"'(?:\\.|[^'\\])*'", "''", clean)
    clean = re.sub(r"//.*$", "", clean)
    return clean.count("{"), clean.count("}")


def instrument_cpp_code(source_code: str, stdin_text: str = "") -> Tuple[str, bool]:
    """Instrument C++17 source code with scoped pebble_tracer calls."""
    wrapper_prefix_lines = 0
    if not _HAS_MAIN_RE.search(source_code):
        source_code = f"{source_code}\nint main() {{\n    return 0;\n}}"

    raw_lines = source_code.splitlines()
    output_lines: List[str] = [PEBBLE_CPP_TRACER_HEADER]

    scope_stack: List[Set[str]] = [set()]
    in_func = False
    curr_func: Optional[str] = None
    curr_ret_type: Optional[str] = None
    curr_func_depth = 0
    in_struct_or_class = False
    struct_depth = 0
    in_init_brace = False

    for idx, line in enumerate(raw_lines):
        line_num = max(1, (idx + 1) - wrapper_prefix_lines)
        stripped = line.strip()
        open_count, close_count = _count_braces(line)
        if (
            open_count > 0
            and open_count == close_count
            and stripped.endswith(";")
            and not re.match(r"^(?:if|for|while|else|do|switch)\b", stripped)
        ):
            open_count, close_count = 0, 0

        if not in_func and re.match(r"^(?:struct|class)\s+\w+", stripped) and open_count > close_count:
            in_struct_or_class = True
            struct_depth = len(scope_stack) + open_count

        if in_func and not in_init_brace and re.search(r"=\s*\{", stripped) and open_count > close_count and not re.match(r"^(?:if|for|while|else|do|switch)\b", stripped):
            in_init_brace = True

        m_func = _FUNC_DECL_RE.search(stripped) if not in_func else None
        func_params: List[str] = []
        is_user_func = False
        if m_func and m_func.group(2) not in ("if", "while", "for", "switch", "catch"):
            ret_t, f_name, params_str = m_func.groups()
            if close_count >= open_count:
                m_func = None
            else:
                in_func = True
                curr_func = f_name
                curr_ret_type = ret_t.strip()
                curr_func_depth = len(scope_stack) + open_count
                if params_str.strip() and params_str.strip() != "void":
                    for param in params_str.split(","):
                        tokens = param.strip().split()
                        if len(tokens) >= 2:
                            p_name = tokens[-1].lstrip("*&").rstrip("[]").strip()
                            if p_name:
                                func_params.append(p_name)
                is_user_func = f_name != "main"

        leading_closes = 1 if (stripped.startswith("}") and close_count > 0) else 0
        for _ in range(leading_closes):
            if len(scope_stack) > 1:
                scope_stack.pop()
        if in_struct_or_class and not in_func and len(scope_stack) < struct_depth:
            in_struct_or_class = False

        for _ in range(open_count):
            scope_stack.append(set())
        for p in func_params:
            if scope_stack:
                scope_stack[-1].add(p)

        is_braceless_for = stripped.startswith("for") and open_count == 0 and close_count == 0
        if not is_braceless_for and not m_func and in_func:
            m_var = _VAR_DECL_RE.match(stripped)
            if m_var:
                vname = m_var.group(1)
                if vname not in ("return", "using", "namespace", "include", "struct", "class"):
                    scope_stack[-1].add(vname)
            m_for = _FOR_LOOP_VAR_RE.search(stripped)
            if m_for and open_count > close_count:
                scope_stack[-1].add(m_for.group(1))

        indent = " " * (len(line) - len(stripped))
        line_to_add = line
        if curr_func and curr_func != "main":
            if stripped.startswith("return "):
                expr = stripped[len("return "):].rstrip(";").strip()
                if curr_ret_type != "void":
                    line_to_add = f'{indent}return pebble_tracer::pop_frame("{curr_func}", {line_num}, ({expr}));'
                else:
                    line_to_add = f'{indent}{{ pebble_tracer::pop_frame_void("{curr_func}", {line_num}); return; }}'
            elif stripped == "return;":
                line_to_add = f'{indent}{{ pebble_tracer::pop_frame_void("{curr_func}", {line_num}); return; }}'

        output_lines.append(line_to_add)

        if is_user_func:
            p_args = ", ".join(f'{{"{p}", pebble_tracer::to_json({p})}}' for p in func_params)
            output_lines.append(f'{indent}    pebble_tracer::push_frame("{curr_func}", {line_num}, {{{p_args}}});')

        should_trace = (
            in_func
            and not in_init_brace
            and stripped
            and not stripped.startswith("//")
            and not stripped.startswith("#")
            and not stripped.startswith("return")
            and not stripped.startswith("}")
            and not is_user_func
            and not is_braceless_for
            and (stripped.endswith(";") or open_count > close_count)
            and not re.match(r"^(?:else\s*\{|do\s*\{|\{)$", stripped)
        )
        if in_init_brace and stripped.endswith("};"):
            in_init_brace = False
            should_trace = True
        if should_trace:
            active_vars: List[str] = []
            for sc in scope_stack:
                for v in sc:
                    if v not in active_vars:
                        active_vars.append(v)
            if active_vars:
                v_pairs = ", ".join(f'{{"{v}", pebble_tracer::to_json({v})}}' for v in sorted(active_vars)[:12])
                output_lines.append(f"{indent}pebble_tracer::trace({line_num}, {{{v_pairs}}});")

        remaining_closes = close_count - leading_closes
        for _ in range(remaining_closes):
            if len(scope_stack) > 1:
                scope_stack.pop()
        if in_func and len(scope_stack) < curr_func_depth:
            in_func = False
            curr_func = None

    return "\n".join(output_lines), True
