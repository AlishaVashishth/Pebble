export type PlaygroundMode = 'problem' | 'code';

export type PlaygroundLanguage = 'python' | 'java' | 'cpp';

export type StageStatus = 'empty' | 'loading' | 'error' | 'ready';

export interface MockTracePreview {
  title: string;
  stepNumber: number;
  totalSteps: number;
  array: number[];
  pointers: Record<string, number>;
  note: string;
}
