import React from 'react';
import { motion } from 'motion/react';
import { formatValue } from '../utils/formatValue';
import { EASE_TRANSITION } from './theme';

export interface DistanceTableProps {
  distances: unknown[];
  changedIndices?: number[];
  finalizedNodes?: string[];
  label?: string;
}

export const DistanceTable: React.FC<DistanceTableProps> = React.memo(
  ({ distances, changedIndices = [], finalizedNodes = [], label = 'Distances' }) => {
    return (
      <div className="space-y-1.5 rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-3 w-full">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#44444C]">
            {label}
          </span>
          <span className="text-[10px] font-mono text-[#8A8A90]">node → dist</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {distances.map((dist, idx) => {
            const isChanged = changedIndices.includes(idx);
            const isFinalized = finalizedNodes.includes(String(idx));
            return (
              <motion.div
                key={idx}
                initial={false}
                animate={
                  isChanged
                    ? { scale: [1, 1.07, 1], backgroundColor: ['rgba(108,92,255,0.18)', '#FFFFFF'] }
                    : { scale: 1 }
                }
                transition={EASE_TRANSITION}
                className={`px-2.5 py-1 rounded-xl border font-mono text-xs flex items-center gap-1.5 ${
                  isChanged
                    ? 'border-[#6C5CFF] text-[#111113] shadow-2xs'
                    : isFinalized
                    ? 'border-emerald-500/50 bg-emerald-50 text-emerald-900'
                    : 'border-black/[0.08] bg-white text-[#44444C]'
                }`}
              >
                <span className="text-[#8A8A90]">{idx}:</span>
                <span className="font-semibold">{formatValue(dist)}</span>
              </motion.div>
            );
          })}
        </div>
      </div>
    );
  }
);
