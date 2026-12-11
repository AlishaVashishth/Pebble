import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectPatternFromIR } from './patternDetector';
import { buildEventCaption } from './eventCaptions';
import { IRStep } from './ir';

const here = path.dirname(fileURLToPath(import.meta.url));

test('Guardrail 1: Renderers (TreeView, GraphView, ArrayView) style from data-state and use state props', () => {
  const treeSrc = fs.readFileSync(path.join(here, '../visuals/TreeView.tsx'), 'utf8');
  const graphSrc = fs.readFileSync(path.join(here, '../visuals/GraphView.tsx'), 'utf8');
  const arraySrc = fs.readFileSync(path.join(here, '../visuals/ArrayView.tsx'), 'utf8');

  assert.match(treeSrc, /data-state=/);
  assert.match(treeSrc, /visitedNodes/);
  assert.match(treeSrc, /queuedNodes/);
  assert.match(treeSrc, /finalizedNodes/);

  assert.match(graphSrc, /data-state=/);
  assert.match(graphSrc, /visitedNodes/);
  assert.match(graphSrc, /queuedNodes/);
  assert.match(graphSrc, /finalizedNodes/);

  assert.match(arraySrc, /data-state=/);
});

test('Guardrail 2: Pattern detector never defaults to Recursion or a named pattern without evidence', () => {
  const emptyStep: IRStep = {
    line: 1,
    structures: [],
    frames: [{ id: 'f1', fn: 'main', args: {}, depth: 0 }],
    events: [],
    vars: [{ name: 'x', value: '5', rawValue: 5, changed: true }],
  };
  const res = detectPatternFromIR([emptyStep], 'def main(): x = 5');
  assert.equal(res.chipLabel, 'Step-by-step walkthrough');
  assert.notEqual(res.chipLabel, 'Recursion');
});

test('Guardrail 3: Event captions never mention enqueue/dequeue/push/pop/swap without a matching event', () => {
  const noEventStep: IRStep = {
    line: 2,
    structures: [],
    frames: [],
    events: [],
    vars: [{ name: 'count', value: '3', rawValue: 3, changed: true }],
  };
  const cap = buildEventCaption(noEventStep);
  for (const opWord of ['Enqueue', 'Dequeue', 'Push', 'Pop', 'Swap']) {
    assert.equal(
      new RegExp(`\\b${opWord}\\b`, 'i').test(cap.doing),
      false,
      `Caption "${cap.doing}" mentioned ${opWord} with 0 events`
    );
  }
});
