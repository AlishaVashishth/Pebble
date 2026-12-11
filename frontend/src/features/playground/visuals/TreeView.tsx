import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { EASE_TRANSITION, SPRING_TRANSITION } from './theme';

export interface TreeNodeData {
  id: string;
  val: string | number;
  leftId?: string | null;
  rightId?: string | null;
}

export interface TreeViewProps {
  nodes: TreeNodeData[];
  visitedNodes?: string[];
  finalizedNodes?: string[];
  queuedNodes?: string[];
  currentNodeId?: string | null;
  nodePointers?: Record<string, string>;
  highlights?: (string | number)[];
  label?: string;
}

interface PositionedNode {
  node: TreeNodeData;
  x: number;
  y: number;
}

export const TreeView: React.FC<TreeViewProps> = React.memo(({
  nodes,
  visitedNodes = [],
  finalizedNodes = [],
  queuedNodes = [],
  currentNodeId = null,
  nodePointers = {},
  highlights = [],
  label,
}) => {
  const { positioned, edges, width, height } = useMemo(() => {
    if (nodes.length === 0) {
      return {
        positioned: [] as PositionedNode[],
        edges: [] as Array<{ from: PositionedNode; to: PositionedNode }>,
        width: 320,
        height: 180,
      };
    }

    const nodeMap = new Map<string, TreeNodeData>();
    const childIds = new Set<string>();
    for (const n of nodes) {
      nodeMap.set(n.id, n);
      if (n.leftId) childIds.add(n.leftId);
      if (n.rightId) childIds.add(n.rightId);
    }

    const root = nodes.find((n) => !childIds.has(n.id)) ?? nodes[0];
    const coords = new Map<string, { slot: number; depth: number }>();
    let counter = 0;
    let maxDepth = 0;
    const seen = new Set<string>();

    const inorder = (id: string | null | undefined, depth: number) => {
      if (!id || seen.has(id) || !nodeMap.has(id)) return;
      seen.add(id);
      const n = nodeMap.get(id)!;
      inorder(n.leftId, depth + 1);
      coords.set(id, { slot: counter++, depth });
      maxDepth = Math.max(maxDepth, depth);
      inorder(n.rightId, depth + 1);
    };

    inorder(root.id, 0);

    for (const n of nodes) {
      if (!coords.has(n.id)) {
        coords.set(n.id, { slot: counter++, depth: maxDepth + 1 });
      }
    }

    const colGap = 64;
    const rowGap = 76;
    const padX = 48;
    const padY = 52;

    const posMap = new Map<string, PositionedNode>();
    const posList: PositionedNode[] = [];

    for (const n of nodes) {
      const c = coords.get(n.id)!;
      const item: PositionedNode = {
        node: n,
        x: padX + c.slot * colGap,
        y: padY + c.depth * rowGap,
      };
      posMap.set(n.id, item);
      posList.push(item);
    }

    const edgeList: Array<{ from: PositionedNode; to: PositionedNode }> = [];
    for (const n of nodes) {
      const from = posMap.get(n.id);
      if (!from) continue;
      if (n.leftId && posMap.has(n.leftId)) {
        edgeList.push({ from, to: posMap.get(n.leftId)! });
      }
      if (n.rightId && posMap.has(n.rightId)) {
        edgeList.push({ from, to: posMap.get(n.rightId)! });
      }
    }

    const w = Math.max(280, padX * 2 + Math.max(0, counter - 1) * colGap);
    const h = Math.max(160, padY * 2 + maxDepth * rowGap);
    return { positioned: posList, edges: edgeList, width: w, height: h };
  }, [nodes]);

  const pointersByNodeId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const [ptrName, nodeId] of Object.entries(nodePointers)) {
      const list = map.get(nodeId) ?? [];
      list.push(ptrName);
      map.set(nodeId, list);
    }
    return map;
  }, [nodePointers]);

  return (
    <div
      data-testid="panel-tree"
      style={
        {
          '--node-unvisited-bg': '#F4F4F5',
          '--node-unvisited-border': '#D4D4D8',
          '--node-waiting-bg': '#FEF3C7',
          '--node-waiting-border': '#F59E0B',
          '--node-current-bg': '#2563EB',
          '--node-current-border': '#1D4ED8',
          '--node-visited-bg': '#6EE7B7',
          '--node-visited-border': '#10B981',
          '--node-finalized-bg': '#047857',
          '--node-finalized-border': '#064E3B',
        } as React.CSSProperties
      }
      className="w-full h-full flex flex-col min-h-0 overflow-hidden gap-2"
    >
      {label && (
        <div className="shrink-0 text-sm font-semibold uppercase tracking-wider text-[#27272A]">
          {label}
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-3.5 gap-2">
        <div className="shrink-0 inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#27272A] px-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E4E4E7] border border-black/30" />
            Unvisited
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-300 border border-dashed border-amber-700" />
            Waiting
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-[#3CC8FF]" />
            Current
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6EE7B7] border-2 border-emerald-700" />
            Visited (✓)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-700 ring-1 ring-emerald-900" />
            Finalized (✓✓)
          </span>
        </div>

        <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden p-1">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full max-h-full block"
            role="img"
            aria-label="Binary tree visualization"
          >
          {/* Edges + Moving Highlight Along Active Traversal Edge */}
          {edges.map(({ from, to }) => {
            const bothVisited =
              visitedNodes.includes(from.node.id) && visitedNodes.includes(to.node.id);
            const isMovingToCurrent = currentNodeId === to.node.id;
            return (
              <g key={`${from.node.id}-${to.node.id}`}>
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={isMovingToCurrent ? '#2563EB' : bothVisited ? '#10B981' : '#D4D4D8'}
                  strokeWidth={isMovingToCurrent || bothVisited ? 2.5 : 1.75}
                  strokeLinecap="round"
                />
                {isMovingToCurrent && (
                  <motion.circle
                    r={4.5}
                    fill="#3CC8FF"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                    initial={{ cx: from.x, cy: from.y }}
                    animate={{ cx: [from.x, to.x], cy: [from.y, to.y] }}
                    transition={{ duration: 0.75, repeat: Infinity, ease: 'easeInOut' }}
                  />
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {positioned.map(({ node, x, y }) => {
            const visitOrder = visitedNodes.indexOf(node.id);
            const isFinalized = finalizedNodes.includes(node.id);
            const isVisited = visitOrder !== -1;
            const isCurrent =
              currentNodeId === node.id || highlights.includes(node.id);
            const isQueued = !isCurrent && !isFinalized && !isVisited && queuedNodes.includes(node.id);
            const ptrLabels = pointersByNodeId.get(node.id) ?? [];
            const nodeState = isCurrent
              ? 'current'
              : isFinalized
              ? 'finalized'
              : isVisited
              ? 'visited'
              : isQueued
              ? 'waiting'
              : 'unvisited';

            const fill =
              nodeState === 'current'
                ? 'var(--node-current-bg)'
                : nodeState === 'finalized'
                ? 'var(--node-finalized-bg)'
                : nodeState === 'visited'
                ? 'var(--node-visited-bg)'
                : nodeState === 'waiting'
                ? 'var(--node-waiting-bg)'
                : 'var(--node-unvisited-bg)';
            const stroke =
              nodeState === 'current'
                ? 'var(--node-current-border)'
                : nodeState === 'finalized'
                ? 'var(--node-finalized-border)'
                : nodeState === 'visited'
                ? 'var(--node-visited-border)'
                : nodeState === 'waiting'
                ? 'var(--node-waiting-border)'
                : 'var(--node-unvisited-border)';
            const textColor = isCurrent || isFinalized ? '#FFFFFF' : '#111113';

            return (
              <g key={node.id} data-testid={`node-${node.id}`} data-state={nodeState}>
                {isCurrent && (
                  <motion.circle
                    cx={x}
                    cy={y}
                    r={29}
                    fill="none"
                    stroke="#3CC8FF"
                    strokeWidth={2.5}
                    initial={{ opacity: 0.3, scale: 0.94 }}
                    animate={{ opacity: [0.4, 0.9, 0.4], scale: [0.97, 1.06, 0.97] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                  />
                )}
                {isFinalized && !isCurrent && (
                  <circle
                    cx={x}
                    cy={y}
                    r={27}
                    fill="none"
                    stroke="#064E3B"
                    strokeWidth={1.5}
                  />
                )}

                <motion.circle
                  cx={x}
                  cy={y}
                  r={23}
                  style={{ fill, stroke }}
                  strokeWidth={isCurrent ? 3.5 : isFinalized ? 3 : isVisited || isQueued ? 2.5 : 2}
                  strokeDasharray={nodeState === 'waiting' ? '5 3' : undefined}
                />

                <text
                  x={x}
                  y={y + 5}
                  textAnchor="middle"
                  fontSize="16"
                  className="font-mono font-bold select-none"
                  fill={textColor}
                >
                  {String(node.val)}
                </text>

                {isVisited && (
                  <motion.g
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING_TRANSITION}
                  >
                    <circle cx={x + 15} cy={y - 15} r={8.5} fill="#111113" />
                    <text
                      x={x + 15}
                      y={y - 11.5}
                      textAnchor="middle"
                      className="font-mono text-[9px] font-bold select-none"
                      fill="#FFFFFF"
                    >
                      {visitOrder + 1}
                    </text>
                  </motion.g>
                )}

                {ptrLabels.length > 0 && (
                  <text
                    x={x}
                    y={y - 25}
                    textAnchor="middle"
                    className="font-mono text-[9px] font-bold select-none"
                    fill="#6C5CFF"
                  >
                    {ptrLabels.join(', ')}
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
});
