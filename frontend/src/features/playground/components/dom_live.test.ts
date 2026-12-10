import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { adaptExecutionTrace } from '../adapters/traceAdapter';
import { buildSnapshots } from '../trace/engine';
import { UsePlayerReturn } from '../trace/usePlayer';
import { VisualizationStage } from './VisualizationStage';

const here = path.dirname(fileURLToPath(import.meta.url));
const javaFixtures = JSON.parse(
  fs.readFileSync(path.join(here, '../structures/fixtures_java_trace.json'), 'utf8')
) as Record<
  string,
  { meta?: { source?: string }; code: string; trace_steps: any[] }
>;

function renderAllStepsDOM(fixtureKey: string, title: string) {
  const f = javaFixtures[fixtureKey];
  assert.equal(f.meta?.source, 'live-java-tracer', `${fixtureKey} must be live-java-tracer`);
  const adapted = adaptExecutionTrace(f.trace_steps, f.code, title);
  const snapshots = buildSnapshots(adapted.trace);
  const htmlPerStep: string[] = [];

  for (let i = 0; i < adapted.trace.steps.length; i++) {
    const state = snapshots[i + 1];
    const player: UsePlayerReturn = {
      trace: adapted.trace,
      validationErrors: [],
      isInvalid: false,
      snapshots,
      currentStepIndex: i,
      totalSteps: adapted.trace.steps.length,
      currentState: state,
      currentStep: adapted.trace.steps[i],
      isPlaying: false,
      progress: (i + 1) / adapted.trace.steps.length,
      speed: '1x',
      play: () => {},
      pause: () => {},
      next: () => {},
      prev: () => {},
      restart: () => {},
      seek: () => {},
      setSpeed: () => {},
    };
    const html = renderToStaticMarkup(
      React.createElement(VisualizationStage, {
        mode: 'code',
        language: 'java',
        code: f.code,
        status: 'ready',
        errorMessage: '',
        whyReason: null,
        truncationNote: null,
        player,
        onRetry: () => {},
        onResetToEmpty: () => {},
      })
    );
    htmlPerStep.push(html);
  }
  return { adapted, htmlPerStep };
}

test('DOM: Live Java BFS tree renders tree+queue+visited+outputOrder and node-state transitions', () => {
  const { htmlPerStep } = renderAllStepsDOM('bfs_tree', 'BFS Tree');
  const statesForNode1 = new Set<string>();
  let sawQueueItem = false;
  for (const html of htmlPerStep) {
    assert.match(html, /data-testid="panel-tree"/);
    assert.match(html, /data-testid="panel-queue"/);
    assert.match(html, /data-testid="panel-visited"/);
    assert.match(html, /data-testid="panel-outputOrder"/);
    const m = html.match(/data-testid="node-1"[^>]*data-state="([^"]+)"/);
    if (m) statesForNode1.add(m[1]);
    if (/data-testid="queue-item-0"/.test(html)) sawQueueItem = true;
  }
  assert.ok(statesForNode1.has('current'), `node-1 never reached current: ${Array.from(statesForNode1)}`);
  assert.ok(statesForNode1.has('visited'), `node-1 never reached visited: ${Array.from(statesForNode1)}`);
  assert.ok(sawQueueItem, 'Expected queue-item-0 to appear in DOM');
});

test('DOM: Live Java factorial(4) renders callStack frames and returns 1, 2, 6, 24', () => {
  const { htmlPerStep } = renderAllStepsDOM('factorial', 'Factorial');
  const combined = htmlPerStep.join('\n');
  assert.match(combined, /data-testid="panel-callStack"/);
  assert.match(combined, /data-testid="stack-frame-0"/);
  assert.match(combined, /data-testid="stack-frame-3"/);
  for (const ret of ['1', '2', '6', '24']) {
    assert.ok(combined.includes(`returns ${ret}`), `Missing return value ${ret} in DOM`);
  }
});

test('DOM: Live Java Two Sum renders array + hashmap ONLY (no stack, no callStack) with Hash map lookup chip', () => {
  const { htmlPerStep } = renderAllStepsDOM('two_sum', 'Two Sum');
  const midHtml = htmlPerStep[Math.floor(htmlPerStep.length / 2)];
  assert.match(midHtml, /data-testid="panel-array"/);
  assert.match(midHtml, /data-testid="panel-hashmap"/);
  assert.doesNotMatch(midHtml, /data-testid="panel-stack"/);
  assert.doesNotMatch(midHtml, /data-testid="panel-callStack"/);
  assert.match(midHtml, /data-testid="pattern-chip"[^>]*>Hash map lookup</);
});

test('DOM: Live Java First Missing Positive renders array hero and swapped cell state', () => {
  const { htmlPerStep } = renderAllStepsDOM('first_missing_positive', 'First Missing Positive');
  const combined = htmlPerStep.join('\n');
  assert.match(combined, /data-testid="panel-array"/);
  assert.match(combined, /data-testid="array-cell-0"/);
  assert.match(combined, /data-state="swapped"/);
});

test('DOM: Live Java Valid Parentheses renders stack panel (no callStack)', () => {
  const { htmlPerStep } = renderAllStepsDOM('valid_parentheses', 'Valid Parentheses');
  const midHtml = htmlPerStep[Math.floor(htmlPerStep.length / 2)];
  assert.match(midHtml, /data-testid="panel-stack"/);
  assert.doesNotMatch(midHtml, /data-testid="panel-callStack"/);
});

test('DOM: Live Java Dijkstra renders graph + pq and node state transitions', () => {
  const { htmlPerStep } = renderAllStepsDOM('dijkstra', 'Dijkstra');
  const combined = htmlPerStep.join('\n');
  assert.match(combined, /data-testid="panel-graph"/);
  assert.match(combined, /data-testid="panel-pq"/);
  assert.match(combined, /data-state="unvisited"/);
  assert.match(combined, /data-state="waiting"/);
  assert.match(combined, /data-state="current"/);
  assert.match(combined, /data-state="finalized"/);
});
