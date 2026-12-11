import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Code2, HelpCircle, PanelLeftOpen, RotateCcw } from 'lucide-react';
import { TracePattern } from '../trace/schema';
import { UsePlayerReturn } from '../trace/usePlayer';
import { containsForbiddenDebugText, formatValue } from '../utils/formatValue';
import { normalizeCode } from '../utils/normalizeCode';
import { PlaygroundMode, StageStatus } from '../types';
import { ConsolePanel } from './ConsolePanel';
import { DryRunCodePane } from './DryRunCodePane';
import { NarrationCard } from './NarrationCard';
import { PlaybackBar } from './PlaybackBar';
import { StageRenderer } from './StageRenderer';
import { VariablesStrip } from './VariablesStrip';

interface VisualizationStageProps {
  mode: PlaygroundMode;
  language: string;
  code: string;
  status: StageStatus;
  errorTitle?: string | null;
  errorMessage: string;
  errorDetails?: string | null;
  whyReason: string | null;
  truncationNote: string | null;
  stdout?: string;
  isAiSimulated?: boolean;
  isInputCollapsed?: boolean;
  onExpandInput?: () => void;
  player: UsePlayerReturn;
  onRetry: () => void;
  onResetToEmpty: () => void;
}

const PATTERN_LABELS: Record<TracePattern, string> = {
  array_pointers: 'Two Pointers',
  sliding_window: 'Sliding Window',
  recursion: 'Recursion',
  tree: 'Tree',
  linkedlist: 'Linked List',
  graph: 'Graph',
  queue_bfs: 'BFS Queue',
  dijkstra: 'Dijkstra shortest path',
  matrix: 'Matrix',
  hashmap: 'Hash map lookup',
};

const LOADING_MESSAGES = [
  'Working out the best approach...',
  'Running it step by step...',
  'Building your walkthrough...',
];

const EmptyStageIllustration: React.FC = () => (
  <svg
    width="156"
    height="92"
    viewBox="0 0 156 92"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className="mx-auto"
  >
    <rect x="8" y="16" width="140" height="52" rx="16" fill="#F7F7F8" stroke="#E4E4E7" />
    <rect x="20" y="28" width="24" height="28" rx="8" fill="#FFFFFF" stroke="#6C5CFF" strokeWidth="1.75" />
    <rect x="52" y="28" width="24" height="28" rx="8" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.5" />
    <rect x="84" y="28" width="24" height="28" rx="8" fill="#FFFFFF" stroke="#3CC8FF" strokeWidth="1.75" />
    <rect x="116" y="28" width="20" height="28" rx="8" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.5" />
    <path d="M32 68L32 60" stroke="#6C5CFF" strokeWidth="1.75" strokeLinecap="round" />
    <circle cx="32" cy="72" r="3" fill="#6C5CFF" />
    <path d="M96 68L96 60" stroke="#3CC8FF" strokeWidth="1.75" strokeLinecap="round" />
    <circle cx="96" cy="72" r="3" fill="#3CC8FF" />
  </svg>
);

export const VisualizationStage: React.FC<VisualizationStageProps> = ({
  mode,
  language,
  code,
  status,
  errorTitle = null,
  errorMessage,
  errorDetails = null,
  whyReason,
  truncationNote,
  stdout = '',
  isAiSimulated = false,
  isInputCollapsed = false,
  onExpandInput,
  player,
  onRetry,
  onResetToEmpty,
}) => {
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [showWhy, setShowWhy] = useState(false);
  const [isCodeVisible, setIsCodeVisible] = useState(mode === 'code');
  const [heroZoom, setHeroZoom] = useState<number>(1);
  const [hasForbiddenDomText, setHasForbiddenDomText] = useState(false);
  const stageContainerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setIsCodeVisible(mode === 'code');
  }, [mode]);

  useEffect(() => {
    if (status !== 'loading') {
      setLoadingMsgIdx(0);
      return;
    }
    const id = window.setInterval(() => {
      setLoadingMsgIdx((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 1600);
    return () => window.clearInterval(id);
  }, [status]);

  useEffect(() => {
    setShowWhy(false);
  }, [whyReason, status]);

  const {
    trace,
    validationErrors,
    isInvalid,
    snapshots,
    currentStepIndex,
    totalSteps,
    currentState,
    currentStep,
    isPlaying,
    speed,
    play,
    pause,
    next,
    prev,
    restart,
    seek,
    setSpeed,
  } = player;

  const hasTraceError = status === 'ready' && (isInvalid || totalSteps === 0);
  const effectiveStatus: StageStatus = hasTraceError ? 'error' : status;
  const effectiveErrorTitle = hasTraceError
    ? 'Could not build the walkthrough'
    : errorTitle || 'Unable to visualize yet';
  const effectiveErrorMessage = hasTraceError
    ? validationErrors[0] || 'The generated trace contained no valid steps.'
    : errorMessage;
  const effectiveErrorDetails = hasTraceError
    ? validationErrors.join('\n')
    : errorDetails;

  const previousSnapshot =
    currentStepIndex > 0 ? snapshots[currentStepIndex] ?? null : null;
  const isFinalStep = totalSteps > 0 && currentStepIndex === totalSteps - 1;

  // Dev-only DOM guard: catch any "[object Object]", "$id", "$class", "@hash" reaching the DOM
  useEffect(() => {
    if (!import.meta.env?.DEV || status !== 'ready') {
      setHasForbiddenDomText(false);
      return;
    }
    const el = stageContainerRef.current;
    if (!el) return;
    const text = el.innerText || '';
    const bad = containsForbiddenDebugText(text);
    if (bad) {
      console.error('[Playground] Forbidden raw object text reached the DOM:', text.slice(0, 300));
    }
    setHasForbiddenDomText(bad);
  }, [status, currentStepIndex, currentState]);
  const codeLines = mode === 'code' && code ? normalizeCode(code).split('\n') : [];
  const activeSourceLine =
    currentState.codeLine && currentState.codeLine > 0
      ? codeLines[currentState.codeLine - 1] ?? ''
      : '';

  const patternChipLabel = (() => {
    const structs = Object.values(currentState.structures);
    const hasTreeOrGraph = structs.some(
      (s) => (s.type === 'tree' || s.type === 'graph') && s.id !== 'recursionTree'
    );
    const hasCallStack = structs.some((s) => s.type === 'recursion');
    const hasExplicitStack = structs.some((s) => s.type === 'stack');

    if (trace.pattern === 'recursion') {
      return hasTreeOrGraph ? 'DFS (recursion)' : 'Recursion';
    }
    if (trace.pattern === 'tree' || trace.pattern === 'graph') {
      if (hasCallStack) return 'DFS (recursion)';
      if (hasExplicitStack) return 'DFS (stack)';
    }
    if (trace.pattern === 'queue_bfs') {
      const hasTree = structs.some((s) => s.type === 'tree');
      return hasTree ? 'BFS on a binary tree' : 'BFS on a graph';
    }
    return PATTERN_LABELS[trace.pattern] ?? trace.pattern;
  })();

  return (
    <section
      ref={stageContainerRef}
      aria-label="Visualization stage"
      className="bg-white/95 rounded-2xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.04)] flex flex-col overflow-hidden h-full"
    >
      {/* Stage Body */}
      <div className="flex-1 min-h-0 p-4 flex flex-col overflow-hidden">
        <AnimatePresence mode="wait">
          {effectiveStatus === 'empty' && (
            <motion.div
              key="stage-empty"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="m-auto max-w-md text-center space-y-4"
            >
              <EmptyStageIllustration />
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-[#111113]">
                  Ready to visualize
                </h2>
                <p className="text-xs sm:text-sm text-[#6B6B73] leading-relaxed">
                  {mode === 'problem'
                    ? 'Describe a problem on the left and click Visualize to see a step-by-step dry run.'
                    : 'Paste or write your code on the left and click Visualize to watch each step unfold.'}
                </p>
              </div>
            </motion.div>
          )}

          {effectiveStatus === 'loading' && (
            <motion.div
              key="stage-loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="m-auto w-full max-w-xl space-y-6"
              aria-busy="true"
              aria-label="Loading visualization"
            >
              <div className="flex items-center justify-between">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={loadingMsgIdx}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.2 }}
                    className="text-xs font-medium text-[#6B6B73]"
                  >
                    {LOADING_MESSAGES[loadingMsgIdx]}
                  </motion.span>
                </AnimatePresence>
                <div className="h-5 w-20 rounded-full bg-[#6C5CFF]/15 animate-pulse" />
              </div>
              <div className="p-6 rounded-2xl bg-[#F7F7F8] border border-black/[0.05] flex items-center justify-center gap-3">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="w-12 h-12 rounded-xl bg-white border border-black/[0.06] animate-pulse"
                    style={{ animationDelay: `${i * 75}ms` }}
                  />
                ))}
              </div>
              <div className="space-y-2 p-4 rounded-xl bg-[#F7F7F8] border border-black/[0.05]">
                <div className="h-3 w-3/4 rounded bg-black/[0.06] animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-black/[0.05] animate-pulse" />
              </div>
            </motion.div>
          )}

          {effectiveStatus === 'error' && (
            <motion.div
              key="stage-error"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="m-auto max-w-md w-full rounded-2xl bg-rose-50/70 border border-rose-200/80 p-6 text-center space-y-4"
            >
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[#111113]">
                  {effectiveErrorTitle}
                </h2>
                <p className="text-xs text-[#6B6B73] leading-relaxed">
                  {effectiveErrorMessage}
                </p>
              </div>
              {effectiveErrorDetails && (
                <details className="text-left rounded-xl bg-white/80 border border-rose-200/70 px-3 py-2">
                  <summary className="text-[11px] font-semibold text-[#44444C] cursor-pointer select-none">
                    Details
                  </summary>
                  <pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] text-[#44444C] leading-relaxed">
                    {effectiveErrorDetails}
                  </pre>
                </details>
              )}
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onRetry}
                  data-cursor="button"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6C5CFF] text-white text-xs font-semibold hover:bg-[#5B4CE6] transition-colors duration-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
                {onExpandInput && (
                  <button
                    type="button"
                    onClick={onExpandInput}
                    data-cursor="button"
                    className="px-3.5 py-2 rounded-xl text-xs font-medium bg-white border border-black/[0.08] text-[#111113] hover:bg-black/[0.04] transition-colors duration-200 cursor-pointer"
                  >
                    {mode === 'problem' ? 'Edit problem' : 'Edit code'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onResetToEmpty}
                  data-cursor="button"
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#44444C] hover:bg-black/[0.05] transition-colors duration-200 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          )}

          {effectiveStatus === 'ready' && (
            <motion.div
              key={`stage-ready-${trace.title}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="w-full h-full flex flex-col gap-2.5 min-h-0 overflow-hidden"
            >
              {/* Row 1: Slim 48px Top Bar (single line) */}
              <div className="h-11 shrink-0 flex items-center justify-between gap-2 pb-2 border-b border-black/[0.05]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-md bg-black/[0.05] text-[#44444C] text-[11px] font-semibold uppercase tracking-wide shrink-0">
                    {mode === 'problem' ? 'Problem' : language}
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#111113] shrink-0">
                    Step {currentStepIndex + 1} / {totalSteps}
                  </span>
                  <span data-testid="pattern-chip" className="px-2.5 py-0.5 rounded-full bg-[#6C5CFF]/10 text-[#6C5CFF] text-[11px] font-semibold truncate">
                    {patternChipLabel}
                  </span>
                  {isFinalStep && !trace.incomplete && (
                    <span className="px-2 py-0.5 rounded-full bg-[#3CC8FF]/18 text-[#0369A1] text-[11px] font-semibold shrink-0">
                      Done
                    </span>
                  )}
                  {trace.incomplete && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold shrink-0">
                      Incomplete
                    </span>
                  )}
                  {isAiSimulated && (
                    <span
                      data-testid="ai-simulated-badge"
                      className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-semibold shrink-0"
                    >
                      AI-simulated trace (not real execution)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {import.meta.env?.DEV && hasForbiddenDomText && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-semibold">
                      Raw object text detected
                    </span>
                  )}
                  {truncationNote && (
                    <span className="hidden sm:inline text-[11px] text-[#6B6B73]">
                      {truncationNote}
                    </span>
                  )}
                  {whyReason && (
                    <button
                      type="button"
                      onClick={() => setShowWhy((v) => !v)}
                      data-cursor="button"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F7F8] border border-black/[0.06] text-[#44444C] hover:text-[#111113] text-[11px] font-medium transition-colors duration-200 cursor-pointer"
                    >
                      <HelpCircle className="w-3 h-3 text-[#6C5CFF]" />
                      <span className="hidden sm:inline">Why this visual?</span>
                    </button>
                  )}
                  <div data-testid="zoom-controls" className="inline-flex items-center rounded-full bg-[#F7F7F8] border border-black/[0.08] p-0.5 text-xs font-mono">
                    <button
                      type="button"
                      data-testid="zoom-out"
                      aria-label="Zoom out"
                      onClick={() => setHeroZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                      className="px-2 py-0.5 rounded-full hover:bg-white text-[#27272A] cursor-pointer"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      data-testid="zoom-fit"
                      aria-label="Fit zoom"
                      onClick={() => setHeroZoom(1)}
                      className="px-2 py-0.5 rounded-full hover:bg-white text-[#27272A] cursor-pointer"
                    >
                      Fit
                    </button>
                    <button
                      type="button"
                      data-testid="zoom-in"
                      aria-label="Zoom in"
                      onClick={() => setHeroZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                      className="px-2 py-0.5 rounded-full hover:bg-white text-[#27272A] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  {mode === 'code' && (
                    <button
                      type="button"
                      data-testid="focus-toggle"
                      aria-label="Focus mode"
                      onClick={() => setIsCodeVisible((v) => !v)}
                      data-cursor="button"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F7F7F8] border border-black/[0.07] text-xs font-medium text-[#27272A] hover:text-[#111113] hover:bg-black/[0.05] transition-colors duration-200 cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5 text-[#6C5CFF]" />
                      <span>{isCodeVisible ? 'Focus' : 'Show code'}</span>
                    </button>
                  )}
                  {isInputCollapsed && onExpandInput && (
                    <button
                      type="button"
                      onClick={onExpandInput}
                      data-cursor="button"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F7F7F8] border border-black/[0.07] text-xs font-medium text-[#111113] hover:bg-black/[0.05] transition-colors duration-200 cursor-pointer"
                    >
                      <PanelLeftOpen className="w-3.5 h-3.5 text-[#6C5CFF]" />
                      <span>{mode === 'problem' ? 'Edit problem' : 'Edit code'}</span>
                    </button>
                  )}
                </div>
              </div>

              {showWhy && whyReason && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-xs text-[#44444C] bg-[#F7F7F8] border border-black/[0.06] rounded-xl px-3 py-1.5 shrink-0"
                >
                  {whyReason}
                </motion.p>
              )}

              {import.meta.env?.DEV &&
                typeof window !== 'undefined' &&
                new URLSearchParams(window.location.search).get('debug') === '1' && (
                  <div className="shrink-0 max-h-28 overflow-auto rounded-xl bg-[#111113] text-[#F4F4F5] font-mono text-[10px] px-3 py-2 space-y-1">
                    <div>
                      <strong>Debug IR v2:</strong> pattern={trace.pattern} ({patternChipLabel}) | step={currentStepIndex + 1}/{totalSteps} | structures={Object.keys(currentState.structures).join(', ')}
                    </div>
                    <div>
                      events={JSON.stringify(currentStep?.events ?? [])}
                    </div>
                  </div>
                )}

              {/* Row 2 (flex 1, min-h-0): Collapsible 28% Code+Vars | 72% (or 100%) Visual+Caption */}
              <div
                className={`flex-1 min-h-0 grid grid-cols-1 gap-3 overflow-hidden ${
                  isCodeVisible ? 'lg:grid-cols-[28fr_72fr]' : 'lg:grid-cols-1'
                }`}
              >
                {isCodeVisible && (
                  <div data-testid="code-pane-wrapper" className="flex flex-col gap-2.5 min-h-0 min-w-0 overflow-hidden">
                    <div className="flex-1 min-h-0 overflow-hidden">
                      <DryRunCodePane
                        code={mode === 'code' ? code : ''}
                        language={mode === 'code' ? language : 'trace'}
                        currentLine={currentState.codeLine ?? null}
                        previousLine={previousSnapshot?.codeLine ?? null}
                      />
                    </div>
                    <div className="shrink-0 max-h-[84px] overflow-hidden">
                      <VariablesStrip
                        structures={currentState.structures}
                        changedScalars={currentState.changedScalars}
                        activeSourceLine={activeSourceLine}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2.5 min-h-0 min-w-0 overflow-hidden">
                  {(() => {
                    const initialEntries = trace.structures
                      .filter(
                        (s) =>
                          s.type !== 'recursion' &&
                          s.id !== 'callStack' &&
                          !/^(args|scanner|sc|br|pw|sb|pebble_.*|Solution|Main|sol|System)$/i.test(s.id)
                      )
                      .slice(0, 4)
                      .map((s) => ({
                        id: s.id,
                        val: formatValue(s.initial),
                      }))
                      .filter(
                        (e) =>
                          e.val &&
                          e.val !== '[]' &&
                          e.val !== '{}' &&
                          e.val !== '—' &&
                          !/\b(null|None|undefined|uninitialized)\b/i.test(e.val)
                      );
                    if (initialEntries.length === 0) return null;
                    return (
                      <details
                        data-testid="input-card"
                        open
                        className="shrink-0 rounded-xl bg-[#F7F7F8] border border-black/[0.06] px-3 py-1.5 text-xs"
                      >
                        <summary className="cursor-pointer select-none font-semibold text-[#44444C] text-[11px] uppercase tracking-wider">
                          Input
                        </summary>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                          {initialEntries.map((entry) => (
                            <span
                              key={entry.id}
                              className="px-2 py-0.5 rounded-md bg-white border border-black/[0.06] text-[#111113]"
                            >
                              <span className="text-[#6B6B73]">{entry.id} = </span>
                              <span className="font-semibold">{entry.val}</span>
                            </span>
                          ))}
                        </div>
                      </details>
                    );
                  })()}
                  <div
                    className={`flex-1 min-h-0 rounded-2xl bg-[#F7F7F8]/60 border border-black/[0.05] p-3 flex flex-col items-center justify-center min-w-0 ${
                      heroZoom === 1 ? 'overflow-hidden' : 'overflow-auto'
                    }`}
                  >
                    <div
                      style={{
                        transform: heroZoom === 1 ? undefined : `scale(${heroZoom})`,
                        transformOrigin: 'top center',
                      }}
                      className={`w-full flex flex-col items-center justify-center ${
                        heroZoom === 1 ? 'h-full min-h-0' : ''
                      }`}
                    >
                      <StageRenderer pattern={trace.pattern} state={currentState} />
                    </div>
                  </div>

                  {!isCodeVisible && (
                    <div className="shrink-0 max-h-[84px] overflow-hidden">
                      <VariablesStrip
                        structures={currentState.structures}
                        changedScalars={currentState.changedScalars}
                        activeSourceLine={activeSourceLine}
                      />
                    </div>
                  )}

                  {(() => {
                    const cleanOut = stdout
                      .split(/\r?\n/)
                      .filter((l) => !l.trimStart().startsWith('PEBBLE_TRACE:'))
                      .join('\n')
                      .trim();
                    if (!cleanOut) return null;
                    const outLines = cleanOut.split(/\r?\n/);
                    const PRINT_RE = /\b(System\.out\.print(?:ln|f)?|console\.log|printf|print)\s*\(|\bcout\s*<</;
                    const printSteps: number[] = [];
                    trace.steps.forEach((st, idx) => {
                      const lineStr = st.codeLine && st.codeLine > 0 ? (codeLines[st.codeLine - 1] ?? '') : '';
                      if (PRINT_RE.test(lineStr)) printSteps.push(idx);
                    });
                    let visibleCount = outLines.length;
                    let newlyPrintedIndex: number | null = null;
                    if (!isFinalStep) {
                      if (printSteps.length > 0) {
                        const passedPrints = printSteps.filter((idx) => idx <= currentStepIndex).length;
                        visibleCount = Math.min(
                          outLines.length,
                          Math.ceil((passedPrints / printSteps.length) * outLines.length)
                        );
                        if (printSteps.includes(currentStepIndex) && visibleCount > 0) {
                          newlyPrintedIndex = visibleCount - 1;
                        }
                      } else {
                        visibleCount = 0;
                      }
                    } else if (outLines.length > 0) {
                      newlyPrintedIndex = outLines.length - 1;
                    }
                    return (
                      <ConsolePanel
                        lines={outLines.slice(0, visibleCount)}
                        newlyPrintedIndex={newlyPrintedIndex}
                      />
                    );
                  })()}

                  <NarrationCard
                    stepNumber={currentStepIndex + 1}
                    totalSteps={totalSteps}
                    narration={currentState.narration}
                    sourceLine={activeSourceLine}
                    step={currentStep}
                    state={currentState}
                    prevState={previousSnapshot}
                    pattern={trace.pattern}
                    isFinalStep={isFinalStep}
                    incomplete={trace.incomplete}
                    incompleteReason={trace.incompleteReason}
                    stdout={stdout}
                    onReplay={restart}
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 6. Playback Controls */}
      <PlaybackBar
        currentStepIndex={currentStepIndex}
        totalSteps={totalSteps}
        isPlaying={isPlaying}
        speed={speed}
        disabled={effectiveStatus !== 'ready'}
        onTogglePlay={isPlaying ? pause : play}
        onPrev={prev}
        onNext={next}
        onRestart={restart}
        onSeek={seek}
        onSpeedChange={setSpeed}
      />
    </section>
  );
};
