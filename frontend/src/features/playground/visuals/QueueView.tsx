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
  const isPQ = Boolean(label && /priority/i.test(label));
  return (
    <div data-testid={isPQ ? 'panel-pq' : 'panel-queue'} className="space-y-2 rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm px-1">
        <span className="font-semibold uppercase tracking-wider text-[#27272A]">
          {label || 'Queue (FIFO)'}
        </span>
        <div className="inline-flex items-center gap-3 text-xs font-medium text-[#3F3F46]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6C5CFF]" />
            {isPQ ? 'Next to pop' : 'Next (Front)'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3CC8FF]" />
            Enqueued
          </span>
          <span className="font-mono text-[#3F3F46]">size {items.length}</span>
        </div>
      </div>

      <div className="relative flex items-center gap-2 overflow-x-auto py-1 min-h-[60px]">
        <span className="text-sm font-mono font-semibold uppercase tracking-wider text-[#4C1D95] px-1.5 shrink-0">
          {isPQ ? 'NEXT' : 'FRONT'}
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
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={SPRING_TRANSITION}
                  className={`min-h-[44px] min-w-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 font-mono text-base font-semibold border-2 shrink-0 ${
                    isFront
                      ? 'bg-white border-[3px] border-[#6C5CFF] text-[#111113] shadow-xs'
                      : isHighlighted
                      ? 'bg-[#3CC8FF]/15 border-[#0284C7] text-[#111113]'
                      : 'bg-white border-black/[0.12] text-[#27272A]'
                  }`}
                >
                  {isPQ && isFront && (
                    <span data-testid="pq-next-badge" className="text-xs font-sans font-bold uppercase px-1.5 py-0.5 rounded bg-[#6C5CFF]/15 text-[#4C1D95]">
                      next
                    </span>
                  )}
                  <span>{formatValue(item)}</span>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {items.length === 0 && (
            <span className="text-sm font-mono text-[#52525B] px-2">empty</span>
          )}
        </div>

        <span className="text-sm font-mono font-semibold uppercase tracking-wider text-[#0369A1] px-1.5 shrink-0">
          BACK
        </span>
      </div>
    </div>
  );
});
