import React from 'react';
import {
  ArrayLegendItem,
  ArrayView,
  CallStackFrameItem,
  CallStackView,
  DistanceTable,
  GraphEdgeData,
  GraphNodeData,
  GraphView,
  HashMapView,
  HeapView,
  LinkedListNodeData,
  LinkedListView,
  MatrixView,
  QueueView,
  RecursionTreeNode,
  RecursionTreeView,
  StackView,
  StringView,
  TreeNodeData,
  TreeView,
} from '../visuals';
import { StructureRuntimeState, TracePattern, TraceState } from '../trace/schema';

interface StageRendererProps {
  pattern: TracePattern;
  state: TraceState;
}

function findByType(
  structures: Record<string, StructureRuntimeState>,
  ...types: StructureRuntimeState['type'][]
): StructureRuntimeState | undefined {
  const values = Object.values(structures);
  for (const t of types) {
    const match = values.find((s) => s.type === t);
    if (match) return match;
  }
  return undefined;
}

function getQueuedNodeIds(
  allStructures: Record<string, StructureRuntimeState>,
  matchIdByScalar: (scalar: string) => string
): string[] {
  const qStruct = findByType(allStructures, 'queue', 'stack');
  const out: string[] = [];
  if (qStruct && Array.isArray(qStruct.value)) {
    for (const item of qStruct.value) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const obj = item as Record<string, unknown>;
        if (typeof obj.$ref === 'number') out.push(String(obj.$ref));
        else if (typeof obj.$id === 'number') out.push(String(obj.$id));
      } else if (typeof item === 'number' || typeof item === 'string') {
        out.push(matchIdByScalar(String(item)));
      }
    }
  }
  return out;
}

function getScalarNum(
  structures: Record<string, StructureRuntimeState>,
  ...names: string[]
): number | null {
  for (const name of names) {
    const s = structures[name];
    if (s && s.type === 'scalar' && typeof s.value === 'number') {
      return s.value;
    }
  }
  return null;
}

function buildTwoPointersSubtitle(
  arrStruct: StructureRuntimeState,
  structures: Record<string, StructureRuntimeState>
): React.ReactNode {
  const items = Array.isArray(arrStruct.value) ? arrStruct.value : [];
  const ptrs = arrStruct.pointers;
  const leftIdx = ptrs.left ?? ptrs.L ?? ptrs.l ?? ptrs.low;
  const rightIdx = ptrs.right ?? ptrs.R ?? ptrs.r ?? ptrs.high;
  const target = getScalarNum(structures, 'target', 'k', 'goal');

  if (
    typeof leftIdx !== 'number' ||
    typeof rightIdx !== 'number' ||
    typeof items[leftIdx] !== 'number' ||
    typeof items[rightIdx] !== 'number'
  ) {
    return null;
  }

  const a = items[leftIdx] as number;
  const b = items[rightIdx] as number;
  const sum = a + b;

  let actionHint = '';
  if (target !== null) {
    if (sum === target) actionHint = '✓ sum == target';
    else if (sum < target) actionHint = `sum < ${target} → L moves right`;
    else actionHint = `sum > ${target} ← R moves left`;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#44444C]">
      <span>
        sum = {a} + {b} = <strong className="text-[#111113]">{sum}</strong>
        {target !== null ? ` (target ${target})` : ''}
      </span>
      {actionHint && (
        <span className="text-[#6C5CFF] font-semibold">{actionHint}</span>
      )}
    </div>
  );
}

function buildSlidingWindowSubtitle(
  arrStruct: StructureRuntimeState,
  structures: Record<string, StructureRuntimeState>
): React.ReactNode {
  const items = Array.isArray(arrStruct.value) ? arrStruct.value : [];
  const win = arrStruct.window;
  let winSum = getScalarNum(structures, 'windowSum', 'window_sum', 'currSum', 'curr_sum', 'sum');
  const best = getScalarNum(structures, 'maxSum', 'max_sum', 'best', 'best_length', 'ans');

  if (winSum === null && win) {
    let total = 0;
    let allNums = true;
    for (let i = win[0]; i <= win[1]; i++) {
      if (typeof items[i] === 'number') total += items[i] as number;
      else allNums = false;
    }
    if (allNums) winSum = total;
  }

  if (winSum === null && best === null) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
      {winSum !== null && (
        <span className="px-2.5 py-0.5 rounded-lg bg-[#3CC8FF]/15 text-[#0369A1] font-semibold">
          window sum: {winSum}
        </span>
      )}
      {best !== null && (
        <span className="px-2.5 py-0.5 rounded-lg bg-[#6C5CFF]/12 text-[#6C5CFF] font-semibold">
          best so far: {best}
        </span>
      )}
    </div>
  );
}

function renderStructure(
  s: StructureRuntimeState,
  allStructures: Record<string, StructureRuntimeState>,
  options: {
    pointerPosition?: 'top' | 'bottom';
    foundIndices?: number[];
    foundKey?: string | null;
    legend?: ArrayLegendItem[];
    subtitle?: React.ReactNode;
    extraHighlights?: (string | number)[];
    isDijkstra?: boolean;
  } = {}
): React.ReactNode {
  switch (s.type) {
    case 'array': {
      const items = Array.isArray(s.value) ? s.value : [];
      const extra = options.extraHighlights ?? [];
      const mergedHighlights =
        extra.length > 0 ? Array.from(new Set([...s.highlights, ...extra])) : s.highlights;

      // Highlight final answer indices if returnValue is [i, j]
      const returnIndices =
        Array.isArray(s.returnValue) &&
        s.returnValue.every((v) => typeof v === 'number')
          ? (s.returnValue as number[])
          : [];
      const foundIndices = Array.from(
        new Set([...(options.foundIndices ?? []), ...returnIndices])
      );

      return (
        <ArrayView
          key={s.id}
          items={items}
          pointers={s.pointers}
          pointerPosition={options.pointerPosition ?? 'top'}
          window={s.window}
          highlights={mergedHighlights}
          foundIndices={foundIndices}
          compared={s.compared}
          swapped={s.swapped}
          legend={options.legend}
          subtitle={options.subtitle}
          label={s.id}
        />
      );
    }

    case 'string': {
      const chars = Array.isArray(s.value)
        ? s.value.map(String)
        : typeof s.value === 'string'
        ? s.value.split('')
        : [];
      const bestStruct = Object.values(allStructures).find(
        (st) => st.type === 'scalar' && /^(best|max_?len|max_?length|ans|res)$/i.test(st.id) && typeof st.value === 'number'
      );
      return (
        <StringView
          key={s.id}
          chars={chars}
          pointers={s.pointers}
          window={s.window}
          highlights={s.highlights}
          bestLength={typeof bestStruct?.value === 'number' ? bestStruct.value : null}
          label={s.id}
        />
      );
    }

    case 'recursion': {
      const rawFrames = Array.isArray(s.value) ? s.value : [];
      const frames: CallStackFrameItem[] = rawFrames.map((item) => {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const obj = item as Record<string, unknown>;
          return {
            fn: String(obj.fn ?? obj.func_name ?? 'call'),
            args:
              obj.args && typeof obj.args === 'object' && !Array.isArray(obj.args)
                ? (obj.args as Record<string, unknown>)
                : undefined,
            n: obj.n,
            line: typeof obj.line === 'number' ? obj.line : typeof obj.line_number === 'number' ? obj.line_number : undefined,
            depth: typeof obj.depth === 'number' ? obj.depth : undefined,
            returnValue: obj.returnValue,
          };
        }
        return { fn: String(item) };
      });
      return (
        <CallStackView
          key={s.id}
          frames={frames}
          returnValue={s.returnValue}
          label="Call Stack"
        />
      );
    }

    case 'stack': {
      const items = Array.isArray(s.value) ? s.value : [];
      return (
        <StackView
          key={s.id}
          items={items}
          highlights={s.highlights}
          label={s.id}
        />
      );
    }

    case 'heap': {
      const items = Array.isArray(s.value) ? s.value : [];
      const endScalar = allStructures.end?.type === 'scalar' && typeof allStructures.end.value === 'number'
        ? allStructures.end.value
        : null;
      return (
        <HeapView
          key={s.id}
          items={items}
          highlights={s.highlights}
          compared={s.compared}
          swapped={s.swapped}
          sortedStartIndex={endScalar}
          label={s.id}
        />
      );
    }

    case 'linkedlist': {
      const nodes = Array.isArray(s.value) ? (s.value as LinkedListNodeData[]) : [];
      return (
        <LinkedListView
          key={s.id}
          nodes={nodes}
          nodePointers={s.nodePointers}
          highlights={s.highlights}
          label={s.id}
        />
      );
    }

    case 'queue': {
      const items = Array.isArray(s.value) ? s.value : [];
      return (
        <QueueView
          key={s.id}
          items={items}
          highlights={s.highlights}
          label={s.id}
        />
      );
    }

    case 'tree': {
      if (s.id === 'recursionTree') {
        const recNodes = Array.isArray(s.value) ? (s.value as RecursionTreeNode[]) : [];
        return <RecursionTreeView key={s.id} nodes={recNodes} label="Recursion Tree" />;
      }
      const val = s.value;
      const nodes: TreeNodeData[] = Array.isArray(val)
        ? (val as TreeNodeData[])
        : val && typeof val === 'object' && Array.isArray((val as { nodes?: unknown }).nodes)
        ? ((val as { nodes: TreeNodeData[] }).nodes)
        : [];
      const currentNodeId =
        s.nodePointers.curr ??
        s.nodePointers.current ??
        s.nodePointers.node ??
        s.nodePointers.u ??
        (s.highlights.length > 0 ? String(s.highlights[s.highlights.length - 1]) : null);
      const queuedNodes = getQueuedNodeIds(allStructures, (scalar) => {
        const match = nodes.find((n) => String(n.val) === scalar);
        return match ? match.id : scalar;
      });
      return (
        <TreeView
          key={s.id}
          nodes={nodes}
          visitedNodes={s.visitedNodes}
          queuedNodes={queuedNodes}
          currentNodeId={currentNodeId}
          nodePointers={s.nodePointers}
          highlights={s.highlights}
          label={s.id}
        />
      );
    }

    case 'graph': {
      const val = (s.value && typeof s.value === 'object' ? s.value : {}) as {
        nodes?: GraphNodeData[];
        edges?: GraphEdgeData[];
        adjMatrix?: number[][];
      };
      const nodes = Array.isArray(val.nodes) ? val.nodes : [];
      const edges = Array.isArray(val.edges) ? val.edges : [];
      const adjMatrix = Array.isArray(val.adjMatrix) ? val.adjMatrix : null;
      const currentNodeId =
        s.nodePointers.curr ??
        s.nodePointers.current ??
        s.nodePointers.node ??
        s.nodePointers.u ??
        (s.highlights.length > 0 ? String(s.highlights[s.highlights.length - 1]) : null);
      const queuedNodes = Array.from(
        new Set([
          ...getQueuedNodeIds(allStructures, (scalar) => {
            const match = nodes.find((n) => String(n.label ?? n.id) === scalar);
            return match ? match.id : scalar;
          }),
          ...(options.extraHighlights ?? []).map(String),
        ])
      );

      return (
        <GraphView
          key={s.id}
          nodes={nodes}
          edges={edges}
          adjMatrix={adjMatrix}
          visitedNodes={options.isDijkstra ? [] : s.visitedNodes}
          finalizedNodes={options.isDijkstra ? s.visitedNodes : []}
          queuedNodes={queuedNodes}
          currentNodeId={currentNodeId}
          markedEdges={s.markedEdges}
          label={s.id}
        />
      );
    }

    case 'matrix': {
      const matrix = Array.isArray(s.value) ? (s.value as (string | number)[][]) : [];
      const readNum = (names: string[]): number | undefined => {
        for (const n of names) {
          const st = allStructures[n];
          if (st && st.type === 'scalar' && typeof st.value === 'number') return st.value;
        }
        return undefined;
      };
      const boundaries = {
        top: readNum(['top', 'r1', 'minRow', 'rowStart']),
        bottom: readNum(['bottom', 'r2', 'maxRow', 'rowEnd']),
        left: readNum(['left', 'c1', 'minCol', 'colStart']),
        right: readNum(['right', 'c2', 'maxCol', 'colEnd']),
      };
      const outArr = allStructures.res ?? allStructures.out ?? allStructures.result;
      const outputItems = outArr && Array.isArray(outArr.value) ? outArr.value : [];
      return (
        <MatrixView
          key={s.id}
          matrix={matrix}
          currentCell={s.currentCell}
          visitedCells={s.visitedCells}
          pathCells={s.pathCells}
          highlights={s.highlights}
          boundaries={boundaries}
          outputItems={outputItems}
          label={s.id}
        />
      );
    }

    case 'hashmap': {
      const entries =
        s.value && typeof s.value === 'object' && !Array.isArray(s.value)
          ? (s.value as Record<string, unknown>)
          : {};
      const linkedArr = findByType(allStructures, 'array');
      const arrLength = linkedArr && Array.isArray(linkedArr.value) ? linkedArr.value.length : 0;
      return (
        <HashMapView
          key={s.id}
          entries={entries}
          activeKey={s.activeKey}
          foundKey={options.foundKey ?? null}
          highlights={s.highlights}
          linkedArrayName={linkedArr?.id}
          arrayLength={arrLength}
          label={s.id}
        />
      );
    }

    default:
      return null;
  }
}

export const StageRenderer: React.FC<StageRendererProps> = React.memo(({ pattern, state }) => {
  const { structures } = state;

  const hasRealTree = Object.values(structures).some((s) => s.type === 'tree' && s.id !== 'recursionTree');
  const standaloneHeap =
    pattern !== 'dijkstra' && !hasRealTree
      ? findByType(structures, 'heap')
      : null;
  if (standaloneHeap) {
    return (
      <div className="w-full space-y-4">
        {renderStructure(standaloneHeap, structures)}
      </div>
    );
  }

  if (pattern === 'array_pointers') {
    const arr = findByType(structures, 'array');
    return (
      <div className="w-full space-y-4">
        {arr &&
          renderStructure(arr, structures, {
            pointerPosition: 'bottom',
            legend: [
              { label: 'Left / Primary', swatchClass: 'bg-[#6C5CFF]' },
              { label: 'Right', swatchClass: 'bg-[#3CC8FF]' },
              { label: 'Compared', swatchClass: 'bg-[#6C5CFF]/25 border border-[#6C5CFF]' },
            ],
            subtitle: buildTwoPointersSubtitle(arr, structures),
          })}
      </div>
    );
  }

  if (pattern === 'sliding_window') {
    const strStruct = findByType(structures, 'string');
    const arr = findByType(structures, 'array');
    const map = findByType(structures, 'hashmap');
    const target = strStruct ?? arr;
    const primaryNode = target
      ? renderStructure(target, structures, {
          pointerPosition: 'bottom',
          legend: [
            { label: 'Window', swatchClass: 'bg-[#3CC8FF]' },
            { label: 'Active', swatchClass: 'bg-[#6C5CFF]' },
            { label: 'Default', swatchClass: 'bg-[#D4D4D8]' },
          ],
          subtitle: target.type === 'array' ? buildSlidingWindowSubtitle(target, structures) : undefined,
        })
      : null;
    if (map) {
      return (
        <div className="w-full h-full grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-3 items-center min-h-0 overflow-hidden">
          <div className="min-w-0">{primaryNode}</div>
          <div className="min-w-0">{renderStructure(map, structures)}</div>
        </div>
      );
    }
    return <div className="w-full space-y-4">{primaryNode}</div>;
  }

  if (pattern === 'recursion') {
    const allStacks = Object.values(structures).filter((s) => s.type === 'stack');
    const callStack = findByType(structures, 'recursion');
    const stack = callStack ?? allStacks[0];
    const secondary = findByType(structures, 'tree', 'graph', 'array', 'matrix', 'string');
    const hasFrames = Boolean(stack && Array.isArray(stack.value) && stack.value.length > 0);
    const showStack = hasFrames || !secondary || allStacks.length > 0;
    const hasTwo = Boolean(showStack && secondary);

    if (secondary && secondary.id === 'recursionTree' && callStack) {
      return (
        <div className="w-full h-full grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-3 items-stretch min-h-0 overflow-hidden">
          <div className="h-full min-w-0 min-h-0 flex flex-col overflow-hidden">
            {renderStructure(secondary, structures)}
          </div>
          <div className="h-full min-w-0 min-h-0 flex flex-col gap-2.5 overflow-y-auto overflow-x-hidden">
            {renderStructure(callStack, structures)}
          </div>
        </div>
      );
    }

    if (!callStack && allStacks.length >= 2) {
      const outSt = allStacks.find((s) => /out|pop|front/i.test(s.id)) ?? allStacks[1];
      const inSt = allStacks.find((s) => s.id !== outSt.id) ?? allStacks[0];
      const outItems = Array.isArray(outSt.value) ? outSt.value : [];
      const inItems = Array.isArray(inSt.value) ? inSt.value : [];
      const derivedQueue = [...[...outItems].reverse(), ...inItems];
      return (
        <div className="w-full flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {allStacks.slice(0, 3).map((st) => renderStructure(st, structures))}
          </div>
          <QueueView items={derivedQueue} label="Queue view (FRONT .. BACK)" />
        </div>
      );
    }

    if (secondary && (secondary.type === 'tree' || secondary.type === 'graph')) {
      const visitedOrder = secondary.visitedNodes ?? [];
      return (
        <div className="w-full h-full grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-3 items-stretch min-h-0 overflow-hidden">
          <div className="h-full min-w-0 min-h-0 flex flex-col overflow-hidden">
            {renderStructure(secondary, structures)}
          </div>
          <div className="h-full min-w-0 min-h-0 flex flex-col gap-2.5 overflow-y-auto overflow-x-hidden">
            {stack && renderStructure(stack, structures)}
            <div data-testid="panel-visited" className="shrink-0 rounded-xl bg-white border border-black/[0.06] px-3 py-2">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6B73]">
                  Visited
                </span>
                <span className="text-[11px] font-mono text-[#8A8A90]">
                  {visitedOrder.length}
                </span>
              </div>
              {visitedOrder.length === 0 ? (
                <p className="text-xs text-[#8A8A90] font-mono">None yet</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {visitedOrder.map((v, idx) => (
                    <span
                      key={`${v}-${idx}`}
                      className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-xs font-semibold"
                    >
                      {v}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div data-testid="panel-outputOrder" className="shrink-0 rounded-xl bg-white border border-black/[0.06] px-3 py-2">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6B73]">
                  Output Order
                </span>
                <span className="text-[11px] font-mono text-[#8A8A90]">
                  [{visitedOrder.join(', ')}]
                </span>
              </div>
              {visitedOrder.length === 0 ? (
                <p className="text-xs text-[#8A8A90] font-mono">[ ]</p>
              ) : (
                <div className="flex flex-wrap items-center gap-1 font-mono text-xs">
                  {visitedOrder.map((v, idx) => (
                    <React.Fragment key={`rec-out-${v}-${idx}`}>
                      <span className="px-2 py-0.5 rounded-md bg-[#6C5CFF]/10 border border-[#6C5CFF]/25 text-[#6C5CFF] font-semibold">
                        {v}
                      </span>
                      {idx < visitedOrder.length - 1 && (
                        <span className="text-[#8A8A90]">→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        className={`w-full grid gap-4 items-start ${
          hasTwo ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1 max-w-lg mx-auto'
        }`}
      >
        {showStack && stack && renderStructure(stack, structures)}
        {secondary && renderStructure(secondary, structures)}
      </div>
    );
  }

  if (pattern === 'linkedlist') {
    const list = findByType(structures, 'linkedlist');
    return (
      <div className="w-full space-y-4">
        {list && renderStructure(list, structures)}
      </div>
    );
  }

  if (pattern === 'dijkstra') {
    const graph = findByType(structures, 'graph');
    const dist = findByType(structures, 'array');
    const pq = findByType(structures, 'queue');
    const pqItems = Array.isArray(pq?.value) ? pq.value : [];
    const pqNodeIds = pqItems
      .map((item) => {
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          const f = (obj.fields && typeof obj.fields === 'object' ? obj.fields : obj) as Record<string, unknown>;
          if (f.node !== undefined) return String(f.node);
        }
        const str = String(item);
        const named = str.match(/node\s*[=:]\s*(\d+)/i);
        if (named) return named[1];
        const match = str.match(/^\(?([^,\s)]+)/);
        return match ? match[1] : str;
      })
      .filter(Boolean);
    const distArr = Array.isArray(dist?.value) ? dist.value : [];
    const changedIndices = (dist?.highlights ?? []).filter(
      (h): h is number => typeof h === 'number'
    );

    return (
      <div className="w-full h-full grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-3 items-stretch min-h-0 overflow-hidden">
        <div className="h-full min-w-0 min-h-0 flex flex-col overflow-hidden">
          {graph &&
            renderStructure(graph, structures, {
              extraHighlights: pqNodeIds,
              isDijkstra: true,
            })}
        </div>
        <div className="h-full min-w-0 min-h-0 flex flex-col gap-2.5 overflow-y-auto overflow-x-hidden">
          {pq && (
            <QueueView
              items={pqItems}
              label="Priority Queue (min dist)"
            />
          )}
          <DistanceTable
            distances={distArr}
            changedIndices={changedIndices}
            finalizedNodes={graph?.visitedNodes ?? []}
            label="Shortest Distances (dist[])"
          />
        </div>
      </div>
    );
  }

  if (pattern === 'tree' || pattern === 'graph' || pattern === 'queue_bfs') {
    const primary =
      pattern === 'tree'
        ? findByType(structures, 'tree', 'graph')
        : pattern === 'queue_bfs'
        ? findByType(structures, 'tree', 'graph')
        : findByType(structures, 'graph', 'tree');
    const secondary = findByType(structures, 'queue', 'stack', 'recursion');
    const visitedOrder = primary?.visitedNodes ?? [];
    const showSecondary = Boolean(
      secondary &&
        (secondary.type !== 'recursion' ||
          (Array.isArray(secondary.value) && secondary.value.length > 0))
    );

    if (!primary && secondary) {
      return (
        <div className="w-full max-w-2xl mx-auto">
          {renderStructure(secondary, structures)}
        </div>
      );
    }

    return (
      <div className="w-full h-full grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-3 items-stretch min-h-0 overflow-hidden">
        <div className="h-full min-w-0 min-h-0 flex flex-col overflow-hidden">
          {primary && renderStructure(primary, structures)}
        </div>
        <div className="h-full min-w-0 min-h-0 flex flex-col gap-2 overflow-hidden">
          {showSecondary && secondary && renderStructure(secondary, structures)}

          <div data-testid="panel-visited" className="shrink-0 rounded-xl bg-white border border-black/[0.06] px-2.5 py-1.5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6B73]">
                Visited
              </span>
              <span className="text-[11px] font-mono text-[#8A8A90]">
                {visitedOrder.length}
              </span>
            </div>
            {visitedOrder.length === 0 ? (
              <p className="text-xs text-[#8A8A90] font-mono">None yet</p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {visitedOrder.map((v, idx) => (
                  <span
                    key={`${v}-${idx}`}
                    className="px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-xs font-semibold"
                  >
                    {v}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div data-testid="panel-outputOrder" className="shrink-0 rounded-xl bg-white border border-black/[0.06] px-2.5 py-1.5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6B73]">
                Output Order
              </span>
              <span className="text-[11px] font-mono text-[#8A8A90]">
                [{visitedOrder.join(', ')}]
              </span>
            </div>
            {visitedOrder.length === 0 ? (
              <p className="text-xs text-[#8A8A90] font-mono">[ ]</p>
            ) : (
              <div className="flex flex-wrap items-center gap-1 font-mono text-xs">
                {visitedOrder.map((v, idx) => (
                  <React.Fragment key={`out-${v}-${idx}`}>
                    <span className="px-2 py-0.5 rounded-md bg-[#6C5CFF]/10 border border-[#6C5CFF]/25 text-[#6C5CFF] font-semibold">
                      {v}
                    </span>
                    {idx < visitedOrder.length - 1 && (
                      <span className="text-[#8A8A90]">→</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (pattern === 'matrix') {
    const mat = findByType(structures, 'matrix');
    return (
      <div className="w-full space-y-4">
        {mat && renderStructure(mat, structures)}
      </div>
    );
  }

  if (pattern === 'hashmap') {
    const arr = findByType(structures, 'array');
    const map = findByType(structures, 'hashmap');

    const arrItems = arr && Array.isArray(arr.value) ? arr.value : [];
    const iIdx = getScalarNum(structures, 'i', 'idx', 'index');
    const target = getScalarNum(structures, 'target');
    const need = getScalarNum(structures, 'need', 'complement', 'diff');

    const foundIndices: number[] = [];
    let foundKey: string | null = null;
    if (arr && map && map.activeKey && map.value && typeof map.value === 'object') {
      const foundVal = (map.value as Record<string, unknown>)[map.activeKey];
      if (typeof foundVal === 'number' && Number.isInteger(foundVal) && foundVal >= 0 && foundVal < arrItems.length) {
        if (iIdx !== null && foundVal !== iIdx) {
          foundIndices.push(foundVal, iIdx);
          foundKey = map.activeKey;
        } else {
          foundIndices.push(foundVal);
        }
      }
    }

    const mathSubtitle =
      target !== null && iIdx !== null && typeof arrItems[iIdx] === 'number' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#44444C]">
          <span>
            need = target - {arr?.id}[{iIdx}] = {target} - {String(arrItems[iIdx])} ={' '}
            <strong className="text-[#111113]">{need ?? target - (arrItems[iIdx] as number)}</strong>
          </span>
          {foundKey && (
            <span className="text-emerald-600 font-semibold">
              ✓ Found in map!
            </span>
          )}
        </div>
      ) : null;

    return (
      <div className="w-full grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        {arr &&
          renderStructure(arr, structures, {
            extraHighlights: iIdx !== null ? [iIdx] : [],
            foundIndices,
            legend: [
              { label: 'Current', swatchClass: 'bg-[#3CC8FF]' },
              { label: 'Found', swatchClass: 'bg-emerald-500' },
              { label: 'Default', swatchClass: 'bg-[#D4D4D8]' },
            ],
            subtitle: mathSubtitle,
          })}
        {map && renderStructure(map, structures, { foundKey })}
      </div>
    );
  }

  const fallbackVisuals = Object.values(structures)
    .filter((s) => s.type !== 'scalar')
    .slice(0, 2);

  return (
    <div className="w-full space-y-4">
      {fallbackVisuals.map((v) => renderStructure(v, structures))}
    </div>
  );
});
