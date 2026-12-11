import type { StructureType } from '../trace/schema';

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function isEqualRowMatrix(val: unknown): val is unknown[][] {
  if (!Array.isArray(val) || val.length === 0) return false;
  if (!Array.isArray(val[0])) return false;
  const cols = val[0].length;
  return cols > 0 && val.every((row) => Array.isArray(row) && row.length === cols);
}

export function hasTreeShape(val: unknown): boolean {
  if (!isPlainRecord(val)) return false;
  const hasTwoChildren = 'left' in val || 'right' in val;
  const hasChildrenList = Array.isArray(val.children);
  return (hasTwoChildren || hasChildrenList) && ('val' in val || 'value' in val || 'data' in val || 'id' in val);
}

export function hasLinkedListShape(val: unknown): boolean {
  if (!isPlainRecord(val)) return false;
  const hasNextOrPrev = 'next' in val || 'prev' in val;
  const isTree = 'left' in val || 'right' in val || Array.isArray(val.children);
  return hasNextOrPrev && !isTree && ('val' in val || 'value' in val || 'data' in val || 'id' in val);
}

export function hasGraphShape(val: unknown, varName: string = ''): boolean {
  if (isPlainRecord(val)) {
    if (Array.isArray(val.nodes) && Array.isArray(val.edges)) return true;
    if (/(graph|adj|edges)/i.test(varName)) {
      return Object.values(val).every((v) => Array.isArray(v));
    }
  }
  return false;
}

/**
 * Detects the visual StructureType for a runtime value, variable name, and optional source code.
 */
export function detectStructureKind(
  val: unknown,
  varName: string = '',
  code: string = ''
): StructureType {
  const nameLower = varName.toLowerCase();

  if (hasTreeShape(val)) return 'tree';
  if (hasLinkedListShape(val)) return 'linkedlist';
  if (hasGraphShape(val, varName)) return 'graph';

  if (isEqualRowMatrix(val)) return 'matrix';

  if (Array.isArray(val)) {
    if (
      /heap|pq|priority/i.test(nameLower) ||
      (/\b(heapq|PriorityQueue)\b/.test(code) && /heap|pq|h\b/i.test(nameLower))
    ) {
      return 'heap';
    }
    if (
      /queue|deque|^q$/i.test(nameLower) ||
      (/\b(deque|Queue|ArrayDeque)\b/.test(code) && !/\bpush\b/.test(code) && /q|queue/i.test(nameLower))
    ) {
      return 'queue';
    }
    if (
      /stack|^st$/i.test(nameLower) ||
      (/\bStack\b/.test(code) && /st|stack/i.test(nameLower))
    ) {
      return 'stack';
    }
    return 'array';
  }

  if (isPlainRecord(val)) {
    return 'hashmap';
  }

  return 'scalar';
}
