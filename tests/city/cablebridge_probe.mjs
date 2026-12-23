#!/usr/bin/env node
// גשר המיתרים על המסילה (r4-bridges). צריך dist בנוי (או TC3D_DIST).
//   node tests/city/cablebridge_probe.mjs [--shots <dir>] [--only-walk]
// א. נתונים (Node): העמוד והמעבר מול כבישים, בניינים ומים, השיפוע, והמיתרים מול מעטפת הרכבת.
// ב. בדפדפן: הגשר נבנה, יוסף הולך (קלט אמיתי) מהמדרכה בדרום עד המדרכה בצפון וחזרה במדרגות, המעקה עוצר, מי שהולך מתחת
//    לסיפון לא קופץ, רכב מתחת לסיפון נשאר על הקרקע, הרכבת עוברת, הפירוט נטען/משתחרר בלי שיידר חדש, ומחיר בקריאות ציור.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { loadWorldSync } from '../roads/lib.mjs';
import { planCableBridge } from '../../src/shared/cablebridge.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = arg('--shots', '');
let fails = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };

// ---------- א. נתונים ----------
const W = loadWorldSync(), P = planCableBridge(W);
ok('תכנון: קיים', !!P);
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const road = (x, z) => { let m = 1e9; for (const e of W.roads.edges) { const hw = W.roads.classes[e.cls].width / 2; for (let i = 0; i + 1 < e.pts.length; i++) m = Math.min(m, segD(x, z, e.pts[i], e.pts[i + 1]) - hw); } return m; };
const bld = (x, z) => { let m = 1e9; for (const b of W.buildings) for (let i = 0; i < b.poly.length; i++) m = Math.min(m, segD(x, z, b.poly[i], b.poly[(i + 1) % b.poly.length])); return m; };
{
  const b = P.base; let rm = 1e9, bm = 1e9, sl = 0;
  ok("העמוד: ≥5 מ' מכביש ומבניין, על היבשה", road(b.x, b.z) > 9 && bld(b.x, b.z) > 9 && b.y > 0.8, `כביש ${road(b.x, b.z).toFixed(0)} · בניין ${bld(b.x, b.z).toFixed(0)} · גובה ${(P.top + 2.2 - b.y).toFixed(0)} מ'`);
  P.walk.forEach((p, i) => { rm = Math.min(rm, road(p[0], p[1])); bm = Math.min(bm, bld(p[0], p[1])); if (i) sl = Math.max(sl, Math.abs(p[2] - P.walk[i - 1][2]) / Math.hypot(p[0] - P.walk[i - 1][0], p[1] - P.walk[i - 1][1])); });
  ok("המעבר: לא מעל כביש, ≥3 מ' מבניין, שיפוע ≤ 9.5%", rm > 3 && bm > 3 && sl <= 0.095, `כביש ${rm.toFixed(1)} · בניין ${bm.toFixed(1)} · שיפוע ${(sl * 100).toFixed(1)}%`);
  let off = 1e9; const q = {};
  for (const c of P.stays) for (let t = 0; t <= 1; t += 0.01) { const x = c.a[0] + (c.b[0] - c.a[0]) * t, y = c.a[1] + (c.b[1] - c.a[1]) * t, z = c.a[2] + (c.b[2] - c.a[2]) * t, m = P.P.nearest(x, z); P.P.at(m.s, q); if (y < q.y + 7.5) off = Math.min(off, (x - q.x) * -q.tz + (z - q.z) * q.tx); }
  ok("המיתרים: 40–66, ואף אחד לא במעטפת הרכבת (±4.2 מ')", P.stays.length >= 40 && P.stays.length <= 66 && off > 4.4, `${P.stays.length} · ${off.toFixed(2)} מ'`);
}

// ---------- ב. בדפדפן ----------
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /גשר/.test(m.text()))) errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&rstill&tod=12`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 600000 });
  const at = (s, o) => { const p = P.at(s, o); return [p.x, p.z]; };
  const info0 = await page.evaluate(() => { const T = window.__TC3D, b = T.api('city').bigbridges(); return { lm: T.state().city.landmarks, info: b && b.cable ? b.cable.info() : null, prog: T.api('render').renderer().info.programs.length, contract: T.contract() }; });
  ok('נבנה בלי שגיאה', !!info0.info && info0.lm.split(',').includes('bridge-cable'), JSON.stringify(info0.info && { stays: info0.info.stays, tris: info0.info.tris, pylon: info0.info.pylon }));
  // הליכה בקלט אמיתי: בכל כמה צעדים בוחרים אחד מ-8 כיווני המקשים, יחסית למצלמה
  await page.evaluate(() => {
    const T = window.__TC3D, Pl = T.api('player');
    if (Pl.mode() === 'drive') { Pl.exit(); T.step(150); }
    window.__walk = (pts, run, maxSec) => {
      const cam = T.api('render').camera(), out = { i: 0, t: 0, dy: 0, minOver: 9, y: [] };
      let p = Pl.position(), py = p.y;
      while (out.i < pts.length && out.t < maxSec) {
        const dx = pts[out.i][0] - p.x, dz = pts[out.i][1] - p.z;
        if (Math.hypot(dx, dz) < 0.75) { out.i++; continue; }
        const e = cam.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]); // הכיוון שהמצלמה מביטה אליו
        let d = Math.atan2(dx, -dz) - yaw; d = Math.round(Math.atan2(Math.sin(d), Math.cos(d)) / (Math.PI / 4));
        T.input.clear(); if (run) T.input.hold('boost');
        if (Math.abs(d) <= 1) T.input.hold('up'); if (Math.abs(d) >= 3) T.input.hold('down'); if (d >= 1 && d <= 3) T.input.hold('right'); if (d <= -1 && d >= -3) T.input.hold('left');
        T.stepOnly(4); out.t += 4 / 60;
        p = Pl.position(); out.dy = Math.max(out.dy, Math.abs(p.y - py)); py = p.y; out.y.push(+p.y.toFixed(1));
      }
      T.input.clear(); T.stepOnly(20); p = Pl.position(); out.end = [+p.x.toFixed(1), +p.y.toFixed(2), +p.z.toFixed(1)]; out.n = pts.length; out.max = Math.max(...out.y); out.y = undefined; return out;
    };
  });
  const go = (from, pts, run = true, sec = 240) => page.evaluate(([f, p, r, s]) => { const T = window.__TC3D; T.api('player').teleport(f[0], f[1], Math.atan2(p[0][0] - f[0], -(p[0][1] - f[1]))); T.step(30); return window.__walk(p, r, s); }, [from, pts, run, sec]);
  const side = (i, d) => { const a = P.walk[Math.max(0, i - 1)], b = P.walk[Math.min(P.walk.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [P.walk[i][0] - ((b[1] - a[1]) / l) * d, P.walk[i][1] + ((b[0] - a[0]) / l) * d]; };
  const L = P.walk.length, route = [P.pathS[1], side(0, 0.55), ...P.walk.slice(1, -1).map((p) => [p[0], p[1]]), side(L - 1, 0.55), P.pathN[1], P.pathN[2]];
  const r1 = await go(P.pathS[2], route);
  ok('יוסף עובר ברגל מהמדרכה בדרום אל המדרכה בצפון, מעל הנהר', r1.i === r1.n && r1.max > 7.5 && r1.dy < 0.6, JSON.stringify(r1));
  const r2 = await go(P.pathN[2], [...route].reverse().slice(1).concat([P.pathS[2]]));
  ok('ובחזרה', r2.i === r2.n && r2.max > 7.5, JSON.stringify(r2));
  const T = P.stair;
  const r3 = await go(at(1306, 13.6), [at(T.sE - 1.5, T.o), at(T.s1, T.o), at(1316.6, T.o), at(1316.6, 7.2), at(1332, 7.2)], false, 60);
  ok('המדרגות מהרחבה אל המעבר', r3.i === r3.n && r3.end[1] > 6.4, JSON.stringify(r3));
  const r4 = await go(at(1390, 7.2), [at(1390, 14)], true, 4);
  { const m = P.P.nearest(r4.end[0], r4.end[2]); ok('המעקה עוצר (לא נופלים לנהר)', m.d < 9.3 && r4.end[1] > 6.5, `הסטה ${m.d.toFixed(2)} · y ${r4.end[1]}`); }
  const r5 = await go(at(1322, -9), [at(1322, 1), at(1322, 12.4)], false, 30);
  ok('מי שהולך מתחת לסיפון נשאר על הקרקע', r5.i === r5.n && r5.max < 3, JSON.stringify(r5));
  // רכב מתחת לסיפון
  const car = await page.evaluate(([a, b]) => {
    const T = window.__TC3D, V = T.api('vehicles'), id = V.spawn('sedan', { x: a[0], z: a[1], heading: Math.atan2(b[0] - a[0], -(b[1] - a[1])) }, { driver: 'ai' });
    if (!id) return null; let max = -9, bump = 0;
    for (let i = 0; i < 90; i++) { V.setControls(id, { throttle: 0.6, brake: 0, steer: 0, handbrake: 0, boost: 0 }); T.stepOnly(4); const v = V.get(id); max = Math.max(max, v.y); if (Math.hypot(v.x - a[0], v.z - a[1]) > Math.hypot(b[0] - a[0], b[1] - a[1])) { bump = 1; break; } }
    const v = V.get(id), r = { max: +max.toFixed(2), crossed: bump, x: +v.x.toFixed(1), z: +v.z.toFixed(1) }; V.despawn(id); return r;
  }, [at(1300, -16), at(1300, 16)]);
  ok('רכב שעובר מתחת לסיפון לא קופץ אליו', car && car.crossed && car.max < 4, JSON.stringify(car));
  // הרכבת עוברת על הגשר
  const tr = await page.evaluate(() => { const T = window.__TC3D; for (let i = 0; i < 1500; i++) { T.stepOnly(40); const t = T.state().traffic.transit.trains.find((q) => q.s > 1320 && q.s < 1440); if (t) { const sc = T.api('render').scene(); T.step(1); let y = null; sc.traverse((o) => { if (new RegExp('^train-' + t.id + '-').test(o.name || '')) y = o.position.y; }); return { ...t, y }; } } return null; });
  ok('הרכבת עוברת על הגשר', !!tr && tr.v > 5, JSON.stringify(tr));
  // הפירוט: נטען קרוב, מוסתר/משתחרר רחוק, בלי תוכנית שיידר חדשה
  const cam = (c) => page.evaluate((c) => { const T = window.__TC3D; T.api('render').setCameraOverride({ fov: 60, ...c }); for (let i = 0; i < 20; i++) T.step(2); }, c);
  const measure = () => page.evaluate(() => { const T = window.__TC3D, R = T.api('render').renderer(), c = T.api('city').bigbridges().cable; /* ב-low הצל מצויר בכל פריים שני — המינימום הוא בלי הצל */ const mn = (v) => { const a = { c: 1e9, t: 1e9 }; c.group.visible = v; for (let i = 0; i < 5; i++) { T.render(); a.c = Math.min(a.c, R.info.render.calls); a.t = Math.min(a.t, R.info.render.triangles); } return a; }; const a = mn(false), b = mn(true); return { calls: b.c - a.c, tris: b.t - a.t, prog: R.info.programs.length, near: c.info().near, state: c.info().state, info: c.info().tris }; });
  await cam({ x: 1168, y: 9.3, z: 2352, lx: 1235, ly: 24, lz: 2300 });
  await page.waitForFunction(() => { window.__TC3D.step(2); return window.__TC3D.api('city').bigbridges().cable.info().near; }, null, { timeout: 60000 });
  const m1 = await measure();
  await cam({ x: 900, y: 40, z: 1500, lx: 1255, ly: 40, lz: 2310 }); await page.evaluate(() => { for (let i = 0; i < 20; i++) window.__TC3D.step(2); });
  const m2 = await measure();
  await cam({ x: 1700, y: 60, z: 900, lx: 1255, ly: 40, lz: 2310 }); await page.evaluate(() => { for (let i = 0; i < 20; i++) window.__TC3D.step(2); });
  const m3 = await measure();
  ok("קרוב: עד 4 קריאות (בלי הצל), ≤ 25k משולשים, בלי תוכנית חדשה", m1.near && m1.calls <= 4 && m1.info.near <= 25000 && m1.prog === info0.prog, JSON.stringify(m1) + ` תוכניות בטעינה ${info0.prog}`);
  ok('רחוק: 2 קריאות, ~3k משולשים, הפירוט כבוי ומשתחרר', !m2.near && m2.calls <= 2 && m2.info.far <= 3300 && m3.state === 'off', JSON.stringify(m2) + ' ' + JSON.stringify(m3));
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    for (const [name, tod, c] of [['road', 12, { x: 1168, y: 9.3, z: 2352, lx: 1215, ly: 24, lz: 2270, fov: 62 }], ['road_night', 21.5, { x: 1168, y: 9.3, z: 2352, lx: 1215, ly: 24, lz: 2270, fov: 62 }]]) {
      await page.evaluate((t) => window.__TC3D.setTime(t), tod); await cam(c); await page.screenshot({ path: path.join(SHOTS, `probe_${name}.jpg`), type: 'jpeg', quality: 80 });
    }
  }
  ok('בלי שגיאות בקונסולה', errs.length === 0, errs.slice(0, 3).join(' | '));
} finally { await browser.close(); await server.close(); }
console.log(`\n${n - fails}/${n} עברו`);
process.exitCode = fails ? 1 : 0;
