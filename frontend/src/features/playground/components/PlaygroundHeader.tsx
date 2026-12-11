import React from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, Code2, FileText } from 'lucide-react';
import { PlaygroundMode, StageStatus } from '../types';

interface PlaygroundHeaderProps {
  mode: PlaygroundMode;
  status: StageStatus;
  onModeChange: (mode: PlaygroundMode) => void;
  onGoBack: () => void;
}

const MODE_OPTIONS: { id: PlaygroundMode; label: string; icon: React.ReactNode }[] = [
  { id: 'problem', label: 'Problem', icon: <FileText className="w-3.5 h-3.5" /> },
  { id: 'code', label: 'My Code', icon: <Code2 className="w-3.5 h-3.5" /> },
];

export const PlaygroundHeader: React.FC<PlaygroundHeaderProps> = ({
  mode,
  status,
  onModeChange,
  onGoBack,
}) => {
  return (
    <header className="relative z-10 w-full h-14 border-b border-black/[0.06] px-4 sm:px-6 flex items-center justify-between bg-white/70 backdrop-blur-md shrink-0">
      {/* Left: Back + Brand + Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onGoBack}
          data-cursor="button"
          title="Back to chat"
          aria-label="Back to chat"
          className="w-8 h-8 rounded-xl flex items-center justify-center text-[#6B6B73] hover:text-[#111113] hover:bg-black/[0.05] transition-colors duration-200 cursor-pointer shrink-0"
        >
          <ChevronLeft className="w-5 h-5 stroke-[2]" />
        </button>

        <div
          className="w-7 h-6 rounded-[48%_52%_68%_32%_/_42%_44%_56%_58%] p-[2px] shadow-xs shrink-0"
          style={{ background: 'linear-gradient(135deg, #6C5CFF 0%, #3CC8FF 100%)' }}
        >
          <div className="w-full h-full bg-[#121217] rounded-[46%_54%_66%_34%_/_40%_42%_58%_60%] flex items-center justify-center gap-0.5 px-0.5">
            <span className="w-0.5 h-1.5 bg-white rounded-full" />
            <span className="w-0.5 h-1.5 bg-[#3CC8FF] rounded-full" />
          </div>
        </div>

        <h1 className="font-semibold text-sm sm:text-base text-[#111113] tracking-tight truncate">
          Playground
        </h1>
      </div>

      {/* Center: Segmented Mode Toggle */}
      <div
        role="tablist"
        aria-label="Playground mode"
        className="relative flex items-center p-1 bg-black/[0.05] rounded-xl border border-black/[0.04]"
      >
        {MODE_OPTIONS.map((opt) => {
          const active = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onModeChange(opt.id)}
              data-cursor="button"
              className={`relative z-10 flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                active ? 'text-[#111113]' : 'text-[#6B6B73] hover:text-[#111113]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="playground-mode-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 bg-white rounded-lg shadow-xs border border-black/[0.04] -z-10"
                />
              )}
              <span className={active ? 'text-[#6C5CFF]' : 'text-current'}>{opt.icon}</span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Right: Subtle Status Indicator */}
      <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 border border-black/[0.06] text-[11px] font-medium text-[#44444C]">
        <span
          className={`w-1.5 h-1.5 rounded-full transition-colors duration-300 ${
            status === 'loading'
              ? 'bg-[#3CC8FF] animate-pulse'
              : status === 'error'
              ? 'bg-rose-500'
              : status === 'ready'
              ? 'bg-[#6C5CFF]'
              : 'bg-[#8A8A90]/60'
          }`}
        />
        <span>
          {status === 'loading'
            ? 'Preparing…'
            : status === 'error'
            ? 'Attention needed'
            : status === 'ready'
            ? 'Mock preview'
            : 'Ready'}
        </span>
      </div>
    </header>
  );
};
