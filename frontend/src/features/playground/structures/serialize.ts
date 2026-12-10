import { hasLinkedListShape, hasTreeShape } from './detect';

const JAVA_OBJECT_REF_RE = /\b[A-Za-z0-9_.$]+@[0-9a-fA-F]{4,}\b/g;
const PYTHON_OBJECT_REF_RE = /<[^>]*\bobject at 0x[0-9a-fA-F]+>/g;

export interface SerializedTreeNode {
  id: string;
  val: unknown;
  leftId: string | null;
  rightId: string | null;
}

export interface SerializedListNode {
  id: string;
  val: unknown;
  nextId: string | null;
  prevId?: string | null;
}

export function isRawObjectRef(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  JAVA_OBJECT_REF_RE.lastIndex = 0;
  PYTHON_OBJECT_REF_RE.lastIndex = 0;
  return JAVA_OBJECT_REF_RE.test(val) || PYTHON_OBJECT_REF_RE.test(val);
}

/**
 * Replaces raw JVM/Python object memory references (e.g. "Main$Node@1fb3ebeb" or
 * "<Node object at 0x...>") with clean human-readable labels like "node".
 */
export function sanitizeObjectRef(val: unknown, fallbackLabel: string = 'node'): unknown {
  if (typeof val !== 'string') return val;
  let cleaned = val
    .replace(JAVA_OBJECT_REF_RE, fallbackLabel)
    .replace(PYTHON_OBJECT_REF_RE, fallbackLabel);
  if (cleaned !== val) {
    cleaned = cleaned.trim();
  }
  return cleaned;
}

function readNodeVal(obj: Record<string, unknown>): unknown {
  if ('val' in obj) return sanitizeObjectRef(obj.val);
  if ('value' in obj) return sanitizeObjectRef(obj.value);
  if ('data' in obj) return sanitizeObjectRef(obj.data);
  return '?';
}

function getObjectId(obj: Record<string, unknown>, fallbackId: string): string {
  if (typeof obj.id === 'string' || typeof obj.id === 'number') return String(obj.id);
  if (typeof obj.node_id === 'string' || typeof obj.node_id === 'number') return String(obj.node_id);
  return fallbackId;
}

/**
 * Serializes an in-memory tree object into a flat array of SerializedTreeNode
 * with cycle protection and a depth limit.
 */
export function serializeTreeObject(
  root: unknown,
  maxDepth: number = 5,
  maxNodes: number = 31
): SerializedTreeNode[] {
  if (!hasTreeShape(root)) return [];

  const nodes: SerializedTreeNode[] = [];
  const seenObjects = new WeakSet<object>();
  let seq = 1;
  const idMap = new WeakMap<object, string>();

  const getOrAssignId = (obj: object): string => {
    const existing = idMap.get(obj);
    if (existing) return existing;
    const rec = obj as Record<string, unknown>;
    const id = getObjectId(rec, `n${seq++}`);
    idMap.set(obj, id);
    return id;
  };

  const queue: Array<{ obj: Record<string, unknown>; depth: number }> = [
    { obj: root as Record<string, unknown>, depth: 0 },
  ];

  while (queue.length > 0 && nodes.length < maxNodes) {
    const { obj, depth } = queue.shift()!;
    if (seenObjects.has(obj) || depth > maxDepth) continue;
    seenObjects.add(obj);

    const id = getOrAssignId(obj);
    const leftRaw = obj.left;
    const rightRaw = obj.right;

    let leftId: string | null = null;
    if (hasTreeShape(leftRaw)) {
      leftId = getOrAssignId(leftRaw as object);
      if (depth + 1 <= maxDepth) {
        queue.push({ obj: leftRaw as Record<string, unknown>, depth: depth + 1 });
      }
    }

    let rightId: string | null = null;
    if (hasTreeShape(rightRaw)) {
      rightId = getOrAssignId(rightRaw as object);
      if (depth + 1 <= maxDepth) {
        queue.push({ obj: rightRaw as Record<string, unknown>, depth: depth + 1 });
      }
    }

    nodes.push({
      id,
      val: readNodeVal(obj),
      leftId,
      rightId,
    });
  }

  return nodes;
}

/**
 * Serializes an in-memory linked list object into an ordered array of SerializedListNode
 * with cycle detection.
 */
export function serializeLinkedListObject(
  head: unknown,
  maxNodes: number = 20
): SerializedListNode[] {
  if (!hasLinkedListShape(head)) return [];

  const nodes: SerializedListNode[] = [];
  const seen = new WeakSet<object>();
  const idMap = new WeakMap<object, string>();
  let seq = 1;

  const getOrAssignId = (obj: object): string => {
    const existing = idMap.get(obj);
    if (existing) return existing;
    const id = getObjectId(obj as Record<string, unknown>, `n${seq++}`);
    idMap.set(obj, id);
    return id;
  };

  let curr: unknown = head;
  while (hasLinkedListShape(curr) && nodes.length < maxNodes) {
    const obj = curr as Record<string, unknown>;
    if (seen.has(obj)) break;
    seen.add(obj);

    const id = getOrAssignId(obj);
    const nextObj = obj.next;
    const prevObj = obj.prev;

    const nextId = hasLinkedListShape(nextObj) ? getOrAssignId(nextObj as object) : null;
    const prevId = hasLinkedListShape(prevObj) ? getOrAssignId(prevObj as object) : null;

    nodes.push({
      id,
      val: readNodeVal(obj),
      nextId,
      ...(prevId ? { prevId } : {}),
    });

    curr = nextObj;
  }

  return nodes;
}
