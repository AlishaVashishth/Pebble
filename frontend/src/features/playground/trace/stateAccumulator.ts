import { IRStep } from './ir';

export type NodeDisplayState = 'unvisited' | 'waiting' | 'current' | 'visited' | 'finalized';

export interface ArrayDisplayState {
  currentIndices: number[];
  compared: [number, number] | null;
  swapped: [number, number] | null;
  settled: number[];
  pointers: Record<string, number>;
}

export interface CollectionDisplayState {
  justAdded: string[];
  justRemoved: string[];
  frontOrTop: string | null;
}

export interface MatrixDisplayState {
  currentCell: [number, number] | null;
  visitedCells: string[];
  queuedCells: string[];
}

export interface HashMapDisplayState {
  justPutKey: string | null;
  justGetKey: string | null;
}

export interface AccumulatedStepState {
  nodeStates: Record<string, NodeDisplayState>;
  visitOrder: string[];
  activeEdges: string[];
  arrayCellStates: Record<string, ArrayDisplayState>;
  collectionStates: Record<string, CollectionDisplayState>;
  matrixStates: Record<string, MatrixDisplayState>;
  hashmapStates: Record<string, HashMapDisplayState>;
  frameReturnValue?: string;
}

export function accumulateIRStates(steps: IRStep[]): AccumulatedStepState[] {
  const visitedSet = new Set<string>();
  const finalizedSet = new Set<string>();
  const visitOrder: string[] = [];
  const activeEdgesSet = new Set<string>();
  const matrixVisited = new Map<string, Set<string>>();
  const arrayPointers = new Map<string, Record<string, number>>();
  const results: AccumulatedStepState[] = [];

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const currentSet = new Set<string>();
    const waitingSet = new Set<string>();

    // Collect waiting items from queue/stack/pq
    for (const s of step.structures) {
      if ((s.kind === 'queue' || s.kind === 'stack' || s.kind === 'deque' || s.kind === 'pq') && Array.isArray(s.items)) {
        for (const item of s.items) {
          waitingSet.add(String(item));
        }
      }
    }

    // Process events
    const arrayCellStates: Record<string, ArrayDisplayState> = {};
    const collectionStates: Record<string, CollectionDisplayState> = {};
    const matrixStates: Record<string, MatrixDisplayState> = {};
    const hashmapStates: Record<string, HashMapDisplayState> = {};
    let frameReturnValue: string | undefined;

    for (const s of step.structures) {
      if (s.kind === 'array') {
        const ptrs = { ...(arrayPointers.get(s.id) ?? {}) };
        arrayPointers.set(s.id, ptrs);
        const items = s.items ?? [];
        const settled: number[] = [];
        for (let idx = 0; idx < items.length; idx++) {
          if (items[idx] === idx + 1) settled.push(idx);
        }
        arrayCellStates[s.id] = {
          currentIndices: [],
          compared: null,
          swapped: null,
          settled,
          pointers: ptrs,
        };
      } else if (s.kind === 'queue' || s.kind === 'stack' || s.kind === 'deque' || s.kind === 'pq') {
        const items = s.items ?? [];
        const frontOrTop =
          items.length === 0
            ? null
            : s.kind === 'stack'
            ? String(items[items.length - 1])
            : String(items[0]);
        collectionStates[s.id] = { justAdded: [], justRemoved: [], frontOrTop };
      } else if (s.kind === 'matrix') {
        if (!matrixVisited.has(s.id)) matrixVisited.set(s.id, new Set<string>());
        matrixStates[s.id] = {
          currentCell: null,
          visitedCells: Array.from(matrixVisited.get(s.id)!),
          queuedCells: [],
        };
      } else if (s.kind === 'hashmap') {
        hashmapStates[s.id] = { justPutKey: null, justGetKey: null };
      }
    }

    for (const ev of step.events) {
      if (ev.op === 'visit' && ev.item !== undefined) {
        const id = String(ev.item);
        currentSet.add(id);
        if (!visitedSet.has(id)) {
          visitedSet.add(id);
          visitOrder.push(id);
        }
      } else if (ev.op === 'dequeue' && ev.item !== undefined) {
        const id = String(ev.item);
        const col = collectionStates[ev.structureId];
        if (col) col.justRemoved.push(id);
        // For Dijkstra PQ dequeue -> finalized
        const st = step.structures.find((s) => s.id === ev.structureId);
        if (st?.kind === 'pq') {
          const m = id.match(/(\d+)\s*\)$/) ?? id.match(/^\(?(\d+)/);
          const nid = m ? m[1] : id;
          finalizedSet.add(nid);
          if (!visitedSet.has(nid)) {
            visitedSet.add(nid);
            visitOrder.push(nid);
          }
          currentSet.add(nid);
        } else {
          currentSet.add(id);
          if (!visitedSet.has(id)) {
            visitedSet.add(id);
            visitOrder.push(id);
          }
        }
      } else if ((ev.op === 'enqueue' || ev.op === 'push') && ev.item !== undefined) {
        const col = collectionStates[ev.structureId];
        if (col) col.justAdded.push(String(ev.item));
      } else if (ev.op === 'pop' && ev.item !== undefined) {
        const col = collectionStates[ev.structureId];
        if (col) col.justRemoved.push(String(ev.item));
      } else if (ev.op === 'relax_edge') {
        if (ev.from && ev.to) activeEdgesSet.add(`${ev.from}->${ev.to}`);
        if (ev.to) {
          // Relaxed neighbor is waiting in PQ, NOT visited/finalized
          waitingSet.add(ev.to);
        }
      } else if (ev.op === 'pointer_move') {
        if (ev.index !== undefined && ev.pointer && arrayCellStates[ev.structureId]) {
          arrayCellStates[ev.structureId].pointers[ev.pointer] = ev.index;
          arrayCellStates[ev.structureId].currentIndices.push(ev.index);
        } else if (ev.item !== undefined) {
          const nid = String(ev.item);
          currentSet.add(nid);
          if (!visitedSet.has(nid)) {
            visitedSet.add(nid);
            visitOrder.push(nid);
          }
        }
      } else if (ev.op === 'swap' && ev.indices && arrayCellStates[ev.structureId]) {
        arrayCellStates[ev.structureId].swapped = ev.indices;
      } else if (ev.op === 'compare' && ev.indices && arrayCellStates[ev.structureId]) {
        arrayCellStates[ev.structureId].compared = ev.indices;
      } else if (ev.op === 'cell_write') {
        if (ev.row !== undefined && ev.col !== undefined && matrixStates[ev.structureId]) {
          matrixStates[ev.structureId].currentCell = [ev.row, ev.col];
          const key = `${ev.row},${ev.col}`;
          matrixVisited.get(ev.structureId)?.add(key);
          matrixStates[ev.structureId].visitedCells = Array.from(matrixVisited.get(ev.structureId)!);
        } else if (ev.index !== undefined && arrayCellStates[ev.structureId]) {
          arrayCellStates[ev.structureId].currentIndices.push(ev.index);
        }
      } else if (ev.op === 'map_put' && ev.key && hashmapStates[ev.structureId]) {
        hashmapStates[ev.structureId].justPutKey = ev.key;
      } else if (ev.op === 'map_get' && ev.key && hashmapStates[ev.structureId]) {
        hashmapStates[ev.structureId].justGetKey = ev.key;
      } else if (ev.op === 'return' && ev.value !== undefined) {
        frameReturnValue = String(ev.value);
      }
    }

    // Build nodeStates with strict precedence: current > finalized > visited > waiting > unvisited
    const nodeStates: Record<string, NodeDisplayState> = {};
    for (const s of step.structures) {
      if (s.nodes) {
        for (const n of s.nodes) {
          if (currentSet.has(n.id)) nodeStates[n.id] = 'current';
          else if (finalizedSet.has(n.id)) nodeStates[n.id] = 'finalized';
          else if (visitedSet.has(n.id)) nodeStates[n.id] = 'visited';
          else if (waitingSet.has(n.id) || waitingSet.has(String(n.val))) nodeStates[n.id] = 'waiting';
          else nodeStates[n.id] = 'unvisited';
        }
      }
    }

    results.push({
      nodeStates,
      visitOrder: [...visitOrder],
      activeEdges: Array.from(activeEdgesSet),
      arrayCellStates,
      collectionStates,
      matrixStates,
      hashmapStates,
      frameReturnValue,
    });
  }

  return results;
}
