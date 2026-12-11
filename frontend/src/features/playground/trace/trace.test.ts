import test from 'node:test';
import assert from 'node:assert/strict';
import { applyStep, buildSnapshots, createInitialState } from './engine.ts';
import {
  FACTORIAL_RECURSION_TRACE,
  SAMPLE_TRACES,
  SLIDING_WINDOW_MAX_SUM_TRACE,
  TWO_POINTERS_TRACE,
} from './fixtures.ts';
import { Trace } from './schema.ts';
import { validateTrace } from './validator.ts';

test('all 3 sample traces pass validation', () => {
  for (const sample of SAMPLE_TRACES) {
    const res = validateTrace(sample);
    assert.equal(res.valid, true, `Expected "${sample.title}" to be valid`);
  }
});

test('validator normalizes codeLine 0, null, and negative to undefined without failing', () => {
  const traceWithBadCodeLines = {
    title: 'CodeLine Normalization',
    pattern: 'array_pointers',
    structures: [{ id: 'arr', type: 'array', initial: [1, 2, 3] }],
    steps: [
      { narration: 'Step with codeLine 0', codeLine: 0, events: [{ op: 'highlight', target: 'arr', index: 0 }] },
      { narration: 'Step with codeLine null', codeLine: null, events: [{ op: 'highlight', target: 'arr', index: 1 }] },
      { narration: 'Step with negative codeLine', codeLine: -3, events: [{ op: 'highlight', target: 'arr', index: 2 }] },
      { narration: 'Step with valid codeLine', codeLine: 4, events: [{ op: 'highlight', target: 'arr', index: 0 }] },
    ],
  };

  const res = validateTrace(traceWithBadCodeLines);
  assert.equal(res.valid, true);
  if (res.valid) {
    assert.equal(res.trace.steps[0].codeLine, undefined);
    assert.equal(res.trace.steps[1].codeLine, undefined);
    assert.equal(res.trace.steps[2].codeLine, undefined);
    assert.equal(res.trace.steps[3].codeLine, 4);
  }
});

test('validator skips unknown ops with warning instead of failing whole trace', () => {
  const traceWithUnknownOp = {
    title: 'Unknown Op Skip',
    pattern: 'array_pointers',
    structures: [{ id: 'arr', type: 'array', initial: [1, 2] }],
    steps: [
      {
        narration: 'Has one unknown op and one valid op',
        codeLine: 1,
        events: [
          { op: 'made_up_op', target: 'arr' },
          { op: 'highlight', target: 'arr', index: 1 },
        ],
      },
    ],
  };

  const res = validateTrace(traceWithUnknownOp);
  assert.equal(res.valid, true);
  if (res.valid) {
    assert.equal(res.trace.steps[0].events.length, 1);
    assert.equal(res.trace.steps[0].events[0].op, 'highlight');
  }
});

test('validator rejects truly malformed traces with clear errors (no silent fallback)', () => {
  const nullRes = validateTrace(null);
  assert.equal(nullRes.valid, false);
  if (!nullRes.valid) {
    assert.ok(nullRes.errors.length > 0);
  }

  const badTrace = {
    title: '',
    pattern: 'unknown_pattern',
    structures: [{ id: 'a', type: 'array', initial: [1, 2] }],
    steps: [
      {
        narration: 'Bad step',
        events: [{ op: 'highlight', target: 'missing_id' }],
      },
    ],
  };

  const badRes = validateTrace(badTrace);
  assert.equal(badRes.valid, false);
  if (!badRes.valid) {
    assert.ok(badRes.errors.some((e) => e.includes('title')));
    assert.ok(badRes.errors.some((e) => e.includes('pattern')));
    assert.ok(badRes.errors.some((e) => e.includes('missing_id')));
  }
});

test('valid 12-step BFS trace plays through all 12 steps', () => {
  const bfs12: Trace = {
    title: 'BFS of a Graph (12 steps)',
    pattern: 'graph',
    structures: [
      {
        id: 'graph',
        type: 'graph',
        initial: {
          nodes: [{ id: '0' }, { id: '1' }, { id: '2' }, { id: '3' }],
          edges: [
            { from: '0', to: '1' },
            { from: '0', to: '2' },
            { from: '1', to: '3' },
          ],
        },
      },
      { id: 'queue', type: 'queue', initial: [] },
    ],
    steps: [
      { narration: 'Step 1: Enqueue start node 0.', codeLine: 1, events: [{ op: 'enqueue', target: 'queue', item: '0' }] },
      { narration: 'Step 2: Visit node 0.', codeLine: 2, events: [{ op: 'visit_node', target: 'graph', node: '0' }] },
      { narration: 'Step 3: Dequeue 0 to explore neighbors.', codeLine: 3, events: [{ op: 'dequeue', target: 'queue' }] },
      { narration: 'Step 4: Traverse edge 0->1.', codeLine: 4, events: [{ op: 'mark_edge', target: 'graph', from: '0', to: '1' }] },
      { narration: 'Step 5: Enqueue neighbor 1.', codeLine: 5, events: [{ op: 'enqueue', target: 'queue', item: '1' }] },
      { narration: 'Step 6: Traverse edge 0->2.', codeLine: 4, events: [{ op: 'mark_edge', target: 'graph', from: '0', to: '2' }] },
      { narration: 'Step 7: Enqueue neighbor 2.', codeLine: 5, events: [{ op: 'enqueue', target: 'queue', item: '2' }] },
      { narration: 'Step 8: Dequeue 1 and visit it.', codeLine: 3, events: [{ op: 'dequeue', target: 'queue' }, { op: 'visit_node', target: 'graph', node: '1' }] },
      { narration: 'Step 9: Traverse edge 1->3.', codeLine: 4, events: [{ op: 'mark_edge', target: 'graph', from: '1', to: '3' }] },
      { narration: 'Step 10: Enqueue neighbor 3.', codeLine: 5, events: [{ op: 'enqueue', target: 'queue', item: '3' }] },
      { narration: 'Step 11: Dequeue 2 and visit it.', codeLine: 3, events: [{ op: 'dequeue', target: 'queue' }, { op: 'visit_node', target: 'graph', node: '2' }] },
      { narration: 'Step 12: Dequeue 3 and visit it to finish BFS.', codeLine: 3, events: [{ op: 'dequeue', target: 'queue' }, { op: 'visit_node', target: 'graph', node: '3' }] },
    ],
  };

  const res = validateTrace(bfs12);
  assert.equal(res.valid, true);
  const snapshots = buildSnapshots(bfs12);
  assert.equal(snapshots.length, 13);
  const last = snapshots[12];
  assert.deepEqual(last.structures.graph.visitedNodes, ['0', '1', '2', '3']);
  assert.deepEqual(last.structures.graph.markedEdges, ['0->1', '0->2', '1->3']);
  assert.deepEqual(last.structures.queue.value, []);
});

test('applyStep is pure and does not mutate previous state', () => {
  const initial = createInitialState(TWO_POINTERS_TRACE);
  const afterStep0 = applyStep(initial, TWO_POINTERS_TRACE.steps[0]);

  assert.deepEqual(initial.structures.nums.pointers, {});
  assert.deepEqual(afterStep0.structures.nums.pointers, { left: 0, right: 5 });
  assert.equal(afterStep0.stepIndex, 0);
});

test('buildSnapshots supports deterministic forward and backward lookup for Two Pointers', () => {
  const snapshots = buildSnapshots(TWO_POINTERS_TRACE);
  assert.equal(snapshots.length, TWO_POINTERS_TRACE.steps.length + 1);
  assert.deepEqual(snapshots[2].structures.nums.pointers, { left: 0, right: 4 });
  assert.deepEqual(snapshots[snapshots.length - 1].structures.nums.returnValue, [2, 3]);
  assert.deepEqual(snapshots[1].structures.nums.pointers, { left: 0, right: 5 });
});

test('Sliding Window trace updates window range and maxSum accurately', () => {
  const snapshots = buildSnapshots(SLIDING_WINDOW_MAX_SUM_TRACE);
  assert.deepEqual(snapshots[1].structures.arr.window, [0, 2]);
  assert.equal(snapshots[1].structures.windowSum.value, 8);
  assert.deepEqual(snapshots[3].structures.arr.window, [2, 4]);
  assert.equal(snapshots[3].structures.maxSum.value, 9);
  assert.equal(snapshots[snapshots.length - 1].structures.maxSum.returnValue, 9);
});

test('Factorial Recursion trace pushes and unwinds stack frames to 24', () => {
  const snapshots = buildSnapshots(FACTORIAL_RECURSION_TRACE);
  const peakFrames = snapshots[4].structures.callStack.value as Array<{ fn: string; n: number }>;
  assert.equal(peakFrames.length, 4);
  assert.equal(snapshots[4].structures.callStack.returnValue, 1);
  const finalFrames = snapshots[7].structures.callStack.value as Array<{ fn: string; n: number }>;
  assert.equal(finalFrames.length, 1);
  assert.equal(snapshots[7].structures.callStack.returnValue, 24);
});
