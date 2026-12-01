#!/usr/bin/env node
// צילומי בקרה של שדה התעופה החי. צריך dist בנוי (או TC3D_DIST). הצילומים — מחוץ למאגר: TC3D_SHOTS (ברירת מחדל: <tmp>/tc3d_shots/airport).
// שימוש: node tests/airport/shots.mjs [--only id,id] [--day|--night] [--w 1280 --h 720] [--steps N]
//   כל צילום: מצלמה קבועה (setCameraOverride) ביחס לפריסה; --steps — כמה צעדי סימולציה לפני הצילום (ברירת מחדל לפי הצילום).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'airport'));
if (OUT === ROOT || OUT.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const times = process.argv.includes('--day') ? ['day'] : process.argv.includes('--night') ? ['night'] : ['day', 'night'];
const W = Number(arg('--w', 1280)), H = Number(arg('--h', 720));
const STEPS = arg('--steps', null);
// cam: [x, y, z] ומבט [lx, ly, lz] — ביחס לנקודות הפריסה (L.view, L.stands…) מחושב בדף
const SHOTS = [
  { id: 'a1_apron', name: 'הרחבה והשערים מלמעלה', cam: 'apron', fov: 50, day: 11, night: 21.5 },
  { id: 'a2_gate', name: 'שרוול ומטוס בשער', cam: 'gate', fov: 50, day: 15, night: 21 },
  { id: 'a3_view', name: 'מהתצפית: המסלול', cam: 'view', fov: 55, day: 17, night: 21.5 },
  { id: 'a4_tower', name: 'מגדל הפיקוח', cam: 'tower', fov: 50, day: 16, night: 21.5 },
  { id: 'a5_runway', name: 'המסלול מקצה מערבי', cam: 'runway', fov: 55, day: 12, night: 22 },
  { id: 'a6_far', name: 'השדה מרחוק', cam: 'far', fov: 50, day: 12, night: 22 },
  { id: 'c1_landside', name: 'חזית הנוסעים: שם השדה, לוח היציאות, חנויות, מוניות, מלון', cam: 'landside', fov: 55, day: 14, night: 21.5 },
  { id: 'c2_gates', name: 'שלטי השערים מעל השרוולים', cam: 'gates', fov: 50, day: 14, night: 21.5 },
  { id: 'c3_cargo', name: 'מסוף המטען', cam: 'cargo', fov: 55, day: 14, night: 21.5 },
  { id: 'c4_board', name: 'לוח היציאות מקרוב', cam: 'board', fov: 40, day: 14, night: 21.5 },
  // צילומים דינמיים: מחכים (בצעדים) לרגע הנכון
  { id: 'b1_takeoff', name: 'המראה מקרוב מהתצפית', wait: 'takeoff', fov: 50, day: 11, night: 19.6 },
  { id: 'b2_rotate', name: 'רוטציה — מהצד', wait: 'rotate', fov: 45, day: 11, night: 19.6 },
  { id: 'b3_landing', name: 'נחיתה — מעל הסף', wait: 'landing', fov: 45, day: 12, night: 20 },
  { id: 'b4_dock', name: 'השרוול מתחבר', wait: 'dock', fov: 50, day: 12, night: 20 },
  { id: 'b5_push', name: 'דחיפה לאחור', wait: 'push', fov: 50, day: 12, night: 20 },
];
let list = only.length ? SHOTS.filter((s) => only.includes(s.id)) : SHOTS;

const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const shot of list) {
  for (const when of times) {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${server.url}?test&tod=${shot[when]}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
    await page.waitForTimeout(1500);
    // הלוגואים של השלטים נטענים כשהמצלמה קרובה לשדה — ממתינים להם (עד 40 שנ׳)
    await page.evaluate(async () => { const T = window.__TC3D; T.api('render').setCameraOverride({ x: 1900, y: 60, z: 3500, lx: 1900, ly: 0, lz: 3420, fov: 50 }); for (let i = 0; i < 80; i++) { T.step(1); const g = T.api('render').scene().getObjectByName('airport-city'); const c = g && g.userData.airport && g.userData.airport.signs ? g.userData.airport.signs() : null; if (c && c.logos >= c.of) break; await new Promise((r) => setTimeout(r, 500)); } });
    const res = await page.evaluate(([s, steps]) => {
      const T = window.__TC3D;
      const tr = T.api('traffic');
      const L = (T.state().traffic && T.state().traffic.transit && T.state().traffic.transit.airportLayout) || null;
      void L;
      const g = 3;
      const C = {
        apron: { x: 1900, y: 95, z: 3600, lx: 1900, ly: 0, lz: 3440 },
        gate: { x: 1700, y: 14, z: 3485, lx: 1735, ly: 6, lz: 3438 },
        view: { x: 2806, y: g + 4.2, z: 3652, lx: 2300, ly: g + 25, lz: 3600 },
        tower: { x: 2330, y: 30, z: 3500, lx: 2250, ly: 30, lz: 3415 },
        runway: { x: 900, y: 12, z: 3640, lx: 1600, ly: 5, lz: 3590 },
        far: { x: 1200, y: 420, z: 4300, lx: 1900, ly: 0, lz: 3500 },
        landside: { x: 2010, y: 7, z: 3341, lx: 1935, ly: 11, lz: 3376 },
        gates: { x: 1840, y: 13, z: 3505, lx: 1860, ly: 10, lz: 3428 },
        cargo: { x: 1500, y: 14, z: 3540, lx: 1430, ly: 10, lz: 3469 },
        board: { x: 1990, y: 8, z: 3360, lx: 1990, ly: 10.4, lz: 3376 },
      }[s.cam];
      if (s.wait) {
        const ap = () => T.state().traffic.transit.airport;
        const find = (fn) => ap().planes.find(fn);
        let p = null;
        // צעדים גסים עד שהרגע מתקרב, ואז עדינים (כל צעד מצייר פריים — יקר ב-SwiftShader)
        const near = { takeoff: (q) => ['roll', 'rotate', 'climb'].includes(q.phase), rotate: (q) => q.phase === 'roll' && q.v > 40, landing: (q) => q.phase === 'approach' && q.x > -1500, dock: (q) => q.phase === 'taxi_in' && q.z < 3530, push: (q) => q.phase === 'pushback' || q.phase === 'undock' }[s.wait];
        for (let i = 0; i < 4000 && !p; i++) {
          T.step(find(near) ? 15 : 600);
          if (s.wait === 'takeoff') p = find((q) => q.phase === 'climb' && q.x > 2660);
          if (s.wait === 'rotate') p = find((q) => q.phase === 'rotate' && q.pitch > 4);
          if (s.wait === 'landing') p = find((q) => (q.phase === 'approach' || q.phase === 'flare') && q.x > 880);
          if (s.wait === 'dock') p = find((q) => q.phase === 'docking' && q.stand && q.stand[0] === 'G');
          if (s.wait === 'push') p = find((q) => q.phase === 'pushback' && q.z > 3480);
        }
        if (!p) return 'לא הגיע הרגע: ' + s.wait;
        if (s.wait === 'dock') T.step(60 * 9);
        const q = find((x) => x.id === p.id) || p;
        const cams = {
          takeoff: { x: 2806, y: g + 3.2, z: 3652, lx: q.x, ly: q.y + 4, lz: q.z },
          rotate: { x: q.x + 60, y: g + 2, z: 3670, lx: q.x - 10, ly: q.y + 4, lz: q.z },
          landing: { x: 1010, y: g + 2, z: 3660, lx: q.x, ly: q.y + 3, lz: q.z },
          dock: { x: q.x - 34, y: g + 9, z: q.z - 4, lx: q.x - 10, ly: g + 4.5, lz: q.z - 20 },
          push: { x: q.x - 45, y: g + 14, z: q.z + 40, lx: q.x, ly: g + 3, lz: q.z },
        };
        T.api('render').setCameraOverride({ ...cams[s.wait], fov: s.fov });
        T.step(1);
        return 'ok';
      }
      T.api('render').setCameraOverride({ ...C, fov: s.fov });
      T.step(Number(steps) || 2);
      void tr;
      return 'ok';
    }, [shot, STEPS]);
    const url = await page.evaluate(() => { const T = window.__TC3D; T.render(); const c = T.api('render').canvas(); return c ? c.toDataURL('image/png') : null; });
    const file = path.join(OUT, `${shot.id}_${when}.png`);
    if (url) fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    const st = await page.evaluate(() => ({ stats: window.__TC3D.api('render').stats(), ap: (window.__TC3D.state().traffic || {}).transit }));
    const b = res !== 'ok' || errs.length;
    if (b) bad++;
    console.log(`${b ? '✗' : '✓'} ${shot.id} ${when} — ${shot.name} · קריאות ${st.stats.calls}, משולשים ${st.stats.triangles} · ${JSON.stringify(st.ap && st.ap.airportDraw)}${errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''}`);
    await page.close();
  }
}
await browser.close();
await server.close();
console.log(`צילומים: ${OUT}`);
process.exit(bad ? 1 : 0);
