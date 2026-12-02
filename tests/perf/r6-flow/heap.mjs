#!/usr/bin/env node
// כלי (r6-flow): זיכרון ה-JS — כמה כל מערכת מוסיפה באתחול (gc לפני כל מדידה), ואחרי דקה של נסיעה.
// node tests/perf/r6-flow/heap.mjs [--q low] · ‏TC3D_DIST
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const Q = argv.includes('--q') ? argv[argv.indexOf('--q') + 1] : 'low';
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
await page.goto(server.url + `?test&rq=${Q}&tod=12`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const r = await page.evaluate(() => {
  const T = window.__TC3D;
  const mb = () => { gc(); return Math.round(performance.memory.usedJSHeapSize / 1048576); };
  const after = mb();
  const W = T.api('world'); const C = T.api('city');
  const p = W.poi('city_square');
  const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
  T.api('player').teleport(n.x, n.z, n.heading || 0);
  T.input.hold('up');
  for (let i = 0; i < 120; i++) T.step(30);
  T.input.clear();
  return { after, drive: mb() };
});
const per = await page.evaluate(() => window.__TC3D.initHeap());
console.log(`זיכרון JS (אחרי gc): אחרי הטעינה ${r.after} מ"ב · אחרי ~1 דק' נסיעה ${r.drive} מ"ב`);
if (per) console.log('לפי מערכת (מ"ב, באתחול):', Object.entries(per).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
await browser.close(); await server.close();
