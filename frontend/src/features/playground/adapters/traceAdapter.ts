import type { ExecuteResponse, TraceStep as LegacyTraceStep } from '../../../lib/playground.ts';
import { reconstructFromLocals } from '../structures/reconstruct';
import { isRawObjectRef, sanitizeObjectRef } from '../structures/serialize';
import { computeTraversalTimeline } from '../structures/traversalState';
import { formatValue } from '../utils/formatValue';
import { normalizeCode } from '../utils/normalizeCode';
import { rawStepsToIRv2, IRStep, RawBackendStep, inferCollectionKindsFromCode } from '../trace/ir';
import type { RecursionTreeNode } from '../visuals/RecursionTreeView';
import { inferEventsForTrace } from '../trace/inferEvents';
import { accumulateIRStates, AccumulatedStepState } from '../trace/stateAccumulator';
import { detectPatternFromIR, PatternDetectionResult } from '../trace/patternDetector';
import { selectPanelsFromIR, PanelPlan } from '../components/panelRegistry';
import { buildEventCaption, EventCaption } from '../trace/eventCaptions';
import type {
  StructureType,
  Trace,
  TraceEvent,
  TracePattern,
  TraceStep,
  TraceStructureDef,
} from '../trace/schema';

export const MAX_ADAPTED_STEPS = 300;

export interface AdaptTraceResult {
  trace: Trace;
  truncated: boolean;
  originalStepCount: number;
  error?: string;
}

interface ParsedGraph {
  nodes: Array<{ id: string; label?: string }>;
  edges: Array<{ from: string; to: string }>;
}

function hasSelfRecursion(code: string): boolean {
  const patterns = [
    /\b(?:def|function)\s+([A-Za-z_]\w*)\s*\(/g,
    /^\s*(?:(?:public|private|protected|static|final)\s+)+(?:int|long|double|float|boolean|char|void|String|Node|TreeNode|ListNode|List<[^>]+>|int\[\])\s+([A-Za-z_]\w*)\s*\(/gm,
  ];

  for (const regex of patterns) {
    for (const match of code.matchAll(regex)) {
      const fnName = match[1];
      if (!fnName || fnName === 'main') continue;
      const bodyAfterDef = code.slice((match.index ?? 0) + match[0].length);
      const callRegex = new RegExp(`\\b${fnName}\\s*\\(`);
      if (callRegex.test(bodyAfterDef)) {
        return true;
      }
    }
  }
  return false;
}

function is2DArray(val: unknown): val is unknown[][] {
  return Array.isArray(val) && val.length > 0 && Array.isArray(val[0]);
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isScalar(val: unknown): val is string | number | boolean | null {
  if (val === null) return true;
  if (typeof val === 'number' || typeof val === 'boolean') return true;
  if (typeof val === 'string') {
    if (isRawObjectRef(val)) return false;
    return (
      !val.startsWith('<function ') &&
      !val.startsWith('<class ') &&
      !val.startsWith('<module ') &&
      val.length <= 40
    );
  }
  return false;
}

export function parseGraphInput(rawText: string): ParsedGraph | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // Normalize Python-like dict/list syntax to valid JSON:
  // e.g. {0:[1,2],1:[3]} -> {"0":[1,2],"1":[3]}
  let jsonCandidate = trimmed.replace(/'/g, '"');
  jsonCandidate = jsonCandidate.replace(/([{,]\s*)([A-Za-z0-9_]+)\s*:/g, '$1"$2":');

  try {
    const parsed = JSON.parse(jsonCandidate);

    // Case A: Adjacency dict { "0": [1, 2], "1": [3] }
    if (isPlainObject(parsed)) {
      const nodeSet = new Set<string>();
      const edges: Array<{ from: string; to: string }> = [];

      for (const [rawFrom, neighbors] of Object.entries(parsed)) {
        const from = String(rawFrom);
        nodeSet.add(from);
        if (Array.isArray(neighbors)) {
          for (const rawTo of neighbors) {
            const to = String(rawTo);
            nodeSet.add(to);
            edges.push({ from, to });
          }
        }
      }

      if (nodeSet.size === 0) return null;
      return {
        nodes: Array.from(nodeSet).map((id) => ({ id, label: id })),
        edges,
      };
    }

    // Case B: Edge list [[0, 1], [0, 2]]
    if (Array.isArray(parsed) && parsed.length > 0 && Array.isArray(parsed[0])) {
      const nodeSet = new Set<string>();
      const edges: Array<{ from: string; to: string }> = [];
      for (const item of parsed) {
        if (Array.isArray(item) && item.length >= 2) {
          const from = String(item[0]);
          const to = String(item[1]);
          nodeSet.add(from);
          nodeSet.add(to);
          edges.push({ from, to });
        }
      }
      if (nodeSet.size === 0) return null;
      return {
        nodes: Array.from(nodeSet).map((id) => ({ id, label: id })),
        edges,
      };
    }
  } catch {
    return null;
  }

  return null;
}

function isBinaryAdjMatrixShape(val: unknown, code: string): val is number[][] {
  if (!is2DArray(val) || val.length < 2) return false;
  const n = val.length;
  if (val[0].length !== n) return false;
  const allBinary = val.every((row) => row.every((c) => c === 0 || c === 1));
  if (!allBinary) return false;
  const zeroDiag = val.every((row, i) => row[i] === 0);
  const hasGridBounds = /\b(?:top|bottom|num_islands|numIslands|islands)\b|grid\[/i.test(code);
  return zeroDiag && !hasGridBounds && /\b(?:queue|deque|bfs|dfs|visited|vis|adj|graph)\b/i.test(code);
}

function isUnweightedAdjListShape(val: unknown): val is Array<Array<number | string>> {
  if (!Array.isArray(val) || val.length < 2) return false;
  if (!val.every((row) => Array.isArray(row) && row.every((x) => typeof x === 'number' || typeof x === 'string'))) {
    return false;
  }
  const len0 = val[0].length;
  return val.some((row) => row.length !== len0);
}

function isEdgeListShape(val: unknown, code: string): val is Array<Array<number | string>> {
  if (!Array.isArray(val) || val.length < 2) return false;
  const allPairs = val.every(
    (e) =>
      Array.isArray(e) &&
      (e.length === 2 || e.length === 3) &&
      (typeof e[0] === 'number' || typeof e[0] === 'string') &&
      (typeof e[1] === 'number' || typeof e[1] === 'string')
  );
  if (!allPairs) return false;
  return /\b(?:edge|edges|bfs|dfs|adj|graph|u\s*,\s*v)\b/i.test(code);
}

function extractPlainDictTree(val: unknown): Array<{ id: string; val: string | number; leftId: string | null; rightId: string | null }> | null {
  if (!isPlainObject(val) || '$id' in val || '$type' in val) return null;
  if (!('val' in val || 'value' in val || 'data' in val) || !('left' in val || 'right' in val)) return null;
  const nodes: Array<{ id: string; val: string | number; leftId: string | null; rightId: string | null }> = [];
  let nextId = 1;
  const walk = (node: unknown): string | null => {
    if (!isPlainObject(node)) return null;
    if (!('val' in node || 'value' in node || 'data' in node)) return null;
    const id = `map_node_${nextId++}`;
    const rawVal = node.val ?? node.value ?? node.data ?? '';
    const leftId = walk(node.left);
    const rightId = walk(node.right);
    nodes.push({
      id,
      val: typeof rawVal === 'number' ? rawVal : String(rawVal),
      leftId,
      rightId,
    });
    return id;
  };
  walk(val);
  return nodes.length > 0 ? nodes : null;
}

function isHeapVariable(name: string, val: unknown, code: string): boolean {
  if (isPlainObject(val) && val.$type === 'heap' && Array.isArray(val.items)) return true;
  if (!Array.isArray(val)) return false;
  if (/^(pq|heap|min_heap|max_heap)$/i.test(name)) return true;
  if (new RegExp(`\\bheapq\\.(?:heappush|heappop|heapify|heappushpop|heapreplace)\\s*\\(\\s*${name}\\b`).test(code)) {
    return true;
  }
  const hasHeapArithmetic =
    /\b2\s*\*\s*\w+\s*\+\s*1\b/.test(code) &&
    (/\b2\s*\*\s*\w+\s*\+\s*2\b/.test(code) || /\(\s*\w+\s*-\s*1\s*\)\s*(?:\/\/|\/)\s*2\b/.test(code));
  if (hasHeapArithmetic && !/^(out|res|result|ans|output|visited|seen)$/i.test(name)) {
    if (val.length === 0 || !Array.isArray(val[0])) return true;
  }
  return false;
}

function extractGraphFromSteps(
  rawSteps: LegacyTraceStep[],
  sampleInput: string,
  code: string = ''
): ParsedGraph | null {
  const fromView = rawSteps.find((s) => s.graph_view && s.graph_view.nodes.length > 0)?.graph_view;
  if (fromView) {
    return {
      nodes: fromView.nodes.map((n) => ({ id: String(n.id), label: n.label || String(n.id) })),
      edges: fromView.edges.map((e) => ({ from: String(e.source), to: String(e.target) })),
    };
  }

  // Scan in reverse so incremental edge-additions yield the fullest graph
  for (let idx = rawSteps.length - 1; idx >= 0; idx--) {
    const s = rawSteps[idx];
    for (const [k, v] of Object.entries(s.local_vars || {})) {
      if (isPlainObject(v) && !('$id' in v) && !('$type' in v)) {
        const keys = Object.keys(v);
        const isAdjDict =
          keys.length >= 2 &&
          keys.every(
            (ek) =>
              Array.isArray(v[ek]) &&
              (v[ek] as unknown[]).every(
                (item) => typeof item === 'string' || typeof item === 'number' || (Array.isArray(item) && item.length === 2)
              )
          );
        if (isAdjDict) {
          const parsed = parseGraphInput(JSON.stringify(v));
          if (parsed) return parsed;
        }
      }
      if (isBinaryAdjMatrixShape(v, code)) {
        const nodes = v.map((_, i) => ({ id: String(i), label: String(i) }));
        const edges: Array<{ from: string; to: string }> = [];
        for (let r = 0; r < v.length; r++) {
          for (let c = 0; c < v[r].length; c++) {
            if (v[r][c] === 1) edges.push({ from: String(r), to: String(c) });
          }
        }
        return { nodes, edges };
      }
      if (isUnweightedAdjListShape(v)) {
        const nodeSet = new Set<string>(v.map((_, i) => String(i)));
        const edges: Array<{ from: string; to: string }> = [];
        v.forEach((nbrs, u) => {
          nbrs.forEach((nbr) => {
            const to = String(nbr);
            nodeSet.add(to);
            edges.push({ from: String(u), to });
          });
        });
        return { nodes: Array.from(nodeSet).map((id) => ({ id, label: id })), edges };
      }
      if (isEdgeListShape(v, code) || (/(graph|adj|edges)/i.test(k) && (isPlainObject(v) || is2DArray(v)))) {
        const parsed = parseGraphInput(JSON.stringify(v));
        if (parsed) return parsed;
      }
    }
  }

  return parseGraphInput(sampleInput);
}

export function detectPattern(rawSteps: LegacyTraceStep[], code: string): TracePattern {
  const reconstructedList = rawSteps.map((s) => reconstructFromLocals(s.local_vars || {}));
  const hasWeightedGraph = reconstructedList.some((r) => r.weightedGraph !== null);
  const hasHeap = reconstructedList.some((r) => r.heap !== null);
  const hasDistArray = reconstructedList.some((r) => r.distArray !== null);
  const hasReconstructedTree = reconstructedList.some((r) => r.tree !== null);
  const hasReconstructedList = reconstructedList.some((r) => r.linkedList !== null);
  const hasReconstructedQueue = reconstructedList.some((r) => r.queue !== null);
  const hasReconstructedMatrix = reconstructedList.some((r) => r.matrix !== null);
  const hasReconstructedMap = reconstructedList.some((r) => r.hashmap !== null);

  if (
    (hasHeap && (hasWeightedGraph || hasDistArray)) ||
    (/\bPriorityQueue\b/.test(code) && /\bdist(?:ance|ances)?\b/.test(code)) ||
    (/\bheapq\b/.test(code) && (hasWeightedGraph || hasDistArray))
  ) {
    return 'dijkstra';
  }

  const hasGraph =
    rawSteps.some((s) => s.graph_view && s.graph_view.nodes.length > 0) ||
    extractGraphFromSteps(rawSteps, '', code) !== null;

  const hasQueue =
    hasReconstructedQueue ||
    rawSteps.some((s) => s.queue_view && s.queue_view.length > 0);
  const usesDequeOrQueue = /\b(deque|Queue|ArrayDeque|LinkedList|popleft|poll\s*\(|pop\(0\))\b/.test(code);
  const usesVisitedOrBfsLoop = /\b(visited|seen|isEmpty|while\s+q)\b/.test(code);

  if (hasQueue && (hasReconstructedTree || usesVisitedOrBfsLoop || hasGraph)) {
    return 'queue_bfs';
  }
  if (usesDequeOrQueue && usesVisitedOrBfsLoop) {
    return 'queue_bfs';
  }

  if (hasReconstructedList) return 'linkedlist';

  const hasTree =
    hasReconstructedTree ||
    rawSteps.some((s) => s.tree_view && s.tree_view.length > 0) ||
    rawSteps.some((s) => Object.values(s.local_vars || {}).some((v) => extractPlainDictTree(v) !== null));
  if (hasTree) return 'tree';

  if (hasGraph) return 'graph';

  const hasInputMatrix = rawSteps.some((s) =>
    Object.entries(s.local_vars || {}).some(
      ([k, v]) =>
        !/^(res|ans|result|out|output|paths)$/i.test(k) &&
        !isBinaryAdjMatrixShape(v, code) &&
        !isEdgeListShape(v, code) &&
        is2DArray(v) &&
        v.length >= 2
    )
  );
  if (hasInputMatrix || /\[\s*[a-zA-Z_]\w*\s*\]\s*\[\s*[a-zA-Z_]\w*\s*\]/.test(code)) {
    return 'matrix';
  }

  const hasSameFnRecursion = rawSteps.some((s) => {
    const counts = new Map<string, number>();
    for (const f of s.call_stack || []) {
      const fn = f.func_name;
      if (!fn || fn === 'main' || fn === '<module>') continue;
      const c = (counts.get(fn) ?? 0) + 1;
      counts.set(fn, c);
      if (c >= 2) return true;
    }
    return false;
  });
  if (hasSameFnRecursion) return 'recursion';

  const { stackVars, queueVars } = inferCollectionKindsFromCode(code);
  const hasStack = reconstructedList.some((r) => r.stack !== null) || stackVars.size > 0;
  // Constant lookup dicts (like bracket pairs) should not override an active Stack
  const mapMutates = rawSteps.some((s, idx) => {
    if (idx === 0) return false;
    const m = findMapInfo([s]);
    if (!m) return false;
    return JSON.stringify(s.local_vars?.[m.name]) !== JSON.stringify(rawSteps[0].local_vars?.[m.name]);
  });
  if (hasStack && !hasReconstructedTree && (!hasReconstructedMap || !mapMutates)) {
    return 'recursion';
  }
  if ((hasQueue || queueVars.size > 0) && !hasReconstructedTree && !hasReconstructedMap && !hasStack) {
    return 'queue_bfs';
  }

  // Detect sliding window on string (e.g. left/right pointers over a string)
  const hasString = rawSteps.some((s) =>
    Object.values(s.local_vars || {}).some(
      (v) => typeof v === 'string' && v.length >= 2 && !/^(true|false|null|none)$/i.test(v)
    )
  );
  const hasWindowPtrs = rawSteps.some((s) => {
    const keys = Object.keys(s.local_vars || {});
    return (keys.includes('left') || keys.includes('l') || keys.includes('start')) &&
      (keys.includes('right') || keys.includes('r') || keys.includes('end'));
  });
  if (hasString && hasWindowPtrs && !hasStack) {
    return 'sliding_window';
  }

  const hasMap =
    hasReconstructedMap ||
    rawSteps.some((s) => Boolean(s.hash_map_view && s.hash_map_view.entries.length > 0));
  const usesDictLookup = /\b(\w+\s+in\s+\w+|\.get\s*\(|containsKey\s*\()/.test(code);
  if (hasMap && (usesDictLookup || rawSteps.some((s) => s.hash_map_view))) {
    return 'hashmap';
  }

  const hasWindow = rawSteps.some(
    (s) =>
      Boolean(s.window) ||
      Object.keys(s.local_vars || {}).some((k) => /window/i.test(k))
  );
  if (hasWindow) return 'sliding_window';

  const hasArray =
    reconstructedList.some((r) => r.array !== null) ||
    rawSteps.some((s) => Object.values(s.local_vars || {}).some((v) => Array.isArray(v)));
  if (hasArray) return 'array_pointers';

  if (hasMap) return 'hashmap';
  return 'array_pointers';
}

function pointersChanged(
  prev: Record<string, number> | undefined,
  curr: Record<string, number> | undefined
): boolean {
  const p = prev || {};
  const c = curr || {};
  const keys = new Set([...Object.keys(p), ...Object.keys(c)]);
  for (const k of keys) {
    if (p[k] !== c[k]) return true;
  }
  return false;
}

export function sampleSteps(
  rawSteps: LegacyTraceStep[],
  maxSteps: number = MAX_ADAPTED_STEPS
): { sampled: LegacyTraceStep[]; truncated: boolean; originalCount: number } {
  const originalCount = rawSteps.length;
  if (originalCount <= maxSteps) {
    return { sampled: rawSteps, truncated: false, originalCount };
  }

  // Smart compression: drop low-value / duplicate-condition steps that change no structure or variable,
  // while ALWAYS keeping step 0, the last step, and every state-changing step.
  const important = new Set<number>([0, originalCount - 1]);
  let prevVarsJson = JSON.stringify(rawSteps[0]?.local_vars || {});

  for (let i = 1; i < originalCount - 1; i++) {
    const prev = rawSteps[i - 1];
    const curr = rawSteps[i];
    const currVarsJson = JSON.stringify(curr.local_vars || {});
    const varsChanged = currVarsJson !== prevVarsJson;

    if (
      varsChanged ||
      pointersChanged(prev.pointers, curr.pointers) ||
      curr.operation_type === 'swap' ||
      curr.operation_type === 'compare' ||
      curr.operation_type === 'call' ||
      curr.operation_type === 'return' ||
      (curr.return_value !== undefined && curr.return_value !== null) ||
      JSON.stringify(prev.window) !== JSON.stringify(curr.window) ||
      (prev.call_stack?.length ?? 0) !== (curr.call_stack?.length ?? 0) ||
      Boolean(curr.call_stack?.some((f) => f.return_value !== null && f.return_value !== undefined)) ||
      (prev.queue_view?.length ?? 0) !== (curr.queue_view?.length ?? 0)
    ) {
      important.add(i);
      prevVarsJson = currVarsJson;
    }
  }

  let indices = Array.from(important).sort((a, b) => a - b);

  // If smart compression already fit within maxSteps, no semantic information was lost!
  if (indices.length <= maxSteps) {
    return {
      sampled: indices.map((idx) => rawSteps[idx]),
      truncated: false,
      originalCount,
    };
  }

  // Still > maxSteps even after dropping low-value steps: evenly sample middle, keeping first & last
  const downsampled: number[] = [0];
  const inner = indices.slice(1, -1);
  const budget = maxSteps - 2;
  for (let k = 0; k < budget; k++) {
    const pick = Math.floor((k * inner.length) / budget);
    downsampled.push(inner[pick]);
  }
  downsampled.push(originalCount - 1);
  indices = Array.from(new Set(downsampled)).sort((a, b) => a - b);

  return {
    sampled: indices.map((idx) => rawSteps[idx]),
    truncated: true,
    originalCount,
  };
}

function buildTemplateNarration(
  step: LegacyTraceStep,
  prev: LegacyTraceStep | null,
  events: TraceEvent[]
): string {
  for (const ev of events) {
    if (ev.op === 'swap' && Array.isArray(ev.indices)) {
      return `Swap elements at indices ${ev.indices[0]} and ${ev.indices[1]}.`;
    }
    if (ev.op === 'compare' && Array.isArray(ev.indices)) {
      return `Compare elements at indices ${ev.indices[0]} and ${ev.indices[1]}.`;
    }
    if (ev.op === 'enqueue') {
      return `Enqueue node ${String(ev.item)} into the queue.`;
    }
    if (ev.op === 'dequeue') {
      return `Dequeue the front node from the queue.`;
    }
    if (ev.op === 'visit_node') {
      return `Visit node ${String(ev.node)} and mark it visited.`;
    }
    if (ev.op === 'mark_edge') {
      return `Explore edge ${String(ev.from)} -> ${String(ev.to)}.`;
    }
    if (ev.op === 'set_cell') {
      return `Update cell (${ev.row}, ${ev.col}) to ${String(ev.value)}.`;
    }
    if (ev.op === 'map_set') {
      return `Store "${String(ev.key)}" = ${String(ev.value)} in the map.`;
    }
    if (ev.op === 'map_get') {
      return `Look up "${String(ev.key)}" in the map.`;
    }
    if (ev.op === 'push' && ev.frame && typeof ev.frame === 'object') {
      const f = ev.frame as { fn?: string; args?: Record<string, unknown> };
      const argStr = Object.entries(f.args || {})
        .map(([k, v]) => `${k}=${String(v)}`)
        .join(', ');
      return `Call ${f.fn || 'fn'}(${argStr}) and push stack frame.`;
    }
    if (ev.op === 'pop') {
      return `Pop the top frame from the stack.`;
    }
    if (ev.op === 'return_value') {
      return `Return ${String(ev.value)}.`;
    }
  }

  if (step.pointers) {
    const prevPtrs = prev?.pointers || {};
    for (const [name, idx] of Object.entries(step.pointers)) {
      if (typeof idx === 'number' && prevPtrs[name] !== idx) {
        if (typeof prevPtrs[name] === 'number') {
          return `Move ${name} pointer from ${prevPtrs[name]} to ${idx}.`;
        }
        return `Set ${name} pointer to index ${idx}.`;
      }
    }
  }

  if (
    step.window &&
    (!prev?.window || prev.window[0] !== step.window[0] || prev.window[1] !== step.window[1])
  ) {
    return `Adjust sliding window to [${step.window[0]}..${step.window[1]}].`;
  }

  const changedValues = events.filter((e) => e.op === 'set_value');
  if (changedValues.length > 0) {
    const first = changedValues[0];
    if (first.target === 'recursionTree') {
      return 'Advance the recursion call tree.';
    }
    return `${first.target} becomes ${formatValue(first.value)}.`;
  }

  if (step.explanation && step.explanation.trim()) return String(sanitizeObjectRef(step.explanation.trim()));
  if (step.description && step.description.trim()) return String(sanitizeObjectRef(step.description.trim()));
  return step.line_number > 0 ? `Execute line ${step.line_number}.` : 'Advance execution.';
}

function findPrimaryStringInfo(
  rawSteps: LegacyTraceStep[]
): { name: string; initial: string } | null {
  for (const s of rawSteps) {
    for (const [k, v] of Object.entries(s.local_vars || {})) {
      if (typeof v === 'string' && v.length >= 2 && !/^(true|false|null|none)$/i.test(v)) {
        return { name: k, initial: v };
      }
    }
  }
  return null;
}

function findPrimaryArrayInfo(
  rawSteps: LegacyTraceStep[]
): { name: string; initial: unknown[] } | null {
  for (const s of rawSteps) {
    if (
      s.active_array &&
      !/(queue|q|deque|stack|st|inStack|outStack|visited|seen)/i.test(s.active_array) &&
      Array.isArray(s.local_vars?.[s.active_array])
    ) {
      return { name: s.active_array, initial: s.local_vars[s.active_array] as unknown[] };
    }
    for (const [k, v] of Object.entries(s.local_vars || {})) {
      if (Array.isArray(v) && !is2DArray(v) && !/(queue|q|deque|stack|visited|seen)/i.test(k)) {
        return { name: k, initial: v };
      }
    }
  }
  return null;
}

function findMapInfo(rawSteps: LegacyTraceStep[]): { name: string; initial: Record<string, unknown> } | null {
  for (const s of rawSteps) {
    if (s.hash_map_view) {
      return { name: 'map', initial: {} };
    }
    for (const [k, v] of Object.entries(s.local_vars || {})) {
      if (isPlainObject(v) && !('$type' in v) && !('$id' in v) && !('$ref' in v) && !/(graph|adj)/i.test(k)) {
        return { name: k, initial: {} };
      }
    }
  }
  return null;
}

function extractQueueArray(step: LegacyTraceStep | null): unknown[] {
  if (!step) return [];
  if (Array.isArray(step.queue_view)) return step.queue_view;
  for (const [k, v] of Object.entries(step.local_vars || {})) {
    if (/(queue|deque|^q$)/i.test(k) && Array.isArray(v)) {
      return v;
    }
  }
  return [];
}

function extractVisitedList(step: LegacyTraceStep | null): string[] {
  if (!step) return [];
  if (step.graph_view?.visited) return step.graph_view.visited.map(String);
  for (const [k, v] of Object.entries(step.local_vars || {})) {
    if (/(visited|seen)/i.test(k) && Array.isArray(v)) {
      if (v.length > 0 && v.every((x) => typeof x === 'boolean')) {
        const out: string[] = [];
        for (let i = 0; i < v.length; i++) {
          if (v[i] === true) out.push(String(i));
        }
        return out;
      }
      return v.map(String);
    }
  }
  return [];
}

function extractMapEntries(step: LegacyTraceStep | null, mapName: string): Record<string, unknown> {
  if (!step) return {};
  if (step.hash_map_view) {
    const out: Record<string, unknown> = {};
    for (const entry of step.hash_map_view.entries) {
      out[entry.key] = entry.value;
    }
    return out;
  }
  const raw = step.local_vars?.[mapName];
  if (isPlainObject(raw)) {
    return raw;
  }
  return {};
}

export function adaptExecutionTrace(
  rawSteps: LegacyTraceStep[],
  code: string,
  title: string = 'Code Execution Trace',
  sampleInput: string = ''
): AdaptTraceResult {
  const normalizedCode = normalizeCode(code);
  const userLineCount = normalizedCode.trimEnd() ? normalizedCode.trimEnd().split('\n').length : 0;
  let lastValidLine = userLineCount > 0 ? 1 : 0;
  const lineMappedSteps =
    userLineCount > 0
      ? rawSteps.reduce<LegacyTraceStep[]>((acc, s) => {
          const ln = s.line_number ?? 0;
          if (ln >= 1 && ln <= userLineCount) {
            lastValidLine = ln;
            acc.push(s);
          } else if (ln > userLineCount) {
            acc.push({ ...s, line_number: lastValidLine });
          } else {
            acc.push(s);
          }
          return acc;
        }, [])
      : rawSteps;

  const { sampled, truncated, originalCount } = sampleSteps(lineMappedSteps, MAX_ADAPTED_STEPS);
  const pattern = detectPattern(sampled, normalizedCode);
  const reconstructedList = sampled.map((s) => reconstructFromLocals(s.local_vars || {}));

  const structures: TraceStructureDef[] = [];
  const primaryArray = findPrimaryArrayInfo(sampled);
  const primaryString = findPrimaryStringInfo(sampled);
  const mapInfo = findMapInfo(sampled);
  const { stackVars } = inferCollectionKindsFromCode(code);

  const addStruct = (id: string, type: StructureType, initial: unknown) => {
    if (!structures.some((s) => s.id === id)) {
      structures.push({ id, type, initial });
    }
  };

  const firstReconTree =
    reconstructedList.reduce<typeof reconstructedList[number]['tree']>((best, r) => {
      if (!r.tree) return best;
      if (!best || r.tree.nodes.length > best.nodes.length) return r.tree;
      return best;
    }, null);
  const firstReconList = reconstructedList.find((r) => r.linkedList !== null)?.linkedList ?? null;
  const firstReconWeightedGraph = reconstructedList.reduce<
    typeof reconstructedList[number]['weightedGraph']
  >((best, r) => {
    if (!r.weightedGraph) return best;
    if (!best || r.weightedGraph.edges.length > best.edges.length || r.weightedGraph.nodes.length > best.nodes.length) {
      return r.weightedGraph;
    }
    return best;
  }, null);
  const firstReconDist = reconstructedList.find((r) => r.distArray !== null)?.distArray ?? null;

  const hasUserCallStack = sampled.some((s) => {
    const userFrames = (s.call_stack || []).filter(
      (f) => f.func_name && f.func_name !== 'main' && f.func_name !== '<module>'
    );
    return userFrames.length >= 2;
  });

  if (pattern === 'dijkstra') {
    addStruct('graph', 'graph', firstReconWeightedGraph || { nodes: [], edges: [] });
    if (firstReconDist) {
      addStruct(firstReconDist.id, 'array', firstReconDist.value);
    }
    addStruct('pq', 'queue', []);
  } else if (pattern === 'queue_bfs') {
    const firstTreeView = sampled.find((s) => s.tree_view && s.tree_view.length > 0)?.tree_view;
    let firstPlainTree: ReturnType<typeof extractPlainDictTree> = null;
    if (!firstReconTree && !firstTreeView) {
      for (const s of sampled) {
        for (const v of Object.values(s.local_vars || {})) {
          const candidate = extractPlainDictTree(v);
          if (candidate && (!firstPlainTree || candidate.length > firstPlainTree.length)) {
            firstPlainTree = candidate;
          }
        }
      }
    }
    if (firstReconTree) {
      addStruct('tree', 'tree', firstReconTree.nodes);
      addStruct('queue', 'queue', []);
    } else if (firstTreeView && firstTreeView.length > 0) {
      addStruct(
        'tree',
        'tree',
        firstTreeView.map((n) => ({
          id: n.id,
          val: n.val,
          leftId: n.left_id ?? null,
          rightId: n.right_id ?? null,
        }))
      );
      addStruct('queue', 'queue', []);
    } else if (firstPlainTree) {
      addStruct('tree', 'tree', firstPlainTree);
      addStruct('queue', 'queue', []);
    } else {
      const parsedGraph = extractGraphFromSteps(sampled, sampleInput, code);
      if (parsedGraph) {
        let adjMatrix: number[][] | undefined;
        for (const s of sampled) {
          for (const v of Object.values(s.local_vars || {})) {
            if (isBinaryAdjMatrixShape(v, code)) {
              adjMatrix = v;
              break;
            }
          }
          if (adjMatrix) break;
        }
        addStruct('graph', 'graph', adjMatrix ? { ...parsedGraph, adjMatrix } : parsedGraph);
        addStruct('queue', 'queue', []);
      } else if (
        !/\b(graph|adj|visited|bfs)\b/i.test(code) &&
        (reconstructedList.some((r) => r.queue !== null) ||
          sampled.some((s) => (s.queue_view?.length ?? 0) > 0))
      ) {
        addStruct('queue', 'queue', []);
      } else {
        return {
          trace: { title, pattern, structures: [], steps: [] },
          truncated: false,
          originalStepCount: originalCount,
          error:
            'Could not build the graph from your code or sample input. Provide an adjacency list like {0:[1,2],1:[3]} in Sample input.',
        };
      }
    }
  } else if (pattern === 'linkedlist') {
    addStruct('list', 'linkedlist', firstReconList?.nodes || []);
  } else if (pattern === 'recursion') {
    if (hasUserCallStack) {
      addStruct('callStack', 'recursion', []);
    }
    if (firstReconTree) {
      addStruct('tree', 'tree', firstReconTree.nodes);
    } else if (primaryArray) {
      addStruct(primaryArray.name, 'array', primaryArray.initial);
    }
  } else if (pattern === 'matrix') {
    for (const s of sampled) {
      for (const [k, v] of Object.entries(s.local_vars || {})) {
        if (is2DArray(v) && !/^(res|ans|result|out|output|paths)$/i.test(k)) {
          addStruct(k, 'matrix', v);
          break;
        }
      }
      if (structures.length > 0) break;
    }
    for (const outName of ['res', 'out', 'result']) {
      if (sampled.some((s) => Array.isArray((s.local_vars || {})[outName]))) {
        addStruct(outName, 'array', []);
        break;
      }
    }
  } else if (pattern === 'tree') {
    const isTreeInsertion = /\binsert\b/i.test(code) && !hasUserCallStack;
    if (firstReconTree) {
      addStruct('tree', 'tree', isTreeInsertion ? (reconstructedList[0]?.tree?.nodes ?? []) : firstReconTree.nodes);
    } else {
      const initTree = isTreeInsertion
        ? (sampled[0]?.tree_view && sampled[0].tree_view.length > 0 ? sampled[0].tree_view : [])
        : (sampled.find((s) => s.tree_view && s.tree_view.length > 0)?.tree_view || []);
      addStruct(
        'tree',
        'tree',
        initTree.map((n) => ({
          id: n.id,
          val: n.val,
          leftId: n.left_id ?? null,
          rightId: n.right_id ?? null,
        }))
      );
    }
  } else if (pattern === 'graph') {
    const parsedGraph = extractGraphFromSteps(sampled, sampleInput, code);
    if (!parsedGraph) {
      return {
        trace: { title, pattern, structures: [], steps: [] },
        truncated: false,
        originalStepCount: originalCount,
        error:
          'Could not parse the graph structure. Provide an adjacency list like {0:[1,2],1:[3]} in Sample input.',
      };
    }
    let adjMatrix: number[][] | undefined;
    for (const s of sampled) {
      for (const v of Object.values(s.local_vars || {})) {
        if (isBinaryAdjMatrixShape(v, code)) {
          adjMatrix = v;
          break;
        }
      }
      if (adjMatrix) break;
    }
    addStruct('graph', 'graph', adjMatrix ? { ...parsedGraph, adjMatrix } : parsedGraph);
  } else if (pattern === 'hashmap') {
    if (primaryArray) {
      addStruct(primaryArray.name, 'array', primaryArray.initial);
    }
    addStruct(mapInfo?.name || 'map', 'hashmap', {});
  } else if (pattern === 'sliding_window' && primaryString && !primaryArray) {
    addStruct(primaryString.name, 'string', primaryString.initial.split(''));
    if (mapInfo) {
      addStruct(mapInfo.name, 'hashmap', {});
    }
  } else if (primaryArray) {
    addStruct(primaryArray.name, 'array', primaryArray.initial);
  }

  // Register standalone heap/priority-queue structure when present (non-Dijkstra, non-tree)
  let detectedHeapVar: string | null = null;
  if (pattern !== 'dijkstra' && !firstReconTree && !sampled.some((s) => s.tree_view && s.tree_view.length > 0)) {
    for (const s of sampled) {
      for (const [k, v] of Object.entries(s.local_vars || {})) {
        if (isHeapVariable(k, v, code)) {
          detectedHeapVar = k;
          const initItems = isPlainObject(v) && Array.isArray(v.items) ? v.items : Array.isArray(v) ? v : [];
          const existing = structures.find((st) => st.id === k);
          if (existing) {
            existing.type = 'heap';
            existing.initial = initItems;
          } else {
            addStruct(k, 'heap', initItems);
          }
          break;
        }
      }
      if (detectedHeapVar) break;
    }
  }

  // Detect branching recursion (any parent_frame_id spawning >= 2 distinct child frames)
  const childrenByParent = new Map<string, Set<string>>();
  for (const s of sampled) {
    for (const f of s.call_stack || []) {
      if (f.parent_frame_id && f.frame_id) {
        const set = childrenByParent.get(f.parent_frame_id) ?? new Set<string>();
        set.add(f.frame_id);
        childrenByParent.set(f.parent_frame_id, set);
      }
    }
  }
  const hasBranchingRecursion = Array.from(childrenByParent.values()).some((set) => set.size >= 2);

  // Include callStack ONLY when real recursion is present (same user function >= 2 times on stack)
  if (hasUserCallStack) {
    addStruct('callStack', 'recursion', []);
    if (!firstReconTree && (hasBranchingRecursion || pattern === 'recursion')) {
      addStruct('recursionTree', 'tree', []);
    }
  }

  // Include EVERY explicit stack variable (if 1 stack, keep canonical id 'stack'; if 2+, use each variable's name)
  const explicitStackNames: string[] = [];
  for (const s of sampled) {
    for (const [k, v] of Object.entries(s.local_vars || {})) {
      const isTypedStack = isPlainObject(v) && v.$type === 'stack';
      const isUsageStack = Array.isArray(v) && (stackVars.has(k) || /^(stack|st|inStack|outStack)$/i.test(k));
      if ((isTypedStack || isUsageStack) && !explicitStackNames.includes(k)) {
        explicitStackNames.push(k);
      }
    }
  }
  if (explicitStackNames.length === 0 && reconstructedList.some((r) => r.stack !== null)) {
    explicitStackNames.push('stack');
  }
  if (explicitStackNames.length === 1) {
    addStruct('stack', 'stack', []);
  } else {
    for (const sName of explicitStackNames) {
      addStruct(sName, 'stack', []);
    }
  }

  // Register scalar variables so VariablesStrip can prioritize changed + active-line ones (capped to 6 in UI)
  const scalarNames = new Set<string>();
  const WRAPPER_VAR_RE = /^(args|scanner|sc|br|pw|sb|pebble_.*|Solution|Main|sol|System|_|__|tmp|temp|idx_tmp|it|iter)$/i;
  for (const s of sampled) {
    for (const [k, v] of Object.entries(s.local_vars || {})) {
      if (scalarNames.size >= 24) break;
      if (structures.some((st) => st.id === k)) continue;
      if (WRAPPER_VAR_RE.test(k) || k.startsWith('_')) continue;
      if (/(queue|deque|^q$|^pq$|priority|visited|seen|graph|adj)/i.test(k)) continue;
      if (isScalar(v)) {
        scalarNames.add(k);
      }
    }
  }
  for (const name of scalarNames) {
    addStruct(name, 'scalar', null);
  }

  // Do not add an empty placeholder 'arr' structure when no structures exist

  const steps: TraceStep[] = [];
  const codeLines = code.split('\n');
  const traversalTimeline = computeTraversalTimeline(sampled, reconstructedList, pattern);
  const matrixStruct = structures.find((s) => s.type === 'matrix');
  const arrayStruct = structures.find((s) => s.type === 'array');
  const mapStruct = structures.find((s) => s.type === 'hashmap');
  const callStackStruct = structures.find((s) => s.id === 'callStack');
  const explicitStackStruct = structures.find((s) => s.type === 'stack');
  const stringStruct = structures.find((s) => s.type === 'string');
  const recursionTreeStruct = structures.find((s) => s.id === 'recursionTree');
  let bestTreeInsertLen = 0;
  const matrixVisitedCoords = new Set<string>();
  const recTreeNodesMap = new Map<string, RecursionTreeNode>();
  const recSigCounts = new Map<string, number>();
  const treeOrGraphTarget = structures.find((s) => s.type === 'tree' || s.type === 'graph')?.id;

  for (let idx = 0; idx < sampled.length; idx++) {
    const step = sampled[idx];
    const prev = idx > 0 ? sampled[idx - 1] : null;
    const recon = reconstructedList[idx];
    const prevRecon = idx > 0 ? reconstructedList[idx - 1] : null;
    const events: TraceEvent[] = [];

    const bfsTargetId = structures.some((s) => s.id === 'tree') ? 'tree' : 'graph';

    // Monotonic node coloring, current pointer, and active edge across steps (BFS, DFS, Tree, Graph, Dijkstra)
    if (treeOrGraphTarget) {
      const currTrav = traversalTimeline[idx];
      const prevTrav = idx > 0 ? traversalTimeline[idx - 1] : null;
      const prevVisitedSet = new Set(prevTrav?.visitedOrder ?? []);
      for (const vId of currTrav.visitedOrder) {
        if (!prevVisitedSet.has(vId)) {
          events.push({ op: 'visit_node', target: treeOrGraphTarget, node: vId });
        }
      }
      if (currTrav.currentNodeId && currTrav.currentNodeId !== prevTrav?.currentNodeId) {
        events.push({
          op: 'move_pointer',
          target: treeOrGraphTarget,
          pointer: 'curr',
          node: currTrav.currentNodeId,
        });
      }
      if (
        currTrav.activeEdge &&
        (currTrav.activeEdge.from !== prevTrav?.activeEdge?.from ||
          currTrav.activeEdge.to !== prevTrav?.activeEdge?.to)
      ) {
        events.push({
          op: 'mark_edge',
          target: treeOrGraphTarget,
          from: currTrav.activeEdge.from,
          to: currTrav.activeEdge.to,
        });
      }
    }

    // 0. Dijkstra / weighted graph ops (pq, visit_node, mark_edge, dist array)
    const hasUserCallStack = sampled.some((s) => {
    const userFrames = (s.call_stack || []).filter(
      (f) => f.func_name && f.func_name !== 'main' && f.func_name !== '<module>'
    );
    return userFrames.length >= 2;
  });

  if (pattern === 'dijkstra') {
      const prevPQVals = prevRecon?.heap?.values ?? [];
      const currPQVals = recon.heap?.values ?? [];
      const prevPQNodeIds = prevRecon?.heap?.nodeIds ?? [];
      const prevLabels = prevPQVals.map((v) => formatValue(v));
      const currLabels = currPQVals.map((v) => formatValue(v));

      if (JSON.stringify(prevLabels) !== JSON.stringify(currLabels)) {
        if (currPQVals.length < prevPQVals.length && prevPQNodeIds[0]) {
          events.push({ op: 'visit_node', target: 'graph', node: String(prevPQNodeIds[0]) });
        }
        events.push({ op: 'set_value', target: 'pq', value: currLabels });
      }

      const currU =
        step.local_vars?.u ??
        step.local_vars?.curr ??
        step.local_vars?.node ??
        step.local_vars?.from;
      const currV =
        step.local_vars?.v ??
        step.local_vars?.neighbor ??
        step.local_vars?.nei ??
        step.local_vars?.next ??
        step.local_vars?.to;
      const prevV =
        prev?.local_vars?.v ??
        prev?.local_vars?.neighbor ??
        prev?.local_vars?.nei ??
        prev?.local_vars?.next ??
        prev?.local_vars?.to;

      const srcLine = codeLines[(step.line_number ?? 1) - 1] || '';
      if (
        currU !== undefined &&
        isScalar(currU)
      ) {
        events.push({ op: 'move_pointer', target: 'graph', pointer: 'u', node: String(currU) });
        if (/\.(poll|remove)\s*\(/.test(srcLine)) {
          events.push({ op: 'visit_node', target: 'graph', node: String(currU) });
        }
      }

      if (
        currU !== undefined &&
        currV !== undefined &&
        isScalar(currU) &&
        isScalar(currV) &&
        currV !== prevV
      ) {
        events.push({
          op: 'mark_edge',
          target: 'graph',
          from: String(currU),
          to: String(currV),
        });
      }

      if (recon.distArray && firstReconDist) {
        const prevDist = prevRecon?.distArray?.value ?? [];
        const currDist = recon.distArray.value;
        for (let di = 0; di < currDist.length; di++) {
          if (currDist[di] !== prevDist[di]) {
            events.push({
              op: 'set_value',
              target: firstReconDist.id,
              index: di,
              value: currDist[di],
            });
            events.push({
              op: 'highlight',
              target: firstReconDist.id,
              index: di,
            });
          }
        }
      }
    }

    // 1. BFS / Graph ops (enqueue, dequeue, visit_node, mark_edge)
    if (pattern === 'queue_bfs' || pattern === 'graph') {
      const prevQ = prevRecon?.queue ? prevRecon.queue.values : extractQueueArray(prev);
      const currQ = recon.queue ? recon.queue.values : extractQueueArray(step);
      const prevQNodeIds = prevRecon?.queue ? prevRecon.queue.nodeIds : [];

      if (currQ.length > prevQ.length) {
        for (let qIdx = prevQ.length; qIdx < currQ.length; qIdx++) {
          events.push({ op: 'enqueue', target: 'queue', item: currQ[qIdx] });
        }
      } else if (currQ.length < prevQ.length && prevQ.length > 0) {
        events.push({ op: 'dequeue', target: 'queue' });
        if (structures.some((s) => s.id === bfsTargetId)) {
          const poppedNodeId = prevQNodeIds[0] ?? String(prevQ[0]);
          events.push({ op: 'visit_node', target: bfsTargetId, node: poppedNodeId });
        }
      }

      if (recon.tree && bfsTargetId === 'tree') {
        const prevPtrs = prevRecon?.tree?.pointers || {};
        for (const [pName, nId] of Object.entries(recon.tree.pointers)) {
          if (prevPtrs[pName] !== nId) {
            events.push({ op: 'move_pointer', target: 'tree', pointer: pName, node: nId });
            if (pName === 'curr' || pName === 'current' || pName === 'node') {
              events.push({ op: 'visit_node', target: 'tree', node: nId });
            }
          }
        }
      }

      const prevVisited = extractVisitedList(prev);
      const currVisited = extractVisitedList(step);
      for (const vNode of currVisited) {
        if (!prevVisited.includes(vNode)) {
          events.push({ op: 'visit_node', target: bfsTargetId, node: vNode });
        }
      }

      const currNode =
        step.graph_view?.current_node ??
        step.local_vars?.node ??
        step.local_vars?.curr ??
        step.local_vars?.u;
      const neighborNode =
        step.local_vars?.neighbor ??
        step.local_vars?.nei ??
        step.local_vars?.nxt ??
        step.local_vars?.v;
      const prevNeighbor =
        prev?.local_vars?.neighbor ??
        prev?.local_vars?.nei ??
        prev?.local_vars?.nxt ??
        prev?.local_vars?.v;

      if (
        currNode !== undefined &&
        neighborNode !== undefined &&
        isScalar(currNode) &&
        isScalar(neighborNode) &&
        neighborNode !== prevNeighbor
      ) {
        events.push({
          op: 'mark_edge',
          target: 'graph',
          from: String(currNode),
          to: String(neighborNode),
        });
      }
    }

    // 1b. Tree incremental growth (nodes appear as they are inserted, monotonic)
    if (pattern === 'tree' && /\binsert\b/i.test(code) && !hasUserCallStack && structures.some((s) => s.id === 'tree')) {
      if (recon.tree && recon.tree.nodes.length >= bestTreeInsertLen) {
        const prevTreeNodes = prevRecon?.tree?.nodes;
        if (!prevTreeNodes || JSON.stringify(prevTreeNodes) !== JSON.stringify(recon.tree.nodes) || recon.tree.nodes.length > bestTreeInsertLen) {
          bestTreeInsertLen = recon.tree.nodes.length;
          events.push({ op: 'set_value', target: 'tree', value: recon.tree.nodes });
        }
      } else if (step.tree_view && step.tree_view.length >= bestTreeInsertLen) {
        const mapped = step.tree_view.map((n) => ({
          id: n.id,
          val: n.val,
          leftId: n.left_id ?? null,
          rightId: n.right_id ?? null,
        }));
        const prevMapped = (prev?.tree_view || []).map((n) => ({
          id: n.id,
          val: n.val,
          leftId: n.left_id ?? null,
          rightId: n.right_id ?? null,
        }));
        if (JSON.stringify(mapped) !== JSON.stringify(prevMapped)) {
          bestTreeInsertLen = mapped.length;
          events.push({ op: 'set_value', target: 'tree', value: mapped });
        }
      }
    }

    // 1c. Linked List / Tree pointer & link ops
    if (pattern === 'linkedlist' && recon.linkedList) {
      const prevListNodes = prevRecon?.linkedList?.nodes;
      if (!prevListNodes || JSON.stringify(prevListNodes) !== JSON.stringify(recon.linkedList.nodes)) {
        events.push({ op: 'set_value', target: 'list', value: recon.linkedList.nodes });
      }
      const prevPtrs = prevRecon?.linkedList?.pointers || {};
      for (const [pName, nId] of Object.entries(recon.linkedList.pointers)) {
        if (prevPtrs[pName] !== nId) {
          events.push({ op: 'move_pointer', target: 'list', pointer: pName, node: nId });
        }
      }
    }

    // 2. Matrix ops (set_cell + current cell highlight)
    if (matrixStruct) {
      const currMat = step.local_vars?.[matrixStruct.id];
      const prevMat = prev?.local_vars?.[matrixStruct.id];
      const matRows = is2DArray(currMat) ? currMat.length : 0;
      const matCols = is2DArray(currMat) && currMat[0] ? currMat[0].length : 0;
      if (is2DArray(currMat) && is2DArray(prevMat)) {
        for (let r = 0; r < currMat.length; r++) {
          for (let c = 0; c < (currMat[r]?.length ?? 0); c++) {
            if (currMat[r][c] !== prevMat[r]?.[c]) {
              events.push({
                op: 'set_cell',
                target: matrixStruct.id,
                row: r,
                col: c,
                value: currMat[r][c],
              });
            }
          }
        }
      }
      const lineText = step.line_number > 0 ? (codeLines[step.line_number - 1] ?? '') : '';
      const accessRe = new RegExp(`\\b${matrixStruct.id}\\s*\\[\\s*([A-Za-z_]\\w*)\\s*\\]\\s*\\[\\s*([A-Za-z_]\\w*)\\s*\\]`);
      const accessMatch = lineText.match(accessRe);
      let rVar: unknown = accessMatch ? step.local_vars?.[accessMatch[1]] : undefined;
      let cVar: unknown = accessMatch ? step.local_vars?.[accessMatch[2]] : undefined;
      if (typeof rVar !== 'number' || typeof cVar !== 'number') {
        rVar = step.local_vars?.r ?? step.local_vars?.row ?? step.local_vars?.i;
        cVar = step.local_vars?.c ?? step.local_vars?.col ?? step.local_vars?.j;
      }
      if (
        typeof rVar === 'number' &&
        typeof cVar === 'number' &&
        rVar >= 0 &&
        cVar >= 0 &&
        (matRows === 0 || rVar < matRows) &&
        (matCols === 0 || cVar < matCols)
      ) {
        matrixVisitedCoords.add(`${rVar},${cVar}`);
        events.push({ op: 'highlight', target: matrixStruct.id, index: `${rVar},${cVar}` });
      } else if (is2DArray(currMat) && arrayStruct) {
        const currOut = step.local_vars?.[arrayStruct.id];
        const prevOut = prev?.local_vars?.[arrayStruct.id];
        if (Array.isArray(currOut) && Array.isArray(prevOut) && currOut.length > prevOut.length) {
          for (let oi = prevOut.length; oi < currOut.length; oi++) {
            const targetVal = currOut[oi];
            let matchedCoord: string | null = null;
            for (let mr = 0; mr < currMat.length && !matchedCoord; mr++) {
              for (let mc = 0; mc < (currMat[mr]?.length ?? 0); mc++) {
                const key = `${mr},${mc}`;
                if (!matrixVisitedCoords.has(key) && currMat[mr][mc] === targetVal) {
                  matchedCoord = key;
                  break;
                }
              }
            }
            if (matchedCoord) {
              matrixVisitedCoords.add(matchedCoord);
              events.push({ op: 'highlight', target: matrixStruct.id, index: matchedCoord });
            }
          }
        }
      }
    }

    // 3. Recursion / explicit stack push & pop (works for recursion, DFS on tree/graph, and Stack/Deque)
    if (callStackStruct) {
      const prevRaw = prev?.call_stack || [];
      const currRaw = step.call_stack || [];
      const prevUser = prevRaw.filter((f) => f.func_name !== 'main');
      const currUser = currRaw.filter((f) => f.func_name !== 'main');
      const prevStack = prevUser.length > 0 ? prevUser : prevRaw;
      const currStack = currUser.length > 0 ? currUser : currRaw;

      if (currStack.length > prevStack.length) {
        for (let fi = prevStack.length; fi < currStack.length; fi++) {
          const top = currStack[fi];
          events.push({
            op: 'push',
            target: 'callStack',
            frame: {
              fn: top.func_name,
              args: top.args,
              line: top.line_number,
              depth: top.depth ?? fi + 1,
            },
          });
        }
      } else if (currStack.length < prevStack.length) {
        for (let fi = currStack.length; fi < prevStack.length; fi++) {
          events.push({ op: 'pop', target: 'callStack' });
        }
      }
      if (step.operation_type === 'return' && step.return_value !== undefined && step.return_value !== null) {
        events.push({ op: 'return_value', target: 'callStack', value: step.return_value });
      }

      if (recursionTreeStruct) {
        const activeIds = new Set<string>();
        const topFrame = currStack[currStack.length - 1];
        for (const f of currStack) {
          const fid = f.frame_id || `${f.func_name}_${f.depth ?? 0}`;
          activeIds.add(fid);
          const argStr = f.args
            ? Object.entries(f.args)
                .map(([ak, av]) => `${ak}=${formatValue(av)}`)
                .join(',')
            : '';
          const sig = `${f.func_name}(${argStr})`;
          if (!recTreeNodesMap.has(fid)) {
            recSigCounts.set(sig, (recSigCounts.get(sig) ?? 0) + 1);
            const isRepeated = (recSigCounts.get(sig) ?? 0) > 1;
            recTreeNodesMap.set(fid, {
              id: fid,
              parentId: f.parent_frame_id ?? null,
              label: sig,
              signature: sig,
              state: isRepeated ? 'repeated' : 'waiting',
            });
          }
          const node = recTreeNodesMap.get(fid)!;
          const isRepeated = (recSigCounts.get(sig) ?? 0) > 1;
          if (f.return_value !== undefined && f.return_value !== null) {
            node.returnValue = String(formatValue(f.return_value));
            node.state = isRepeated ? 'repeated' : 'returned';
          } else if (topFrame && fid === (topFrame.frame_id || `${topFrame.func_name}_${topFrame.depth ?? 0}`)) {
            node.state = 'current';
          } else if (isRepeated && node.state !== 'returned') {
            node.state = 'repeated';
          } else if (node.state !== 'returned' && node.state !== 'repeated') {
            node.state = 'waiting';
          }
        }
        // Mark any previously active node that already popped as returned (or repeated)
        for (const node of recTreeNodesMap.values()) {
          if (!activeIds.has(node.id) && node.state === 'current') {
            node.state = (recSigCounts.get(node.signature) ?? 0) > 1 ? 'repeated' : 'returned';
          }
        }
        events.push({
          op: 'set_value',
          target: 'recursionTree',
          value: Array.from(recTreeNodesMap.values()),
        });
      }
    }

    // Update EVERY explicit stack structure independently
    for (const sName of explicitStackNames) {
      const targetId = explicitStackNames.length === 1 ? 'stack' : sName;
      const extractStackVals = (stStep: LegacyTraceStep | null): unknown[] => {
        const raw = stStep?.local_vars?.[sName];
        if (isPlainObject(raw) && raw.$type === 'stack' && Array.isArray(raw.items)) return raw.items;
        if (Array.isArray(raw)) return raw;
        return [];
      };
      const prevVals = explicitStackNames.length === 1 && prevRecon?.stack ? prevRecon.stack.values : extractStackVals(prev);
      const currVals = explicitStackNames.length === 1 && recon.stack ? recon.stack.values : extractStackVals(step);
      if (currVals.length > prevVals.length) {
        for (let si = prevVals.length; si < currVals.length; si++) {
          events.push({ op: 'push', target: targetId, item: currVals[si] });
        }
      } else if (currVals.length < prevVals.length) {
        for (let si = currVals.length; si < prevVals.length; si++) {
          events.push({ op: 'pop', target: targetId });
        }
        if (treeOrGraphTarget && prevVals.length > 0) {
          const popped = prevVals[prevVals.length - 1];
          const poppedId =
            popped && typeof popped === 'object' && !Array.isArray(popped)
              ? String((popped as Record<string, unknown>).$ref ?? (popped as Record<string, unknown>).$id ?? '')
              : String(popped);
          if (poppedId) {
            events.push({ op: 'visit_node', target: treeOrGraphTarget, node: poppedId });
          }
        }
      } else if (JSON.stringify(currVals) !== JSON.stringify(prevVals)) {
        events.push({ op: 'set_value', target: sName, value: currVals });
      }
    }

    // 4b. String ops (pointers + sliding window)
    if (stringStruct) {
      const strVal = step.local_vars?.[stringStruct.id];
      const strLen = typeof strVal === 'string' ? strVal.length : primaryString?.initial.length ?? 0;
      const ptrCandidates = ['left', 'l', 'start', 'right', 'r', 'end', 'i', 'j'];
      for (const pName of ptrCandidates) {
        const pVal = step.local_vars?.[pName];
        if (typeof pVal === 'number' && Number.isInteger(pVal) && pVal >= 0 && pVal < strLen) {
          events.push({ op: 'move_pointer', target: stringStruct.id, pointer: pName, index: pVal });
        }
      }
      const winL = step.local_vars?.left ?? step.local_vars?.l ?? step.local_vars?.start;
      const winR = step.local_vars?.right ?? step.local_vars?.r ?? step.local_vars?.end;
      if (typeof winL === 'number' && typeof winR === 'number' && winL <= winR && winR < strLen) {
        events.push({ op: 'set_window', target: stringStruct.id, start: winL, end: winR });
      }
    }

    // 4. Array ops (set_value, pointers, window, swap, compare)
    if (arrayStruct) {
      const currArr = step.local_vars?.[arrayStruct.id];
      const prevArr = prev?.local_vars?.[arrayStruct.id];
      if (Array.isArray(currArr) && prev && Array.isArray(prevArr)) {
        if (currArr.length !== prevArr.length) {
          events.push({
            op: 'set_value',
            target: arrayStruct.id,
            value: currArr,
          });
        } else {
          for (let i = 0; i < currArr.length; i++) {
            if (currArr[i] !== prevArr[i]) {
              events.push({
                op: 'set_value',
                target: arrayStruct.id,
                index: i,
                value: currArr[i],
              });
            }
          }
        }
      }

      if (step.pointers) {
        const prevPtrs = prev?.pointers || {};
        for (const [pName, pIdx] of Object.entries(step.pointers)) {
          if (typeof pIdx === 'number' && prevPtrs[pName] !== pIdx) {
            events.push({
              op: 'move_pointer',
              target: arrayStruct.id,
              pointer: pName,
              index: pIdx,
            });
          }
        }
      }

      if (
        step.window &&
        (!prev?.window || prev.window[0] !== step.window[0] || prev.window[1] !== step.window[1])
      ) {
        events.push({
          op: 'set_window',
          target: arrayStruct.id,
          start: step.window[0],
          end: step.window[1],
        });
      }

      if (
        (step.operation_type === 'swap' || step.operation_type === 'compare') &&
        step.accessed_indices &&
        step.accessed_indices.length >= 2
      ) {
        events.push({
          op: step.operation_type,
          target: arrayStruct.id,
          indices: [step.accessed_indices[0], step.accessed_indices[1]],
        });
      }
    }

    // 4c. Standalone Heap ops (set_value + swap + compare/highlight)
    if (detectedHeapVar) {
      const extractHeapItems = (stStep: LegacyTraceStep | null): unknown[] => {
        const raw = stStep?.local_vars?.[detectedHeapVar!];
        if (isPlainObject(raw) && Array.isArray(raw.items)) return raw.items;
        if (Array.isArray(raw)) return raw;
        return [];
      };
      const currHeap = extractHeapItems(step);
      const prevHeap = extractHeapItems(prev);
      if (JSON.stringify(currHeap) !== JSON.stringify(prevHeap)) {
        events.push({ op: 'set_value', target: detectedHeapVar, value: currHeap });
        if (currHeap.length === prevHeap.length && currHeap.length >= 2) {
          const diffs: number[] = [];
          for (let hi = 0; hi < currHeap.length; hi++) {
            if (JSON.stringify(currHeap[hi]) !== JSON.stringify(prevHeap[hi])) diffs.push(hi);
          }
          if (diffs.length === 2) {
            events.push({ op: 'swap', target: detectedHeapVar, indices: [diffs[0], diffs[1]] });
          } else if (diffs.length > 0) {
            events.push({ op: 'highlight', target: detectedHeapVar, index: diffs[0] });
          }
        } else if (currHeap.length > prevHeap.length) {
          events.push({ op: 'highlight', target: detectedHeapVar, index: currHeap.length - 1 });
        } else if (currHeap.length < prevHeap.length && currHeap.length > 0) {
          events.push({ op: 'highlight', target: detectedHeapVar, index: 0 });
        }
      } else if (Array.isArray(step.accessed_indices) && step.accessed_indices.length >= 2) {
        events.push({
          op: 'compare',
          target: detectedHeapVar,
          indices: [step.accessed_indices[0], step.accessed_indices[1]],
        });
      }
    }

    // 5. HashMap ops (map_set / map_get)
    if (mapStruct) {
      const prevEntries = extractMapEntries(prev, mapStruct.id);
      const currEntries = extractMapEntries(step, mapStruct.id);
      for (const [k, v] of Object.entries(currEntries)) {
        if (!(k in prevEntries) || prevEntries[k] !== v) {
          events.push({ op: 'map_set', target: mapStruct.id, key: k, value: v });
        }
      }
      const needVal = step.local_vars?.need ?? step.local_vars?.complement ?? step.local_vars?.diff;
      if (needVal !== undefined && String(needVal) in currEntries) {
        events.push({ op: 'map_get', target: mapStruct.id, key: String(needVal) });
      }
    }

    // 6. Scalar variable updates (no fallback highlight index 0!)
    const POINTER_SCALAR_RE = /^(prev|curr|current|head|tail|next|left|right|node|root|parent|slow|fast|ptr)$/i;
    for (const sName of scalarNames) {
      const currVal = step.local_vars?.[sName];
      const prevVal = prev?.local_vars?.[sName];
      if (currVal !== undefined && isScalar(currVal) && currVal !== prevVal) {
        // Skip initial null/None unless it's a pointer variable or transitioned from a non-null value
        if (currVal === null && (prevVal === undefined || prevVal === null) && !POINTER_SCALAR_RE.test(sName)) {
          continue;
        }
        events.push({ op: 'set_value', target: sName, value: currVal });
      }
    }

    const rawLine = step.line_number > 0 ? step.line_number : undefined;
    let resolvedLine = rawLine;
    if (resolvedLine !== undefined) {
      const isBlankOrComment = (ln: number): boolean => {
        const txt = (codeLines[ln - 1] ?? '').trim();
        return !txt || txt.startsWith('//') || txt.startsWith('#') || txt.startsWith('/*') || txt.startsWith('*');
      };
      if (isBlankOrComment(resolvedLine)) {
        for (let delta = 1; delta <= 3; delta++) {
          if (resolvedLine + delta <= codeLines.length && !isBlankOrComment(resolvedLine + delta)) {
            resolvedLine = resolvedLine + delta;
            break;
          }
          if (resolvedLine - delta >= 1 && !isBlankOrComment(resolvedLine - delta)) {
            resolvedLine = resolvedLine - delta;
            break;
          }
        }
      }
    }
    const lineSrc = resolvedLine ? (codeLines[resolvedLine - 1] ?? '') : '';
    const isPrintLine = /\b(System\.out\.print(?:ln|f)?|console\.log|printf|print)\s*\(|\bcout\s*<</.test(lineSrc);

    // Skip empty no-op steps after step 0 so every step changes visibly (keep print lines!)
    if (events.length === 0 && steps.length > 0 && !isPrintLine) {
      continue;
    }

    steps.push({
      narration: buildTemplateNarration(step, prev, events),
      codeLine: resolvedLine,
      events,
    });
  }

  const lastRecon = reconstructedList[reconstructedList.length - 1];
  const hitBackendCap =
    originalCount >= 1000 ||
    rawSteps.some((s) => Boolean((s as unknown as Record<string, unknown>).truncated));
  const dijkstraStillRunning =
    pattern === 'dijkstra' && Boolean(lastRecon?.heap && lastRecon.heap.values.length > 0);

  let incomplete = false;
  let incompleteReason: string | undefined;
  if (hitBackendCap) {
    incomplete = true;
    incompleteReason = 'Tracer step limit (1000) reached before program finished';
  } else if (truncated) {
    incomplete = true;
    incompleteReason = `Trace exceeded ${MAX_ADAPTED_STEPS} state-changing steps (${originalCount} total)`;
  } else if (dijkstraStillRunning) {
    incomplete = true;
    incompleteReason = 'Priority queue was not empty when trace ended';
  }

  return {
    trace: {
      title,
      pattern,
      structures,
      steps,
      ...(incomplete ? { incomplete, incompleteReason } : {}),
    },
    truncated,
    originalStepCount: originalCount,
  };
}

export interface FormattedExecutionError {
  title: string;
  message: string;
  details: string;
  line?: number;
}

export function formatExecutionErrorDetailed(
  execRes: Partial<ExecuteResponse>
): FormattedExecutionError {
  const stderr = (execRes.stderr || '').trim();

  if (execRes.status === 'timeout' || execRes.timed_out) {
    return {
      title: 'Execution timed out',
      message:
        'Your code took too long to finish — it may contain an infinite loop or take too long on this input.',
      details: stderr || 'Execution exceeded the allowed time limit.',
    };
  }

  if (!stderr) {
    return {
      title: 'Execution failed',
      message: 'Execution failed. Please check your code syntax and sample input.',
      details: 'No error output was returned by the runner.',
    };
  }

  if (/Main method not found/i.test(stderr)) {
    return {
      title: 'Missing main method',
      message:
        "Your code has no main method. Add a main that calls your function, or give me a Sample input and I'll call the method for you.",
      details: stderr,
    };
  }

  // Java compile error: `Main.java:4: error: ';' expected`
  const javaCompileMatch = stderr.match(/(?:^|\n)[^\n:]*:(\d+):\s*error:\s*(.+)/);
  if (javaCompileMatch) {
    const line = Number(javaCompileMatch[1]);
    const reason = javaCompileMatch[2].trim();
    return {
      title: `Compile error on line ${line}`,
      message: `Error on line ${line}: ${reason}`,
      details: stderr,
      line,
    };
  }

  // Python / generic syntax or runtime line match
  const pyLineMatch = stderr.match(/line\s+(\d+)/i);
  const genericLineMatch = stderr.match(/:(\d+):/);
  const rawLine = pyLineMatch?.[1] || genericLineMatch?.[1];
  const line = rawLine ? Number(rawLine) : undefined;

  const lines = stderr
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Prefer the first meaningful error/exception line rather than `^` or `1 error`
  const meaningfulLine =
    lines.find((l) => /(?:SyntaxError|IndentationError|Error|Exception)\b/i.test(l) && !/^\d+\s+errors?$/i.test(l)) ||
    lines[0] ||
    stderr;

  if (line) {
    return {
      title: `Error on line ${line}`,
      message: `Error on line ${line}: ${meaningfulLine}`,
      details: stderr,
      line,
    };
  }

  return {
    title: 'Execution error',
    message: meaningfulLine,
    details: stderr,
  };
}

export function formatExecutionError(execRes: Partial<ExecuteResponse>): string {
  return formatExecutionErrorDetailed(execRes).message;
}

export interface IRv2PipelineResult {
  irSteps: IRStep[];
  accumulated: AccumulatedStepState[];
  detection: PatternDetectionResult;
  panelPlans: PanelPlan[];
  captions: EventCaption[];
}

export function runIRv2Pipeline(
  rawSteps: LegacyTraceStep[] | RawBackendStep[],
  code: string = ''
): IRv2PipelineResult {
  const irRaw = rawStepsToIRv2(rawSteps as unknown as RawBackendStep[], code);
  const irSteps = inferEventsForTrace(irRaw, code);
  const accumulated = accumulateIRStates(irSteps);
  const detection = detectPatternFromIR(irSteps, code);
  const panelPlans = irSteps.map((s) => selectPanelsFromIR(irSteps, s));
  const captions = irSteps.map((s, idx) => buildEventCaption(s, accumulated[idx]));
  return { irSteps, accumulated, detection, panelPlans, captions };
}
