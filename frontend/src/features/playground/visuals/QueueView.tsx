import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { formatValue } from '../utils/formatValue';
import { SPRING_TRANSITION } from './theme';

export interface QueueViewProps {
  items: unknown[];
  highlights?: (string | number)[];
  label?: string;
}

export const QueueView: React.FC<QueueViewProps> = React.memo(({
  items,
  highlights = [],
  label,
}) => {
  return (
    <div data-testid={label && /priority/i.test(label) ? 'panel-pq' : 'panel-queue'} className="space-y-2 rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
        <span className="font-semibold uppercase tracking-wider text-[#44444C]">
          {label || 'Queue (FIFO)'}
        </span>
        <div className="inline-flex items-center gap-3 text-[11px] font-medium text-[#44444C]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6C5CFF]" />
            Next (Front)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3CC8FF]" />
            Enqueued
          </span>
          <span className="font-mono text-[#8A8A90]">size {items.length}</span>
        </div>
      </div>

      <div className="relative flex items-center gap-2 overflow-x-auto py-1 min-h-[56px]">
        <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#6C5CFF] px-1.5 shrink-0">
          FRONT
        </span>

        <div className="flex items-center gap-2 flex-1 min-w-0">
          <AnimatePresence initial={false} mode="popLayout">
            {items.map((item, idx) => {
              const isFront = idx === 0;
              const isHighlighted = highlights.includes(idx) || highlights.includes(String(item));
              return (
                <motion.div
                  key={`${String(item)}-${idx}`}
                  data-testid={`queue-item-${idx}`}
                  layout
                  initial={{ opacity: 0, x: 28, scale: 0.92 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -28, scale: 0.9 }}
                  transition={SPRING_TRANSITION}
                  className={`h-11 min-w-[44px] px-3 rounded-xl flex items-center justify-center font-mono text-xs font-semibold border-2 shrink-0 ${
                    isFront
                      ? 'bg-white border-[#6C5CFF] text-[#111113] shadow-xs'
                      : isHighlighted
                      ? 'bg-[#3CC8FF]/15 border-[#3CC8FF] text-[#111113]'
                      : 'bg-white border-black/[0.08] text-[#44444C]'
                  }`}
                >
                  {formatValue(item)}
                </motion.div>
              );
            })}
          </AnimatePresence>

          {items.length === 0 && (
            <span className="text-xs font-mono text-[#8A8A90] px-2">empty</span>
          )}
        </div>

        <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#0369A1] px-1.5 shrink-0">
          BACK
        </span>
      </div>
    </div>
  );
});
