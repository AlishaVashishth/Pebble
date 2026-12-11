import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { MatrixView } from './MatrixView';
import { EASE_TRANSITION } from './theme';

export interface GraphNodeData {
  id: string;
  label?: string;
}

export interface GraphEdgeData {
  from: string;
  to: string;
  weight?: number | string;
}

export interface GraphViewProps {
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
  adjMatrix?: number[][] | null;
  visitedNodes?: string[];
  finalizedNodes?: string[];
  queuedNodes?: string[];
  currentNodeId?: string | null;
  markedEdges?: string[];
  label?: string;
}

export const GraphView: React.FC<GraphViewProps> = React.memo(({
  nodes,
  edges,
  adjMatrix = null,
  visitedNodes = [],
  finalizedNodes = [],
  queuedNodes = [],
  currentNodeId = null,
  markedEdges = [],
  label,
}) => {
  const [viewMode, setViewMode] = useState<'graph' | 'matrix'>('graph');
  const width = 360;
  const height = 280;
  const cx = width / 2;
  const cy = height / 2;
  const radius = 86;

  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number; node: GraphNodeData }>();
    const count = Math.max(1, nodes.length);
    nodes.forEach((node, idx) => {
      const angle = (2 * Math.PI * idx) / count - Math.PI / 2;
      map.set(node.id, {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
        node,
      });
    });
    return map;
  }, [nodes, cx, cy, radius]);

  const activeEdgeKey = markedEdges.length > 0 ? markedEdges[markedEdges.length - 1] : null;

  const adjacencyRows = useMemo(() => {
    const adj = new Map<string, Array<{ to: string; weight?: number | string }>>();
    for (const n of nodes) adj.set(n.id, []);
    for (const e of edges) {
      adj.get(e.from)?.push({ to: e.to, weight: e.weight });
    }
    return Array.from(adj.entries()).map(([id, neighbors]) => ({ id, neighbors }));
  }, [nodes, edges]);

  return (
    <div
      data-testid="panel-graph"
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
      {(label || adjMatrix) && (
        <div className="shrink-0 flex items-center justify-between gap-2">
          {label ? (
            <div className="text-sm font-semibold uppercase tracking-wider text-[#27272A]">
              {label}
            </div>
          ) : (
            <div />
          )}
          {adjMatrix && (
            <div
              data-testid="graph-matrix-toggle"
              className="inline-flex items-center rounded-lg bg-[#F7F7F8] border border-black/[0.08] p-0.5 text-xs font-medium"
            >
              <button
                type="button"
                data-testid="toggle-view-graph"
                onClick={() => setViewMode('graph')}
                className={`px-2.5 py-0.5 rounded-md cursor-pointer transition-colors ${
                  viewMode === 'graph' ? 'bg-white text-[#111113] shadow-2xs font-semibold' : 'text-[#44444C]'
                }`}
              >
                Graph
              </button>
              <button
                type="button"
                data-testid="toggle-view-matrix"
                onClick={() => setViewMode('matrix')}
                className={`px-2.5 py-0.5 rounded-md cursor-pointer transition-colors ${
                  viewMode === 'matrix' ? 'bg-white text-[#111113] shadow-2xs font-semibold' : 'text-[#44444C]'
                }`}
              >
                Matrix
              </button>
            </div>
          )}
        </div>
      )}

      {viewMode === 'matrix' && adjMatrix ? (
        <div className="flex-1 min-h-0 overflow-auto">
          <MatrixView
            matrix={adjMatrix}
            highlights={currentNodeId ? [`${currentNodeId},${currentNodeId}`] : []}
            label="Adjacency Matrix"
          />
        </div>
      ) : (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-3.5 gap-2.5">
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#27272A]">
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
        </div>
        <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden p-1">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full max-h-full block"
            role="img"
            aria-label="Graph visualization"
          >
          {/* Edges */}
          {edges.map((edge) => {
            const fromPos = positions.get(edge.from);
            const toPos = positions.get(edge.to);
            if (!fromPos || !toPos) return null;

            const key = `${edge.from}->${edge.to}`;
            const revKey = `${edge.to}->${edge.from}`;
            const isMarked = markedEdges.includes(key) || markedEdges.includes(revKey);
            const isActiveEdge = activeEdgeKey === key || activeEdgeKey === revKey;
            const mx = (fromPos.x + toPos.x) / 2;
            const my = (fromPos.y + toPos.y) / 2;

            return (
              <g key={key}>
                <line
                  x1={fromPos.x}
                  y1={fromPos.y}
                  x2={toPos.x}
                  y2={toPos.y}
                  stroke={isActiveEdge ? '#2563EB' : isMarked ? '#10B981' : '#D4D4D8'}
                  strokeWidth={isMarked ? 2.5 : 1.75}
                  strokeLinecap="round"
                />
                {edge.weight !== undefined && (
                  <g>
                    <circle
                      cx={mx}
                      cy={my}
                      r={9}
                      fill="#FFFFFF"
                      stroke={isActiveEdge ? '#2563EB' : '#D4D4D8'}
                      strokeWidth={1.2}
                    />
                    <text
                      x={mx}
                      y={my + 3.5}
                      textAnchor="middle"
                      className="font-mono text-[9px] font-bold select-none"
                      fill={isActiveEdge ? '#2563EB' : '#44444C'}
                    >
                      {String(edge.weight)}
                    </text>
                  </g>
                )}
                {isActiveEdge && (
                  <motion.circle
                    r={4.5}
                    fill="#3CC8FF"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                    initial={{ cx: fromPos.x, cy: fromPos.y }}
                    animate={{
                      cx: [fromPos.x, toPos.x],
                      cy: [fromPos.y, toPos.y],
                    }}
                    transition={{
                      duration: 0.9,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  />
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {Array.from(positions.values()).map(({ x, y, node }) => {
            const isCurrent = currentNodeId === node.id;
            const isFinalized = finalizedNodes.includes(node.id);
            const isVisited = visitedNodes.includes(node.id);
            const isQueued = !isCurrent && !isFinalized && !isVisited && queuedNodes.includes(node.id);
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

            return (
              <g key={node.id} data-testid={`node-${node.id}`} data-state={nodeState}>
                {isCurrent && (
                  <motion.circle
                    cx={x}
                    cy={y}
                    r={31}
                    fill="none"
                    stroke="#3CC8FF"
                    strokeWidth={2.5}
                    initial={{ opacity: 0.4 }}
                    animate={{ opacity: [0.4, 0.9, 0.4] }}
                    transition={{ duration: 1.4, repeat: Infinity }}
                  />
                )}
                {isFinalized && !isCurrent && (
                  <circle
                    cx={x}
                    cy={y}
                    r={29}
                    fill="none"
                    stroke="#064E3B"
                    strokeWidth={1.5}
                  />
                )}
                <motion.circle
                  cx={x}
                  cy={y}
                  r={25}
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
                  fill={isCurrent || isFinalized ? '#FFFFFF' : '#111113'}
                >
                  {node.label || node.id}
                </text>
                {(isVisited || isFinalized) && !isCurrent && (
                  <g>
                    <circle cx={x + 18} cy={y - 18} r={8} fill="#111113" />
                    <text
                      x={x + 18}
                      y={y - 14.5}
                      textAnchor="middle"
                      fontSize="10"
                      className="font-mono font-bold select-none"
                      fill="#FFFFFF"
                    >
                      ✓
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          </svg>
        </div>
        {adjacencyRows.length > 0 && (
          <details className="shrink-0 border-t border-black/[0.05] pt-1.5 px-1">
            <summary className="cursor-pointer select-none text-[11px] font-semibold text-[#44444C] hover:text-[#111113] flex items-center justify-between">
              <span>Adjacency</span>
              <span className="font-mono text-[10px] text-[#8A8A90]">
                {adjacencyRows.length} nodes
              </span>
            </summary>
            <div className="mt-1.5 max-h-20 overflow-y-auto flex flex-wrap gap-1.5">
              {adjacencyRows.map((row) => (
                <span
                  key={row.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-black/[0.06] font-mono text-[10px] text-[#44444C]"
                >
                  <strong className="text-[#111113]">{row.id}</strong>
                  <span className="text-[#8A8A90]">→</span>
                  <span>
                    {row.neighbors.length > 0
                      ? row.neighbors
                          .map((n) => (n.weight !== undefined ? `${n.to}(${n.weight})` : n.to))
                          .join(', ')
                      : '∅'}
                  </span>
                </span>
              ))}
            </div>
          </details>
        )}
        {visitedNodes.length > 0 && (
          <div className="shrink-0 flex flex-col gap-1 px-1 pt-1.5 border-t border-black/[0.05] text-[11px] font-mono text-[#44444C]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#6B6B73]">Visited:</span>
              <span>[{visitedNodes.join(', ')}]</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#6B6B73]">Output order:</span>
              <span className="font-semibold text-[#111113]">
                {visitedNodes.join(' → ')}
              </span>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
});
