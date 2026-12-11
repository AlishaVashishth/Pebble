import React from 'react';
import { motion } from 'motion/react';
import { EASE_TRANSITION, SPRING_TRANSITION } from './theme';

export interface StringViewProps {
  chars: string[];
  pointers?: Record<string, number>;
  window?: [number, number] | null;
  duplicateIndices?: number[];
  highlights?: (string | number)[];
  bestLength?: number | null;
  label?: string;
}

const POINTER_COLORS: Record<string, string> = {
  left: '#6C5CFF',
  l: '#6C5CFF',
  start: '#6C5CFF',
  right: '#3CC8FF',
  r: '#3CC8FF',
  end: '#3CC8FF',
  i: '#6C5CFF',
  j: '#3CC8FF',
};

export const StringView: React.FC<StringViewProps> = React.memo(({
  chars,
  pointers = {},
  window: win = null,
  duplicateIndices = [],
  highlights = [],
  bestLength = null,
  label,
}) => {
  const pointersByIdx = new Map<number, string[]>();
  for (const [name, idx] of Object.entries(pointers)) {
    if (typeof idx === 'number' && idx >= 0 && idx < chars.length) {
      const list = pointersByIdx.get(idx) ?? [];
      list.push(name);
      pointersByIdx.set(idx, list);
    }
  }

  return (
    <div
      data-testid="panel-string"
      className="space-y-2 rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-3.5 w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#44444C]">
          {label || 'String'}
        </span>
        <div className="inline-flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#44444C]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3CC8FF]" />
            In Window
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            Duplicate
          </span>
          {bestLength !== null && (
            <span
              data-testid="best-length-chip"
              className="px-2 py-0.5 rounded-full bg-[#6C5CFF]/12 text-[#6C5CFF] font-mono font-semibold"
            >
              best length so far: {bestLength}
            </span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto py-1 px-1">
        <div className="flex items-start gap-1.5 min-w-max mx-auto justify-center">
          {chars.map((ch, idx) => {
            const inWindow = win !== null && idx >= win[0] && idx <= win[1];
            const isDuplicate = duplicateIndices.includes(idx);
            const isCurrent = highlights.includes(idx);
            const ptrs = pointersByIdx.get(idx) ?? [];
            const cellState = isDuplicate
              ? 'duplicate'
              : isCurrent
              ? 'current'
              : inWindow
              ? 'in-window'
              : 'default';

            return (
              <div key={idx} className="flex flex-col items-center shrink-0 w-10">
                <motion.div
                  data-testid={`string-cell-${idx}`}
                  data-state={cellState}
                  layout
                  animate={isCurrent || isDuplicate ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                  transition={isDuplicate ? SPRING_TRANSITION : EASE_TRANSITION}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono text-sm font-semibold border-2 ${
                    isDuplicate
                      ? 'bg-rose-50 text-rose-700 border-rose-500'
                      : isCurrent
                      ? 'bg-[#6C5CFF] text-white border-[#6C5CFF]'
                      : inWindow
                      ? 'bg-[#3CC8FF]/15 text-[#111113] border-[#3CC8FF]'
                      : 'bg-white text-[#111113] border-black/[0.08]'
                  }`}
                >
                  {ch === ' ' ? '␣' : ch}
                </motion.div>
                <span className="mt-1 font-mono text-[10px] text-[#8A8A90]">{idx}</span>
                {ptrs.length > 0 && (
                  <div className="mt-0.5 flex flex-wrap justify-center gap-0.5">
                    {ptrs.map((p) => (
                      <span
                        key={p}
                        style={{ color: POINTER_COLORS[p.toLowerCase()] ?? '#6C5CFF' }}
                        className="font-mono text-[10px] font-bold leading-none"
                      >
                        ↑{p}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
