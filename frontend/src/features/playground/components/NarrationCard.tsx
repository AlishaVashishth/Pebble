import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import { buildLineAwareCaption, buildTeachingCaption } from '../trace/captions';
import { TracePattern, TraceState, TraceStep } from '../trace/schema';
import { formatValue } from '../utils/formatValue';

interface NarrationCardProps {
  stepNumber: number;
  totalSteps: number;
  narration: string;
  sourceLine?: string;
  step: TraceStep | null;
  state: TraceState;
  prevState?: TraceState | null;
  pattern?: TracePattern;
  isFinalStep?: boolean;
  incomplete?: boolean;
  incompleteReason?: string;
  stdout?: string;
  onReplay?: () => void;
}

function formatAnswerNicely(val: unknown): string {
  if (val === true) return 'True';
  if (val === false) return 'False';
  if (typeof val === 'string') {
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      return val;
    }
    if (/^(\[.*\]|\{.*\}|-?\d+(\.\d+)?|True|False|true|false|null|None)$/.test(val.trim())) {
      return val.trim();
    }
    return `"${val}"`;
  }
  if (Array.isArray(val)) {
    return `[${val.map((x) => formatValue(x)).join(', ')}]`;
  }
  if (val && typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>);
    return entries.map(([k, v]) => `${k}: ${formatValue(v)}`).join(', ');
  }
  return formatValue(val);
}

export const NarrationCard: React.FC<NarrationCardProps> = ({
  stepNumber,
  narration,
  sourceLine = '',
  step,
  state,
  prevState = null,
  pattern,
  isFinalStep = false,
  incomplete = false,
  incompleteReason,
  stdout = '',
  onReplay,
}) => {
  const { doing, why, result } = useMemo(
    () =>
      sourceLine.trim()
        ? buildLineAwareCaption(sourceLine, step?.events ?? [], state, prevState)
        : buildTeachingCaption(step, state, prevState),
    [sourceLine, step, state, prevState]
  );

  const withReturn = Object.values(state.structures).find(
    (s) => s.returnValue !== undefined
  );
  const resultVar = Object.values(state.structures).find(
    (s) =>
      s.type === 'scalar' &&
      /^(result|ans|answer|res|best|max.*|count|output|head|newHead)$/i.test(s.id) &&
      s.value !== undefined &&
      s.value !== null
  );
  const linkedListStruct = Object.values(state.structures).find(
    (s) => s.type === 'linkedlist' && Array.isArray(s.value) && s.value.length > 0
  );
  const distStruct =
    pattern === 'dijkstra'
      ? Object.values(state.structures).find((s) => s.type === 'array' && /dist/i.test(s.id)) ??
        Object.values(state.structures).find((s) => s.type === 'array')
      : undefined;
  const distArr = distStruct && Array.isArray(distStruct.value) ? distStruct.value : null;
  const traversalStruct = Object.values(state.structures).find(
    (s) => (s.type === 'tree' || s.type === 'graph') && s.visitedNodes.length > 0
  );
  const cleanStdout = stdout
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith('PEBBLE_TRACE:'))
    .join('\n')
    .trim();

  const borderAccent =
    isFinalStep && incomplete
      ? 'border-amber-300/80 border-l-amber-500 bg-amber-50/90'
      : isFinalStep
      ? 'border-[#6C5CFF]/50 border-l-[#6C5CFF] bg-gradient-to-r from-[#6C5CFF]/15 via-[#6C5CFF]/10 to-[#3CC8FF]/15 shadow-[0_0_20px_rgba(108,92,255,0.14)]'
      : 'border-black/[0.06] border-l-[#6C5CFF] bg-[#F7F7F8]';

  // Derive formatted final answer string & plain-English sentence
  const { answerLabel, answerText, answerSentence } = useMemo(() => {
    if (withReturn) {
      const formatted = formatAnswerNicely(withReturn.returnValue);
      return {
        answerLabel: 'Answer',
        answerText: formatted,
        answerSentence: 'The function returned ',
      };
    }
    if (cleanStdout) {
      return {
        answerLabel: 'Output',
        answerText: cleanStdout,
        answerSentence: 'The program printed ',
      };
    }
    if (distArr) {
      const formatted = `[${distArr.map((d) => formatValue(d)).join(', ')}]`;
      return {
        answerLabel: 'Answer',
        answerText: formatted,
        answerSentence: 'Final shortest distances from source: ',
      };
    }
    if (resultVar) {
      const formatted = formatAnswerNicely(resultVar.value);
      return {
        answerLabel: 'Answer',
        answerText: formatted,
        answerSentence: `Final ${resultVar.id} is `,
      };
    }
    if (linkedListStruct && Array.isArray(linkedListStruct.value)) {
      const nodes = linkedListStruct.value as Array<{ val: unknown }>;
      const formatted = `${nodes.map((n) => String(n.val)).join(' → ')} → null`;
      return {
        answerLabel: 'Answer',
        answerText: formatted,
        answerSentence: 'The resulting linked list is ',
      };
    }
    if (traversalStruct) {
      const formatted = traversalStruct.visitedNodes.join(' → ');
      return {
        answerLabel: 'Answer',
        answerText: formatted,
        answerSentence: 'Traversal visit order: ',
      };
    }
    return {
      answerLabel: 'Output',
      answerText: 'Program finished (no output)',
      answerSentence: 'Execution status: ',
    };
  }, [withReturn, cleanStdout, distArr, resultVar, linkedListStruct, traversalStruct]);

  return (
    <div
      aria-live="polite"
      data-testid={isFinalStep ? (incomplete ? 'stopped-early-banner' : 'output-card') : 'narration-card'}
      className={`w-full min-h-[140px] max-h-[176px] shrink-0 overflow-hidden rounded-2xl border border-l-4 px-4 py-2.5 flex flex-col justify-center ${borderAccent}`}
    >
      {isFinalStep ? (
        <motion.div
          key={`final-${stepNumber}-${incomplete ? 'inc' : 'done'}`}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="flex items-center justify-between gap-3 min-w-0"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {incomplete ? (
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-[#6C5CFF] shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 text-xs leading-snug min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-[#6C5CFF] text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
                  {incomplete ? 'Stopped Early' : answerLabel}
                </span>
                {!incomplete && (
                  <span className="text-sm sm:text-base font-bold text-[#111113] truncate font-mono">
                    {answerText}
                  </span>
                )}
              </div>

              {incomplete ? (
                <div className="text-[15px] font-medium text-amber-900">
                  Trace stopped early ({incompleteReason || 'step limit reached'}). Partial trace only.
                </div>
              ) : (
                <div className="text-[15px] text-[#111113] line-clamp-2">
                  {answerSentence}
                  <mark
                    data-testid="answer-mark"
                    className="px-1.5 py-0.5 rounded bg-[#6C5CFF]/20 text-[#3B2FD9] font-mono font-bold"
                  >
                    {answerText}
                  </mark>
                  .
                </div>
              )}

              {!incomplete && cleanStdout && cleanStdout !== answerText && (
                <pre className="mt-1 px-2 py-1 rounded bg-[#141416] text-[#3CC8FF] font-mono text-[11px] truncate max-w-full">
                  stdout: {cleanStdout}
                </pre>
              )}
            </div>
          </div>

          {onReplay && (
            <button
              type="button"
              onClick={onReplay}
              data-cursor="button"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#6C5CFF]/30 text-xs font-semibold text-[#6C5CFF] hover:bg-[#6C5CFF] hover:text-white transition-colors duration-200 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Replay</span>
            </button>
          )}
        </motion.div>
      ) : (
        <div className="space-y-1 text-[15px] leading-snug">
          <div className="flex items-baseline gap-2">
            <span className="font-semibold text-[#4C1D95] w-14 shrink-0">Doing:</span>
            <span className="text-[#111113] font-medium line-clamp-2">{doing}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-semibold text-[#27272A] w-14 shrink-0">Why:</span>
            <span className="text-[#27272A] line-clamp-2">{why}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-semibold text-[#3F3F46] w-14 shrink-0">Result:</span>
            <span className="text-[#3F3F46] line-clamp-1">{result}</span>
          </div>
          {cleanStdout && (
            <div className="flex items-center gap-2 pt-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6C5CFF]">
                Output so far:
              </span>
              <span className="px-1.5 py-0.5 rounded bg-white border border-black/[0.08] font-mono text-[11px] text-[#111113] truncate">
                {cleanStdout}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
