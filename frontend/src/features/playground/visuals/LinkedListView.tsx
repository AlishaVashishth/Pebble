import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { EASE_TRANSITION, SPRING_TRANSITION } from './theme';

export type LinkedListNodeState = 'current' | 'visited' | 'changed' | 'waiting' | 'unvisited';

export interface LinkedListNodeData {
  id: string;
  val: unknown;
  nextId?: string | null;
  prevId?: string | null;
}

export interface LinkedListViewProps {
  nodes: LinkedListNodeData[];
  nodePointers?: Record<string, string>;
  highlights?: (string | number)[];
  nodeStates?: Record<string, LinkedListNodeState>;
  prevNodes?: LinkedListNodeData[];
  label?: string;
}

export const LinkedListView: React.FC<LinkedListViewProps> = React.memo(
  ({
    nodes,
    nodePointers = {},
    highlights = [],
    nodeStates = {},
    prevNodes = [],
    label,
  }) => {
    const compact = nodes.length > 12;
    const nodeWidth = compact ? 68 : 88;
    const gap = compact ? 26 : 36;
    const stride = nodeWidth + gap;

    const indexById = useMemo(() => {
      const m = new Map<string, number>();
      nodes.forEach((n, idx) => m.set(n.id, idx));
      return m;
    }, [nodes]);

    const prevNextMap = useMemo(() => {
      const m = new Map<string, string | null | undefined>();
      for (const n of prevNodes) m.set(n.id, n.nextId ?? null);
      return m;
    }, [prevNodes]);

    // Group pointers by node index to prevent overlapping labels
    const pointerLayouts = useMemo(() => {
      const byIndex = new Map<number, string[]>();
      const validEntries: Array<{ name: string; idx: number }> = [];

      for (const [name, targetId] of Object.entries(nodePointers)) {
        const idx = indexById.get(targetId);
        if (idx !== undefined) {
          validEntries.push({ name, idx });
          const list = byIndex.get(idx) ?? [];
          list.push(name);
          byIndex.set(idx, list);
        }
      }

      return validEntries.map(({ name, idx }) => {
        const group = byIndex.get(idx) ?? [name];
        const slot = group.indexOf(name);
        return { name, idx, slot };
      });
    }, [nodePointers, indexById]);

    const maxStack = useMemo(() => {
      if (pointerLayouts.length === 0) return 0;
      const counts = new Map<number, number>();
      for (const p of pointerLayouts) {
        counts.set(p.idx, (counts.get(p.idx) ?? 0) + 1);
      }
      return Math.max(1, ...Array.from(counts.values()));
    }, [pointerLayouts]);

    const pointerLaneHeight = maxStack > 0 ? maxStack * 24 + 10 : 0;
    const hasCycleArcs = useMemo(() => {
      return nodes.some((n, idx) => {
        if (!n.nextId) return false;
        const nextIdx = indexById.get(n.nextId);
        return nextIdx !== undefined && nextIdx <= idx;
      });
    }, [nodes, indexById]);

    const totalWidth = Math.max(
      220,
      nodes.length * nodeWidth + Math.max(0, nodes.length - 1) * gap + 46
    );

    return (
      <div
        data-testid="panel-linkedlist"
        className="space-y-2 rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-3.5 w-full min-w-0 overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#44444C]">
            {label || 'Linked List'}
          </span>
          <div className="inline-flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#44444C]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#6C5CFF]" />
              Current / Pointer
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-white border border-black/20" />
              [val | next]
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3CC8FF]" />
              Link Changed
            </span>
          </div>
        </div>

        <div className="overflow-x-auto py-2 px-1">
          <div className="relative mx-auto" style={{ width: totalWidth + 16 }}>
            {/* Sliding Pointer Labels Above Nodes */}
            {pointerLaneHeight > 0 && (
              <div className="relative w-full" style={{ height: pointerLaneHeight }}>
                {pointerLayouts.map(({ name, idx, slot }) => {
                  const isCurr = /^(curr|current|head|slow|fast|newHead)$/i.test(name);
                  return (
                    <motion.div
                      key={name}
                      data-testid={`ll-pointer-${name}`}
                      initial={false}
                      animate={{
                        x: idx * stride + 8,
                        y: (maxStack - 1 - slot) * 22,
                      }}
                      transition={SPRING_TRANSITION}
                      style={{ width: nodeWidth }}
                      className="absolute top-0 left-0 flex flex-col items-center pointer-events-none"
                    >
                      <span
                        className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold leading-none border ${
                          isCurr
                            ? 'bg-[#6C5CFF] text-white border-[#6C5CFF]'
                            : 'bg-[#3CC8FF]/20 text-[#0369A1] border-[#3CC8FF]/50'
                        }`}
                      >
                        {name}
                      </span>
                      <svg width="10" height="8" viewBox="0 0 10 8" className="mt-0.5">
                        <path
                          d="M5 7L1 1H9L5 7Z"
                          fill={isCurr ? '#6C5CFF' : '#3CC8FF'}
                        />
                      </svg>
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Boxes [val | next] + Animated Directional Arrows */}
            <div className="relative flex items-center px-2 py-2">
              {nodes.map((node, idx) => {
                const isPointerTarget = Object.values(nodePointers).includes(node.id);
                const linkChanged =
                  prevNextMap.has(node.id) &&
                  prevNextMap.get(node.id) !== (node.nextId ?? null);
                const explicitState = nodeStates[node.id];
                const state: string = linkChanged
                  ? 'changed'
                  : explicitState
                  ? explicitState
                  : isPointerTarget || highlights.includes(node.id)
                  ? 'current'
                  : 'unvisited';

                const nextIdx = node.nextId ? indexById.get(node.nextId) : undefined;
                const pointsLeft = nextIdx !== undefined && nextIdx < idx;
                const hasNextRight = nextIdx !== undefined && nextIdx === idx + 1;
                const hasPrevBack =
                  node.prevId && idx > 0 && nodes[idx - 1]?.id === node.prevId;

                const borderClass =
                  state === 'changed'
                    ? 'border-[#3CC8FF] ring-2 ring-[#3CC8FF]/25 shadow-sm'
                    : state === 'current'
                    ? 'border-[#6C5CFF] ring-2 ring-[#6C5CFF]/20 shadow-sm'
                    : state === 'visited' || state === 'finalized'
                    ? 'border-[#10B981]'
                    : 'border-black/[0.1]';

                return (
                  <React.Fragment key={node.id}>
                    <motion.div
                      layout
                      data-testid={`ll-node-${node.id}`}
                      data-next={node.nextId ?? 'null'}
                      data-prev={node.prevId ?? 'null'}
                      data-state={state}
                      transition={EASE_TRANSITION}
                      style={{ width: nodeWidth }}
                      className={`h-11 rounded-xl border-2 bg-white grid grid-cols-[1fr_26px] overflow-hidden shrink-0 ${borderClass}`}
                    >
                      <div className="flex items-center justify-center font-mono text-sm font-semibold text-[#111113] border-r border-black/[0.08]">
                        {String(node.val)}
                      </div>
                      <div
                        className={`flex items-center justify-center font-mono text-[10px] ${
                          linkChanged
                            ? 'bg-[#3CC8FF]/20 text-[#0369A1] font-bold'
                            : 'text-[#6B6B73] bg-[#F7F7F8]'
                        }`}
                      >
                        {node.nextId ? (pointsLeft ? '←' : '•') : '∅'}
                      </div>
                    </motion.div>

                    {/* Gap arrow between adjacent nodes */}
                    {idx < nodes.length - 1 ? (
                      <div
                        style={{ width: gap }}
                        className="flex flex-col items-center justify-center shrink-0 gap-0.5"
                      >
                        {hasNextRight ? (
                          <motion.svg
                            key={`r-${node.id}-${node.nextId}`}
                            initial={{ opacity: 0.4, scaleX: 0.7 }}
                            animate={{ opacity: 1, scaleX: 1 }}
                            transition={EASE_TRANSITION}
                            width="26"
                            height="12"
                            viewBox="0 0 28 14"
                          >
                            <line
                              x1="2"
                              y1="7"
                              x2="22"
                              y2="7"
                              stroke={linkChanged ? '#3CC8FF' : '#6C5CFF'}
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                            <path
                              d="M20 3L26 7L20 11"
                              fill="none"
                              stroke={linkChanged ? '#3CC8FF' : '#6C5CFF'}
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </motion.svg>
                        ) : nodes[idx + 1]?.nextId === node.id ? (
                          <motion.svg
                            key={`l-${node.id}-${nodes[idx + 1]?.nextId}`}
                            initial={{ opacity: 0.4, scaleX: 0.7 }}
                            animate={{ opacity: 1, scaleX: 1 }}
                            transition={EASE_TRANSITION}
                            width="26"
                            height="12"
                            viewBox="0 0 28 14"
                          >
                            <line
                              x1="6"
                              y1="7"
                              x2="26"
                              y2="7"
                              stroke="#3CC8FF"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                            <path
                              d="M8 3L2 7L8 11"
                              fill="none"
                              stroke="#3CC8FF"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </motion.svg>
                        ) : (
                          <span className="text-[10px] font-mono text-[#A1A1AA]">∅</span>
                        )}
                        {(hasPrevBack || nodes[idx + 1]?.prevId === node.id) && (
                          <svg width="24" height="10" viewBox="0 0 28 12">
                            <line x1="6" y1="6" x2="26" y2="6" stroke="#10B981" strokeWidth="1.6" />
                            <path d="M8 2L2 6L8 10" fill="none" stroke="#10B981" strokeWidth="1.6" />
                          </svg>
                        )}
                      </div>
                    ) : (
                      !hasCycleArcs && (
                        <div className="ml-2 px-1.5 py-0.5 rounded bg-black/[0.04] text-[10px] font-mono text-[#71717A] shrink-0">
                          null
                        </div>
                      )
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Curved back-arrows for cycles or non-adjacent reversals */}
            {hasCycleArcs && (
              <svg
                width={totalWidth}
                height={34}
                viewBox={`0 0 ${totalWidth} 34`}
                className="overflow-visible block px-2"
              >
                {nodes.map((node, idx) => {
                  if (!node.nextId) return null;
                  const targetIdx = indexById.get(node.nextId);
                  if (targetIdx === undefined || targetIdx > idx) return null;
                  // Skip adjacent backward arrow already drawn in gap
                  if (targetIdx === idx - 1) return null;
                  const x1 = idx * stride + nodeWidth / 2;
                  const x2 = targetIdx * stride + nodeWidth / 2;
                  const midX = (x1 + x2) / 2;
                  return (
                    <g key={`cycle-${node.id}-${node.nextId}`}>
                      <path
                        d={`M ${x1} 2 Q ${midX} 32 ${x2} 4`}
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                      <circle cx={x2} cy={4} r="3" fill="#F59E0B" />
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </div>
      </div>
    );
  }
);
