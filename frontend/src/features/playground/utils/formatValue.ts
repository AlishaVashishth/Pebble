import { sanitizeObjectRef } from '../structures/serialize';

const FORBIDDEN_DOM_RE =
  /(\[object Object\]|"\$id"|"\$class"|"\$ref"|\$id\b|\$class\b|@[0-9a-fA-F]{4,}|<[^>]*\bobject at 0x[0-9a-fA-F]+>)/;

export function containsForbiddenDebugText(text: string): boolean {
  return FORBIDDEN_DOM_RE.test(text);
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return n < 0 ? '-∞' : '∞';
  if (n >= 2147483647 || n >= 1e15) return '∞';
  if (n <= -2147483648 || n <= -1e15) return '-∞';
  return String(n);
}

/**
 * Universal value formatter for Playground visuals, VariablesStrip, and captions.
 * Never outputs "[object Object]", "$id", "$class", "@hash", or raw object JSON.
 */
export function formatValue(value: unknown, depth: number = 0): string {
  if (value === undefined) return '—';
  if (value === null) return 'null';
  if (typeof value === 'number') return formatNumber(value);
  if (typeof value === 'boolean') return String(value);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) &&
      (trimmed.includes('"$id"') || trimmed.includes('"$ref"') || trimmed.includes('"$type"'))
    ) {
      try {
        const parsed = JSON.parse(trimmed);
        return formatValue(parsed, depth + 1);
      } catch {
        // fall through
      }
    }
    const clean = String(sanitizeObjectRef(value))
      .replace(/"?\$(?:id|class|ref)"?\s*:\s*[^,}\s]+,?\s*/g, '')
      .trim();
    if (clean === 'Infinity' || clean === '2147483647') return '∞';
    return clean || 'node';
  }

  if (depth > 3) return '…';

  if (Array.isArray(value)) {
    const limit = 5;
    const items = value.slice(0, limit).map((item) => formatValue(item, depth + 1));
    if (value.length > limit) items.push('…');
    return `[${items.join(', ')}]`;
  }

  if (isRecord(value)) {
    // Typed collection {"$type": "queue"|"stack"|"heap", "items": [...]}
    if (typeof value.$type === 'string' && Array.isArray(value.items)) {
      return formatValue(value.items, depth + 1);
    }

    // Serialized LinkedListNodeData / TreeNodeData
    if ('val' in value && ('nextId' in value || 'leftId' in value || 'rightId' in value)) {
      return String(value.val);
    }

    // Cycle reference {"$ref": N}
    if (typeof value.$ref === 'number') {
      return 'node';
    }

    // Serialized object graph {"$id": N, "$class": "...", "fields": {...}}
    if (typeof value.$id === 'number' && isRecord(value.fields)) {
      const f = value.fields;
      const cls = typeof value.$class === 'string' ? value.$class : 'Object';

      // Pair / Edge shape: (node/to/vertex/v, weight/dist/distance/w/cost)
      const nodeVal = f.node ?? f.to ?? f.vertex ?? f.v ?? f.target ?? f.first;
      const weightVal = f.weight ?? f.dist ?? f.distance ?? f.w ?? f.cost ?? f.second;
      if (nodeVal !== undefined && weightVal !== undefined) {
        const isDistOrWeight =
          'weight' in f || 'dist' in f || 'distance' in f || 'w' in f || 'cost' in f || /pair|edge/i.test(cls);
        if (isDistOrWeight) {
          return `(${formatValue(nodeVal, depth + 1)}, w${formatValue(weightVal, depth + 1)})`;
        }
      }

      // Node shape: val / value / data
      const rawNodeVal = f.val ?? f.value ?? f.data;
      if (rawNodeVal !== undefined && ('left' in f || 'right' in f || 'next' in f || /node/i.test(cls))) {
        return `node ${formatValue(rawNodeVal, depth + 1)}`;
      }

      // Generic object: ClassName(field1, field2)
      const entries = Object.entries(f)
        .filter(([, fv]) => fv !== undefined)
        .slice(0, 2)
        .map(([fk, fv]) => `${fk}=${formatValue(fv, depth + 1)}`);
      return entries.length > 0 ? `${cls}(${entries.join(', ')})` : cls;
    }

    // Plain map/record
    const entries = Object.entries(value)
      .slice(0, 4)
      .map(([k, v]) => `${k}: ${formatValue(v, depth + 1)}`);
    if (Object.keys(value).length > 4) entries.push('…');
    return `{${entries.join(', ')}}`;
  }

  return String(value);
}
