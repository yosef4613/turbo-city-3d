#!/usr/bin/env node
// (r8-bikes) מה שרואים חונה הוא מה שמקבלים: לכל סוג שחונה ואפשר לקחת — דגם, צבע, לוחית, עטיפה ומידות, לפני הלקיחה ואחריה.
// node tests/vehicles/parked_same.mjs [--no-build]   (‏TC3D_DIST — בנייה אחרת)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { mkInfo } from '../../src/systems/vehicles/specs.js';
import { buildMoto } from '../../src/systems/vehicles/mesh_moto.js';
import { buildWheel } from '../../src/systems/vehicles/mesh_wheel.js';
import { parkPlate, plateCell, PARK_PLATES, PLATE_COLS, PLATE_ROWS } from '../../src/systems/vehicles/plates.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const res = [];
const ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const cellOf = (s) => { const c = plateCell(s); return Math.round(c.x * PLATE_COLS) + Math.round((1 - c.y) * PLATE_ROWS - 1) * PLATE_COLS; };
ok('לוחיות: כל מספר חונה נותן בדיוק את התא שמצויר', Array.from({ length: PARK_PLATES }, (_, i) => cellOf(parkPlate(i)) === i).every(Boolean));
// כמה קודקודים יש באופניים שרוכבים עליהם, בלי הרוכב
const bi = mkInfo('bicycle'), G = buildMoto(bi, 0), cnt = (g) => (g.index ? g.index.count : g.attributes.position.count);
let rider = 0; { const d = G.shell.attributes.aDoor, I = G.shell.index; for (let k = 0; k < cnt(G.shell); k++) if (d.getX(I ? I.getX(k) : k) === 3) rider++; }
const bikeVerts = cnt(G.shell) - rider + cnt(G.detail) + cnt(G.lights) + 2 * cnt(buildWheel(bi.r, bi.tw, bi.ds.rim, 0, bi));

const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await page.goto(server.url + '?test&keepkinds&keys&nosave&nomenu&seed=3&rq=low&tod=12&weather=clear');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
await page.evaluate(() => {
  const T = window.__TC3D; T.api('traffic').setDensity(0);
  T.pull = null; T.api('render').scene().traverse((o) => { if (o.userData && o.userData.pull && !T.pull) T.pull = o.userData.pull; });
  const P = T.api('player'); if (P.mode() === 'drive') P.exit(true); T.step(10);
});
const key = async (k) => { await page.keyboard.down(k); await page.evaluate(() => window.__TC3D.step(2)); await page.keyboard.up(k); await page.evaluate(() => window.__TC3D.step(20)); };

// ---------- אופניים: לוחצים E ליד זוג, ומקבלים אותו ----------
const L = await page.evaluate(() => window.__TC3D.api('city').bikeRacks());
const colors = new Set(L.map((r) => r.color));
let twin = 0, same = 0; for (let i = 0; i + 1 < L.length; i += 2) { twin++; if (L[i].color === L[i + 1].color) same++; }
ok('אופניים: צבעים שונים ברחוב, ושני הזוגות במתקן אף פעם לא באותו צבע', colors.size >= 6 && twin > 100 && same === 0, `${L.length} זוגות, ${colors.size} צבעים`);
let good = 0; const N = 6, notes = [];
for (let n = 0; n < N; n++) {
  const i = 2 * Math.floor(((n + 0.5) * L.length) / 2 / N) + (n % 2), r = L[i];
  const before = await page.evaluate(({ r, i }) => {
    const T = window.__TC3D, P = T.api('player'), c = Math.cos(r.heading), s = Math.sin(r.heading);
    for (const sd of [1, -1]) { P.teleport(r.x + c * sd, r.z + s * sd, r.heading); T.step(30); if (Math.abs(P.position().y - r.y) < 0.6) break; }
    T.api('render').setCameraOverride({ x: r.x + c * 3, y: r.y + 1.2, z: r.z + s * 3, lx: r.x, ly: r.y + 0.6, lz: r.z, fov: 45 }); for (let q = 0; q < 12; q++) T.render ? (T.step(1), T.render()) : T.step(1);
    const p = T.pull, it = p.x.findIndex((x, k) => p.fine[p.kind[k]] && Math.abs(x - r.x) < 0.01 && Math.abs(p.z[k] - r.z) < 0.01);
    return { verts: p.lay[p.act[it]].verts, far: p.act[it] !== p.kind[it] };
  }, { r, i });
  await key('KeyE');
  const a = await page.evaluate(({ i }) => { const T = window.__TC3D, P = T.api('player'), v = P.vehicle(), S = v && T.api('vehicles').saveState(v), l = T.api('city').bikeRacks(); T.api('render').setCameraOverride(null); const o = { S, full: l[i].full, twin: l[i ^ 1].full }; if (v) { P.exit(true); T.step(5); T.api('vehicles').despawn(v); T.step(2); } return o; }, { i });
  const pass = a.S && a.S.type === 'bicycle' && a.S.color === r.color && !a.full && a.twin && !before.far && before.verts === bikeVerts;
  if (pass) good++; notes.push(`${r.color}→${a.S && a.S.color}${pass ? '' : ' ✗ ' + JSON.stringify({ before, bikeVerts, ...a })}`);
}
ok('אופניים: E נותן את הזוג שעומדים לידו, באותו צבע; השני נשאר; והדגם במתקן הוא הדגם שרוכבים עליו', good === N, notes.join(' · '));

// ---------- מכוניות, מסחריות, טנדרים וכבאית: כל הסוגים שחונים ----------
const cars = await page.evaluate(() => {
  const T = window.__TC3D, C = T.api('city'), P = T.api('player'), V = T.api('vehicles'), p = T.pull, out = [], lin = (h) => { const n = parseInt(h.slice(1), 16); return [16, 8, 0].map((s) => { const c = ((n >> s) & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); };
  const all = C.parkedSlots(), seen = new Set();
  for (const s0 of all) {
    if (seen.has(s0.type)) continue;
    seen.add(s0.type);
    const c = all.filter((s) => s.type === s0.type && s.on && !s.vid), s = c[c.length >> 1]; if (!s) { out.push({ type: s0.type, none: true }); continue; }
    const t = p.tint[s.item], h = lin(s.hex), kd = p.kind[s.item], q = { type: s.type, hex: s.hex, plate: s.plate };
    q.drawnPlate = Math.floor(t[2] / 2); q.drawnColor = Math.max(Math.abs(t[0] - h[0]), Math.abs(t[1] - h[1]), Math.abs(t[2] % 2 - h[2])) < 0.004;
    // הדגם הקרוב: מידות, לוחיות וכיתובים (uv בחצי התחתון של האטלס)
    const bb = [0, 0, 0]; let pl = 0, dec = 0;
    for (const a of p.kinds[kd]) for (let o = 0; o < a.length; o += 16) { for (let k = 0; k < 3; k++) bb[k] = Math.max(bb[k], Math.abs(a[o + k])); if (a[o + 3] === 77) pl++; else { const v = (a[o + 15] % 4096) / 4095; if (v < 0.25 && v > 0.0315) dec++; /* השורה התחתונה (y ≥ 992) היא תאי הפנסים — parked_kinds.js LAMP_CELL, לא כיתוב */ } }
    q.bb = bb; q.pl = pl; q.dec = dec;
    const side = s.W + 0.7; let vid = null;
    for (const sd of [1, -1]) { P.teleport(s.x + Math.cos(s.h) * side * sd, s.z + Math.sin(s.h) * side * sd, s.h); T.step(8); if ((vid = s.vid)) break; }
    q.real = vid ? V.saveState(vid) : null;
    if (vid) { const g = V.get(vid); q.off = Math.hypot(g.x - s.x, g.z - s.z); q.on = s.on; q.locked = V.isLocked(vid);
      T.api('render').scene().traverse((o) => { if (o.name === 'vehicle-' + vid) { const m = [0, 0, 0], F = [0, 0, 0]; let rd = 0; for (const ch of o.children) { const A = ch.geometry.attributes; if (ch.isInstancedMesh || !A.position || (!A.aPaint && !A.aGrp)) continue; const body = !!A.aPaint; /* המידות — של הגוף: וו גרירה ומפלט הם פרטים */ for (let i = 0; i < A.position.count; i++) { if (A.aPaint && A.aDoor && A.aDoor.getX(i) > 2.5) continue; for (let k = 0; k < 3; k++) F[k] = Math.max(F[k], Math.abs([A.position.getX(i), A.position.getY(i), A.position.getZ(i)][k])); if (body) for (let k = 0; k < 3; k++) m[k] = Math.max(m[k], Math.abs([A.position.getX(i), A.position.getY(i), A.position.getZ(i)][k])); if (A.aGrp && !A.aPaint && Math.round(A.aGrp.getX(i)) === 10) rd++; } } q.rbb = m; q.rfull = F; q.rdec = rd; } }); }
    out.push(q);
  }
  return out;
});
const live = cars.filter((q) => !q.none), bad = (f) => live.filter((q) => !f(q));
const say = (l) => (l.length ? l.map((q) => q.type + ' ' + JSON.stringify(q)).slice(0, 3).join(' | ') : `${live.length} סוגים`);
{ const b = bad((q) => q.real && q.real.type === q.type && !q.on && q.off < 0.3 && !q.locked); ok('כלי חונה: אותו דגם באותו מקום, והתפאורה נעלמת', live.length > 30 && !b.length, say(b)); }
{ const b = bad((q) => q.real && q.drawnColor && q.real.color === q.hex); ok('כלי חונה: אותו צבע', !b.length, say(b)); }
{ const b = bad((q) => q.real && q.pl >= 12 && q.real.plate === q.plate && cellOf(q.real.plate) === q.drawnPlate); ok('כלי חונה: אותו מספר על הלוחית', !b.length, say(b)); }
{ /* bus: הכיתוב היחיד שלו הוא שלט הקו, והוא כבוי כשהאוטובוס חונה */ const b = bad((q) => (q.dec > 0) === (q.rdec > 0) || (q.type === 'bus' && !q.dec)); ok('כלי חונה: כיתובים ולוגו — יש בחונה אם ורק אם יש באמיתי', !b.length, say(b)); }
{ /* בין הפח לבין הרכב כולו, עם המראות, שלט המונית ופנס הגג */ const TOL = [0.24, 0.2, 0.12], b = bad((q) => q.rbb && TOL.every((t, k) => q.bb[k] > q.rbb[k] - t && q.bb[k] < Math.max(q.rbb[k] + t, q.rfull[k] + 0.03))); ok('כלי חונה: אותן מידות', !b.length, say(b)); }

// ---------- סירות קשורות ----------
const boats = await page.evaluate(() => {
  const T = window.__TC3D, M = T.api('moored'), V = T.api('vehicles'), out = [], seen = new Set();
  for (const s of M.list()) { if (!s.on || seen.has(s.type)) continue; seen.add(s.type); const v = M.take(s.x, s.z, 0.5), S = v && V.saveState(v); out.push({ type: s.type, color: s.color, stripe: s.stripe, S, on: M.list().find((q) => q.id === s.id).on }); }
  return out;
});
{ const b = boats.filter((q) => !(q.S && q.S.type.split('@')[0] === q.type && q.S.color.toLowerCase() === q.color.toLowerCase() && q.S.custom && q.S.custom.stripe === q.stripe && !q.on)); ok('סירות קשורות: אותו דגם, צבע גוף וצבע פס', boats.length >= 3 && !b.length, b.length ? JSON.stringify(b.slice(0, 2)) : `${boats.length} סוגים`); }
// ---------- יורדים ומתרחקים: הכלי נשאר, המקום ריק; שמירה וטעינה; ולוקחים כלי שני ----------
const left = await page.evaluate(() => {
  const T = window.__TC3D, C = T.api('city'), P = T.api('player'), V = T.api('vehicles'), out = {};
  const beside = (o, h, d) => { for (const sd of [1, -1]) { P.teleport(o.x + Math.cos(h) * d * sd, o.z + Math.sin(h) * d * sd, h); T.step(10); if (Math.hypot(P.position().x - o.x, P.position().z - o.z) < d + 1) return; } };
  if (P.mode() === 'drive') P.exit(true);
  // אופניים, ואחריהם מכונית: לוקחים, מזיזים 60 מ', יורדים
  const drop = (vid, x, z) => { P.enter(vid, true); T.step(70); const n = C.nearestRoad(x, z, 200); V.teleport(vid, { x: n.x, z: n.z, heading: n.heading }); T.step(60); P.exit(true); T.step(60); return V.saveState(vid); };
  const R = C.bikeRacks(), ri = R.findIndex((r) => r.full && r.color !== '#1f9aa6' && Math.hypot(r.x - 1900, r.z - 1900) < 500), r = R[ri];
  beside(r, r.heading, 1); const bv = C.bikeRackTake(ri); out.bike0 = drop(bv, r.x + 60, r.z);
  const s = C.parkedSlots().find((q) => q.on && !q.vid && /downtown|suburbs/.test(q.d) && q.type === 'suv' && Math.hypot(q.x - r.x, q.z - r.z) > 200 && Math.hypot(q.x - r.x, q.z - r.z) < 700);
  beside(s, s.h, s.W + 0.7); const cv = s.vid; out.took = !!cv; if (!cv) return out;
  out.car0 = drop(cv, s.x + 60, s.z);
  const at = (o) => { const v = V.list().filter((u) => u.type === o.type && Math.hypot(u.x - o.x, u.z - o.z) < 1).map((u) => V.saveState(u.id)); return v.length === 1 ? v[0] : { n: v.length }; };
  const look = () => ({ bike: at(out.bike0), car: at(out.car0), rackFull: C.bikeRacks()[ri].full, slotOn: C.parkedSlots().find((q) => q.id === s.id).on, twin: C.bikeRacks()[ri ^ 1].full });
  const far = () => { P.teleport(s.x > 2000 ? s.x - 1300 : s.x + 1300, s.z, 0); for (let i = 0; i < 25; i++) T.step(60); };
  far(); out.away = look();
  T.save('t119'); out.saved = true;
  // בין השמירה לטעינה הכול משתנה: שני הכלים נעלמים
  for (const u of V.list()) if (u.driver === 'none' && (Math.hypot(u.x - out.bike0.x, u.z - out.bike0.z) < 2 || Math.hypot(u.x - out.car0.x, u.z - out.car0.z) < 2)) V.despawn(u.id);
  for (let i = 0; i < 25; i++) T.step(60); out.refilled = look();
  T.load('t119'); T.step(90); out.loaded = look();
  T.load('t119'); T.step(90); out.twice = look();
  return out;
});
const keep = (a, b) => a && b && a.type === b.type && a.color === b.color && a.plate === b.plate && Math.hypot(a.x - b.x, a.z - b.z) < 0.6;
const stay = (q) => q && keep(q.bike, left.bike0) && keep(q.car, left.car0) && !q.rackFull && !q.slotOn && q.twin;
ok('ירדו והתרחקו 1.3 ק"מ: האופניים והמכונית נשארו במקום, באותו צבע ולוחית, והמקומות ריקים', stay(left.away), JSON.stringify(stay(left.away) ? [left.bike0.color, left.car0.color] : left));
ok('כלי שכבר לא קיים — המקום שלו מתמלא שוב', left.refilled && left.refilled.rackFull, JSON.stringify(left.refilled));
ok('שמירה וטעינה: אותם כלים, אותו מקום, צבע ולוחית, והמקומות עדיין ריקים', stay(left.loaded), stay(left.loaded) ? '' : JSON.stringify([left.bike0, left.car0, left.loaded]));
ok('טעינה פעם שנייה — בלי כפילויות', stay(left.twice), stay(left.twice) ? '' : JSON.stringify(left.twice));
// אופנוע, קטנוע, טרקטורון, משאית: רכב אמיתי שחונה — E, יורדים, שמירה וטעינה
const moto = await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), C = T.api('city'), out = [];
  for (const [type, color] of [['motorbike', '#2F7FD1'], ['scooter', '#E9DFC8'], ['courier', '#E06A1A'], ['atv', '#2f6b3a'], ['turbo_truck', '#F5B700']]) {
    if (!V.types().includes(type)) { out.push({ type, none: true }); continue; }
    if (P.mode() === 'drive') P.exit(true);
    const n = C.nearestRoad(1700, 1700, 300), v = V.spawn(type, { x: n.x, z: n.z, heading: n.heading }, { driver: 'none', color });
    T.step(30); const a = V.saveState(v); P.enter(v, true); T.step(60); const b = V.saveState(v); P.exit(true); T.step(60); const c = V.saveState(v);
    T.save('t119'); T.load('t119'); T.step(60); const l = P.lastVehicle(), d = l && V.saveState(l); out.push({ type, color, s: [a, b, c, d].map((q) => q && [q.type, q.color, q.plate].join()) }); if (l) V.despawn(l); T.step(5);
  }
  return out;
});
{ const b = moto.filter((q) => !q.none && !(q.s[0].includes(q.color) && q.s.every((x) => x === q.s[0]))), n = moto.filter((q) => !q.none).length; ok('אופנוע, קטנוע, טרקטורון ומשאית: דגם, צבע ולוחית זהים לפני, תוך כדי ואחרי טעינה', n >= 4 && !b.length, b.length ? JSON.stringify(b) : `${n} סוגים`); }
// סירה: עולים, שטים הצידה, יורדים ומתרחקים; שמירה וטעינה
const sea = await page.evaluate(() => {
  const T = window.__TC3D, M = T.api('moored'), P = T.api('player'), V = T.api('vehicles'), out = {};
  const s = M.list().find((q) => q.on && /motor|m6|boat_/.test(q.type) && q.L < 9), v = M.take(s.x, s.z, 0.5); if (!v) return { none: s };
  P.enter(v, true); T.step(10); P.exit(); T.step(90); out.mode = P.mode();
  const W = T.api('world'); let x = s.x, z = s.z; for (let a = 0; a < 12; a++) { const X = s.x + Math.sin(a) * 70, Z = s.z - Math.cos(a) * 70; if (W.isWater(X, Z) && W.heightAt(X, Z) < -1.5 && !M.list().some((q) => Math.hypot(q.x - X, q.z - Z) < 25)) { x = X; z = Z; break; } }
  V.moor(v, { x, z, heading: s.h }); T.step(5); const st = V.saveState(v); P.teleport(2000, 1500, 0); T.step(900);
  const at = () => { const l = V.list().filter((u) => /^boat_/.test(u.type) && Math.hypot(u.x - st.x, u.z - st.z) < 1.5).map((u) => V.saveState(u.id)); return { n: l.length, S: l[0], on: M.list().find((q) => q.id === s.id).on }; };
  out.st = st; out.away = at(); T.save('t119'); T.load('t119'); T.step(90); out.loaded = at(); return out;
});
{ const same = (q) => q && q.n === 1 && !q.on && q.S.type === sea.st.type && q.S.color === sea.st.color && JSON.stringify(q.S.custom) === JSON.stringify(sea.st.custom); ok('סירה: נשארת איפה שעזבו אותה, בצבעים שלה, גם אחרי שמירה וטעינה, והמקום ריק', sea.mode === 'foot' && same(sea.away) && same(sea.loaded), same(sea.away) && same(sea.loaded) ? sea.st.type : JSON.stringify(sea)); }
ok('אין שגיאות', !errs.length, errs.slice(0, 2).join(' | '));
await browser.close(); server.close && server.close();
console.log(res.every(Boolean) ? `כל ${res.length} הבדיקות עברו` : `נכשלו ${res.filter((x) => !x).length} מתוך ${res.length}`);
process.exit(res.every(Boolean) ? 0 : 1);
