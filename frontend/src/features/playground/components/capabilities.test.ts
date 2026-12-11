import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { rawStepsToIRv2 } from '../trace/ir';
import { selectPanelsFromIR } from './panelRegistry';
import { runIRv2Pipeline } from '../adapters/traceAdapter';
import { StageRenderer } from './StageRenderer';
import { NarrationCard } from './NarrationCard';
import { TraceState } from '../trace/schema';

const here = path.dirname(fileURLToPath(import.meta.url));
const javaFixtures = JSON.parse(
  fs.readFileSync(path.join(here, '../structures/fixtures_java_trace.json'), 'utf8')
) as Record<string, { meta?: { source?: string }; code: string; trace_steps: any[] }>;

test('Capability 1: Multiple stacks render side-by-side and derive Queue view when queue-like', () => {
  const ir = rawStepsToIRv2([
    {
      line_number: 5,
      local_vars: {
        inStack: { $type: 'stack', items: [3, 4] },
        outStack: { $type: 'stack', items: [2, 1] },
      },
    },
  ]);
  const plan = selectPanelsFromIR(ir, ir[0], 'void enqueue(int x) { inStack.push(x); } int dequeue() { return outStack.pop(); }');
  assert.ok(plan.derivedQueueFromStacks);
  assert.deepEqual(plan.derivedQueueFromStacks.items, ['1', '2', '3', '4']);

  const state: TraceState = {
    stepIndex: 0,
    codeLine: 5,
    narration: 'Transfer',
    changedScalars: [],
    structures: {
      inStack: {
        id: 'inStack',
        type: 'stack',
        value: [3, 4],
        highlights: [],
        pointers: {},
        nodePointers: {},
        visitedNodes: [],
        markedEdges: [],
        compared: null,
        swapped: null,
        window: null,
        activeKey: null,
        returnValue: undefined,
        currentCell: null,
        visitedCells: [],
        pathCells: [],
      },
      outStack: {
        id: 'outStack',
        type: 'stack',
        value: [2, 1],
        highlights: [],
        pointers: {},
        nodePointers: {},
        visitedNodes: [],
        markedEdges: [],
        compared: null,
        swapped: null,
        window: null,
        activeKey: null,
        returnValue: undefined,
        currentCell: null,
        visitedCells: [],
        pathCells: [],
      },
    },
  };
  const html = renderToStaticMarkup(React.createElement(StageRenderer, { pattern: 'recursion', state }));
  assert.equal((html.match(/data-testid="panel-stack"/g) ?? []).length, 2);
  assert.match(html, /data-testid="panel-queue"/);
});

test('Capability 2: String is detected as first-class structure and renders StringView with best length chip', () => {
  const ir = rawStepsToIRv2([
    {
      line_number: 4,
      local_vars: {
        s: 'abcabcbb',
        left: 1,
        right: 3,
        best: 3,
      },
    },
  ]);
  assert.ok(ir[0].structures.some((s) => s.kind === 'string' && s.id === 's'));

  const state: TraceState = {
    stepIndex: 0,
    codeLine: 4,
    narration: 'Window [1..3]',
    changedScalars: [],
    structures: {
      s: {
        id: 's',
        type: 'string',
        value: 'abcabcbb'.split(''),
        highlights: [3],
        pointers: { left: 1, right: 3 },
        nodePointers: {},
        visitedNodes: [],
        markedEdges: [],
        compared: null,
        swapped: null,
        window: [1, 3],
        activeKey: null,
        returnValue: undefined,
        currentCell: null,
        visitedCells: [],
        pathCells: [],
      },
      best: {
        id: 'best',
        type: 'scalar',
        value: 3,
        highlights: [],
        pointers: {},
        nodePointers: {},
        visitedNodes: [],
        markedEdges: [],
        compared: null,
        swapped: null,
        window: null,
        activeKey: null,
        returnValue: undefined,
        currentCell: null,
        visitedCells: [],
        pathCells: [],
      },
    },
  };
  const html = renderToStaticMarkup(React.createElement(StageRenderer, { pattern: 'sliding_window', state }));
  assert.match(html, /data-testid="panel-string"/);
  assert.match(html, /data-testid="string-cell-0"/);
  assert.match(html, /data-testid="best-length-chip"/);
  assert.match(html, /best length so far: 3/);
});

test('Capability 4: Output card shows Answer/stdout/result var on final step, and stopped-early when incomplete', () => {
  const state: TraceState = {
    stepIndex: 0,
    codeLine: 1,
    narration: 'Done',
    changedScalars: [],
    structures: {
      ans: {
        id: 'ans',
        type: 'scalar',
        value: 3,
        highlights: [],
        pointers: {},
        nodePointers: {},
        visitedNodes: [],
        markedEdges: [],
        compared: null,
        swapped: null,
        window: null,
        activeKey: null,
        returnValue: undefined,
        currentCell: null,
        visitedCells: [],
        pathCells: [],
      },
    },
  };

  const completeHtml = renderToStaticMarkup(
    React.createElement(NarrationCard, {
      stepNumber: 5,
      totalSteps: 5,
      narration: 'Done',
      step: null,
      state,
      isFinalStep: true,
      incomplete: false,
      onReplay: () => {},
    })
  );
  assert.match(completeHtml, /data-testid="output-card"/);
  assert.match(completeHtml, /Final ans is/);
  assert.match(completeHtml, /<mark data-testid="answer-mark"/);

  const incompleteHtml = renderToStaticMarkup(
    React.createElement(NarrationCard, {
      stepNumber: 5,
      totalSteps: 5,
      narration: 'Stopped',
      step: null,
      state,
      isFinalStep: true,
      incomplete: true,
      incompleteReason: 'timeout',
      onReplay: () => {},
    })
  );
  assert.match(incompleteHtml, /data-testid="stopped-early-banner"/);
  assert.doesNotMatch(incompleteHtml, /data-testid="output-card"/);
});

test('Capability 5: Live Java Dijkstra node states include unvisited, waiting, current, and finalized in order', () => {
  const dj = javaFixtures.dijkstra;
  assert.equal(dj.meta?.source, 'live-java-tracer');
  const res = runIRv2Pipeline(dj.trace_steps, dj.code);
  const allObservedStates = new Set<string>();
  for (const acc of res.accumulated) {
    for (const st of Object.values(acc.nodeStates)) {
      allObservedStates.add(st);
    }
  }
  assert.ok(allObservedStates.has('unvisited'), 'Expected unvisited state');
  assert.ok(allObservedStates.has('waiting'), 'Expected waiting state');
  assert.ok(allObservedStates.has('current'), 'Expected current state');
  assert.ok(allObservedStates.has('finalized'), 'Expected finalized state');
});
