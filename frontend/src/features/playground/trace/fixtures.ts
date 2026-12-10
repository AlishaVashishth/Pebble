import { Trace } from './schema';

export const TWO_POINTERS_TRACE: Trace = {
  title: 'Two Pointers on Sorted Array',
  pattern: 'array_pointers',
  structures: [
    { id: 'nums', type: 'array', initial: [1, 3, 4, 6, 8, 11] },
    { id: 'target', type: 'scalar', initial: 10 },
  ],
  steps: [
    {
      narration: 'Start with left at index 0 and right at the last index 5.',
      codeLine: 1,
      events: [
        { op: 'move_pointer', target: 'nums', pointer: 'left', index: 0 },
        { op: 'move_pointer', target: 'nums', pointer: 'right', index: 5 },
      ],
    },
    {
      narration: 'Compare 1 + 11 = 12 against target 10. Since 12 is too large, move right inward.',
      codeLine: 3,
      events: [
        { op: 'compare', target: 'nums', indices: [0, 5] },
        { op: 'move_pointer', target: 'nums', pointer: 'right', index: 4 },
      ],
    },
    {
      narration: 'Compare 1 + 8 = 9 against target 10. Since 9 is too small, move left forward.',
      codeLine: 6,
      events: [
        { op: 'compare', target: 'nums', indices: [0, 4] },
        { op: 'move_pointer', target: 'nums', pointer: 'left', index: 1 },
      ],
    },
    {
      narration: 'Compare 3 + 8 = 11 against target 10. Since 11 is too large, move right inward.',
      codeLine: 4,
      events: [
        { op: 'compare', target: 'nums', indices: [1, 4] },
        { op: 'move_pointer', target: 'nums', pointer: 'right', index: 3 },
      ],
    },
    {
      narration: 'Compare 3 + 6 = 9 against target 10. Move left forward to index 2.',
      codeLine: 6,
      events: [
        { op: 'compare', target: 'nums', indices: [1, 3] },
        { op: 'move_pointer', target: 'nums', pointer: 'left', index: 2 },
      ],
    },
    {
      narration: '4 + 6 = 10 matches the target! Return indices [2, 3].',
      codeLine: 5,
      events: [
        { op: 'compare', target: 'nums', indices: [2, 3] },
        { op: 'return_value', target: 'nums', value: [2, 3] },
      ],
    },
  ],
};

export const SLIDING_WINDOW_MAX_SUM_TRACE: Trace = {
  title: 'Sliding Window Maximum Sum (k = 3)',
  pattern: 'sliding_window',
  structures: [
    { id: 'arr', type: 'array', initial: [2, 1, 5, 1, 3, 2] },
    { id: 'windowSum', type: 'scalar', initial: 0 },
    { id: 'maxSum', type: 'scalar', initial: 0 },
  ],
  steps: [
    {
      narration: 'Form the initial window [0..2] with elements 2, 1, and 5.',
      codeLine: 2,
      events: [
        { op: 'set_window', target: 'arr', start: 0, end: 2 },
        { op: 'set_value', target: 'windowSum', value: 8 },
        { op: 'set_value', target: 'maxSum', value: 8 },
      ],
    },
    {
      narration: 'Slide the window to [1..3]: subtract 2 leaving the left and add 1 entering on the right.',
      codeLine: 5,
      events: [
        { op: 'set_window', target: 'arr', start: 1, end: 3 },
        { op: 'highlight', target: 'arr', index: 3 },
        { op: 'set_value', target: 'windowSum', value: 7 },
      ],
    },
    {
      narration: 'Slide the window to [2..4]: subtract 1 and add 3, giving a new best sum of 9.',
      codeLine: 6,
      events: [
        { op: 'set_window', target: 'arr', start: 2, end: 4 },
        { op: 'highlight', target: 'arr', index: 4 },
        { op: 'set_value', target: 'windowSum', value: 9 },
        { op: 'set_value', target: 'maxSum', value: 9 },
      ],
    },
    {
      narration: 'Slide the window to [3..5]: subtract 5 and add 2, giving sum 6. Best remains 9.',
      codeLine: 7,
      events: [
        { op: 'set_window', target: 'arr', start: 3, end: 5 },
        { op: 'highlight', target: 'arr', index: 5 },
        { op: 'set_value', target: 'windowSum', value: 6 },
        { op: 'return_value', target: 'maxSum', value: 9 },
      ],
    },
  ],
};

export const FACTORIAL_RECURSION_TRACE: Trace = {
  title: 'Factorial Recursion (n = 4)',
  pattern: 'recursion',
  structures: [{ id: 'callStack', type: 'recursion', initial: [] }],
  steps: [
    {
      narration: 'Call factorial(4). Push its frame onto the call stack.',
      codeLine: 1,
      events: [{ op: 'push', target: 'callStack', frame: { fn: 'factorial', n: 4 } }],
    },
    {
      narration: 'factorial(4) needs factorial(3). Push factorial(3) onto the stack.',
      codeLine: 3,
      events: [{ op: 'push', target: 'callStack', frame: { fn: 'factorial', n: 3 } }],
    },
    {
      narration: 'factorial(3) needs factorial(2). Push factorial(2) onto the stack.',
      codeLine: 3,
      events: [{ op: 'push', target: 'callStack', frame: { fn: 'factorial', n: 2 } }],
    },
    {
      narration: 'Base case reached at factorial(1). Return 1.',
      codeLine: 2,
      events: [
        { op: 'push', target: 'callStack', frame: { fn: 'factorial', n: 1 } },
        { op: 'return_value', target: 'callStack', value: 1 },
      ],
    },
    {
      narration: 'Unwind factorial(1) and compute 2 * 1 = 2 for factorial(2).',
      codeLine: 3,
      events: [
        { op: 'pop', target: 'callStack' },
        { op: 'return_value', target: 'callStack', value: 2 },
      ],
    },
    {
      narration: 'Unwind factorial(2) and compute 3 * 2 = 6 for factorial(3).',
      codeLine: 3,
      events: [
        { op: 'pop', target: 'callStack' },
        { op: 'return_value', target: 'callStack', value: 6 },
      ],
    },
    {
      narration: 'Unwind factorial(3) and compute 4 * 6 = 24 as the final result.',
      codeLine: 3,
      events: [
        { op: 'pop', target: 'callStack' },
        { op: 'return_value', target: 'callStack', value: 24 },
      ],
    },
  ],
};

export const SAMPLE_TRACES = [
  TWO_POINTERS_TRACE,
  SLIDING_WINDOW_MAX_SUM_TRACE,
  FACTORIAL_RECURSION_TRACE,
] as const;
