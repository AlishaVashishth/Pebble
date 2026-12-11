import type { PlaygroundLanguage } from '../types';
import { normalizeCode } from '../utils/normalizeCode';

export interface PreflightSuccess {
  ok: true;
  code: string;
  wrapped: boolean;
  detectedClassName?: string;
  targetMethod?: string;
}

export interface PreflightError {
  ok: false;
  errorTitle: string;
  errorMessage: string;
  errorDetails?: string;
  needsSampleInput?: boolean;
}

export type PreflightResult = PreflightSuccess | PreflightError;

interface JavaParam {
  type: string;
  name: string;
}

interface JavaMethodSignature {
  className: string;
  isStatic: boolean;
  returnType: string;
  methodName: string;
  params: JavaParam[];
}

/**
 * Splits a sample input string by top-level commas or newlines,
 * respecting brackets `[...]`, `{...}`, `(...)`, and quotes.
 */
export function splitTopLevelSampleArgs(raw: string): Array<{ name?: string; rawValue: string }> {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let escape = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (escape) {
      current += ch;
      escape = false;
      continue;
    }
    if (ch === '\\') {
      current += ch;
      escape = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      current += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
      continue;
    }
    if (!inSingle && !inDouble) {
      if (ch === '[' || ch === '{' || ch === '(') depth++;
      else if (ch === ']' || ch === '}' || ch === ')') depth = Math.max(0, depth - 1);
      else if ((ch === ',' || ch === '\n' || ch === ';') && depth === 0) {
        if (current.trim()) parts.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());

  return parts.map((part) => {
    const eqIdx = part.indexOf('=');
    if (eqIdx > 0) {
      const lhs = part.slice(0, eqIdx).trim();
      const rhs = part.slice(eqIdx + 1).trim();
      if (/^[A-Za-z_]\w*$/.test(lhs) && rhs.length > 0) {
        return { name: lhs, rawValue: rhs };
      }
    }
    return { rawValue: part };
  });
}

function parseJsonArrayOrNull(raw: string): unknown[] | null {
  try {
    const normalized = raw.replace(/\bNone\b/g, 'null').replace(/'/g, '"');
    const parsed = JSON.parse(normalized);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function toJavaExpr(
  rawValue: string,
  javaType: string,
  helpersNeeded: Set<'TreeNode' | 'ListNode'>
): string | null {
  const t = javaType.replace(/\s+/g, ' ').trim();
  const v = rawValue.trim();

  if (t === 'int' || t === 'Integer') {
    return /^-?\d+$/.test(v) ? v : null;
  }
  if (t === 'long' || t === 'Long') {
    return /^-?\d+L?$/i.test(v) ? (v.endsWith('L') || v.endsWith('l') ? v : `${v}L`) : null;
  }
  if (t === 'double' || t === 'Double' || t === 'float' || t === 'Float') {
    return /^-?\d+(\.\d+)?$/.test(v) ? (t.toLowerCase() === 'float' ? `${v}f` : v) : null;
  }
  if (t === 'boolean' || t === 'Boolean') {
    if (/^(true|false)$/i.test(v)) return v.toLowerCase();
    return null;
  }
  if (t === 'char') {
    const inner = v.replace(/^['"]|['"]$/g, '');
    return inner.length === 1 ? `'${inner}'` : null;
  }
  if (t === 'String') {
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      return `"${v.slice(1, -1).replace(/"/g, '\\"')}"`;
    }
    return `"${v.replace(/"/g, '\\"')}"`;
  }
  if (t === 'int[]') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr || !arr.every((x) => typeof x === 'number')) return null;
    return `new int[]{${arr.join(', ')}}`;
  }
  if (t === 'long[]') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr || !arr.every((x) => typeof x === 'number')) return null;
    return `new long[]{${arr.map((x) => `${x}L`).join(', ')}}`;
  }
  if (t === 'double[]') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr || !arr.every((x) => typeof x === 'number')) return null;
    return `new double[]{${arr.join(', ')}}`;
  }
  if (t === 'boolean[]') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr || !arr.every((x) => typeof x === 'boolean')) return null;
    return `new boolean[]{${arr.join(', ')}}`;
  }
  if (t === 'String[]') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr) return null;
    return `new String[]{${arr.map((x) => `"${String(x).replace(/"/g, '\\"')}"`).join(', ')}}`;
  }
  if (t === 'int[][]') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr || !arr.every((r) => Array.isArray(r) && r.every((x) => typeof x === 'number'))) {
      return null;
    }
    const rows = arr.map((r) => `{${(r as number[]).join(', ')}}`);
    return `new int[][]{${rows.join(', ')}}`;
  }
  if (t === 'char[][]') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr || !arr.every((r) => Array.isArray(r))) return null;
    const rows = arr.map((r) => `{${(r as unknown[]).map((c) => `'${String(c).slice(0, 1)}'`).join(', ')}}`);
    return `new char[][]{${rows.join(', ')}}`;
  }
  if (t === 'List<Integer>') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr || !arr.every((x) => typeof x === 'number')) return null;
    return `java.util.Arrays.asList(${arr.join(', ')})`;
  }
  if (t === 'List<String>') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr) return null;
    return `java.util.Arrays.asList(${arr.map((x) => `"${String(x).replace(/"/g, '\\"')}"`).join(', ')})`;
  }
  if (t === 'List<List<Integer>>') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr || !arr.every((r) => Array.isArray(r))) return null;
    const rows = arr.map((r) => `java.util.Arrays.asList(${(r as unknown[]).join(', ')})`);
    return `java.util.Arrays.asList(${rows.join(', ')})`;
  }
  if (t === 'ListNode') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr) return null;
    helpersNeeded.add('ListNode');
    const nums = arr.filter((x) => typeof x === 'number');
    return `_pebbleBuildList(new int[]{${nums.join(', ')}})`;
  }
  if (t === 'TreeNode') {
    const arr = parseJsonArrayOrNull(v);
    if (!arr) return null;
    helpersNeeded.add('TreeNode');
    const tokens = arr.map((x) => (x === null ? 'null' : String(Number(x))));
    return `_pebbleBuildTree(new Integer[]{${tokens.join(', ')}})`;
  }
  return null;
}

function findJavaTargetMethod(code: string): JavaMethodSignature | null {
  const classMatch = code.match(/\b(?:public\s+)?class\s+([A-Za-z_]\w*)/);
  const className = classMatch?.[1] || 'Solution';

  const methodRegex =
    /(?:public|private|protected)?\s*(static\s+)?([\w<>\[\],\s]+?)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{/g;

  for (const m of code.matchAll(methodRegex)) {
    const isStatic = Boolean(m[1]);
    const returnType = m[2].trim();
    const methodName = m[3].trim();
    const paramsRaw = m[4].trim();

    if (
      !methodName ||
      methodName === 'main' ||
      methodName === className ||
      ['if', 'while', 'for', 'switch', 'catch'].includes(methodName) ||
      returnType === 'new' ||
      returnType === 'class'
    ) {
      continue;
    }

    const params: JavaParam[] = [];
    if (paramsRaw) {
      for (const p of paramsRaw.split(',')) {
        const clean = p.trim();
        if (!clean) continue;
        const lastSpace = clean.lastIndexOf(' ');
        if (lastSpace === -1) continue;
        params.push({
          type: clean.slice(0, lastSpace).trim(),
          name: clean.slice(lastSpace + 1).trim(),
        });
      }
    }

    return { className, isStatic, returnType, methodName, params };
  }

  return null;
}

function preflightJava(code: string, sampleInput: string): PreflightResult {
  const hasMain = /\bpublic\s+static\s+void\s+main\s*\(\s*String(?:\s*\[\s*\]|\s*\.\.\.)\s*\w*\s*\)/.test(code);
  const publicClassMatch = code.match(/\bpublic\s+class\s+([A-Za-z_]\w*)/);
  const publicClassName = publicClassMatch?.[1];

  if (hasMain) {
    if (!publicClassName || publicClassName === 'Main') {
      return { ok: true, code, wrapped: false, detectedClassName: publicClassName || 'Main' };
    }
    // Keep user line numbers 1..N intact: drop `public` from their class and append `public class Main`
    const normalized = code.replace(/\bpublic\s+class\s+/, 'class ');
    const wrapped = `${normalized}\n\npublic class Main {\n  public static void main(String[] args) throws Exception {\n    ${publicClassName}.main(args);\n  }\n}\n`;
    return { ok: true, code: wrapped, wrapped: true, detectedClassName: publicClassName };
  }

  const sig = findJavaTargetMethod(code);
  if (!sig) {
    return {
      ok: false,
      errorTitle: 'No runnable entry point found',
      errorMessage:
        'Your Java code has no main method. Add `public static void main(String[] args)` or define a method in `class Solution` with Sample input.',
    };
  }

  const parsedArgs = splitTopLevelSampleArgs(sampleInput);
  if (sig.params.length > 0 && parsedArgs.length < sig.params.length) {
    return {
      ok: false,
      needsSampleInput: true,
      errorTitle: 'Sample input needed',
      errorMessage: `Enter sample input for ${sig.methodName}(${sig.params
        .map((p) => `${p.type} ${p.name}`)
        .join(', ')}), e.g. nums = [2,7,11,15], target = 9`,
    };
  }

  const helpersNeeded = new Set<'TreeNode' | 'ListNode'>();
  const javaArgExprs: string[] = [];

  for (let i = 0; i < sig.params.length; i++) {
    const param = sig.params[i];
    const named = parsedArgs.find((a) => a.name === param.name);
    const candidate = named ?? parsedArgs[i];
    if (!candidate) {
      return {
        ok: false,
        needsSampleInput: true,
        errorTitle: 'Sample input needed',
        errorMessage: `Enter sample input for parameter '${param.name}' (${param.type}), e.g. nums = [2,7,11,15], target = 9`,
      };
    }
    const expr = toJavaExpr(candidate.rawValue, param.type, helpersNeeded);
    if (!expr) {
      return {
        ok: false,
        needsSampleInput: true,
        errorTitle: 'Could not parse Sample input',
        errorMessage: `Could not convert "${candidate.rawValue}" into Java ${param.type} for '${param.name}'.`,
      };
    }
    javaArgExprs.push(expr);
  }

  const normalizedUserCode = code.replace(/\bpublic\s+class\s+/g, 'class ');
  const hasListNodeDef = /\bclass\s+ListNode\b/.test(code);
  const hasTreeNodeDef = /\bclass\s+TreeNode\b/.test(code);

  const helperDefs: string[] = [];
  if (helpersNeeded.has('ListNode') && !hasListNodeDef) {
    helperDefs.push(
      'class ListNode { int val; ListNode next; ListNode(int v) { val = v; } }'
    );
  }
  if (helpersNeeded.has('TreeNode') && !hasTreeNodeDef) {
    helperDefs.push(
      'class TreeNode { int val; TreeNode left, right; TreeNode(int v) { val = v; } }'
    );
  }

  const builderMethods: string[] = [];
  if (helpersNeeded.has('ListNode')) {
    builderMethods.push(
      '  static ListNode _pebbleBuildList(int[] arr) { ListNode d = new ListNode(0), c = d; for (int x : arr) { c.next = new ListNode(x); c = c.next; } return d.next; }'
    );
  }
  if (helpersNeeded.has('TreeNode')) {
    builderMethods.push(
      '  static TreeNode _pebbleBuildTree(Integer[] arr) { if (arr.length == 0 || arr[0] == null) return null; TreeNode r = new TreeNode(arr[0]); java.util.Queue<TreeNode> q = new java.util.LinkedList<>(); q.add(r); int i = 1; while (!q.isEmpty() && i < arr.length) { TreeNode c = q.poll(); if (i < arr.length && arr[i] != null) { c.left = new TreeNode(arr[i]); q.add(c.left); } i++; if (i < arr.length && arr[i] != null) { c.right = new TreeNode(arr[i]); q.add(c.right); } i++; } return r; }'
    );
  }

  const callTarget = sig.isStatic
    ? `${sig.className}.${sig.methodName}(${javaArgExprs.join(', ')})`
    : `new ${sig.className}().${sig.methodName}(${javaArgExprs.join(', ')})`;

  let callBody: string;
  if (sig.returnType === 'void') {
    callBody = `    ${callTarget};`;
  } else if (sig.returnType.endsWith('[][]')) {
    callBody = `    System.out.println(java.util.Arrays.deepToString(${callTarget}));`;
  } else if (sig.returnType.endsWith('[]')) {
    callBody = `    System.out.println(java.util.Arrays.toString(${callTarget}));`;
  } else {
    callBody = `    System.out.println(${callTarget});`;
  }

  const wrapper = [
    normalizedUserCode,
    '',
    ...helperDefs,
    'public class Main {',
    ...builderMethods,
    '  public static void main(String[] args) throws Exception {',
    callBody,
    '  }',
    '}',
  ].join('\n');

  return {
    ok: true,
    code: wrapper,
    wrapped: true,
    detectedClassName: sig.className,
    targetMethod: sig.methodName,
  };
}

function preflightPython(code: string, sampleInput: string): PreflightResult {
  const lines = code.split('\n');
  const hasTopLevelCall = lines.some((l) => {
    const trimmed = l.trim();
    if (!trimmed || trimmed.startsWith('#') || /^\s/.test(l)) return false;
    if (/^(def|class|import|from)\b/.test(trimmed)) return false;
    return true;
  });

  if (hasTopLevelCall) {
    return { ok: true, code, wrapped: false };
  }

  const classMatch = code.match(/^\s*class\s+([A-Za-z_]\w*)/m);
  const defMatch = code.match(/^\s*def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:/m);
  if (!defMatch) {
    return { ok: true, code, wrapped: false };
  }

  const fnName = defMatch[1];
  const rawParamEntries = defMatch[2]
    .split(',')
    .map((p) => {
      const [namePart, ...rest] = p.split(':');
      return {
        name: namePart.split('=')[0].trim(),
        annotation: rest.join(':').trim(),
      };
    })
    .filter((p) => p.name && p.name !== 'self' && p.name !== 'cls');
  const rawParams = rawParamEntries.map((p) => p.name);

  const parsedArgs = splitTopLevelSampleArgs(sampleInput);
  if (rawParams.length > 0 && parsedArgs.length < rawParams.length) {
    return {
      ok: false,
      needsSampleInput: true,
      errorTitle: 'Sample input needed',
      errorMessage: `Enter sample input for ${fnName}(${rawParams.join(', ')}), e.g. nums = [2,7,11,15], target = 9`,
    };
  }

  let needsListBuilder = false;
  let needsTreeBuilder = false;
  const argList = rawParamEntries.map((pEntry, idx) => {
    const named = parsedArgs.find((a) => a.name === pEntry.name);
    const val = (named ?? parsedArgs[idx])?.rawValue ?? 'None';
    const isListParam =
      /ListNode/i.test(pEntry.annotation) ||
      (/^(head|l1|l2|list1|list2)$/i.test(pEntry.name) && val.trim().startsWith('['));
    const isTreeParam =
      /TreeNode/i.test(pEntry.annotation) ||
      (/^(root|tree)$/i.test(pEntry.name) && val.trim().startsWith('['));
    if (isListParam && val.trim().startsWith('[')) {
      needsListBuilder = true;
      return `_pebble_build_list(${val})`;
    }
    if (isTreeParam && val.trim().startsWith('[')) {
      needsTreeBuilder = true;
      return `_pebble_build_tree(${val.replace(/\bnull\b/g, 'None')})`;
    }
    return val;
  });

  const pyHelpers: string[] = [];
  if (needsListBuilder) {
    if (!/\bclass\s+ListNode\b/.test(code)) {
      pyHelpers.push('class ListNode:\n    def __init__(self, val=0, next=None):\n        self.val = val\n        self.next = next');
    }
    pyHelpers.push(
      'def _pebble_build_list(arr):\n    d = ListNode(0)\n    c = d\n    for x in arr:\n        c.next = ListNode(x)\n        c = c.next\n    return d.next'
    );
  }
  if (needsTreeBuilder) {
    if (!/\bclass\s+TreeNode\b/.test(code)) {
      pyHelpers.push('class TreeNode:\n    def __init__(self, val=0, left=None, right=None):\n        self.val = val\n        self.left = left\n        self.right = right');
    }
    pyHelpers.push(
      'def _pebble_build_tree(arr):\n    if not arr or arr[0] is None: return None\n    r = TreeNode(arr[0])\n    q = [r]\n    i = 1\n    while q and i < len(arr):\n        c = q.pop(0)\n        if i < len(arr) and arr[i] is not None:\n            c.left = TreeNode(arr[i])\n            q.append(c.left)\n        i += 1\n        if i < len(arr) and arr[i] is not None:\n            c.right = TreeNode(arr[i])\n            q.append(c.right)\n        i += 1\n    return r'
    );
  }

  const invocation = classMatch
    ? `${classMatch[1]}().${fnName}(${argList.join(', ')})`
    : `${fnName}(${argList.join(', ')})`;

  const helperBlock = pyHelpers.length > 0 ? `\n\n${pyHelpers.join('\n\n')}` : '';

  return {
    ok: true,
    code: `${code}${helperBlock}\n\nprint(${invocation})\n`,
    wrapped: true,
    targetMethod: fnName,
  };
}

function preflightJs(code: string, sampleInput: string): PreflightResult {
  const fnMatch = code.match(/\bfunction\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/);
  if (!fnMatch) {
    return { ok: true, code, wrapped: false };
  }
  const fnName = fnMatch[1];
  const afterDef = code.slice((fnMatch.index ?? 0) + fnMatch[0].length);
  const hasCall = new RegExp(`\\b${fnName}\\s*\\(`).test(afterDef) || /\bconsole\.log\s*\(/.test(code);
  if (hasCall) {
    return { ok: true, code, wrapped: false };
  }

  const params = fnMatch[2]
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const parsedArgs = splitTopLevelSampleArgs(sampleInput);
  if (params.length > 0 && parsedArgs.length < params.length) {
    return {
      ok: false,
      needsSampleInput: true,
      errorTitle: 'Sample input needed',
      errorMessage: `Enter sample input for ${fnName}(${params.join(', ')}), e.g. nums = [2,7,11,15], target = 9`,
    };
  }

  const argList = params.map((pName, idx) => {
    const named = parsedArgs.find((a) => a.name === pName);
    return (named ?? parsedArgs[idx])?.rawValue ?? 'null';
  });

  return {
    ok: true,
    code: `${code}\n\nconsole.log(JSON.stringify(${fnName}(${argList.join(', ')})));\n`,
    wrapped: true,
    targetMethod: fnName,
  };
}

export function preflightPlaygroundCode(
  language: PlaygroundLanguage | 'javascript',
  code: string,
  sampleInput: string
): PreflightResult {
  const normalized = normalizeCode(code);
  if (language === 'java') return preflightJava(normalized, sampleInput);
  if (language === 'python') return preflightPython(normalized, sampleInput);
  if (language === 'javascript') return preflightJs(normalized, sampleInput);
  return { ok: true, code: normalized, wrapped: false };
}
