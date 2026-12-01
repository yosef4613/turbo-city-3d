#!/usr/bin/env node
// צילומי בקרה של הצי (fleet.js) — מצלמות קרובות. צריך dist בנוי. הצילומים מחוץ למאגר: TC3D_SHOTS.
// שימוש: node tests/airport/fleet_shots.mjs [--only id,id] [--day|--night]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'fleet'));
if (OUT === ROOT || OUT.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const times = process.argv.includes('--day') ? ['day'] : process.argv.includes('--night') ? ['night'] : ['day', 'night'];
const W = Number(arg('--w', 1280)), H = Number(arg('--h', 720));
// cam — פונקציה (בדף) של הפריסה L ושל הצי F: מחזירה {x,y,z,lx,ly,lz,fov} ואפשר להוסיף מטוסים
const SHOTS = [
  { id: 'f1_g4', name: 'צר־גוף בשער 4 (3/4 מקדימה)', day: 14, night: 21.5,
    cam: `const s = L.stands[3]; return { x: s.x + 34, y: L.ground + 7, z: s.zNose + 30, lx: s.x, ly: L.ground + 4, lz: s.zNose + 12, fov: 45 };` },
  { id: 'f2_g3', name: 'רחב־גוף בשער 3', day: 14, night: 21.5,
    cam: `const s = L.stands[2]; return { x: s.x + 52, y: L.ground + 9, z: s.zNose + 55, lx: s.x, ly: L.ground + 6, lz: s.zNose + 22, fov: 45 };` },
  { id: 'f3_row', name: 'שורת השערים מהרחבה', day: 15, night: 21.5,
    cam: `const s = L.stands[4]; return { x: s.x - 20, y: L.ground + 14, z: s.zNose + 95, lx: s.x - 60, ly: L.ground + 4, lz: s.zNose + 20, fov: 50 };` },
  { id: 'f4_tail', name: 'זנבות מאחור', day: 15, night: 21.5,
    cam: `const s = L.stands[1]; return { x: s.x + 10, y: L.ground + 12, z: s.zNose + 70, lx: s.x - 5, ly: L.ground + 8, lz: s.zNose + 30, fov: 45 };` },
  { id: 'f5_air', name: 'באוויר: גלגלים מקופלים, אורות', day: 13, night: 21.5,
    cam: `const r = L.runway; const h = F.add('AC-NB-01', 'sunbeak:0'); F.set(h, { x: r.x0 + 500, y: L.ground + 60, z: r.z, heading: Math.PI / 2, pitch: 0.06, roll: 0.12, gear: 0, lights: { nav: 1, beacon: 1, strobe: 1, landing: 1 }, visible: true });
      const h2 = F.add('AC-MW-01', 'tidewind:1'); F.set(h2, { x: r.x0 + 420, y: L.ground + 40, z: r.z + 60, heading: Math.PI / 2, pitch: 0.05, roll: 0, gear: 0.5, lights: { nav: 1, beacon: 1, strobe: 0, landing: 1 }, visible: true });
      return { x: r.x0 + 540, y: L.ground + 52, z: r.z + 40, lx: r.x0 + 470, ly: L.ground + 52, lz: r.z + 20, fov: 50 };` },
  { id: 'f6_app', name: 'בגישה בלילה מרחוק (אור נחיתה)', day: 13, night: 21.5,
    cam: `const r = L.runway; const h = F.add('AC-NB-01', 0); F.set(h, { x: r.x0 - 1800, y: L.ground + 95, z: r.z, heading: Math.PI / 2, pitch: 0.04, roll: 0, gear: 1, lights: { nav: 1, beacon: 1, strobe: 1, landing: 1, taxi: 1 }, visible: true });
      return { x: r.x0 + 300, y: L.ground + 12, z: r.z + 30, lx: r.x0 - 1800, ly: L.ground + 95, lz: r.z, fov: 45 };` },
  { id: 'f7_tp', name: 'טורבו־פרופ ומטען', day: 14, night: 21.5,
    cam: `const s = L.stands.find((q) => q.id === 'R1'); const r = L.runway; const h = F.add('AC-TP-01', 5); F.set(h, { x: s.x + 70, y: L.ground, z: s.zNose + 45, heading: 2.3, pitch: 0, roll: 0, gear: 1, lights: { nav: 1, beacon: 1, taxi: 1 }, visible: true });
      return { x: s.x + 50, y: L.ground + 6, z: s.zNose + 80, lx: s.x + 60, ly: L.ground + 3, lz: s.zNose + 30, fov: 50 };` },
  { id: 'f8_cargo', name: 'מטען', day: 14, night: 21.5,
    cam: `const s = L.stands.find((q) => q.id === 'K2'); return { x: s.x + 45, y: L.ground + 8, z: s.zNose + 75, lx: s.x - 10, ly: L.ground + 5, lz: s.zNose + 25, fov: 50 };` },
  { id: 'f9_left', name: 'צד שמאל: מטוס בהסעה מזרחה', day: 14, night: 21.5,
    cam: `const tx = L.taxi; const x = (tx.x0 + tx.x1) / 2; const h = F.add('AC-RJ-01', 'aurelia:0'); F.set(h, { x, y: L.ground, z: tx.z, heading: Math.PI / 2, pitch: 0, roll: 0, gear: 1, lights: { nav: 1, beacon: 1, taxi: 1 }, visible: true });
      const h2 = F.add('AC-NB-01', 'skyline:0'); F.set(h2, { x: x + 60, y: L.ground, z: tx.z, heading: Math.PI / 2, pitch: 0, roll: 0, gear: 1, lights: { nav: 1, beacon: 1, taxi: 1 }, visible: true });
      return { x: x + 8, y: L.ground + 5, z: tx.z - 38, lx: x + 20, ly: L.ground + 4, lz: tx.z, fov: 50 };` },
];
const list = only.length ? SHOTS.filter((s) => only.includes(s.id)) : SHOTS;

const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const shot of list) {
  for (const when of times) {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error' || /הצי|fleet/.test(m.text())) errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${server.url}?test&tod=${shot[when]}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
    const res = await page.evaluate((src) => {
      const T = window.__TC3D, F = globalThis.__airportFleet, L = globalThis.__airportLayout;
      if (!F || !L) return 'אין צי';
      const C = new Function('L', 'F', src)(L, F);
      T.api('render').setCameraOverride(C);
      T.step(2);
      return 'ok';
    }, shot.cam);
    // הלוגואים נטענים — מחכים שכל השורות יצוירו איתם
    if (res === 'ok') {
      await page.waitForFunction(() => { window.__TC3D.step(1); const d = globalThis.__airportFleet.debug(); return d.rows.every((r) => r.painted && r.logos); }, null, { timeout: 120000, polling: 500 }).catch(() => errs.push('הלוגואים לא נטענו'));
      await page.evaluate(() => window.__TC3D.step(3));
    }
    const url = await page.evaluate(() => { const T = window.__TC3D; T.render(); const c = T.api('render').canvas(); return c ? c.toDataURL('image/png') : null; });
    const file = path.join(OUT, `${shot.id}_${when}.png`);
    if (url) fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    const st = await page.evaluate(() => ({ stats: window.__TC3D.api('render').stats(), fl: globalThis.__airportFleet ? globalThis.__airportFleet.stats() : null }));
    const b = res !== 'ok' || errs.length;
    if (b) bad++;
    console.log(`${b ? '✗' : '✓'} ${shot.id} ${when} — ${shot.name} · קריאות ${st.stats.calls}, משולשים ${st.stats.triangles} · הצי ${JSON.stringify(st.fl)}${errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''}${res !== 'ok' ? ' — ' + res : ''}`);
    await page.close();
  }
}
await browser.close();
await server.close();
console.log(`צילומים: ${OUT}`);
process.exit(bad ? 1 : 0);
