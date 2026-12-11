# Playground Variant Matrix Diagnosis (Phase 0)

Generated from real backend `execute_code()` traces (`Pebble/tests/playground/variants/run_variants.py`) and real Playwright headless Chromium UI checks (`Pebble/frontend/src/features/playground/qa/runVariantDiagnosis.mjs`) at `1440x900`.

## Variant × Language Grid

| Variant | Python | Java | C++ | First Failing Layer (Failures) |
|---|---|---|---|---|
| `bfs_adj_list` | OK | OK | FAIL | C++: `tracer` (`execute_cpp` has no tracer + `g++` missing -> `FileNotFoundError`) |
| `bfs_adj_matrix` | FAIL | — | — | `tracer/adapter` (`mat` 2D 0/1 matrix not recognized as `graph`) |
| `bfs_edge_list` | FAIL | — | — | `tracer/adapter` (`edge_list` / `g` not recognized as `graph`) |
| `bfs_incremental_isolated` | FAIL | — | — | `tracer/adapter` (`g = {0: [], ...}` isolated nodes & empty adj lists ignored) |
| `bfs_string_labels` | FAIL | — | — | `tracer/adapter` (`network = {"A": [...]}` ignored by name/type heuristics) |
| `bfs_1_indexed` | — | FAIL | — | `tracer/adapter` (`Map<Integer, List<Integer>> net` ignored) |
| `tree_hand_built` | OK | OK | FAIL | C++: `tracer` (`execute_cpp` has no tracer / `g++` missing) |
| `tree_bst_insert` | — | OK | — | — |
| `tree_level_order_array` | OK | — | — | — |
| `tree_dict` | FAIL | — | — | `tracer/adapter` (`{"val": ..., "left": ..., "right": ...}` not extracted as tree) |
| `heap_library_min` | FAIL | FAIL | FAIL | Py/Java: `adapter/detector` (`panel-array` instead of `panel-pq`); C++: `tracer` |
| `heap_hand_written` | FAIL | — | — | `adapter/detector` (`panel-array` instead of `panel-pq`) |
| `heap_sort` | FAIL | — | — | `adapter/detector` (`panel-recursionTree, panel-callStack` instead of `panel-pq`) |
| `matrix_spiral` | OK* | FAIL | FAIL | Java: `panelRegistry/detector` (empty panels); C++: `tracer`; Py*: missing trail/boundaries/output |
| `matrix_rotate` | OK* | — | — | Py*: missing trail/output |
| `recursion_factorial` | OK | — | FAIL | C++: `tracer` |
| `recursion_factorial_instance` | — | OK | — | — |
| `recursion_sum_digits` | OK | — | — | — |

## Root-Cause Clusters

1. **Cluster 1 — Name/Type-dependent Graph Recognition (`tracer.py`, `runner.py`, `traceAdapter.ts`)**:
   - Graph detection relies on variable names (`graph`, `adj`, `edges`) or `graph_view`, missing `network`/`net`/`g`, `Map<K, List<K>>` in Java, square 0/1 adjacency matrices, edge lists `[[u, v], ...]`, string-labeled adjacency dicts, and graphs with isolated nodes (`adj[3] = []`) where nodes were only derived from edges.
2. **Cluster 2 — Tree Extraction Misses Dict Trees & Incremental/C++ Pointers (`tracer.py`, `traceAdapter.ts`)**:
   - `_is_tree_node()` only checks `hasattr(val, "__dict__")`, ignoring dict-based trees (`{"val": ..., "left": ..., "right": ...}`).
3. **Cluster 3 — Heap / PriorityQueue Not Recognized as `pq` (`java_tracer.py`, `traceAdapter.ts`, `panelRegistry.ts`, `VisualizationStage.tsx`)**:
   - `heapq` lists, Java `PriorityQueue`, hand-written array heaps (`2*i+1`, `2*i+2`, `(i-1)//2`), and `heap_sort` are all emitted/adapted as plain `array` (or `callStack` for `heap_sort`), and `panelRegistry.ts` does not prioritize or render `pq` with a dual Tree + Array heap view.
4. **Cluster 4 — Java 2D Matrix Not Recognized (`java_tracer.py`, `runner.py`, `traceAdapter.ts`)**:
   - Java `int[][] mat` is serialized or adapted in a way that fails matrix detection in `traceAdapter.ts` / `panelRegistry.ts`, resulting in an empty stage for `matrix_spiral_java`.
5. **Cluster 5 — C++ Tracer Missing & Unhandled Missing `g++` (`runner.py`, `sandbox.py`)**:
   - `execute_cpp` returns `trace_steps=[]`, `trace_available=False`, and `run_subprocess` raises an uncaught `FileNotFoundError` when `g++` is not installed.
6. **Cluster 6 — Matrix Traversal & Readability Gaps (`StageRenderer.tsx`, `VariablesStrip.tsx`, `VisualizationStage.tsx`)**:
   - Matrix view lacks path trail, visit-order numbers, direction arrow, active boundary frame (`top/bottom/left/right`), and "Output so far" strip.
   - Null/uninitialized variables leak into the variables/input areas, and visual cards lack Zoom (`+`, `-`, `Fit`) and Focus controls with enforced minimum font/cell sizes.
