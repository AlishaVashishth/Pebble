import {
  ALLOWED_TRACE_OPS,
  STRUCTURE_TYPES,
  TRACE_PATTERNS,
  Trace,
  TraceEvent,
  TraceOp,
  TracePattern,
  TraceStep,
  TraceStructureDef,
  StructureType,
} from './schema';

export type ValidationResult =
  | { valid: true; trace: Trace }
  | { valid: false; errors: string[] };

export const EMPTY_INVALID_TRACE: Trace = {
  title: '',
  pattern: 'array_pointers',
  structures: [],
  steps: [],
};

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function normalizeCodeLine(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1) {
    return raw;
  }
  return undefined;
}

export function validateTrace(input: unknown): ValidationResult {
  const errors: string[] = [];

  if (!isRecord(input)) {
    return {
      valid: false,
      errors: ['Trace must be a non-null JSON object.'],
    };
  }

  // 1. title
  if (typeof input.title !== 'string' || input.title.trim().length === 0) {
    errors.push('Trace "title" must be a non-empty string.');
  }

  // 2. pattern
  if (
    typeof input.pattern !== 'string' ||
    !TRACE_PATTERNS.includes(input.pattern as TracePattern)
  ) {
    errors.push(
      `Trace "pattern" must be one of: ${TRACE_PATTERNS.join(', ')}.`
    );
  }

  // 3. structures
  const structureIds = new Set<string>();
  const normalizedStructures: TraceStructureDef[] = [];
  if (!Array.isArray(input.structures) || input.structures.length === 0) {
    errors.push('Trace "structures" must be a non-empty array.');
  } else {
    input.structures.forEach((struct, idx) => {
      if (!isRecord(struct)) {
        errors.push(`structures[${idx}] must be an object.`);
        return;
      }
      if (typeof struct.id !== 'string' || struct.id.trim().length === 0) {
        errors.push(`structures[${idx}].id must be a non-empty string.`);
      } else if (structureIds.has(struct.id)) {
        errors.push(`Duplicate structure id "${struct.id}" at structures[${idx}].`);
      } else {
        structureIds.add(struct.id);
      }

      if (
        typeof struct.type !== 'string' ||
        !STRUCTURE_TYPES.includes(struct.type as StructureType)
      ) {
        errors.push(
          `structures[${idx}].type must be one of: ${STRUCTURE_TYPES.join(', ')}.`
        );
      }

      if (struct.initial === undefined) {
        errors.push(`structures[${idx}].initial is required.`);
      }

      if (errors.length === 0) {
        normalizedStructures.push({
          id: struct.id as string,
          type: struct.type as StructureType,
          initial: struct.initial,
        });
      }
    });
  }

  // 4. steps
  const normalizedSteps: TraceStep[] = [];
  if (!Array.isArray(input.steps) || input.steps.length === 0) {
    errors.push('Trace "steps" must be a non-empty array.');
  } else {
    input.steps.forEach((step, sIdx) => {
      if (!isRecord(step)) {
        errors.push(`steps[${sIdx}] must be an object.`);
        return;
      }
      if (typeof step.narration !== 'string' || step.narration.trim().length === 0) {
        errors.push(`steps[${sIdx}].narration must be a non-empty string.`);
      }

      const cleanEvents: TraceEvent[] = [];
      if (!Array.isArray(step.events)) {
        errors.push(`steps[${sIdx}].events must be an array.`);
      } else {
        step.events.forEach((ev, eIdx) => {
          if (!isRecord(ev)) {
            errors.push(`steps[${sIdx}].events[${eIdx}] must be an object.`);
            return;
          }
          if (typeof ev.target !== 'string' || ev.target.trim().length === 0) {
            errors.push(`steps[${sIdx}].events[${eIdx}].target must be a non-empty string.`);
            return;
          }
          if (structureIds.size > 0 && !structureIds.has(ev.target)) {
            errors.push(
              `steps[${sIdx}].events[${eIdx}].target "${ev.target}" does not match any declared structure id.`
            );
            return;
          }
          if (
            typeof ev.op !== 'string' ||
            !ALLOWED_TRACE_OPS.includes(ev.op as TraceOp)
          ) {
            console.warn(
              `[Playground] Skipping unknown trace op "${String(ev.op)}" at steps[${sIdx}].events[${eIdx}].`
            );
            return;
          }

          cleanEvents.push({
            ...ev,
            op: ev.op as TraceOp,
            target: ev.target,
          });
        });
      }

      normalizedSteps.push({
        narration: typeof step.narration === 'string' ? step.narration.trim() : '',
        codeLine: normalizeCodeLine(step.codeLine),
        events: cleanEvents,
      });
    });
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
    };
  }

  return {
    valid: true,
    trace: {
      title: (input.title as string).trim(),
      pattern: input.pattern as TracePattern,
      structures: normalizedStructures,
      steps: normalizedSteps,
    },
  };
}
