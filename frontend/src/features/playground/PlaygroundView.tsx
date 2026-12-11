import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Sidebar } from '../../components/Home/Sidebar.tsx';
import { executeCode } from '../../lib/playground.ts';
import { preflightPlaygroundCode } from './adapters/preflight';
import { adaptExecutionTrace, formatExecutionErrorDetailed } from './adapters/traceAdapter';
import { fetchProblemTrace } from './api/problemTrace';
import { PlaygroundHeader } from './components/PlaygroundHeader';
import { InputPanel } from './components/InputPanel';
import { VisualizationStage } from './components/VisualizationStage';
import { MOCK_CODE_SAMPLES, MOCK_PROBLEM_SAMPLE } from './mockData';
import { SAMPLE_TRACES } from './trace/fixtures';
import { Trace } from './trace/schema';
import { usePlayer } from './trace/usePlayer';
import { normalizeCode } from './utils/normalizeCode';
import { PlaygroundLanguage, PlaygroundMode, StageStatus } from './types';

interface PlaygroundViewProps {
  onGoBack: () => void;
  onGoToLanding?: () => void;
  onLogout?: () => void;
}

export const PlaygroundView: React.FC<PlaygroundViewProps> = ({
  onGoBack,
  onGoToLanding,
  onLogout,
}) => {
  const [mode, setMode] = useState<PlaygroundMode>('problem');
  const [language, setLanguage] = useState<PlaygroundLanguage>('python');
  const [problemStatement, setProblemStatement] = useState('');
  const [code, setCode] = useState('');
  const [sampleInput, setSampleInput] = useState('');
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false);

  const [status, setStatus] = useState<StageStatus>('empty');
  const [errorTitle, setErrorTitle] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const [problemTrace, setProblemTrace] = useState<Trace | null>(null);
  const [codeTrace, setCodeTrace] = useState<Trace | null>(null);
  const [whyReason, setWhyReason] = useState<string | null>(null);
  const [truncationNote, setTruncationNote] = useState<string | null>(null);
  const [codeStdout, setCodeStdout] = useState('');
  const [isAiSimulated, setIsAiSimulated] = useState(false);

  const activeTrace =
    mode === 'problem'
      ? problemTrace ?? SAMPLE_TRACES[0]
      : codeTrace ?? SAMPLE_TRACES[0];

  const player = usePlayer(activeTrace);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleModeChange = (nextMode: PlaygroundMode) => {
    abortRef.current?.abort();
    setMode(nextMode);
    if (status === 'error' || status === 'loading') {
      setStatus('empty');
      setErrorMessage('');
    }
  };

  const handleLoadSample = () => {
    if (mode === 'problem') {
      setProblemStatement(MOCK_PROBLEM_SAMPLE.statement);
      setSampleInput(MOCK_PROBLEM_SAMPLE.sampleInput);
    } else {
      const sample = MOCK_CODE_SAMPLES[language];
      setCode(sample.code);
      setSampleInput(sample.sampleInput);
    }
    if (status === 'error') {
      setStatus('empty');
      setErrorMessage('');
    }
  };

  const handleVisualize = useCallback(async () => {
    abortRef.current?.abort();

    const activeText = mode === 'problem' ? problemStatement.trim() : normalizeCode(code);
    if (!activeText.trim()) {
      setErrorMessage(
        mode === 'problem'
          ? 'Please enter a problem statement or click "Load sample" before visualizing.'
          : 'Please enter or paste your code or click "Load sample" before visualizing.'
      );
      setStatus('error');
      return;
    }

    player.pause();
    setIsEditDrawerOpen(false);
    setErrorTitle(null);
    setErrorMessage('');
    setErrorDetails(null);
    setErrorLine(null);
    setTruncationNote(null);
    setStatus('loading');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (mode === 'problem') {
        const res = await fetchProblemTrace(
          { statement: activeText, sampleInput: sampleInput.trim() },
          controller.signal
        );
        if (controller.signal.aborted) return;

        if (res.status === 'error' || (!res.trace && !(res.trace_steps && res.trace_steps.length > 0))) {
          setErrorTitle('Unable to build walkthrough');
          setErrorMessage(
            "I couldn't turn this problem into a walkthrough yet. Try adding a sample input like nums = [2,7,11,15], target = 9"
          );
          setErrorDetails(res.details ?? res.error ?? null);
          setStatus('error');
          return;
        }

        if (res.trace_steps && res.trace_steps.length > 0 && res.code) {
          const adapted = adaptExecutionTrace(
            res.trace_steps as unknown as Parameters<typeof adaptExecutionTrace>[0],
            res.code,
            res.title || 'Problem Walkthrough',
            sampleInput.trim()
          );
          if (adapted.error) {
            setErrorTitle('Unable to build walkthrough');
            setErrorMessage(
              "I couldn't turn this problem into a walkthrough yet. Try adding a sample input like nums = [2,7,11,15], target = 9"
            );
            setErrorDetails(adapted.error);
            setStatus('error');
            return;
          }
          setProblemTrace(adapted.trace);
        } else if (res.trace) {
          setProblemTrace(res.trace);
        }
        setWhyReason(res.why ?? null);
        player.restart();
        setIsEditDrawerOpen(false);
        setStatus('ready');
        return;
      }

      let codeToRun = activeText;
      if (language === 'python' || language === 'java') {
        const pre = preflightPlaygroundCode(language, activeText, sampleInput.trim());
        if (!pre.ok) {
          setErrorTitle(pre.errorTitle);
          setErrorMessage(pre.errorMessage);
          setErrorDetails(pre.errorDetails ?? null);
          setStatus('error');
          return;
        }
        codeToRun = pre.code;

        const execRes = await executeCode(
          {
            language,
            code: codeToRun,
            custom_input: sampleInput.trim() || undefined,
          },
          controller.signal
        );
        if (controller.signal.aborted) return;

        if (execRes.status !== 'ok') {
          const detailed = formatExecutionErrorDetailed(execRes);
          setErrorTitle(detailed.title);
          setErrorMessage(detailed.message);
          setErrorDetails(detailed.details);
          setErrorLine(detailed.line ?? null);
          setStatus('error');
          return;
        }

        if (execRes.trace_available && execRes.trace_steps && execRes.trace_steps.length > 0) {
          const adapted = adaptExecutionTrace(
            execRes.trace_steps,
            codeToRun,
            `${language === 'python' ? 'Python' : 'Java'} Execution Trace`,
            sampleInput.trim()
          );
          if (adapted.error) {
            setErrorTitle('Trace adaptation failed');
            setErrorMessage(adapted.error);
            setStatus('error');
            return;
          }
          setCodeTrace(adapted.trace);
          setCodeStdout(execRes.stdout || '');
          setIsAiSimulated(false);
          setWhyReason(null);
          setTruncationNote(
            adapted.truncated
              ? `Showing 200 of ${adapted.originalStepCount} steps (sampled key pointer & state changes).`
              : null
          );
          player.restart();
          setIsEditDrawerOpen(false);
          setStatus('ready');
          return;
        }
      }

      const llmRes = await fetchProblemTrace(
        {
          code: activeText,
          language,
          sampleInput: sampleInput.trim(),
        },
        controller.signal
      );
      if (controller.signal.aborted) return;

      if (llmRes.status === 'error' || !llmRes.trace) {
        setErrorTitle('Trace generation failed');
        setErrorMessage(llmRes.error || 'Could not generate a trace for this code.');
        setErrorDetails(llmRes.details ?? null);
        setStatus('error');
        return;
      }

      setCodeTrace(llmRes.trace);
      setCodeStdout('');
      setIsAiSimulated(true);
      setWhyReason(llmRes.why ?? null);
      player.restart();
      setIsEditDrawerOpen(false);
      setStatus('ready');
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to reach the server. Please try again.';
      setErrorMessage(msg);
      setStatus('error');
    }
  }, [mode, language, problemStatement, code, sampleInput, player]);

  const handleResetToEmpty = () => {
    abortRef.current?.abort();
    player.restart();
    setErrorMessage('');
    setTruncationNote(null);
    setStatus('empty');
  };

  const activeCodeLine =
    mode === 'code' && status === 'ready'
      ? player.currentState.codeLine ?? null
      : mode === 'code' && status === 'error'
      ? errorLine
      : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="fixed inset-0 z-30 h-[100dvh] w-screen bg-[#F7F7F8] p-2 flex overflow-hidden select-none">
        <div
          className="relative flex-1 bg-[#ECECEE] rounded-[24px] sm:rounded-[28px] flex overflow-hidden border border-black/[0.04]"
          style={{
            boxShadow: 'inset 0 1px 2px rgba(255, 255, 255, 0.8), 0 12px 36px rgba(0, 0, 0, 0.03)',
          }}
        >
          {/* Single Reusable App Icon Sidebar */}
          <Sidebar
            onNewChat={onGoBack}
            onToggleHistory={onGoBack}
            isHistoryOpen={false}
            onOpenSettings={onGoBack}
            onQuickStarter={() => onGoBack()}
            onLogout={onLogout ?? onGoBack}
            onLogoClick={onGoToLanding ?? onGoBack}
          />

          {/* Main Playground Content */}
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
            {status !== 'ready' && (
              <PlaygroundHeader
                mode={mode}
                status={status}
                onModeChange={handleModeChange}
                onGoBack={onGoBack}
              />
            )}

            <main className="flex-1 min-h-0 flex flex-col overflow-hidden p-3">
              {status === 'empty' ? (
                <div className="flex-1 min-h-0 w-full max-w-4xl mx-auto flex flex-col justify-center overflow-hidden">
                  <InputPanel
                    variant="form"
                    mode={mode}
                    language={language}
                    problemStatement={problemStatement}
                    code={code}
                    sampleInput={sampleInput}
                    activeCodeLine={activeCodeLine}
                    isLoading={false}
                    onLanguageChange={setLanguage}
                    onProblemChange={setProblemStatement}
                    onCodeChange={setCode}
                    onSampleInputChange={setSampleInput}
                    onLoadSample={handleLoadSample}
                    onVisualize={handleVisualize}
                  />
                </div>
              ) : (
                <div className="flex-1 min-h-0 w-full max-w-[1600px] mx-auto overflow-hidden">
                  <VisualizationStage
                    mode={mode}
                    language={language}
                    code={code}
                    status={status}
                    errorTitle={errorTitle}
                    errorMessage={errorMessage}
                    errorDetails={errorDetails}
                    whyReason={whyReason}
                    truncationNote={mode === 'code' ? truncationNote : null}
                    stdout={mode === 'code' ? codeStdout : ''}
                    isAiSimulated={mode === 'code' && isAiSimulated}
                    isInputCollapsed={true}
                    onExpandInput={() => setIsEditDrawerOpen(true)}
                    player={player}
                    onRetry={handleVisualize}
                    onResetToEmpty={handleResetToEmpty}
                  />
                </div>
              )}
            </main>
          </div>

          {/* Right-side Edit Drawer (over stage, no persistent left rail) */}
          <AnimatePresence>
            {isEditDrawerOpen && (
              <motion.div
                key="edit-drawer-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[1px] flex justify-end"
                onClick={() => setIsEditDrawerOpen(false)}
              >
                <motion.div
                  key="edit-drawer-panel"
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  className="w-full max-w-[520px] h-full p-3 bg-[#ECECEE] shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <InputPanel
                    variant="drawer"
                    mode={mode}
                    language={language}
                    problemStatement={problemStatement}
                    code={code}
                    sampleInput={sampleInput}
                    activeCodeLine={activeCodeLine}
                    isLoading={status === 'loading'}
                    onLanguageChange={setLanguage}
                    onProblemChange={setProblemStatement}
                    onCodeChange={setCode}
                    onSampleInputChange={setSampleInput}
                    onLoadSample={handleLoadSample}
                    onClose={() => setIsEditDrawerOpen(false)}
                    onVisualize={handleVisualize}
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
};
