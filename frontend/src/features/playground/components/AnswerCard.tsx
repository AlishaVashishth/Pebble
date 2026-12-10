import React from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import { StructureRuntimeState, TracePattern } from '../trace/schema';
import { formatValue } from '../utils/formatValue';

interface AnswerCardProps {
  pattern?: TracePattern;
  structures: Record<string, StructureRuntimeState>;
  isFinalStep: boolean;
  incomplete?: boolean;
  incompleteReason?: string;
  onReplay: () => void;
}

export const AnswerCard: React.FC<AnswerCardProps> = React.memo(
  ({ pattern, structures, isFinalStep, incomplete = false, incompleteReason, onReplay }) => {
    const withReturn = Object.values(structures).find(
      (s) => s.returnValue !== undefined
    );
    const distStruct =
      pattern === 'dijkstra'
        ? Object.values(structures).find((s) => s.type === 'array' && /dist/i.test(s.id)) ??
          Object.values(structures).find((s) => s.type === 'array')
        : undefined;

    if (incomplete && isFinalStep) {
      return (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="w-full rounded-2xl bg-amber-50 border border-amber-300/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <div className="text-xs text-amber-900">
              <span className="font-semibold">
                Trace stopped early ({incompleteReason || 'step limit reached'})
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onReplay}
            data-cursor="button"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-amber-300 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-colors duration-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay</span>
          </button>
        </motion.div>
      );
    }

    if (!withReturn && !isFinalStep) return null;

    const distArr = distStruct && Array.isArray(distStruct.value) ? distStruct.value : null;

    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="w-full rounded-2xl bg-[#6C5CFF]/10 border border-[#6C5CFF]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-[#6C5CFF] shrink-0" />
          <div className="text-xs sm:text-sm text-[#111113] flex flex-wrap items-center gap-2 min-w-0">
            {isFinalStep && (
              <span className="px-2 py-0.5 rounded-md bg-[#6C5CFF] text-white text-[10px] font-semibold uppercase tracking-wider shrink-0">
                Done
              </span>
            )}
            {withReturn ? (
              <span className="font-mono">
                <span className="font-semibold text-[#6C5CFF]">Answer: </span>
                <span className="font-bold">{formatValue(withReturn.returnValue)}</span>
              </span>
            ) : distArr && isFinalStep ? (
              <span className="font-mono text-xs truncate">
                <span className="font-semibold text-[#6C5CFF]">Final dist[]: </span>
                <span className="font-bold">[{distArr.map((d) => formatValue(d)).join(', ')}]</span>
                <span className="text-[#44444C] ml-2">
                  ({distArr.map((d, idx) => `0→${idx}: ${formatValue(d)}`).join(', ')})
                </span>
              </span>
            ) : (
              <span className="font-medium text-[#111113]">
                Walkthrough complete
              </span>
            )}
          </div>
        </div>

        {isFinalStep && (
          <button
            type="button"
            onClick={onReplay}
            data-cursor="button"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-[#6C5CFF]/30 text-xs font-semibold text-[#6C5CFF] hover:bg-[#6C5CFF] hover:text-white transition-colors duration-200 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay</span>
          </button>
        )}
      </motion.div>
    );
  }
);
