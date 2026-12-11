import React from 'react';
import { motion } from 'motion/react';
import { isRawObjectRef } from '../structures/serialize';
import { StructureRuntimeState } from '../trace/schema';
import { formatValue } from '../utils/formatValue';
import { EASE_TRANSITION } from '../visuals/theme';

interface VariablesStripProps {
  structures: Record<string, StructureRuntimeState>;
  changedScalars: string[];
  activeSourceLine?: string;
}

const INTERNAL_VAR_NAMES = new Set(['_', '__', 'tmp', 'temp', 'idx_tmp', 'it', 'iter']);
const WRAPPER_VAR_RE = /^(args|scanner|sc|br|pw|sb|pebble_.*|Solution|Main|sol|System)$/i;
const STRUCTURE_POINTER_RE = /^(prev|curr|current|head|tail|next|left|right|node|root|parent|slow|fast|ptr)$/i;

function isUsedOnLine(varName: string, line: string): boolean {
  if (!line) return false;
  const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`).test(line);
}

export const VariablesStrip: React.FC<VariablesStripProps> = React.memo(
  ({ structures, changedScalars, activeSourceLine = '' }) => {
    const hasLinkedList = Object.values(structures).some((s) => s.type === 'linkedlist');

    const scalars = Object.values(structures)
      .filter((s) => {
        if (s.type !== 'scalar') return false;
        if (
          INTERNAL_VAR_NAMES.has(s.id) ||
          s.id.startsWith('_') ||
          WRAPPER_VAR_RE.test(s.id) ||
          isRawObjectRef(s.value)
        ) {
          return false;
        }
        if (typeof s.value === 'string' && /uninitialized|not set yet|<uninit/i.test(s.value)) {
          return false;
        }
        const formatted = formatValue(s.value);
        const isNullish =
          s.value === null ||
          s.value === undefined ||
          /^(null|None|undefined|—)$/i.test(formatted) ||
          /\b(null|None|undefined)\b/i.test(formatted);
        if (!isNullish) return true;
        if (hasLinkedList && STRUCTURE_POINTER_RE.test(s.id)) return true;
        return false;
      })
      .sort((a, b) => {
        const aChanged = Number(changedScalars.includes(a.id));
        const bChanged = Number(changedScalars.includes(b.id));
        if (aChanged !== bChanged) return bChanged - aChanged;
        const aUsed = Number(isUsedOnLine(a.id, activeSourceLine));
        const bUsed = Number(isUsedOnLine(b.id, activeSourceLine));
        return bUsed - aUsed;
      })
      .slice(0, 6);

    if (scalars.length === 0) return null;

    return (
      <div
        data-testid="variables-strip"
        aria-label="Variables"
        className="w-full flex flex-wrap items-center gap-2"
      >
        {scalars.map((s) => {
          const changed = changedScalars.includes(s.id);
          return (
            <motion.div
              key={s.id}
              data-testid={`var-${s.id}`}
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
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border font-mono ${
                changed
                  ? 'border-[#6C5CFF]/70 text-[#111113] shadow-2xs ring-1 ring-[#6C5CFF]/25'
                  : 'border-black/[0.08] text-[#27272A]'
              }`}
            >
              <span className="text-sm font-medium text-[#3F3F46]">{s.id}</span>
              <span className="text-sm text-[#52525B]">=</span>
              <span className="text-base font-bold text-[#111113]">
                {s.value === null || s.value === undefined ? '∅' : formatValue(s.value)}
              </span>
            </motion.div>
          );
        })}
      </div>
    );
  }
);
