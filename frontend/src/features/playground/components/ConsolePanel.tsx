import React from 'react';
import { Terminal } from 'lucide-react';

interface ConsolePanelProps {
  lines: string[];
  newlyPrintedIndex: number | null;
}

export const ConsolePanel: React.FC<ConsolePanelProps> = React.memo(
  ({ lines, newlyPrintedIndex }) => {
    return (
      <div
        data-testid="panel-console"
        className="shrink-0 rounded-xl bg-[#141416] border border-black/[0.12] px-3 py-2 text-xs font-mono text-[#F4F4F5]"
      >
        <div className="flex items-center justify-between mb-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-sans font-semibold uppercase tracking-wider text-[#A1A1AA]">
            <Terminal className="w-3.5 h-3.5 text-[#3CC8FF]" />
            Console
          </span>
          <span className="text-[11px] text-[#71717A]">
            {lines.length} {lines.length === 1 ? 'line' : 'lines'}
          </span>
        </div>
        {lines.length === 0 ? (
          <div className="text-[#71717A] text-xs py-0.5">(no output yet)</div>
        ) : (
          <div className="max-h-24 overflow-y-auto space-y-0.5">
            {lines.map((line, idx) => {
              const isNew = newlyPrintedIndex === idx;
              return (
                <div
                  key={idx}
                  data-testid={`console-line-${idx}`}
                  data-new={isNew ? 'true' : 'false'}
                  className={`px-2 py-0.5 rounded ${
                    isNew
                      ? 'bg-[#3CC8FF]/20 text-[#FFFFFF] font-semibold border-l-2 border-[#3CC8FF]'
                      : 'text-[#E4E4E7]'
                  }`}
                >
                  {line}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);
