import { IREvent, IRStep, IRStructure } from './ir';

const ARRAY_POINTER_NAMES = new Set([
  'i', 'j', 'l', 'r', 'lo', 'hi', 'low', 'high', 'mid',
  'left', 'right', 'start', 'end', 'slow', 'fast',
]);

const GRAPH_POINTER_NAMES = new Set([
  'root', 'curr', 'node', 'cur', 'head', 'prev', 'next', 'nxt', 'u',
]);

function strEq(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function getVarNum(step: IRStep, name: string): number | null {
  const v = step.vars.find((x) => x.name === name);
  if (!v) return null;
  if (typeof v.rawValue === 'number' && Number.isInteger(v.rawValue)) return v.rawValue;
  const parsed = Number(v.value);
  return Number.isInteger(parsed) ? parsed : null;
}

function getVarStr(step: IRStep, name: string): string | null {
  const v = step.vars.find((x) => x.name === name);
  if (!v) return null;
  if (v.rawValue && typeof v.rawValue === 'object' && '$ref' in (v.rawValue as Record<string, unknown>)) {
    return String((v.rawValue as { $ref: number }).$ref);
  }
  if (v.rawValue === null || v.rawValue === undefined || v.value === 'null' || v.value === 'None') return null;
  return v.value;
}

export function inferEventsForStep(
  prev: IRStep | null,
  curr: IRStep,
  sourceLineText = ''
): IREvent[] {
  const events: IREvent[] = [];
  const prevMap = new Map<string, IRStructure>();
  if (prev) {
    for (const s of prev.structures) prevMap.set(s.id, s);
  }

  // 1. Diff structures
  for (const s of curr.structures) {
    const p = prevMap.get(s.id);

    if (s.kind === 'queue' || s.kind === 'deque') {
      const prevItems = p?.items ?? [];
      const currItems = s.items ?? [];
      if (prevItems.length > 0 && (currItems.length < prevItems.length || !strEq(currItems[0], prevItems[0]))) {
        // Check if front was removed
        if (currItems.length === 0 || !strEq(currItems[0], prevItems[0])) {
          events.push({ op: 'dequeue', structureId: s.id, item: prevItems[0] });
        }
      }
      if (currItems.length > prevItems.length || (currItems.length > 0 && prevItems.length > 0 && !strEq(currItems[currItems.length - 1], prevItems[prevItems.length - 1]))) {
        const addedCount = Math.max(1, currItems.length - Math.max(0, prevItems.length - (events.some((e) => e.op === 'dequeue' && e.structureId === s.id) ? 1 : 0)));
        const startIdx = Math.max(0, currItems.length - addedCount);
        for (let k = startIdx; k < currItems.length; k++) {
          events.push({ op: 'enqueue', structureId: s.id, item: currItems[k] });
        }
      }
    } else if (s.kind === 'stack') {
      const prevItems = p?.items ?? [];
      const currItems = s.items ?? [];
      if (currItems.length > prevItems.length) {
        for (let k = prevItems.length; k < currItems.length; k++) {
          events.push({ op: 'push', structureId: s.id, item: currItems[k] });
        }
      } else if (currItems.length < prevItems.length) {
        for (let k = currItems.length; k < prevItems.length; k++) {
          events.push({ op: 'pop', structureId: s.id, item: prevItems[k] });
        }
      }
    } else if (s.kind === 'pq') {
      const prevItems = p?.items ?? [];
      const currItems = s.items ?? [];
      if (currItems.length < prevItems.length) {
        events.push({ op: 'dequeue', structureId: s.id, item: prevItems[0] });
      } else if (currItems.length > prevItems.length) {
        events.push({ op: 'enqueue', structureId: s.id, item: currItems[currItems.length - 1] });
      }
    } else if (s.kind === 'array') {
      const prevItems = p?.items ?? [];
      const currItems = s.items ?? [];
      const changed: number[] = [];
      for (let i = 0; i < Math.min(prevItems.length, currItems.length); i++) {
        if (!strEq(prevItems[i], currItems[i])) changed.push(i);
      }
      const isDistArr = /^(dist|cost|d)$/i.test(s.label);
      if (changed.length === 2 && strEq(prevItems[changed[0]], currItems[changed[1]]) && strEq(prevItems[changed[1]], currItems[changed[0]])) {
        events.push({ op: 'swap', structureId: s.id, indices: [changed[0], changed[1]] });
      } else {
        for (const idx of changed) {
          const prevNum = Number(prevItems[idx]);
          const currNum = Number(currItems[idx]);
          if (isDistArr && Number.isFinite(prevNum) && Number.isFinite(currNum) && currNum < prevNum) {
            const u = getVarStr(curr, 'u') ?? undefined;
            const v = getVarStr(curr, 'v') ?? String(idx);
            const w = getVarNum(curr, 'w') ?? getVarNum(curr, 'weight') ?? undefined;
            events.push({
              op: 'relax_edge',
              structureId: s.id,
              index: idx,
              value: currItems[idx],
              from: u,
              to: v,
              weight: w ?? undefined,
            });
          } else {
            events.push({ op: 'cell_write', structureId: s.id, index: idx, value: currItems[idx] });
          }
        }
      }
    } else if (s.kind === 'matrix') {
      const prevRows = (p?.items as unknown[][] | undefined) ?? [];
      const currRows = (s.items as unknown[][] | undefined) ?? [];
      for (let r = 0; r < Math.min(prevRows.length, currRows.length); r++) {
        const pr = prevRows[r] ?? [];
        const cr = currRows[r] ?? [];
        for (let c = 0; c < Math.min(pr.length, cr.length); c++) {
          if (!strEq(pr[c], cr[c])) {
            events.push({ op: 'cell_write', structureId: s.id, row: r, col: c, value: cr[c] });
          }
        }
      }
    } else if (s.kind === 'hashmap') {
      const prevEntries = p?.entries ?? {};
      const currEntries = s.entries ?? {};
      for (const [k, val] of Object.entries(currEntries)) {
        if (!(k in prevEntries) || !strEq(prevEntries[k], val)) {
          events.push({ op: 'map_put', structureId: s.id, key: k, value: val });
        }
      }
      // Lookup hint from executing source line
      if (sourceLineText && (/\.(get|containsKey)\s*\(/.test(sourceLineText) || new RegExp(`\\bin\\s+${s.label}\\b|\\b${s.label}\\[`).test(sourceLineText))) {
        const lookupKey = getVarStr(curr, 'need') ?? getVarStr(curr, 'complement') ?? getVarStr(curr, 'key');
        if (lookupKey !== null) {
          events.push({ op: 'map_get', structureId: s.id, key: lookupKey });
        }
      }
    } else if (s.kind === 'set') {
      const prevItems = new Set((p?.items ?? []).map(String));
      const currItems = s.items ?? [];
      for (let i = 0; i < currItems.length; i++) {
        const item = currItems[i];
        if (typeof item === 'boolean') {
          if (item && p?.items?.[i] === false) {
            events.push({ op: 'visit', structureId: s.id, item: String(i) });
          }
        } else if (!prevItems.has(String(item))) {
          events.push({ op: 'set_add', structureId: s.id, item });
        }
      }
    }
  }

  // 2. Pointer variables on primary array
  const primaryArr = curr.structures.find((s) => s.kind === 'array');
  if (primaryArr && Array.isArray(primaryArr.items)) {
    for (const v of curr.vars) {
      if (!ARRAY_POINTER_NAMES.has(v.name)) continue;
      if (!v.changed && prev !== null) continue;
      const idx = getVarNum(curr, v.name);
      if (idx !== null && idx >= 0 && idx < primaryArr.items.length) {
        events.push({ op: 'pointer_move', structureId: primaryArr.id, pointer: v.name, index: idx });
      }
    }
  }

  // 3. Pointer variables on tree/graph/linkedlist
  const primaryNodeStruct = curr.structures.find((s) => s.kind === 'tree' || s.kind === 'graph' || s.kind === 'linkedlist');
  if (primaryNodeStruct) {
    for (const v of curr.vars) {
      if (!GRAPH_POINTER_NAMES.has(v.name)) continue;
      if (!v.changed && prev !== null) continue;
      const nodeId = getVarStr(curr, v.name);
      if (nodeId !== null) {
        events.push({ op: 'pointer_move', structureId: primaryNodeStruct.id, pointer: v.name, item: nodeId });
        if (v.name === 'curr' || v.name === 'cur' || v.name === 'node' || v.name === 'u') {
          events.push({ op: 'visit', structureId: primaryNodeStruct.id, item: nodeId });
        }
      }
    }
  }

  // 4. Call frames diff
  if (prev) {
    if (curr.frames.length > prev.frames.length) {
      const top = curr.frames[curr.frames.length - 1];
      events.push({ op: 'call', structureId: 'callStack', fn: top.fn, args: top.args });
    } else if (curr.frames.length < prev.frames.length) {
      const popped = prev.frames[prev.frames.length - 1];
      const topNow = curr.frames[curr.frames.length - 1];
      if (topNow?.returnValue !== undefined) {
        events.push({
          op: 'return',
          structureId: 'callStack',
          fn: topNow.fn,
          value: topNow.returnValue,
        });
      } else if (popped.returnValue === undefined) {
        events.push({
          op: 'return',
          structureId: 'callStack',
          fn: popped.fn,
        });
      }
    } else if (curr.frames.length > 0) {
      const top = curr.frames[curr.frames.length - 1];
      const prevTop = prev.frames[prev.frames.length - 1];
      if (top.returnValue !== undefined && top.returnValue !== prevTop?.returnValue) {
        events.push({ op: 'return', structureId: 'callStack', fn: top.fn, value: top.returnValue });
      }
    }
  } else if (curr.frames.length > 0) {
    const top = curr.frames[curr.frames.length - 1];
    events.push({ op: 'call', structureId: 'callStack', fn: top.fn, args: top.args });
  }

  return events;
}

export function inferEventsForTrace(steps: IRStep[], code = ''): IRStep[] {
  const codeLines = code ? code.split('\n') : [];
  return steps.map((step, idx) => {
    const prev = idx > 0 ? steps[idx - 1] : null;
    const lineText = step.line && step.line > 0 ? (codeLines[step.line - 1] ?? '') : '';
    return {
      ...step,
      events: inferEventsForStep(prev, step, lineText),
    };
  });
}
