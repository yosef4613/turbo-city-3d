#!/usr/bin/env node
// כלי (r6-flow): מי מקצה זיכרון בנסיעה — לפי פונקציה וקובץ מקור (דגימת ערימה של V8 דרך CDP, כולל מה שנאסף ב-GC).
// צריך בנייה בלי כיווץ (יש בה הערות "// src/..." לכל קובץ): npx vite build --minify false --outDir /tmp/x ואז TC3D_DIST=/tmp/x
// node tests/perf/r6-flow/allocsrc.mjs [quality=low] [steps=600] [batch=1] [tod=12] · ‏WARM=צעדי חימום (300) · ‏FOCUS=regex — שרשראות הקריאה
//   batch — צעדים לכל פריים ציור (1 ≈ משחק אמיתי ב-60 fps; ‏30 — כמו בשער)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const [q = 'low', stepsArg = '600', batchArg = '1', tod = '12'] = process.argv.slice(2);
const STEPS = Number(stepsArg) || 600, BATCH = Number(batchArg) || 1;
const DIST = process.env.TC3D_DIST || path.join(ROOT, 'dist');
const server = await serve(DIST, 0);
// מפות שורה → קובץ מקור לכל קובץ js בבנייה
const marks = new Map();
for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js'))) {
  const m = [];
  fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\/\/ (src\/\S+|node_modules\/\S+)/.exec(l); if (r) m.push([i + 1, r[1]]); });
  marks.set(f, m);
}
const srcOf = (url, line) => {
  const f = (url || '').split('/').pop(); const m = marks.get(f);
  if (!m || !m.length) return f + ':' + line;
  let s = f, s0 = 0; for (const [i, p] of m) { if (i <= line) { s = p; s0 = i; } else break; }
  return `${s.replace(/^node_modules\//, 'nm/')}~${line - s0}`;
};
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
await page.goto(server.url + `?test&tod=${tod}&rq=${q}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
await page.evaluate((WARM) => {
  const T = window.__TC3D; const W = T.api('world'); const C = T.api('city');
  const p = W.poi('city_square');
  const n = C.nearestRoad(p.x + 60, p.z + 60, 400) || { x: p.x, z: p.z, heading: 0 };
  T.api('player').teleport(n.x, n.z, n.heading || 0);
  T.step(120); T.input.hold('up');
  for (let i = 0; i < WARM; i++) T.step(1); // חימום (אופטימיזציה של V8)
}, Number(process.env.WARM) || 300);
const cdp = await page.context().newCDPSession(page);
await cdp.send('HeapProfiler.enable');
await cdp.send('HeapProfiler.startSampling', { samplingInterval: 2048, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
await page.evaluate(([S, B]) => { const T = window.__TC3D; for (let d = 0; d < S; d += B) { (T.stepOnly || T.step)(B); if (d % 240 === 210) { T.input.hold('left'); for (let i = 0; i < 20; i += B) (T.stepOnly || T.step)(B); T.input.release('left'); } } }, [STEPS, BATCH]);
const { profile } = await cdp.send('HeapProfiler.stopSampling');
let tot = 0;
const self = new Map(), bySrc = new Map();
const FOCUS = process.env.FOCUS ? new RegExp(process.env.FOCUS) : null;
const focus = new Map();
const walk = (n, parent, chain = []) => {
  const cf = n.callFrame;
  let k = `${cf.functionName || '(anon)'} @ ${srcOf(cf.url, cf.lineNumber + 1)}`;
  // פונקציות מובנות (Math.abs, push…) — לייחס לקורא
  if (!cf.url && parent) k = `${cf.functionName}() ← ${parent}`;
  if (n.selfSize) {
    tot += n.selfSize;
    self.set(k, (self.get(k) || 0) + n.selfSize);
    const file = (cf.url ? srcOf(cf.url, cf.lineNumber + 1) : (parent || '').split(' @ ')[1] || '?').split('~')[0];
    bySrc.set(file, (bySrc.get(file) || 0) + n.selfSize);
    if (FOCUS && FOCUS.test(k)) { const ck = [k, ...chain.slice(-(Number(process.env.DEPTH) || 4)).reverse()].join('  <  '); focus.set(ck, (focus.get(ck) || 0) + n.selfSize); }
  }
  for (const c of n.children || []) walk(c, cf.url ? k : parent, FOCUS ? [...chain, k] : chain);
};
walk(profile.head, null);
const kb = (v) => (v / STEPS / 1024).toFixed(1).padStart(7);
console.log(`סה"כ ${kb(tot)} ק"ב/צעד (${q}, ${tod}:00, ${STEPS} צעדים, ${BATCH} צעדים לפריים)`);
console.log('\nלפי קובץ:');
for (const [k, v] of [...bySrc].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(kb(v), k);
console.log('\nלפי פונקציה:');
for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 50)) console.log(kb(v), k);
if (FOCUS) { console.log('\nשרשראות (FOCUS):'); for (const [k, v] of [...focus].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(kb(v), k); }
await browser.close(); await server.close();
