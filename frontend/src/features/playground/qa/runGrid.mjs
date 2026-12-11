import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(
  'C:\\Users\\parve\\AppData\\Local\\npm-cache\\_npx\\e41f203b7505f1fb\\node_modules\\playwright'
);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(HERE, '../../../..');
const ROOT_DIR = path.resolve(FRONTEND_DIR, '..');
const PY_EXE = path.resolve(ROOT_DIR, '..', 'venv', 'Scripts', 'python.exe');
const VARIANT_SCRIPT = path.join(ROOT_DIR, 'tests', 'playground', 'variants', 'run_variants.py');
const TRACES_JSON = path.join(ROOT_DIR, 'tests', 'playground', 'variants', 'variant_traces.json');

console.log('1. Running real backend tracers on 20x3 variant grid...');
const pyRes = spawnSync(PY_EXE, [VARIANT_SCRIPT], { cwd: ROOT_DIR, encoding: 'utf8' });
if (pyRes.status !== 0) {
  console.error(pyRes.stdout, pyRes.stderr);
  process.exit(1);
}

const traces = JSON.parse(fs.readFileSync(TRACES_JSON, 'utf8'));
const items = Object.values(traces);

const vite = spawn('npx', ['vite', '--port', '4176', '--strictPort'], {
  cwd: FRONTEND_DIR,
  shell: true,
  stdio: 'ignore',
});

async function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Vite server did not start in time');
}

const EXPECTED_CONTENT = {
  bfs_adj_list: { kind: 'graph', vertices: 4, traversal: true },
  bfs_adj_matrix: { kind: 'graph', vertices: 4, traversal: true },
  bfs_edge_list: { kind: 'graph', vertices: 4, traversal: true },
  bfs_string_labels: { kind: 'graph', vertices: 5, traversal: true },
  bfs_incremental_isolated: { kind: 'graph', vertices: 5, traversal: true },
  bfs_1_indexed: { kind: 'graph', vertices: 5, traversal: true },
  tree_hand_built: { kind: 'tree', nodesByLang: { python: 5, java: 4 } },
  tree_bst_insert: { kind: 'tree', nodes: 5 },
  tree_level_order_array: { kind: 'tree', nodes: 4 },
  tree_dict_or_map: { kind: 'tree', nodes: 4 },
  heap_library_min: { kind: 'heap' },
  heap_library_max: { kind: 'heap' },
  heap_hand_written: { kind: 'heap' },
  heap_sort: { kind: 'heap' },
  matrix_spiral: { kind: 'matrix', rows: 3, cols: 3, traversal: true },
  matrix_rotate: { kind: 'matrix', rows: 3, cols: 3 },
  matrix_zigzag: { kind: 'matrix', rows: 3, cols: 3 },
  recursion_factorial: { kind: 'recursion', minFrames: 2 },
  recursion_fibonacci: { kind: 'recursion', minFrames: 2, hasRecTree: true },
  recursion_sum_digits: { kind: 'recursion', minFrames: 2 },
  real_p1_bfs_graph: { kind: 'graph', vertices: 6, traversal: true, minSteps: 25 },
  real_p3_factorial: { kind: 'recursion', minFrames: 2 },
};

const REAL_TRACES_JSON = path.join(ROOT_DIR, 'tests', 'playground', 'real', 'real_traces.json');
if (fs.existsSync(REAL_TRACES_JSON)) {
  const realTraces = JSON.parse(fs.readFileSync(REAL_TRACES_JSON, 'utf8'));
  if (realTraces.p1_bfs_graph?.res) {
    items.push({
      id: 'real_p1_bfs_graph_java',
      variant: 'real_p1_bfs_graph',
      language: 'java',
      expected_panel: 'panel-graph',
      exec_status: realTraces.p1_bfs_graph.res.status,
      step_count: realTraces.p1_bfs_graph.res.trace_steps?.length ?? 0,
      trace_steps: realTraces.p1_bfs_graph.res.trace_steps ?? [],
      code: realTraces.p1_bfs_graph.code,
      stdout: realTraces.p1_bfs_graph.res.stdout ?? '',
    });
  }
  if (realTraces.p3_factorial?.res) {
    items.push({
      id: 'real_p3_factorial_java',
      variant: 'real_p3_factorial',
      language: 'java',
      expected_panel: 'panel-callStack',
      exec_status: realTraces.p3_factorial.res.status,
      step_count: realTraces.p3_factorial.res.trace_steps?.length ?? 0,
      trace_steps: realTraces.p3_factorial.res.trace_steps ?? [],
      code: realTraces.p3_factorial.code,
      stdout: realTraces.p3_factorial.res.stdout ?? '',
    });
  }
  if (realTraces.p2_spiral_matrix?.res) {
    items.push({
      id: 'real_p2_spiral_matrix_cpp',
      variant: 'real_p2_spiral_matrix',
      language: 'cpp',
      expected_panel: 'panel-matrix',
      exec_status: realTraces.p2_spiral_matrix.res.status,
      step_count: realTraces.p2_spiral_matrix.res.trace_steps?.length ?? 0,
      trace_steps: realTraces.p2_spiral_matrix.res.trace_steps ?? [],
      code: realTraces.p2_spiral_matrix.code,
      stdout: realTraces.p2_spiral_matrix.res.stdout ?? '',
    });
  }
}

const results = [];
try {
  await waitForServer('http://localhost:4176/');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto('http://localhost:4176/?qa=1#playground/gallery', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.__PEBBLE_LOAD_QA__ === 'function');

  for (const item of items) {
    if (item.exec_status !== 'ok' || !item.trace_steps?.length) {
      results.push({
        variant: item.variant,
        language: item.language,
        status: 'FAIL',
        layer: 'tracer',
        detail: `${item.exec_status} (steps=${item.step_count})`,
        checks: 'tracer-fail',
      });
      continue;
    }

    const totalSteps = await page.evaluate((payload) => window.__PEBBLE_LOAD_QA__(payload), {
      id: item.id,
      trace_steps: item.trace_steps,
      code: item.code,
      language: item.language,
      mode: 'code',
      title: item.id,
      sampleInput: '',
      stdout: item.stdout || '',
    });
    await page.waitForSelector(`[data-qa-id="${item.id}"]`);
    await page.waitForTimeout(60);

    const midStep = Math.floor(totalSteps / 2);
    const lastStep = Math.max(0, totalSteps - 1);
    const stepIndices = totalSteps > 2 ? [0, Math.min(2, lastStep), midStep, lastStep] : [0];
    const observedPanels = new Set();
    const stateSignatures = new Set();
    let nullInVars = false;
    let step1GraphCount = null;
    let lastTreeCount = null;
    let heapTreeEqArray = null;
    let matrixDims = null;
    let maxStackFrames = 0;
    let sawRecTree = false;
    let chipText = '';
    let codeAlignFail = null;
    let consoleOk = true;
    const nodeDistinctStates = new Set();
    let sawQueueAndOutput = false;
    let boundsClipped = false;

    for (let sPos = 0; sPos < stepIndices.length; sPos++) {
      const idx = stepIndices[sPos];
      if (idx > 0) {
        await page.evaluate((stepIdx) => {
          const slider = document.querySelector('input[type="range"]');
          if (slider) {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            setter.call(slider, String(stepIdx));
            slider.dispatchEvent(new Event('input', { bubbles: true }));
            slider.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }, idx);
        await page.waitForTimeout(45);
      }

      const snap = await page.evaluate(() => {
        const panels = Array.from(document.querySelectorAll('[data-testid^="panel-"]')).map((el) =>
          el.getAttribute('data-testid')
        );
        const varsStrip = document.querySelector('[aria-label="Variables"]');
        const inputCard = document.querySelector('[data-testid="input-card"]');
        const text = `${varsStrip ? varsStrip.innerText : ''} ${inputCard ? inputCard.innerText : ''}`;
        const hasNull = /\b(null|None|undefined)\b/.test(text);

        const graphNodes = document.querySelectorAll('[data-testid="panel-graph"] [data-testid^="node-"]');
        const treeNodes = document.querySelectorAll('[data-testid="panel-tree"] [data-testid^="node-"]');
        const heapTreeNodes = document.querySelectorAll('[data-testid="heap-tree"] [data-testid^="node-"]');
        const heapArrayCells = document.querySelectorAll('[data-testid="heap-array"] [data-testid^="heap-array-cell-"]');
        const heapActiveArrayCells = document.querySelectorAll('[data-testid="heap-array"] [data-testid^="heap-array-cell-"]:not([data-state="sorted"])');
        const matrixGrid = document.querySelector('[data-testid="matrix-grid"]');
        const matrixCells = document.querySelectorAll('[data-testid^="matrix-cell-"]');
        const stackFrames = document.querySelectorAll('[data-testid^="stack-frame-"]');
        const chip = document.querySelector('[data-testid="pattern-chip"]')?.textContent?.trim() || '';
        const activeCodeRow = document.querySelector('[data-testid="code-line-row"][data-active="true"]');
        const activeCodeText = activeCodeRow ? (activeCodeRow.querySelector('span:last-child')?.textContent?.trim() || '') : null;
        const consolePanel = document.querySelector('[data-testid="panel-console"]');
        const consoleText = consolePanel ? consolePanel.innerText : '';

        const states = Array.from(document.querySelectorAll('[data-state]')).map((el) =>
          `${el.getAttribute('data-testid')}:${el.getAttribute('data-state')}`
        );
        const nodeStates = Array.from(document.querySelectorAll('[data-testid="panel-graph"] [data-testid^="node-"]')).map(
          (el) => el.getAttribute('data-state')
        );

        let clippedInsideCard = false;
        const graphPanel = document.querySelector('[data-testid="panel-graph"]');
        if (graphPanel) {
          const pr = graphPanel.getBoundingClientRect();
          for (const n of graphNodes) {
            const nr = n.getBoundingClientRect();
            if (nr.top < pr.top - 2 || nr.bottom > pr.bottom + 2 || nr.left < pr.left - 2 || nr.right > pr.right + 2) {
              clippedInsideCard = true;
            }
          }
        }

        return {
          panels,
          hasNull,
          graphNodeCount: graphNodes.length,
          treeNodeCount: treeNodes.length,
          heapTreeCount: heapTreeNodes.length,
          heapArrayCount: heapArrayCells.length,
          heapActiveArrayCount: heapActiveArrayCells.length,
          matrixRows: matrixGrid ? Number(matrixGrid.getAttribute('data-rows')) : 0,
          matrixCols: matrixGrid ? Number(matrixGrid.getAttribute('data-cols')) : 0,
          matrixCellCount: matrixCells.length,
          stackFrameCount: stackFrames.length,
          chip,
          activeCodeText,
          consoleText,
          stateSig: states.join('|'),
          nodeStates,
          clippedInsideCard,
        };
      });
      snap.panels.forEach((p) => observedPanels.add(p));
      if (snap.hasNull) nullInVars = true;
      if (snap.stateSig) stateSignatures.add(snap.stateSig);
      snap.nodeStates.forEach((st) => st && nodeDistinctStates.add(st));
      if (snap.stackFrameCount > maxStackFrames) maxStackFrames = snap.stackFrameCount;
      if (snap.panels.includes('panel-recursionTree')) sawRecTree = true;
      if (snap.chip) chipText = snap.chip;
      if (snap.panels.includes('panel-queue') && snap.panels.includes('panel-outputOrder')) {
        sawQueueAndOutput = true;
      }
      if (snap.clippedInsideCard) boundsClipped = true;
      if (snap.activeCodeText !== null && (!snap.activeCodeText || /^(\/\/|#|\/\*|\*)/.test(snap.activeCodeText))) {
        codeAlignFail = `stepIdx=${idx} highlighted blank/comment line`;
      }
      if (idx === 0) step1GraphCount = snap.graphNodeCount;
      if (idx === lastStep) {
        lastTreeCount = snap.treeNodeCount;
        const cleanOut = (item.stdout || '').split(/\r?\n/).filter((l) => !l.trimStart().startsWith('PEBBLE_TRACE:')).join('\n').trim();
        if (cleanOut) {
          const firstLine = cleanOut.split(/\r?\n/)[0].trim();
          if (!snap.consoleText.includes(firstLine)) consoleOk = false;
        }
      }
      if (snap.heapArrayCount > 0 || snap.heapTreeCount > 0) {
        if (heapTreeEqArray === null) heapTreeEqArray = true;
        if (snap.heapTreeCount !== snap.heapActiveArrayCount) heapTreeEqArray = false;
      }
      if (snap.matrixRows > 0 && snap.matrixCols > 0) {
        matrixDims = { rows: snap.matrixRows, cols: snap.matrixCols, cells: snap.matrixCellCount };
      }
    }

    const panelList = [...observedPanels];
    const spec = EXPECTED_CONTENT[item.variant];
    let contentFail = null;
    const checksPassed = [];

    if (codeAlignFail) {
      contentFail = `code-pointer: ${codeAlignFail}`;
    } else if (!consoleOk) {
      contentFail = `console: missing printed output on last step`;
    } else if (boundsClipped) {
      contentFail = `layout: graph node clipped outside card`;
    } else if (spec?.kind === 'graph') {
      if (step1GraphCount !== spec.vertices) {
        contentFail = `check(a): step1 graph nodes=${step1GraphCount}, expected ${spec.vertices}`;
      } else {
        checksPassed.push(`a:V=${step1GraphCount}`);
      }
      if (!contentFail && spec.traversal && stateSignatures.size < 2) {
        contentFail = `check(e): data-state never changed during traversal`;
      } else if (spec.traversal) {
        checksPassed.push(`e:states=${nodeDistinctStates.size || stateSignatures.size}`);
      }
      if (!contentFail && spec.minSteps && totalSteps < spec.minSteps) {
        contentFail = `graph-steps: ${totalSteps} < ${spec.minSteps}`;
      }
      if (!contentFail && !sawQueueAndOutput) {
        contentFail = `graph-panels: missing panel-queue or panel-outputOrder`;
      }
    } else if (spec?.kind === 'recursion') {
      if (!/recursion/i.test(chipText)) {
        contentFail = `recursion-chip: got "${chipText}", expected Recursion`;
      } else if (maxStackFrames < (spec.minFrames ?? 2)) {
        contentFail = `recursion-frames: max=${maxStackFrames} < ${spec.minFrames ?? 2}`;
      } else if (spec.hasRecTree && !sawRecTree) {
        contentFail = `recursion-tree: missing panel-recursionTree`;
      } else {
        checksPassed.push(`rec:depth=${maxStackFrames}`);
      }
    } else if (spec?.kind === 'tree') {
      const expectedNodes = spec.nodesByLang ? (spec.nodesByLang[item.language] ?? 5) : spec.nodes;
      if (lastTreeCount !== expectedNodes) {
        contentFail = `check(b): last tree nodes=${lastTreeCount}, expected ${expectedNodes}`;
      } else {
        checksPassed.push(`b:N=${lastTreeCount}`);
      }
    } else if (spec?.kind === 'heap') {
      if (heapTreeEqArray !== true) {
        contentFail = `check(c): heap tree/array count mismatch or empty`;
      } else {
        checksPassed.push(`c:tree=arr`);
      }
    } else if (spec?.kind === 'matrix') {
      if (!matrixDims || matrixDims.rows !== spec.rows || matrixDims.cols !== spec.cols) {
        contentFail = `check(d): matrix dims=${matrixDims?.rows}x${matrixDims?.cols}, expected ${spec.rows}x${spec.cols}`;
      } else {
        checksPassed.push(`d:${matrixDims.rows}x${matrixDims.cols}`);
      }
      if (!contentFail && spec.traversal && stateSignatures.size < 2) {
        contentFail = `check(e): matrix data-state never changed during traversal`;
      } else if (spec.traversal) {
        checksPassed.push(`e:states=${stateSignatures.size}`);
      }
    }

    if (panelList.length === 0) {
      results.push({
        variant: item.variant,
        language: item.language,
        status: 'FAIL',
        layer: 'renderer',
        detail: 'empty stage',
        checks: 'empty',
      });
    } else if (!panelList.includes(item.expected_panel)) {
      results.push({
        variant: item.variant,
        language: item.language,
        status: 'FAIL',
        layer: 'adapter/detector',
        detail: `expected ${item.expected_panel}, got [${panelList.join(',')}]`,
        checks: checksPassed.join(','),
      });
    } else if (nullInVars) {
      results.push({
        variant: item.variant,
        language: item.language,
        status: 'FAIL',
        layer: 'variables',
        detail: 'null/None/undefined in vars/input',
        checks: checksPassed.join(','),
      });
    } else if (contentFail) {
      results.push({
        variant: item.variant,
        language: item.language,
        status: 'FAIL',
        layer: 'structure-content',
        detail: contentFail,
        checks: contentFail,
      });
    } else {
      results.push({
        variant: item.variant,
        language: item.language,
        status: 'OK',
        layer: 'none',
        detail: panelList.join(','),
        checks: checksPassed.join(', ') || 'panel-ok',
      });
    }
  }

  await browser.close();
} finally {
  vite.kill();
}

// Print Grid
const variants = [...new Set(results.map((r) => r.variant))];
console.log('\n=== PLAYGROUND VARIANT GRID ===');
console.log('Variant'.padEnd(28) + '| Python | Java   | C++    | Structure Checks / First Failing Layer');
console.log('-'.repeat(110));
let pyJavaFails = 0;
for (const v of variants) {
  const byLang = {};
  for (const l of ['python', 'java', 'cpp']) {
    byLang[l] = results.find((r) => r.variant === v && r.language === l);
  }
  const py = byLang.python;
  const ja = byLang.java;
  const cp = byLang.cpp;
  if (py && py.status !== 'OK') pyJavaFails++;
  if (ja && ja.status !== 'OK') pyJavaFails++;
  const notes = [py, ja, cp]
    .filter((x) => x && x.status !== 'OK')
    .map((x) => `${x.language}:${x.layer}(${x.detail})`)
    .join('; ');
  const okChecks = py?.status === 'OK' ? py.checks : '';
  console.log(
    v.padEnd(28) +
      `| ${(py?.status ?? 'MISSING').padEnd(6)} | ${(ja?.status ?? 'MISSING').padEnd(6)} | ${(cp?.status ?? 'MISSING').padEnd(6)} | ${notes || okChecks}`
  );
}
console.log(`\nPython+Java failures: ${pyJavaFails}`);
if (pyJavaFails > 0) process.exit(1);
