import React, { useEffect } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { PlaybackSpeed } from '../trace/usePlayer';

interface PlaybackBarProps {
  currentStepIndex: number;
  totalSteps: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  disabled?: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRestart: () => void;
  onSeek: (stepIndex: number) => void;
  onSpeedChange: (speed: PlaybackSpeed) => void;
}

const SPEEDS: PlaybackSpeed[] = ['0.5x', '1x', '2x'];

export const PlaybackBar: React.FC<PlaybackBarProps> = ({
  currentStepIndex,
  totalSteps,
  isPlaying,
  speed,
  disabled = false,
  onTogglePlay,
  onPrev,
  onNext,
  onRestart,
  onSeek,
  onSpeedChange,
}) => {
  const hasSteps = totalSteps > 0 && !disabled;
  const canGoPrev = hasSteps && currentStepIndex > 0;
  const canGoNext = hasSteps && currentStepIndex < totalSteps - 1;
  const progress =
    hasSteps && totalSteps > 0 ? ((currentStepIndex + 1) / totalSteps) * 100 : 0;

  useEffect(() => {
    if (!hasSteps) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (canGoNext) onNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (canGoPrev) onPrev();
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasSteps, canGoPrev, canGoNext, onNext, onPrev, onTogglePlay]);

  return (
    <div className="border-t border-black/[0.06] bg-white/90 shrink-0">
      {/* Thin Progress Bar */}
      <div className="relative w-full h-2 flex items-center">
        <div className="w-full h-1 bg-black/[0.06] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#6C5CFF] to-[#3CC8FF] transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
        <input
          type="range"
          aria-label="Step progress"
          min={0}
          max={Math.max(0, totalSteps - 1)}
          value={hasSteps ? currentStepIndex : 0}
          disabled={!hasSteps}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
        />
      </div>

      {/* Controls Row */}
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Restart + Play/Pause */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRestart}
            disabled={!hasSteps}
            data-cursor="button"
            aria-label="Restart"
            title="Restart"
            className="p-2 rounded-xl border border-black/[0.07] bg-white text-[#44444C] hover:text-[#111113] hover:bg-[#F7F7F8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!hasSteps}
            data-cursor="button"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-black/[0.08] bg-white text-[#111113] text-xs font-medium hover:bg-[#F7F7F8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-200 cursor-pointer"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Play</span>
              </>
            )}
          </button>
        </div>

        {/* Center: Prev + Big Primary Next */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrev}
            disabled={!canGoPrev}
            data-cursor="button"
            aria-label="Previous step"
            title="Previous step (Left Arrow)"
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-black/[0.08] bg-white text-[#111113] text-xs font-semibold hover:bg-[#F7F7F8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-200 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!canGoNext}
            data-cursor="button"
            aria-label="Next step"
            title="Next step (Right Arrow)"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#6C5CFF] text-white text-xs sm:text-sm font-semibold hover:bg-[#5B4CE6] shadow-sm active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Speed Dropdown */}
        <div className="relative">
          <select
            aria-label="Playback speed"
            value={speed}
            disabled={!hasSteps}
            onChange={(e) => onSpeedChange(e.target.value as PlaybackSpeed)}
            className="appearance-none bg-[#F7F7F8] hover:bg-black/[0.05] border border-black/[0.07] rounded-xl pl-3 pr-7 py-1.5 font-mono text-xs font-semibold text-[#111113] outline-none focus:border-[#6C5CFF]/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-200 cursor-pointer"
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#6B6B73] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
        </div>
      </div>
    </div>
  );
};
