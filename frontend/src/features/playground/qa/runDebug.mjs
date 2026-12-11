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
const TRACER_SCRIPT = path.join(ROOT_DIR, 'tests', 'playground', 'run_debug_tracer.py');
const TRACES_JSON = path.join(ROOT_DIR, 'tests', 'playground', 'debug_traces.json');
const QA_DIR = path.join(ROOT_DIR, 'qa-report');
const SHOTS_DIR = path.join(QA_DIR, 'screenshots');

fs.mkdirSync(SHOTS_DIR, { recursive: true });

if (!fs.existsSync(TRACES_JSON)) {
  console.log('1. Running real backend debug tracer...');
  const pyRes = spawnSync(PY_EXE, [TRACER_SCRIPT], { cwd: ROOT_DIR, encoding: 'utf8' });
  if (pyRes.status !== 0) {
    console.error(pyRes.stdout, pyRes.stderr);
    process.exit(1);
  }
} else {
  console.log('1. Using debug traces from tests/playground/debug_traces.json');
}

const traces = JSON.parse(fs.readFileSync(TRACES_JSON, 'utf8'));
const items = Object.values(traces);

const vite = spawn('npx', ['vite', '--port', '4178', '--strictPort'], {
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

const GENERIC_CAPTION_RE = /\b(Set\s+\w+\s+to|Track\s+\w+|Changed\s+\w+\s+to|Update\s+\w+)\b/i;

function guessLayer(inv) {
  if (inv === 'TRACER' || inv === 'LINE') return 'tracer/adapter';
  if (inv === 'VALUES') return 'variables';
  if (inv === 'STRUCTURES' || inv === 'EVENTS' || inv === 'STATES') return 'adapter/renderer';
  if (inv === 'CAPTIONS') return 'captions';
  if (inv === 'PATTERN') return 'detector/registry';
  if (inv === 'LAYOUT' || inv === 'MOTION') return 'layout/renderer';
  return 'adapter';
}

const results = [];
const ledgerRows = [];

try {
  await waitForServer('http://localhost:4178/');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  const page = await context.newPage();

  await page.goto('http://localhost:4178/?qa=1#playground/gallery', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.__PEBBLE_LOAD_QA__ === 'function');

  const layoutCheckIds = new Set(['bfs_graph_py', 'real_p1_bfs_graph', 'real_p3_factorial', 'matrix_spiral_py', 'heap_min_py']);

  for (const item of items) {
    if (item.exec_status === 'BLOCKED') {
      results.push({
        id: item.id,
        base_id: item.base_id,
        variant_kind: item.variant_kind,
        language: item.language,
        status: 'BLOCKED',
        failingInvariant: 'ENV',
        failingLayer: 'environment',
        detail: item.blocked_reason || 'g++ not found on PATH',
        shots: {},
      });
      ledgerRows.push({
        id: `DBG-${item.id}`,
        program: item.id,
        language: item.language,
        symptom: item.blocked_reason || 'g++ not found on PATH',
        layer: 'environment',
        rootCause: 'C++ compiler (g++) is not installed on PATH in this environment',
        fix: 'Install g++ or run in an environment with g++ on PATH (UI shows AI-simulated badge on fallback)',
        status: 'BLOCKED',
      });
      continue;
    }

    if (item.exec_status !== 'ok' || !item.trace_steps?.length) {
      results.push({
        id: item.id,
        base_id: item.base_id,
        variant_kind: item.variant_kind,
        language: item.language,
        status: 'FAIL',
        failingInvariant: 'TRACER',
        failingLayer: 'tracer',
        detail: `${item.exec_status} (steps=${item.trace_steps?.length ?? 0})`,
        shots: {},
      });
      ledgerRows.push({
        id: `DBG-${item.id}`,
        program: item.id,
        language: item.language,
        symptom: `Tracer failed (${item.exec_status}, steps=${item.trace_steps?.length ?? 0})`,
        layer: 'tracer',
        rootCause: item.stderr || 'No trace steps returned by backend tracer',
        fix: 'Pending tracer investigation',
        status: 'OPEN',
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
      sampleInput: item.sampleInput || '',
      stdout: item.stdout || '',
    });
    await page.waitForSelector(`[data-qa-id="${item.id}"]`);
    await page.waitForTimeout(60);

    const midStep = Math.floor(totalSteps / 2);
    const lastStep = Math.max(0, totalSteps - 1);
    const checkpoints = [
      { tag: 'step1', idx: 0 },
      { tag: 'mid', idx: midStep },
      { tag: 'last', idx: lastStep },
    ];

    const violations = [];
    const shots = {};
    const observedPanels = new Set();
    let chipText = '';
    let lastAnswerText = '';
    let sawMotion = false;

    const captureSnap = async () => {
      return await page.evaluate(() => {
        const panels = Array.from(document.querySelectorAll('[data-testid^="panel-"]')).map((el) =>
          el.getAttribute('data-testid')
        );
        const chip = document.querySelector('[data-testid="pattern-chip"]')?.textContent?.trim() || '';
        const varsStrip = document.querySelector('[aria-label="Variables"]');
        const inputCard = document.querySelector('[data-testid="input-card"]');
        const varsText = `${varsStrip ? varsStrip.innerText : ''} ${inputCard ? inputCard.innerText : ''}`;
        const hasNull = /\b(null|None|undefined)\b/.test(varsText);

        const activeCodeRow = document.querySelector('[data-testid="code-line-row"][data-active="true"]');
        const activeLineNo = activeCodeRow ? Number(activeCodeRow.getAttribute('data-line')) : null;
        const activeCodeText = activeCodeRow ? (activeCodeRow.querySelector('span:last-child')?.textContent?.trim() || '') : null;

        const captionEl = document.querySelector('[data-testid="narration-card"], [data-testid="output-card"]');
        const captionText = captionEl ? captionEl.innerText : '';
        const answerMark = document.querySelector('[data-testid="answer-mark"]')?.textContent?.trim() || '';

        const consolePanel = document.querySelector('[data-testid="panel-console"]');
        const consoleText = consolePanel ? consolePanel.innerText : '';

        const docOverflow = document.documentElement.scrollWidth > window.innerWidth + 2;
        const clippedPanels = Array.from(document.querySelectorAll('[data-testid^="panel-"]'))
          .filter((el) => el.scrollWidth > el.clientWidth + 4)
          .map((el) => el.getAttribute('data-testid'));

        const animatedCount = Array.from(document.querySelectorAll('[data-testid^="panel-"] *')).filter((el) => {
          const td = getComputedStyle(el).transitionDuration;
          return (td && td !== '0s') || (typeof el.getAnimations === 'function' && el.getAnimations().length > 0);
        }).length;

        return {
          panels,
          chip,
          varsText,
          hasNull,
          activeLineNo,
          activeCodeText,
          captionText,
          answerMark,
          consoleText,
          docOverflow,
          clippedPanels,
          animatedCount,
        };
      });
    };

    // Check Determinism (Next x 2 then Prev x 2 from step 0)
    if (totalSteps >= 3) {
      const snap0 = await captureSnap();
      await page.click('button[aria-label="Next step"]');
      await page.waitForTimeout(40);
      await page.click('button[aria-label="Next step"]');
      await page.waitForTimeout(40);
      await page.click('button[aria-label="Previous step"]');
      await page.waitForTimeout(40);
      await page.click('button[aria-label="Previous step"]');
      await page.waitForTimeout(40);
      const snap0After = await captureSnap();
      if (
        snap0.activeLineNo !== snap0After.activeLineNo ||
        snap0.panels.join(',') !== snap0After.panels.join(',') ||
        snap0.varsText !== snap0After.varsText
      ) {
        violations.push({ inv: 'DETERMINISM', detail: `Next x2 then Prev x2 diverged (line ${snap0.activeLineNo} vs ${snap0After.activeLineNo})` });
      }
    }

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
      await page.waitForTimeout(55);

      const shotName = `debug_${item.id}_${cp.tag}.png`;
      await page.screenshot({ path: path.join(SHOTS_DIR, shotName) });
      shots[cp.tag] = `screenshots/${shotName}`;

      const snap = await captureSnap();
      snap.panels.filter((p) => p !== 'panel-console').forEach((p) => observedPanels.add(p));
      if (snap.chip) chipText = snap.chip;
      if (snap.animatedCount > 0) sawMotion = true;

      if (snap.activeCodeText !== null && (!snap.activeCodeText || /^(\/\/|#|\/\*|\*)/.test(snap.activeCodeText))) {
        violations.push({ inv: 'LINE', detail: `${cp.tag}: highlighted blank or comment line (L${snap.activeLineNo})` });
      }
      if (snap.hasNull) {
        violations.push({ inv: 'VALUES', detail: `${cp.tag}: null/None/undefined in vars or input` });
      }
      if (GENERIC_CAPTION_RE.test(snap.captionText)) {
        const m = snap.captionText.match(GENERIC_CAPTION_RE);
        violations.push({ inv: 'CAPTIONS', detail: `${cp.tag}: generic caption "${m[0]}"` });
      }
      if (snap.docOverflow || snap.clippedPanels.length > 0) {
        violations.push({ inv: 'LAYOUT', detail: `${cp.tag}: overflow/clipped (${snap.clippedPanels.join(',') || 'doc'})` });
      }
      if (cp.tag === 'last') {
        lastAnswerText = snap.answerMark;
        if (!snap.answerMark) {
          violations.push({ inv: 'COMPLETENESS', detail: 'last: missing highlighted Output card answer-mark' });
        }
        const cleanOut = (item.stdout || '').split(/\r?\n/).filter((l) => !l.trimStart().startsWith('PEBBLE_TRACE:')).join('\n').trim();
        if (cleanOut) {
          const firstLine = cleanOut.split(/\r?\n/)[0].trim();
          if (!snap.consoleText.includes(firstLine)) {
            violations.push({ inv: 'COMPLETENESS', detail: `last: Console panel missing printed "${firstLine}"` });
          }
        }
      }
    }

    if (observedPanels.size === 0) {
      violations.push({ inv: 'PATTERN', detail: 'no visual panels rendered' });
    }
    if (!sawMotion && totalSteps > 1) {
      violations.push({ inv: 'MOTION', detail: 'no transition/animation detected on step changes' });
    }

    // Multi-viewport layout check on representative programs
    if (layoutCheckIds.has(item.id)) {
      for (const vp of [{ width: 1280, height: 720 }, { width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
        await page.setViewportSize(vp);
        await page.waitForTimeout(40);
        const vpOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
        if (vpOverflow) {
          violations.push({ inv: 'LAYOUT', detail: `viewport ${vp.width}x${vp.height} horizontal scroll` });
        }
      }
      await page.setViewportSize({ width: 1440, height: 900 });
    }

    const firstV = violations[0] ?? null;
    results.push({
      id: item.id,
      base_id: item.base_id,
      variant_kind: item.variant_kind,
      language: item.language,
      status: violations.length === 0 ? 'PASS' : 'FAIL',
      failingInvariant: firstV ? firstV.inv : 'none',
      failingLayer: firstV ? guessLayer(firstV.inv) : 'none',
      detail: violations.length ? violations.map((v) => `${v.inv}:${v.detail}`).join(' | ') : 'OK',
      chip: chipText,
      panels: [...observedPanels].sort(),
      answer: lastAnswerText,
      shots,
    });

    if (violations.length > 0) {
      ledgerRows.push({
        id: `DBG-${item.id}`,
        program: item.id,
        language: item.language,
        symptom: violations.map((v) => `${v.inv}: ${v.detail}`).join('; '),
        layer: guessLayer(firstV.inv),
        rootCause: 'Detected by Phase B Debug Oracle',
        fix: 'Pending',
        status: 'OPEN',
      });
    }
  }

  // Phase C Metamorphic equivalence check
  const baseMap = new Map(results.filter((r) => r.variant_kind === 'original').map((r) => [r.base_id, r]));
  for (const r of results) {
    if (r.variant_kind !== 'original' && r.status === 'PASS') {
      const base = baseMap.get(r.base_id);
      if (base && base.status === 'PASS') {
        if (r.chip !== base.chip || r.panels.join(',') !== base.panels.join(',')) {
          r.status = 'FAIL';
          r.failingInvariant = 'METAMORPHIC';
          r.failingLayer = 'detector/registry';
          r.detail = `Diverged from ${base.id}: chip=${r.chip} vs ${base.chip}, panels=[${r.panels}] vs [${base.panels}]`;
          ledgerRows.push({
            id: `DBG-${r.id}-META`,
            program: r.id,
            language: r.language,
            symptom: r.detail,
            layer: 'detector/registry',
            rootCause: 'Metamorphic variant produced different chip or panel set',
            fix: 'Pending',
            status: 'OPEN',
          });
        }
      }
    }
  }

  await browser.close();
} finally {
  vite.kill();
}

// Sort failures first, then blocked, then pass
const orderRank = (s) => (s === 'FAIL' ? 0 : s === 'BLOCKED' ? 1 : 2);
const sorted = [...results].sort((a, b) => orderRank(a.status) - orderRank(b.status));

const passCount = results.filter((r) => r.status === 'PASS').length;
const failCount = results.filter((r) => r.status === 'FAIL').length;
const blockedCount = results.filter((r) => r.status === 'BLOCKED').length;

// Write qa-report/DEBUG_LEDGER.md
const ledgerMd = [
  '# Playground Debug Ledger',
  '',
  `Summary: **${failCount} OPEN** | **${blockedCount} BLOCKED** | **${passCount} PASS** (out of ${results.length} runs)`,
  '',
  '| ID | Program | Language | Symptom | Failing Layer | Root Cause | Fix | Status |',
  '|---|---|---|---|---|---|---|---|',
  ...(ledgerRows.length
    ? ledgerRows.map(
        (r) =>
          `| ${r.id} | ${r.program} | ${r.language} | ${r.symptom.replace(/\|/g, '\\|')} | ${r.layer} | ${r.rootCause} | ${r.fix} | **${r.status}** |`
      )
    : ['| — | All programs | Python/Java | No open issues | none | — | — | **FIXED** |']),
  '',
].join('\n');
fs.writeFileSync(path.join(QA_DIR, 'DEBUG_LEDGER.md'), ledgerMd, 'utf8');

// Write qa-report/REPORT.md
const reportMd = [
  '# Playground Debug Oracle Report',
  '',
  `Total: ${results.length} | **PASS: ${passCount}** | **FAIL: ${failCount}** | **BLOCKED: ${blockedCount}**`,
  '',
  '| Program | Variant | Lang | Status | Failing Invariant | Layer | Details |',
  '|---|---|---|---|---|---|---|',
  ...sorted.map(
    (r) =>
      `| ${r.id} | ${r.variant_kind} | ${r.language} | **${r.status}** | ${r.failingInvariant} | ${r.failingLayer} | ${r.detail.replace(/\|/g, '\\|')} |`
  ),
  '',
].join('\n');
fs.writeFileSync(path.join(QA_DIR, 'REPORT.md'), reportMd, 'utf8');

// Write qa-report/index.html
const htmlRows = sorted
  .map(
    (r) => `
    <tr>
      <td><strong>${r.id}</strong><br><small>${r.variant_kind} (${r.language})</small></td>
      <td style="color:${r.status === 'PASS' ? '#047857' : r.status === 'BLOCKED' ? '#B45309' : '#B91C1C'};font-weight:700">${r.status}</td>
      <td>${r.failingInvariant} / ${r.failingLayer}</td>
      <td>${r.detail}</td>
      <td>${r.shots.step1 ? `<a href="${r.shots.step1}"><img src="${r.shots.step1}" width="160"></a>` : ''}</td>
      <td>${r.shots.mid ? `<a href="${r.shots.mid}"><img src="${r.shots.mid}" width="160"></a>` : ''}</td>
      <td>${r.shots.last ? `<a href="${r.shots.last}"><img src="${r.shots.last}" width="160"></a>` : ''}</td>
    </tr>`
  )
  .join('\n');

const reportHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Pebble Playground Debug Oracle Report</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; color: #111113; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #E4E4E7; padding: 8px 10px; text-align: left; vertical-align: top; font-size: 13px; }
    th { background: #F7F7F8; }
    img { border: 1px solid #D4D4D8; border-radius: 6px; }
  </style>
</head>
<body>
  <h1>Pebble Playground Debug Oracle Report</h1>
  <p>Total: ${results.length} | PASS: ${passCount} | FAIL: ${failCount} | BLOCKED: ${blockedCount}</p>
  <table>
    <thead>
      <tr><th>Program</th><th>Status</th><th>Invariant / Layer</th><th>Details</th><th>Step 1</th><th>Middle</th><th>Last</th></tr>
    </thead>
    <tbody>
      ${htmlRows}
    </tbody>
  </table>
</body>
</html>`;
fs.writeFileSync(path.join(QA_DIR, 'index.html'), reportHtml, 'utf8');

console.log('\n=== PLAYGROUND DEBUG ORACLE ===');
for (const r of sorted) {
  if (r.status !== 'PASS') {
    console.log(`${r.id.padEnd(36)} | ${r.status.padEnd(7)} | ${r.failingInvariant}/${r.failingLayer} | ${r.detail}`);
  }
}
console.log(`\nPASS: ${passCount}/${results.length} | FAIL: ${failCount} | BLOCKED: ${blockedCount}`);
console.log(`Ledger: ${path.join(QA_DIR, 'DEBUG_LEDGER.md')}`);
console.log(`Report: ${path.join(QA_DIR, 'index.html')}`);
if (failCount > 0) process.exit(1);
