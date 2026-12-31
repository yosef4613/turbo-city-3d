#!/usr/bin/env node
// r3-car-types — דו־גלגליים וטרקטורון במגרש הניסוי (?test=vehicles): לכל אחד —
//   · נוסע (מאיץ מעל 25 קמ"ש; הקטנוע — מעל 20), פונה ולא מתהפך
//   · אופנוע/קטנוע נוטה לכיוון הפנייה (הגוף "נשכב" לצד של מרכז הסיבוב), וחוזר לזקוף בנסיעה ישרה
//   · שני גלגלים בתמונה (טרקטורון — 4, טוק־טוק — 3), המושב (seat) על האוכף באמצע, בלי שגיאות
//   · הרוכב מוצג כשיש נהג ומוסתר כשהכלי חונה ריק (uOcc)
// שימוש: node tests/vehicles/bikes.mjs [--no-build]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
let fail = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fail++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 160, height: 100 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test=vehicles&seed=3&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  const BIKES = ['bicycle', 'scooter', 'courier', 'motorbike', 'policebike', 'atv', 'tuk'];
  const res = await page.evaluate(async (BIKES) => {
    const T = window.__TC3D, V = T.api('vehicles'), R = T.api('render');
    for (const v of V.list()) if (v.driver === 'none') V.despawn(v.id);
    const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
    const out = {};
    for (const type of BIKES) {
      const spot = V.testGround().spots.lane(3);
      const id = V.spawn(type, spot, { driver: 'ai' });
      V.physicsMode(id, 'full');
      const o = V.object3d(id);
      R.setCameraOverride({ x: spot.x + 6, y: 4, z: spot.z + 6, lx: spot.x, ly: 0.5, lz: spot.z, fov: 50 });
      const r = { type };
      // האצה ישרה
      V.setControls(id, { throttle: 1, steer: 0 });
      for (let k = 0; k < 150; k++) { T.step(1); if (k % 5 === 0) await raf(); }
      r.kmh = V.get(id).kmh;
      await raf(); await raf();
      const lean = () => { o.updateMatrixWorld(); const e = o.matrixWorld.elements; const xl = Math.hypot(e[0], e[2]) || 1; return (e[4] * e[0] + e[6] * e[2]) / xl; };
      r.leanStraight = lean();
      // פנייה: מרכז הסיבוב לפי שינוי המהירות
      V.setControls(id, { throttle: 0.55, steer: 0.7 });
      const P = [];
      let maxLean = 0, minUp = 1;
      for (let k = 0; k < 120; k++) {
        T.step(1);
        if (k % 3 === 0) { await raf(); const g = V.get(id); P.push([g.x, g.z]); const l = lean(); if (Math.abs(l) > Math.abs(maxLean)) maxLean = l; }
        const e = o.matrixWorld.elements; minUp = Math.min(minUp, V.telemetry(id).roll != null ? Math.cos((V.telemetry(id).roll * Math.PI) / 180) : e[5]);
      }
      const m = P.length - 1;
      const ax = (P[m][0] - P[m - 1][0]) - (P[m - 1][0] - P[m - 2][0]), az = (P[m][1] - P[m - 1][1]) - (P[m - 1][1] - P[m - 2][1]);
      const e = o.matrixWorld.elements, xl = Math.hypot(e[0], e[2]) || 1;
      r.centerRight = (ax * e[0] + az * e[2]) / xl; // > 0: מרכז הסיבוב מימין
      r.maxLean = maxLean; // > 0: החלק העליון נוטה ימינה
      r.minUp = minUp;
      r.kmhTurn = V.get(id).kmh;
      // יציאה מהפנייה — זקוף שוב
      V.setControls(id, { throttle: 0.4, steer: 0 });
      for (let k = 0; k < 90; k++) { T.step(1); if (k % 3 === 0) await raf(); }
      r.leanAfter = lean();
      r.upAfter = V.object3d(id).matrixWorld.elements[5];
      r.wheels = (() => { let c = -1; o.traverse((x) => { if (x.isInstancedMesh) c = x.count; }); return c; })();
      r.seat = V.seat(id, 'driver');
      const paintU = () => { let u = null; o.traverse((x) => { const U = x.material && x.material.userData && x.material.userData.U; if (U && U.uOcc && !u) u = U.uOcc; }); return u ? u.value : null; };
      r.occAi = paintU();
      const cam = () => { const g = V.get(id); R.setCameraOverride({ x: g.x + 5, y: 3, z: g.z + 5, lx: g.x, ly: 0.6, lz: g.z, fov: 50 }); };
      cam(); for (let k = 0; k < 3; k++) { T.step(1); await raf(); }
      r.occAi = paintU();
      V.setDriver(id, 'none');
      cam();
      for (let k = 0; k < 4; k++) { T.step(1); await raf(); }
      r.occNone = paintU();
      V.despawn(id);
      out[type] = r;
    }
    return out;
  }, BIKES);
  for (const t of BIKES) {
    const r = res[t];
    const two = t !== 'atv' && t !== 'tuk', nW = t === 'tuk' ? 3 : two ? 2 : 4; // טוק־טוק: שלושה גלגלים, ולא נוטה
    ok(`${t}: נוסע`, r.kmh > (t === 'bicycle' ? 12 : t === 'scooter' || t === 'courier' ? 20 : 25), `${r.kmh} קמ"ש, בפנייה ${r.kmhTurn}`);
    ok(`${t}: לא מתהפך בפנייה ואחריה`, r.upAfter > 0.8 && r.minUp > 0.6, `up ${r.upAfter.toFixed(2)}`);
    if (two) {
      ok(`${t}: נוטה לכיוון הפנייה`, Math.abs(r.maxLean) > 0.12 && Math.sign(r.maxLean) === Math.sign(r.centerRight), `נטייה ${r.maxLean.toFixed(2)}, מרכז ${r.centerRight > 0 ? 'מימין' : 'משמאל'}`);
      ok(`${t}: זקוף בנסיעה ישרה`, Math.abs(r.leanStraight) < 0.06 && Math.abs(r.leanAfter) < 0.1, `${r.leanStraight.toFixed(3)} / ${r.leanAfter.toFixed(3)}`);
    }
    ok(`${t}: ${two ? 'שני' : t === 'tuk' ? 'שלושה' : 'ארבעה'} גלגלים בתמונה`, r.wheels === nW, String(r.wheels));
    ok(`${t}: המושב על האוכף, באמצע`, r.seat && r.seat.x === 0 && r.seat.y > 0.2 && r.seat.y < 0.9 && Math.abs(r.seat.z) < 0.6, JSON.stringify(r.seat));
    ok(`${t}: רוכב כשיש נהג, מוסתר כשחונה ריק`, r.occAi === 1 && r.occNone === 0, `${r.occAi}/${r.occNone}`);
  }
  ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
} finally {
  await browser.close();
  server.close();
}
console.log(fail ? `נכשלו ${fail} מתוך ${n}` : `הכול עבר (${n} בדיקות)`);
process.exit(fail ? 1 : 0);
