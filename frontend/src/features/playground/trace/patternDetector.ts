import { IREvent, IRStep, IRStructureKind } from './ir';
import { TracePattern } from './schema';

export interface PatternDetectionResult {
  pattern: TracePattern;
  chipLabel: string;
  score: number;
  scores: Record<string, number>;
}

const SCORE_THRESHOLD = 20;

export function hasRecursiveFrames(steps: IRStep[]): boolean {
  for (const s of steps) {
    const userFrames = s.frames.filter(
      (f) => f.fn && f.fn !== 'main' && f.fn !== '<module>'
    );
    if (userFrames.length >= 2) return true;
  }
  return false;
}

export function detectPatternFromIR(steps: IRStep[], code = ''): PatternDetectionResult {
  const kinds = new Set<IRStructureKind>();
  const eventCounts = new Map<string, number>();
  const pointerNames = new Set<string>();
  const varNames = new Set<string>();
  let hasWeightedGraph = false;
  let hasDistArray = false;

  for (const step of steps) {
    for (const s of step.structures) {
      kinds.add(s.kind);
      if (s.kind === 'graph' && s.edges?.some((e) => e.weight !== undefined)) {
        hasWeightedGraph = true;
      }
      if (s.kind === 'array' && /^(dist|cost|d)$/i.test(s.label)) {
        hasDistArray = true;
      }
    }
    for (const ev of step.events) {
      eventCounts.set(ev.op, (eventCounts.get(ev.op) ?? 0) + 1);
      if (ev.op === 'pointer_move' && ev.pointer) {
        pointerNames.add(ev.pointer);
      }
    }
    for (const v of step.vars) {
      varNames.add(v.name);
    }
  }

  const recursive = hasRecursiveFrames(steps);
  const cnt = (op: IREvent['op']) => eventCounts.get(op) ?? 0;

  const scores: Record<string, number> = {
    dijkstra:
      (kinds.has('pq') ? 20 : 0) +
      (hasDistArray ? 15 : 0) +
      (hasWeightedGraph ? 20 : 0) +
      (cnt('relax_edge') > 0 ? 15 : 0),
    queue_bfs:
      (kinds.has('queue') ? 20 : 0) +
      (kinds.has('tree') || kinds.has('graph') ? 15 : 0) +
      (cnt('enqueue') + cnt('dequeue') > 0 ? 15 : 0),
    dfs_tree_or_graph:
      (kinds.has('tree') || kinds.has('graph') ? 15 : 0) +
      (recursive ? 25 : kinds.has('stack') ? 22 : 0),
    linkedlist:
      (kinds.has('linkedlist') ? 25 : 0) +
      (cnt('pointer_move') > 0 ? 10 : 0),
    matrix:
      (kinds.has('matrix') ? 22 : 0) +
      (cnt('cell_write') > 0 ? 12 : 0),
    hashmap:
      (kinds.has('hashmap') ? 22 : 0) +
      (cnt('map_put') > 0 ? 15 : cnt('map_get') > 0 && !kinds.has('stack') ? 15 : 0),
    stack:
      (kinds.has('stack') && !kinds.has('tree') && !kinds.has('graph') ? 26 : 0) +
      (cnt('push') + cnt('pop') > 0 ? 14 : 0),
    binary_search:
      (kinds.has('array') ? 10 : 0) +
      (['lo', 'hi', 'low', 'high', 'mid'].filter((p) => pointerNames.has(p) || varNames.has(p)).length >= 3 ? 25 : 0),
    sliding_window:
      (kinds.has('array') ? 10 : 0) +
      (varNames.has('window_sum') || varNames.has('windowSum') || /window_sum|windowSum/.test(code) ? 20 : 0) +
      (cnt('window_move') > 0 ? 15 : 0),
    cyclic_sort:
      (kinds.has('array') ? 10 : 0) +
      (cnt('swap') > 0 ? 22 : 0),
    array_pointers:
      (kinds.has('array') ? 10 : 0) +
      (pointerNames.size >= 2 ? 20 : 0),
    dp:
      (kinds.has('array') || kinds.has('matrix') ? 10 : 0) +
      (cnt('cell_write') > 0 && cnt('swap') === 0 && pointerNames.size <= 1 ? 15 : 0),
    recursion:
      (recursive && !kinds.has('tree') && !kinds.has('graph') && !kinds.has('matrix') ? 28 : 0),
  };

  let bestKey = 'neutral';
  let bestScore = 0;
  for (const [k, sc] of Object.entries(scores)) {
    if (sc > bestScore) {
      bestScore = sc;
      bestKey = k;
    }
  }

  if (bestScore < SCORE_THRESHOLD) {
    return {
      pattern: kinds.has('matrix') ? 'matrix' : kinds.has('tree') ? 'tree' : kinds.has('graph') ? 'graph' : 'array_pointers',
      chipLabel: 'Step-by-step walkthrough',
      score: bestScore,
      scores,
    };
  }

  switch (bestKey) {
    case 'dijkstra':
      return { pattern: 'dijkstra', chipLabel: 'Dijkstra shortest path', score: bestScore, scores };
    case 'queue_bfs':
      return {
        pattern: 'queue_bfs',
        chipLabel: kinds.has('tree') ? 'BFS on a binary tree' : 'BFS on a graph',
        score: bestScore,
        scores,
      };
    case 'dfs_tree_or_graph':
      return {
        pattern: kinds.has('tree') ? 'tree' : 'graph',
        chipLabel: recursive ? 'DFS (recursion)' : 'DFS (stack)',
        score: bestScore,
        scores,
      };
    case 'linkedlist':
      return { pattern: 'linkedlist', chipLabel: 'Linked list', score: bestScore, scores };
    case 'matrix':
      return { pattern: 'matrix', chipLabel: 'Matrix traversal', score: bestScore, scores };
    case 'hashmap':
      return { pattern: 'hashmap', chipLabel: 'Hash map lookup', score: bestScore, scores };
    case 'stack':
      return { pattern: 'recursion', chipLabel: 'Stack trace', score: bestScore, scores };
    case 'binary_search':
      return { pattern: 'array_pointers', chipLabel: 'Binary search', score: bestScore, scores };
    case 'sliding_window':
      return { pattern: 'sliding_window', chipLabel: 'Sliding window', score: bestScore, scores };
    case 'cyclic_sort':
      return { pattern: 'array_pointers', chipLabel: 'Cyclic sort', score: bestScore, scores };
    case 'array_pointers':
      return { pattern: 'array_pointers', chipLabel: 'Two pointers', score: bestScore, scores };
    case 'dp':
      return { pattern: 'array_pointers', chipLabel: 'Dynamic programming', score: bestScore, scores };
    case 'recursion':
      return { pattern: 'recursion', chipLabel: 'Recursion', score: bestScore, scores };
    default:
      return { pattern: 'array_pointers', chipLabel: 'Step-by-step walkthrough', score: bestScore, scores };
  }
}
