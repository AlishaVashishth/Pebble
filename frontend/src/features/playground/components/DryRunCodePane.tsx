import React, { useEffect, useMemo, useRef } from 'react';
import { normalizeCode } from '../utils/normalizeCode';

interface DryRunCodePaneProps {
  code: string;
  language: string;
  currentLine?: number | null;
  previousLine?: number | null;
}

export const DryRunCodePane: React.FC<DryRunCodePaneProps> = React.memo(
  ({ code, language, currentLine = null, previousLine = null }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const activeRowRef = useRef<HTMLDivElement | null>(null);

    const lines = useMemo(() => {
      const normalized = normalizeCode(code).trimEnd();
      if (!normalized) return [];
      return normalized.split('\n');
    }, [code]);

    useEffect(() => {
      const container = containerRef.current;
      const row = activeRowRef.current;
      if (!container || !row) return;

      const rowTop = row.offsetTop - container.offsetTop;
      const rowBottom = rowTop + row.offsetHeight;
      const viewTop = container.scrollTop;
      const viewBottom = viewTop + container.clientHeight;

      if (rowTop < viewTop + 4 || rowBottom > viewBottom - 4) {
        const targetTop = Math.max(0, rowTop - container.clientHeight / 3);
        if (typeof container.scrollTo === 'function') {
          container.scrollTo({ top: targetTop, behavior: 'smooth' });
        } else {
          container.scrollTop = targetTop;
        }
      }
    }, [currentLine]);

    return (
      <div
        data-testid="code-pane"
        className="rounded-2xl overflow-hidden border border-black/[0.08] bg-[#141416] flex flex-col h-full min-h-[320px] min-w-0"
      >
        <div className="px-3.5 py-2 bg-[#1A1A1E] border-b border-white/[0.06] flex items-center justify-between shrink-0">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#8A8A90]">
            {language || 'code'}
          </span>
          {currentLine && currentLine > 0 && (
            <span
              data-testid="code-current-line-badge"
              className="text-[10px] font-mono font-semibold text-[#3CC8FF] bg-[#3CC8FF]/12 px-2 py-0.5 rounded-md"
            >
              Line {currentLine}
            </span>
          )}
        </div>

        <div
          ref={containerRef}
          data-testid="code-scroll-container"
          className="relative flex-1 overflow-auto py-2.5 font-mono text-[13px] leading-6"
        >
          {lines.length === 0 ? (
            <div className="px-4 py-8 text-xs text-[#71717A] text-center">
              {currentLine
                ? `Tracing step at line ${currentLine}`
                : 'Step-by-step execution trace'}
            </div>
          ) : (
            lines.map((lineText, idx) => {
              const lineNo = idx + 1;
              const isCurrent = currentLine === lineNo;
              const isPrevious = !isCurrent && previousLine === lineNo;

              return (
                <div
                  key={lineNo}
                  ref={isCurrent ? activeRowRef : undefined}
                  data-testid="code-line-row"
                  data-line={lineNo}
                  data-active={isCurrent ? 'true' : 'false'}
                  data-previous={isPrevious ? 'true' : 'false'}
                  className={`flex items-start px-2 transition-colors duration-200 border-l-2 min-w-max ${
                    isCurrent
                      ? 'bg-[#6C5CFF]/25 border-[#3CC8FF] text-white'
                      : isPrevious
                      ? 'bg-[#6C5CFF]/10 border-[#6C5CFF]/45 text-[#E4E4E7]'
                      : 'border-transparent text-[#D4D4D8]'
                  }`}
                >
                  <span
                    className={`w-8 pr-3 text-right select-none shrink-0 text-xs ${
                      isCurrent
                        ? 'text-[#3CC8FF] font-bold'
                        : isPrevious
                        ? 'text-[#A78BFA]'
                        : 'text-[#52525B]'
                    }`}
                  >
                    {lineNo}
                  </span>
                  <span className="whitespace-pre pr-4">{lineText || ' '}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }
);
