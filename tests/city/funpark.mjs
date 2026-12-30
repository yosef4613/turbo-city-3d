#!/usr/bin/env node
// בדיקת פארק הטיילת (r8-park). צריך בנייה מוכנה (TC3D_DIST או dist).
//   node tests/city/funpark.mjs [--part=base|coaster|wheel|…|all] [--shots <dir>]
// כל מתקן נבדק באותה דרך: עומדים בתור, קונים כרטיס, עולים, המצלמה בתוך המתקן ולא נכנסת לעמוד או לדק, נגמר לבד, יורדים בצד השני והשליטה חוזרת.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { coasterTrack, PARK, F } from '../../src/systems/city/funpark/plan.js';
import { mergeWorldPart } from '../../src/shared/worldload.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k) => { const a = process.argv.find((q) => q.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
const part = arg('part') || 'all', want = (p) => part === 'all' || part.split(',').includes(p);
let fails = 0; const ok = (name, c, info = '') => { if (!c) fails++; console.log(`${c ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };

// ---------- בלי דפדפן ----------
if (want('base')) {
  const T = coasterTrack(); let hi = 0, gMax = -9, gMin = 9, vMax = 0, x0 = 1e9, x1 = -1e9, loop = false, min = 99;
  for (let i = 0; i < T.N; i++) { hi = Math.max(hi, T.y[i]); gMax = Math.max(gMax, T.g[i]); gMin = Math.min(gMin, T.g[i]); vMax = Math.max(vMax, T.v[i]); x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); if (T.u[i * 3 + 1] < -0.9) loop = true; }
  for (let i = 0; i < T.N; i += 2) for (let j = i + 30; j < T.N; j += 2) if (T.N - j + i > 30) min = Math.min(min, Math.hypot(T.x[i] - T.x[j], T.y[i] - T.y[j], T.z[i] - T.z[j]));
  ok('רכבת ההרים: 35–40 מ\' גובה, לולאה הפוכה, 45–75 שניות', hi - F > 34 && hi - F < 41 && loop && T.T[T.N] > 45 && T.T[T.N] < 75, `${(hi - F).toFixed(0)} מ' · ${T.L.toFixed(0)} מ' מסלול · ${T.T[T.N].toFixed(0)} שנ' · עד ${(vMax * 3.6).toFixed(0)} קמ"ש`);
  ok('רכבת ההרים: כוחות סבירים ורציפים, והמסילה לא חוצה את עצמה', gMax < 7 && gMin > -1 && min > 3.3, `${gMin.toFixed(1)}–${gMax.toFixed(1)} g · מרווח ${min.toFixed(1)} מ'`);
  const dir = path.join(ROOT, 'data', 'world'), W = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8')); for (const p of W.parts || []) mergeWorldPart(W, JSON.parse(fs.readFileSync(path.join(dir, p), 'utf8')));
  let road = 99; for (const e of W.roads.edges) { const hw = (W.roads.classes[e.cls] || { width: 8 }).width / 2; for (const p of e.pts) if (p[0] > 740 && p[1] > PARK.z0 - 80 && p[1] < PARK.z1 + 5) road = Math.min(road, p[0] - hw - PARK.x1); }
  ok('הפארק לא נוגע בכביש, ולא בנתיבי הסירות שממערב', road > 1.5 && Math.min(PARK.x0, x0) > 774, `כביש ${road.toFixed(1)} מ' · הקצה המערבי ${Math.min(PARK.x0, x0).toFixed(0)}`);
}
if (part === 'node') process.exit(fails ? 1 : 0);

// ---------- בדפדפן ----------
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }), errs = [];
page.on('console', (m) => { if (m.type() === 'error' || /הפארק:/.test(m.text())) errs.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`${server.url}?test&tod=12&quality=low&rstill`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), C = T.api('city').funpark(); T.api('economy').add(5000, 'test'); if (P.mode() !== 'foot') { P.exit(); T.step(60); }
  window.K = { T, P, C, near() { P.teleport(850, 1492, 0); T.step(20); },
    // נסיעה שלמה: מחזיר מה קרה. probe(ride) — נקרא כל שישית שנייה
    ride(id, opt = {}) {
      const R = C.ride(id), z = R.zone, m0 = T.api('economy').money(), n0 = C.state().done[id] || 0; P.teleport(R.at.x, R.at.z, 0, R.at.y); T.step(12);
      const p0 = P.position(), out = { standY: p0.y, inZone: p0.x > z.x0 && p0.x < z.x1 && p0.z > z.z0 && p0.z < z.z1 };
      out.ticket = C.buy(id); let n = 0; while (C.state().mode !== 'riding' && n < 60 * 90) { T.step(6); n += 6; } out.wait = n / 60; out.paid = m0 - T.api('economy').money(); out.hidden = P.hidden(); out.lock = !P.controlEnabled();
      let yMin = 1e9, yMax = -1e9, moved = 0, last = null, hit = 0, e = {}; n = 0; const city = T.api('city');
      while (C.riding() && n < 60 * 200) { T.step(opt.dt || 6); n += opt.dt || 6; if (!C.riding()) break; R.eye(e); if (opt.input) opt.input(R, n); yMin = Math.min(yMin, e.y); yMax = Math.max(yMax, e.y); if (last) moved += Math.hypot(e.x - last[0], e.y - last[1], e.z - last[2]); last = [e.x, e.y, e.z]; const d = city.heightOnRoad(e.x, e.z); if (d != null && e.y < d + 0.3 && e.y > d - 1.5) hit++; }
      T.step(20); const p = P.position(); Object.assign(out, { sec: n / 60, yMin, yMax, moved, hit, exit: Math.hypot(p.x - R.out.x, p.z - R.out.z), exitY: p.y, control: P.controlEnabled(), shown: !P.hidden(), done: (C.state().done[id] || 0) - n0, side: Math.hypot(R.out.x - R.at.x, R.out.z - R.at.z) }); return out;
    } };
});
const ev = (f, a) => page.evaluate(f, a);
const rideOk = (name, r, { min = 20, max = 100, rise = 0, price = null, side = 1.5 } = {}) => {
  ok(`${name}: עומדים בתור על הרציף, כרטיס, ועולים תוך זמן קצר`, r.inZone && r.ticket && r.wait < 40 && r.lock && r.hidden && (price == null || r.paid === price), `₪${r.paid} · המתנה ${r.wait.toFixed(1)} שנ'`);
  ok(`${name}: נסיעה אמיתית מתוך המתקן`, r.sec > min && r.sec < max && r.yMax - r.yMin >= rise && r.moved > 20 && r.hit === 0, `${r.sec.toFixed(0)} שנ' · ${r.moved.toFixed(0)} מ' · גובה ${r.yMin.toFixed(1)}–${r.yMax.toFixed(1)}`);
  ok(`${name}: נגמר לבד, יורדים בצד השני והשליטה חוזרת`, r.done === 1 && r.exit < 2.5 && r.control && r.shown && r.side > side && r.exitY > 1.9, `${r.exit.toFixed(1)} מ' מנקודת הירידה · רצפה ${r.exitY.toFixed(2)}`);
};
if (want('base')) {
  const b = await ev(() => { K.near(); const C = K.C, c = K.T.api('city'), holes = []; for (let x = 789.3; x < 886; x += 0.5) for (let z = 1395.3; z < 1508; z += 0.5) if (c.heightOnRoad(x, z) == null) holes.push([x, z]);
    const T = C.ride('coaster').track, bad = []; for (const [a, b] of C.state().stat.beams) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; for (let i = 0; i < T.N; i += 2) for (const h of [0.7, 1.5]) { const p = [T.x[i] + T.u[i * 3] * h, T.y[i] + T.u[i * 3 + 1] * h, T.z[i] + T.u[i * 3 + 2] * h], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L)), q = Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t, p[2] - a[2] - d[2] * t); if (q < 1.2) bad.push([i, +q.toFixed(2)]); } }
    return { s: C.state(), holes: holes.length, bad: bad.length, badAt: bad.slice(0, 5), rides: C.rides().map((r) => r.id) }; });
  ok('הפארק נבנה, והדק שלם — אין חור שנופלים בו למים', b.holes === 0, JSON.stringify(b.s.tris) + ' ' + b.rides.join(','));
  ok('אף עמוד לא חוצה את הדרך של הנוסעים', b.bad === 0, JSON.stringify(b.badAt));
  const w = await ev(() => { const { T, P } = K; P.teleport(900, 1494, Math.PI * 1.5); T.step(10); T.input.hold('up'); let n = 0; while (P.position().x > 872 && n < 1800) { T.step(10); n += 10; } T.input.release('up'); const p = P.position(); return { x: p.x, y: p.y, sec: n / 60 }; });
  ok('הולכים ברגל מהמדרכה דרך השער אל תוך הפארק', w.x <= 872 && Math.abs(w.y - F) < 0.1, JSON.stringify(w));
  // הצללים מתעדכנים פריים כן פריים לא — לכן המינימום מכמה פריימים
  const c = await ev(() => { const { T, C } = K, R = T.api('render'), m = C.meshes(), cam = () => R.setCameraOverride({ x: 885, y: 8, z: 1496, lx: 820, ly: 6, lz: 1440, fov: 60 }); K.near(); cam(); T.step(30); const min = (off) => { let v = 1e9; for (let i = 0; i < 6; i++) { T.step(1); v = Math.min(v, R.stats().calls); } return v; }; const on = min(), par = m.far.parent; par.remove(m.far); const np = m.near.parent; np.remove(m.near); const off = min(); par.add(m.far); np.add(m.near); R.setCameraOverride(null); return { on, off, add: on - off }; });
  ok('עד 6 קריאות ציור נוספות ליד הפארק ב-low', c.add <= 6 && c.add > 0, JSON.stringify(c));
}
if (want('coaster')) rideOk('רכבת ההרים', await ev(() => K.ride('coaster')), { min: 40, max: 80, rise: 30, price: 25 });
if (want('wheel')) rideOk('הגלגל הענק', await ev(() => K.ride('wheel')), { min: 60, max: 120, rise: 55, price: 20 });
ok('בלי שגיאות בקונסול', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); server.close && server.close();
console.log(fails ? `✘ ${fails} נכשלו` : 'הכול עבר'); process.exit(fails ? 1 : 0);
