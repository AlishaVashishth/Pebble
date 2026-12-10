/**
 * Trace IR v2 — Single shared intermediate representation across all tracers
 * (Python, Java, JS, and Problem-mode code-first).
 */

import { formatValue } from '../utils/formatValue';
import { reconstructFromLocals } from '../structures/reconstruct';

export type IRStructureKind =
  | 'array'
  | 'string'
  | 'matrix'
  | 'hashmap'
  | 'set'
  | 'queue'
  | 'stack'
  | 'deque'
  | 'pq'
  | 'tree'
  | 'linkedlist'
  | 'graph';

export interface IRNode {
  id: string;
  val: string | number;
  leftId?: string | null;
  rightId?: string | null;
  nextId?: string | null;
  label?: string;
}

export interface IREdge {
  from: string;
  to: string;
  weight?: number | string;
}

export interface IRStructure {
  id: string;
  kind: IRStructureKind;
  label: string;
  items?: unknown[];
  entries?: Record<string, unknown>;
  nodes?: IRNode[];
  edges?: IREdge[];
}

export interface IRFrame {
  id: string;
  fn: string;
  args: Record<string, string>;
  depth: number;
  line?: number;
  returnValue?: string;
}

export type IREventOp =
  | 'enqueue'
  | 'dequeue'
  | 'push'
  | 'pop'
  | 'visit'
  | 'swap'
  | 'compare'
  | 'pointer_move'
  | 'map_put'
  | 'map_get'
  | 'set_add'
  | 'cell_write'
  | 'call'
  | 'return'
  | 'relax_edge'
  | 'window_move';

export interface IREvent {
  op: IREventOp;
  structureId: string;
  item?: unknown;
  index?: number;
  indices?: [number, number];
  pointer?: string;
  key?: string;
  value?: unknown;
  from?: string;
  to?: string;
  weight?: number;
  row?: number;
  col?: number;
  start?: number;
  end?: number;
  fn?: string;
  args?: Record<string, string>;
}

export interface IRVar {
  name: string;
  value: string;
  rawValue?: unknown;
  changed?: boolean;
}

export interface IRStep {
  line: number | null;
  structures: IRStructure[];
  frames: IRFrame[];
  events: IREvent[];
  vars: IRVar[];
}

export interface RawBackendStep {
  step?: number;
  line_number?: number | null;
  local_vars?: Record<string, unknown>;
  pointers?: Record<string, unknown>;
  call_stack?: Array<Record<string, unknown>>;
  event_type?: string;
  operation_type?: string;
  description?: string;
  stack_view?: unknown[] | null;
  queue_view?: unknown[] | null;
  linked_list_view?: unknown[] | null;
  tree_view?: unknown[] | null;
  return_value?: unknown;
}

const RAW_OBJ_TEXT_RE = /(@[0-9a-fA-F]{4,}|\[object\s+Object\]|<[^>]*\bobject at 0x[0-9a-fA-F]+>)/;

export function sanitizeDisplayText(raw: unknown): string {
  const formatted = formatValue(raw);
  if (RAW_OBJ_TEXT_RE.test(formatted)) {
    return formatted.replace(RAW_OBJ_TEXT_RE, 'item').trim() || 'item';
  }
  return formatted;
}

/**
 * Detect how list/deque variables are used in source code so we classify
 * stacks vs queues by usage, not only variable name.
 */
export function inferCollectionKindsFromCode(code: string): {
  stackVars: Set<string>;
  queueVars: Set<string>;
} {
  const stackVars = new Set<string>();
  const queueVars = new Set<string>();
  if (!code) return { stackVars, queueVars };

  // Stack usage: Stack<...>, ArrayDeque.push/pop, list.append + list.pop() (no index)
  for (const m of code.matchAll(/\b(?:Stack|ArrayDeque)<[^>]*>\s+(\w+)/g)) {
    const varName = m[1];
    if (new RegExp(`\\b${varName}\\.(push|pop)\\s*\\(`).test(code)) {
      stackVars.add(varName);
    }
    if (new RegExp(`\\b${varName}\\.(add|offer|poll|remove)\\s*\\(`).test(code)) {
      queueVars.add(varName);
    }
  }
  for (const m of code.matchAll(/\b(?:Queue|LinkedList)<[^>]*>\s+(\w+)/g)) {
    queueVars.add(m[1]);
  }
  // Python deque + popleft -> queue; list + append + pop() -> stack
  for (const m of code.matchAll(/\b(\w+)\s*=\s*deque\s*\(/g)) {
    const varName = m[1];
    if (new RegExp(`\\b${varName}\\.popleft\\s*\\(`).test(code)) {
      queueVars.add(varName);
    } else if (new RegExp(`\\b${varName}\\.pop\\s*\\(`).test(code)) {
      stackVars.add(varName);
    }
  }
  for (const m of code.matchAll(/\b(\w+)\s*=\s*\[\s*\]/g)) {
    const varName = m[1];
    const hasAppend = new RegExp(`\\b${varName}\\.append\\s*\\(`).test(code);
    const hasEmptyPop = new RegExp(`\\b${varName}\\.pop\\s*\\(\\s*\\)`).test(code);
    const hasPopZero = new RegExp(`\\b${varName}\\.pop\\s*\\(\\s*0\\s*\\)`).test(code);
    if (hasAppend && hasPopZero) queueVars.add(varName);
    else if (hasAppend && hasEmptyPop) stackVars.add(varName);
  }
  return { stackVars, queueVars };
}

function isMatrix(val: unknown): val is unknown[][] {
  return (
    Array.isArray(val) &&
    val.length > 0 &&
    val.every((row) => Array.isArray(row) && row.length > 0 && row.every((c) => !Array.isArray(c) && (typeof c !== 'object' || c === null)))
  );
}

function isWeightedAdjList(val: unknown): boolean {
  if (!Array.isArray(val) || val.length === 0) return false;
  let hasPair = false;
  for (const row of val) {
    if (!Array.isArray(row)) return false;
    for (const item of row) {
      if (Array.isArray(item) && item.length === 2 && typeof item[0] === 'number' && typeof item[1] === 'number') {
        hasPair = true;
      } else if (item && typeof item === 'object' && '$class' in item) {
        hasPair = true;
      } else {
        return false;
      }
    }
  }
  return hasPair;
}

function isHeapList(name: string, val: unknown, code: string): boolean {
  if (!Array.isArray(val)) return false;
  if (/^(pq|heap|min_heap|max_heap)$/i.test(name)) return true;
  if (new RegExp(`heapq\\.(heappush|heappop)\\s*\\(\\s*${name}\\b`).test(code)) return true;
  return false;
}

function normalizeFrames(rawFrames: Array<Record<string, unknown>> | undefined): IRFrame[] {
  if (!Array.isArray(rawFrames)) return [];
  const frames: IRFrame[] = [];
  for (let idx = 0; idx < rawFrames.length; idx++) {
    const f = rawFrames[idx];
    if (!f || typeof f !== 'object') continue;
    const fn = String(f.func_name ?? f.fn ?? 'fn');
    if (fn === '<module>' || fn === 'main' && rawFrames.length > 1 && idx === 0 && !f.args) {
      // keep main only if it's the only frame or has depth
    }
    const rawArgs = (f.args && typeof f.args === 'object' && !Array.isArray(f.args))
      ? (f.args as Record<string, unknown>)
      : {};
    const formattedArgs: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawArgs)) {
      formattedArgs[k] = sanitizeDisplayText(v);
    }
    const depth = typeof f.depth === 'number' ? f.depth : idx + 1;
    const line = typeof f.line_number === 'number' ? f.line_number : typeof f.line === 'number' ? f.line : undefined;
    const retRaw = f.return_value ?? f.returnValue;
    frames.push({
      id: String(f.frame_id ?? f.id ?? `${fn}_${depth}_${idx}`),
      fn,
      args: formattedArgs,
      depth,
      line,
      returnValue: retRaw !== undefined && retRaw !== null ? sanitizeDisplayText(retRaw) : undefined,
    });
  }
  return frames;
}

export function rawStepToIRv2(
  raw: RawBackendStep,
  code = '',
  prevVars: Record<string, unknown> = {}
): IRStep {
  const locals = (raw.local_vars && typeof raw.local_vars === 'object') ? raw.local_vars : {};
  const { stackVars, queueVars } = inferCollectionKindsFromCode(code);
  const recon = reconstructFromLocals(locals);
  const structures: IRStructure[] = [];
  const usedKeys = new Set<string>();

  if (recon.tree && recon.tree.nodes.length > 0) {
    structures.push({
      id: recon.tree.id || 'tree',
      kind: 'tree',
      label: recon.tree.id || 'tree',
      nodes: recon.tree.nodes.map((n) => ({
        id: n.id,
        val: n.val,
        leftId: n.leftId ?? null,
        rightId: n.rightId ?? null,
      })),
    });
  }
  if (recon.linkedList && recon.linkedList.nodes.length > 0) {
    structures.push({
      id: recon.linkedList.id || 'linkedlist',
      kind: 'linkedlist',
      label: recon.linkedList.id || 'head',
      nodes: recon.linkedList.nodes.map((n) => ({
        id: n.id,
        val: typeof n.val === 'number' ? n.val : sanitizeDisplayText(n.val),
        nextId: n.nextId ?? null,
      })),
    });
  }
  if (recon.weightedGraph) {
    structures.push({
      id: recon.weightedGraph.id || 'graph',
      kind: 'graph',
      label: recon.weightedGraph.id || 'graph',
      nodes: recon.weightedGraph.nodes.map((n) => ({
        id: n.id,
        val: n.id,
        label: n.id,
      })),
      edges: recon.weightedGraph.edges.map((e) => ({
        from: e.from,
        to: e.to,
        weight: e.weight,
      })),
    });
  }

  for (const [k, v] of Object.entries(locals)) {
    if (usedKeys.has(k) || v === null || v === undefined) continue;
    if (typeof v === 'string' && v.length >= 2 && !/^(true|false|null|none)$/i.test(v)) {
      structures.push({
        id: k,
        kind: 'string',
        label: k,
        items: v.split(''),
      });
      usedKeys.add(k);
      continue;
    }
    if (typeof v === 'object' && !Array.isArray(v)) {
      const obj = v as Record<string, unknown>;
      const t = obj.$type;
      if (t === 'queue' && Array.isArray(obj.items)) {
        const resolveItem = (it: unknown) => {
          if (it && typeof it === 'object') {
            const rec = it as Record<string, unknown>;
            if ('$ref' in rec) {
              const refId = String(rec.$ref);
              return recon.nodeLabelsById[refId] ?? sanitizeDisplayText(it);
            }
            if ('$id' in rec) {
              const objId = String(rec.$id);
              if (recon.nodeLabelsById[objId]) return recon.nodeLabelsById[objId];
            }
          }
          return sanitizeDisplayText(it);
        };
        structures.push({ id: k, kind: 'queue', label: k, items: obj.items.map(resolveItem) });
        usedKeys.add(k);
        continue;
      }
      if (t === 'stack' && Array.isArray(obj.items)) {
        structures.push({ id: k, kind: 'stack', label: k, items: obj.items.map(sanitizeDisplayText) });
        usedKeys.add(k);
        continue;
      }
      if (t === 'heap' && Array.isArray(obj.items)) {
        structures.push({ id: k, kind: 'pq', label: k, items: obj.items.map(sanitizeDisplayText) });
        usedKeys.add(k);
        continue;
      }
      if (t === 'set' && Array.isArray(obj.items)) {
        structures.push({ id: k, kind: 'set', label: k, items: obj.items.map(sanitizeDisplayText) });
        usedKeys.add(k);
        continue;
      }
      if ('$id' in obj || '$ref' in obj) continue;
      // Plain dict -> hashmap (unless already consumed as graph)
      if (!recon.weightedGraph && !(k in (recon.scalars || {}))) {
        const keys = Object.keys(obj).filter((ek) => !ek.startsWith('$'));
        const isAdjDict =
          keys.length > 0 &&
          keys.every((ek) => Array.isArray(obj[ek])) &&
          /^(graph|adj|g)$/i.test(k);
        if (isAdjDict && !structures.some((s) => s.kind === 'graph')) {
          const nodeSet = new Set<string>(keys);
          const edges: IREdge[] = [];
          for (const ek of keys) {
            for (const nbr of obj[ek] as unknown[]) {
              const toStr = String(nbr);
              nodeSet.add(toStr);
              edges.push({ from: ek, to: toStr });
            }
          }
          structures.push({
            id: k,
            kind: 'graph',
            label: k,
            nodes: Array.from(nodeSet).map((id) => ({ id, val: id, label: id })),
            edges,
          });
        } else {
          const entries: Record<string, unknown> = {};
          for (const ek of keys) {
            entries[ek] = sanitizeDisplayText(obj[ek]);
          }
          structures.push({ id: k, kind: 'hashmap', label: k, entries });
        }
        usedKeys.add(k);
      }
      continue;
    }

    if (Array.isArray(v)) {
      if (isWeightedAdjList(v) && !structures.some((s) => s.kind === 'graph')) {
        const nodes: IRNode[] = v.map((_, idx) => ({ id: String(idx), val: String(idx), label: String(idx) }));
        const edges: IREdge[] = [];
        v.forEach((nbrs, u) => {
          if (Array.isArray(nbrs)) {
            nbrs.forEach((pair) => {
              if (Array.isArray(pair) && pair.length >= 2) {
                edges.push({ from: String(u), to: String(pair[0]), weight: pair[1] });
              }
            });
          }
        });
        structures.push({ id: 'graph', kind: 'graph', label: k, nodes, edges });
        usedKeys.add(k);
        continue;
      }
      if (isHeapList(k, v, code)) {
        structures.push({ id: k, kind: 'pq', label: k, items: v.map(sanitizeDisplayText) });
      } else if (stackVars.has(k) || /^(stack|st)$/i.test(k)) {
        structures.push({ id: k, kind: 'stack', label: k, items: v.map(sanitizeDisplayText) });
      } else if (queueVars.has(k) || /^(queue|q|deque)$/i.test(k)) {
        structures.push({ id: k, kind: 'queue', label: k, items: v.map(sanitizeDisplayText) });
      } else if (isMatrix(v)) {
        structures.push({ id: k, kind: 'matrix', label: k, items: v });
      } else if (/^(visited|seen)$/i.test(k) && v.every((x) => typeof x === 'boolean' || typeof x === 'number' || typeof x === 'string')) {
        structures.push({ id: k, kind: 'set', label: k, items: v.map(sanitizeDisplayText) });
      } else {
        structures.push({ id: k, kind: 'array', label: k, items: v });
      }
      usedKeys.add(k);
    }
  }

  const vars: IRVar[] = [];
  for (const [k, v] of Object.entries(locals)) {
    if (usedKeys.has(k) || Array.isArray(v)) continue;
    if (v && typeof v === 'object' && !('$id' in (v as Record<string, unknown>)) && !('$ref' in (v as Record<string, unknown>))) {
      continue;
    }
    const display = sanitizeDisplayText(v);
    const prevDisplay = k in prevVars ? sanitizeDisplayText(prevVars[k]) : undefined;
    vars.push({
      name: k,
      value: display,
      rawValue: v,
      changed: prevDisplay !== undefined && prevDisplay !== display,
    });
  }

  return {
    line: typeof raw.line_number === 'number' ? raw.line_number : null,
    structures,
    frames: normalizeFrames(raw.call_stack),
    events: [],
    vars,
  };
}

export function rawStepsToIRv2(rawSteps: RawBackendStep[], code = ''): IRStep[] {
  const irSteps: IRStep[] = [];
  let prevVars: Record<string, unknown> = {};
  for (const s of rawSteps) {
    irSteps.push(rawStepToIRv2(s, code, prevVars));
    prevVars = (s.local_vars && typeof s.local_vars === 'object') ? s.local_vars : {};
  }
  return irSteps;
}
