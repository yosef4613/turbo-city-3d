#!/usr/bin/env node
// כלי (r6-flow): אילו חומרים גורמים ל-three לחשב מחדש את פרמטרי התוכנית (getProgram → getParameters + מפתח מטמון)
// בפריים רגיל — עלות CPU והקצאות בכל ציור. סופר קריאות ל-customProgramCacheKey של כל חומר (נקרא רק משם).
// node tests/perf/r6-flow/progswitch.mjs [quality=low] [tod=12] [frames=120]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const [q = 'low', tod = '12', framesArg = '120'] = process.argv.slice(2);
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
await page.goto(server.url + `?test&tod=${tod}&rq=${q}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
const r = await page.evaluate((F) => {
  const T = window.__TC3D; const R = T.api('render'); const W = T.api('world'); const C = T.api('city');
  const p = W.poi('city_square');
  const n = C.nearestRoad(p.x + 60, p.z + 60, 400) || { x: p.x, z: p.z, heading: 0 };
  T.api('player').teleport(n.x, n.z, n.heading || 0);
  T.step(120); T.input.hold('up'); T.step(60);
  const counts = new Map(); const seen = new Set();
  const hook = (m, o) => {
    if (!m || seen.has(m)) return;
    seen.add(m);
    const orig = m.customProgramCacheKey;
    const label = (m.name || m.type) + '<' + (o.name || (o.parent && o.parent.name) || o.type) + '>';
    m.customProgramCacheKey = function () { counts.set(label, (counts.get(label) || 0) + 1); return orig.call(this); };
  };
  const scan = () => R.scene().traverse((o) => { for (const m of [].concat(o.material || [])) hook(m, o); if (o.customDepthMaterial) hook(o.customDepthMaterial, o); if (o.customDistanceMaterial) hook(o.customDistanceMaterial, o); });
  scan();
  for (let i = 0; i < F; i++) { T.step(1); if (i % 30 === 0) scan(); }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 40);
}, Number(framesArg));
console.log(`חישובי getProgram לחומר ב-${framesArg} פריימים (${q}, ${tod}:00):`);
for (const [k, v] of r) console.log(String(v).padStart(6), k);
await browser.close(); await server.close();
