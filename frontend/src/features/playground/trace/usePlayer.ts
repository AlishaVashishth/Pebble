import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildSnapshots } from './engine';
import { Trace, TraceState, TraceStep } from './schema';
import { EMPTY_INVALID_TRACE, validateTrace } from './validator';

export type PlaybackSpeed = '0.5x' | '1x' | '2x';

const SPEED_TO_MS: Record<PlaybackSpeed, number> = {
  '0.5x': 1600,
  '1x': 900,
  '2x': 450,
};

export interface UsePlayerReturn {
  trace: Trace;
  validationErrors: string[];
  isInvalid: boolean;
  snapshots: TraceState[];
  currentStepIndex: number;
  totalSteps: number;
  currentState: TraceState;
  currentStep: TraceStep | null;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  progress: number;
  play: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  restart: () => void;
  seek: (stepIndex: number) => void;
  setSpeed: (speed: PlaybackSpeed) => void;
}

export function usePlayer(rawTrace: Trace | unknown): UsePlayerReturn {
  const { trace, validationErrors, isInvalid } = useMemo(() => {
    const result = validateTrace(rawTrace);
    if (result.valid) {
      return { trace: result.trace, validationErrors: [] as string[], isInvalid: false };
    }
    console.error('[Playground] Invalid trace:', result.errors);
    return {
      trace: EMPTY_INVALID_TRACE,
      validationErrors: result.errors,
      isInvalid: true,
    };
  }, [rawTrace]);

  const snapshots = useMemo(() => buildSnapshots(trace), [trace]);
  const totalSteps = trace.steps.length;

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>('1x');

  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Reset playback cleanly when the trace changes
  useEffect(() => {
    clearTimer();
    setIsPlaying(false);
    setCurrentStepIndex(0);
  }, [trace, clearTimer]);

  const pause = useCallback(() => {
    clearTimer();
    setIsPlaying(false);
  }, [clearTimer]);

  const next = useCallback(() => {
    setCurrentStepIndex((prevIdx) => {
      if (prevIdx < totalSteps - 1) {
        return prevIdx + 1;
      }
      pause();
      return prevIdx;
    });
  }, [totalSteps, pause]);

  const prev = useCallback(() => {
    setCurrentStepIndex((prevIdx) => Math.max(0, prevIdx - 1));
  }, []);

  const restart = useCallback(() => {
    clearTimer();
    setIsPlaying(false);
    setCurrentStepIndex(0);
  }, [clearTimer]);

  const seek = useCallback(
    (stepIndex: number) => {
      if (totalSteps === 0) return;
      const clamped = Math.max(0, Math.min(totalSteps - 1, Math.round(stepIndex)));
      setCurrentStepIndex(clamped);
    },
    [totalSteps]
  );

  const play = useCallback(() => {
    if (totalSteps === 0) return;
    setCurrentStepIndex((prevIdx) => (prevIdx >= totalSteps - 1 ? 0 : prevIdx));
    setIsPlaying(true);
  }, [totalSteps]);

  useEffect(() => {
    if (!isPlaying || totalSteps === 0) {
      clearTimer();
      return;
    }

    const intervalMs = SPEED_TO_MS[speed];
    timerRef.current = window.setInterval(() => {
      setCurrentStepIndex((prevIdx) => {
        if (prevIdx < totalSteps - 1) {
          return prevIdx + 1;
        }
        setIsPlaying(false);
        return prevIdx;
      });
    }, intervalMs);

    return clearTimer;
  }, [isPlaying, speed, totalSteps, clearTimer]);

  // snapshots[0] is initial state; snapshots[i + 1] is state after step i
  const snapshotIdx = totalSteps > 0 ? Math.min(currentStepIndex + 1, snapshots.length - 1) : 0;
  const currentState = snapshots[snapshotIdx];
  const currentStep = totalSteps > 0 ? trace.steps[currentStepIndex] ?? null : null;
  const progress = totalSteps > 0 ? ((currentStepIndex + 1) / totalSteps) * 100 : 0;

  return {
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
    progress,
    play,
    pause,
    next,
    prev,
    restart,
    seek,
    setSpeed,
  };
}
