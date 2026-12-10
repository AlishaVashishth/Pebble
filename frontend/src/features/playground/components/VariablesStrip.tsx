import React from 'react';
import { motion } from 'motion/react';
import { isRawObjectRef } from '../structures/serialize';
import { StructureRuntimeState } from '../trace/schema';
import { formatValue } from '../utils/formatValue';
import { EASE_TRANSITION } from '../visuals/theme';

interface VariablesStripProps {
  structures: Record<string, StructureRuntimeState>;
  changedScalars: string[];
}

const INTERNAL_VAR_NAMES = new Set(['_', '__', 'tmp', 'temp', 'idx_tmp', 'it', 'iter']);

export const VariablesStrip: React.FC<VariablesStripProps> = React.memo(
  ({ structures, changedScalars }) => {
    const scalars = Object.values(structures)
      .filter(
        (s) =>
          s.type === 'scalar' &&
          !INTERNAL_VAR_NAMES.has(s.id) &&
          !s.id.startsWith('_') &&
          !isRawObjectRef(s.value)
      )
      .slice(0, 6);

    if (scalars.length === 0) return null;

    return (
      <div
        aria-label="Variables"
        className="w-full flex flex-wrap items-center gap-2"
      >
        {scalars.map((s) => {
          const changed = changedScalars.includes(s.id);
          return (
            <motion.div
              key={s.id}
              initial={false}
              animate={
                changed
                  ? {
                      scale: [1, 1.06, 1],
                      backgroundColor: [
                        'rgba(108, 92, 255, 0.16)',
                        'rgba(108, 92, 255, 0.08)',
                      ],
                    }
                  : { scale: 1, backgroundColor: '#F7F7F8' }
              }
              transition={EASE_TRANSITION}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border font-mono text-xs ${
                changed
                  ? 'border-[#6C5CFF]/60 text-[#111113] shadow-2xs'
                  : 'border-black/[0.06] text-[#44444C]'
              }`}
            >
              <span className="text-[#6B6B73]">{s.id}</span>
              <span className="text-[#8A8A90]">=</span>
              <span className="font-semibold text-[#111113]">
                {formatValue(s.value)}
              </span>
            </motion.div>
          );
        })}
      </div>
    );
  }
);
