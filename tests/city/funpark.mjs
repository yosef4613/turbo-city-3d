#!/usr/bin/env node
// בדיקת פארק הטיילת (r8-park). ההגעה ברגל מהשער — funpark_walk.mjs. צריך בנייה מוכנה (TC3D_DIST או dist).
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
  const ph = await ev(() => { const c = K.T.api('city'); return { a: c.photoList(845, 1450, 120), far: c.photoList(1900, 1700, 60).length }; });
  ok('מצלמת הטלפון: שבעת המתקנים שעומדים ברשימה, ורק מקרוב', ph.a.length === 7 && ph.far === 0 && ph.a.every((q) => [q.x, q.y, q.z, q.h, q.w].every(Number.isFinite) && q.x > 760 && q.x < 900), ph.a.map((q) => q.kind).join(','));
  ok('בכיכר הגלגל אפשר ללכת סביבו', await ev(() => { const c = K.T.api('city'); return [[868.6, 1424], [868.6, 1452], [868.6, 1480], [882.6, 1470]].every(([x, z]) => c.heightOnRoad(x, z) != null && !(c.collidersNear(x, z, 0.3) || []).some((b) => /^funpark/.test(b.id))); }));
  ok('הפארק נבנה, והדק שלם — אין חור שנופלים בו למים', b.holes === 0, JSON.stringify(b.s.tris) + ' ' + b.rides.join(','));
  ok('אף עמוד לא חוצה את הדרך של הנוסעים', b.bad === 0, JSON.stringify(b.badAt));
  const w = await ev(() => { const { T, P } = K; P.teleport(900, 1494, Math.PI * 1.5); T.step(10); T.input.hold('up'); let n = 0; while (P.position().x > 872 && n < 1800) { T.step(10); n += 10; } T.input.release('up'); const p = P.position(); return { x: p.x, y: p.y, sec: n / 60 }; });
  ok('הולכים ברגל מהמדרכה דרך השער אל תוך הפארק', w.x <= 872 && Math.abs(w.y - F) < 0.1, JSON.stringify(w));
  const car = await ev(() => { const { T, P } = K, V = T.api('vehicles'), r = V.spawn('sedan', { x: 903, z: 1493.3, heading: Math.PI * 1.5 }, {}), id = r && r.id ? r.id : r; P.teleport(903, 1496, 0); T.step(10); P.enter(id); T.step(150); const v0 = V.get(id), x0 = v0.x; T.input.hold('up'); T.step(240); T.input.release('up'); const v = V.get(id), o = { drove: P.vehicle() === id, x0, x: v.x }; P.exit(); T.step(90); P.teleport(850, 1492, 0); V.despawn(id); return o; });
  ok('רכב לא נכנס לפארק: העמודונים בשער עוצרים אותו', car.drove && car.x > 886.5 && car.x < 899, JSON.stringify(car));
  // הצללים מתעדכנים פריים כן פריים לא — לכן המינימום מכמה פריימים
  const c = await ev(() => { const { T, C } = K, R = T.api('render'), m = C.meshes(), cam = () => R.setCameraOverride({ x: 885, y: 8, z: 1496, lx: 820, ly: 6, lz: 1440, fov: 60 }); K.near(); cam(); T.step(30); const min = (off) => { let v = 1e9; for (let i = 0; i < 6; i++) { T.step(1); v = Math.min(v, R.stats().calls); } return v; }; const on = min(), par = m.far.parent; par.remove(m.far); const np = m.near.parent; np.remove(m.near); const off = min(); par.add(m.far); np.add(m.near); R.setCameraOverride(null); return { on, off, add: on - off }; });
  ok('עד 6 קריאות ציור נוספות ליד הפארק ב-low', c.add <= 6 && c.add > 0, JSON.stringify(c));
}
if (want('coaster')) rideOk('רכבת ההרים', await ev(() => K.ride('coaster')), { min: 40, max: 80, rise: 30, price: 25 });
if (want('wheel')) {
  const w = await ev(() => { const h = { seats: [], peakStop: 0, saw: new Set(), door: 0 }; const r = K.ride('wheel', { input: (R, n) => { const i = R.info(); if (i.phase === 'peak') h.peakStop += 6 / 60; h.door = Math.max(h.door, i.west); if (n === 1200 || n === 1500 || n === 1800) { const at = () => { const e = {}, c = {}; R.eye(e); const y = R.side(c); return [e.x - y.x, e.z - y.z]; }, a = at(); R.use(); for (let k = 0; k < 60; k++) R.step(1 / 60); const b = at(); h.seats.push(+Math.hypot(a[0] - b[0], a[1] - b[1]).toFixed(2)); } const e = {}; R.eye(e); for (let q = 0; q < 6.2; q += 0.3) { const s = R.looking(e.x, e.z, Math.cos(q), Math.sin(q)); if (s) h.saw.add(s.split(' · ')[0]); } } }); return { ...r, ...h, saw: [...h.saw], ach: K.C.state().peak, near: K.C.ride('wheel').info() }; });
  rideOk('הגלגל הענק', w, { min: 110, max: 190, rise: 55, price: 20 });
  ok('הגלגל: עוצר בשיא הגובה, הדלת המערבית נפתחת למטה, והישג', w.peakStop > 6 && w.door > 0.95 && w.ach, `${w.peakStop.toFixed(1)} שנ' למעלה`);
  ok('הגלגל: קמים ועוברים בין המושבים, ורואים את המקומות של העיר', w.seats.every((q) => q > 0.4) && w.saw.length >= 6, `${w.seats.join(',')} · ${w.saw.join(', ')}`);
  const g = await ev(() => { const { C, T, P } = K, R = C.ride('wheel'), m0 = T.api('economy').money(); P.teleport(R.at.x, R.at.z, 0, R.at.y); T.step(10); R.special(true); C.buy('wheel', R.gold); let n = 0; while (C.state().mode !== 'riding' && n < 3600) { T.step(4); n += 4; } const cab = R.info().cab, paid = m0 - T.api('economy').money(); T.step(200); R.skip(); let k = 0; while (C.riding() && k < 5400) { T.step(6); k += 6; } T.step(10); return { cab, paid, wait: n / 60, skip: k / 60, y: P.position().y, ctl: P.controlEnabled() }; });
  ok('תא הזהב: מגיע אל הרציף, עולה יותר, ואפשר לדלג לסוף', [0, 12].includes(g.cab) && g.paid === 45 && g.wait < 25 && g.skip < 40 && g.ctl && g.y > 4, JSON.stringify(g));
}
if (want('carousel')) rideOk('הקרוסלה', await ev(() => K.ride('carousel')), { min: 50, max: 80, rise: 0.4, price: 10, side: 12 });
if (want('ship')) rideOk('ספינת הנדנדה', await ev(() => K.ride('ship')), { min: 45, max: 75, rise: 7, price: 15, side: 6 });
if (want('bumper')) { const r = await ev(() => { const h = { n: 0 }; const o = K.ride('bumper', { input: (R, n) => { const s = Math.floor(n / 90) % 3; K.T.input.hold('up'); for (const a of ['left', 'right']) K.T.input.release(a); if (s) K.T.input.hold(s === 1 ? 'left' : 'right'); h.n = R.info().hits; } }); for (const a of ['up', 'left', 'right']) K.T.input.release(a); const c = K.C.ride('bumper').info().cars; return { ...o, hits: h.n, inside: c.every((q) => Math.abs(q[0] - 814) < 11.5 && Math.abs(q[1] - 1476) < 7) }; }); rideOk('מכוניות מתנגשות', r, { min: 60, max: 90, price: 15, side: 8 }); ok('מכוניות מתנגשות: נוהגים, מתנגשים, ואף מכונית לא יוצאת מהרחבה', r.hits > 0 && r.moved > 60 && r.inside, `${r.hits} התנגשויות`); }
if (want('flume')) { const r = await ev(() => { let wet = 0; const o = K.ride('flume', { input: (R) => { if (R.wetNow()) wet++; } }); return { ...o, wet }; }); rideOk('מגלשת המים', r, { min: 35, max: 110, rise: 8, price: 20, side: 8 }); ok('מגלשת המים: נתז בנחיתה בבריכה', r.wet > 0, r.wet); }
if (want('train')) {
  const b = await ev(() => { const { C, P, T } = K, R = C.ride('train'); K.near(); T.step(900); let n = 0; while (R.ready() && n < 1800) { T.step(10); n += 10; } T.step(240); const h = R.head(), x = h.x + h.tx * 4, z = h.z + h.tz * 4; P.teleport(x, z, 0); T.step(150); const v1 = R.info().v, d1 = Math.hypot(R.head().x - P.position().x, R.head().z - P.position().z); K.near(); T.step(120); return { v1, d1, v2: R.info().v }; });
  ok('הרכבת הקטנה: עוצרת כשעומדים לפניה על הפסים, וממשיכה כשזזים', b.v1 < 0.05 && b.d1 > 1 && b.v2 > 1, JSON.stringify(b));
}
if (want('train')) rideOk('הרכבת הקטנה', await ev(() => K.ride('train')), { min: 60, max: 110, price: 10 });
if (want('extra')) { // המתקנים שקונים: רואים אותם רק אחרי הקנייה
  const b = await ev(() => { const { C, T } = K, m = C.manage, vis = () => ['towermast', 'chairsbase'].map((n) => { const M = C.meshes().movers; return !C.movers.hidden(C.movers.names.get(n)[0]); }); K.near(); T.api('core').setTime(11); T.step(5); /* אחרי כל המתקנים כבר ערב: שעתיים קדימה עברו את חצות, והפארק נסגר על שאר הבדיקה */ T.api('economy').add(30000, 'test'); const v0 = vis(), no = m.buyAddon('tower'), p = m.buyPark(), a = m.buyAddon('tower'), c = m.buyAddon('chairs'); T.step(10); const v1 = vis(); { const q = T.state(), h = q.tod + 2; T.api('core').setTime(h % 24, q.day + (h >= 24 ? 1 : 0)); } T.step(5); const till = m.till(), m0 = T.api('economy').money(); m.collect(); return { v0, no, p, a, c, v1, till, got: T.api('economy').money() - m0, save: C.save() }; });
  ok('קונים את הפארק, ורק אז בונים מתקנים — ורואים אותם', !b.no && b.p && b.a && b.c && b.v0.every((q) => !q) && b.v1.every(Boolean), JSON.stringify([b.v0, b.v1]));
  ok('הקופה של הפארק מתמלאת, ואוספים אותה', b.till > 200 && b.got === b.till, `₪${b.till}`);
  const s = await ev(() => { const s1 = K.C.save(); K.C.load({}); const e = K.C.save(); K.C.load(s1); return { e: e.own.park, back: K.C.save().own }; }); ok('הקנייה נשמרת ונטענת', !s.e && s.back.park && s.back.tower && s.back.chairs);
  rideOk('מגדל הנפילה', await ev(() => K.ride('tower')), { min: 35, max: 60, rise: 34, price: 0, side: 4 });
  rideOk('כיסאות מעופפים', await ev(() => K.ride('chairs')), { min: 45, max: 70, rise: 2, price: 0, side: 8 });
}
if (want('games')) for (const id of ['hoops', 'rings', 'ducks', 'hammer']) {
  const r = await ev((id) => { const { C, T, P } = K, A = C.games, e0 = T.api('economy').money(); T.api('economy').add(100, 'test'); const o = A.out(id); P.teleport(o.x, o.z, Math.PI); T.step(20); const txt = C.prompt(), out = [];
    for (const good of [true, false]) { const m0 = T.api('economy').money(); T.input.tap('action'); let n = 0, k = 0; while (C.state().game && n < 60 * 90) { T.step(1); n++; if (n > 40 && !A.busy() && A.G.n < A.games[id].shots && (good ? A.error() < (id === 'hammer' ? 0.03 : 0.12) : A.error() > (id === 'ducks' || id === 'rings' ? 0.3 : 0.75))) { A.press(); k++; T.step(1); } } T.step(10); out.push({ ...A.G.last, k, paid: m0 - T.api('economy').money(), sec: Math.round(n / 60) }); }
    return { txt, out, won: A.G.won, control: P.controlEnabled(), e0 }; }, id);
  ok(`דוכן ${id}: המחיר והפרסים כתובים לפני שמשלמים`, /₪10/.test(r.txt) && /—/.test(r.txt), r.txt.slice(0, 120));
  ok(`דוכן ${id}: משחק טוב — הפרס הגדול; משחק גרוע — בלי פרס; ₪10 לתור`, !!r.out[0].prize && !r.out[1].prize && r.out.every((q) => q.paid === 10) && r.control, JSON.stringify(r.out));
}
ok('בלי שגיאות בקונסול', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); server.close && server.close();
console.log(fails ? `✘ ${fails} נכשלו` : 'הכול עבר'); process.exit(fails ? 1 : 0);
