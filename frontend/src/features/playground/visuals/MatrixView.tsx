import React from 'react';
import { motion } from 'motion/react';
import { EASE_TRANSITION } from './theme';

export interface MatrixBoundaries {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

export interface MatrixViewProps {
  matrix: (string | number)[][];
  currentCell?: [number, number] | null;
  visitedCells?: [number, number][];
  pathCells?: [number, number][];
  highlights?: (string | number)[];
  boundaries?: MatrixBoundaries | null;
  outputItems?: unknown[];
  label?: string;
}

function findVisitOrder(list: [number, number][], r: number, c: number): number {
  const idx = list.findIndex(([row, col]) => row === r && col === c);
  return idx >= 0 ? idx + 1 : -1;
}

function deriveDirection(
  visitedCells: [number, number][],
  currentCell: [number, number] | null
): { arrow: string; text: string } | null {
  const trail = visitedCells.length >= 2 ? visitedCells : [];
  let prev: [number, number] | null = null;
  let curr: [number, number] | null = currentCell;
  if (trail.length >= 2) {
    prev = trail[trail.length - 2];
    curr = trail[trail.length - 1];
  }
  if (!prev || !curr) return null;
  const dr = curr[0] - prev[0];
  const dc = curr[1] - prev[1];
  if (dr === 0 && dc > 0) return { arrow: '→', text: `Move right along row ${curr[0]} (col ${prev[1]} → col ${curr[0] === prev[0] ? curr[1] : curr[1]})` };
  if (dr === 0 && dc < 0) return { arrow: '←', text: `Move left along row ${curr[0]} (col ${prev[1]} → col ${curr[1]})` };
  if (dc === 0 && dr > 0) return { arrow: '↓', text: `Move down along column ${curr[1]} (row ${prev[0]} → row ${curr[0]})` };
  if (dc === 0 && dr < 0) return { arrow: '↑', text: `Move up along column ${curr[1]} (row ${prev[0]} → row ${curr[0]})` };
  return null;
}

function buildMatrixCaption(
  matrix: (string | number)[][],
  currentCell: [number, number] | null,
  visitedCells: [number, number][],
  boundaries: MatrixBoundaries | null | undefined,
  label?: string
): string | null {
  const dir = deriveDirection(visitedCells, currentCell);
  if (currentCell) {
    const [r, c] = currentCell;
    const val = matrix[r]?.[c];
    const isDp = Boolean(label && /dp|memo|table/i.test(label));
    if (isDp) {
      const top = r > 0 ? matrix[r - 1]?.[c] : undefined;
      const left = c > 0 ? matrix[r]?.[c - 1] : undefined;
      if (typeof top === 'number' && typeof left === 'number') {
        return `${label}[${r}][${c}] = ${label}[${r - 1}][${c}] (${top}) + ${label}[${r}][${c - 1}] (${left}) = ${String(val)}`;
      }
      return `${label}[${r}][${c}] = ${String(val)}`;
    }
    if (dir) {
      return `${dir.text}, visiting ${String(val)}.`;
    }
    return `Visiting cell (${r}, ${c}) with value ${String(val)}.`;
  }
  if (boundaries && (boundaries.top !== undefined || boundaries.bottom !== undefined)) {
    return `Active window: rows ${boundaries.top ?? 0}..${boundaries.bottom ?? matrix.length - 1}, cols ${boundaries.left ?? 0}..${boundaries.right ?? (matrix[0]?.length ?? 1) - 1}.`;
  }
  return null;
}

export const MatrixView: React.FC<MatrixViewProps> = React.memo(({
  matrix,
  currentCell = null,
  visitedCells = [],
  pathCells = [],
  highlights = [],
  boundaries = null,
  outputItems = [],
  label,
}) => {
  const numCols = matrix[0]?.length ?? 0;
  const numRows = matrix.length;
  const dir = deriveDirection(visitedCells, currentCell);
  const formulaLine = buildMatrixCaption(matrix, currentCell, visitedCells, boundaries, label);

  const outputSoFar: unknown[] =
    outputItems.length > 0
      ? outputItems
      : visitedCells.map(([r, c]) => matrix[r]?.[c]).filter((v) => v !== undefined);

  const topB = Math.max(0, Math.min(numRows - 1, boundaries?.top ?? 0));
  const bottomB = Math.max(topB, Math.min(numRows - 1, boundaries?.bottom ?? numRows - 1));
  const leftB = Math.max(0, Math.min(numCols - 1, boundaries?.left ?? 0));
  const rightB = Math.max(leftB, Math.min(numCols - 1, boundaries?.right ?? numCols - 1));
  const hasBoundaries = Boolean(
    boundaries &&
      (boundaries.top !== undefined ||
        boundaries.bottom !== undefined ||
        boundaries.left !== undefined ||
        boundaries.right !== undefined)
  );

  const cellSize = 48; // w-12 h-12 (48px >= 44px minimum)
  const cellGap = 8;   // gap-2 / space-y-2
  const stride = cellSize + cellGap;

  return (
    <div data-testid="panel-matrix" className="space-y-3 w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {label && (
          <div className="text-sm font-semibold uppercase tracking-wider text-[#27272A]">
            {label}
          </div>
        )}
        {hasBoundaries && (
          <div className="flex flex-wrap items-center gap-1.5 text-sm font-mono text-[#27272A]">
            {boundaries?.top !== undefined && <span className="px-2 py-0.5 rounded-md bg-white border border-black/15">top={boundaries.top}</span>}
            {boundaries?.bottom !== undefined && <span className="px-2 py-0.5 rounded-md bg-white border border-black/15">bottom={boundaries.bottom}</span>}
            {boundaries?.left !== undefined && <span className="px-2 py-0.5 rounded-md bg-white border border-black/15">left={boundaries.left}</span>}
            {boundaries?.right !== undefined && <span className="px-2 py-0.5 rounded-md bg-white border border-black/15">right={boundaries.right}</span>}
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl bg-[#F7F7F8] border border-black/[0.08] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#27272A]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-white border-[3px] border-[#6C5CFF]" />
            Current {dir ? `(${dir.arrow})` : ''}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-[#3CC8FF]/25 border border-[#0284C7]" />
            Visited (✓ + order)
          </span>
          {hasBoundaries && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#6C5CFF]/12 border-2 border-dashed border-[#6C5CFF]" />
              Active bounds
            </span>
          )}
        </div>

        <div className="inline-block min-w-min">
          {/* Column header labels */}
          <div className="flex items-center gap-2 mb-1.5 pl-8">
            {Array.from({ length: numCols }).map((_, c) => (
              <div
                key={c}
                className="w-12 text-center font-mono text-sm font-medium text-[#3F3F46]"
              >
                {c}
              </div>
            ))}
          </div>

          {/* Matrix rows + Shaded Boundary Frame */}
          <div
            data-testid="matrix-grid"
            data-rows={numRows}
            data-cols={numCols}
            className="relative flex"
          >
            {/* Row header labels */}
            <div className="flex flex-col gap-2 pr-2">
              {matrix.map((_, r) => (
                <div
                  key={r}
                  className="w-6 h-12 flex items-center justify-end font-mono text-sm font-medium text-[#3F3F46]"
                >
                  {r}
                </div>
              ))}
            </div>

            {/* Cells + Boundary Frame overlay */}
            <div className="relative space-y-2">
              {hasBoundaries && numRows > 0 && numCols > 0 && (
                <motion.div
                  data-testid="matrix-boundary-frame"
                  initial={false}
                  animate={{
                    left: leftB * stride - 5,
                    top: topB * stride - 5,
                    width: (rightB - leftB + 1) * cellSize + (rightB - leftB) * cellGap + 10,
                    height: (bottomB - topB + 1) * cellSize + (bottomB - topB) * cellGap + 10,
                  }}
                  transition={EASE_TRANSITION}
                  className="pointer-events-none absolute z-0 rounded-2xl bg-[#6C5CFF]/[0.08] border-2 border-dashed border-[#6C5CFF]/70"
                >
                  <span className="absolute -top-3 left-2 px-1.5 py-0.2 rounded bg-[#6C5CFF] text-white font-mono text-xs font-semibold">
                    [{topB}..{bottomB}, {leftB}..{rightB}]
                  </span>
                </motion.div>
              )}

              {matrix.map((row, r) => (
                <div key={r} className="relative z-10 flex items-center gap-2">
                  {row.map((val, c) => {
                    const isCurrent =
                      currentCell !== null && currentCell[0] === r && currentCell[1] === c;
                    const visitOrder = findVisitOrder(visitedCells, r, c);
                    const isPath =
                      findVisitOrder(pathCells, r, c) > 0 || highlights.includes(`${r},${c}`);
                    const isVisited = visitOrder > 0;
                    const inBounds =
                      !hasBoundaries || (r >= topB && r <= bottomB && c >= leftB && c <= rightB);
                    const cellState = isCurrent
                      ? 'current'
                      : isPath
                      ? 'path'
                      : isVisited
                      ? 'visited'
                      : 'unvisited';

                    return (
                      <motion.div
                        key={`${r}-${c}`}
                        data-testid={`matrix-cell-${r}-${c}`}
                        data-state={cellState}
                        initial={false}
                        animate={{
                          scale: isCurrent ? 1.06 : 1,
                          opacity: inBounds ? 1 : 0.48,
                          backgroundColor: isCurrent
                            ? '#FFFFFF'
                            : isPath
                            ? 'rgba(108, 92, 255, 0.16)'
                            : isVisited
                            ? 'rgba(60, 200, 255, 0.16)'
                            : '#FFFFFF',
                        }}
                        transition={EASE_TRANSITION}
                        className={`relative w-12 h-12 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center font-mono text-base font-bold ${
                          isCurrent
                            ? 'border-[3px] border-[#6C5CFF] text-[#111113] shadow-sm'
                            : isPath
                            ? 'border-2 border-[#6C5CFF]/70 text-[#111113]'
                            : isVisited
                            ? 'border-2 border-[#0284C7]/70 text-[#0C4A6E]'
                            : inBounds && hasBoundaries
                            ? 'border-2 border-dashed border-[#6C5CFF]/40 text-[#111113]'
                            : 'border-2 border-black/[0.12] text-[#27272A]'
                        }`}
                      >
                        <span>{String(val)}</span>
                        {isCurrent && dir && (
                          <span
                            data-testid="matrix-direction-arrow"
                            className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#6C5CFF] text-white text-xs flex items-center justify-center shadow-xs"
                          >
                            {dir.arrow}
                          </span>
                        )}
                        {isVisited && !isCurrent && (
                          <span
                            data-testid={`matrix-visit-order-${r}-${c}`}
                            className="absolute -top-1.5 -right-1.5 px-1 min-w-[18px] h-[18px] rounded-full bg-[#0284C7] text-white text-[11px] font-semibold flex items-center justify-center"
                          >
                            {visitOrder}
                          </span>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {outputSoFar.length > 0 && (
          <div
            data-testid="matrix-output-strip"
            className="pt-2 border-t border-black/[0.06] flex flex-wrap items-center gap-1.5"
          >
            <span className="text-sm font-semibold uppercase tracking-wider text-[#3F3F46] mr-1">
              Output so far:
            </span>
            {outputSoFar.map((item, idx) => (
              <span
                key={idx}
                data-testid={`matrix-output-item-${idx}`}
                className={`px-2.5 py-0.5 rounded-lg font-mono text-base font-semibold border ${
                  idx === outputSoFar.length - 1
                    ? 'bg-[#6C5CFF]/15 border-[#6C5CFF] text-[#111113]'
                    : 'bg-white border-black/[0.08] text-[#27272A]'
                }`}
              >
                {String(item)}
              </span>
            ))}
          </div>
        )}

        {formulaLine && (
          <div
            data-testid="matrix-caption"
            className="pt-2 border-t border-black/[0.06] text-[15px] font-medium text-[#111113]"
          >
            {formulaLine}
          </div>
        )}
      </div>
    </div>
  );
});
