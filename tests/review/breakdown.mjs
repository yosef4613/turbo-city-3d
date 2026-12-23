#!/usr/bin/env node
// פירוק עלות: חונים, אנשים, תנועה, רכבים — בשלושה מקומות, בעמידה ובנסיעה.
//   TC3D_DIST=… node tests/review/breakdown.mjs [--q low|high] [--json קובץ]
// לכל מצב: מ"ש מעבד לפריים לכל מערכת (בלי הגשת הציור), קריאות, משולשים, ומ"ש ציור ב-SwiftShader (לא כרטיס אמיתי).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low'), jsonOut = arg('--json', null);
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1.5 });
await page.goto(server.url + `?test&nomenu&nosave&rstill&rsoft=0&rq=${Q}&tod=12&weather=clear&seed=3`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 900000 });
const R = await page.evaluate(async () => {
  const T = window.__TC3D, A = (i) => T.api(i), P = A('player'), V = A('vehicles'), C = A('city'), W = A('world');
  const rd = A('render'), ren = rd.renderer(), gl = ren.getContext(), scene = rd.scene(), px = new Uint8Array(4);
  const posOf = P.position.bind(P); let driving = false;
  P.position = (...a) => { const o = posOf(...a); if (driving && o && P.mode() === 'drive') { o.speed = 14; o.kmh = 50; } return o; };
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const home = (A('home').info() || {}).door;
  const PLACES = [['center', W.poi('city_square')], ['oldtown', W.poi('old_town_market')], ['suburb', home]];
  const out = [];
  const group = (name) => scene.children.filter((o) => o.name === name);
  for (const [place, p] of PLACES) {
    if (!p) { out.push({ place, error: 'אין מקום' }); continue; }
    const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
    P.teleport(n.x, n.z, n.heading || 0); T.step(30);
    if (P.mode() !== 'drive') { const vid = V.nearest(n.x, n.z, 150); if (vid) { const v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading); T.step(1); P.enter(vid); T.step(90); } }
    const vid = P.vehicle(); if (vid) V.teleport(vid, { x: n.x, z: n.z, heading: n.heading || 0 });
    T.step(600);
    const measure = async (variant, hide) => {
      const hidden = []; for (const nm of hide) for (const g of group(nm)) if (g.visible) { g.visible = false; hidden.push(g); }
      const r = { place, variant, parked: C.parkedCars() };
      for (const mode of ['stand', 'drive']) {
        driving = mode === 'drive';
        const h = n.heading || 0; let k = 0;
        T.timing(true); T.takeTiming();
        const N = 90;
        for (let i = 0; i < N; i++) {
          // נסיעה: הלוך ושוב 40 מ' על הכביש, כך שהמקום נשאר אותו מקום
          if (driving && vid) { k += 14 / 60; const d = 40 - Math.abs((k % 80) - 40); V.teleport(vid, { x: n.x + Math.sin(h) * d, z: n.z - Math.cos(h) * d, heading: h }); }
          for (const nm of hide) for (const g of group(nm)) g.visible = false;
          T.stepOnly(1);
          if (i % 30 === 29) await new Promise((z) => setTimeout(z, 0));
        }
        const tm = T.takeTiming(), cpu = {};
        for (const s in tm) cpu[s] = +(((s === 'render' ? tm[s].u : tm[s].u + tm[s].f)) / N).toFixed(3);
        driving = false;
        for (const nm of hide) for (const g of group(nm)) g.visible = false;
        for (let i = 0; i < 4; i++) { T.render(); await new Promise((z) => setTimeout(z, 0)); }
        const ms = [], calls = [], tris = [];
        for (let i = 0; i < 8; i++) { ren.info.reset(); sync(); const t0 = performance.now(); T.render(); sync(); ms.push(performance.now() - t0); calls.push(ren.info.render.calls); tris.push(ren.info.render.triangles); await new Promise((z) => setTimeout(z, 0)); }
        r[mode] = { cpu, cpuSum: +Object.values(cpu).reduce((a, b) => a + b, 0).toFixed(2), drawMs: Math.round(med(ms)), calls: Math.max(...calls), tris: Math.max(...tris) };
      }
      for (const g of hidden) g.visible = true;
      out.push(r);
    };
    await measure('warmup', []); out.pop(); // חימום: המדידה הראשונה בכל מקום יוצאת גבוהה
    await measure('full', []);
    await measure('nopeds', ['peds']);
    await measure('notraffic', ['traffic']);
    await measure('novehicles', ['vehicles']);
    await measure('full2', []);
    if (C.parkedClear) {
      const near = C.parkedSlots().filter((s) => (s.x - n.x) ** 2 + (s.z - n.z) ** 2 < 700 * 700);
      C.parkedClear(near.map((s) => ({ x: s.x, z: s.z })), 0.5); T.step(5);
      await measure('noparked', []);
    }
  }
  return { out, scene: scene.children.map((o) => o.name) };
});
await browser.close(); await server.close();
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(R, null, 1));
console.log('קבוצות:', R.scene.filter(Boolean).join(','));
for (const r of R.out) {
  if (r.error) { console.log(r.place, r.error); continue; }
  for (const m of ['stand', 'drive']) console.log(`${r.place} ${r.variant} ${m}: cpu ${r[m].cpuSum} (city ${r[m].cpu.city} peds ${r[m].cpu.peds} traffic ${r[m].cpu.traffic} vehicles ${r[m].cpu.vehicles}) · draw ${r[m].drawMs} · calls ${r[m].calls} · tris ${Math.round(r[m].tris / 1000)}k · parked ${r.parked ? r.parked.on : '-'}`);
}
process.exit(0);
