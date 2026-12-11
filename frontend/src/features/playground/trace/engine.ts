import {
  StructureRuntimeState,
  Trace,
  TraceEvent,
  TraceState,
  TraceStep,
} from './schema';

function cloneValue<T>(val: T): T {
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map((item) => cloneValue(item)) as unknown as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    out[k] = cloneValue(v);
  }
  return out as T;
}

function cloneStructureState(s: StructureRuntimeState): StructureRuntimeState {
  return {
    id: s.id,
    type: s.type,
    value: cloneValue(s.value),
    pointers: { ...s.pointers },
    nodePointers: { ...s.nodePointers },
    window: s.window ? [s.window[0], s.window[1]] : null,
    highlights: [...s.highlights],
    compared: s.compared ? [s.compared[0], s.compared[1]] : null,
    swapped: s.swapped ? [s.swapped[0], s.swapped[1]] : null,
    visitedNodes: [...s.visitedNodes],
    markedEdges: [...s.markedEdges],
    activeKey: s.activeKey,
    returnValue: cloneValue(s.returnValue),
    currentCell: s.currentCell ? [s.currentCell[0], s.currentCell[1]] : null,
    visitedCells: s.visitedCells.map(([r, c]) => [r, c]),
    pathCells: s.pathCells.map(([r, c]) => [r, c]),
  };
}

function parseCellCoord(raw: unknown): [number, number] | null {
  if (typeof raw === 'string') {
    const parts = raw.split(',').map((p) => Number(p.trim()));
    if (parts.length === 2 && Number.isInteger(parts[0]) && Number.isInteger(parts[1])) {
      return [parts[0], parts[1]];
    }
  } else if (Array.isArray(raw) && raw.length === 2) {
    const r = Number(raw[0]);
    const c = Number(raw[1]);
    if (Number.isInteger(r) && Number.isInteger(c)) {
      return [r, c];
    }
  }
  return null;
}

function pushUniqueCoord(list: [number, number][], coord: [number, number]): void {
  if (!list.some(([r, c]) => r === coord[0] && c === coord[1])) {
    list.push(coord);
  }
}

export function createInitialState(trace: Trace): TraceState {
  const structures: Record<string, StructureRuntimeState> = {};

  for (const def of trace.structures) {
    structures[def.id] = {
      id: def.id,
      type: def.type,
      value: cloneValue(def.initial),
      pointers: {},
      nodePointers: {},
      window: null,
      highlights: [],
      compared: null,
      swapped: null,
      visitedNodes: [],
      markedEdges: [],
      activeKey: null,
      returnValue: undefined,
      currentCell: null,
      visitedCells: [],
      pathCells: [],
    };
  }

  return {
    stepIndex: -1,
    narration: 'Initial state before execution begins.',
    codeLine: undefined,
    changedScalars: [],
    structures,
  };
}

function applyEvent(
  target: StructureRuntimeState,
  event: TraceEvent
): StructureRuntimeState {
  const next = cloneStructureState(target);

  switch (event.op) {
    case 'set_value': {
      if (typeof event.index === 'number' && Array.isArray(next.value)) {
        const arr = [...next.value];
        if (event.index >= 0 && event.index < arr.length) {
          arr[event.index] = cloneValue(event.value);
        }
        next.value = arr;
      } else {
        next.value = cloneValue(event.value);
      }
      break;
    }

    case 'highlight': {
      const coordsToTrack: [number, number][] = [];
      if (Array.isArray(event.indices)) {
        for (const idx of event.indices) {
          if (typeof idx === 'number' || typeof idx === 'string') {
            next.highlights.push(idx);
          }
          const coord = parseCellCoord(idx);
          if (coord) coordsToTrack.push(coord);
        }
      } else if (event.index !== undefined && (typeof event.index === 'number' || typeof event.index === 'string')) {
        next.highlights.push(event.index);
        const coord = parseCellCoord(event.index);
        if (coord) coordsToTrack.push(coord);
      } else if (event.key !== undefined && (typeof event.key === 'number' || typeof event.key === 'string')) {
        next.highlights.push(event.key);
      } else if (event.node !== undefined && (typeof event.node === 'number' || typeof event.node === 'string')) {
        next.highlights.push(event.node);
      }

      if (next.type === 'matrix' && coordsToTrack.length > 0) {
        for (const coord of coordsToTrack) {
          next.currentCell = coord;
          pushUniqueCoord(next.visitedCells, coord);
          if (event.path) {
            pushUniqueCoord(next.pathCells, coord);
          }
        }
      }
      break;
    }

    case 'move_pointer': {
      const name = String(event.pointer ?? event.name ?? 'ptr');
      if (
        event.node !== undefined ||
        next.type === 'linkedlist' ||
        next.type === 'tree' ||
        next.type === 'graph'
      ) {
        const nodeTarget = event.node ?? event.to ?? event.index;
        if (nodeTarget === null || nodeTarget === undefined) {
          delete next.nodePointers[name];
        } else {
          next.nodePointers[name] = String(nodeTarget);
        }
      } else {
        const idx = Number(event.index ?? event.to ?? 0);
        if (Number.isFinite(idx)) {
          next.pointers[name] = idx;
        }
      }
      break;
    }

    case 'set_window': {
      if (event.start === null || event.end === null) {
        next.window = null;
      } else {
        const start = Number(event.start ?? 0);
        const end = Number(event.end ?? 0);
        if (Number.isFinite(start) && Number.isFinite(end)) {
          next.window = [start, end];
        }
      }
      break;
    }

    case 'push': {
      const arr = Array.isArray(next.value) ? [...next.value] : [];
      const item = event.item ?? event.frame ?? event.value;
      arr.push(cloneValue(item));
      next.value = arr;
      break;
    }

    case 'pop': {
      if (Array.isArray(next.value) && next.value.length > 0) {
        const arr = [...next.value];
        arr.pop();
        next.value = arr;
      }
      break;
    }

    case 'enqueue': {
      const arr = Array.isArray(next.value) ? [...next.value] : [];
      const item = event.item ?? event.value;
      arr.push(cloneValue(item));
      next.value = arr;
      break;
    }

    case 'dequeue': {
      if (Array.isArray(next.value) && next.value.length > 0) {
        const arr = [...next.value];
        arr.shift();
        next.value = arr;
      }
      break;
    }

    case 'visit_node': {
      const nodeId = String(event.node ?? event.id ?? '');
      if (nodeId) {
        if (!next.visitedNodes.includes(nodeId)) {
          next.visitedNodes.push(nodeId);
        }
        next.highlights.push(nodeId);
      }
      break;
    }

    case 'mark_edge': {
      const edge =
        typeof event.edge === 'string'
          ? event.edge
          : `${String(event.from ?? '')}->${String(event.to ?? '')}`;
      if (edge && edge !== '->' && !next.markedEdges.includes(edge)) {
        next.markedEdges.push(edge);
      }
      break;
    }

    case 'set_cell': {
      const row = Number(event.row);
      const col = Number(event.col);
      if (Array.isArray(next.value) && Array.isArray(next.value[row])) {
        const matrix = next.value.map((r) => (Array.isArray(r) ? [...r] : r));
        if (col >= 0 && col < (matrix[row] as unknown[]).length) {
          (matrix[row] as unknown[])[col] = cloneValue(event.value);
          next.currentCell = [row, col];
          pushUniqueCoord(next.visitedCells, [row, col]);
          if (event.path) {
            pushUniqueCoord(next.pathCells, [row, col]);
          }
        }
        next.value = matrix;
      }
      break;
    }

    case 'map_set': {
      const key = String(event.key ?? '');
      const mapObj =
        next.value && typeof next.value === 'object' && !Array.isArray(next.value)
          ? { ...(next.value as Record<string, unknown>) }
          : {};
      mapObj[key] = cloneValue(event.value);
      next.value = mapObj;
      next.activeKey = key;
      next.highlights.push(key);
      break;
    }

    case 'map_get': {
      const key = String(event.key ?? '');
      next.activeKey = key;
      next.highlights.push(key);
      break;
    }

    case 'compare': {
      const pair = Array.isArray(event.indices)
        ? [Number(event.indices[0]), Number(event.indices[1])]
        : [Number(event.i ?? event.a ?? 0), Number(event.j ?? event.b ?? 0)];
      if (Number.isFinite(pair[0]) && Number.isFinite(pair[1])) {
        next.compared = [pair[0], pair[1]];
        next.highlights.push(pair[0], pair[1]);
      }
      break;
    }

    case 'swap': {
      const pair = Array.isArray(event.indices)
        ? [Number(event.indices[0]), Number(event.indices[1])]
        : [Number(event.i ?? event.a ?? 0), Number(event.j ?? event.b ?? 0)];
      if (
        Array.isArray(next.value) &&
        Number.isFinite(pair[0]) &&
        Number.isFinite(pair[1]) &&
        pair[0] >= 0 &&
        pair[1] >= 0 &&
        pair[0] < next.value.length &&
        pair[1] < next.value.length
      ) {
        const arr = [...next.value];
        const tmp = arr[pair[0]];
        arr[pair[0]] = arr[pair[1]];
        arr[pair[1]] = tmp;
        next.value = arr;
        next.swapped = [pair[0], pair[1]];
        next.highlights.push(pair[0], pair[1]);
      }
      break;
    }

    case 'return_value': {
      next.returnValue = cloneValue(event.value);
      if (
        next.type === 'recursion' &&
        Array.isArray(next.value) &&
        next.value.length > 0
      ) {
        const frames = [...next.value];
        const top = frames[frames.length - 1];
        if (top && typeof top === 'object' && !Array.isArray(top)) {
          frames[frames.length - 1] = {
            ...(top as Record<string, unknown>),
            returnValue: cloneValue(event.value),
          };
          next.value = frames;
        }
      }
      break;
    }
  }

  return next;
}

/**
 * Pure function that applies a single TraceStep to a TraceState and returns a new TraceState.
 * Transient per-step visual cues (highlights, compared, swapped, activeKey, returnValue)
 * are reset before applying the step's events.
 */
export function applyStep(state: TraceState, step: TraceStep): TraceState {
  const nextStructures: Record<string, StructureRuntimeState> = {};

  for (const [id, structState] of Object.entries(state.structures)) {
    const cloned = cloneStructureState(structState);
    cloned.highlights = [];
    cloned.compared = null;
    cloned.swapped = null;
    cloned.activeKey = null;
    cloned.returnValue = undefined;
    cloned.currentCell = null;
    nextStructures[id] = cloned;
  }

  for (const event of step.events) {
    const existing = nextStructures[event.target];
    if (!existing) continue;
    nextStructures[event.target] = applyEvent(existing, event);
  }

  const changedScalars: string[] = [];
  for (const [id, nextStruct] of Object.entries(nextStructures)) {
    if (nextStruct.type === 'scalar') {
      const prevVal = state.structures[id]?.value;
      if (JSON.stringify(prevVal) !== JSON.stringify(nextStruct.value)) {
        changedScalars.push(id);
      }
    }
  }

  return {
    stepIndex: state.stepIndex + 1,
    narration: step.narration,
    codeLine: step.codeLine,
    changedScalars,
    structures: nextStructures,
  };
}

/**
 * Precomputes state snapshots for every step in a Trace so forward and backward
 * stepping is instant and side-effect free.
 *
 * Returns an array of length `trace.steps.length + 1`:
 *  - snapshots[0]: initial state (stepIndex = -1)
 *  - snapshots[i + 1]: state after applying trace.steps[i] (stepIndex = i)
 */
export function buildSnapshots(trace: Trace): TraceState[] {
  const initial = createInitialState(trace);
  const snapshots: TraceState[] = [initial];

  let current = initial;
  for (const step of trace.steps) {
    current = applyStep(current, step);
    snapshots.push(current);
  }

  return snapshots;
}
