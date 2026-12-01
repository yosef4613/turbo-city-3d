#!/usr/bin/env node
// כלי: מי מקצה זיכרון בלולאה החמה (פרופיל דגימת ערימה של V8 דרך CDP) — בנסיעה במרכז העסקים.
// בנייה בלי כיווץ כדי לקבל שמות: npx vite build --minify false --outDir <dir>, ואז TC3D_DIST=<dir>.
// node tests/perf/allocs.mjs [quality=low] [steps=600] [mode=sim|cpu|render] — cpu: פרופיל זמן CPU במקום הקצאות;
// render: פרופיל זמן של פריימי ציור בלבד (steps/10 פריימים, בלי סימולציה).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [q = 'low', stepsArg = '600', mode = 'sim'] = process.argv.slice(2);
const STEPS = Number(stepsArg) || 600;
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
await page.goto(server.url + `?test&tod=12&rq=${q}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
await page.evaluate(() => {
  const T = window.__TC3D; const W = T.api('world'); const C = T.api('city');
  const p = W.poi('city_square');
  const n = C.nearestRoad(p.x + 60, p.z + 60, 400) || { x: p.x, z: p.z, heading: 0 };
  T.api('player').teleport(n.x, n.z, n.heading || 0);
  T.step(120); T.input.hold('up'); T.step(60);
});
const cdp = await page.context().newCDPSession(page);
const BATCH = Number(process.env.TC3D_BATCH) || 30;
const run = (S) => mode === 'render' ? page.evaluate((S) => { const T = window.__TC3D; for (let i = 0; i < S; i++) T.render(); }, Math.round(S / 10)) : page.evaluate(([S, B]) => { const T = window.__TC3D; for (let d = 0; d < S; d += B) { T.step(B); if (d % 240 === 210) { T.input.hold('left'); T.step(20); T.input.release('left'); } } }, [S, BATCH]);
const agg = new Map();
const key = (cf) => `${cf.functionName || '(anon)'} ${(cf.url || '').split('/').pop()}:${cf.lineNumber + 1}`;
if (mode === 'cpu' || mode === 'render') {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  await run(STEPS);
  const { profile } = await cdp.send('Profiler.stop');
  const dt = profile.timeDeltas; const cnt = new Map();
  for (const id of profile.samples) cnt.set(id, (cnt.get(id) || 0) + 1);
  let tot = 0;
  for (const n of profile.nodes) { const c = cnt.get(n.id) || 0; if (/^\((program|idle)\)$/.test(n.callFrame.functionName)) continue; tot += c; const k = key(n.callFrame); agg.set(k, (agg.get(k) || 0) + c); }
  console.log('JS samples (בלי program/idle)', tot, 'avg interval us', Math.round(dt.reduce((a, b) => a + b, 0) / dt.length));
  for (const [k, v] of [...agg].sort((a, b) => b[1] - a[1]).slice(0, 45)) console.log((100 * v / tot).toFixed(1).padStart(5) + '%', k);
} else {
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  await run(STEPS);
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  let tot = 0;
  const walk = (n, stack) => {
    const k = key(n.callFrame);
    if (n.selfSize) {
      tot += n.selfSize;
      // השורה עצמה + שני הקוראים הקרובים
      const kk = [k, ...stack.slice(-2).reverse()].join('  <  ');
      agg.set(kk, (agg.get(kk) || 0) + n.selfSize);
    }
    for (const c of n.children || []) walk(c, [...stack, k]);
  };
  walk(profile.head, []);
  console.log('total KB/step', (tot / STEPS / 1024).toFixed(1));
  for (const [k, v] of [...agg].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log((v / STEPS / 1024).toFixed(1).padStart(7) + ' KB/step', k);
}
await browser.close(); await server.close();
