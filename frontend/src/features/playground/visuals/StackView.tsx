import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { formatValue } from '../utils/formatValue';
import { SPRING_TRANSITION } from './theme';

export interface StackViewProps {
  items: unknown[];
  highlights?: (string | number)[];
  label?: string;
}

export const StackView: React.FC<StackViewProps> = React.memo(
  ({ items, highlights = [], label }) => {
    const reversed = [...items].reverse();

    return (
      <div data-testid="panel-stack" className="space-y-2 rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-3.5 w-full">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
          <span className="font-semibold uppercase tracking-wider text-[#44444C]">
            {label || 'Stack (LIFO)'}
          </span>
          <div className="inline-flex items-center gap-3 text-[11px] font-medium text-[#44444C]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#6C5CFF]" />
              TOP
            </span>
            <span className="font-mono text-[#8A8A90]">size {items.length}</span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 min-h-[120px] max-h-[220px] overflow-y-auto p-2 rounded-xl bg-white border border-black/[0.05]">
          <AnimatePresence initial={false} mode="popLayout">
            {reversed.length === 0 ? (
              <motion.div
                key="empty-stack"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-xs font-mono text-[#8A8A90] text-center py-6"
              >
                Stack is empty
              </motion.div>
            ) : (
              reversed.map((item, revIdx) => {
                const origIdx = items.length - 1 - revIdx;
                const isTop = revIdx === 0;
                const isHighlighted = highlights.includes(origIdx);
                return (
                  <motion.div
                    key={`${origIdx}-${String(item)}`}
                    data-testid={`stack-item-${origIdx}`}
                    layout
                    initial={{ opacity: 0, y: -14, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -16, scale: 0.94 }}
                    transition={SPRING_TRANSITION}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border-2 font-mono text-xs font-semibold ${
                      isTop
                        ? 'bg-[#6C5CFF]/10 border-[#6C5CFF] text-[#111113]'
                        : isHighlighted
                        ? 'bg-[#3CC8FF]/12 border-[#3CC8FF] text-[#111113]'
                        : 'bg-[#F7F7F8] border-black/[0.07] text-[#44444C]'
                    }`}
                  >
                    <span>{formatValue(item)}</span>
                    {isTop && (
                      <span className="px-1.5 py-0.5 rounded bg-[#6C5CFF] text-white text-[9px] uppercase tracking-wider">
                        TOP
                      </span>
                    )}
                  </motion.div>
                );
              })
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }
);
