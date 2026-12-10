import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { preflightPlaygroundCode } from '../adapters/preflight.ts';

const require = createRequire(import.meta.url);
const { chromium } = require(
  'C:\\Users\\parve\\AppData\\Local\\npm-cache\\_npx\\e41f203b7505f1fb\\node_modules\\playwright'
);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(HERE, '../../../..');
const ROOT_DIR = path.resolve(FRONTEND_DIR, '..');
const PY_EXE = path.resolve(ROOT_DIR, '..', 'venv', 'Scripts', 'python.exe');

function runTracer(language, code) {
  const script = `
import json, sys
sys.path.insert(0, r'${path.join(ROOT_DIR, 'api').replace(/\\/g, '\\\\')}')
from backend.app.execution.runner import execute_code
payload = json.loads(sys.stdin.read())
res = execute_code(payload['language'], payload['code'])
steps = [s.model_dump() if hasattr(s, 'model_dump') else dict(s) for s in (res.trace_steps or [])]
print(json.dumps({'status': res.status, 'stdout': res.stdout, 'stderr': res.stderr, 'steps': steps}))
`;
  const res = spawnSync(PY_EXE, ['-c', script], {
    input: JSON.stringify({ language, code }),
    encoding: 'utf8',
    cwd: ROOT_DIR,
  });
  return JSON.parse(res.stdout.trim());
}

const pyNoPrint = [
  'def two_sum(nums, target):',
  '    seen = {}',
  '    for i, num in enumerate(nums):',
  '        comp = target - num',
  '        if comp in seen:',
  '            return [seen[comp], i]',
  '        seen[num] = i',
  '    return []',
  '',
  'two_sum([2, 7, 11, 15], 9)',
].join('\n');

const javaNoPrint = [
  'import java.util.*;',
  'public class Main {',
  '    static int[] twoSum(int[] nums, int target) {',
  '        Map<Integer, Integer> seen = new HashMap<>();',
  '        for (int i = 0; i < nums.length; i++) {',
  '            int comp = target - nums[i];',
  '            if (seen.containsKey(comp)) {',
  '                return new int[]{seen.get(comp), i};',
  '            }',
  '            seen.put(nums[i], i);',
  '        }',
  '        return new int[]{};',
  '    }',
  '    public static void main(String[] args) {',
  '        twoSum(new int[]{2, 7, 11, 15}, 9);',
  '    }',
  '}',
].join('\n');

const javaSolution = [
  'import java.util.*;',
  'class Solution {',
  '    public int[] twoSum(int[] nums, int target) {',
  '        Map<Integer, Integer> seen = new HashMap<>();',
  '        for (int i = 0; i < nums.length; i++) {',
  '            int comp = target - nums[i];',
  '            if (seen.containsKey(comp)) {',
  '                return new int[]{seen.get(comp), i};',
  '            }',
  '            seen.put(nums[i], i);',
  '        }',
  '        return new int[]{};',
  '    }',
  '}',
].join('\n');

const preJavaSol = preflightPlaygroundCode('java', javaSolution, 'nums = [2,7,11,15], target = 9');
const cases = [
  { name: 'py_no_print', lang: 'python', userCode: pyNoPrint, execCode: pyNoPrint },
  { name: 'java_no_print', lang: 'java', userCode: javaNoPrint, execCode: javaNoPrint },
  { name: 'java_solution_wrapped', lang: 'java', userCode: javaSolution, execCode: preJavaSol.ok ? preJavaSol.code : javaSolution },
];

const vite = spawn('npx', ['vite', '--port', '4177', '--strictPort'], {
  cwd: FRONTEND_DIR,
  shell: true,
  stdio: 'ignore',
});
const wait = async () => {
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch('http://localhost:4177/')).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
};

try {
  await wait();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:4177/?qa=1#playground/gallery', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.__PEBBLE_LOAD_QA__ === 'function');

  for (const c of cases) {
    const tr = runTracer(c.lang, c.execCode);
    console.log(`\n=== ${c.name} (status=${tr.status}, totalSteps=${tr.steps.length}, stdout=${JSON.stringify(tr.stdout)}) ===`);
    console.log('LAST 3 RAW STEPS:');
    for (const s of tr.steps.slice(-3)) {
      console.log(JSON.stringify({
        step: s.step,
        line_number: s.line_number,
        event_type: s.event_type,
        operation_type: s.operation_type,
        return_value: s.return_value,
        call_stack: s.call_stack,
      }));
    }
    const n = await page.evaluate((p) => window.__PEBBLE_LOAD_QA__(p), {
      id: c.name,
      trace_steps: tr.steps,
      code: c.userCode,
      language: c.lang,
      mode: 'code',
      title: c.name,
      stdout: tr.stdout || '',
    });
    await page.waitForTimeout(80);
    if (n > 1) {
      await page.evaluate((idx) => window.__PEBBLE_SEEK_QA__(idx), n - 1);
      await page.waitForTimeout(80);
    }
    const uiText = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="output-card"]');
      return card ? card.innerText.replace(/\s+/g, ' ').trim() : 'MISSING';
    });
    console.log('UI output-card:', uiText);
  }
  await browser.close();
} finally {
  vite.kill();
}
