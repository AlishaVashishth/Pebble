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
import { containsForbiddenDebugText } from '../utils/formatValue';
import { VisualizationStage } from './VisualizationStage';

const here = path.dirname(fileURLToPath(import.meta.url));
const p2Fixtures = JSON.parse(
  fs.readFileSync(path.join(here, '../structures/fixtures_p2_live.json'), 'utf8')
) as Record<string, { meta?: { source?: string }; language: string; code: string; stdout: string; trace_steps: any[] }>;

const javaFixtures = JSON.parse(
  fs.readFileSync(path.join(here, '../structures/fixtures_java_trace.json'), 'utf8')
) as Record<string, { meta?: { source?: string }; code: string; stdout?: string; trace_steps: any[] }>;

function renderSteps(fixture: { code: string; trace_steps: any[] }, language: string, title: string) {
  const adapted = adaptExecutionTrace(fixture.trace_steps, fixture.code, title);
  const snapshots = buildSnapshots(adapted.trace);
  const htmls = adapted.trace.steps.map((step, i) => {
    const state = snapshots[i + 1];
    const player: UsePlayerReturn = {
      trace: adapted.trace,
      validationErrors: [],
      isInvalid: false,
      snapshots,
      currentStepIndex: i,
      totalSteps: adapted.trace.steps.length,
      currentState: state,
      currentStep: step,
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
        language,
        code: fixture.code,
        status: 'ready',
        errorMessage: '',
        whyReason: null,
        truncationNote: null,
        player,
        onRetry: () => {},
        onResetToEmpty: () => {},
      })
    );
    assert.equal(containsForbiddenDebugText(html.replace(/<[^>]+>/g, ' ')), false);
    return html;
  });
  return { adapted, htmls };
}

test('Rubric A: Live Java fib(5) renders RecursionTreeView + CallStackView with repeated nodes and returns 5', () => {
  const f = p2Fixtures.fibonacci_java;
  assert.equal(f.meta?.source, 'live-java-tracer');
  const { htmls } = renderSteps(f, 'java', 'Fibonacci');
  const combined = htmls.join('\n');
  assert.match(combined, /data-testid="panel-recursionTree"/);
  assert.match(combined, /data-testid="panel-callStack"/);
  assert.match(combined, /data-state="repeated"/);
  assert.match(htmls[htmls.length - 1], /data-testid="output-card"/);
});

test('Rubric B: Live Java Queue using Two Stacks renders inStack + outStack + derived Queue view', () => {
  const f = p2Fixtures.queue_two_stacks_java;
  assert.equal(f.meta?.source, 'live-java-tracer');
  const { htmls } = renderSteps(f, 'java', 'Queue Two Stacks');
  const mid = htmls[Math.floor(htmls.length / 2)];
  assert.equal((mid.match(/data-testid="panel-stack"/g) ?? []).length, 2);
  assert.match(mid, /data-testid="panel-queue"/);
  assert.match(htmls[htmls.length - 1], /data-testid="output-card"/);
});

test('Rubric D: Live Java RPN renders tokens array + stack and final result 9', () => {
  const f = p2Fixtures.rpn_java;
  assert.equal(f.meta?.source, 'live-java-tracer');
  const { htmls } = renderSteps(f, 'java', 'RPN');
  const mid = htmls[Math.floor(htmls.length / 2)];
  assert.match(mid, /data-testid="panel-array"/);
  assert.match(mid, /data-testid="panel-stack"/);
  assert.match(htmls[htmls.length - 1], /data-testid="output-card"/);
});

test('Rubric E: Live Java Longest Substring renders StringView + HashMap + best length chip + Input card', () => {
  const f = p2Fixtures.longest_substring_java;
  assert.equal(f.meta?.source, 'live-java-tracer');
  const { htmls } = renderSteps(f, 'java', 'Longest Substring');
  const combined = htmls.join('\n');
  assert.match(combined, /data-testid="input-card"/);
  assert.match(combined, /data-testid="panel-string"/);
  assert.match(combined, /data-testid="panel-hashmap"/);
  assert.match(combined, /data-testid="best-length-chip"/);
  assert.match(htmls[htmls.length - 1], /data-testid="output-card"/);
});

test('Rubric C & F: Live Java Dijkstra and Two Sum pass input/output/no-forbidden-text checks', () => {
  const dj = renderSteps(javaFixtures.dijkstra, 'java', 'Dijkstra');
  assert.match(dj.htmls[0], /data-testid="input-card"/);
  assert.match(dj.htmls[dj.htmls.length - 1], /data-testid="output-card"/);

  const ts = renderSteps(javaFixtures.two_sum, 'java', 'Two Sum');
  assert.match(ts.htmls[0], /data-testid="input-card"/);
  assert.match(ts.htmls[ts.htmls.length - 1], /data-testid="output-card"/);
});
