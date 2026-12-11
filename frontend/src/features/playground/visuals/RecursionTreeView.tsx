import React, { useMemo } from 'react';
import { formatValue } from '../utils/formatValue';

export interface RecursionTreeNode {
  id: string;
  parentId: string | null;
  label: string;
  signature: string;
  state: 'waiting' | 'current' | 'returned' | 'repeated';
  returnValue?: string;
}

export interface RecursionTreeViewProps {
  nodes: RecursionTreeNode[];
  label?: string;
}

export const RecursionTreeView: React.FC<RecursionTreeViewProps> = React.memo(
  ({ nodes, label = 'Recursion Tree' }) => {
    const { positioned, edges, width, height } = useMemo(() => {
      if (nodes.length === 0) {
        return {
          positioned: [] as Array<{ node: RecursionTreeNode; x: number; y: number }>,
          edges: [] as Array<{ x1: number; y1: number; x2: number; y2: number; active: boolean }>,
          width: 320,
          height: 180,
        };
      }

      const childrenMap = new Map<string, RecursionTreeNode[]>();
      const nodeMap = new Map<string, RecursionTreeNode>();
      for (const n of nodes) {
        nodeMap.set(n.id, n);
        if (n.parentId && nodeMap.has(n.parentId)) {
          const list = childrenMap.get(n.parentId) ?? [];
          list.push(n);
          childrenMap.set(n.parentId, list);
        }
      }

      const root = nodes.find((n) => !n.parentId || !nodeMap.has(n.parentId)) ?? nodes[0];
      const coords = new Map<string, { slot: number; depth: number }>();
      let slotCounter = 0;
      let maxDepth = 0;
      const seen = new Set<string>();

      const layout = (id: string, depth: number) => {
        if (seen.has(id)) return;
        seen.add(id);
        maxDepth = Math.max(maxDepth, depth);
        const kids = childrenMap.get(id) ?? [];
        if (kids.length === 0) {
          coords.set(id, { slot: slotCounter++, depth });
          return;
        }
        for (const k of kids) layout(k.id, depth + 1);
        const firstKid = coords.get(kids[0].id);
        const lastKid = coords.get(kids[kids.length - 1].id);
        const midSlot =
          firstKid && lastKid ? (firstKid.slot + lastKid.slot) / 2 : slotCounter++;
        coords.set(id, { slot: midSlot, depth });
      };

      layout(root.id, 0);
      for (const n of nodes) {
        if (!coords.has(n.id)) {
          coords.set(n.id, { slot: slotCounter++, depth: maxDepth + 1 });
        }
      }

      const colGap = 72;
      const rowGap = 62;
      const padX = 46;
      const padY = 36;

      const posMap = new Map<string, { node: RecursionTreeNode; x: number; y: number }>();
      const posList: Array<{ node: RecursionTreeNode; x: number; y: number }> = [];
      for (const n of nodes) {
        const c = coords.get(n.id)!;
        const item = { node: n, x: padX + c.slot * colGap, y: padY + c.depth * rowGap };
        posMap.set(n.id, item);
        posList.push(item);
      }

      const edgeList: Array<{ x1: number; y1: number; x2: number; y2: number; active: boolean }> = [];
      for (const n of nodes) {
        if (!n.parentId) continue;
        const from = posMap.get(n.parentId);
        const to = posMap.get(n.id);
        if (from && to) {
          edgeList.push({
            x1: from.x,
            y1: from.y,
            x2: to.x,
            y2: to.y,
            active: n.state === 'current',
          });
        }
      }

      const w = Math.max(320, padX * 2 + Math.max(1, slotCounter - 1) * colGap);
      const h = Math.max(180, padY * 2 + maxDepth * rowGap);
      return { positioned: posList, edges: edgeList, width: w, height: h };
    }, [nodes]);

    return (
      <div
        data-testid="panel-recursionTree"
        className="w-full h-full flex flex-col min-h-0 overflow-hidden gap-2"
      >
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-3.5 gap-2">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#44444C]">
              {label}
            </span>
            <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[#44444C]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                Current
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Returned
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                Repeated
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden p-1">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="xMidYMid meet"
              className="w-full h-full max-h-full block"
              role="img"
              aria-label="Recursion tree visualization"
            >
              {edges.map((e, i) => (
                <line
                  key={i}
                  x1={e.x1}
                  y1={e.y1}
                  x2={e.x2}
                  y2={e.y2}
                  stroke={e.active ? '#2563EB' : '#D4D4D8'}
                  strokeWidth={e.active ? 2.5 : 1.5}
                />
              ))}
              {positioned.map(({ node, x, y }) => {
                const fill =
                  node.state === 'current'
                    ? '#2563EB'
                    : node.state === 'returned'
                    ? '#10B981'
                    : node.state === 'repeated'
                    ? '#FEF3C7'
                    : '#EDE9FE';
                const stroke =
                  node.state === 'current'
                    ? '#1D4ED8'
                    : node.state === 'returned'
                    ? '#059669'
                    : node.state === 'repeated'
                    ? '#F59E0B'
                    : '#6C5CFF';
                const textFill =
                  node.state === 'current' || node.state === 'returned' ? '#FFFFFF' : '#111113';
                return (
                  <g key={node.id} data-testid={`rec-node-${node.id}`} data-state={node.state}>
                    <rect
                      x={x - 28}
                      y={y - 14}
                      width={56}
                      height={28}
                      rx={9}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={1.8}
                    />
                    <text
                      x={x}
                      y={y + 4}
                      textAnchor="middle"
                      className="font-mono text-[10px] font-semibold select-none"
                      fill={textFill}
                    >
                      {node.label}
                    </text>
                    {node.returnValue !== undefined && (
                      <text
                        x={x}
                        y={y + 24}
                        textAnchor="middle"
                        className="font-mono text-[9px] font-bold select-none"
                        fill="#059669"
                      >
                        → {formatValue(node.returnValue)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    );
  }
);
