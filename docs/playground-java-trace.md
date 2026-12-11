# Playground Java & Python Tracing Pipeline

## How Java Execution & Tracing Works
1. **Endpoint**: `POST /playground/execute` (`backend/app/api/playground.py`) calls `execute_code()` in `backend/app/execution/runner.py`.
2. **Instrumentation**: `instrument_java_code()` (`backend/app/execution/java_tracer.py`) injects a companion `PebbleTracer` class alongside the user's Java class and inserts `PebbleTracer.trace(line, ...)` and `PebbleTracer.pushFrame(...)` / `popFrame(...)` calls.
3. **Compilation & Subprocess**: `runner.py` compiles with `javac` and runs `java` in an isolated subprocess (`backend/app/execution/sandbox.py`), collecting `PEBBLE_TRACE:<json>` lines from stdout.
4. **Enrichment**: `runner.py` parses each JSON line into `TraceStep` (`line_number`, `local_vars`, `pointers`, `queue_view`, `call_stack`, `operation_type`, `explanation`) and returns `ExecuteResponse` to the frontend.

## Root Cause of `"Main$Node@1fb3ebeb"` & Empty Queue/Tree
In `java_tracer.py`, `PebbleTracer.formatVal(Object val)` previously fell through to:
```java
return "\"" + String.valueOf(val).replace("\"", "\\\"").replace("\n", "\\n") + "\"";
```
For a Java BFS on a binary tree (`Node root = new Node(1); Queue<Node> q = new LinkedList<>();`), a raw step emitted:
```json
{
  "line_number": 9,
  "event": "line",
  "local_vars": {
    "root": "Main$Node@1fb3ebeb",
    "q": ["Main$Node@1fb3ebeb"]
  }
}
```
Because `root` and `q` elements were stringified with `Object.toString()`, the frontend could not reconstruct a `tree` or `queue` of node values, and `call_stack` from `main` triggered the `recursion` fallback.
