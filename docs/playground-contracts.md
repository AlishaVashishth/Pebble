# Playground Structure Contracts

Every recognized structure in the Pebble Playground follows a general contract covering recognition, rendering, states, events, and captions. No special cases are keyed on program, class, or variable names (names are tie-breaking hints only).

## 1. Array (1D) & Searching / Sorting / Two Pointers / Sliding Window / Prefix Sums
- **Recognition:** 1D homogeneous list/array (`Array`, `List`, `int[]`, `vector<int>`) not matched as a heap, stack, queue, or output-only list. Usage of 2 index pointers (`left`/`right`, `i`/`j`) triggers `array_pointers`; contiguous window bounds trigger `sliding_window`.
- **Rendering:** `ArrayView` (`data-testid="panel-array"`, cells `data-testid="array-cell-<i>"` >= 44px, value text >= 16px, index labels >= 14px).
- **States:** `default`, `current`, `compared`, `swapped`, `settled`.
- **Events:** `set_value`, `move_pointer`, `set_window`, `compare`, `swap`, `highlight`.
- **Captions:** Derived from events and values (e.g., comparing indices/values, swapping values, moving pointers, window sum/best). Never generic `"Track x"` or `"Update x"`.

## 2. String
- **Recognition:** Primary string variable (`str`, `String`, `char[]`) traversed by pointers or sliding window.
- **Rendering:** `StringView` (`data-testid="panel-string"`), character cells >= 44px with index labels and pointer/window overlays.
- **States:** `default`, `current`, `window`, `matched`.
- **Events:** `move_pointer`, `set_window`, `highlight`.
- **Captions:** Character/window comparison and best-length updates with real characters and indices.

## 3. Matrix (2D Array / Grid / Spiral / Rotate / Islands / 2D DP)
- **Recognition:** 2D rectangular array (`list[list]`, `int[][]`, `vector<vector<int>>`) not classified as a binary adjacency matrix of a graph.
- **Rendering:** `MatrixView` (`data-testid="panel-matrix"`, `data-testid="matrix-grid"` with `data-rows`/`data-cols`, cells `data-testid="matrix-cell-<r>-<c>"` >= 44px). Includes row/col headers, shaded shrinking boundary frame (`data-testid="matrix-boundary-frame"`) when boundary scalars exist, visit-order badges, direction arrow (`data-testid="matrix-direction-arrow"`), and growing `Output so far` strip (`data-testid="matrix-output-strip"`).
- **States:** `unvisited`, `visited`, `path`, `current`.
- **Events:** `set_cell`, `highlight`, `set_value`.
- **Captions:** Direction moves and boundary shrinks in plain English, or DP recurrence values.

## 4. Hash Map & Hash Set
- **Recognition:** Dict/Map/HashMap or Set/HashSet (`dict`, `HashMap`, `unordered_map`, `set`, `HashSet`) used for lookup/frequency/membership.
- **Rendering:** `HashMapView` (`data-testid="panel-hashmap"`), key-value chips/rows with active/found highlighting.
- **States:** `default`, `active`, `found`.
- **Events:** `map_set`, `map_get`.
- **Captions:** Key insertion, frequency update, or lookup hit/miss with actual key and value.

## 5. Stack
- **Recognition:** Explicit stack (`Stack`, `ArrayDeque` used with `push`/`pop`, `list` used with `append`/`pop` LIFO) distinct from call stack.
- **Rendering:** `StackView` (`data-testid="panel-stack"`), vertical/horizontal stack items >= 44px with `TOP` marker.
- **States:** `default`, `top`, `highlighted`.
- **Events:** `push`, `pop`, `set_value`.
- **Captions:** Push/pop with actual pushed/popped item.

## 6. Queue / Deque / Circular Queue / Two-Stack Queue
- **Recognition:** `deque`, `Queue`, `LinkedList` (FIFO), `ArrayDeque` (FIFO), or paired `inStack`/`outStack`.
- **Rendering:** `QueueView` (`data-testid="panel-queue"`, items `data-testid="queue-item-<i>"` >= 44px) with `FRONT` and `BACK` markers.
- **States:** `default`, `front`, `enqueued`.
- **Events:** `enqueue`, `dequeue`, `set_value`.
- **Captions:** Enqueue/dequeue with actual node or item value.

## 7. Linked List (Singly, Doubly, Circular)
- **Recognition:** Object graph with `next` (and optional `prev`) references (`ListNode`, `Node`).
- **Rendering:** `LinkedListView` (`data-testid="panel-linkedlist"`), nodes with `next`/`prev` arrows, cycle indicator if cyclic, and pointer labels (`head`, `prev`, `curr`, `slow`, `fast`).
- **States:** `default`, `current`, `visited`.
- **Events:** `set_value`, `move_pointer`, `highlight`.
- **Captions:** Pointer advancement and link rewiring with node values.

## 8. Binary Tree, BST & Trie
- **Recognition:** Object graph with `left`/`right` (or `children` map/array for Trie), `tree_view` from tracer, or level-order tree array.
- **Rendering:** `TreeView` (`data-testid="panel-tree"`, nodes `data-testid="node-<id>"`), edges, visit-order badges, and pointer labels. BST/tree `insert` grows nodes monotonically as inserted; traversals show full tree from step 1.
- **States:** Five-state scheme (`unvisited`, `waiting`, `current`, `visited`, `finalized`) with second visual cues (dashed border, pulsing ring, check badge, double ring).
- **Events:** `set_value`, `visit_node`, `move_pointer`.
- **Captions:** Node visit, child traversal, or BST insertion comparison.

## 9. Heap & Priority Queue
- **Recognition:** `heapq` usage, `PriorityQueue`, `priority_queue`, or array with heap parent/child index arithmetic (`2*i+1`, `(i-1)//2`).
- **Rendering:** `HeapView` (`data-testid="panel-pq"`) renders BOTH `TreeView` (`data-testid="heap-tree"`) AND underlying array strip (`data-testid="heap-array"`, `data-testid="heap-array-cell-<i>"` >= 44px) with linked highlights, `Min-heap`/`Max-heap` badge (`data-testid="heap-kind"`), root marker, sorted-suffix region for heap sort, and `(priority, item)` formatting for PQ.
- **States:** `default`, `active`, `compared`, `swapped`, `sorted`.
- **Events:** `set_value`, `swap`, `compare`, `highlight`.
- **Captions:** Heap invariant rule in words plus swap/compare/pop action (`"In a min-heap a parent must be <= its children, so swap ..."`).

## 10. Graph (Adjacency List, Matrix, Edge List, Weighted, Union-Find)
- **Recognition:** Adjacency dict/list, square binary adjacency matrix with graph/BFS/DFS usage, edge list, or `graph_view` from tracer. All vertices (including isolated ones) are registered from step 1.
- **Rendering:** `GraphView` (`data-testid="panel-graph"`, nodes `data-testid="node-<id>"`) with stable circular layout, edge highlights, weight badges, `View as Graph | Matrix` toggle (`data-testid="graph-matrix-toggle"`) when ambiguous, and side cards (`panel-queue`/`panel-stack`, `panel-visited`, `panel-outputOrder`, or `DistanceTable` for Dijkstra).
- **States:** Five-state scheme (`unvisited`, `waiting`, `current`, `visited`, `finalized`) with second visual cues.
- **Events:** `visit_node`, `mark_edge`, `move_pointer`, `enqueue`, `dequeue`.
- **Captions:** Queue/stack pop, neighbor check, edge relaxation, and visit order with real node IDs.

## 11. Recursion & Backtracking (Call Stack + Recursion Tree)
- **Recognition:** User function appears >= 2 times on `call_stack` (depth >= 2). Branching recursion (a frame spawns >= 2 child frames) also builds `recursionTree`.
- **Rendering:** `CallStackView` (`data-testid="panel-callStack"`, frames `data-testid="stack-frame-<i>"`) with function name, args, line, depth, and return value; plus `RecursionTreeView` (`data-testid="panel-recursionTree"`) when branching.
- **States:** `active` (top frame), `waiting`, `returned`, `repeated` (overlapping subproblems).
- **Events:** `push`, `pop`, `return_value`, `set_value`.
- **Captions:** Function call with arguments, base case return, or recursive return value.
