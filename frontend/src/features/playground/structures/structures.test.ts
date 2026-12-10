import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { detectStructureKind } from './detect.ts';
import {
  isRawObjectRef,
  sanitizeObjectRef,
  serializeLinkedListObject,
  serializeTreeObject,
} from './serialize.ts';
import { buildLineAwareCaption, buildTeachingCaption } from '../trace/captions.ts';
import { createInitialState } from '../trace/engine.ts';
import { Trace } from '../trace/schema.ts';
import { adaptExecutionTrace, detectPattern } from '../adapters/traceAdapter.ts';
import { reconstructFromLocals } from './reconstruct.ts';
import { containsForbiddenDebugText, formatValue } from '../utils/formatValue.ts';
import { buildSnapshots } from '../trace/engine.ts';
import { computeTraversalTimeline } from './traversalState.ts';

test('detectStructureKind identifies tree, linkedlist, graph, queue, stack, matrix, heap, hashmap, array', () => {
  assert.equal(detectStructureKind({ val: 1, left: null, right: null }), 'tree');
  assert.equal(detectStructureKind({ val: 1, next: null }), 'linkedlist');
  assert.equal(detectStructureKind({ nodes: [], edges: [] }), 'graph');
  assert.equal(detectStructureKind([1, 2], 'queue', 'Queue<Integer> queue = new LinkedList<>();'), 'queue');
  assert.equal(detectStructureKind([1, 2], 'stack', 'Stack<Integer> stack = new Stack<>();'), 'stack');
  assert.equal(detectStructureKind([[1, 2], [3, 4]], 'grid'), 'matrix');
  assert.equal(detectStructureKind([1, 3, 5], 'heap', 'PriorityQueue<Integer> heap'), 'heap');
  assert.equal(detectStructureKind({ a: 1 }, 'seen'), 'hashmap');
  assert.equal(detectStructureKind([1, 2, 3], 'nums'), 'array');
});

test('object-reference sanitizer removes all @ and 0x object refs', () => {
  assert.equal(isRawObjectRef('Main$Node@1fb3ebeb'), true);
  assert.equal(isRawObjectRef('<__main__.Node object at 0x000001A2B3C4>'), true);
  assert.equal(isRawObjectRef('node 3'), false);

  const cleanJava = String(sanitizeObjectRef('Main$Node@1fb3ebeb'));
  const cleanPy = String(sanitizeObjectRef('<__main__.Node object at 0x000001A2B3C4>'));
  assert.equal(cleanJava.includes('@'), false);
  assert.equal(cleanPy.includes('0x'), false);

  const treeNodes = serializeTreeObject({
    val: 10,
    left: { val: 5, left: null, right: null },
    right: { val: 15, left: null, right: null },
  });
  assert.equal(treeNodes.length, 3);
  assert.equal(treeNodes[0].val, 10);

  const listNodes = serializeLinkedListObject({
    val: 1,
    next: { val: 2, next: { val: 3, next: null } },
  });
  assert.equal(listNodes.length, 3);
  assert.equal(listNodes[0].nextId, listNodes[1].id);
});

test('caption generator never produces generic Update <var> captions and uses real values', () => {
  const sampleTrace: Trace = {
    title: 'Caption Test',
    pattern: 'queue_bfs',
    structures: [
      { id: 'tree', type: 'tree', initial: [{ id: '1', val: 7 }] },
      { id: 'queue', type: 'queue', initial: [7] },
    ],
    steps: [
      {
        narration: 'Process node 7 from the front of the queue.',
        events: [{ op: 'dequeue', target: 'queue' }, { op: 'visit_node', target: 'tree', node: '1' }],
      },
    ],
  };

  const prev = createInitialState(sampleTrace);
  const caption = buildTeachingCaption(sampleTrace.steps[0], prev, prev);
  assert.equal(/^Update\s+\w+/i.test(caption.doing), false);
  assert.ok(caption.doing.includes('7'));
  assert.ok(caption.why.length > 0);
  assert.ok(caption.result.length > 0);
});

test('reconstructFromLocals builds tree + queue of values and maps node vars to pointers', () => {
  const rootObj = {
    $id: 1,
    $class: 'Node',
    fields: {
      val: 1,
      left: { $id: 2, $class: 'Node', fields: { val: 2, left: null, right: null } },
      right: { $id: 3, $class: 'Node', fields: { val: 3, left: null, right: null } },
    },
  };
  const recon = reconstructFromLocals({
    root: rootObj,
    curr: { $ref: 1 },
    q: { $type: 'queue', items: [{ $ref: 2 }, { $ref: 3 }] },
  });

  assert.ok(recon.tree);
  assert.equal(recon.tree.nodes.length, 3);
  assert.equal(recon.tree.pointers.root, '1');
  assert.equal(recon.tree.pointers.curr, '1');
  assert.ok(recon.queue);
  assert.deepEqual(recon.queue.values, [2, 3]);
  assert.equal('root' in recon.scalars, false);
  assert.equal('curr' in recon.scalars, false);
});

test('Java BFS on binary tree object graph detects queue_bfs (not recursion) and generates clean captions', () => {
  const javaCode = `import java.util.*;
public class Main {
  static class Node { int val; Node left, right; }
  public static void main(String[] args) {
    Node root = new Node(1);
    Queue<Node> q = new LinkedList<>();
    q.add(root);
    while (!q.isEmpty()) {
      Node curr = q.poll();
      if (curr.left != null) q.add(curr.left);
    }
  }
}`;

  const rootGraph = {
    $id: 1,
    $class: 'Node',
    fields: {
      val: 1,
      left: { $id: 2, $class: 'Node', fields: { val: 2, left: null, right: null } },
      right: null,
    },
  };

  const rawSteps = [
    {
      step: 1,
      line_number: 7,
      local_vars: { root: rootGraph, q: { $type: 'queue', items: [{ $ref: 1 }] } },
      description: 'add root',
      call_stack: [{ func_name: 'main', args: {}, depth: 0 }],
    },
    {
      step: 2,
      line_number: 9,
      local_vars: { root: rootGraph, curr: { $ref: 1 }, q: { $type: 'queue', items: [] } },
      description: 'poll',
      call_stack: [{ func_name: 'main', args: {}, depth: 0 }],
    },
    {
      step: 3,
      line_number: 10,
      local_vars: { root: rootGraph, curr: { $ref: 1 }, q: { $type: 'queue', items: [{ $ref: 2 }] } },
      description: 'add left',
      call_stack: [{ func_name: 'main', args: {}, depth: 0 }],
    },
  ];

  assert.equal(detectPattern(rawSteps, javaCode), 'queue_bfs');
  const adapted = adaptExecutionTrace(rawSteps, javaCode, 'Java BFS');
  assert.equal(adapted.trace.pattern, 'queue_bfs');
  assert.ok(adapted.trace.structures.some((s) => s.type === 'tree'));
  assert.ok(adapted.trace.structures.some((s) => s.type === 'queue'));

  // Forbidden-output check on line-aware captions
  const state = createInitialState(adapted.trace);
  const c1 = buildLineAwareCaption('q.add(root);', adapted.trace.steps[0].events, state, state);
  assert.equal(/^Set\s+\w+\s+to/i.test(c1.doing), false);
  assert.equal(c1.doing.includes('@'), false);
  assert.equal(/^Update\s+\w+/i.test(c1.doing), false);
});

test('formatValue formats Pair, Node, MAX_VALUE, and arrays without forbidden text', () => {
  assert.equal(formatValue(null), 'null');
  assert.equal(formatValue(2147483647), '∞');
  assert.equal(formatValue(Infinity), '∞');
  assert.equal(
    formatValue({ $id: 1, $class: 'Pair', fields: { node: 1, weight: 2 } }),
    '(1, w2)'
  );
  assert.equal(
    formatValue({ $id: 2, $class: 'Node', fields: { val: 5, left: null } }),
    'node 5'
  );
  assert.equal(formatValue([1, 2, 3, 4, 5, 6, 7]), '[1, 2, 3, 4, 5, …]');
  assert.equal(containsForbiddenDebugText('[object Object]'), true);
  assert.equal(containsForbiddenDebugText('{"$id":1,"$class":"Node"}'), true);
  assert.equal(containsForbiddenDebugText('Main$Node@1fb3ebeb'), true);
  assert.equal(containsForbiddenDebugText('(1, w2) and node 5'), false);
});

test('Java Dijkstra fixture reconstructs weighted graph, dist[], PriorityQueue and produces clean captions', () => {
  const dijkstraCode = [
    'PriorityQueue<Pair> pq = new PriorityQueue<>();',
    'int[] dist = {0, 2147483647, 2147483647};',
    'pq.add(new Pair(0, 0));',
    'while (!pq.isEmpty()) {',
    '  Pair top = pq.poll();',
    '  int u = top.node; int d = top.dist;',
    '  for (Pair edge : adj.get(u)) {',
    '    int v = edge.node; int w = edge.weight;',
    '    if (dist[u] + w < dist[v]) {',
    '      dist[v] = dist[u] + w;',
    '      pq.add(new Pair(v, dist[v]));',
    '    }',
    '  }',
    '}',
  ].join('\n');

  const adjGraph = [
    [{ $id: 10, $class: 'Pair', fields: { node: 1, weight: 2 } }, { $id: 11, $class: 'Pair', fields: { node: 2, weight: 5 } }],
    [{ $id: 12, $class: 'Pair', fields: { node: 2, weight: 1 } }],
    [],
  ];

  const rawSteps = [
    {
      step: 1,
      line_number: 3,
      local_vars: {
        adj: adjGraph,
        dist: [0, 2147483647, 2147483647],
        pq: { $type: 'heap', items: [{ $id: 20, $class: 'Pair', fields: { node: 0, dist: 0 } }] },
      },
      description: 'add start',
      call_stack: [{ func_name: 'main', args: {}, depth: 0 }],
    },
    {
      step: 2,
      line_number: 5,
      local_vars: {
        adj: adjGraph,
        dist: [0, 2147483647, 2147483647],
        u: 0,
        d: 0,
        pq: { $type: 'heap', items: [] },
      },
      description: 'poll 0',
      call_stack: [{ func_name: 'main', args: {}, depth: 0 }],
    },
    {
      step: 3,
      line_number: 10,
      local_vars: {
        adj: adjGraph,
        dist: [0, 2, 2147483647],
        u: 0,
        d: 0,
        v: 1,
        w: 2,
        pq: { $type: 'heap', items: [{ $id: 21, $class: 'Pair', fields: { node: 1, dist: 2 } }] },
      },
      description: 'relax 0->1',
      call_stack: [{ func_name: 'main', args: {}, depth: 0 }],
    },
    {
      step: 4,
      line_number: 10,
      local_vars: {
        adj: adjGraph,
        dist: [0, 2, 5],
        u: 0,
        d: 0,
        v: 2,
        w: 5,
        pq: {
          $type: 'heap',
          items: [
            { $id: 21, $class: 'Pair', fields: { node: 1, dist: 2 } },
            { $id: 22, $class: 'Pair', fields: { node: 2, dist: 5 } },
          ],
        },
      },
      description: 'relax 0->2',
      call_stack: [{ func_name: 'main', args: {}, depth: 0 }],
    },
  ];

  const recon0 = reconstructFromLocals(rawSteps[0].local_vars);
  assert.ok(recon0.weightedGraph);
  assert.equal(recon0.weightedGraph.nodes.length, 3);
  assert.equal(recon0.weightedGraph.edges.length, 3);
  assert.equal(recon0.weightedGraph.edges[0].weight, 2);

  assert.equal(detectPattern(rawSteps, dijkstraCode), 'dijkstra');
  const adapted = adaptExecutionTrace(rawSteps, dijkstraCode, 'Java Dijkstra');
  assert.equal(adapted.trace.pattern, 'dijkstra');
  assert.ok(adapted.trace.structures.some((s) => s.id === 'graph' && s.type === 'graph'));
  assert.ok(adapted.trace.structures.some((s) => s.id === 'dist' && s.type === 'array'));
  assert.ok(adapted.trace.structures.some((s) => s.id === 'pq' && s.type === 'queue'));

  const snapshots = buildSnapshots(adapted.trace);
  const codeLines = dijkstraCode.split('\n');
  for (let i = 0; i < adapted.trace.steps.length; i++) {
    const st = snapshots[i + 1];
    const prevSt = snapshots[i];
    const line = st.codeLine ? codeLines[st.codeLine - 1] || '' : '';
    const cap = buildLineAwareCaption(line, adapted.trace.steps[i].events, st, prevSt);
    assert.equal(containsForbiddenDebugText(cap.doing), false);
    assert.equal(containsForbiddenDebugText(cap.why), false);
    assert.equal(containsForbiddenDebugText(cap.result), false);
  }
});

test('Java DFS on 7-node binary tree tracks monotonic visited states, callStack push/pop, and Prev/Next consistency', () => {
  const dfsCode = [
    'void dfs(Node node) {',
    '  if (node == null) return;',
    '  System.out.println(node.val);',
    '  dfs(node.left);',
    '  dfs(node.right);',
    '}',
  ].join('\n');

  const n4 = { $id: 4, $class: 'Node', fields: { val: 4, left: null, right: null } };
  const n5 = { $id: 5, $class: 'Node', fields: { val: 5, left: null, right: null } };
  const n6 = { $id: 6, $class: 'Node', fields: { val: 6, left: null, right: null } };
  const n7 = { $id: 7, $class: 'Node', fields: { val: 7, left: null, right: null } };
  const n2 = { $id: 2, $class: 'Node', fields: { val: 2, left: n4, right: n5 } };
  const n3 = { $id: 3, $class: 'Node', fields: { val: 3, left: n6, right: n7 } };
  const root = { $id: 1, $class: 'Node', fields: { val: 1, left: n2, right: n3 } };

  const visitOrder = [
    { id: 1, line: 3 },
    { id: 2, line: 3 },
    { id: 4, line: 3 },
    { id: 5, line: 3 },
    { id: 3, line: 3 },
    { id: 6, line: 3 },
    { id: 7, line: 3 },
  ];

  const rawSteps = visitOrder.map((v, idx) => ({
    step: idx + 1,
    line_number: v.line,
    local_vars: { root, node: { $ref: v.id } },
    description: `visit ${v.id}`,
    call_stack: [
      { func_name: 'main', args: {}, depth: 0, line_number: 1 },
      { func_name: 'dfs', args: { node: { $ref: v.id } }, depth: 1, line_number: 3 },
      ...(idx > 0 ? [{ func_name: 'dfs', args: { node: { $ref: v.id } }, depth: 2, line_number: 4 }] : []),
    ],
  }));

  const recons = rawSteps.map((s) => reconstructFromLocals(s.local_vars));
  const timeline = computeTraversalTimeline(rawSteps, recons, 'recursion');
  assert.deepEqual(timeline[timeline.length - 1].visitedOrder, ['1', '2', '4', '5', '3', '6', '7']);
  for (let i = 1; i < timeline.length; i++) {
    assert.ok(timeline[i].visitedOrder.length >= timeline[i - 1].visitedOrder.length);
  }

  const adapted = adaptExecutionTrace(rawSteps, dfsCode, 'Java DFS');
  assert.ok(adapted.trace.structures.some((s) => s.type === 'tree'));
  assert.ok(adapted.trace.structures.some((s) => s.id === 'callStack' && s.type === 'recursion'));

  const snapshots = buildSnapshots(adapted.trace);
  // Prev / Next determinism: jumping back and forward gives identical visitedNodes
  const finalVisited = snapshots[snapshots.length - 1].structures.tree.visitedNodes;
  assert.deepEqual(finalVisited, ['1', '2', '4', '5', '3', '6', '7']);
  assert.deepEqual(snapshots[1].structures.tree.visitedNodes, ['1']);
  assert.deepEqual(snapshots[3].structures.tree.visitedNodes, ['1', '2', '4']);
});

test('Explicit Stack structure registers stack type and emits push/pop events', () => {
  const stackCode = 'Stack<Integer> st = new Stack<>();\nst.push(1);\nst.push(2);\nst.pop();';
  const rawSteps = [
    { step: 1, line_number: 2, local_vars: { st: { $type: 'stack', items: [1] } }, description: 'push 1', call_stack: [] },
    { step: 2, line_number: 3, local_vars: { st: { $type: 'stack', items: [1, 2] } }, description: 'push 2', call_stack: [] },
    { step: 3, line_number: 4, local_vars: { st: { $type: 'stack', items: [1] } }, description: 'pop', call_stack: [] },
  ];
  const adapted = adaptExecutionTrace(rawSteps, stackCode, 'Explicit Stack');
  assert.ok(adapted.trace.structures.some((s) => s.type === 'stack'));
  const snapshots = buildSnapshots(adapted.trace);
  assert.deepEqual(snapshots[2].structures.stack.value, [1, 2]);
  assert.deepEqual(snapshots[3].structures.stack.value, [1]);
});

test('Dijkstra 5-node regression finishes with dist=[0,2,3,8,6], all nodes finalized, empty PQ; truncated trace marks incomplete', () => {
  const code = [
    'PriorityQueue<Pair> pq = new PriorityQueue<>();',
    'int[] dist = {0, 2147483647, 2147483647, 2147483647, 2147483647};',
    'pq.add(new Pair(0, 0));',
    'while (!pq.isEmpty()) {',
    '  Pair top = pq.poll();',
    '  int u = top.node; int d = top.dist;',
    '  for (Pair e : adj.get(u)) {',
    '    if (dist[u] + e.weight < dist[e.node]) { dist[e.node] = dist[u] + e.weight; pq.add(new Pair(e.node, dist[e.node])); }',
    '  }',
    '}',
  ].join('\n');

  const p = (id: number, node: number, weight: number) => ({
    $id: id,
    $class: 'Pair',
    fields: { node, weight },
  });

  // adj {0:[1(w2),2(w4)],1:[0(w2),2(w1),3(w7)],2:[0(w4),1(w1),4(w3)],3:[1(w7),4(w2)],4:[2(w3),3(w2)]}
  const adj = [
    [p(10, 1, 2), p(11, 2, 4)],
    [p(12, 0, 2), p(13, 2, 1), p(14, 3, 7)],
    [p(15, 0, 4), p(16, 1, 1), p(17, 4, 3)],
    [p(18, 1, 7), p(19, 4, 2)],
    [p(20, 2, 3), p(21, 3, 2)],
  ];
  const pqItem = (id: number, node: number, dist: number) => ({
    $id: id,
    $class: 'Pair',
    fields: { node, dist },
  });
  const INF = 2147483647;

  const fullSteps = [
    { step: 1, line_number: 3, local_vars: { adj, dist: [0, INF, INF, INF, INF], pq: { $type: 'heap', items: [pqItem(30, 0, 0)] } }, description: 'init', call_stack: [] },
    { step: 2, line_number: 5, local_vars: { adj, dist: [0, INF, INF, INF, INF], u: 0, pq: { $type: 'heap', items: [] } }, description: 'poll 0', call_stack: [] },
    { step: 3, line_number: 8, local_vars: { adj, dist: [0, 2, 4, INF, INF], u: 0, v: 1, w: 2, pq: { $type: 'heap', items: [pqItem(31, 1, 2), pqItem(32, 2, 4)] } }, description: 'relax 0->1,0->2', call_stack: [] },
    { step: 4, line_number: 5, local_vars: { adj, dist: [0, 2, 4, INF, INF], u: 1, pq: { $type: 'heap', items: [pqItem(32, 2, 4)] } }, description: 'poll 1', call_stack: [] },
    { step: 5, line_number: 8, local_vars: { adj, dist: [0, 2, 3, 9, INF], u: 1, v: 2, w: 1, pq: { $type: 'heap', items: [pqItem(33, 2, 3), pqItem(32, 2, 4), pqItem(34, 3, 9)] } }, description: 'relax 1->2,1->3', call_stack: [] },
    { step: 6, line_number: 5, local_vars: { adj, dist: [0, 2, 3, 9, INF], u: 2, pq: { $type: 'heap', items: [pqItem(32, 2, 4), pqItem(34, 3, 9)] } }, description: 'poll 2', call_stack: [] },
    { step: 7, line_number: 8, local_vars: { adj, dist: [0, 2, 3, 9, 6], u: 2, v: 4, w: 3, pq: { $type: 'heap', items: [pqItem(32, 2, 4), pqItem(35, 4, 6), pqItem(34, 3, 9)] } }, description: 'relax 2->4', call_stack: [] },
    { step: 8, line_number: 5, local_vars: { adj, dist: [0, 2, 3, 9, 6], u: 4, pq: { $type: 'heap', items: [pqItem(34, 3, 9)] } }, description: 'poll 4', call_stack: [] },
    { step: 9, line_number: 8, local_vars: { adj, dist: [0, 2, 3, 8, 6], u: 4, v: 3, w: 2, pq: { $type: 'heap', items: [pqItem(36, 3, 8), pqItem(34, 3, 9)] } }, description: 'relax 4->3', call_stack: [] },
    { step: 10, line_number: 5, local_vars: { adj, dist: [0, 2, 3, 8, 6], u: 3, pq: { $type: 'heap', items: [] } }, description: 'poll 3', call_stack: [] },
  ];

  const completeRes = adaptExecutionTrace(fullSteps, code, 'Dijkstra Complete');
  assert.equal(completeRes.trace.pattern, 'dijkstra');
  assert.equal(completeRes.trace.incomplete, undefined);
  const completeSnaps = buildSnapshots(completeRes.trace);
  const finalSnap = completeSnaps[completeSnaps.length - 1];
  assert.deepEqual(finalSnap.structures.dist.value, [0, 2, 3, 8, 6]);
  assert.deepEqual(finalSnap.structures.pq.value, []);
  for (const nid of ['0', '1', '2', '3', '4']) {
    assert.ok(finalSnap.structures.graph.visitedNodes.includes(nid));
  }

  // Truncated / incomplete run stopping at step 5 while PQ is still non-empty
  const partialRes = adaptExecutionTrace(fullSteps.slice(0, 5), code, 'Dijkstra Partial');
  assert.equal(partialRes.trace.incomplete, true);
  assert.ok(partialRes.trace.incompleteReason);
});

test('Recorded real Java fixtures: DFS tree colors, BFS tree level order, factorial(4) stack returns, and explicit Stack DFS', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const rawJson = fs.readFileSync(path.join(here, 'fixtures_java_trace.json'), 'utf8');
  const fixtures = JSON.parse(rawJson) as Record<string, { code: string; trace_steps: any[] }>;

  // (a) DFS recursion on 7-node binary tree
  const dfsAdapted = adaptExecutionTrace(fixtures.dfs_tree.trace_steps, fixtures.dfs_tree.code, 'DFS Tree');
  const dfsSnaps = buildSnapshots(dfsAdapted.trace);
  assert.equal((dfsAdapted.trace.structures.find((s) => s.id === 'tree')?.initial as any[]).length, 7);
  const dfsFinalTree = dfsSnaps[dfsSnaps.length - 1].structures.tree;
  assert.deepEqual(dfsFinalTree.visitedNodes, ['1', '2', '4', '5', '3', '6', '7']);
  // Monotonic visited & Prev rewind consistency
  for (let i = 1; i < dfsSnaps.length; i++) {
    assert.ok(dfsSnaps[i].structures.tree.visitedNodes.length >= dfsSnaps[i - 1].structures.tree.visitedNodes.length);
  }
  const midIdx = dfsSnaps.findIndex((s) => s.structures.tree.visitedNodes.length === 3);
  assert.ok(midIdx > 0);
  assert.deepEqual(dfsSnaps[midIdx].structures.tree.visitedNodes, ['1', '2', '4']);
  assert.equal(dfsSnaps[midIdx].structures.tree.nodePointers.curr, '4');

  // (b) BFS on 7-node binary tree with Queue
  const bfsAdapted = adaptExecutionTrace(fixtures.bfs_tree.trace_steps, fixtures.bfs_tree.code, 'BFS Tree');
  const bfsSnaps = buildSnapshots(bfsAdapted.trace);
  assert.deepEqual(bfsSnaps[bfsSnaps.length - 1].structures.tree.visitedNodes, ['1', '2', '3', '4', '5', '6', '7']);

  // (c) factorial(4) recursion: pushes 4 frames and returns 1, 2, 6, 24
  const factAdapted = adaptExecutionTrace(fixtures.factorial.trace_steps, fixtures.factorial.code, 'Factorial');
  const factSnaps = buildSnapshots(factAdapted.trace);
  const frameLens = factSnaps.slice(1).map((s) => (s.structures.callStack.value as any[]).length);
  assert.deepEqual(frameLens, [1, 2, 3, 4, 4, 3, 2, 1]);
  const returnVals = factSnaps.slice(1).map((s) => s.structures.callStack.returnValue).filter((v) => v !== undefined);
  assert.deepEqual(returnVals, [1, 2, 6, 24]);

  // (d) DFS with explicit Stack
  const stackAdapted = adaptExecutionTrace(fixtures.stack_dfs.trace_steps, fixtures.stack_dfs.code, 'Stack DFS');
  const stackSnaps = buildSnapshots(stackAdapted.trace);
  assert.ok(stackAdapted.trace.structures.some((s) => s.type === 'stack'));
  assert.ok(stackSnaps.some((s) => Array.isArray(s.structures.stack?.value) && s.structures.stack.value.length >= 2));
  assert.deepEqual(stackSnaps[stackSnaps.length - 1].structures.tree.visitedNodes, ['1', '2', '4', '5', '3', '6', '7']);
});
