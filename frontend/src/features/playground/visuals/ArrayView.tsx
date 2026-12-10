import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { formatValue } from '../utils/formatValue';
import { EASE_TRANSITION, SPRING_TRANSITION } from './theme';

export interface ArrayLegendItem {
  label: string;
  swatchClass: string;
}

export interface ArrayViewProps {
  items: unknown[];
  pointers?: Record<string, number>;
  pointerPosition?: 'top' | 'bottom';
  window?: [number, number] | null;
  highlights?: (string | number)[];
  foundIndices?: number[];
  compared?: [number, number] | null;
  swapped?: [number, number] | null;
  legend?: ArrayLegendItem[];
  subtitle?: React.ReactNode;
  label?: string;
}

const PRIMARY_POINTER_NAMES = new Set(['left', 'l', 'low', 'i', 'start', 'slow', 'first']);

export const ArrayView: React.FC<ArrayViewProps> = React.memo(({
  items,
  pointers = {},
  pointerPosition = 'top',
  window = null,
  highlights = [],
  foundIndices = [],
  compared = null,
  swapped = null,
  legend,
  subtitle,
  label,
}) => {
  const isCompact = items.length > 10;
  const cellWidth = isCompact ? 42 : 54;
  const gap = isCompact ? 6 : 10;
  const stride = cellWidth + gap;

  // Group pointers by index so overlapping pointers stack vertically cleanly
  const pointerLayouts = useMemo(() => {
    const byIndex = new Map<number, string[]>();
    const entries = Object.entries(pointers).filter(
      ([, idx]) => typeof idx === 'number' && idx >= 0 && idx < items.length
    );
    for (const [name, idx] of entries) {
      const list = byIndex.get(idx) ?? [];
      list.push(name);
      byIndex.set(idx, list);
    }

    return entries.map(([name, idx]) => {
      const group = byIndex.get(idx) ?? [name];
      const slot = group.indexOf(name);
      const isPrimary = PRIMARY_POINTER_NAMES.has(name.toLowerCase());
      return { name, idx, slot, isPrimary };
    });
  }, [pointers, items.length]);

  const maxPointerStack = useMemo(() => {
    if (pointerLayouts.length === 0) return 0;
    const counts = new Map<number, number>();
    for (const p of pointerLayouts) {
      counts.set(p.idx, (counts.get(p.idx) ?? 0) + 1);
    }
    return Math.max(1, ...Array.from(counts.values()));
  }, [pointerLayouts]);

  const pointerLaneHeight = maxPointerStack > 0 ? maxPointerStack * 26 + 8 : 0;

  const windowBox = useMemo(() => {
    if (!window || items.length === 0) return null;
    const start = Math.max(0, Math.min(items.length - 1, window[0]));
    const end = Math.max(start, Math.min(items.length - 1, window[1]));
    return {
      start,
      end,
      x: start * stride - 4,
      width: (end - start + 1) * cellWidth + (end - start) * gap + 8,
    };
  }, [window, items.length, stride, cellWidth, gap]);

  const totalWidth = items.length > 0 ? items.length * cellWidth + (items.length - 1) * gap : 0;

  const pointerLane = pointerLaneHeight > 0 && (
    <div className="relative w-full" style={{ height: pointerLaneHeight }}>
      {pointerLayouts.map(({ name, idx, slot, isPrimary }) => (
        <motion.div
          key={name}
          initial={false}
          animate={{
            x: idx * stride + 8,
            y:
              pointerPosition === 'top'
                ? (maxPointerStack - 1 - slot) * 24
                : slot * 24,
          }}
          transition={SPRING_TRANSITION}
          style={{ width: cellWidth }}
          className="absolute top-0 left-0 flex flex-col items-center pointer-events-none"
        >
          {pointerPosition === 'bottom' && (
            <svg width="10" height="8" viewBox="0 0 10 8" className="mb-0.5">
              <path
                d="M5 1L9 7H1L5 1Z"
                fill={isPrimary ? '#6C5CFF' : '#3CC8FF'}
              />
            </svg>
          )}
          <span
            className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-semibold leading-none border shadow-2xs ${
              isPrimary
                ? 'bg-[#6C5CFF] text-white border-[#6C5CFF]'
                : 'bg-[#3CC8FF]/20 text-[#0369A1] border-[#3CC8FF]/50'
            }`}
          >
            {name}
          </span>
          {pointerPosition === 'top' && (
            <svg width="10" height="8" viewBox="0 0 10 8" className="mt-0.5">
              <path
                d="M5 7L1 1H9L5 7Z"
                fill={isPrimary ? '#6C5CFF' : '#3CC8FF'}
              />
            </svg>
          )}
        </motion.div>
      ))}
    </div>
  );

  return (
    <div data-testid="panel-array" className="space-y-2 rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-3.5">
      {(label || (legend && legend.length > 0)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          {label && (
            <span className="text-xs font-semibold uppercase tracking-wider text-[#44444C]">
              {label}
            </span>
          )}
          {legend && legend.length > 0 && (
            <div className="inline-flex items-center gap-3 text-[11px] font-medium text-[#44444C]">
              {legend.slice(0, 3).map((item) => (
                <span key={item.label} className="inline-flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.swatchClass}`} />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="overflow-x-auto py-1 px-1">
        <div className="relative mx-auto" style={{ width: Math.max(totalWidth + 16, 120) }}>
          {pointerPosition === 'top' && pointerLane}

          {/* Cells + Sliding Window Layer */}
          <div className="relative px-2 py-2">
            {windowBox && (
              <motion.div
                initial={false}
                animate={{ x: windowBox.x + 8, width: windowBox.width }}
                transition={SPRING_TRANSITION}
                className="absolute top-1 bottom-1 left-0 rounded-2xl bg-[#3CC8FF]/12 border-2 border-[#3CC8FF] pointer-events-none"
              />
            )}

            <div className="relative flex items-center" style={{ gap }}>
              {items.map((val, idx) => {
                const isFound = foundIndices.includes(idx);
                const isCompared = compared !== null && (compared[0] === idx || compared[1] === idx);
                const isSwapped = swapped !== null && (swapped[0] === idx || swapped[1] === idx);
                const isHighlighted = highlights.includes(idx);

                const cellState = isSwapped
                  ? 'swapped'
                  : isCompared
                  ? 'compared'
                  : isFound
                  ? 'settled'
                  : isHighlighted
                  ? 'current'
                  : 'default';

                return (
                  <div
                    key={idx}
                    className="flex flex-col items-center shrink-0"
                    style={{ width: cellWidth }}
                  >
                    <motion.div
                      data-testid={`array-cell-${idx}`}
                      data-state={cellState}
                      layout
                      animate={
                        isSwapped
                          ? { scale: [1, 1.08, 1], y: [-6, 0] }
                          : isCompared || isFound
                          ? { scale: [1, 1.06, 1] }
                          : { scale: 1, y: 0 }
                      }
                      transition={isSwapped ? SPRING_TRANSITION : EASE_TRANSITION}
                      style={{ width: cellWidth, height: cellWidth }}
                      className={`rounded-xl flex items-center justify-center font-mono font-semibold border-2 transition-colors duration-200 ${
                        isCompact ? 'text-xs' : 'text-sm'
                      } ${
                        isFound
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-500 shadow-sm'
                          : isSwapped
                          ? 'bg-[#6C5CFF] text-white border-[#6C5CFF] shadow-md'
                          : isCompared
                          ? 'bg-[#6C5CFF]/12 text-[#111113] border-[#6C5CFF] shadow-sm'
                          : isHighlighted
                          ? 'bg-[#3CC8FF]/15 text-[#111113] border-[#3CC8FF]'
                          : 'bg-white text-[#111113] border-black/[0.08]'
                      }`}
                    >
                      {formatValue(val)}
                    </motion.div>
                    <span className="mt-1 font-mono text-[10px] text-[#8A8A90]">
                      {idx}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {pointerPosition === 'bottom' && pointerLane}
        </div>
      </div>

      {subtitle && (
        <div className="pt-1 border-t border-black/[0.05] px-1">
          {subtitle}
        </div>
      )}
    </div>
  );
});
