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
const TRACER_SCRIPT = path.join(ROOT_DIR, 'tests', 'playground', 'run_tracer.py');
const TRACES_JSON = path.join(ROOT_DIR, 'tests', 'playground', 'catalog_traces.json');
const QA_DIR = path.join(ROOT_DIR, 'qa-report');
const SHOTS_DIR = path.join(QA_DIR, 'screenshots');

fs.mkdirSync(SHOTS_DIR, { recursive: true });

console.log('1. Running real backend tracers on all catalog items...');
const pyRes = spawnSync(PY_EXE, [TRACER_SCRIPT], { cwd: ROOT_DIR, encoding: 'utf8' });
if (pyRes.status !== 0) {
  console.error(pyRes.stdout, pyRes.stderr);
  process.exit(1);
}
console.log(pyRes.stdout.trim().split('\n').slice(-5).join('\n'));

const traces = JSON.parse(fs.readFileSync(TRACES_JSON, 'utf8'));
const items = Object.values(traces);

const vite = spawn('npx', ['vite', '--port', '4174', '--strictPort'], {
  cwd: FRONTEND_DIR,
  shell: true,
  stdio: 'ignore',
});

async function waitForServer(url, timeoutMs = 20000) {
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

const FORBIDDEN_RE = /(\[object\b|\$id|@[0-9a-fA-F]{4,}|\bUpdate\s+[A-Za-z_]|\bSet\s+\w+\s+to\b|\bundefined\b|\bNaN\b)/;

try {
  await waitForServer('http://localhost:4174/');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await page.goto('http://localhost:4174/?qa=1#playground/gallery', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.__PEBBLE_LOAD_QA__ === 'function');

  const results = [];
  for (const item of items) {
    const failures = [];
    if (item.exec_status !== 'ok' || !Array.isArray(item.trace_steps) || item.trace_steps.length === 0) {
      failures.push(`Tracer failed (${item.exec_status}, steps=${item.trace_steps?.length ?? 0})`);
    }

    const errBefore = consoleErrors.length;
    const totalSteps = await page.evaluate((payload) => {
      return window.__PEBBLE_LOAD_QA__(payload);
    }, {
      id: item.id,
      trace_steps: item.trace_steps,
      code: item.code,
      language: item.language,
      mode: item.mode,
      title: item.id,
      sampleInput: item.sampleInput || '',
      stdout: item.stdout || '',
    });
    await page.waitForSelector(`[data-qa-id="${item.id}"]`);
    await page.waitForTimeout(80);

    const observedPanels = new Set();
    const checkSnapshot = async (tag) => {
      const info = await page.evaluate(() => {
        const stage = document.querySelector('[aria-label="Visualization stage"]');
        const panels = Array.from(document.querySelectorAll('[data-testid^="panel-"]')).map((el) =>
          el.getAttribute('data-testid')
        );
        const overflow = Array.from(document.querySelectorAll('[data-testid^="panel-"]')).some(
          (el) => el.scrollWidth > el.clientWidth + 2
        );
        const docOverflow = document.documentElement.scrollWidth > window.innerWidth + 2;
        const chip = document.querySelector('[data-testid="pattern-chip"]')?.textContent?.trim() || '';
        const outCard = document.querySelector('[data-testid="output-card"]');
        const hasOutput = Boolean(outCard);
        const hasAnswerMark = Boolean(outCard && outCard.querySelector('mark[data-testid="answer-mark"]'));
        const outInViewport = outCard
          ? (() => {
              const r = outCard.getBoundingClientRect();
              return r.top >= 0 && r.bottom <= window.innerHeight + 2;
            })()
          : false;
        const pageScrolled = window.scrollY !== 0;
        const stoppedEarly = Boolean(document.querySelector('[data-testid="stopped-early-banner"]'));
        const text = stage ? stage.innerText : '';
        return {
          panels,
          overflow,
          docOverflow,
          chip,
          hasOutput,
          hasAnswerMark,
          outInViewport,
          pageScrolled,
          stoppedEarly,
          text,
        };
      });
      for (const p of info.panels) observedPanels.add(p);
      if (info.overflow || info.docOverflow) failures.push(`Overflow at ${tag}`);
      if (info.pageScrolled) failures.push(`Page scrolled (scrollY != 0) at ${tag}`);
      const bad = info.text.match(FORBIDDEN_RE);
      if (bad) {
        const bIdx = info.text.indexOf(bad[0]);
        const snippet = info.text.slice(Math.max(0, bIdx - 30), bIdx + 50).replace(/\s+/g, ' ');
        failures.push(`Forbidden text "${bad[0]}" at ${tag} (...${snippet}...)`);
      }
      await page.screenshot({ path: path.join(SHOTS_DIR, `${item.id}_${tag}.png`) });
      return info;
    };

    const s1 = await checkSnapshot('step1');

    // Jump to middle step
    const midIdx = Math.floor((totalSteps - 1) / 2);
    if (midIdx > 0) {
      await page.evaluate((idx) => window.__PEBBLE_SEEK_QA__(idx), midIdx);
      await page.waitForTimeout(80);
    }
    await checkSnapshot('mid');

    // Jump to last step (wait >220ms for AnimatePresence mode="wait" transition)
    if (totalSteps > 1) {
      await page.evaluate((idx) => window.__PEBBLE_SEEK_QA__(idx), totalSteps - 1);
      await page.waitForTimeout(300);
    }
    const sLast = await checkSnapshot('last');

    if (!sLast.hasOutput) failures.push('Missing output-card on last step');
    if (sLast.hasOutput && !sLast.hasAnswerMark) failures.push('Missing <mark> answer highlight in output-card');
    if (sLast.hasOutput && !sLast.outInViewport) failures.push('output-card outside viewport');
    if (sLast.stoppedEarly) failures.push('Trace marked stopped-early/incomplete');
    for (const ep of item.expectedPanels || []) {
      if (!observedPanels.has(ep)) failures.push(`Missing expected panel ${ep}`);
    }
    if (consoleErrors.length > errBefore) {
      failures.push(`Console error: ${consoleErrors[errBefore]}`);
    }

    results.push({
      id: item.id,
      category: item.category,
      language: item.language,
      mode: item.mode,
      steps: totalSteps,
      chip: s1.chip,
      panels: Array.from(observedPanels),
      passed: failures.length === 0,
      failures,
    });
  }

  await browser.close();

  // Sort failing programs FIRST per Failure Policy
  const sorted = [...results].sort((a, b) => Number(a.passed) - Number(b.passed));
  const passCount = results.filter((r) => r.passed).length;
  const failCount = results.length - passCount;

  const byCat = {};
  for (const r of results) {
    byCat[r.category] = byCat[r.category] || { pass: 0, fail: 0 };
    if (r.passed) byCat[r.category].pass++;
    else byCat[r.category].fail++;
  }

  const mdLines = [
    '# Playground Catalog QA Report',
    '',
    `- **Total**: ${results.length} programs | **PASS**: ${passCount} | **FAIL**: ${failCount}`,
    '- **Re-run command**: `cd Pebble/frontend && npm run playground:qa`',
    '- **Known limitations**: Covers Python 3 and Java 21 local execution; C++ / JS execution uses LLM fallback and is not included in the local tracer catalog.',
    '',
    '## Counts per Category',
    '',
    '| Category | Pass | Fail |',
    '|---|---|---|',
    ...Object.entries(byCat).map(([c, v]) => `| ${c} | ${v.pass} | ${v.fail} |`),
    '',
    '## All Programs (Failures Listed First)',
    '',
    '| Program | Category | Lang | Mode | Steps | Chip | Panels | Status | Notes |',
    '|---|---|---|---|---|---|---|---|---|',
    ...sorted.map(
      (r) =>
        `| ${r.id} | ${r.category} | ${r.language} | ${r.mode} | ${r.steps} | ${r.chip} | ${r.panels.join(', ')} | ${
          r.passed ? 'PASS' : 'FAIL'
        } | ${r.failures.join('; ') || 'All checks passed'} |`
    ),
    '',
  ];
  fs.writeFileSync(path.join(QA_DIR, 'REPORT.md'), mdLines.join('\n'), 'utf8');

  const htmlCards = sorted
    .map(
      (r) => `
    <div style="border:1px solid ${r.passed ? '#10B981' : '#EF4444'};border-radius:12px;padding:12px;margin-bottom:16px;background:#fff;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong>${r.id}</strong> <span style="font-family:monospace;">${r.category} | ${r.language} | ${r.steps} steps | ${r.chip}</span>
        <span style="padding:2px 8px;border-radius:999px;background:${r.passed ? '#D1FAE5' : '#FEE2E2'};color:${r.passed ? '#065F46' : '#991B1B'};font-weight:700;">${r.passed ? 'PASS' : 'FAIL'}</span>
      </div>
      ${r.failures.length ? `<div style="color:#991B1B;font-size:12px;margin-bottom:8px;">${r.failures.join(' | ')}</div>` : ''}
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
        <img src="screenshots/${r.id}_step1.png" style="width:100%;border:1px solid #eee;border-radius:8px;" />
        <img src="screenshots/${r.id}_mid.png" style="width:100%;border:1px solid #eee;border-radius:8px;" />
        <img src="screenshots/${r.id}_last.png" style="width:100%;border:1px solid #eee;border-radius:8px;" />
      </div>
    </div>`
    )
    .join('\n');

  fs.writeFileSync(
    path.join(QA_DIR, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><title>Playground QA Gallery</title></head><body style="font-family:system-ui;background:#F7F7F8;padding:24px;max-width:1400px;margin:0 auto;"><h1>Playground Catalog QA (${passCount}/${results.length} PASS)</h1>${htmlCards}</body></html>`,
    'utf8'
  );

  console.log(`QA complete: ${passCount}/${results.length} PASS, ${failCount} FAIL`);
} finally {
  vite.kill();
}
