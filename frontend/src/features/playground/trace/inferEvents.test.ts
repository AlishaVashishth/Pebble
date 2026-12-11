import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IRStep } from './ir';
import { inferEventsForStep } from './inferEvents';

test('inferEvents detects queue enqueue and dequeue', () => {
  const s0: IRStep = {
    line: 1,
    structures: [{ id: 'q', kind: 'queue', label: 'q', items: ['1'] }],
    frames: [],
    events: [],
    vars: [],
  };
  const s1: IRStep = {
    line: 2,
    structures: [{ id: 'q', kind: 'queue', label: 'q', items: ['2', '3'] }],
    frames: [],
    events: [],
    vars: [],
  };
  const evs = inferEventsForStep(s0, s1);
  assert.ok(evs.some((e) => e.op === 'dequeue' && e.item === '1'));
  assert.ok(evs.some((e) => e.op === 'enqueue' && e.item === '2'));
  assert.ok(evs.some((e) => e.op === 'enqueue' && e.item === '3'));
});

test('inferEvents detects stack push and pop', () => {
  const s0: IRStep = {
    line: 1,
    structures: [{ id: 'st', kind: 'stack', label: 'st', items: ['('] }],
    frames: [],
    events: [],
    vars: [],
  };
  const s1: IRStep = {
    line: 2,
    structures: [{ id: 'st', kind: 'stack', label: 'st', items: ['(', '['] }],
    frames: [],
    events: [],
    vars: [],
  };
  const s2: IRStep = {
    line: 3,
    structures: [{ id: 'st', kind: 'stack', label: 'st', items: ['('] }],
    frames: [],
    events: [],
    vars: [],
  };
  assert.deepEqual(inferEventsForStep(s0, s1).map((e) => [e.op, e.item]), [['push', '[']]);
  assert.deepEqual(inferEventsForStep(s1, s2).map((e) => [e.op, e.item]), [['pop', '[']]);
});

test('inferEvents detects array swap, cell_write, pointer_move, and relax_edge', () => {
  const s0: IRStep = {
    line: 1,
    structures: [
      { id: 'nums', kind: 'array', label: 'nums', items: [3, 1, 2] },
      { id: 'dist', kind: 'array', label: 'dist', items: [0, 999] },
    ],
    frames: [],
    events: [],
    vars: [{ name: 'i', value: '0', rawValue: 0, changed: false }],
  };
  const s1: IRStep = {
    line: 2,
    structures: [
      { id: 'nums', kind: 'array', label: 'nums', items: [1, 3, 2] },
      { id: 'dist', kind: 'array', label: 'dist', items: [0, 4] },
    ],
    frames: [],
    events: [],
    vars: [
      { name: 'i', value: '1', rawValue: 1, changed: true },
      { name: 'u', value: '0', rawValue: 0, changed: true },
      { name: 'v', value: '1', rawValue: 1, changed: true },
      { name: 'w', value: '4', rawValue: 4, changed: true },
    ],
  };
  const evs = inferEventsForStep(s0, s1);
  assert.ok(evs.some((e) => e.op === 'swap' && e.indices?.[0] === 0 && e.indices?.[1] === 1));
  assert.ok(evs.some((e) => e.op === 'relax_edge' && e.from === '0' && e.to === '1' && e.weight === 4));
  assert.ok(evs.some((e) => e.op === 'pointer_move' && e.pointer === 'i' && e.index === 1));
});

test('inferEvents detects hashmap map_put, map_get, and call/return frames', () => {
  const s0: IRStep = {
    line: 3,
    structures: [{ id: 'seen', kind: 'hashmap', label: 'seen', entries: {} }],
    frames: [{ id: 'f1', fn: 'fact', args: { n: '4' }, depth: 1 }],
    events: [],
    vars: [{ name: 'need', value: '7', rawValue: 7, changed: true }],
  };
  const s1: IRStep = {
    line: 4,
    structures: [{ id: 'seen', kind: 'hashmap', label: 'seen', entries: { '2': '0' } }],
    frames: [
      { id: 'f1', fn: 'fact', args: { n: '4' }, depth: 1 },
      { id: 'f2', fn: 'fact', args: { n: '3' }, depth: 2 },
    ],
    events: [],
    vars: [{ name: 'need', value: '7', rawValue: 7, changed: false }],
  };
  const evs = inferEventsForStep(s0, s1, 'if need in seen:');
  assert.ok(evs.some((e) => e.op === 'map_put' && e.key === '2' && e.value === '0'));
  assert.ok(evs.some((e) => e.op === 'map_get' && e.key === '7'));
  assert.ok(evs.some((e) => e.op === 'call' && e.fn === 'fact'));

  const s2: IRStep = {
    line: 5,
    structures: [{ id: 'seen', kind: 'hashmap', label: 'seen', entries: { '2': '0' } }],
    frames: [{ id: 'f1', fn: 'fact', args: { n: '4' }, depth: 1, returnValue: '6' }],
    events: [],
    vars: [],
  };
  const evs2 = inferEventsForStep(s1, s2);
  assert.ok(evs2.some((e) => e.op === 'return' && e.fn === 'fact' && e.value === '6'));
});
