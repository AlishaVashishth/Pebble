import React, { useMemo } from 'react';
import { ChevronDown, Play, Sparkles, X } from 'lucide-react';
import { PlaygroundLanguage, PlaygroundMode } from '../types';

interface InputPanelProps {
  mode: PlaygroundMode;
  language: PlaygroundLanguage;
  problemStatement: string;
  code: string;
  sampleInput: string;
  activeCodeLine?: number | null;
  isLoading: boolean;
  variant?: 'form' | 'drawer';
  onLanguageChange: (lang: PlaygroundLanguage) => void;
  onProblemChange: (value: string) => void;
  onCodeChange: (value: string) => void;
  onSampleInputChange: (value: string) => void;
  onLoadSample: () => void;
  onClose?: () => void;
  onVisualize: () => void;
}

const LANGUAGES: { value: PlaygroundLanguage; label: string }[] = [
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C++' },
];

export const InputPanel: React.FC<InputPanelProps> = ({
  mode,
  language,
  problemStatement,
  code,
  sampleInput,
  activeCodeLine = null,
  isLoading,
  variant = 'form',
  onLanguageChange,
  onProblemChange,
  onCodeChange,
  onSampleInputChange,
  onLoadSample,
  onClose,
  onVisualize,
}) => {
  const codeLines = useMemo(() => {
    const lines = (code || '').split('\n');
    return lines.length > 0 ? lines : [''];
  }, [code]);

  return (
    <section
      aria-label="Input area"
      className="bg-white/95 rounded-2xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.04)] flex flex-col overflow-hidden h-full"
    >
      {/* Card Header */}
      <div className="px-4 py-3 border-b border-black/[0.05] flex items-center justify-between gap-2 bg-white/70 shrink-0">
        <h2 className="text-sm font-semibold text-[#111113]">
          {mode === 'problem' ? 'Problem' : 'My Code'}
        </h2>

        <div className="flex items-center gap-1.5">
          {mode === 'code' && (
            <div className="relative">
              <select
                aria-label="Programming language"
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as PlaygroundLanguage)}
                className="appearance-none bg-black/[0.04] hover:bg-black/[0.07] border border-black/[0.06] rounded-lg pl-2.5 pr-7 py-1 text-xs font-medium text-[#111113] outline-none focus:border-[#6C5CFF]/50 transition-colors duration-200 cursor-pointer"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.value} value={lang.value}>
                    {lang.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B6B73] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
            </div>
          )}

          <button
            type="button"
            onClick={onLoadSample}
            data-cursor="button"
            className="text-[11px] font-medium text-[#6C5CFF] hover:text-[#5542F6] px-2 py-1 rounded-lg hover:bg-[#6C5CFF]/8 transition-colors duration-200 cursor-pointer"
          >
            Load sample
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              data-cursor="button"
              aria-label="Close drawer"
              title="Close drawer"
              className="p-1.5 rounded-lg text-[#6B6B73] hover:text-[#111113] hover:bg-black/[0.05] transition-colors duration-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Input Area */}
      <div className="flex-1 flex flex-col gap-4 p-4 min-h-0 overflow-y-auto">
        {mode === 'problem' ? (
          <div className="flex-1 flex flex-col gap-2 min-h-[220px]">
            <label htmlFor="problem-statement-input" className="sr-only">
              Problem statement
            </label>
            <textarea
              id="problem-statement-input"
              value={problemStatement}
              onChange={(e) => onProblemChange(e.target.value)}
              placeholder={
                'Paste a LeetCode-style problem statement...\n\nExample: Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.'
              }
              data-cursor="input"
              className="flex-1 w-full min-h-[220px] resize-none rounded-xl bg-[#F7F7F8] border border-black/[0.07] p-4 text-sm text-[#111113] placeholder:text-[#8A8A90] leading-relaxed outline-none focus:bg-white focus:border-[#6C5CFF]/50 focus:ring-2 focus:ring-[#6C5CFF]/10 transition-all duration-200"
            />
          </div>
        ) : (
          <div
            className={`flex-1 flex flex-col rounded-xl overflow-hidden border border-black/[0.08] bg-[#141416] ${
              variant === 'form' ? 'min-h-[360px]' : 'min-h-[260px]'
            }`}
          >
            {/* Minimal dark editor header */}
            <div className="flex items-center justify-between px-3.5 py-2 bg-[#1A1A1E] border-b border-white/[0.06] shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-[#8A8A90] uppercase tracking-wider">
                  {language}
                </span>
                {activeCodeLine && activeCodeLine > 0 && (
                  <span className="text-[10px] font-mono font-semibold text-[#3CC8FF] bg-[#3CC8FF]/12 px-2 py-0.5 rounded-md">
                    Line {activeCodeLine}
                  </span>
                )}
              </div>
            </div>

            {/* Line numbers + styled code textarea */}
            <div className="flex-1 flex overflow-auto py-3 font-mono text-[13px] leading-6">
              <div
                aria-hidden="true"
                className="select-none px-2.5 text-right text-xs text-[#52525B] border-r border-white/[0.06] shrink-0"
              >
                {codeLines.map((_, idx) => {
                  const lineNo = idx + 1;
                  const isActive = activeCodeLine === lineNo;
                  return (
                    <div
                      key={idx}
                      className={`h-6 px-1 rounded transition-colors duration-200 ${
                        isActive ? 'text-[#3CC8FF] font-bold bg-[#3CC8FF]/15' : ''
                      }`}
                    >
                      {lineNo}
                    </div>
                  );
                })}
              </div>
              <div className="relative flex-1">
                {activeCodeLine && activeCodeLine > 0 && (
                  <div
                    aria-hidden="true"
                    className="absolute left-0 right-0 pointer-events-none bg-[#6C5CFF]/20 border-l-2 border-[#3CC8FF] transition-all duration-200"
                    style={{
                      top: `${(activeCodeLine - 1) * 24}px`,
                      height: '24px',
                    }}
                  />
                )}
                <textarea
                  aria-label="Code editor"
                  value={code}
                  onChange={(e) => onCodeChange(e.target.value)}
                  placeholder="Write or paste your code here..."
                  spellCheck={false}
                  data-cursor="input"
                  className="relative z-10 w-full h-full min-h-[200px] resize-none bg-transparent text-[#E2E2E8] placeholder:text-[#6B6B73] px-3 outline-none whitespace-pre overflow-auto"
                />
              </div>
            </div>
          </div>
        )}

        {/* Separate Sample Input Field */}
        <div className="flex flex-col gap-1.5 shrink-0">
          <label
            htmlFor="sample-input-field"
            className="text-xs font-medium text-[#44444C] flex items-center justify-between"
          >
            <span>Sample input</span>
            <span className="text-[11px] text-[#8A8A90] font-normal">Optional</span>
          </label>
          <input
            id="sample-input-field"
            type="text"
            value={sampleInput}
            onChange={(e) => onSampleInputChange(e.target.value)}
            placeholder="e.g. nums = [2, 7, 11, 15], target = 9"
            data-cursor="input"
            className="w-full rounded-xl bg-[#F7F7F8] border border-black/[0.07] px-3.5 py-2.5 font-mono text-xs text-[#111113] placeholder:text-[#8A8A90] outline-none focus:bg-white focus:border-[#6C5CFF]/50 focus:ring-2 focus:ring-[#6C5CFF]/10 transition-all duration-200"
          />
        </div>
      </div>

      {/* Footer Action Bar */}
      <div className="px-4 py-3 border-t border-black/[0.05] bg-white/60 flex items-center justify-between gap-3 shrink-0">
        <span className="text-[11px] text-[#8A8A90]">
          {mode === 'problem' ? 'Generates & traces solution' : 'Traces your execution'}
        </span>

        <button
          type="button"
          onClick={onVisualize}
          disabled={isLoading}
          data-cursor="button"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#6C5CFF] hover:bg-[#5B4CE6] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed shadow-sm transition-all duration-200 cursor-pointer"
        >
          {isLoading ? (
            <>
              <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              <span>Visualizing…</span>
            </>
          ) : (
            <>
              {mode === 'problem' ? (
                <Sparkles className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span>{variant === 'drawer' ? 'Re-visualize' : 'Visualize'}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
};
