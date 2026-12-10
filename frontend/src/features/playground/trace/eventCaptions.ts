import { IREvent, IRStep, sanitizeDisplayText } from './ir';
import { AccumulatedStepState } from './stateAccumulator';

export interface EventCaption {
  doing: string;
  why: string;
  result: string;
}

function formatEventPhrase(ev: IREvent): string {
  switch (ev.op) {
    case 'enqueue':
      return `Enqueue ${sanitizeDisplayText(ev.item)} into ${ev.structureId}`;
    case 'dequeue':
      return `Dequeue ${sanitizeDisplayText(ev.item)} from ${ev.structureId}`;
    case 'push':
      return `Push ${sanitizeDisplayText(ev.item)} onto ${ev.structureId}`;
    case 'pop':
      return `Pop ${sanitizeDisplayText(ev.item)} from ${ev.structureId}`;
    case 'visit':
      return `Visit node ${sanitizeDisplayText(ev.item)}`;
    case 'swap':
      return ev.indices
        ? `Swap indices ${ev.indices[0]} and ${ev.indices[1]} in ${ev.structureId}`
        : `Swap elements in ${ev.structureId}`;
    case 'compare':
      return ev.indices
        ? `Compare indices ${ev.indices[0]} and ${ev.indices[1]} in ${ev.structureId}`
        : `Compare elements in ${ev.structureId}`;
    case 'pointer_move':
      return ev.index !== undefined
        ? `Move ${ev.pointer ?? 'pointer'} to index ${ev.index}`
        : `Move ${ev.pointer ?? 'pointer'} to ${sanitizeDisplayText(ev.item)}`;
    case 'map_put':
      return `Store ${ev.key} -> ${sanitizeDisplayText(ev.value)} in ${ev.structureId}`;
    case 'map_get':
      return `Look up ${ev.key} in ${ev.structureId}`;
    case 'set_add':
      return `Add ${sanitizeDisplayText(ev.item)} to ${ev.structureId}`;
    case 'cell_write':
      return ev.row !== undefined && ev.col !== undefined
        ? `Update cell (${ev.row}, ${ev.col}) to ${sanitizeDisplayText(ev.value)}`
        : `Write ${sanitizeDisplayText(ev.value)} at ${ev.structureId}[${ev.index ?? 0}]`;
    case 'call':
      return `Call ${ev.fn ?? 'fn'}(${Object.entries(ev.args ?? {}).map(([k, v]) => `${k}=${v}`).join(', ')})`;
    case 'return':
      return `Return ${sanitizeDisplayText(ev.value)} from ${ev.fn ?? 'fn'}`;
    case 'relax_edge':
      return ev.from !== undefined && ev.to !== undefined
        ? `Relax edge ${ev.from} -> ${ev.to} to distance ${sanitizeDisplayText(ev.value)}`
        : `Update distance[${ev.index ?? 0}] to ${sanitizeDisplayText(ev.value)}`;
    case 'window_move':
      return `Move window to [${ev.start ?? 0}..${ev.end ?? 0}]`;
  }
}

export function buildEventCaption(
  step: IRStep,
  accumulated?: AccumulatedStepState
): EventCaption {
  if (step.events.length === 0) {
    const changed = step.vars.filter((v) => v.changed);
    if (changed.length > 0) {
      const summary = changed
        .slice(0, 3)
        .map((v) => `${v.name} is ${v.value}`)
        .join(', ');
      return {
        doing: `Inspect state (${summary})`,
        why: 'Track the updated scalar values before the next operation.',
        result: summary,
      };
    }
    const lineLabel = step.line ? `line ${step.line}` : 'this step';
    return {
      doing: `Step through ${lineLabel}`,
      why: 'Advance execution to the next state change.',
      result: step.vars.slice(0, 3).map((v) => `${v.name}=${v.value}`).join(', ') || 'State ready',
    };
  }

  const primary = step.events[0];
  const doing = formatEventPhrase(primary);
  const extra = step.events.slice(1, 3).map(formatEventPhrase);

  let why = 'Advance the algorithm based on the current state.';
  if (primary.op === 'enqueue' || primary.op === 'dequeue') {
    why = 'Process frontier items in FIFO order.';
  } else if (primary.op === 'push' || primary.op === 'pop') {
    why = 'Maintain LIFO order on the stack.';
  } else if (primary.op === 'swap') {
    why = 'Place the element into its target position.';
  } else if (primary.op === 'map_put' || primary.op === 'map_get') {
    why = 'Use O(1) hash map lookup instead of scanning.';
  } else if (primary.op === 'relax_edge') {
    why = 'A shorter path was found through the current node.';
  } else if (primary.op === 'call' || primary.op === 'return') {
    why = primary.op === 'call' ? 'Recurse onto a smaller subproblem.' : 'Unwind frame and pass result back.';
  } else if (primary.op === 'visit') {
    why = 'Mark node as visited so it is not revisited.';
  }

  const result =
    extra.length > 0
      ? extra.join('; ')
      : accumulated && accumulated.visitOrder.length > 0
      ? `Visited order: [${accumulated.visitOrder.join(' -> ')}]`
      : doing;

  return { doing, why, result };
}
