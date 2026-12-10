import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExecuteResponse, TraceStep as LegacyTraceStep } from '../../../lib/playground.ts';
import { buildSnapshots } from '../trace/engine.ts';
import { validateTrace } from '../trace/validator.ts';
import {
  adaptExecutionTrace,
  detectPattern,
  formatExecutionError,
  MAX_ADAPTED_STEPS,
} from './traceAdapter.ts';

function makeStep(
  step: number,
  line_number: number,
  overrides: Partial<LegacyTraceStep> = {}
): LegacyTraceStep {
  return {
    step,
    line_number,
    local_vars: { nums: [1, 3, 5, 7], left: 0, right: 3 },
    description: `Step ${step}`,
    ...overrides,
  };
}

test('BFS on {0:[1,2],1:[3],2:[3,4],3:[5],4:[5],5:[]} creates graph+queue and emits real BFS ops', () => {
  const bfsCode = `from collections import deque
q = deque([0])
visited = [0]
while q:
    u = q.popleft()
    for v in graph[u]:
        if v not in visited:
            visited.append(v)
            q.append(v)`;

  const raw: LegacyTraceStep[] = [
    makeStep(1, 2, { local_vars: { visited: [0] }, queue_view: [0] }),
    makeStep(2, 5, { local_vars: { visited: [0], u: 0 }, queue_view: [] }),
    makeStep(3, 6, { local_vars: { visited: [0, 1], u: 0, v: 1 }, queue_view: [1] }),
    makeStep(4, 6, { local_vars: { visited: [0, 1, 2], u: 0, v: 2 }, queue_view: [1, 2] }),
    makeStep(5, 5, { local_vars: { visited: [0, 1, 2], u: 1 }, queue_view: [2] }),
    makeStep(6, 6, { local_vars: { visited: [0, 1, 2, 3], u: 1, v: 3 }, queue_view: [2, 3] }),
  ];

  const res = adaptExecutionTrace(
    raw,
    bfsCode,
    'BFS Trace',
    '{0:[1,2],1:[3],2:[3,4],3:[5],4:[5],5:[]}'
  );

  assert.equal(res.error, undefined);
  assert.equal(res.trace.pattern, 'queue_bfs');
  assert.ok(res.trace.structures.some((s) => s.id === 'graph' && s.type === 'graph'));
  assert.ok(res.trace.structures.some((s) => s.id === 'queue' && s.type === 'queue'));
  assert.equal(validateTrace(res.trace).valid, true);

  const ops = res.trace.steps.flatMap((s) => s.events.map((e) => e.op));
  assert.ok(ops.includes('enqueue'));
  assert.ok(ops.includes('dequeue'));
  assert.ok(ops.includes('visit_node'));
  assert.ok(ops.includes('mark_edge'));

  const snaps = buildSnapshots(res.trace);
  assert.ok(snaps[snaps.length - 1].structures.graph.visitedNodes.includes('3'));
});

test('BFS with unparseable input returns friendly error instead of empty visual', () => {
  const bfsCode = `from collections import deque\nq = deque([0])\nvisited = set([0])`;
  const raw: LegacyTraceStep[] = [
    makeStep(1, 2, { local_vars: { visited: [0] }, queue_view: [0] }),
  ];

  const res = adaptExecutionTrace(raw, bfsCode, 'BFS', 'not a graph');
  assert.ok(res.error && res.error.includes('Could not build the graph'));
});

test('Bubble sort produces multi-step array_pointers walkthrough with compare and swap', () => {
  const sortCode = `for i in range(n):\n  for j in range(n-i-1):\n    if arr[j] > arr[j+1]: arr[j], arr[j+1] = arr[j+1], arr[j]`;
  const raw: LegacyTraceStep[] = [
    makeStep(1, 1, { local_vars: { arr: [5, 2, 8], i: 0, j: 0 }, pointers: { i: 0, j: 0 } }),
    makeStep(2, 3, { local_vars: { arr: [5, 2, 8], i: 0, j: 0 }, pointers: { i: 0, j: 0 }, operation_type: 'compare', accessed_indices: [0, 1] }),
    makeStep(3, 3, { local_vars: { arr: [2, 5, 8], i: 0, j: 0 }, pointers: { i: 0, j: 0 }, operation_type: 'swap', accessed_indices: [0, 1] }),
    makeStep(4, 2, { local_vars: { arr: [2, 5, 8], i: 0, j: 1 }, pointers: { i: 0, j: 1 } }),
  ];

  const res = adaptExecutionTrace(raw, sortCode);
  assert.equal(res.trace.pattern, 'array_pointers');
  assert.equal(validateTrace(res.trace).valid, true);
  const ops = res.trace.steps.flatMap((s) => s.events.map((e) => e.op));
  assert.ok(ops.includes('compare'));
  assert.ok(ops.includes('swap'));
  assert.ok(ops.includes('move_pointer'));
});

test('Recursive factorial emits push, pop, and return_value ops', () => {
  const factCode = `def fact(n):\n  if n <= 1: return 1\n  return n * fact(n - 1)`;
  const raw: LegacyTraceStep[] = [
    makeStep(1, 1, { local_vars: { n: 3 }, call_stack: [{ func_name: 'fact', args: { n: 3 }, depth: 1 }] }),
    makeStep(2, 1, { local_vars: { n: 2 }, call_stack: [{ func_name: 'fact', args: { n: 3 }, depth: 1 }, { func_name: 'fact', args: { n: 2 }, depth: 2 }] }),
    makeStep(3, 2, { local_vars: { n: 1 }, call_stack: [{ func_name: 'fact', args: { n: 3 }, depth: 1 }, { func_name: 'fact', args: { n: 2 }, depth: 2 }, { func_name: 'fact', args: { n: 1 }, depth: 3 }], operation_type: 'return', return_value: 1 }),
    makeStep(4, 3, { local_vars: { n: 2 }, call_stack: [{ func_name: 'fact', args: { n: 3 }, depth: 1 }, { func_name: 'fact', args: { n: 2 }, depth: 2 }], operation_type: 'return', return_value: 2 }),
  ];

  const res = adaptExecutionTrace(raw, factCode);
  assert.equal(res.trace.pattern, 'recursion');
  assert.equal(validateTrace(res.trace).valid, true);
  const ops = res.trace.steps.flatMap((s) => s.events.map((e) => e.op));
  assert.ok(ops.includes('push'));
  assert.ok(ops.includes('pop'));
  assert.ok(ops.includes('return_value'));
});

test('Two Sum with a dict detects hashmap and emits map_set, map_get, and array/scalar ops', () => {
  const twoSumCode = `seen = {}\nfor i, num in enumerate(nums):\n  need = target - num\n  if need in seen: return [seen[need], i]\n  seen[num] = i`;
  const raw: LegacyTraceStep[] = [
    makeStep(1, 2, { local_vars: { nums: [2, 7, 11], target: 9, i: 0, num: 2, need: 7, seen: {} } }),
    makeStep(2, 5, { local_vars: { nums: [2, 7, 11], target: 9, i: 0, num: 2, need: 7, seen: { '2': 0 } } }),
    makeStep(3, 3, { local_vars: { nums: [2, 7, 11], target: 9, i: 1, num: 7, need: 2, seen: { '2': 0 } } }),
  ];

  const res = adaptExecutionTrace(raw, twoSumCode);
  assert.equal(res.trace.pattern, 'hashmap');
  assert.equal(validateTrace(res.trace).valid, true);
  assert.ok(res.trace.structures.some((s) => s.type === 'array'));
  assert.ok(res.trace.structures.some((s) => s.type === 'hashmap'));
  const ops = res.trace.steps.flatMap((s) => s.events.map((e) => e.op));
  assert.ok(ops.includes('map_set'));
  assert.ok(ops.includes('map_get'));
});

test('detectPattern identifies sliding_window and sampleSteps compresses & caps at 300', () => {
  assert.equal(
    detectPattern([makeStep(1, 2, { window: [0, 2] })], 'for r in range(n): pass'),
    'sliding_window'
  );

  // 400 steps with only 2 state changes -> smart compression drops no-op steps without truncation
  const sparseRaw: LegacyTraceStep[] = Array.from({ length: 400 }, (_, i) =>
    makeStep(i + 1, 5, {
      local_vars: { nums: [1, 3, 5, 7], x: i >= 250 ? 9 : 1 },
      pointers: { left: 0, right: 3 },
    })
  );
  const sparseRes = adaptExecutionTrace(sparseRaw, 'for i in range(400): pass');
  assert.equal(sparseRes.truncated, false);
  assert.equal(sparseRes.trace.incomplete, undefined);

  // 350 distinct state-changing steps -> caps at MAX_ADAPTED_STEPS (300) and marks incomplete
  const raw: LegacyTraceStep[] = Array.from({ length: 350 }, (_, i) =>
    makeStep(i + 1, (i % 10) + 1, {
      local_vars: { nums: [1, 3, 5, 7], step_var: i },
      pointers: i === 150 ? { left: 1, right: 2 } : { left: 0, right: 3 },
    })
  );

  const { trace, truncated, originalStepCount } = adaptExecutionTrace(raw, 'for i in range(350): pass');
  assert.equal(truncated, true);
  assert.equal(originalStepCount, 350);
  assert.equal(trace.steps.length, MAX_ADAPTED_STEPS);
  assert.equal(trace.incomplete, true);
  assert.ok(trace.incompleteReason);
  assert.equal(validateTrace(trace).valid, true);
});

test('formatExecutionError gives friendly messages for timeouts and line errors', () => {
  const timeoutRes: ExecuteResponse = {
    status: 'timeout',
    stdout: '',
    stderr: '',
    exit_code: -1,
    execution_time_ms: 10000,
    timed_out: true,
    trace_steps: [],
    trace_available: false,
    language: 'python',
    language_unavailable: false,
  };
  assert.match(formatExecutionError(timeoutRes), /infinite loop/i);

  const syntaxRes: ExecuteResponse = {
    ...timeoutRes,
    status: 'error',
    timed_out: false,
    stderr: '  File "main.py", line 4\n    if x == 1\n            ^\nSyntaxError: expected \':\'',
  };
  assert.equal(formatExecutionError(syntaxRes), "Error on line 4: SyntaxError: expected ':'");
});
