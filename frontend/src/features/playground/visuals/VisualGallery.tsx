import React, { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { adaptExecutionTrace } from '../adapters/traceAdapter';
import { VisualizationStage } from '../components/VisualizationStage';
import { SAMPLE_TRACES } from '../trace/fixtures';
import { Trace } from '../trace/schema';
import { usePlayer } from '../trace/usePlayer';
import { PlaygroundLanguage, PlaygroundMode } from '../types';
import {
  ArrayView,
  CallStackView,
  GraphView,
  HashMapView,
  MatrixView,
  QueueView,
  StringView,
  TreeView,
  VisualLegend,
} from './index';

interface VisualGalleryProps {
  onGoBack?: () => void;
}

interface QaStageWrapperProps {
  trace: Trace;
  code: string;
  language: PlaygroundLanguage;
  mode: PlaygroundMode;
  stdout?: string;
  onSeekReady: (seekFn: (idx: number) => void) => void;
}

const QaStageWrapper: React.FC<QaStageWrapperProps> = ({
  trace,
  code,
  language,
  mode,
  stdout = '',
  onSeekReady,
}) => {
  const player = usePlayer(trace);
  const playerRef = React.useRef(player);
  playerRef.current = player;

  useEffect(() => {
    onSeekReady((idx: number) => playerRef.current.seek(idx));
  }, [onSeekReady]);

  return (
    <VisualizationStage
      mode={mode}
      language={language}
      code={code}
      status="ready"
      errorMessage=""
      whyReason={null}
      truncationNote={null}
      stdout={stdout}
      player={player}
      onRetry={() => {}}
      onResetToEmpty={() => {}}
    />
  );
};

export const VisualGallery: React.FC<VisualGalleryProps> = ({ onGoBack }) => {
  const isQaMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('qa') === '1';

  const [qaState, setQaState] = useState<{
    key: number;
    id: string;
    trace: Trace;
    code: string;
    language: PlaygroundLanguage;
    mode: PlaygroundMode;
    stdout?: string;
  }>({
    key: 0,
    id: 'init',
    trace: SAMPLE_TRACES[0],
    code: '',
    language: 'python',
    mode: 'code',
    stdout: '',
  });

  const handleSeekReady = React.useCallback((seekFn: (idx: number) => void) => {
    (window as unknown as Record<string, unknown>).__PEBBLE_SEEK_QA__ = seekFn;
  }, []);

  useEffect(() => {
    if (!isQaMode) return;
    (window as unknown as Record<string, unknown>).__PEBBLE_LOAD_QA__ = (payload: {
      id?: string;
      trace_steps: Parameters<typeof adaptExecutionTrace>[0];
      code: string;
      language: PlaygroundLanguage;
      mode?: PlaygroundMode;
      title?: string;
      sampleInput?: string;
      stdout?: string;
    }) => {
      const adapted = adaptExecutionTrace(
        payload.trace_steps,
        payload.code,
        payload.title || 'QA Trace',
        payload.sampleInput || ''
      );
      setQaState((prev) => ({
        key: prev.key + 1,
        id: payload.id || payload.title || String(prev.key + 1),
        trace: adapted.trace,
        code: payload.code,
        language: payload.language,
        mode: payload.mode ?? 'code',
        stdout: payload.stdout || '',
      }));
      return adapted.trace.steps.length;
    };
    return () => {
      delete (window as unknown as Record<string, unknown>).__PEBBLE_LOAD_QA__;
      delete (window as unknown as Record<string, unknown>).__PEBBLE_SEEK_QA__;
    };
  }, [isQaMode]);

  // Interactive sample states for quick manual testing
  const [arrStep, setArrStep] = useState(0);
  const [stackDepth, setStackDepth] = useState(3);
  const [queueItems, setQueueItems] = useState<string[]>(['A', 'B', 'C']);
  const [treeStep, setTreeStep] = useState(2);
  const [graphStep, setGraphStep] = useState(1);
  const [matrixStep, setMatrixStep] = useState(1);
  const [mapState, setMapState] = useState<{
    entries: Record<string, number>;
    activeKey: string | null;
  }>({
    entries: { '2': 0, '7': 1, '11': 2 },
    activeKey: '7',
  });

  const arrayConfigs: Array<{
    items: number[];
    pointers: Record<string, number>;
    window: [number, number];
    compared: [number, number] | null;
    swapped: [number, number] | null;
  }> = [
    {
      items: [2, 3, 1, 5, 4, 8],
      pointers: { L: 0, R: 5 },
      window: [0, 2],
      compared: [0, 5],
      swapped: null,
    },
    {
      items: [2, 3, 1, 5, 4, 8],
      pointers: { L: 1, R: 4, mid: 2 },
      window: [1, 4],
      compared: null,
      swapped: [2, 3],
    },
    {
      items: [2, 3, 5, 1, 4, 8],
      pointers: { L: 2, R: 2 },
      window: [2, 3],
      compared: [2, 3],
      swapped: null,
    },
  ];
  const currentArr = arrayConfigs[arrStep % arrayConfigs.length];

  const allFrames = [
    { fn: 'fact', n: 4 },
    { fn: 'fact', n: 3 },
    { fn: 'fact', n: 2 },
    { fn: 'fact', n: 1, returnValue: 1 },
  ];

  const treeNodes = [
    { id: '1', val: 10, leftId: '2', rightId: '3' },
    { id: '2', val: 5, leftId: '4', rightId: '5' },
    { id: '3', val: 15, leftId: null, rightId: '6' },
    { id: '4', val: 2 },
    { id: '5', val: 7 },
    { id: '6', val: 20 },
  ];
  const treeOrder = ['1', '2', '4', '5', '3', '6'];
  const visitedTree = treeOrder.slice(0, treeStep);
  const currentTreeNode = treeOrder[Math.max(0, treeStep - 1)] ?? null;

  const graphNodes = [
    { id: 'A' },
    { id: 'B' },
    { id: 'C' },
    { id: 'D' },
    { id: 'E' },
  ];
  const graphEdges = [
    { from: 'A', to: 'B' },
    { from: 'A', to: 'C' },
    { from: 'B', to: 'D' },
    { from: 'C', to: 'E' },
    { from: 'D', to: 'E' },
  ];
  const graphConfigs = [
    { finalized: [] as string[], visited: ['A'], queued: ['B', 'C'], current: 'A', edges: ['A->B'] },
    { finalized: ['A'], visited: ['C'], queued: ['D'], current: 'B', edges: ['A->B', 'B->D'] },
    { finalized: ['A', 'B'], visited: ['C', 'D'], queued: ['E'], current: 'D', edges: ['A->B', 'B->D', 'D->E'] },
  ];
  const currentGraph = graphConfigs[graphStep % graphConfigs.length];

  const matrix = [
    [1, 3, 1],
    [1, 5, 1],
    [4, 2, 1],
  ];
  const matrixConfigs = [
    { current: [0, 0] as [number, number], visited: [[0, 0]] as [number, number][], path: [[0, 0]] as [number, number][] },
    { current: [0, 2] as [number, number], visited: [[0, 0], [0, 1], [0, 2]] as [number, number][], path: [[0, 0], [0, 1], [0, 2]] as [number, number][] },
    { current: [2, 2] as [number, number], visited: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] as [number, number][], path: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] as [number, number][] },
  ];
  const currentMatrix = matrixConfigs[matrixStep % matrixConfigs.length];

  if (isQaMode) {
    return (
      <div data-qa-id={qaState.id} className="fixed inset-0 h-[100dvh] w-screen bg-[#F7F7F8] p-3 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 w-full max-w-[1600px] mx-auto overflow-hidden">
          <QaStageWrapper
            key={qaState.key}
            trace={qaState.trace}
            code={qaState.code}
            language={qaState.language}
            mode={qaState.mode}
            stdout={qaState.stdout}
            onSeekReady={handleSeekReady}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7F8] p-4 sm:p-6 select-none">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-2xl border border-black/[0.06] px-5 py-4 shadow-xs">
          <div className="flex items-center gap-3">
            {onGoBack && (
              <button
                type="button"
                onClick={onGoBack}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-[#6B6B73] hover:text-[#111113] hover:bg-black/[0.05] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <div>
              <h1 className="text-base font-semibold text-[#111113]">
                Playground Visuals Gallery (Dev)
              </h1>
              <p className="text-xs text-[#6B6B73]">
                Interactive preview of all reusable SVG & Framer Motion visual components
              </p>
            </div>
          </div>
          <VisualLegend />
        </div>

        {/* Grid of Visual Components */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* ArrayView */}
          <div className="bg-white rounded-2xl border border-black/[0.06] p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#111113]">ArrayView</span>
              <button
                type="button"
                onClick={() => setArrStep((s) => s + 1)}
                className="px-3 py-1 rounded-lg bg-[#6C5CFF] text-white text-xs font-medium hover:bg-[#5B4CE6] transition-colors cursor-pointer"
              >
                Step State ({(arrStep % arrayConfigs.length) + 1}/{arrayConfigs.length})
              </button>
            </div>
            <ArrayView
              items={currentArr.items}
              pointers={currentArr.pointers}
              window={currentArr.window}
              compared={currentArr.compared}
              swapped={currentArr.swapped}
            />
          </div>

          {/* CallStackView */}
          <div className="bg-white rounded-2xl border border-black/[0.06] p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#111113]">CallStackView</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStackDepth((d) => Math.max(0, d - 1))}
                  className="px-2.5 py-1 rounded-lg border border-black/[0.08] text-xs font-medium text-[#44444C] hover:bg-[#F7F7F8] cursor-pointer"
                >
                  Pop
                </button>
                <button
                  type="button"
                  onClick={() => setStackDepth((d) => Math.min(allFrames.length, d + 1))}
                  className="px-2.5 py-1 rounded-lg bg-[#6C5CFF] text-white text-xs font-medium hover:bg-[#5B4CE6] cursor-pointer"
                >
                  Push
                </button>
              </div>
            </div>
            <CallStackView frames={allFrames.slice(0, stackDepth)} />
          </div>

          {/* TreeView */}
          <div className="bg-white rounded-2xl border border-black/[0.06] p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#111113]">TreeView</span>
              <button
                type="button"
                onClick={() => setTreeStep((s) => (s % treeOrder.length) + 1)}
                className="px-3 py-1 rounded-lg bg-[#6C5CFF] text-white text-xs font-medium hover:bg-[#5B4CE6] cursor-pointer"
              >
                Visit Next ({treeStep}/{treeOrder.length})
              </button>
            </div>
            <TreeView
              nodes={treeNodes}
              visitedNodes={visitedTree}
              currentNodeId={currentTreeNode}
            />
          </div>

          {/* GraphView */}
          <div className="bg-white rounded-2xl border border-black/[0.06] p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#111113]">GraphView</span>
              <button
                type="button"
                onClick={() => setGraphStep((s) => s + 1)}
                className="px-3 py-1 rounded-lg bg-[#6C5CFF] text-white text-xs font-medium hover:bg-[#5B4CE6] cursor-pointer"
              >
                Advance BFS
              </button>
            </div>
            <GraphView
              nodes={graphNodes}
              edges={graphEdges}
              visitedNodes={currentGraph.visited}
              finalizedNodes={currentGraph.finalized}
              queuedNodes={currentGraph.queued}
              currentNodeId={currentGraph.current}
              markedEdges={currentGraph.edges}
            />
          </div>

          {/* StringView */}
          <div className="bg-white rounded-2xl border border-black/[0.06] p-5 space-y-4 shadow-xs">
            <span className="text-sm font-semibold text-[#111113]">StringView</span>
            <StringView
              chars={'abcabcbb'.split('')}
              pointers={{ left: 1, right: 3 }}
              window={[1, 3]}
              highlights={[3]}
              bestLength={3}
              label="s"
            />
          </div>

          {/* QueueView */}
          <div className="bg-white rounded-2xl border border-black/[0.06] p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#111113]">QueueView</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQueueItems((q) => q.slice(1))}
                  className="px-2.5 py-1 rounded-lg border border-black/[0.08] text-xs font-medium text-[#44444C] hover:bg-[#F7F7F8] cursor-pointer"
                >
                  Dequeue
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setQueueItems((q) => [
                      ...q,
                      String.fromCharCode(65 + ((q.length + 3) % 26)),
                    ])
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#6C5CFF] text-white text-xs font-medium hover:bg-[#5B4CE6] cursor-pointer"
                >
                  Enqueue
                </button>
              </div>
            </div>
            <QueueView items={queueItems} />
          </div>

          {/* MatrixView */}
          <div className="bg-white rounded-2xl border border-black/[0.06] p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#111113]">MatrixView</span>
              <button
                type="button"
                onClick={() => setMatrixStep((s) => s + 1)}
                className="px-3 py-1 rounded-lg bg-[#6C5CFF] text-white text-xs font-medium hover:bg-[#5B4CE6] cursor-pointer"
              >
                Step Path
              </button>
            </div>
            <MatrixView
              matrix={matrix}
              currentCell={currentMatrix.current}
              visitedCells={currentMatrix.visited}
              pathCells={currentMatrix.path}
            />
          </div>

          {/* HashMapView */}
          <div className="bg-white rounded-2xl border border-black/[0.06] p-5 space-y-4 shadow-xs lg:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#111113]">HashMapView</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMapState((prev) => ({ ...prev, activeKey: '2' }))
                  }
                  className="px-2.5 py-1 rounded-lg border border-black/[0.08] text-xs font-medium text-[#44444C] hover:bg-[#F7F7F8] cursor-pointer"
                >
                  Lookup "2"
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMapState((prev) => {
                      const nextKey = String(Object.keys(prev.entries).length * 5 + 3);
                      return {
                        entries: { ...prev.entries, [nextKey]: Object.keys(prev.entries).length },
                        activeKey: nextKey,
                      };
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#6C5CFF] text-white text-xs font-medium hover:bg-[#5B4CE6] cursor-pointer"
                >
                  Insert Key
                </button>
              </div>
            </div>
            <HashMapView
              entries={mapState.entries}
              activeKey={mapState.activeKey}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
