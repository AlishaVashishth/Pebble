import { spawn } from 'node:child_process';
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
const TRACES_JSON = path.join(ROOT_DIR, 'tests', 'playground', 'variants', 'variant_traces.json');
const OUT_JSON = path.join(ROOT_DIR, 'tests', 'playground', 'variants', 'variant_ui_diagnosis.json');

const traces = JSON.parse(fs.readFileSync(TRACES_JSON, 'utf8'));
const items = Object.values(traces);

const vite = spawn('npx', ['vite', '--port', '4175', '--strictPort'], {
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

try {
  await waitForServer('http://localhost:4175/');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await page.goto('http://localhost:4175/?qa=1#playground/gallery', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.__PEBBLE_LOAD_QA__ === 'function');

  const diag = [];
  for (const item of items) {
    if (item.exec_status !== 'ok' || !item.trace_steps?.length) {
      diag.push({
        id: item.id,
        variant: item.variant,
        language: item.language,
        expected_panel: item.expected_panel,
        status: 'FAIL',
        first_failing_layer: 'tracer',
        reason: `exec_status=${item.exec_status}, steps=${item.step_count}`,
        panels: [],
        null_in_vars: false,
      });
      continue;
    }

    const totalSteps = await page.evaluate((payload) => {
      return window.__PEBBLE_LOAD_QA__(payload);
    }, {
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
    await page.waitForTimeout(80);

    // Check step 1, middle step, last step
    const stepIndices = totalSteps > 2 ? [0, Math.floor(totalSteps / 2), totalSteps - 1] : [0];
    const observedPanels = new Set();
    let nullInVars = false;
    let maxNodesOrCells = 0;
    let minFontSize = 999;

    for (const idx of stepIndices) {
      if (idx > 0 && typeof window !== 'undefined') {
        await page.evaluate((stepIdx) => {
          const slider = document.querySelector('input[type="range"]');
          if (slider) {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            setter.call(slider, String(stepIdx));
            slider.dispatchEvent(new Event('input', { bubbles: true }));
            slider.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }, idx);
        await page.waitForTimeout(50);
      }

      const snap = await page.evaluate(() => {
        const panels = Array.from(document.querySelectorAll('[data-testid^="panel-"]')).map((el) =>
          el.getAttribute('data-testid')
        );
        const varsStrip = document.querySelector('[data-testid="variables-strip"], [data-testid="panel-variables"]');
        const varsText = varsStrip ? varsStrip.innerText : '';
        const hasNull = /\b(null|None|undefined)\b/.test(varsText);
        const svgNodes = document.querySelectorAll('[data-testid="panel-graph"] circle, [data-testid="panel-tree"] circle').length;
        const cells = document.querySelectorAll('[data-testid="panel-array"] > div > div, [data-testid="panel-matrix"] td, [data-testid="panel-pq"] circle').length;
        const texts = Array.from(document.querySelectorAll('[data-testid^="panel-"] text, [data-testid^="panel-"] span, [data-testid^="panel-"] td'));
        let smallestFont = 999;
        for (const t of texts) {
          const fs = parseFloat(window.getComputedStyle(t).fontSize || '16');
          if (fs > 0 && fs < smallestFont) smallestFont = fs;
        }
        return { panels, hasNull, count: Math.max(svgNodes, cells), smallestFont };
      });
      snap.panels.forEach((p) => observedPanels.add(p));
      if (snap.hasNull) nullInVars = true;
      if (snap.count > maxNodesOrCells) maxNodesOrCells = snap.count;
      if (snap.smallestFont < minFontSize) minFontSize = snap.smallestFont;
    }

    const panelList = [...observedPanels];
    const hasExpected = panelList.includes(item.expected_panel);
    let firstLayer = 'none';
    let reason = 'OK';
    if (!hasExpected) {
      if (item.expected_kind === 'graph' && !item.has_graph) firstLayer = 'tracer/adapter (no graph structure)';
      else if (item.expected_kind === 'tree' && !item.has_tree) firstLayer = 'tracer/adapter (no tree structure)';
      else if (item.expected_kind === 'pq') firstLayer = 'adapter/detector (pq not recognized)';
      else firstLayer = 'panelRegistry/detector';
      reason = `Expected ${item.expected_panel}, got [${panelList.join(', ')}]`;
    } else if (nullInVars) {
      firstLayer = 'variables/adapter';
      reason = 'null/None/undefined visible in variables';
    }

    diag.push({
      id: item.id,
      variant: item.variant,
      language: item.language,
      expected_panel: item.expected_panel,
      status: hasExpected && !nullInVars ? 'OK' : 'FAIL',
      first_failing_layer: firstLayer,
      reason,
      panels: panelList,
      max_nodes_or_cells: maxNodesOrCells,
      min_font_px: minFontSize === 999 ? null : minFontSize,
      null_in_vars: nullInVars,
    });
    console.log(`${item.id.padEnd(30)} | ${hasExpected && !nullInVars ? 'OK  ' : 'FAIL'} | layer=${firstLayer} | panels=${panelList.join(',')} | null=${nullInVars}`);
  }

  fs.writeFileSync(OUT_JSON, JSON.stringify(diag, null, 2));
  await browser.close();
} finally {
  vite.kill();
}
