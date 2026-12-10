import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { formatValue } from '../utils/formatValue';
import { EASE_TRANSITION, SPRING_TRANSITION } from './theme';

export interface CallStackFrameItem {
  fn: string;
  args?: Record<string, unknown>;
  n?: unknown;
  line?: number;
  depth?: number;
  returnValue?: unknown;
}

export interface CallStackViewProps {
  frames: CallStackFrameItem[];
  returnValue?: unknown;
  label?: string;
}

function formatFrameLabel(frame: CallStackFrameItem): string {
  if (frame.args && Object.keys(frame.args).length > 0) {
    const argStr = Object.entries(frame.args)
      .map(([k, v]) => `${k}=${formatValue(v)}`)
      .join(', ');
    return `${frame.fn}(${argStr})`;
  }
  if (frame.n !== undefined) {
    return `${frame.fn}(${formatValue(frame.n)})`;
  }
  return `${frame.fn}()`;
}

export const CallStackView: React.FC<CallStackViewProps> = React.memo(({
  frames,
  returnValue,
  label,
}) => {
  // Render top-of-stack first so new frames slide in from the top
  const reversed = [...frames].reverse();

  return (
    <div data-testid="panel-callStack" className="space-y-3 min-w-0 overflow-hidden">
      {label && (
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#44444C]">
            {label}
          </span>
          <span className="font-mono text-[11px] text-[#8A8A90]">
            depth {frames.length}
          </span>
        </div>
      )}

      <div className="relative flex flex-col gap-2 min-h-[120px] p-3 rounded-2xl bg-[#F7F7F8] border border-black/[0.06]">
        <AnimatePresence initial={false} mode="popLayout">
          {reversed.length === 0 ? (
            <motion.div
              key="empty-stack"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-xs text-[#8A8A90] text-center py-6 font-mono"
            >
              Call stack is empty
            </motion.div>
          ) : (
            reversed.map((frame, revIdx) => {
              const depthIdx = frames.length - 1 - revIdx;
              const isTop = revIdx === 0;
              const frameReturn = frame.returnValue ?? (isTop ? returnValue : undefined);

              return (
                <motion.div
                  key={`${depthIdx}-${frame.fn}-${String(frame.n ?? '')}`}
                  data-testid={`stack-frame-${depthIdx}`}
                  layout
                  initial={{ opacity: 0, y: -18, scale: 0.97 }}
                  animate={{ opacity: isTop ? 1 : 0.58, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -16, scale: 0.95 }}
                  transition={SPRING_TRANSITION}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border font-mono text-xs ${
                    isTop
                      ? 'bg-white border-[#6C5CFF] text-[#111113] shadow-sm ring-2 ring-[#6C5CFF]/15'
                      : 'bg-white/70 border-black/[0.07] text-[#6B6B73]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isTop ? 'bg-[#6C5CFF]' : 'bg-[#D4D4D8]'
                      }`}
                    />
                    <span className="font-semibold truncate">{formatFrameLabel(frame)}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {typeof frame.line === 'number' && frame.line > 0 && (
                      <span className="text-[10px] text-[#8A8A90]">L{frame.line}</span>
                    )}
                    {frameReturn !== undefined && frameReturn !== null && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={EASE_TRANSITION}
                        className="px-2 py-0.5 rounded-md bg-[#3CC8FF]/18 text-[#0369A1] font-semibold text-[11px]"
                      >
                        returns {formatValue(frameReturn)}
                      </motion.span>
                    )}
                    <span className="text-[10px] text-[#8A8A90]">d{frame.depth ?? depthIdx + 1}</span>
                  </div>
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </div>
    </div>
  );
});
