import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { formatValue } from '../utils/formatValue';
import { EASE_TRANSITION } from './theme';

export interface HashMapViewProps {
  entries: Record<string, unknown>;
  activeKey?: string | null;
  foundKey?: string | null;
  highlights?: (string | number)[];
  linkedArrayName?: string;
  arrayLength?: number;
  label?: string;
}

export const HashMapView: React.FC<HashMapViewProps> = React.memo(({
  entries,
  activeKey = null,
  foundKey = null,
  highlights = [],
  linkedArrayName,
  arrayLength = 0,
  label,
}) => {
  const pairs = Object.entries(entries);

  return (
    <div data-testid="panel-hashmap" className="space-y-2 rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-3.5 transition-colors duration-200">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#44444C]">
          {label || 'HashMap'}
        </span>
        <div className="inline-flex items-center gap-3 text-[11px] font-medium text-[#44444C]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6C5CFF]" />
            Lookup
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Found
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D4D4D8]" />
            Stored ({pairs.length})
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-black/[0.06] bg-white overflow-hidden transition-colors duration-200">
        <div className="grid grid-cols-2 px-3.5 py-2 bg-[#F7F7F8] border-b border-black/[0.05] text-[11px] font-semibold uppercase tracking-wider text-[#6B6B73]">
          <span>Key</span>
          <span>Value</span>
        </div>

        <div className="divide-y divide-black/[0.05] max-h-[220px] overflow-y-auto">
          <AnimatePresence initial={false}>
            {pairs.length === 0 ? (
              <div className="px-3.5 py-4 text-xs font-mono text-[#8A8A90] text-center">
                No entries yet
              </div>
            ) : (
              pairs.map(([key, val]) => {
                const isFound = foundKey === key;
                const isFlashing = !isFound && (activeKey === key || highlights.includes(key));
                return (
                  <motion.div
                    key={key}
                    layout
                    initial={{ opacity: 0, y: -10 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      backgroundColor: isFound
                        ? 'rgba(16, 185, 129, 0.12)'
                        : isFlashing
                        ? ['rgba(108, 92, 255, 0.16)', 'rgba(108, 92, 255, 0.06)']
                        : 'rgba(255, 255, 255, 0)',
                    }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={EASE_TRANSITION}
                    className={`grid grid-cols-2 px-3.5 py-2 font-mono text-xs items-center transition-colors duration-200 ${
                      isFound
                        ? 'border-l-2 border-l-emerald-500'
                        : isFlashing
                        ? 'border-l-2 border-l-[#6C5CFF]'
                        : ''
                    }`}
                  >
                    <span className="font-semibold text-[#111113] truncate pr-2">{key}</span>
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span className="text-[#44444C] truncate">{formatValue(val)}</span>
                      {(isFound || isFlashing) &&
                        linkedArrayName &&
                        typeof val === 'number' &&
                        Number.isInteger(val) &&
                        val >= 0 &&
                        val < arrayLength && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                              isFound
                                ? 'bg-emerald-500 text-white'
                                : 'bg-[#6C5CFF]/12 text-[#6C5CFF]'
                            }`}
                          >
                            → {linkedArrayName}[{val}]
                          </span>
                        )}
                    </div>
                  </motion.div>
                );
              })
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
});
