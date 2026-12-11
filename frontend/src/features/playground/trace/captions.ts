import { formatValue } from '../utils/formatValue';
import { TraceEvent, TraceState, TraceStep } from './schema';

export interface TeachingCaption {
  doing: string;
  why: string;
  result: string;
}

function fmt(val: unknown): string {
  return formatValue(val);
}

function getQueueValues(state: TraceState): unknown[] {
  const q = Object.values(state.structures).find((s) => s.type === 'queue');
  return q && Array.isArray(q.value) ? q.value : [];
}

/**
 * Generates a beginner-friendly Doing / Why / Result caption from the executing
 * source line and the current state snapshot. Never emits "Update <var>" or "@" hashes.
 */
export function buildLineAwareCaption(
  sourceLine: string,
  events: TraceEvent[],
  state: TraceState,
  prevState: TraceState | null = null
): TeachingCaption {
  const trimmed = (sourceLine || '').trim();
  const queueVals = getQueueValues(state);
  const prevQueueVals = prevState ? getQueueValues(prevState) : [];

  if (trimmed) {
    // q.add(root) / q.offer(root) / q.append(root)
    if (/\b(?:add|offer|append)\s*\(\s*root\s*\)/.test(trimmed)) {
      const val = queueVals[queueVals.length - 1] ?? 'root';
      return {
        doing: `Put the root node (${fmt(val)}) into the queue.`,
        why: 'BFS starts at the root and keeps waiting nodes in a queue.',
        result: `Queue = ${fmt(queueVals)}.`,
      };
    }

    // q.add(curr.left) / q.add(curr.right)
    const childAddMatch = trimmed.match(/\b(?:add|offer|append)\s*\(\s*\w+\.(left|right)\s*\)/);
    if (childAddMatch) {
      const side = childAddMatch[1];
      const addedVal = queueVals[queueVals.length - 1];
      return {
        doing: `Add the ${side} child${addedVal !== undefined ? ` (${fmt(addedVal)})` : ''} to the queue.`,
        why: `Queue the ${side} child so we visit the next level in order.`,
        result: `Queue = ${fmt(queueVals)}.`,
      };
    }

    // PriorityQueue poll() / remove() for Dijkstra
    if (/\bpq\.(?:poll|remove)\s*\(/.test(trimmed) || /\bheappop\s*\(/.test(trimmed)) {
      const popped = prevQueueVals[0];
      const uVal = state.structures.u?.value ?? state.structures.curr?.value ?? state.structures.node?.value;
      const distVal = state.structures.d?.value ?? state.structures.distU?.value;
      const nodeLabel = popped !== undefined ? fmt(popped) : uVal !== undefined ? `node ${fmt(uVal)}` : 'closest node';
      return {
        doing: `Take the closest unfinished node from the priority queue: ${nodeLabel}${distVal !== undefined ? ` (distance ${fmt(distVal)})` : ''}.`,
        why: 'Dijkstra always finalizes the nearest node first, because no shorter path can appear later.',
        result: `${uVal !== undefined ? `Node ${fmt(uVal)}` : nodeLabel} is finalized; Priority Queue = ${fmt(queueVals)}.`,
      };
    }

    // Dijkstra relaxation: if (d + w < dist[v]) or dist[v] = ...
    const isRelaxUpdate =
      /\bdist(?:ance)?\s*\[\s*\w+\s*\]\s*=/.test(trimmed) ||
      /\bdist(?:ance)?\.(?:set|put)\s*\(/.test(trimmed);
    const isRelaxCheck =
      /\bdist(?:ance)?\s*\[\s*\w+\s*\]/.test(trimmed) &&
      /</.test(trimmed) &&
      /\bif\b/.test(trimmed);

    if (isRelaxUpdate || isRelaxCheck) {
      const uVal = state.structures.u?.value ?? state.structures.curr?.value ?? state.structures.node?.value;
      const vVal = state.structures.v?.value ?? state.structures.neighbor?.value ?? state.structures.to?.value;
      const wVal = state.structures.w?.value ?? state.structures.weight?.value ?? state.structures.cost?.value;
      const distStruct = Object.values(state.structures).find((s) => s.type === 'array' && /dist/i.test(s.id));
      const prevDistStruct = prevState ? Object.values(prevState.structures).find((s) => s.type === 'array' && /dist/i.test(s.id)) : undefined;
      const vIdx = typeof vVal === 'number' ? vVal : -1;
      const newDist = distStruct && Array.isArray(distStruct.value) && vIdx >= 0 ? distStruct.value[vIdx] : undefined;
      const oldDist = prevDistStruct && Array.isArray(prevDistStruct.value) && vIdx >= 0 ? prevDistStruct.value[vIdx] : undefined;
      const edgeText =
        uVal !== undefined && vVal !== undefined
          ? `edge ${fmt(uVal)} -> ${fmt(vVal)}${wVal !== undefined ? ` (weight ${fmt(wVal)})` : ''}`
          : 'neighbor edge';

      if (isRelaxUpdate || (newDist !== undefined && oldDist !== undefined && newDist !== oldDist)) {
        return {
          doing: `Update distance via ${edgeText}.`,
          why: 'We found a shorter path to this neighbor than the best known distance.',
          result:
            vVal !== undefined && newDist !== undefined
              ? `dist[${fmt(vVal)}] becomes ${fmt(newDist)}${oldDist !== undefined ? ` (was ${fmt(oldDist)})` : ''}.`
              : 'Updated shortest distance in dist[].',
        };
      }
      return {
        doing: `Check ${edgeText}.`,
        why: 'Compare the candidate path distance against the current best distance.',
        result:
          newDist !== undefined
            ? `Candidate distance is not less than ${fmt(newDist)}, so keep ${fmt(newDist)}.`
            : 'Current distance is already shorter or equal, so keep it.',
      };
    }

    // q.poll() / q.remove() / q.popleft()
    if (/\b(?:poll|remove|popleft)\s*\(/.test(trimmed)) {
      const popped = prevQueueVals[0];
      const varMatch = trimmed.match(/^(?:[A-Za-z_]\w*\s+)?([A-Za-z_]\w*)\s*=/);
      const varName = varMatch?.[1] || 'curr';
      return {
        doing: `Take the front node${popped !== undefined ? ` (${fmt(popped)})` : ''} out of the queue.`,
        why: 'BFS always handles the node that has waited the longest.',
        result: `${varName} = node ${popped !== undefined ? fmt(popped) : '?'}, Queue = ${fmt(queueVals)}.`,
      };
    }

    // while (!q.isEmpty()) / while q:
    if (/^\s*while\s*\(?\s*!?\s*\w+\.(?:isEmpty|empty)\s*\(\s*\)/.test(trimmed) || /^\s*while\s+q\b/.test(trimmed)) {
      const isEmpty = queueVals.length === 0;
      return {
        doing: 'Check if the queue is empty.',
        why: 'Keep looping while there are waiting nodes to visit.',
        result: isEmpty
          ? 'Queue = [] -> empty, so BFS finishes.'
          : `Queue = ${fmt(queueVals)} -> not empty, so keep going.`,
      };
    }

    // System.out.println(...) / print(...)
    if (/\b(?:System\.out\.print(?:ln)?|print)\s*\(/.test(trimmed)) {
      const treeOrGraph = Object.values(state.structures).find(
        (s) => s.type === 'tree' || s.type === 'graph'
      );
      const visited = treeOrGraph?.visitedNodes ?? [];
      const last = visited[visited.length - 1];
      return {
        doing: `Record node ${last !== undefined ? fmt(last) : ''} in the output.`,
        why: 'Emit the current node value as part of the traversal order.',
        result: `Output = ${fmt(visited)}.`,
      };
    }

    // Generic if-branch check
    if (/^\s*(?:else\s+)?if\s*\(/.test(trimmed)) {
      const condMatch = trimmed.match(/if\s*\((.+)\)/);
      const condText = condMatch ? condMatch[1].trim() : 'condition';
      const hasEnqueue = events.some((e) => e.op === 'enqueue');
      const hasSwap = events.some((e) => e.op === 'swap');
      return {
        doing: `Check condition: ${condText}.`,
        why: 'Only take this branch when the condition holds true.',
        result: hasEnqueue
          ? `Condition is TRUE -> enqueued ${fmt(queueVals[queueVals.length - 1])}.`
          : hasSwap
          ? 'Condition is TRUE -> proceed to swap.'
          : 'Evaluated branch condition.',
      };
    }
  }

  return buildTeachingCaption({ narration: '', events }, state, prevState);
}

export function buildTeachingCaption(
  step: TraceStep | null,
  state: TraceState,
  prevState: TraceState | null = null
): TeachingCaption {
  const events = step?.events ?? [];
  const customWhy = step?.narration?.trim();

  if (events.length === 0) {
    const changed = state.changedScalars
      .slice(0, 3)
      .map((id) => `${id} = ${fmt(state.structures[id]?.value)}`)
      .join(', ');
    return {
      doing: state.codeLine ? `Evaluate line ${state.codeLine}` : 'Check current state',
      why: customWhy || 'Prepare the next comparison or loop check.',
      result: changed || 'State stays unchanged on this check.',
    };
  }

  const priorityOrder: TraceEvent['op'][] = [
    'return_value',
    'swap',
    'dequeue',
    'enqueue',
    'visit_node',
    'mark_edge',
    'push',
    'pop',
    'map_get',
    'map_set',
    'set_cell',
    'set_window',
    'compare',
    'move_pointer',
    'set_value',
    'highlight',
  ];

  let primary = events[0];
  for (const op of priorityOrder) {
    const found = events.find((e) => e.op === op);
    if (found) {
      primary = found;
      break;
    }
  }

  const targetState = state.structures[primary.target];
  const prevTargetState = prevState?.structures[primary.target];

  switch (primary.op) {
    case 'dequeue': {
      const prevQ = Array.isArray(prevTargetState?.value) ? prevTargetState.value : [];
      const front = prevQ.length > 0 ? fmt(prevQ[0]) : 'front node';
      const nowQ = Array.isArray(targetState?.value) ? targetState.value : [];
      return {
        doing: `Take the front of the queue: node ${front}.`,
        why: customWhy || 'BFS always processes the oldest waiting node first.',
        result: `Queue is now ${fmt(nowQ)}.`,
      };
    }

    case 'enqueue': {
      const nowQ = Array.isArray(targetState?.value) ? targetState.value : [];
      return {
        doing: `Add ${fmt(primary.item ?? primary.value)} to the back of the queue.`,
        why: customWhy || 'Queue this neighbor so we visit it in level order.',
        result: `Queue is now ${fmt(nowQ)}.`,
      };
    }

    case 'visit_node': {
      const nodeId = String(primary.node ?? primary.id ?? '');
      const visited = targetState?.visitedNodes ?? [];
      let label = fmt(primary.node ?? primary.id);
      let relation = '';
      if (targetState?.type === 'tree' && Array.isArray(targetState.value)) {
        const nodes = targetState.value as Array<{
          id: string;
          val: unknown;
          leftId?: string | null;
          rightId?: string | null;
        }>;
        const found = nodes.find((n) => String(n.id) === nodeId);
        if (found) {
          label = fmt(found.val);
          const parent = nodes.find(
            (p) => String(p.leftId) === nodeId || String(p.rightId) === nodeId
          );
          if (parent) {
            const side = String(parent.leftId) === nodeId ? 'left' : 'right';
            relation = ` (${side} child of ${fmt(parent.val)})`;
          }
        }
      }
      return {
        doing: `Visit node ${label}${relation}. Mark it visited.`,
        why: customWhy || 'Process this node and mark it visited so we do not visit it again.',
        result: `Visited order: ${fmt(visited)}.`,
      };
    }

    case 'mark_edge': {
      return {
        doing: `Check edge ${fmt(primary.from)} → ${fmt(primary.to)}.`,
        why: customWhy || `See if neighbor ${fmt(primary.to)} still needs to be explored.`,
        result: `Examined edge ${fmt(primary.from)} → ${fmt(primary.to)}.`,
      };
    }

    case 'push': {
      const frames = Array.isArray(targetState?.value) ? targetState.value : [];
      const frame = primary.frame as { fn?: string; args?: Record<string, unknown>; n?: unknown } | undefined;
      const callLabel = frame
        ? `${frame.fn ?? 'fn'}(${frame.n !== undefined ? fmt(frame.n) : Object.entries(frame.args ?? {}).map(([k, v]) => `${k}=${fmt(v)}`).join(', ')})`
        : fmt(primary.item ?? primary.value);
      if (primary.target === 'callStack') {
        return {
          doing: `Go deeper: call ${callLabel} (stack depth ${frames.length}).`,
          why: customWhy || 'Save the current call frame before recursing into this subproblem.',
          result: `Active frame is ${callLabel}.`,
        };
      }
      return {
        doing: `Push ${callLabel} onto ${primary.target}.`,
        why: customWhy || 'Save this active state before going deeper.',
        result: `${primary.target} depth is now ${frames.length}.`,
      };
    }

    case 'pop': {
      const frames = Array.isArray(targetState?.value) ? targetState.value : [];
      if (primary.target === 'callStack') {
        const prevFrames = Array.isArray(prevTargetState?.value) ? prevTargetState.value : [];
        const poppedRaw = prevFrames[prevFrames.length - 1] as
          | { fn?: string; args?: Record<string, unknown>; n?: unknown }
          | undefined;
        const callerRaw = frames[frames.length - 1] as
          | { fn?: string; args?: Record<string, unknown>; n?: unknown }
          | undefined;
        const fmtF = (f?: { fn?: string; args?: Record<string, unknown>; n?: unknown }) =>
          f
            ? `${f.fn ?? 'fn'}(${f.n !== undefined ? fmt(f.n) : Object.entries(f.args ?? {}).map(([k, v]) => `${k}=${fmt(v)}`).join(', ')})`
            : 'caller';
        return {
          doing: `Return from ${fmtF(poppedRaw)}, back to ${frames.length > 0 ? fmtF(callerRaw) : 'main'}.`,
          why: customWhy || 'This recursive call finished, so control returns to the caller.',
          result: `Call stack depth is now ${frames.length}.`,
        };
      }
      return {
        doing: `Pop the top item from ${primary.target}.`,
        why: customWhy || 'This subproblem is finished, so return to the caller.',
        result: `${primary.target} depth is now ${frames.length}.`,
      };
    }

    case 'compare': {
      const pair = Array.isArray(primary.indices) ? primary.indices : [0, 1];
      const arr = Array.isArray(targetState?.value) ? targetState.value : [];
      const a = arr[Number(pair[0])];
      const b = arr[Number(pair[1])];
      return {
        doing: `Compare ${primary.target}[${pair[0]}] (${fmt(a)}) with ${primary.target}[${pair[1]}] (${fmt(b)}).`,
        why: customWhy || 'Check whether these two values match the condition or need swapping.',
        result: `Compared ${fmt(a)} and ${fmt(b)}.`,
      };
    }

    case 'swap': {
      const pair = Array.isArray(primary.indices) ? primary.indices : [0, 1];
      const arr = Array.isArray(targetState?.value) ? targetState.value : [];
      return {
        doing: `Swap ${primary.target}[${pair[0]}] and ${primary.target}[${pair[1]}].`,
        why: customWhy || 'Move each element closer to its target position.',
        result: `${primary.target} is now ${fmt(arr)}.`,
      };
    }

    case 'move_pointer': {
      const ptrName = String(primary.pointer ?? primary.name ?? 'pointer');
      if (primary.node !== undefined || targetState?.type === 'linkedlist' || targetState?.type === 'tree') {
        const nodeTarget = primary.node ?? primary.index;
        return {
          doing: `Point ${ptrName} to node ${fmt(nodeTarget)}.`,
          why: customWhy || `Advance ${ptrName} along the structure to process the next node.`,
          result: `${ptrName} is now at node ${fmt(nodeTarget)}.`,
        };
      }
      const idx = Number(primary.index ?? 0);
      const arr = Array.isArray(targetState?.value) ? targetState.value : [];
      const val = arr[idx];
      return {
        doing: `Move ${ptrName} to index ${idx}${val !== undefined ? ` (${fmt(val)})` : ''}.`,
        why: customWhy || `Advance ${ptrName} to narrow down the search.`,
        result: `${ptrName} = ${idx}${val !== undefined ? ` (${primary.target}[${idx}] = ${fmt(val)})` : ''}.`,
      };
    }

    case 'set_window': {
      const start = Number(primary.start ?? 0);
      const end = Number(primary.end ?? 0);
      const arr = Array.isArray(targetState?.value) ? targetState.value : [];
      const slice = arr.slice(start, end + 1);
      return {
        doing: `Slide window to [${start}..${end}].`,
        why: customWhy || 'Maintain a contiguous subarray window.',
        result: `Window contains ${fmt(slice)}.`,
      };
    }

    case 'map_set': {
      return {
        doing: `Store "${fmt(primary.key)}" → ${fmt(primary.value)} in ${primary.target}.`,
        why: customWhy || 'Save this value so future lookups take O(1) time.',
        result: `${primary.target}["${fmt(primary.key)}"] = ${fmt(primary.value)}.`,
      };
    }

    case 'map_get': {
      const mapObj = (targetState?.value && typeof targetState.value === 'object' ? targetState.value : {}) as Record<string, unknown>;
      const k = String(primary.key ?? '');
      const hit = k in mapObj;
      return {
        doing: `Look up "${k}" in ${primary.target}.`,
        why: customWhy || `Check if the needed value ${k} was seen earlier.`,
        result: hit ? `Found "${k}" → ${fmt(mapObj[k])}!` : `"${k}" is not in ${primary.target} yet.`,
      };
    }

    case 'set_cell': {
      return {
        doing: `Assign ${primary.target}[${String(primary.row)}][${String(primary.col)}] = ${fmt(primary.value)}.`,
        why: customWhy || 'Record the updated state for this grid cell.',
        result: `Cell (${String(primary.row)}, ${String(primary.col)}) is now ${fmt(primary.value)}.`,
      };
    }

    case 'return_value': {
      return {
        doing: `Return ${fmt(primary.value)}.`,
        why: customWhy || 'The algorithm has computed the final answer.',
        result: `Final answer is ${fmt(primary.value)}.`,
      };
    }

    case 'set_value': {
      if (primary.target === 'recursionTree') {
        return {
          doing: 'Expand the recursion call tree with the current subproblem.',
          why: customWhy || 'Visualize the branching recursive calls.',
          result: 'Call tree updated.',
        };
      }
      const valText = fmt(primary.value);
      return {
        doing: Array.isArray(primary.value)
          ? `Populate ${primary.target} with ${valText}.`
          : `${primary.target} holds ${valText}.`,
        why: customWhy || `Keep ${primary.target} ready for the upcoming condition.`,
        result: `${primary.target} is ${valText}.`,
      };
    }

    default:
      return {
        doing: `Inspect ${primary.target}.`,
        why: customWhy || 'Examine the current element.',
        result: 'Ready for next step.',
      };
  }
}
