import React from 'react';
import { motion } from 'motion/react';
import { EASE_TRANSITION } from './theme';

export interface MatrixViewProps {
  matrix: (string | number)[][];
  currentCell?: [number, number] | null;
  visitedCells?: [number, number][];
  pathCells?: [number, number][];
  highlights?: (string | number)[];
  label?: string;
}

function hasCoord(list: [number, number][], r: number, c: number): boolean {
  return list.some(([row, col]) => row === r && col === c);
}

function buildDpFormula(
  matrix: (string | number)[][],
  currentCell: [number, number] | null,
  label?: string
): string | null {
  if (!currentCell) return null;
  const [r, c] = currentCell;
  const val = matrix[r]?.[c];
  const isDp = Boolean(label && /dp|memo|table/i.test(label));
  if (!isDp) return `Visiting cell (${r}, ${c})`;

  const top = r > 0 ? matrix[r - 1]?.[c] : undefined;
  const left = c > 0 ? matrix[r]?.[c - 1] : undefined;
  if (typeof top === 'number' && typeof left === 'number') {
    return `${label}[${r}][${c}] = ${label}[${r - 1}][${c}] (${top}) + ${label}[${r}][${c - 1}] (${left}) = ${String(val)}`;
  }
  return `${label}[${r}][${c}] = ${String(val)}`;
}

export const MatrixView: React.FC<MatrixViewProps> = React.memo(({
  matrix,
  currentCell = null,
  visitedCells = [],
  pathCells = [],
  highlights = [],
  label,
}) => {
  const numCols = matrix[0]?.length ?? 0;
  const formulaLine = buildDpFormula(matrix, currentCell, label);

  return (
    <div data-testid="panel-matrix" className="space-y-2">
      {label && (
        <div className="text-xs font-semibold uppercase tracking-wider text-[#44444C]">
          {label}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl bg-[#F7F7F8] border border-black/[0.06] p-4 space-y-3">
        <div className="inline-flex items-center gap-3 text-[11px] font-medium text-[#44444C]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-white border-2 border-[#6C5CFF]" />
            Current
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#3CC8FF]/25 border border-[#3CC8FF]" />
            Visited
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#6C5CFF]/25 border border-[#6C5CFF]" />
            Path
          </span>
        </div>
        <div>
        <div className="inline-block min-w-min">
          {/* Column header labels */}
          <div className="flex items-center gap-1.5 mb-1.5 pl-7">
            {Array.from({ length: numCols }).map((_, c) => (
              <div
                key={c}
                className="w-10 text-center font-mono text-[10px] text-[#8A8A90]"
              >
                {c}
              </div>
            ))}
          </div>

          {/* Matrix rows */}
          <div className="space-y-1.5">
            {matrix.map((row, r) => (
              <div key={r} className="flex items-center gap-1.5">
                <div className="w-5 text-right font-mono text-[10px] text-[#8A8A90] pr-1">
                  {r}
                </div>
                {row.map((val, c) => {
                  const isCurrent =
                    currentCell !== null && currentCell[0] === r && currentCell[1] === c;
                  const isPath =
                    hasCoord(pathCells, r, c) || highlights.includes(`${r},${c}`);
                  const isVisited = hasCoord(visitedCells, r, c);

                  return (
                    <motion.div
                      key={`${r}-${c}`}
                      initial={false}
                      animate={{
                        scale: isCurrent ? 1.06 : 1,
                        backgroundColor: isPath
                          ? 'rgba(108, 92, 255, 0.16)'
                          : isVisited
                          ? 'rgba(60, 200, 255, 0.16)'
                          : '#FFFFFF',
                      }}
                      transition={EASE_TRANSITION}
                      className={`w-10 h-10 rounded-lg flex items-center justify-center font-mono text-xs font-semibold border-2 ${
                        isCurrent
                          ? 'border-[#6C5CFF] text-[#111113] shadow-xs'
                          : isPath
                          ? 'border-[#6C5CFF]/50 text-[#111113]'
                          : isVisited
                          ? 'border-[#3CC8FF]/60 text-[#0369A1]'
                          : 'border-black/[0.08] text-[#44444C]'
                      }`}
                    >
                      {String(val)}
                    </motion.div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        </div>
        {formulaLine && (
          <div className="pt-2 border-t border-black/[0.05] font-mono text-xs text-[#44444C]">
            {formulaLine}
          </div>
        )}
      </div>
    </div>
  );
});
