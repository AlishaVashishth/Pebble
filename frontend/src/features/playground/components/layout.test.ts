import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GraphView } from '../visuals/GraphView';
import { TreeView } from '../visuals/TreeView';
import { VisualizationStage } from './VisualizationStage';
import { UsePlayerReturn } from '../trace/usePlayer';
import { Trace, TraceState } from '../trace/schema';

function makeMockPlayer(isFinal: boolean): UsePlayerReturn {
  const trace: Trace = {
    title: 'Dijkstra test',
    pattern: 'dijkstra',
    structures: [
      {
        id: 'graph',
        type: 'graph',
        initial: {
          nodes: [{ id: '0' }, { id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }],
          edges: [
            { from: '0', to: '1', weight: 2 },
            { from: '0', to: '2', weight: 4 },
            { from: '1', to: '2', weight: 1 },
            { from: '1', to: '3', weight: 7 },
            { from: '2', to: '4', weight: 3 },
            { from: '3', to: '4', weight: 2 },
          ],
        },
      },
      { id: 'dist', type: 'array', initial: [0, 2, 3, 8, 6] },
      { id: 'pq', type: 'queue', initial: [] },
    ],
    steps: [
      { events: [], narration: 'Step 1', codeLine: 1 },
      { events: [], narration: 'Step 2', codeLine: 2 },
    ],
  };

  const state: TraceState = {
    stepIndex: isFinal ? 1 : 0,
    codeLine: isFinal ? 2 : 1,
    narration: isFinal ? 'Finished' : 'Step 1',
    changedScalars: [],
    structures: {
      graph: {
        id: 'graph',
        type: 'graph',
        value: trace.structures[0].initial,
        highlights: [],
        pointers: {},
        nodePointers: {},
        visitedNodes: isFinal ? ['0', '1', '2', '4', '3'] : ['0'],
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
      dist: {
        id: 'dist',
        type: 'array',
        value: [0, 2, 3, 8, 6],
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
      pq: {
        id: 'pq',
        type: 'queue',
        value: [],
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

  return {
    trace,
    validationErrors: [],
    isInvalid: false,
    snapshots: [state, state],
    currentStepIndex: isFinal ? 1 : 0,
    totalSteps: 2,
    currentState: state,
    currentStep: trace.steps[isFinal ? 1 : 0],
    isPlaying: false,
    progress: isFinal ? 1 : 0,
    speed: '1x' as const,
    play: () => {},
    pause: () => {},
    next: () => {},
    prev: () => {},
    restart: () => {},
    seek: () => {},
    setSpeed: () => {},
  };
}

test('GraphView card uses flex-col min-h-0 overflow-hidden, fixed legend header, and collapsible wrapped adjacency', () => {
  const html = renderToStaticMarkup(
    React.createElement(GraphView, {
      nodes: [{ id: '0' }, { id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }],
      edges: [
        { from: '0', to: '1', weight: 2 },
        { from: '0', to: '2', weight: 4 },
        { from: '1', to: '2', weight: 1 },
        { from: '1', to: '3', weight: 7 },
        { from: '2', to: '4', weight: 3 },
        { from: '3', to: '4', weight: 2 },
      ],
      visitedNodes: ['0', '1'],
      currentNodeId: '2',
      label: 'graph',
    })
  );

  // Card must be flex-col with min-h-0 and overflow-hidden (not overflow-x-auto)
  assert.match(html, /flex flex-col[^"]*min-h-0[^"]*overflow-hidden/);
  assert.doesNotMatch(html, /overflow-x-auto/);
  // No single-line bullet-joined Adj summary
  assert.doesNotMatch(html, /Adj:\s*0:/);
  // Collapsible Adjacency section present
  assert.match(html, /Adjacency/i);
});

test('TreeView card uses flex-col min-h-0 overflow-hidden with fixed legend header', () => {
  const html = renderToStaticMarkup(
    React.createElement(TreeView, {
      nodes: [
        { id: '1', val: 1, leftId: '2', rightId: '3' },
        { id: '2', val: 2 },
        { id: '3', val: 3 },
      ],
      visitedNodes: ['1'],
      currentNodeId: '2',
      label: 'tree',
    })
  );

  assert.match(html, /flex flex-col[^"]*min-h-0[^"]*overflow-hidden/);
  assert.doesNotMatch(html, /overflow-x-auto/);
});

test('Done state does not add a separate Walkthrough complete banner row; Replay lives inside caption card', () => {
  const midHtml = renderToStaticMarkup(
    React.createElement(VisualizationStage, {
      mode: 'code',
      language: 'java',
      code: 'int x = 1;',
      status: 'ready',
      errorMessage: '',
      whyReason: null,
      truncationNote: null,
      player: makeMockPlayer(false),
      onRetry: () => {},
      onResetToEmpty: () => {},
    })
  );

  const finalHtml = renderToStaticMarkup(
    React.createElement(VisualizationStage, {
      mode: 'code',
      language: 'java',
      code: 'int x = 1;',
      status: 'ready',
      errorMessage: '',
      whyReason: null,
      truncationNote: null,
      player: makeMockPlayer(true),
      onRetry: () => {},
      onResetToEmpty: () => {},
    })
  );

  // Top bar shows Done badge on final step
  assert.match(finalHtml, />Done</);
  // No separate "Walkthrough complete" banner row
  assert.doesNotMatch(finalHtml, /Walkthrough complete/);
  // Replay button is inside the fixed-height caption card (aria-live="polite") on final step
  const captionRegionMatch = finalHtml.match(/aria-live="polite"[\s\S]*$/);
  assert.ok(captionRegionMatch);
  assert.match(captionRegionMatch[0], /Replay/);
  // Mid step does not have Replay
  assert.doesNotMatch(midHtml, /Replay/);
});

test('Error card hides Details by default and shows Retry + Edit problem buttons', () => {
  const errHtml = renderToStaticMarkup(
    React.createElement(VisualizationStage, {
      mode: 'problem',
      language: 'python',
      code: '',
      status: 'error',
      errorTitle: 'Unable to build walkthrough',
      errorMessage:
        "I couldn't turn this problem into a walkthrough yet. Try adding a sample input like nums = [2,7,11,15], target = 9",
      errorDetails: 'Technical details:\n- steps[2] must be an object.',
      whyReason: null,
      truncationNote: null,
      onExpandInput: () => {},
      player: makeMockPlayer(false),
      onRetry: () => {},
      onResetToEmpty: () => {},
    })
  );

  assert.match(errHtml, /<details[^>]*>/);
  assert.doesNotMatch(errHtml, /<details[^>]*\bopen\b/);
  assert.match(errHtml, />Retry</);
  assert.match(errHtml, />Edit problem</);
  assert.doesNotMatch(errHtml, /steps\[2\] must be an object[\s\S]*<details/);
});
