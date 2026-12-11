export type TracePattern =
  | 'array_pointers'
  | 'sliding_window'
  | 'recursion'
  | 'tree'
  | 'linkedlist'
  | 'graph'
  | 'queue_bfs'
  | 'dijkstra'
  | 'matrix'
  | 'hashmap';

export const TRACE_PATTERNS: readonly TracePattern[] = [
  'array_pointers',
  'sliding_window',
  'recursion',
  'tree',
  'linkedlist',
  'graph',
  'queue_bfs',
  'dijkstra',
  'matrix',
  'hashmap',
] as const;

export type StructureType =
  | 'array'
  | 'string'
  | 'stack'
  | 'queue'
  | 'recursion'
  | 'tree'
  | 'linkedlist'
  | 'heap'
  | 'graph'
  | 'matrix'
  | 'hashmap'
  | 'scalar';

export const STRUCTURE_TYPES: readonly StructureType[] = [
  'array',
  'string',
  'stack',
  'queue',
  'recursion',
  'tree',
  'linkedlist',
  'heap',
  'graph',
  'matrix',
  'hashmap',
  'scalar',
] as const;

export type TraceOp =
  | 'set_value'
  | 'highlight'
  | 'move_pointer'
  | 'set_window'
  | 'push'
  | 'pop'
  | 'enqueue'
  | 'dequeue'
  | 'visit_node'
  | 'mark_edge'
  | 'set_cell'
  | 'map_set'
  | 'map_get'
  | 'compare'
  | 'swap'
  | 'return_value';

export const ALLOWED_TRACE_OPS: readonly TraceOp[] = [
  'set_value',
  'highlight',
  'move_pointer',
  'set_window',
  'push',
  'pop',
  'enqueue',
  'dequeue',
  'visit_node',
  'mark_edge',
  'set_cell',
  'map_set',
  'map_get',
  'compare',
  'swap',
  'return_value',
] as const;

export interface TraceStructureDef {
  id: string;
  type: StructureType;
  initial: unknown;
}

export interface TraceEvent {
  op: TraceOp;
  target: string;
  [arg: string]: unknown;
}

export interface TraceStep {
  narration: string;
  codeLine?: number;
  events: TraceEvent[];
}

export interface Trace {
  title: string;
  pattern: TracePattern;
  structures: TraceStructureDef[];
  steps: TraceStep[];
  incomplete?: boolean;
  incompleteReason?: string;
}

// ─── Runtime Snapshot State ──────────────────────────────────────────────────

export interface StructureRuntimeState {
  id: string;
  type: StructureType;
  /** Primary value (array items, stack/queue items, 2D matrix, hashmap record, scalar, etc.) */
  value: unknown;
  /** Named index pointers (e.g. { left: 0, right: 4 }) */
  pointers: Record<string, number>;
  /** Named node pointers for tree/linkedlist/graph (e.g. { prev: 'n1', curr: 'n2' }) */
  nodePointers: Record<string, string>;
  /** Inclusive sliding window range [start, end] */
  window: [number, number] | null;
  /** Indices, keys, or node IDs highlighted during this step */
  highlights: (string | number)[];
  /** Indices compared during this step */
  compared: [number, number] | null;
  /** Indices swapped during this step */
  swapped: [number, number] | null;
  /** Visited node IDs (trees / graphs) */
  visitedNodes: string[];
  /** Marked edges as "from->to" strings */
  markedEdges: string[];
  /** Last key accessed via map_get / map_set */
  activeKey: string | null;
  /** Last return value emitted on this target */
  returnValue: unknown;
  /** Matrix current cell [row, col] */
  currentCell: [number, number] | null;
  /** Matrix visited cells [row, col][] */
  visitedCells: [number, number][];
  /** Matrix path cells [row, col][] */
  pathCells: [number, number][];
}

export interface TraceState {
  stepIndex: number;
  narration: string;
  codeLine?: number;
  changedScalars: string[];
  structures: Record<string, StructureRuntimeState>;
}
