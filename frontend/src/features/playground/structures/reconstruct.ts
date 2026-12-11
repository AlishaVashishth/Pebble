import { isEqualRowMatrix } from './detect';
import { isRawObjectRef, sanitizeObjectRef } from './serialize';
import type { LinkedListNodeData, TreeNodeData } from '../visuals';

export interface ObjectGraphNode {
  $id: number;
  $class: string;
  fields: Record<string, unknown>;
}

export interface TypedCollection {
  $type: 'queue' | 'stack' | 'heap';
  items: unknown[];
}

export interface WeightedGraphEdge {
  from: string;
  to: string;
  weight?: number | string;
}

export interface ReconstructedSnapshot {
  tree: { id: string; nodes: TreeNodeData[]; pointers: Record<string, string> } | null;
  linkedList: { id: string; nodes: LinkedListNodeData[]; pointers: Record<string, string> } | null;
  weightedGraph: { id: string; nodes: Array<{ id: string }>; edges: WeightedGraphEdge[] } | null;
  queue: { id: string; values: unknown[]; nodeIds: string[] } | null;
  stack: { id: string; values: unknown[] } | null;
  heap: { id: string; values: unknown[]; nodeIds: string[] } | null;
  matrix: { id: string; value: unknown[][] } | null;
  hashmap: { id: string; value: Record<string, unknown> } | null;
  array: { id: string; value: unknown[] } | null;
  distArray: { id: string; value: unknown[] } | null;
  scalars: Record<string, string | number | boolean | null>;
  nodeLabelsById: Record<string, string>;
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function isObjectGraphNode(val: unknown): val is ObjectGraphNode {
  return isRecord(val) && typeof val.$id === 'number' && isRecord(val.fields);
}

export function isObjectRef(val: unknown): val is { $ref: number } {
  return isRecord(val) && typeof val.$ref === 'number';
}

export function isTypedCollection(val: unknown): val is TypedCollection {
  return (
    isRecord(val) &&
    (val.$type === 'queue' || val.$type === 'stack' || val.$type === 'heap') &&
    Array.isArray(val.items)
  );
}

function collectNodes(val: unknown, nodeById: Map<number, ObjectGraphNode>): void {
  if (isObjectGraphNode(val)) {
    if (!nodeById.has(val.$id)) {
      nodeById.set(val.$id, val);
      for (const fVal of Object.values(val.fields)) {
        collectNodes(fVal, nodeById);
      }
    }
    return;
  }
  if (isTypedCollection(val)) {
    for (const item of val.items) collectNodes(item, nodeById);
    return;
  }
  if (Array.isArray(val)) {
    for (const item of val) collectNodes(item, nodeById);
    return;
  }
  if (isRecord(val)) {
    for (const v of Object.values(val)) collectNodes(v, nodeById);
  }
}

function resolveNodeId(val: unknown): number | null {
  if (isObjectGraphNode(val)) return val.$id;
  if (isObjectRef(val)) return val.$ref;
  return null;
}

function readNodeDisplayVal(node: ObjectGraphNode): unknown {
  const f = node.fields;
  if ('val' in f) return sanitizeObjectRef(f.val);
  if ('value' in f) return sanitizeObjectRef(f.value);
  if ('data' in f) return sanitizeObjectRef(f.data);
  if ('key' in f) return sanitizeObjectRef(f.key);
  return node.$id;
}

function isTreeObjectNode(node: ObjectGraphNode): boolean {
  const f = node.fields;
  return 'left' in f || 'right' in f || Array.isArray(f.children) || isRecord(f.children);
}

function isLinkedListObjectNode(node: ObjectGraphNode): boolean {
  const f = node.fields;
  return ('next' in f || 'prev' in f) && !isTreeObjectNode(node);
}

export function reconstructFromLocals(
  localVars: Record<string, unknown>
): ReconstructedSnapshot {
  const nodeById = new Map<number, ObjectGraphNode>();
  for (const val of Object.values(localVars)) {
    collectNodes(val, nodeById);
  }

  const nodeLabelsById: Record<string, string> = {};
  for (const [id, node] of nodeById.entries()) {
    nodeLabelsById[String(id)] = String(readNodeDisplayVal(node));
  }

  // 1. Reconstruct Tree if any tree-shaped object exists
  const treeNodeIds = new Set<number>();
  const treeChildIds = new Set<number>();
  for (const [id, node] of nodeById.entries()) {
    if (isTreeObjectNode(node)) {
      treeNodeIds.add(id);
      const lId = resolveNodeId(node.fields.left);
      const rId = resolveNodeId(node.fields.right);
      if (lId !== null) treeChildIds.add(lId);
      if (rId !== null) treeChildIds.add(rId);
      if (isRecord(node.fields.children)) {
        for (const [chKey, chVal] of Object.entries(node.fields.children)) {
          const cid = resolveNodeId(chVal);
          if (cid !== null) {
            treeChildIds.add(cid);
            if (!nodeLabelsById[String(cid)] || nodeLabelsById[String(cid)] === 'node') {
              nodeLabelsById[String(cid)] = chKey;
            }
          }
        }
      }
    }
  }

  let tree: ReconstructedSnapshot['tree'] = null;
  if (treeNodeIds.size > 0) {
    const pointers: Record<string, string> = {};
    let rootId: number | null = null;

    for (const [varName, rawVal] of Object.entries(localVars)) {
      const refId = resolveNodeId(rawVal);
      if (refId !== null && treeNodeIds.has(refId)) {
        pointers[varName] = String(refId);
        if (/^(root|head)$/i.test(varName)) {
          rootId = refId;
        }
      }
    }

    if (rootId === null) {
      for (const id of treeNodeIds) {
        if (!treeChildIds.has(id)) {
          rootId = id;
          break;
        }
      }
    }
    if (rootId === null) {
      rootId = Array.from(treeNodeIds)[0];
    }

    const nodes: TreeNodeData[] = [];
    const seen = new Set<number>();
    const bfs: number[] = [rootId];
    while (bfs.length > 0 && nodes.length < 50) {
      const id = bfs.shift()!;
      if (seen.has(id)) continue;
      const n = nodeById.get(id);
      if (!n) continue;
      seen.add(id);

      let lId = resolveNodeId(n.fields.left);
      let rId = resolveNodeId(n.fields.right);
      if (lId === null && rId === null && isRecord(n.fields.children)) {
        const childEntries = Object.entries(n.fields.children)
          .map(([k, v]) => ({ k, id: resolveNodeId(v) }))
          .filter((e): e is { k: string; id: number } => e.id !== null && nodeById.has(e.id));
        if (childEntries[0]) {
          lId = childEntries[0].id;
          nodeLabelsById[String(lId)] = childEntries[0].k;
        }
        if (childEntries[1]) {
          rId = childEntries[1].id;
          nodeLabelsById[String(rId)] = childEntries[1].k;
        }
      }
      const rawDisp = readNodeDisplayVal(n);
      const dispVal = rawDisp === 'node' && nodeLabelsById[String(id)] ? nodeLabelsById[String(id)] : String(rawDisp);
      nodes.push({
        id: String(id),
        val: dispVal,
        leftId: lId !== null && nodeById.has(lId) ? String(lId) : null,
        rightId: rId !== null && nodeById.has(rId) ? String(rId) : null,
      });

      if (lId !== null && !seen.has(lId)) bfs.push(lId);
      if (rId !== null && !seen.has(rId)) bfs.push(rId);
    }

    tree = { id: 'tree', nodes, pointers };
  }

  // 2. Reconstruct Linked List if any list-shaped object exists
  const listNodeIds = new Set<number>();
  const listChildIds = new Set<number>();
  for (const [id, node] of nodeById.entries()) {
    if (isLinkedListObjectNode(node)) {
      listNodeIds.add(id);
      const nId = resolveNodeId(node.fields.next);
      if (nId !== null) listChildIds.add(nId);
    }
  }

  let linkedList: ReconstructedSnapshot['linkedList'] = null;
  if (listNodeIds.size > 0) {
    const pointers: Record<string, string> = {};
    let headId: number | null = null;

    for (const [varName, rawVal] of Object.entries(localVars)) {
      const refId = resolveNodeId(rawVal);
      if (refId !== null && listNodeIds.has(refId)) {
        pointers[varName] = String(refId);
        if (/^(head|list|l1)$/i.test(varName)) {
          headId = refId;
        }
      }
    }

    if (headId === null) {
      for (const id of listNodeIds) {
        if (!listChildIds.has(id)) {
          headId = id;
          break;
        }
      }
    }
    if (headId === null) {
      headId = Array.from(listNodeIds)[0];
    }

    const nodes: Array<LinkedListNodeData & { prevId?: string | null }> = [];
    const seen = new Set<number>();

    const walkFrom = (startId: number | null) => {
      let currId: number | null = startId;
      while (currId !== null && !seen.has(currId) && nodes.length < 30) {
        const n = nodeById.get(currId);
        if (!n) break;
        seen.add(currId);
        const nextId = resolveNodeId(n.fields.next);
        const prevId = 'prev' in n.fields ? resolveNodeId(n.fields.prev) : null;
        nodes.push({
          id: String(currId),
          val: readNodeDisplayVal(n),
          nextId: nextId !== null && nodeById.has(nextId) ? String(nextId) : null,
          prevId: prevId !== null && nodeById.has(prevId) ? String(prevId) : null,
        });
        currId = nextId;
      }
    };

    // Walk from primary head, then any other pointer vars (prev, curr, l1, l2, dummy, etc.),
    // then any remaining list nodes so detached/merged chains are never lost.
    walkFrom(headId);
    for (const targetIdStr of Object.values(pointers)) {
      const targetId = Number(targetIdStr);
      if (!Number.isNaN(targetId) && !seen.has(targetId)) {
        walkFrom(targetId);
      }
    }
    const sortedRemaining = Array.from(listNodeIds).sort((a, b) => a - b);
    for (const id of sortedRemaining) {
      if (!seen.has(id)) {
        walkFrom(id);
      }
    }

    linkedList = { id: 'list', nodes, pointers };
  }

  // 3. Reconstruct Weighted Graph / Queue / Stack / Heap / Matrix / HashMap / Array / Scalars
  let weightedGraph: ReconstructedSnapshot['weightedGraph'] = null;
  let queue: ReconstructedSnapshot['queue'] = null;
  let stack: ReconstructedSnapshot['stack'] = null;
  let heap: ReconstructedSnapshot['heap'] = null;
  let matrix: ReconstructedSnapshot['matrix'] = null;
  let hashmap: ReconstructedSnapshot['hashmap'] = null;
  let array: ReconstructedSnapshot['array'] = null;
  let distArray: ReconstructedSnapshot['distArray'] = null;
  const scalars: Record<string, string | number | boolean | null> = {};

  const extractPair = (
    rawItem: unknown
  ): { node: string; weight?: number | string; rawObj?: ObjectGraphNode } | null => {
    const refId = resolveNodeId(rawItem);
    const resolved = refId !== null ? nodeById.get(refId) : isObjectGraphNode(rawItem) ? rawItem : null;
    if (resolved) {
      const f = resolved.fields;
      const toVal = f.node ?? f.to ?? f.vertex ?? f.v ?? f.target ?? f.first;
      const wVal = f.weight ?? f.dist ?? f.distance ?? f.w ?? f.cost ?? f.second;
      if (toVal !== undefined) {
        return {
          node: String(toVal),
          weight: typeof wVal === 'number' || typeof wVal === 'string' ? wVal : undefined,
          rawObj: resolved,
        };
      }
    }
    if (Array.isArray(rawItem) && rawItem.length === 2 && (typeof rawItem[0] === 'number' || typeof rawItem[0] === 'string')) {
      return {
        node: String(rawItem[0]),
        weight: typeof rawItem[1] === 'number' || typeof rawItem[1] === 'string' ? rawItem[1] : undefined,
      };
    }
    return null;
  };

  const tryExtractWeightedAdjList = (
    k: string,
    v: unknown
  ): ReconstructedSnapshot['weightedGraph'] => {
    // List<List<Pair>> / Array<Array<Pair>>
    if (Array.isArray(v) && v.length > 0 && v.every((row) => Array.isArray(row))) {
      const hasPair = v.some((row) => (row as unknown[]).some((item) => extractPair(item) !== null));
      if (!hasPair && !/(adj|graph|edges)/i.test(k)) return null;
      const nodeSet = new Set<string>();
      const edges: WeightedGraphEdge[] = [];
      for (let u = 0; u < v.length; u++) {
        nodeSet.add(String(u));
        for (const item of v[u] as unknown[]) {
          const pair = extractPair(item);
          if (pair) {
            nodeSet.add(pair.node);
            edges.push({ from: String(u), to: pair.node, weight: pair.weight });
          }
        }
      }
      if (edges.length === 0 && !/(adj|graph)/i.test(k)) return null;
      return {
        id: k,
        nodes: Array.from(nodeSet).map((id) => ({ id })),
        edges,
      };
    }
    // Map<Integer, List<Pair>>
    if (isRecord(v) && /(adj|graph|edges)/i.test(k)) {
      const nodeSet = new Set<string>();
      const edges: WeightedGraphEdge[] = [];
      for (const [u, nbrs] of Object.entries(v)) {
        nodeSet.add(String(u));
        if (Array.isArray(nbrs)) {
          for (const item of nbrs) {
            const pair = extractPair(item);
            if (pair) {
              nodeSet.add(pair.node);
              edges.push({ from: String(u), to: pair.node, weight: pair.weight });
            }
          }
        }
      }
      if (nodeSet.size > 0) {
        return { id: k, nodes: Array.from(nodeSet).map((id) => ({ id })), edges };
      }
    }
    return null;
  };

  const mapItemToValueAndId = (item: unknown): { val: unknown; nodeId: string | null } => {
    const id = resolveNodeId(item);
    if (id !== null) {
      const n = nodeById.get(id);
      if (n) {
        // Keep Pair/Edge objects intact so formatValue formats them as "(node, wWeight)"
        const pair = extractPair(n);
        if (pair && pair.weight !== undefined) {
          return { val: n, nodeId: pair.node };
        }
        return { val: readNodeDisplayVal(n), nodeId: String(id) };
      }
      return { val: id, nodeId: String(id) };
    }
    return { val: sanitizeObjectRef(item), nodeId: null };
  };

  for (const [k, v] of Object.entries(localVars)) {
    if (resolveNodeId(v) !== null) {
      // Already represented as a node pointer on tree/linkedList — never a scalar chip
      continue;
    }

    if (!weightedGraph) {
      const wg = tryExtractWeightedAdjList(k, v);
      if (wg) {
        weightedGraph = wg;
        continue;
      }
    }

    if (isTypedCollection(v)) {
      const mappedItems = v.items.map((item) => {
        const pair = extractPair(item);
        if (pair && pair.weight !== undefined) {
          const numW = Number(pair.weight);
          return {
            val: `(${pair.node}, ${Number.isFinite(numW) ? numW : String(pair.weight)})`,
            nodeId: pair.node,
            priority: Number.isFinite(numW) ? numW : 0,
          };
        }
        const mapped = mapItemToValueAndId(item);
        const numVal = Number(mapped.val);
        return {
          val: mapped.val,
          nodeId: mapped.nodeId,
          priority: Number.isFinite(numVal) ? numVal : 0,
        };
      });

      if (v.$type === 'heap' && !heap) {
        const sorted = [...mappedItems].sort((a, b) => a.priority - b.priority);
        heap = {
          id: k,
          values: sorted.map((m) => m.val),
          nodeIds: sorted.map((m) => m.nodeId).filter((id): id is string => Boolean(id)),
        };
      } else if (v.$type === 'queue' && !queue) {
        queue = {
          id: k,
          values: mappedItems.map((m) => m.val),
          nodeIds: mappedItems.map((m) => m.nodeId).filter((id): id is string => Boolean(id)),
        };
      } else if (v.$type === 'stack' && !stack) {
        stack = { id: k, values: mappedItems.map((m) => m.val) };
      }
      continue;
    }

    if (isEqualRowMatrix(v) && !matrix) {
      matrix = { id: k, value: v };
      continue;
    }

    if (Array.isArray(v)) {
      const cleanArr = v.map((item) => mapItemToValueAndId(item).val);
      if (/^(dist|distance|distances)$/i.test(k) && !distArray) {
        distArray = { id: k, value: cleanArr };
      } else if (!array && !/(visited|seen|queue|deque|^q$|stack|^st$)/i.test(k)) {
        array = { id: k, value: cleanArr };
      }
      continue;
    }

    if (isRecord(v) && !isObjectGraphNode(v) && !isObjectRef(v) && !/(graph|adj)/i.test(k)) {
      if (!hashmap) {
        const cleanMap: Record<string, unknown> = {};
        for (const [mk, mv] of Object.entries(v)) {
          cleanMap[mk] = mapItemToValueAndId(mv).val;
        }
        hashmap = { id: k, value: cleanMap };
      }
      continue;
    }

    if (
      (v === null || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') &&
      !isRawObjectRef(v)
    ) {
      if (typeof v === 'string' && (v.startsWith('<function ') || v.startsWith('<class ') || v.startsWith('<module '))) {
        continue;
      }
      scalars[k] = v;
    }
  }

  return {
    tree,
    linkedList,
    weightedGraph,
    queue,
    stack,
    heap,
    matrix,
    hashmap,
    array,
    distArray,
    scalars,
    nodeLabelsById,
  };
}
