#!/usr/bin/env node
// הורדת רכב מהגרר כשהגב קרוב לקיר (vehicles.towRoom + towSlide): הרכב לא נכנס למבנה ולא נזרק הצידה, והגרר מתקדם רק אם יש מקום מלפנים.
//   TC3D_DIST=<בנייה> node tests/vehicles/tow_wall.mjs [--shots=<תיקייה>]        בלי towRoom בבנייה — מודדים את ההתנהגות הישנה
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), SH = (process.argv.find((a) => a.startsWith('--shots=')) || '').split('=')[1];
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: SH ? { width: 960, height: 540 } : { width: 192, height: 108 } });
await page.goto(server.url + '?test=vehicles&nosave');
await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 90000 });
await page.evaluate(() => {
  const T = window.__TC3D, V = T.api('vehicles'), W = T.api('world'), C = T.api('city'); T.api('traffic').setDensity(0);
  const step = (n) => { for (let i = 0; i < n; i++) T.input.tap('_none'); }; // צעד בלי ציור
  // קיר ישר וארוך: רחבה שטוחה לפניו. dist — מהגב של הגרר עד הקיר
  const inP = (x, z, a) => { let r = false; for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) if (a[i + 1] > z !== a[j + 1] > z && x < ((a[j] - a[i]) * (z - a[i + 1])) / (a[j + 1] - a[i + 1]) + a[i]) r = !r; return r; };
  const SL = V.staticList(); const hit = (x, z) => SL.some((P) => x >= P.minX && x <= P.maxX && z >= P.minZ && z <= P.maxZ && inP(x, z, P.pts));
  window.__walls = (n) => { const out = []; for (const P of SL) { if (P.h < 4) continue; for (let i = 0, j = P.pts.length - 2; i < P.pts.length && out.length < n; j = i, i += 2) {
    const ax = P.pts[j], az = P.pts[j + 1], bx = P.pts[i], bz = P.pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 12) continue; const mx = (ax + bx) / 2, mz = (az + bz) / 2; let nx = (bz - az) / L, nz = -(bx - ax) / L; if (hit(mx + nx * 0.5, mz + nz * 0.5)) { nx = -nx; nz = -nz; }
    const g = W.heightAt(mx, mz); let free = true; for (let d = 1; d < 30 && free; d += 1.5) for (const s of [-2, 0, 2]) { const x = mx + nx * d - nz * s, z = mz + nz * d + nx * s; if (hit(x, z) || W.isWater(x, z) || Math.abs(W.heightAt(x, z) - g) > 0.8) free = false; }
    if (free && !C.collidersNear(mx + nx * 14, mz + nz * 14, 15, 'rail').length && !out.some((o) => Math.hypot(o.x - mx, o.z - mz) < 60)) out.push({ x: mx, z: mz, nx, nz }); } } return out; };
  window.__drop = (w, dist, block, stop) => {
    const h = Math.atan2(w.nx, -w.nz), sp = V.spec('tow'), at = (d) => ({ x: w.x + w.nx * d, z: w.z + w.nz * d, heading: h }), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    for (const v of V.list()) if (D(v, w) < 45) V.despawn(v.id);
    T.api('player').teleport(w.x + w.nx * 14 + w.nz * 12, w.z + w.nz * 14 - w.nx * 12, h);
    const tow = V.spawn('tow', at(dist + sp.len / 2), {}), car = V.spawn('sedan', at(dist + sp.len + 6), {}), extra = block ? V.spawn('van', at(dist + sp.len + block + 2.6), {}) : null; step(20);
    V.attachTow(tow, car); step(30); const t0 = V.get(tow), room = V.towRoom ? V.towRoom(tow) : 0, roll = Math.max(0, room), dur = 2.4 + roll * 0.45;
    const e = (k) => { k = Math.max(0, Math.min(1, (k - 0.14) / 0.82)); return k * k * (3 - 2 * k); };
    let jump = 0, p = V.get(car); const n = Math.round(dur * 60);
    for (let i = 1; i <= n; i++) { V.towSlide(tow, 1 - e(i / n), true, roll); step(1); const q = V.get(car); jump = Math.max(jump, D(p, q)); p = q; if (stop && i === Math.round(n * stop)) { window.__ids = [tow, car, extra]; return { room, half: true }; } }
    const a = V.get(car), t1 = V.get(tow); V.detachTow(tow); step(90); const b = V.get(car), cl = V.spec('sedan').len / 2; let inside = 0;
    for (let l = -cl; l <= cl; l += 0.2) for (const s of [-0.8, 0, 0.8]) { const x = a.x + Math.sin(a.heading) * l + Math.cos(a.heading) * s, z = a.z - Math.cos(a.heading) * l + Math.sin(a.heading) * s; if (hit(x, z)) inside++; }
    const r = { room, truck: +D(t0, t1).toFixed(2), side: +Math.abs((t1.x - t0.x) * w.nz - (t1.z - t0.z) * w.nx).toFixed(2), pushed: +D(a, b).toFixed(2), turn: +Math.abs(Math.sin(b.heading - a.heading)).toFixed(2), inside, jump: +jump.toFixed(2), gap: +D(b, V.get(tow)).toFixed(1), dmg: +(V.get(tow).damage || 0).toFixed(2) };
    if (!stop) for (const id of [tow, car, extra]) if (id) V.despawn(id); return r;
  };
});
const has = await page.evaluate(() => !!window.__TC3D.api('vehicles').towRoom);
const walls = await page.evaluate(() => (window.__W = window.__walls(8)));
if (SH) {
  fs.mkdirSync(SH, { recursive: true });
  for (const [name, stop] of [['mid', 0.55], ['end', 1]]) { await page.evaluate(([s]) => { const T = window.__TC3D, w = window.__W[0]; if (window.__ids) for (const i of window.__ids) if (i) T.api('vehicles').despawn(i); window.__drop(w, 1.2, 0, s); if (s === 1) { T.api('vehicles').detachTow(window.__ids[0]); T.step(60); } const y = T.api('world').heightAt(w.x, w.z), P = T.api('player'); P.cameraCut({ x: w.x + w.nx * 9 + w.nz * 13, y: y + 5, z: w.z + w.nz * 9 - w.nx * 13, lx: w.x + w.nx * 7, ly: y + 1, lz: w.z + w.nz * 7, fov: 55, duration: 9, then: 'hold' }); T.step(5); T.render(); T.render(); }, [stop]); await page.screenshot({ path: path.join(SH, `tow_wall_${name}.jpg`), type: 'jpeg', quality: 80 }); }
} else {
  ok('נמצאו קירות לבדיקה', walls.length >= 5, String(walls.length));
  const R = await page.evaluate(() => window.__W.flatMap((w, i) => [0.6, 3, 6, 11].map((d) => ({ i, d, ...window.__drop(w, d, 0) }))));
  const f = (l) => l.map((r) => JSON.stringify(r)).join('\n    ');
  let b = R.filter((r) => r.inside || r.pushed > 0.4 || r.turn > 0.1); ok('הרכב לא יורד לתוך הקיר ולא נזרק', !b.length, `${R.length - b.length}/${R.length} ${f(b)}`);
  b = R.filter((r) => r.d === 11 && (r.truck > 0.3 || r.room)); ok('יש מקום מאחור — הגרר עומד במקום', !b.length, f(b));
  b = R.filter((r) => r.d < 7 && !(r.room > 0 && Math.abs(r.truck - r.room) < 0.4 && r.side < 0.3)); ok('קיר מאחור — הגרר מתקדם ישר, בדיוק כמה שצריך', !b.length, f(b));
  b = R.filter((r) => r.jump > 0.25 || r.gap < 6 || r.dmg > 0.02); ok('בלי קפיצה, ובסוף הרכב מאחורי הגרר', !b.length, f(b));
  const N = await page.evaluate(() => window.__drop(window.__W[0], 0.6, 1.2)); ok('קיר מאחור ורכב מלפנים — towRoom אומר שאין מקום, והגרר לא נוסע', !has || (N.room === -1 && N.truck < 0.5), JSON.stringify(N));
  console.log('    ' + f(R.slice(0, 8)));
}
await browser.close(); server.close(); console.log(bad ? `✗ ${bad} נכשלו` : '✓ הכול עבר'); process.exit(bad ? 1 : 0);
