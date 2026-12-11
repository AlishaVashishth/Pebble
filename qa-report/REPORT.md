# Playground Catalog QA Report

- **Total**: 64 programs | **PASS**: 62 | **FAIL**: 2
- **Re-run command**: `cd Pebble/frontend && npm run playground:qa`
- **Known limitations**: Covers Python 3 and Java 21 local execution; C++ / JS execution uses LLM fallback and is not included in the local tracer catalog.

## Counts per Category

| Category | Pass | Fail |
|---|---|---|
| graphs | 5 | 0 |
| trees | 4 | 0 |
| sorting_binary_search | 4 | 0 |
| queue | 3 | 0 |
| matrix_dp | 3 | 1 |
| array_two_pointers | 4 | 0 |
| hashing | 3 | 0 |
| stack | 5 | 0 |
| linked_lists | 7 | 0 |
| recursion | 11 | 0 |
| sliding_window | 4 | 0 |
| problem_mode | 9 | 1 |

## All Programs (Failures Listed First)

| Program | Category | Lang | Mode | Steps | Chip | Panels | Status | Notes |
|---|---|---|---|---|---|---|---|---|
| number_of_islands_py | matrix_dp | python | code | 0 |  |  | FAIL | Missing output-card on last step; Missing expected panel panel-matrix; Console error: [Playground] Invalid trace: [Trace "structures" must be a non-empty array., Trace "steps" must be a non-empty array.] |
| problem_number_of_islands | problem_mode | python | problem | 0 |  |  | FAIL | Missing output-card on last step; Missing expected panel panel-matrix; Console error: [Playground] Invalid trace: [Trace "structures" must be a non-empty array., Trace "steps" must be a non-empty array.] |
| bfs_graph_py | graphs | python | code | 20 | BFS on a graph | panel-graph, panel-queue, panel-visited, panel-outputOrder | PASS | All checks passed |
| bfs_tree_java | trees | java | code | 20 | BFS on a binary tree | panel-tree, panel-queue, panel-visited, panel-outputOrder | PASS | All checks passed |
| binary_search_py | sorting_binary_search | python | code | 8 | Two Pointers | panel-array | PASS | All checks passed |
| bst_insert_py | trees | python | code | 17 | DFS (recursion) | panel-tree, panel-visited, panel-outputOrder, panel-callStack | PASS | All checks passed |
| bubble_sort_py | sorting_binary_search | python | code | 37 | Two Pointers | panel-array | PASS | All checks passed |
| circular_queue_py | queue | python | code | 10 | BFS on a graph | panel-queue | PASS | All checks passed |
| climbing_stairs_dp_py | matrix_dp | python | code | 10 | Two Pointers | panel-array | PASS | All checks passed |
| coin_change_dp_py | matrix_dp | python | code | 22 | Two Pointers | panel-array | PASS | All checks passed |
| connected_components_py | graphs | python | code | 24 | BFS on a graph | panel-graph, panel-queue, panel-visited, panel-outputOrder | PASS | All checks passed |
| container_water_py | array_two_pointers | python | code | 34 | Two Pointers | panel-array | PASS | All checks passed |
| contains_duplicate_py | hashing | python | code | 8 | Hash map lookup | panel-array, panel-hashmap | PASS | All checks passed |
| daily_temperatures_py | stack | python | code | 24 | Recursion | panel-stack, panel-array | PASS | All checks passed |
| dfs_graph_py | graphs | python | code | 43 | DFS (recursion) | panel-graph, panel-visited, panel-outputOrder, panel-callStack | PASS | All checks passed |
| dfs_tree_java | trees | java | code | 26 | DFS (recursion) | panel-tree, panel-visited, panel-outputOrder, panel-callStack | PASS | All checks passed |
| dijkstra_java | graphs | java | code | 43 | Dijkstra shortest path | panel-graph, panel-pq | PASS | All checks passed |
| dijkstra_py | graphs | python | code | 51 | Dijkstra shortest path | panel-graph, panel-pq | PASS | All checks passed |
| doubly_linked_insert_py | linked_lists | python | code | 16 | Linked List | panel-linkedlist | PASS | All checks passed |
| factorial_java | recursion | java | code | 8 | Recursion | panel-callStack | PASS | All checks passed |
| fibonacci_java | recursion | java | code | 45 | Recursion | panel-recursionTree, panel-callStack | PASS | All checks passed |
| fibonacci_py | recursion | python | code | 63 | Recursion | panel-recursionTree, panel-callStack | PASS | All checks passed |
| first_bad_version_bs_py | sorting_binary_search | python | code | 6 | Two Pointers | panel-array | PASS | All checks passed |
| first_missing_positive_java | sorting_binary_search | java | code | 15 | Two Pointers | panel-array | PASS | All checks passed |
| grid_paths_dp_py | matrix_dp | python | code | 23 | Matrix | panel-matrix | PASS | All checks passed |
| linked_list_cycle_py | linked_lists | python | code | 15 | Linked List | panel-linkedlist | PASS | All checks passed |
| linked_list_merge_py | linked_lists | python | code | 27 | Linked List | panel-linkedlist | PASS | All checks passed |
| linked_list_middle_py | linked_lists | python | code | 19 | Linked List | panel-linkedlist | PASS | All checks passed |
| linked_list_remove_nth_py | linked_lists | python | code | 31 | Linked List | panel-linkedlist | PASS | All checks passed |
| linked_list_reverse_java | linked_lists | java | code | 18 | Linked List | panel-linkedlist | PASS | All checks passed |
| linked_list_reverse_py | linked_lists | python | code | 28 | Linked List | panel-linkedlist | PASS | All checks passed |
| longest_substring_java | sliding_window | java | code | 45 | Sliding Window | panel-string, panel-hashmap | PASS | All checks passed |
| longest_substring_py | sliding_window | python | code | 42 | Sliding Window | panel-string, panel-hashmap | PASS | All checks passed |
| max_sum_subarray_py | sliding_window | python | code | 14 | Sliding Window | panel-array | PASS | All checks passed |
| memo_fib_py | recursion | python | code | 60 | Recursion | panel-recursionTree, panel-callStack | PASS | All checks passed |
| min_size_subarray_py | sliding_window | python | code | 39 | Sliding Window | panel-array | PASS | All checks passed |
| min_stack_py | stack | python | code | 16 | Recursion | panel-stack, panel-array | PASS | All checks passed |
| move_zeroes_py | array_two_pointers | python | code | 18 | Two Pointers | panel-array | PASS | All checks passed |
| moving_average_queue_py | queue | python | code | 17 | BFS on a graph | panel-queue | PASS | All checks passed |
| mutual_recursion_java | recursion | java | code | 10 | Recursion | panel-callStack | PASS | All checks passed |
| permutations_py | recursion | python | code | 63 | Recursion | panel-recursionTree, panel-callStack | PASS | All checks passed |
| power_recursion_py | recursion | python | code | 13 | Recursion | panel-callStack | PASS | All checks passed |
| problem_bfs_graph | problem_mode | python | problem | 20 | BFS on a graph | panel-graph, panel-queue, panel-visited, panel-outputOrder | PASS | All checks passed |
| problem_binary_search | problem_mode | python | problem | 8 | Two Pointers | panel-array | PASS | All checks passed |
| problem_climbing_stairs | problem_mode | python | problem | 10 | Two Pointers | panel-array | PASS | All checks passed |
| problem_fibonacci | problem_mode | python | problem | 63 | Recursion | panel-recursionTree, panel-callStack | PASS | All checks passed |
| problem_linked_list_reverse | problem_mode | python | problem | 28 | Linked List | panel-linkedlist | PASS | All checks passed |
| problem_longest_substring | problem_mode | python | problem | 42 | Sliding Window | panel-string, panel-hashmap | PASS | All checks passed |
| problem_max_sum_subarray | problem_mode | python | problem | 14 | Sliding Window | panel-array | PASS | All checks passed |
| problem_two_sum | problem_mode | python | problem | 9 | Hash map lookup | panel-array, panel-hashmap | PASS | All checks passed |
| problem_valid_parentheses | problem_mode | python | problem | 14 | Recursion | panel-stack | PASS | All checks passed |
| queue_two_stacks_java | queue | java | code | 7 | Recursion | panel-stack, panel-queue | PASS | All checks passed |
| remove_duplicates_java | array_two_pointers | java | code | 12 | Two Pointers | panel-array | PASS | All checks passed |
| rpn_java | stack | java | code | 19 | Recursion | panel-stack, panel-array | PASS | All checks passed |
| solution_recursion_java | recursion | java | code | 8 | Recursion | panel-callStack | PASS | All checks passed |
| subsets_py | recursion | python | code | 50 | DFS (recursion) | panel-graph, panel-visited, panel-outputOrder, panel-callStack | PASS | All checks passed |
| tail_recursion_java | recursion | java | code | 9 | Recursion | panel-callStack | PASS | All checks passed |
| tower_of_hanoi_py | recursion | python | code | 39 | Recursion | panel-recursionTree, panel-callStack | PASS | All checks passed |
| tree_height_py | trees | python | code | 21 | DFS (recursion) | panel-tree, panel-visited, panel-outputOrder, panel-callStack | PASS | All checks passed |
| two_sum_java | hashing | java | code | 9 | Hash map lookup | panel-array, panel-hashmap | PASS | All checks passed |
| two_sum_py | hashing | python | code | 9 | Hash map lookup | panel-array, panel-hashmap | PASS | All checks passed |
| two_sum_sorted_py | array_two_pointers | python | code | 16 | Two Pointers | panel-array | PASS | All checks passed |
| valid_parentheses_java | stack | java | code | 16 | Recursion | panel-stack | PASS | All checks passed |
| valid_parentheses_py | stack | python | code | 14 | Recursion | panel-stack | PASS | All checks passed |
