import type { TraceStep as LegacyTraceStep } from '../../../lib/playground.ts';
import type { ReconstructedSnapshot } from './reconstruct.ts';

export type NodeVisualStatus = 'unvisited' | 'waiting' | 'current' | 'visited' | 'finalized';

export interface TraversalStepState {
  nodeStates: Record<string, NodeVisualStatus>;
  waitingIds: string[];
  currentNodeId: string | null;
  visitedOrder: string[];
  finalizedIds: string[];
  activeEdge: { from: string; to: string } | null;
}

function extractNodeIdFromValue(val: unknown): string | null {
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  if (typeof val === 'string' && val.trim() !== '' && !val.includes('@')) {
    const trimmed = val.trim();
    if (/^-?\d+$/.test(trimmed)) return trimmed;
    const nodeMatch = trimmed.match(/^node\s+(-?\d+)$/i);
    if (nodeMatch) return nodeMatch[1];
  }
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    const obj = val as Record<string, unknown>;
    if (typeof obj.$ref === 'number') return String(obj.$ref);
    if (typeof obj.$id === 'number') return String(obj.$id);
  }
  return null;
}

function extractVisitedFromLocals(localVars: Record<string, unknown>): string[] {
  const result: string[] = [];
  for (const [k, v] of Object.entries(localVars)) {
    if (!/(visited|seen|output|res|ans|order)/i.test(k)) continue;
    if (Array.isArray(v)) {
      v.forEach((item, idx) => {
        if (typeof item === 'boolean') {
          if (item) result.push(String(idx));
        } else {
          const nid = extractNodeIdFromValue(item);
          if (nid) result.push(nid);
        }
      });
    } else if (v && typeof v === 'object') {
      for (const [mk, mv] of Object.entries(v as Record<string, unknown>)) {
        if (mv === true || mv === 1) result.push(mk);
      }
    }
  }
  return result;
}

/**
 * Accumulates node states monotonically across all execution steps so that
 * `visited` and `finalized` never regress and Prev/Next scrubbing stays 100% consistent.
 */
export function computeTraversalTimeline(
  rawSteps: LegacyTraceStep[],
  reconstructedList: ReconstructedSnapshot[],
  pattern: string
): TraversalStepState[] {
  const timeline: TraversalStepState[] = [];
  const visitedSet = new Set<string>();
  const visitedOrder: string[] = [];
  const finalizedSet = new Set<string>();
  const allKnownNodeIds = new Set<string>();

  let prevCurrentId: string | null = null;
  let prevPQIds: string[] = [];

  const markVisited = (id: string | null) => {
    if (!id) return;
    if (!visitedSet.has(id)) {
      visitedSet.add(id);
      visitedOrder.push(id);
    }
  };

  for (let idx = 0; idx < rawSteps.length; idx++) {
    const step = rawSteps[idx];
    const recon = reconstructedList[idx];
    const locals = step.local_vars || {};

    // Any node that was current in an earlier step becomes visited.
    if (prevCurrentId) {
      markVisited(prevCurrentId);
    }

    // Register known node IDs from structures
    if (recon.tree) {
      for (const n of recon.tree.nodes) allKnownNodeIds.add(n.id);
    }
    if (recon.weightedGraph) {
      for (const n of recon.weightedGraph.nodes) allKnownNodeIds.add(n.id);
    }

    // Waiting nodes: queue, heap/PQ, stack, or call stack node args
    const waitingSet = new Set<string>();
    for (const id of recon.queue?.nodeIds ?? []) waitingSet.add(id);
    for (const id of recon.heap?.nodeIds ?? []) waitingSet.add(id);
    for (const val of recon.stack?.values ?? []) {
      const nid = extractNodeIdFromValue(val);
      if (nid) waitingSet.add(nid);
    }

    const callStack = step.call_stack || [];
    for (let fIdx = 0; fIdx < Math.max(0, callStack.length - 1); fIdx++) {
      const frame = callStack[fIdx];
      for (const argVal of Object.values(frame.args || {})) {
        const nid = extractNodeIdFromValue(argVal);
        if (nid) waitingSet.add(nid);
      }
    }

    // Explicit visited/output arrays/sets in locals
    for (const vId of extractVisitedFromLocals(locals)) {
      markVisited(vId);
    }
    if (step.graph_view?.visited) {
      for (const vId of step.graph_view.visited) {
        markVisited(String(vId));
      }
    }

    // Dijkstra PQ poll -> finalized
    const currPQIds = recon.heap?.nodeIds ?? [];
    if (pattern === 'dijkstra' && prevPQIds.length > currPQIds.length && prevPQIds[0]) {
      finalizedSet.add(prevPQIds[0]);
      markVisited(prevPQIds[0]);
    }
    prevPQIds = currPQIds;

    // Determine active current node on this step
    let currentNodeId: string | null = null;
    const ptrs = recon.tree?.pointers ?? {};
    for (const key of ['curr', 'current', 'node', 'u', 'root']) {
      if (ptrs[key]) {
        currentNodeId = ptrs[key];
        break;
      }
    }
    if (!currentNodeId && step.graph_view?.current_node !== undefined && step.graph_view?.current_node !== null) {
      currentNodeId = String(step.graph_view.current_node);
    }
    if (!currentNodeId) {
      for (const key of ['u', 'curr', 'current', 'node']) {
        if (locals[key] !== undefined) {
          const nid = extractNodeIdFromValue(locals[key]);
          if (nid) {
            currentNodeId = nid;
            break;
          }
        }
      }
    }
    if (!currentNodeId && callStack.length > 0) {
      const topFrame = callStack[callStack.length - 1];
      for (const argVal of Object.values(topFrame.args || {})) {
        const nid = extractNodeIdFromValue(argVal);
        if (nid) {
          currentNodeId = nid;
          break;
        }
      }
    }

    if (currentNodeId) {
      allKnownNodeIds.add(currentNodeId);
      if (pattern !== 'dijkstra') {
        markVisited(currentNodeId);
      }
    }

    // Edge highlight: parent/prevCurrent -> currentNodeId or scalar u -> v
    let activeEdge: { from: string; to: string } | null = null;
    const scalarU = extractNodeIdFromValue(locals.u ?? locals.curr ?? locals.node ?? locals.from);
    const scalarV = extractNodeIdFromValue(locals.v ?? locals.neighbor ?? locals.nei ?? locals.to);
    if (scalarU && scalarV && scalarU !== scalarV) {
      activeEdge = { from: scalarU, to: scalarV };
    } else if (prevCurrentId && currentNodeId && prevCurrentId !== currentNodeId) {
      activeEdge = { from: prevCurrentId, to: currentNodeId };
    }

    const nodeStates: Record<string, NodeVisualStatus> = {};
    for (const id of allKnownNodeIds) {
      if (id === currentNodeId) nodeStates[id] = 'current';
      else if (finalizedSet.has(id)) nodeStates[id] = 'finalized';
      else if (visitedSet.has(id)) nodeStates[id] = 'visited';
      else if (waitingSet.has(id)) nodeStates[id] = 'waiting';
      else nodeStates[id] = 'unvisited';
    }
    for (const id of waitingSet) {
      if (!nodeStates[id]) nodeStates[id] = 'waiting';
    }
    for (const id of visitedSet) {
      if (id !== currentNodeId && !finalizedSet.has(id)) nodeStates[id] = 'visited';
    }
    for (const id of finalizedSet) {
      if (id !== currentNodeId) nodeStates[id] = 'finalized';
    }
    if (currentNodeId) {
      nodeStates[currentNodeId] = 'current';
    }

    timeline.push({
      nodeStates,
      waitingIds: Array.from(waitingSet),
      currentNodeId,
      visitedOrder: [...visitedOrder],
      finalizedIds: Array.from(finalizedSet),
      activeEdge,
    });

    prevCurrentId = currentNodeId;
  }

  return timeline;
}
