import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { formatValue } from '../utils/formatValue';
import { TreeNodeData, TreeView } from './TreeView';
import { EASE_TRANSITION, SPRING_TRANSITION } from './theme';

export interface HeapViewProps {
  items: unknown[];
  highlights?: (string | number)[];
  compared?: [number, number] | null;
  swapped?: [number, number] | null;
  sortedStartIndex?: number | null;
  label?: string;
}

function inferHeapKind(items: unknown[], label?: string): 'Min-heap' | 'Max-heap' {
  if (label && /max/i.test(label)) return 'Max-heap';
  if (label && /min/i.test(label)) return 'Min-heap';
  const nums = items.map((x) => Number(x));
  if (nums.length >= 2 && nums.every((n) => !Number.isNaN(n))) {
    let minOk = 0;
    let maxOk = 0;
    for (let i = 0; i < nums.length; i++) {
      const l = 2 * i + 1;
      const r = 2 * i + 2;
      if (l < nums.length) {
        if (nums[i] <= nums[l]) minOk++;
        if (nums[i] >= nums[l]) maxOk++;
      }
      if (r < nums.length) {
        if (nums[i] <= nums[r]) minOk++;
        if (nums[i] >= nums[r]) maxOk++;
      }
    }
    if (maxOk > minOk) return 'Max-heap';
  }
  return 'Min-heap';
}

export const HeapView: React.FC<HeapViewProps> = React.memo(
  ({
    items,
    highlights = [],
    compared = null,
    swapped = null,
    sortedStartIndex = null,
    label,
  }) => {
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
    const prevItemsRef = useRef<unknown[]>(items);
    const [poppedVal, setPoppedVal] = useState<unknown | null>(null);

    useEffect(() => {
      const prev = prevItemsRef.current;
      if (items.length < prev.length && prev.length > 0) {
        setPoppedVal(prev[0]);
      } else {
        setPoppedVal(null);
      }
      prevItemsRef.current = items;
    }, [items]);

    const activeLen =
      typeof sortedStartIndex === 'number' && sortedStartIndex >= 0 && sortedStartIndex <= items.length
        ? sortedStartIndex
        : items.length;
    const activeItems = useMemo(() => items.slice(0, activeLen), [items, activeLen]);
    const heapKind = useMemo(() => inferHeapKind(activeItems, label), [activeItems, label]);

    const nodes: TreeNodeData[] = useMemo(() => {
      return activeItems.map((val, idx) => {
        const leftIdx = 2 * idx + 1;
        const rightIdx = 2 * idx + 2;
        return {
          id: String(idx),
          val: formatValue(val),
          leftId: leftIdx < activeItems.length ? String(leftIdx) : null,
          rightId: rightIdx < activeItems.length ? String(rightIdx) : null,
        };
      });
    }, [activeItems]);

    const activeHighlights = useMemo(() => {
      const set = new Set(highlights.map(String));
      if (compared) {
        set.add(String(compared[0]));
        set.add(String(compared[1]));
      }
      if (swapped) {
        set.add(String(swapped[0]));
        set.add(String(swapped[1]));
      }
      if (hoveredIdx !== null) {
        set.add(String(hoveredIdx));
      }
      return Array.from(set);
    }, [highlights, compared, swapped, hoveredIdx]);

    const currentNodeId =
      hoveredIdx !== null
        ? String(hoveredIdx)
        : swapped
        ? String(swapped[0])
        : compared
        ? String(compared[0])
        : highlights.length > 0
        ? String(highlights[highlights.length - 1])
        : activeItems.length > 0
        ? '0'
        : null;

    const rootVal = activeItems.length > 0 ? formatValue(activeItems[0]) : null;
    const rulePrefix =
      heapKind === 'Min-heap'
        ? 'In a min-heap a parent must be <= its children'
        : 'In a max-heap a parent must be >= its children';

    const ruleText = (() => {
      if (swapped && items[swapped[0]] !== undefined && items[swapped[1]] !== undefined) {
        return `${rulePrefix}, so swap ${formatValue(items[swapped[0]])} and ${formatValue(items[swapped[1]])}.`;
      }
      if (compared && items[compared[0]] !== undefined && items[compared[1]] !== undefined) {
        return `${rulePrefix}: compare ${formatValue(items[compared[0]])} and ${formatValue(items[compared[1]])}.`;
      }
      if (poppedVal !== null) {
        return `Popped root ${formatValue(poppedVal)}; moved last element to root and sifted down.`;
      }
      return `${rulePrefix}.${rootVal !== null ? ` Root (next to pop) = ${rootVal}.` : ''}`;
    })();

    const hasSortedRegion = activeLen < items.length;

    return (
      <div data-testid="panel-pq" className="space-y-3 w-full">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold uppercase tracking-wider text-[#27272A]">
              {label || 'Priority Queue'}
            </span>
            <span
              data-testid="heap-kind"
              className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-[#6C5CFF]/12 text-[#4C1D95] border border-[#6C5CFF]/30"
            >
              {heapKind}
            </span>
            {rootVal !== null && (
              <span
                data-testid="heap-root-badge"
                className="px-2.5 py-0.5 rounded-full text-sm font-mono font-semibold bg-white text-[#111113] border border-black/15"
              >
                next={rootVal}
              </span>
            )}
            {hasSortedRegion && (
              <span
                data-testid="heap-sorted-badge"
                className="px-2.5 py-0.5 rounded-full text-sm font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300"
              >
                sorted: {items.length - activeLen}
              </span>
            )}
          </div>
        </div>

        {/* 1. Binary Tree Hero */}
        <div data-testid="heap-tree" className="w-full">
          <TreeView
            nodes={nodes}
            currentNodeId={currentNodeId}
            highlights={activeHighlights}
            nodePointers={activeItems.length > 0 ? { root: '0' } : {}}
            label="Heap Tree"
          />
        </div>

        {/* 2. Underlying Array Strip */}
        <div
          data-testid="heap-array"
          className="rounded-2xl bg-[#F7F7F8] border border-black/[0.08] p-4 space-y-2.5 transition-colors duration-200"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold uppercase tracking-wider text-[#3F3F46]">
              Underlying Array (index 0 = root)
            </div>
            {hasSortedRegion && (
              <div className="text-xs font-medium text-emerald-800">
                ✓ Sorted suffix starts at index {activeLen}
              </div>
            )}
          </div>
          {items.length === 0 ? (
            <div className="text-base font-mono text-[#3F3F46] py-2">Heap is empty</div>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
                {items.map((val, idx) => {
                  const isRoot = idx === 0 && idx < activeLen;
                  const isSorted = idx >= activeLen;
                  const isSwapped = swapped !== null && (swapped[0] === idx || swapped[1] === idx);
                  const isCompared = compared !== null && (compared[0] === idx || compared[1] === idx);
                  const isActive = activeHighlights.includes(String(idx));
                  return (
                    <motion.div
                      key={`${idx}-${formatValue(val)}`}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={SPRING_TRANSITION}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="flex flex-col items-center gap-1 cursor-pointer"
                    >
                      {isRoot && (
                        <span className="text-xs font-semibold text-[#4C1D95] px-1.5 rounded bg-[#6C5CFF]/12">
                          root
                        </span>
                      )}
                      {isSorted && (
                        <span className="text-xs font-semibold text-emerald-800 px-1.5 rounded bg-emerald-100">
                          ✓ sorted
                        </span>
                      )}
                      <motion.div
                        data-testid={`heap-array-cell-${idx}`}
                        data-state={
                          isSwapped
                            ? 'swapped'
                            : isCompared
                            ? 'compared'
                            : isSorted
                            ? 'sorted'
                            : isActive
                            ? 'active'
                            : 'default'
                        }
                        initial={false}
                        animate={{
                          scale: isSwapped || isCompared || isActive ? 1.06 : 1,
                          backgroundColor: isSorted
                            ? 'rgba(16, 185, 129, 0.14)'
                            : isSwapped
                            ? 'rgba(245, 158, 11, 0.22)'
                            : isCompared
                            ? 'rgba(60, 200, 255, 0.18)'
                            : isActive
                            ? 'rgba(108, 92, 255, 0.14)'
                            : '#FFFFFF',
                        }}
                        transition={EASE_TRANSITION}
                        className={`min-w-[44px] min-h-[44px] px-2.5 rounded-xl flex items-center justify-center font-mono text-base font-bold transition-colors duration-200 ${
                          isSorted
                            ? 'border-2 border-emerald-600 text-[#064E3B]'
                            : isSwapped
                            ? 'border-[3px] border-[#D97706] text-[#111113]'
                            : isCompared
                            ? 'border-[3px] border-[#0284C7] text-[#111113]'
                            : isActive
                            ? 'border-[3px] border-[#6C5CFF] text-[#111113]'
                            : 'border-2 border-black/[0.12] text-[#111113]'
                        }`}
                      >
                        {formatValue(val)}
                      </motion.div>
                      <span className="font-mono text-sm text-[#3F3F46]">{idx}</span>
                    </motion.div>
                  );
                })}
            </div>
          )}
          <div
            data-testid="heap-caption"
            className="pt-2 border-t border-black/[0.06] text-[15px] font-medium text-[#111113]"
          >
            {ruleText}
          </div>
        </div>
      </div>
    );
  }
);
