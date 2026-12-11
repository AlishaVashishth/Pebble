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
const QA_DIR = path.join(ROOT_DIR, 'qa-report');
const SHOTS_DIR = path.join(QA_DIR, 'screenshots');

fs.mkdirSync(SHOTS_DIR, { recursive: true });

if (!fs.existsSync(TRACES_JSON)) {
  console.log('1. Running real backend tracers...');
  const pyRes = spawnSync(PY_EXE, [VARIANT_SCRIPT], { cwd: ROOT_DIR, encoding: 'utf8' });
  if (pyRes.status !== 0) {
    console.error(pyRes.stdout, pyRes.stderr);
    process.exit(1);
  }
} else {
  console.log('1. Using real backend traces from variant_traces.json');
}

const TARGET_VARIANTS = new Set([
  'heap_library_min',
  'heap_library_max',
  'heap_hand_written',
  'heap_sort',
  'matrix_spiral',
  'matrix_rotate',
  'bfs_adj_list',
  'bfs_adj_matrix',
  'bfs_incremental_isolated',
  'tree_hand_built',
  'tree_bst_insert',
  'recursion_factorial',
  'recursion_fibonacci',
]);

const EXPECTED = {
  heap_library_min: { kind: 'heap' },
  heap_library_max: { kind: 'heap' },
  heap_hand_written: { kind: 'heap' },
  heap_sort: { kind: 'heap' },
  matrix_spiral: { kind: 'matrix', rows: 3, cols: 3, spiral: true },
  matrix_rotate: { kind: 'matrix', rows: 3, cols: 3 },
  bfs_adj_list: { kind: 'graph', vertices: 4 },
  bfs_adj_matrix: { kind: 'graph', vertices: 4, toggle: true },
  bfs_incremental_isolated: { kind: 'graph', vertices: 5 },
  tree_hand_built: { kind: 'tree', nodesByLang: { python: 5, java: 4 } },
  tree_bst_insert: { kind: 'tree', nodes: 5, growing: true },
  recursion_factorial: { kind: 'recursion' },
  recursion_fibonacci: { kind: 'recursion' },
  real_p1_bfs_graph: { kind: 'graph', vertices: 6 },
  real_p3_factorial: { kind: 'recursion' },
};

const traces = JSON.parse(fs.readFileSync(TRACES_JSON, 'utf8'));
const items = Object.values(traces).filter(
  (it) => TARGET_VARIANTS.has(it.variant) && (it.language === 'python' || it.language === 'java')
);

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
      trace_steps: realTraces.p3_factorial.res.trace_steps ?? [],
      code: realTraces.p3_factorial.code,
      stdout: realTraces.p3_factorial.res.stdout ?? '',
    });
  }
}

const vite = spawn('npx', ['vite', '--port', '4177', '--strictPort'], {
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

const results = [];
try {
  await waitForServer('http://localhost:4177/');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto('http://localhost:4177/?qa=1#playground/gallery', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.__PEBBLE_LOAD_QA__ === 'function');

  let testedControls = false;

  for (const item of items) {
    const failures = [];
    if (item.exec_status !== 'ok' || !item.trace_steps?.length) {
      results.push({ id: item.id, variant: item.variant, language: item.language, status: 'FAIL', failures: ['tracer failed'], shots: {} });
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
    await page.waitForTimeout(70);

    // Verify zoom + focus controls once
    if (!testedControls) {
      testedControls = true;
      const hasZoom = await page.locator('[data-testid="zoom-controls"]').count();
      const hasFocus = await page.locator('[data-testid="focus-toggle"]').count();
      if (!hasZoom || !hasFocus) {
        failures.push('Missing zoom-controls or focus-toggle');
      } else {
        await page.click('[data-testid="focus-toggle"]');
        await page.waitForTimeout(40);
        const codeVisibleAfterFocus = await page.locator('[data-testid="code-pane-wrapper"]').count();
        if (codeVisibleAfterFocus !== 0) failures.push('Focus toggle did not hide code panel');
        await page.click('[data-testid="focus-toggle"]');
        await page.waitForTimeout(40);
      }
    }

    const midStep = Math.floor(totalSteps / 2);
    const lastStep = Math.max(0, totalSteps - 1);
    const checkpoints = [
      { tag: 'step1', idx: 0 },
      { tag: 'mid', idx: midStep },
      { tag: 'last', idx: lastStep },
    ];

    const shots = {};
    let spiralMidOutputCount = 0;
    let spiralLastOutputCount = 0;
    let spiralSawTrail = false;
    let spiralSawBoundary = false;
    let treeStep1Count = 0;
    let treeLastCount = 0;
    let heapSawBoth = false;
    let lastHadOutputCard = false;

    for (const cp of checkpoints) {
      await page.evaluate((stepIdx) => {
        const slider = document.querySelector('input[type="range"]');
        if (slider) {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(slider, String(stepIdx));
          slider.dispatchEvent(new Event('input', { bubbles: true }));
          slider.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, cp.idx);
      await page.waitForTimeout(60);

      const shotName = `views_${item.id}_${cp.tag}.png`;
      await page.screenshot({ path: path.join(SHOTS_DIR, shotName) });
      shots[cp.tag] = `screenshots/${shotName}`;

      const audit = await page.evaluate(() => {
        function parseRgb(str) {
          const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
          return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
        }
        function lum([r, g, b]) {
          const a = [r, g, b].map((v) => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
          });
          return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
        }
        function contrast(c1, c2) {
          const l1 = lum(c1), l2 = lum(c2);
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        }
        function effectiveBg(el) {
          let cur = el;
          while (cur) {
            const bg = getComputedStyle(cur).backgroundColor;
            if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
              const rgb = parseRgb(bg);
              if (rgb) return rgb;
            }
            cur = cur.parentElement;
          }
          return [255, 255, 255];
        }

        const varsStrip = document.querySelector('[aria-label="Variables"]');
        const inputCard = document.querySelector('[data-testid="input-card"]');
        const varsText = `${varsStrip ? varsStrip.innerText : ''} ${inputCard ? inputCard.innerText : ''}`;
        const hasNull = /\b(null|None|undefined)\b/.test(varsText);

        const heapTreeNodes = document.querySelectorAll('[data-testid="heap-tree"] [data-testid^="node-"]').length;
        const heapArrayCells = document.querySelectorAll('[data-testid="heap-array"] [data-testid^="heap-array-cell-"]').length;
        const heapKind = document.querySelector('[data-testid="heap-kind"]')?.textContent?.trim() || '';
        const heapCaption = document.querySelector('[data-testid="heap-caption"]');

        const matrixGrid = document.querySelector('[data-testid="matrix-grid"]');
        const matrixRows = matrixGrid ? Number(matrixGrid.getAttribute('data-rows')) : 0;
        const matrixCols = matrixGrid ? Number(matrixGrid.getAttribute('data-cols')) : 0;
        const matrixTrailCount = document.querySelectorAll('[data-testid^="matrix-visit-order-"], [data-testid="matrix-direction-arrow"]').length;
        const matrixBoundary = Boolean(document.querySelector('[data-testid="matrix-boundary-frame"]'));
        const matrixOutputItems = document.querySelectorAll('[data-testid^="matrix-output-item-"]').length;

        const graphNodes = document.querySelectorAll('[data-testid="panel-graph"] [data-testid^="node-"]').length;
        const treeNodes = document.querySelectorAll('[data-testid="panel-tree"] [data-testid^="node-"]').length;
        const hasToggle = Boolean(document.querySelector('[data-testid="graph-matrix-toggle"]'));
        const hasCallStack = Boolean(document.querySelector('[data-testid="panel-callStack"]'));

        const outputCard = document.querySelector('[data-testid="output-card"]');
        const answerMark = Boolean(outputCard && outputCard.querySelector('[data-testid="answer-mark"]'));

        // Font size & element size checks
        const fontViolations = [];
        const sizeViolations = [];
        const contrastViolations = [];
        const clipViolations = [];

        const valueSelectors = [
          '[data-testid^="array-cell-"]',
          '[data-testid^="heap-array-cell-"]',
          '[data-testid^="matrix-cell-"] > span:first-child',
          '[data-testid^="queue-item-"]',
        ];
        for (const sel of valueSelectors) {
          for (const el of document.querySelectorAll(sel)) {
            const fs = parseFloat(getComputedStyle(el).fontSize);
            if (fs < 15.5) fontViolations.push(`${sel}:${fs}px`);
          }
        }
        const captionSelectors = ['[data-testid="heap-caption"]', '[data-testid="matrix-caption"]'];
        for (const sel of captionSelectors) {
          const el = document.querySelector(sel);
          if (el) {
            const fs = parseFloat(getComputedStyle(el).fontSize);
            if (fs < 14.5) fontViolations.push(`${sel}:${fs}px`);
          }
        }
        const cellSelectors = ['[data-testid^="array-cell-"]', '[data-testid^="heap-array-cell-"]', '[data-testid^="matrix-cell-"]', '[data-testid^="queue-item-"]'];
        for (const sel of cellSelectors) {
          for (const el of document.querySelectorAll(sel)) {
            const r = el.getBoundingClientRect();
            if (r.width < 43.5 || r.height < 43.5) sizeViolations.push(`${sel}:${Math.round(r.width)}x${Math.round(r.height)}`);
          }
        }
        for (const el of document.querySelectorAll('[data-testid^="node-"] circle')) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.width < 35.5) sizeViolations.push(`node-circle:${Math.round(r.width)}px`);
          break;
        }
        for (const el of document.querySelectorAll('[data-testid="narration-card"], [data-testid="output-card"]')) {
          const fg = parseRgb(getComputedStyle(el).color);
          const bg = effectiveBg(el);
          if (fg && bg && contrast(fg, bg) < 4.5) {
            contrastViolations.push(`card:${contrast(fg, bg).toFixed(2)}`);
          }
        }
        for (const el of document.querySelectorAll('[data-testid^="panel-"]')) {
          if (el.scrollWidth > el.clientWidth + 4) {
            clipViolations.push(el.getAttribute('data-testid'));
          }
        }

        return {
          hasNull,
          heapTreeNodes,
          heapArrayCells,
          heapKind,
          hasHeapCaption: Boolean(heapCaption),
          matrixRows,
          matrixCols,
          matrixTrailCount,
          matrixBoundary,
          matrixOutputItems,
          graphNodes,
          treeNodes,
          hasToggle,
          hasCallStack,
          hasOutputCard: Boolean(outputCard),
          answerMark,
          fontViolations,
          sizeViolations,
          contrastViolations,
          clipViolations,
        };
      });

      if (audit.hasNull) failures.push(`${cp.tag}: null/None/undefined in vars or input`);
      if (audit.fontViolations.length) failures.push(`${cp.tag}: font < min (${audit.fontViolations[0]})`);
      if (audit.sizeViolations.length) failures.push(`${cp.tag}: size < min (${audit.sizeViolations[0]})`);
      if (audit.contrastViolations.length) failures.push(`${cp.tag}: contrast < 4.5 (${audit.contrastViolations[0]})`);
      if (audit.clipViolations.length) failures.push(`${cp.tag}: clipped (${audit.clipViolations[0]})`);

      const spec = EXPECTED[item.variant];
      if (spec.kind === 'heap') {
        if (audit.heapTreeNodes > 0 && audit.heapTreeNodes === audit.heapArrayCells) {
          heapSawBoth = true;
        }
        if (cp.tag === 'mid' && !audit.heapKind) failures.push('mid: missing heap-kind badge');
        if (cp.tag === 'mid' && !audit.hasHeapCaption) failures.push('mid: missing heap-caption');
      }
      if (spec.kind === 'matrix') {
        if (audit.matrixRows !== spec.rows || audit.matrixCols !== spec.cols) {
          failures.push(`${cp.tag}: matrix ${audit.matrixRows}x${audit.matrixCols} != ${spec.rows}x${spec.cols}`);
        }
        if (spec.spiral) {
          if (audit.matrixTrailCount > 0) spiralSawTrail = true;
          if (audit.matrixBoundary) spiralSawBoundary = true;
          if (cp.tag === 'mid') spiralMidOutputCount = audit.matrixOutputItems;
          if (cp.tag === 'last') spiralLastOutputCount = audit.matrixOutputItems;
        }
      }
      if (spec.kind === 'graph') {
        if (cp.tag === 'step1' && audit.graphNodes !== spec.vertices) {
          failures.push(`step1: graph nodes=${audit.graphNodes}, expected ${spec.vertices}`);
        }
        if (cp.tag === 'step1' && spec.toggle && !audit.hasToggle) {
          failures.push('step1: missing View as Graph|Matrix toggle');
        }
      }
      if (spec.kind === 'tree') {
        if (cp.tag === 'step1') treeStep1Count = audit.treeNodes;
        if (cp.tag === 'last') treeLastCount = audit.treeNodes;
      }
      if (spec.kind === 'recursion') {
        if (cp.tag === 'mid' && !audit.hasCallStack) failures.push('mid: missing panel-callStack');
      }
      if (cp.tag === 'last') {
        lastHadOutputCard = audit.hasOutputCard && audit.answerMark;
      }
    }

    const spec = EXPECTED[item.variant];
    if (spec.kind === 'heap' && !heapSawBoth) {
      failures.push('heap never showed tree AND array with equal non-zero counts');
    }
    if (spec.spiral) {
      if (!spiralSawTrail) failures.push('spiral missing trail numbers/direction arrow');
      if (!spiralSawBoundary) failures.push('spiral missing boundary frame');
      if (spiralLastOutputCount < spiralMidOutputCount || spiralLastOutputCount === 0) {
        failures.push(`spiral output-so-far did not grow (mid=${spiralMidOutputCount}, last=${spiralLastOutputCount})`);
      }
    }
    const expectedTreeNodes = spec.nodesByLang ? (spec.nodesByLang[item.language] ?? 5) : spec.nodes;
    if (spec.kind === 'tree' && treeLastCount !== expectedTreeNodes) {
      failures.push(`tree last count=${treeLastCount}, expected ${expectedTreeNodes}`);
    }
    if (!lastHadOutputCard) {
      failures.push('last step missing highlighted output-card / answer-mark');
    }

    results.push({
      id: item.id,
      variant: item.variant,
      language: item.language,
      status: failures.length === 0 ? 'PASS' : 'FAIL',
      failures,
      shots,
    });
  }

  await browser.close();
} finally {
  vite.kill();
}

// Write qa-report/index.html
const passCount = results.filter((r) => r.status === 'PASS').length;
const failCount = results.length - passCount;
const htmlRows = results
  .map(
    (r) => `
    <tr>
      <td><strong>${r.id}</strong><br><small>${r.variant} (${r.language})</small></td>
      <td style="color:${r.status === 'PASS' ? '#047857' : '#B91C1C'};font-weight:700">${r.status}</td>
      <td>${r.failures.length ? r.failures.join('<br>') : 'All checks passed'}</td>
      <td>${r.shots.step1 ? `<a href="${r.shots.step1}"><img src="${r.shots.step1}" width="180"></a>` : ''}</td>
      <td>${r.shots.mid ? `<a href="${r.shots.mid}"><img src="${r.shots.mid}" width="180"></a>` : ''}</td>
      <td>${r.shots.last ? `<a href="${r.shots.last}"><img src="${r.shots.last}" width="180"></a>` : ''}</td>
    </tr>`
  )
  .join('\n');

const reportHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Pebble Playground Views QA Report</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; color: #111113; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #E4E4E7; padding: 8px 10px; text-align: left; vertical-align: top; font-size: 13px; }
    th { background: #F7F7F8; }
    img { border: 1px solid #D4D4D8; border-radius: 6px; }
  </style>
</head>
<body>
  <h1>Pebble Playground Views QA Report</h1>
  <p>Total: ${results.length} | Passed: ${passCount} | Failed: ${failCount}</p>
  <table>
    <thead>
      <tr><th>Variant</th><th>Status</th><th>Details</th><th>Step 1</th><th>Middle</th><th>Last</th></tr>
    </thead>
    <tbody>
      ${htmlRows}
    </tbody>
  </table>
</body>
</html>`;

fs.writeFileSync(path.join(QA_DIR, 'index.html'), reportHtml, 'utf8');

console.log('\n=== PLAYGROUND VIEWS EXIT GATE ===');
for (const r of results) {
  console.log(`${r.id.padEnd(32)} | ${r.status.padEnd(4)} | ${r.failures.join('; ') || 'OK'}`);
}
console.log(`\nPassed: ${passCount}/${results.length}, Failed: ${failCount}`);
console.log(`Report written to ${path.join(QA_DIR, 'index.html')}`);
if (failCount > 0) process.exit(1);
