import { IRStep, IRStructure } from '../trace/ir';
import { hasRecursiveFrames } from '../trace/patternDetector';

export type PanelKind =
  | 'tree'
  | 'graph'
  | 'linkedlist'
  | 'matrix'
  | 'array'
  | 'string'
  | 'queue'
  | 'stack'
  | 'pq'
  | 'hashmap'
  | 'set'
  | 'callStack'
  | 'distanceTable'
  | 'visited'
  | 'outputOrder'
  | 'variables';

export interface PanelEntry {
  kind: PanelKind;
  structureId?: string;
  label?: string;
}

export interface DerivedQueueInfo {
  frontStackId: string;
  backStackId: string;
  items: unknown[];
}

export interface PanelPlan {
  hero: PanelEntry | null;
  secondary: PanelEntry[];
  overflowCount: number;
  derivedQueueFromStacks: DerivedQueueInfo | null;
  allPanels: PanelKind[];
}

const HERO_PRIORITY: IRStructure['kind'][] = [
  'tree',
  'graph',
  'linkedlist',
  'matrix',
  'pq',
  'array',
  'string',
  'hashmap',
  'stack',
  'queue',
];

export function selectPanelsFromIR(
  allSteps: IRStep[],
  currentStep: IRStep,
  code = '',
  prevStep: IRStep | null = null
): PanelPlan {
  const structures = currentStep.structures;
  const recursive = hasRecursiveFrames(allSteps);

  // Pick hero structure by priority (never pick dist[] as hero if graph exists)
  let heroStruct: IRStructure | undefined;
  for (const kind of HERO_PRIORITY) {
    const candidates = structures.filter((s) => s.kind === kind);
    if (candidates.length === 0) continue;
    if (kind === 'array') {
      heroStruct =
        candidates.find((c) => !/^(dist|cost|d)$/i.test(c.label)) ?? candidates[0];
    } else {
      heroStruct = candidates[0];
    }
    break;
  }

  // If there are >= 2 stacks and code looks like a Queue-using-two-stacks,
  // keep the first stack as hero or show both stacks side-by-side in secondary.
  const stacks = structures.filter((s) => s.kind === 'stack');
  const looksLikeTwoStackQueue =
    stacks.length >= 2 &&
    /\b(enqueue|dequeue|push|pop|peek|MyQueue|Queue)\b/i.test(code);

  let derivedQueueFromStacks: DerivedQueueInfo | null = null;
  if (looksLikeTwoStackQueue) {
    const outStack =
      stacks.find((s) => /out|pop|front/i.test(s.label)) ?? stacks[1];
    const inStack =
      stacks.find((s) => s.id !== outStack.id) ?? stacks[0];
    const frontItems = [...(outStack.items ?? [])].reverse();
    const backItems = [...(inStack.items ?? [])];
    derivedQueueFromStacks = {
      frontStackId: outStack.id,
      backStackId: inStack.id,
      items: [...frontItems, ...backItems],
    };
  }

  const hero: PanelEntry | null = heroStruct
    ? { kind: heroStruct.kind as PanelKind, structureId: heroStruct.id, label: heroStruct.label }
    : recursive
    ? { kind: 'callStack' }
    : { kind: 'variables' };

  const allSecondary: PanelEntry[] = [];
  const changedIds = new Set<string>();
  if (prevStep) {
    for (const s of structures) {
      const prev = prevStep.structures.find((p) => p.id === s.id);
      if (!prev || JSON.stringify(prev) !== JSON.stringify(s)) {
        changedIds.add(s.id);
      }
    }
  }

  for (const s of structures) {
    if (heroStruct && s.id === heroStruct.id) continue;
    if (s.kind === 'queue' || s.kind === 'deque') {
      allSecondary.push({ kind: 'queue', structureId: s.id, label: s.label });
    } else if (s.kind === 'stack') {
      allSecondary.push({ kind: 'stack', structureId: s.id, label: s.label });
    } else if (s.kind === 'pq') {
      allSecondary.push({ kind: 'pq', structureId: s.id, label: s.label });
    } else if (s.kind === 'hashmap') {
      allSecondary.push({ kind: 'hashmap', structureId: s.id, label: s.label });
    } else if (s.kind === 'set') {
      allSecondary.push({ kind: 'set', structureId: s.id, label: s.label });
    } else if (s.kind === 'string') {
      allSecondary.push({ kind: 'string', structureId: s.id, label: s.label });
    } else if (
      s.kind === 'array' &&
      /^(dist|cost|d)$/i.test(s.label) &&
      structures.some((x) => x.kind === 'graph')
    ) {
      allSecondary.push({ kind: 'distanceTable', structureId: s.id, label: s.label });
    } else if (s.kind === 'array') {
      allSecondary.push({ kind: 'array', structureId: s.id, label: s.label });
    }
  }

  if (recursive && hero.kind !== 'callStack') {
    allSecondary.push({ kind: 'callStack' });
  }

  if (hero.kind === 'tree' || hero.kind === 'graph') {
    allSecondary.push({ kind: 'visited', structureId: hero.structureId });
    allSecondary.push({ kind: 'outputOrder', structureId: hero.structureId });
  }

  // Cap secondary panels at 3 most recently changed (with +N more chip)
  let secondary = allSecondary;
  let overflowCount = 0;
  if (allSecondary.length > 3) {
    const prioritized = [...allSecondary].sort((a, b) => {
      const aChanged = a.structureId && changedIds.has(a.structureId) ? 1 : 0;
      const bChanged = b.structureId && changedIds.has(b.structureId) ? 1 : 0;
      return bChanged - aChanged;
    });
    secondary = prioritized.slice(0, 3);
    overflowCount = allSecondary.length - 3;
  }

  const allPanels: PanelKind[] = [
    ...(hero ? [hero.kind] : []),
    ...allSecondary.map((s) => s.kind),
  ];
  return { hero, secondary, overflowCount, derivedQueueFromStacks, allPanels };
}
