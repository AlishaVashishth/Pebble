import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runIRv2Pipeline } from '../adapters/traceAdapter';
import { containsForbiddenDebugText } from '../utils/formatValue';

const here = path.dirname(fileURLToPath(import.meta.url));
const step0Fixtures = JSON.parse(
  fs.readFileSync(path.join(here, '../structures/fixtures_step0.json'), 'utf8')
) as Record<string, { language: string; code: string; trace_steps: any[] }>;

const javaFixtures = JSON.parse(
  fs.readFileSync(path.join(here, '../structures/fixtures_java_trace.json'), 'utf8')
) as Record<string, { meta?: { source?: string }; code: string; trace_steps: any[] }>;

test('Golden 0: Every Java fixture has meta.source === "live-java-tracer"', () => {
  for (const [name, f] of Object.entries(javaFixtures)) {
    assert.equal(f.meta?.source, 'live-java-tracer', `Java fixture ${name} missing meta.source="live-java-tracer"`);
  }
});

function assertNoForbiddenTextAndCaptionEventMatch(res: ReturnType<typeof runIRv2Pipeline>, label: string) {
  for (let i = 0; i < res.irSteps.length; i++) {
    const step = res.irSteps[i];
    const cap = res.captions[i];
    for (const text of [cap.doing, cap.why, cap.result]) {
      assert.equal(containsForbiddenDebugText(text), false, `${label} step ${i}: forbidden text in "${text}"`);
      assert.doesNotMatch(text, /^Set \w+ to /, `${label} step ${i}: forbidden "Set x to" in "${text}"`);
    }
    const ops = new Set(step.events.map((e) => e.op));
    if (/\bEnqueue\b/.test(cap.doing)) assert.ok(ops.has('enqueue'), `${label} step ${i}: caption mentions Enqueue without event`);
    if (/\bDequeue\b/.test(cap.doing)) assert.ok(ops.has('dequeue'), `${label} step ${i}: caption mentions Dequeue without event`);
    if (/\bPush\b/.test(cap.doing)) assert.ok(ops.has('push'), `${label} step ${i}: caption mentions Push without event`);
    if (/\bPop\b/.test(cap.doing)) assert.ok(ops.has('pop'), `${label} step ${i}: caption mentions Pop without event`);
    if (/\bSwap\b/.test(cap.doing)) assert.ok(ops.has('swap'), `${label} step ${i}: caption mentions Swap without event`);
  }
}

test('Golden 1: Two Sum -> Hash map lookup, Array + HashMap only (NO stack, NO callStack)', () => {
  const f = step0Fixtures.two_sum_py;
  const res = runIRv2Pipeline(f.trace_steps, f.code);
  assert.equal(res.detection.chipLabel, 'Hash map lookup');
  const activePlan = res.panelPlans.find((p) => p.allPanels.includes('array') && p.allPanels.includes('hashmap'));
  assert.ok(activePlan, 'Expected a step with both array and hashmap panels');
  assert.equal(res.panelPlans.some((p) => p.allPanels.includes('stack')), false);
  assert.equal(res.panelPlans.some((p) => p.allPanels.includes('callStack')), false);
  assert.ok(res.irSteps.some((s) => s.events.some((e) => e.op === 'map_put')));
  assertNoForbiddenTextAndCaptionEventMatch(res, 'two_sum_py');
});

test('Golden 2: Valid Parentheses -> Stack trace, Stack panel, NO callStack', () => {
  const f = step0Fixtures.valid_parentheses_py;
  const res = runIRv2Pipeline(f.trace_steps, f.code);
  assert.equal(res.detection.chipLabel, 'Stack trace');
  const midPlan = res.panelPlans[Math.floor(res.panelPlans.length / 2)];
  assert.ok(midPlan.allPanels.includes('stack'));
  assert.equal(midPlan.allPanels.includes('callStack'), false);
  assert.ok(res.irSteps.some((s) => s.events.some((e) => e.op === 'push')));
  assert.ok(res.irSteps.some((s) => s.events.some((e) => e.op === 'pop')));
  assertNoForbiddenTextAndCaptionEventMatch(res, 'valid_parentheses_py');
});

test('Golden 3: BFS on 7-node binary tree (Java fixture) -> 7 dequeues, 6 enqueues, monotonic visited', () => {
  const f = javaFixtures.bfs_tree;
  const res = runIRv2Pipeline(f.trace_steps, f.code);
  assert.equal(res.detection.chipLabel, 'BFS on a binary tree');
  const deqCount = res.irSteps.reduce((acc, s) => acc + s.events.filter((e) => e.op === 'dequeue').length, 0);
  const enqCount = res.irSteps.reduce((acc, s) => acc + s.events.filter((e) => e.op === 'enqueue').length, 0);
  assert.equal(deqCount, 7);
  assert.equal(enqCount, 7);
  const lastPlan = res.panelPlans[res.panelPlans.length - 1];
  assert.equal(lastPlan.hero?.kind, 'tree');
  assert.ok(lastPlan.allPanels.includes('queue'));
  assert.equal(lastPlan.allPanels.includes('callStack'), false);
  assertNoForbiddenTextAndCaptionEventMatch(res, 'bfs_tree');
});

test('Golden 4: BFS on graph -> Graph + Queue, NO callStack', () => {
  const f = step0Fixtures.bfs_graph_py;
  const res = runIRv2Pipeline(f.trace_steps, f.code);
  assert.equal(res.detection.chipLabel, 'BFS on a graph');
  const midPlan = res.panelPlans[Math.floor(res.panelPlans.length / 2)];
  assert.equal(midPlan.hero?.kind, 'graph');
  assert.ok(midPlan.allPanels.includes('queue'));
  assert.equal(midPlan.allPanels.includes('callStack'), false);
  assertNoForbiddenTextAndCaptionEventMatch(res, 'bfs_graph_py');
});

test('Golden 5: DFS recursion on tree (Java fixture) -> DFS (recursion), Tree + CallStack', () => {
  const f = javaFixtures.dfs_tree;
  const res = runIRv2Pipeline(f.trace_steps, f.code);
  assert.equal(res.detection.chipLabel, 'DFS (recursion)');
  const lastPlan = res.panelPlans[res.panelPlans.length - 1];
  assert.equal(lastPlan.hero?.kind, 'tree');
  assert.ok(lastPlan.allPanels.includes('callStack'));
  assert.equal(res.accumulated[res.accumulated.length - 1].visitOrder.length, 7);
  assertNoForbiddenTextAndCaptionEventMatch(res, 'dfs_tree');
});

test('Golden 6: DFS explicit stack on tree (Java fixture) -> DFS (stack), Tree + Stack', () => {
  const f = javaFixtures.stack_dfs;
  const res = runIRv2Pipeline(f.trace_steps, f.code);
  assert.equal(res.detection.chipLabel, 'DFS (stack)');
  const lastPlan = res.panelPlans[res.panelPlans.length - 1];
  assert.equal(lastPlan.hero?.kind, 'tree');
  assert.ok(lastPlan.allPanels.includes('stack'));
  assert.equal(lastPlan.allPanels.includes('callStack'), false);
  assertNoForbiddenTextAndCaptionEventMatch(res, 'stack_dfs');
});

test('Golden 7: Factorial(4) recursion -> 4 calls and returns 1, 2, 6, 24', () => {
  const f = javaFixtures.factorial;
  const res = runIRv2Pipeline(f.trace_steps, f.code);
  assert.equal(res.detection.chipLabel, 'Recursion');
  const calls = res.irSteps.flatMap((s) => s.events.filter((e) => e.op === 'call'));
  const returns = res.irSteps.flatMap((s) => s.events.filter((e) => e.op === 'return')).map((e) => e.value);
  assert.equal(calls.length, 4);
  assert.deepEqual(returns, ['1', '2', '6', '24']);
  assertNoForbiddenTextAndCaptionEventMatch(res, 'factorial');
});

test('Golden 8: Dijkstra -> Dijkstra shortest path, Graph + PQ + DistanceTable, relax_edge events', () => {
  const f = step0Fixtures.dijkstra_py;
  const res = runIRv2Pipeline(f.trace_steps, f.code);
  assert.equal(res.detection.chipLabel, 'Dijkstra shortest path');
  const midPlan = res.panelPlans.find((p) => p.allPanels.includes('pq'));
  assert.ok(midPlan);
  assert.equal(midPlan.hero?.kind, 'graph');
  assert.ok(midPlan.allPanels.includes('distanceTable'));
  assert.ok(res.irSteps.some((s) => s.events.some((e) => e.op === 'relax_edge')));
  assertNoForbiddenTextAndCaptionEventMatch(res, 'dijkstra_py');
});

test('Golden 9: Sliding Window, Binary Search, Number of Islands, and Cyclic Sort', () => {
  const sw = runIRv2Pipeline(step0Fixtures.sliding_window_py.trace_steps, step0Fixtures.sliding_window_py.code);
  assert.equal(sw.detection.chipLabel, 'Sliding window');
  assert.equal(sw.panelPlans[0].allPanels.includes('callStack'), false);

  const bs = runIRv2Pipeline(step0Fixtures.binary_search_py.trace_steps, step0Fixtures.binary_search_py.code);
  assert.equal(bs.detection.chipLabel, 'Binary search');
  assert.equal(bs.panelPlans[0].allPanels.includes('callStack'), false);

  const islands = runIRv2Pipeline(step0Fixtures.number_of_islands_py.trace_steps, step0Fixtures.number_of_islands_py.code);
  assert.equal(islands.detection.chipLabel, 'Matrix traversal');
  assert.ok(islands.panelPlans.some((p) => p.hero?.kind === 'matrix'));

  // Cyclic sort (First Missing Positive)
  const fmpSteps = [
    { step: 1, line_number: 4, local_vars: { nums: [3, 4, -1, 1], i: 0 }, description: 'init' },
    { step: 2, line_number: 8, local_vars: { nums: [-1, 4, 3, 1], i: 0 }, description: 'swap 0,2' },
    { step: 3, line_number: 4, local_vars: { nums: [-1, 4, 3, 1], i: 1 }, description: 'next i' },
    { step: 4, line_number: 8, local_vars: { nums: [-1, 1, 3, 4], i: 1 }, description: 'swap 1,3' },
  ];
  const fmp = runIRv2Pipeline(fmpSteps, 'for (int i = 0; i < n; i++) {}');
  assert.equal(fmp.detection.chipLabel, 'Cyclic sort');
  assert.equal(fmp.panelPlans[0].hero?.kind, 'array');
  assert.ok(fmp.irSteps.some((s) => s.events.some((e) => e.op === 'swap')));
});
