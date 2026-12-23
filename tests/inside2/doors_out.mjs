#!/usr/bin/env node
// r4-gfx-inside2 — רואים מאיפה נכנסים? יוסף עומד 5 ו-12 מ' מול הדלת של כל מקום, במצלמה הרגילה. TC3D_DIST=<בנייה> node tests/inside2/doors_out.mjs --out <תיקייה> [--tod 12] [--only terminal,…]
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(arg('out', 'doors-out')), only = arg('only', '') ? arg('only', '').split(',') : null; fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(300000);
await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=' + arg('tod', 12)); await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''));
await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'); T.api('traffic').setDensity(0); if (P.vehicle()) { P.exit(); T.step(60); }
  const C = T.api('city'), H = T.api('home'), G = T.api('growth'), api = (x) => (typeof x === 'function' ? x() : x);
  const gar = (stage, id, k) => () => { G.setStage(stage); T.step(5); const g = G.interior().places().find((p) => p.id === id).gates[k]; return { x: g.sill.x, z: g.sill.z, out: g.out }; };
  window.__D = {
    terminal: () => { const s = api(C.terminal).sills()[0]; return { x: s.x, z: s.z, out: s.out }; }, taxi: () => { const s = api(C.terminal).sills()[3]; return { x: s.x, z: s.z, out: s.out }; },
    skytower: () => api(C.skytower).sill(), home1: () => { H.setLevels && H.setLevels(1, 1); return H.sill ? H.sill() : null; }, neighbor: () => { const d = H.neighbor.info().door; return { x: d.x, z: d.z, out: [Math.sin(d.heading), -Math.cos(d.heading)] }; },
    garage1: gar(1, 'old', 1), garage2: gar(2, 'old', 1), garage3: gar(3, 'branch', 1), garage4: gar(4, 'compound', 3), garage4lobby: gar(4, 'compound', 8), garage5: gar(5, 'compound', 3), garage5lobby: gar(5, 'compound', 8), showroom: gar(5, 'showroom', 0),
  };
});
if (process.argv.includes('--near')) console.log(JSON.stringify(await page.evaluate(() => { const s = window.__D.terminal(); return window.__TC3D.api('city').collidersNear(s.x, s.z - 10, 12).map((b) => [b.id, +(b.minX - s.x).toFixed(1), +(b.maxX - s.x).toFixed(1), +(b.minZ - s.z).toFixed(1), +(b.maxZ - s.z).toFixed(1)]); })));
for (const id of await page.evaluate(() => Object.keys(window.__D))) {
  if (only && !only.includes(id)) continue;
  for (const d of [5, 12]) {
    const r = await page.evaluate(async ([id, d]) => {
      const T = window.__TC3D, P = T.api('player'); let s = null; try { s = window.__D[id](); } catch (e) { return String(e.message); } if (!s) return 'אין סף';
      const h = Math.atan2(-s.out[0], s.out[1]); P.teleport(s.x + s.out[0] * d, s.z + s.out[1] * d, h); for (let i = 0; i < 45; i++) { T.step(2); await new Promise((q) => setTimeout(q, 25)); } T.render(); return 'ok';
    }, [id, d]);
    if (r !== 'ok') { console.log(id, r); break; }
    await page.screenshot({ path: path.join(OUT, `${id}_${d}.jpg`), type: 'jpeg', quality: 70 });
  }
}
await browser.close(); process.exit(0);
