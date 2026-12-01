#!/usr/bin/env node
// צילומי בקרה של מבני שדה התעופה (city/airport) — נקודות מצלמה נוספות, ובדיקת התנועה של השרוולים.
// צריך dist בנוי. הצילומים — מחוץ למאגר: TC3D_SHOTS (ברירת מחדל: <tmp>/tc3d_shots/airport_city).
// שימוש: node tests/airport/city_shots.mjs [--only id,id] [--day|--night] [--anim] [--far]
//   --anim — undock של G1, צעדים, ובדיקה שהשרוול חוזר למנוחה (~15 שנ') ואז dock (~20 שנ'); מדפיס את המצבים.
//   --far  — מצלמה רחוקה (> 3 ק"מ) ובדיקה שהאובייקטים של השדה מוסתרים.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'airport_city'));
if (OUT === ROOT || OUT.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const times = process.argv.includes('--day') ? ['day'] : process.argv.includes('--night') ? ['night'] : ['day', 'night'];
const g = 3;
const SHOTS = [
  { id: 'c1_bridge', cam: { x: 1698, y: 9, z: 3462, lx: 1718, ly: 6, lz: 3438 }, fov: 50, day: 15, night: 21 },
  { id: 'c2_bridges', cam: { x: 1880, y: 30, z: 3500, lx: 1880, ly: 5, lz: 3440 }, fov: 60, day: 10, night: 21.5 },
  { id: 'c3_marks', cam: { x: 1760, y: 40, z: 3530, lx: 1760, ly: 0, lz: 3470 }, fov: 55, day: 12, night: 21.5 },
  { id: 'c4_hold', cam: { x: 1060, y: 18, z: 3520, lx: 1040, ly: 0, lz: 3570 }, fov: 55, day: 12, night: 21.5 },
  { id: 'c5_approach', cam: { x: 560, y: 22, z: 3600, lx: 1100, ly: 3, lz: 3600 }, fov: 55, day: 12, night: 22 },
  { id: 'c6_papi', cam: { x: 600, y: 37.7, z: 3600, lx: 1250, ly: 3, lz: 3560 }, fov: 30, day: 12, night: 22 },
  { id: 'c7_sock', cam: { x: 1300, y: 6, z: 3672, lx: 1290, ly: 8, lz: 3658 }, fov: 55, day: 12, night: 21.5 },
  { id: 'c8_fence', cam: { x: 2760, y: 5, z: 3720, lx: 2790, ly: 3, lz: 3600 }, fov: 55, day: 12, night: 21.5 },
  { id: 'c9_view', cam: { x: 2830, y: 12, z: 3672, lx: 2806, ly: 4, lz: 3652 }, fov: 55, day: 16, night: 21.5 },
  { id: 'c10_tower', cam: { x: 2275, y: 48, z: 3460, lx: 2250, ly: 42, lz: 3415 }, fov: 45, day: 14, night: 21.5 },
  { id: 'c12_taxim', cam: { x: 1905, y: 22, z: 3515, lx: 1900, ly: 0, lz: 3480 }, fov: 55, day: 12, night: 21.5 },
  { id: 'c13_stand', cam: { x: 1790, y: 14, z: 3505, lx: 1775, ly: 0, lz: 3470 }, fov: 55, day: 12, night: 21.5 },
  { id: 'c11_field', cam: { x: 1800, y: 260, z: 3900, lx: 1800, ly: 0, lz: 3560 }, fov: 60, day: 12, night: 22 },
];
const list = only.length ? SHOTS.filter((s) => only.includes(s.id)) : SHOTS;

const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
async function open(tod) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&tod=${tod}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
  await page.waitForTimeout(1000);
  return { page, errs };
}
const AP = () => { const s = window.__TC3D.api('render').scene(); const o = s.getObjectByName('airport-city'); return o ? o.userData.airport : null; };

for (const shot of list) {
  for (const when of times) {
    const { page, errs } = await open(shot[when]);
    await page.evaluate(([s]) => { const T = window.__TC3D; T.api('render').setCameraOverride({ ...s.cam, fov: s.fov }); T.step(2); }, [shot]);
    const url = await page.evaluate(() => { const T = window.__TC3D; T.render(); const c = T.api('render').canvas(); return c ? c.toDataURL('image/png') : null; });
    if (url) fs.writeFileSync(path.join(OUT, `${shot.id}_${when}.png`), Buffer.from(url.split(',')[1], 'base64'));
    const st = await page.evaluate(() => window.__TC3D.api('render').stats());
    if (errs.length) bad++;
    console.log(`${errs.length ? '✗' : '✓'} ${shot.id} ${when} · קריאות ${st.calls}, משולשים ${st.triangles}${errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''}`);
    await page.close();
  }
}

if (process.argv.includes('--anim')) {
  const { page, errs } = await open(15);
  const r = await page.evaluate(([apSrc]) => {
    const T = window.__TC3D; const ap = new Function('return (' + apSrc + ')()')();
    const out = [];
    const b1 = () => ap.bridges().find((b) => b.stand === 'G1');
    out.push(['start', JSON.stringify(b1())]);
    const door = { x: 1723.56, y: 6.4, z: 3440.32 };
    T.emit('airport:bridge', { stand: 'G1', dock: false });
    let t = 0;
    while (b1().state === 'moving' && t < 40 * 60) { T.step(30); t += 30; }
    out.push(['undock ' + (t / 60).toFixed(1) + 's', JSON.stringify(b1())]);
    T.emit('airport:bridge', { stand: 'G1', dock: true, door });
    t = 0;
    const mid = [];
    while (b1().state === 'moving' && t < 40 * 60) { T.step(60); t += 60; if (t % 240 === 0) mid.push(JSON.stringify(b1().cab)); }
    out.push(['dock ' + (t / 60).toFixed(1) + 's', JSON.stringify(b1())]);
    out.push(['path', mid.join(' ')]);
    const c = b1().cab;
    out.push(['err', Math.hypot(c.x - door.x, c.y - door.y, c.z - door.z).toFixed(3)]);
    return out;
  }, [AP.toString()]);
  for (const [k, v] of r) console.log(k, v);
  if (errs.length) { bad++; console.log('שגיאות:', errs.slice(0, 3).join(' | ')); }
  await page.close();
}

if (process.argv.includes('--far')) {
  const { page } = await open(12);
  const r = await page.evaluate(() => {
    const T = window.__TC3D; const R = T.api('render');
    const s = R.scene(); const o = s.getObjectByName('airport-city');
    R.setCameraOverride({ x: 1800, y: 300, z: 7200, lx: 1800, ly: 0, lz: 3500, fov: 50 }); T.step(2); T.render();
    const far = { visible: o.visible, stats: R.stats() };
    R.setCameraOverride({ x: 1800, y: 300, z: 3900, lx: 1800, ly: 0, lz: 3500, fov: 50 }); T.step(2); T.render();
    return { far, near: { visible: o.visible, stats: R.stats() } };
  });
  console.log('רחוק:', JSON.stringify(r.far), ' קרוב:', JSON.stringify(r.near));
  await page.close();
}
await browser.close();
await server.close();
console.log(`צילומים: ${OUT}`);
process.exit(bad ? 1 : 0);
