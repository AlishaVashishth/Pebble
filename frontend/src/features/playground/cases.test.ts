import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshots } from './trace/engine.ts';
import { SLIDING_WINDOW_MAX_SUM_TRACE } from './trace/fixtures.ts';
import { Trace } from './trace/schema.ts';
import { validateTrace } from './trace/validator.ts';

// (1) Java BFS on a binary tree with Node(left, right) and a Queue
const JAVA_BFS_TREE_TRACE: Trace = {
  title: 'Java BFS on Binary Tree',
  pattern: 'queue_bfs',
  structures: [
    {
      id: 'tree',
      type: 'tree',
      initial: [
        { id: '1', val: 3, leftId: '2', rightId: '3' },
        { id: '2', val: 9 },
        { id: '3', val: 20, leftId: '4', rightId: '5' },
        { id: '4', val: 15 },
        { id: '5', val: 7 },
      ],
    },
    { id: 'queue', type: 'queue', initial: ['1'] },
  ],
  steps: [
    { narration: 'Start with root node 3 in the queue.', codeLine: 3, events: [{ op: 'highlight', target: 'tree', node: '1' }] },
    { narration: 'Dequeue node 3 and visit it.', codeLine: 5, events: [{ op: 'dequeue', target: 'queue' }, { op: 'visit_node', target: 'tree', node: '1' }] },
    { narration: 'Enqueue left child 9 and right child 20.', codeLine: 7, events: [{ op: 'enqueue', target: 'queue', item: '2' }, { op: 'enqueue', target: 'queue', item: '3' }] },
    { narration: 'Dequeue node 9 and visit it.', codeLine: 5, events: [{ op: 'dequeue', target: 'queue' }, { op: 'visit_node', target: 'tree', node: '2' }] },
    { narration: 'Dequeue node 20 and visit it.', codeLine: 5, events: [{ op: 'dequeue', target: 'queue' }, { op: 'visit_node', target: 'tree', node: '3' }] },
    { narration: 'Enqueue children 15 and 7 of node 20.', codeLine: 7, events: [{ op: 'enqueue', target: 'queue', item: '4' }, { op: 'enqueue', target: 'queue', item: '5' }] },
    { narration: 'Dequeue node 15 and visit it.', codeLine: 5, events: [{ op: 'dequeue', target: 'queue' }, { op: 'visit_node', target: 'tree', node: '4' }] },
    { narration: 'Dequeue node 7 and visit it to finish BFS.', codeLine: 5, events: [{ op: 'dequeue', target: 'queue' }, { op: 'visit_node', target: 'tree', node: '5' }, { op: 'return_value', target: 'tree', value: [3, 9, 20, 15, 7] }] },
  ],
};

// (2) Java First Missing Positive with cyclic sort
const JAVA_FIRST_MISSING_POSITIVE_TRACE: Trace = {
  title: 'First Missing Positive (Cyclic Sort)',
  pattern: 'array_pointers',
  structures: [
    { id: 'nums', type: 'array', initial: [3, 4, -1, 1] },
    { id: 'i', type: 'scalar', initial: 0 },
    { id: 'correctIndex', type: 'scalar', initial: 2 },
  ],
  steps: [
    { narration: 'At i = 0, nums[0] = 3 belongs at correctIndex = 3 - 1 = 2.', codeLine: 4, events: [{ op: 'move_pointer', target: 'nums', pointer: 'i', index: 0 }, { op: 'set_value', target: 'correctIndex', value: 2 }] },
    { narration: 'Swap nums[0] (3) with nums[2] (-1) to place 3 at index 2.', codeLine: 6, events: [{ op: 'swap', target: 'nums', indices: [0, 2] }] },
    { narration: 'Now nums[0] = -1 is not positive; move i to 1.', codeLine: 8, events: [{ op: 'set_value', target: 'i', value: 1 }, { op: 'move_pointer', target: 'nums', pointer: 'i', index: 1 }, { op: 'set_value', target: 'correctIndex', value: 3 }] },
    { narration: 'At i = 1, nums[1] = 4 belongs at index 3; swap nums[1] and nums[3].', codeLine: 6, events: [{ op: 'swap', target: 'nums', indices: [1, 3] }] },
    { narration: 'nums[1] = 1 belongs at index 0; swap nums[1] and nums[0].', codeLine: 6, events: [{ op: 'swap', target: 'nums', indices: [1, 0] }] },
    { narration: 'Scan array: index 1 holds -1 instead of 2, so return 2.', codeLine: 11, events: [{ op: 'compare', target: 'nums', indices: [1, 1] }, { op: 'return_value', target: 'nums', value: 2 }] },
  ],
};

// (3) Python DFS recursion on a tree
const PYTHON_DFS_TREE_TRACE: Trace = {
  title: 'Python DFS Recursion on Tree',
  pattern: 'recursion',
  structures: [
    { id: 'callStack', type: 'recursion', initial: [] },
    { id: 'tree', type: 'tree', initial: [{ id: '1', val: 1, leftId: '2', rightId: '3' }, { id: '2', val: 2 }, { id: '3', val: 3 }] },
  ],
  steps: [
    { narration: 'Call dfs(1).', codeLine: 1, events: [{ op: 'push', target: 'callStack', frame: { fn: 'dfs', n: 1 } }, { op: 'visit_node', target: 'tree', node: '1' }] },
    { narration: 'Recurse left to dfs(2).', codeLine: 3, events: [{ op: 'push', target: 'callStack', frame: { fn: 'dfs', n: 2 } }, { op: 'visit_node', target: 'tree', node: '2' }] },
    { narration: 'Return from dfs(2).', codeLine: 4, events: [{ op: 'pop', target: 'callStack' }] },
    { narration: 'Recurse right to dfs(3).', codeLine: 5, events: [{ op: 'push', target: 'callStack', frame: { fn: 'dfs', n: 3 } }, { op: 'visit_node', target: 'tree', node: '3' }] },
    { narration: 'Unwind dfs(3) and return traversal [1, 2, 3].', codeLine: 6, events: [{ op: 'pop', target: 'callStack' }, { op: 'return_value', target: 'callStack', value: [1, 2, 3] }] },
  ],
};

// (4) Linked list reversal
const LINKED_LIST_REVERSAL_TRACE: Trace = {
  title: 'Reverse Linked List',
  pattern: 'linkedlist',
  structures: [
    {
      id: 'list',
      type: 'linkedlist',
      initial: [
        { id: 'n1', val: 1, nextId: 'n2' },
        { id: 'n2', val: 2, nextId: 'n3' },
        { id: 'n3', val: 3, nextId: null },
      ],
    },
  ],
  steps: [
    { narration: 'Start with curr at node 1.', codeLine: 2, events: [{ op: 'move_pointer', target: 'list', pointer: 'curr', node: 'n1' }] },
    { narration: 'Save next = node 2 and reverse node 1 next pointer to null.', codeLine: 4, events: [{ op: 'move_pointer', target: 'list', pointer: 'next', node: 'n2' }, { op: 'set_value', target: 'list', value: [{ id: 'n1', val: 1, nextId: null }, { id: 'n2', val: 2, nextId: 'n3' }, { id: 'n3', val: 3, nextId: null }] }] },
    { narration: 'Advance prev to node 1 and curr to node 2.', codeLine: 6, events: [{ op: 'move_pointer', target: 'list', pointer: 'prev', node: 'n1' }, { op: 'move_pointer', target: 'list', pointer: 'curr', node: 'n2' }] },
    { narration: 'Reverse node 2 next pointer to node 1.', codeLine: 5, events: [{ op: 'set_value', target: 'list', value: [{ id: 'n1', val: 1, nextId: null }, { id: 'n2', val: 2, nextId: 'n1' }, { id: 'n3', val: 3, nextId: null }] }] },
    { narration: 'Reverse node 3 next pointer to node 2 and return head node 3.', codeLine: 8, events: [{ op: 'move_pointer', target: 'list', pointer: 'head', node: 'n3' }, { op: 'set_value', target: 'list', value: [{ id: 'n1', val: 1, nextId: null }, { id: 'n2', val: 2, nextId: 'n1' }, { id: 'n3', val: 3, nextId: 'n2' }] }, { op: 'return_value', target: 'list', value: [3, 2, 1] }] },
  ],
};

// (5) Two Sum
const TWO_SUM_TRACE: Trace = {
  title: 'Two Sum',
  pattern: 'hashmap',
  structures: [
    { id: 'nums', type: 'array', initial: [2, 7, 11, 15] },
    { id: 'seen', type: 'hashmap', initial: {} },
    { id: 'target', type: 'scalar', initial: 9 },
    { id: 'i', type: 'scalar', initial: 0 },
  ],
  steps: [
    { narration: 'At i = 0, need = 9 - 2 = 7; not in map.', codeLine: 2, events: [{ op: 'map_get', target: 'seen', key: '7' }] },
    { narration: 'Store 2 -> 0 in seen.', codeLine: 4, events: [{ op: 'map_set', target: 'seen', key: '2', value: 0 }] },
    { narration: 'At i = 1, need = 9 - 7 = 2; found 2 at index 0!', codeLine: 3, events: [{ op: 'set_value', target: 'i', value: 1 }, { op: 'map_get', target: 'seen', key: '2' }] },
    { narration: 'Return [0, 1].', codeLine: 3, events: [{ op: 'return_value', target: 'nums', value: [0, 1] }] },
  ],
};

test('Fixture 1: Java BFS on binary tree (8 steps)', () => {
  assert.equal(validateTrace(JAVA_BFS_TREE_TRACE).valid, true);
  const snaps = buildSnapshots(JAVA_BFS_TREE_TRACE);
  assert.equal(JAVA_BFS_TREE_TRACE.steps.length, 8);
  assert.deepEqual(snaps[8].structures.tree.visitedNodes, ['1', '2', '3', '4', '5']);
  assert.deepEqual(snaps[8].structures.queue.value, []);
});

test('Fixture 2: Java First Missing Positive cyclic sort (6 steps)', () => {
  assert.equal(validateTrace(JAVA_FIRST_MISSING_POSITIVE_TRACE).valid, true);
  const snaps = buildSnapshots(JAVA_FIRST_MISSING_POSITIVE_TRACE);
  assert.equal(JAVA_FIRST_MISSING_POSITIVE_TRACE.steps.length, 6);
  assert.equal(snaps[6].structures.nums.returnValue, 2);
});

test('Fixture 3: Python DFS recursion on tree (5 steps)', () => {
  assert.equal(validateTrace(PYTHON_DFS_TREE_TRACE).valid, true);
  const snaps = buildSnapshots(PYTHON_DFS_TREE_TRACE);
  assert.equal(PYTHON_DFS_TREE_TRACE.steps.length, 5);
  assert.deepEqual(snaps[5].structures.tree.visitedNodes, ['1', '2', '3']);
});

test('Fixture 4: Linked list reversal (5 steps)', () => {
  assert.equal(validateTrace(LINKED_LIST_REVERSAL_TRACE).valid, true);
  const snaps = buildSnapshots(LINKED_LIST_REVERSAL_TRACE);
  assert.equal(LINKED_LIST_REVERSAL_TRACE.steps.length, 5);
  assert.equal(snaps[5].structures.list.nodePointers.head, 'n3');
  assert.deepEqual(snaps[5].structures.list.returnValue, [3, 2, 1]);
});

test('Fixture 5: Two Sum (4 steps)', () => {
  assert.equal(validateTrace(TWO_SUM_TRACE).valid, true);
  const snaps = buildSnapshots(TWO_SUM_TRACE);
  assert.equal(TWO_SUM_TRACE.steps.length, 4);
  assert.deepEqual(snaps[4].structures.nums.returnValue, [0, 1]);
});

test('Fixture 6: Sliding window (4 steps)', () => {
  assert.equal(validateTrace(SLIDING_WINDOW_MAX_SUM_TRACE).valid, true);
  const snaps = buildSnapshots(SLIDING_WINDOW_MAX_SUM_TRACE);
  assert.equal(SLIDING_WINDOW_MAX_SUM_TRACE.steps.length, 4);
  assert.equal(snaps[4].structures.maxSum.returnValue, 9);
});
