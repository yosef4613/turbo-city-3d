#!/usr/bin/env node
// בדיקת הרכבל מההר לעיר (r3-cablecar). צריך dist בנוי (או TC3D_DIST).
//   node tests/city/cablecar.mjs [--shots <dir>] [--headed]
// א. נתונים (Node, בלי דפדפן): תחנות ועמודים לא על כבישים/בניינים, מרווחי הכבל מהקרקע והבניינים, שקיעה, זמני הלולאה.
// ב. בדפדפן: הרכבל נבנה, הקרונות נעים (מאטים בתחנה, דלתות נפתחות), עמודים בלי התנגשות עם כבישים, מפה/מיני־מפה/F4,
//    נסיעה מלאה (כרטיס ₪20 → עלייה → מצלמה מהקרון → יציאה), חזרה לרכב, סגור בלילה, אין כסף, משטרה, תקציב ציור.
// --shots: צילומים ל-docs/v2/cablecar/ (יום, לילה, מבט מהקרון, מפה).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { mergeWorldPart } from '../../src/shared/worldload.js';
import { planCablecar, CABLE } from '../../src/shared/cablecar.js';
import { heightAt, isWater } from '../../src/shared/terrain.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = process.argv.includes('--shots') ? path.resolve(arg('--shots', path.join(ROOT, 'docs/v2/cablecar'))) : '';
let fails = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };

// ---------- א. נתונים (Node) ----------
const dir = path.join(ROOT, 'data', 'world');
const W = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8'));
for (const p of W.parts || []) mergeWorldPart(W, JSON.parse(fs.readFileSync(path.join(dir, p), 'utf8')));
const plan = planCablecar(W, { fresh: true });
const st = plan.stats();
ok('תכנון: 4–8 עמודים, אף אחד לא נחסם, אורך 1.0–1.5 ק"מ', st.pylons >= 4 && st.pylons <= 8 && st.blocked === 0 && st.length > 1000 && st.length < 1500, JSON.stringify(st));
ok('תכנון: 8 קרונות (6–10)', CABLE.cabins >= 6 && CABLE.cabins <= 10, String(CABLE.cabins));
const segD = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-9; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };
const inPoly = (x, z, poly) => { let o = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) o = !o; } return o; };
const polyDist = (x, z, poly) => { if (inPoly(x, z, poly)) return 0; let d = Infinity; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) d = Math.min(d, segD(x, z, poly[j][0], poly[j][1], poly[i][0], poly[i][1])); return d; };
const roadSegs = [];
for (const e of W.roads.edges) { const hw = (W.roads.classes[e.cls] || { width: 8 }).width / 2; for (let i = 0; i + 1 < e.pts.length; i++) roadSegs.push([e.pts[i][0], e.pts[i][1], e.pts[i + 1][0], e.pts[i + 1][1], hw, e.id]); }
const minRoad = (x, z) => { let best = { m: 1e9, id: -1 }; for (const s of roadSegs) { if (Math.abs(s[0] - x) > 400 && Math.abs(s[2] - x) > 400) continue; const m = segD(x, z, s[0], s[1], s[2], s[3]) - s[4]; if (m < best.m) best = { m, id: s[5] }; } return best; };
const minBld = (x, z) => { let best = { m: 1e9, id: -1 }; for (const b of W.buildings) { if (Math.abs(b.poly[0][0] - x) > 200 || Math.abs(b.poly[0][1] - z) > 200) continue; const m = polyDist(x, z, b.poly); if (m < best.m) best = { m, id: b.id }; } return best; };
let worstR = 1e9, worstB = 1e9, badP = [];
for (const p of plan.pylons) { const r = minRoad(p.x, p.z), b = minBld(p.x, p.z); worstR = Math.min(worstR, r.m); worstB = Math.min(worstB, b.m); if (r.m < 4 || b.m < 4 || isWater(p.x, p.z)) badP.push(`${p.x.toFixed(0)},${p.z.toFixed(0)} r${r.m.toFixed(1)} b${b.m.toFixed(1)}`); }
ok('עמודים: אף עמוד לא על כביש (≥4 מ\' משפת הכביש) ולא על בניין ולא במים', badP.length === 0, `כביש ${worstR.toFixed(1)} מ' · בניין ${worstB.toFixed(1)} מ' ${badP.join(' | ')}`);
for (const [k, s] of [['עליונה', plan.top], ['תחתונה', plan.bottom]]) {
  let rm = 1e9, bm = 1e9;
  for (const q of s.poly) { } // פינות
  for (let a = -9; a <= 31; a += 2) for (const b of [-8.5, 0, 8.5]) { const w = s.W(a, b); rm = Math.min(rm, minRoad(w[0], w[1]).m); bm = Math.min(bm, minBld(w[0], w[1]).m); }
  ok(`תחנה ${k}: האולם לא על כביש ולא על בניין`, rm > 0.5 && bm > 1, `כביש ${rm.toFixed(1)} · בניין ${bm.toFixed(1)}`);
}
const lookout = W.poi.find((p) => p.id === 'hills_lookout'), stPark = W.rail.stations.find((s) => s.id === 'st_park');
const park = W.areas.find((a) => a.id === 'city_park');
ok('התחנה העליונה בתצפית (≤40 מ\' מ-hills_lookout)', Math.hypot(plan.top.x - lookout.x, plan.top.z - lookout.z) < 40, Math.hypot(plan.top.x - lookout.x, plan.top.z - lookout.z).toFixed(0));
ok('התחנה התחתונה בפארק העיר, ≤300 מ\' מתחנת הרכבת "תחנת הפארק"', park && inPoly(plan.bottom.x, plan.bottom.z, park.poly) && Math.hypot(plan.bottom.x - stPark.x, plan.bottom.z - stPark.z) < 300, Math.hypot(plan.bottom.x - stPark.x, plan.bottom.z - stPark.z).toFixed(0) + " מ'");
ok('ההפרש בגובה: ההר גבוה מהעיר ב-100 מ\'+', plan.top.floor - plan.bottom.floor > 100, `${plan.top.floor} → ${plan.bottom.floor}`);
// מרווחי הכבל: דגימה לאורך הציר ושני הכבלים
let minNear = 1e9, minFar = 1e9, minB = 1e9, maxSlope = 0, o = {}, prev = null;
for (let S = 40; S < plan.L - 40; S += 3) for (const off of [-3, 0, 3]) {
  plan.ropeAt(S, off, o);
  const floor = o.y - 3.9 - heightAt(o.x, o.z), dSt = Math.min(S, plan.L - S);
  if (dSt >= 70) minNear = Math.min(minNear, floor);
  if (dSt >= 160) minFar = Math.min(minFar, floor);
  for (const b of W.buildings) { if (Math.abs(b.poly[0][0] - o.x) > 60 || Math.abs(b.poly[0][1] - o.z) > 60) continue; if (polyDist(o.x, o.z, b.poly) < 4) { let cx = 0, cz = 0; for (const q of b.poly) { cx += q[0]; cz += q[1]; } cx /= b.poly.length; cz /= b.poly.length; minB = Math.min(minB, o.y - 3.9 - (heightAt(cx, cz) + b.h)); } }
  if (off === 0) { if (prev !== null) maxSlope = Math.max(maxSlope, Math.abs(o.y - prev) / 3); prev = o.y; }
}
ok("כבל: רצפת הקרון ≥2.5 מ' מעל הקרקע (מ-70 מ' מהתחנה), ≥8 מ' בקו הפתוח, וגג כל בניין מתחתיה ב-4 מ'+", minNear >= 2.5 && minFar >= 8 && minB >= 4, `קרקע ${minNear.toFixed(1)} / ${minFar.toFixed(1)} · גגות ${minB === 1e9 ? '—' : minB.toFixed(1)}`);
ok('כבל: שיפוע סביר (≤0.7) ושקיעה טבעית בין עמודים', maxSlope <= 0.7, maxSlope.toFixed(2));
{ // שקיעה: אמצע הפתח הארוך נמוך מהמיתר
  const nodes = plan.nodes.filter((q) => q.pylon || q.hall);
  let sag = 0;
  for (let i = 0; i + 1 < nodes.length; i++) { const a = nodes[i], b = nodes[i + 1]; if (b.S - a.S < 100) continue; const m = (a.S + b.S) / 2; plan.ropeAt(m, 0, o); sag = Math.max(sag, (a.y + b.y) / 2 - o.y); }
  ok('כבל: שקיעה בין עמודים (≥1.5 מ\')', sag >= 1.5, sag.toFixed(1) + " מ'");
  let span = 0; for (let i = 0; i + 1 < nodes.length; i++) span = Math.max(span, nodes[i + 1].S - nodes[i].S);
  ok('כבל: אורך פתח מרבי ≤ 320 מ\'', span <= 320, span.toFixed(0));
}
ok('לולאה: זמן סיבוב 300–700 ש\' ומרווח בין קרונות 30–90 ש\'', st.ttot >= 300 && st.ttot <= 700 && st.headway >= 30 && st.headway <= 90, `${st.ttot} ש' · ${st.headway} ש'`);
{ let sMax = 0, sMin = 99; for (let d = 0; d < plan.loop; d += 1) { const v = plan.speedAt(d); sMax = Math.max(sMax, v); sMin = Math.min(sMin, v); } ok('מהירות: בקו 6.5 מ"ש, בתחנה זוחל ≤1.2', Math.abs(sMax - CABLE.speed) < 0.01 && sMin <= 1.2, `${sMin.toFixed(2)}–${sMax.toFixed(2)}`); }
ok('שעות: סגור 00:00–06:00 בלבד', !plan.isOpen(0) && !plan.isOpen(5.9) && plan.isOpen(6) && plan.isOpen(12) && plan.isOpen(23.9));
ok('מחיר: ₪20 (כמו במשחק הקודם ISL6CAB.FARE)', CABLE.fare === 20);

// ---------- ב. בדפדפן ----------
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ headless: !process.argv.includes('--headed'), args: process.env.TC3D_GPU ? ['--use-gl=angle', '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(q, vw = 960, vh = 540) {
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); if (m.type() === 'warning' && /רכבל/.test(m.text())) errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&${q}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
  return { page, errs };
}
let shotN = 0;
async function shot(page, name) { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await page.waitForTimeout(250); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); shotN++; }
const camAt = (page, c) => page.evaluate((c) => { const T = window.__TC3D; const R = T.api('render'); R.setCameraOverride({ fov: 60, ...c }); T.step(3); T.render(); T.step(1); T.render(); }, c);

try {
  const { page, errs } = await open('tod=12');
  const base = await page.evaluate(() => {
    const T = window.__TC3D, C = T.api('city'), cc = C.cablecar && C.cablecar();
    const out = { status: T.statuses().city, lm: String(T.state().city.landmarks || '').split(','), contract: T.contract() };
    out.has = !!cc;
    if (!cc) return out;
    out.stats = cc.stats(); out.cabins = cc.cabins();
    out.pylons = cc.pylons();
    out.cols = cc.pylons().map((p, i) => (C.collidersNear(p.x, p.z, 2) || []).map((b) => b.id));
    out.onRoad = cc.pylons().map((p) => !!C.onRoad(p.x, p.z));
    const W = T.api('world');
    out.poiTop = W.poi('cablecar_top'); out.poiBot = W.poi('cablecar_bottom');
    out.map = T.state().ui.map;
    out.static = cc.static();
    return out;
  });
  ok('city פעיל, הרכבל נבנה בלי שגיאה', base.status === 'ok' && base.has && base.lm.includes('cablecar') && !base.lm.includes('!cablecar'), base.status);
  ok('חוזה ה-api שלם (contract ריק)', Object.keys(base.contract || {}).length === 0, JSON.stringify(base.contract));
  ok('8 קרונות', base.cabins === 8, String(base.cabins));
  ok('עמודים בעיר: לכל עמוד קופסת התנגשות משלו, אין בניין, ולא על כביש', base.cols.every((c, i) => c.includes('cablecar-pylon-' + i) && c.every((id) => typeof id === 'string')) && base.onRoad.every((r) => !r), JSON.stringify(base.cols).slice(0, 200));
  ok('המקומות בעולם: cablecar_top ו-cablecar_bottom (F4, GPS)', base.poiTop && base.poiBot && /הרכבל/.test(base.poiTop.name) && /הרכבל/.test(base.poiBot.name), (base.poiTop && base.poiTop.name) + ' / ' + (base.poiBot && base.poiBot.name));
  ok('במפה ובמיני־מפה: קו הרכבל ושתי התחנות', base.map && base.map.cable === true && base.map.cablePois === 2, JSON.stringify(base.map));
  ok('סיפוני הליכה לתחנות (רציף ורמפה בכל אחת)', base.static && base.static.decks.length >= 4 && base.static.signs >= 8, base.static ? `${base.static.decks.length} סיפונים · ${base.static.signs} שלטים · ${base.static.colliders} התנגשויות` : '');
  // החניה יושבת על המדרון: מהכביש, דרך הכניסה, ועד סוף החניה — בלי מדרגה בקרקע שהרכב נוסע עליה
  const lot = await page.evaluate(() => { const T = window.__TC3D, W = T.api('world'), L = T.api('city').cablecar().static().lot, P = [[3405, 575.6], [3417, 578], [3425, 582], [L.x0, 586], [L.x1 - 1, 586]], out = { step: 0, off: 0, L }; let y = null; for (let i = 0; i + 1 < P.length; i++) for (let t = 0; t < 1; t += 0.02) { const x = P[i][0] + (P[i + 1][0] - P[i][0]) * t, z = P[i][1] + (P[i + 1][1] - P[i][1]) * t, h = W.raycastGround(x, z); if (y != null) out.step = Math.max(out.step, Math.abs(h - y)); y = h; out.off = Math.max(out.off, Math.abs(h - W.heightAt(x, z))); } return out; });
  ok('מהכביש אל החניה: רצף בלי מדרגה, על הקרקע עצמה', lot.step < 0.2 && lot.off < 0.05, JSON.stringify(lot));

  // --- קרונות נעים ---
  const mv = await page.evaluate(() => {
    const C = window.__TC3D.api('city').cablecar();
    const out = { moved: [], minV: 99, maxV: 0, door: { top: false, bottom: false }, clear: 1e9, gap: 1e9, arrivalSeen: { top: false, bottom: false } };
    const W = window.__TC3D.api('world');
    C.setTime(100); const a = C.poses();
    C.setTime(105); const b = C.poses();
    out.moved = a.map((p, i) => Math.hypot(p.x - b[i].x, p.z - b[i].z));
    for (let t = 0; t < 1000; t += 1.5) {
      C.setTime(200 + t);
      const ps = C.poses();
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        out.minV = Math.min(out.minV, p.speed); out.maxV = Math.max(out.maxV, p.speed);
        if (p.door > 0.9 && p.a > 0 && p.a < 14) { out.door[p.st] = true; if (p.arr) out.arrivalSeen[p.st] = true; }
        if (p.a > 70) out.clear = Math.min(out.clear, p.y - 3.9 - W.heightAt(p.x, p.z));
        for (let j = i + 1; j < ps.length; j++) { const dd = Math.abs(p.d - ps[j].d); out.gap = Math.min(out.gap, Math.min(dd, 2 * 1226 + 19 * 2 - dd)); }
      }
    }
    return out;
  });
  ok('הקרונות נעים כל הזמן (כל ה-8 זזו ב-5 שניות)', mv.moved.length === 8 && mv.moved.every((d) => d > 3), mv.moved.map((d) => d.toFixed(1)).join(' '));
  ok('מאטים בתחנה ומהירים בקו', mv.minV <= 1.2 && mv.maxV >= 6.4, `${mv.minV.toFixed(2)}–${mv.maxV.toFixed(2)} מ"ש`);
  ok('דלתות נפתחות ברציף של שתי התחנות (עלייה וירידה)', mv.door.top && mv.door.bottom && mv.arrivalSeen.top && mv.arrivalSeen.bottom, JSON.stringify(mv.door));
  ok('הקרונות לא נוגעים בקרקע: רצפת הקרון ≥2.5 מ\' מעל הקרקע (מ-70 מ\' מהתחנה)', mv.clear >= 2.5, mv.clear.toFixed(1));
  ok('מרחק בין קרונות על אותו כבל ≥ 40 מ\' (לאורך הלולאה)', mv.gap >= 40, mv.gap.toFixed(1));

  // --- תקציב ציור ---
  const dc = await page.evaluate(() => {
    const T = window.__TC3D, R = T.api('render'), C = T.api('city').cablecar(), M = C.meshes();
    const out = {};
    const ms = [M.body, M.people, M.rope];
    const t = C.plan().top;
    R.setCameraOverride({ x: t.x - 20, y: t.rope + 8, z: t.z + 40, lx: t.x, ly: t.rope - 2, lz: t.z, fov: 60 });
    C.setTime(40); T.step(150); T.render(); T.render();
    out.visible = ms.map((m) => m.visible);
    const calls = () => { let m = 1e9; for (let k = 0; k < 5; k++) { T.step(1); T.render(); m = Math.min(m, R.stats().calls); } return m; }; // המינימום — פריימים שמציירים גם את הצל לא נספרים
    C.hide(true); const off = calls(); C.hide(false); const on = calls();
    out.delta = on - off; out.on = on; out.off = off;
    // רחוק: מרכז העיר — הקרונות מכובים (הכבל — קריאה אחת)
    R.setCameraOverride({ x: 1500, y: 40, z: 1500, lx: 1700, ly: 20, lz: 1700, fov: 60 }); T.step(3); T.render(); T.render();
    out.far = ms.map((m) => m.visible);
    R.setCameraOverride({ x: 1960, y: 30, z: 1720, lx: 2300, ly: 40, lz: 1500, fov: 60 }); T.step(3); T.render(); T.render();
    out.sq = ms.map((m) => m.visible);
    R.setCameraOverride(null);
    return out;
  });
  ok('ציור: עד +3 קריאות ציור ליד הקו', dc.delta <= 3 && dc.delta >= 1, `+${dc.delta} (${dc.off} → ${dc.on})`);
  ok('ציור: מרכז העיר (כיכר העיר, 840 מ\' מהתחנה) — הקרונות והנוסעים לא מצוירים; רק הכבל (קריאה אחת)', !dc.sq[0] && !dc.sq[1] && !dc.far[0] && !dc.far[1], `גוף,נוסעים,כבל: ${JSON.stringify(dc.sq)}`);

  // --- צילומים ---
  if (SHOTS) {
    const C0 = await page.evaluate(() => { const C = window.__TC3D.api('city').cablecar(), p = C.plan(); return { top: { x: p.top.x, z: p.top.z, rope: p.top.rope }, bot: { x: p.bottom.x, z: p.bottom.z, rope: p.bottom.rope }, pyl: C.pylons() }; });
    const place = (cb) => page.evaluate((cb) => { const T = window.__TC3D; const C = T.api('city').cablecar(); C.setTime(cb.t || 60); const P = T.api('player'); if (P.mode() === 'drive') { P.exit(); T.step(70); } P.teleport(cb.px, cb.pz, 0); T.step(2); }, cb);
    await place({ px: C0.top.x, pz: C0.top.z });
    await camAt(page, { x: C0.top.x - 38, y: C0.top.rope + 14, z: C0.top.z + 52, lx: C0.top.x + 2, ly: C0.top.rope - 4, lz: C0.top.z + 4, fov: 62 }); await shot(page, '01_top_station_day');
    await place({ px: C0.bot.x, pz: C0.bot.z });
    await camAt(page, { x: C0.bot.x + 36, y: C0.bot.rope + 13, z: C0.bot.z - 46, lx: C0.bot.x - 2, ly: C0.bot.rope - 3, lz: C0.bot.z + 2, fov: 62 }); await shot(page, '02_bottom_station_day');
    const p1 = C0.pyl[1];
    await place({ px: p1.x, pz: p1.z });
    await camAt(page, { x: p1.x + 55, y: p1.top - 4, z: p1.z - 18, lx: p1.x, ly: p1.top - 6, lz: p1.z, fov: 58 }); await shot(page, '03_pylon_cabin_day');
    await place({ px: C0.top.x, pz: C0.top.z });
    const cabCam = await page.evaluate(() => { const C = window.__TC3D.api('city').cablecar(); for (let k = 0; k < 800; k++) { C.setTime(40 + k * 0.5); const ps = C.poses(); const i = ps.findIndex((p) => p.st === 'top' && !p.arr && p.a > 6 && p.a < 11 && p.door > 0.9); if (i >= 0) { const p = ps[i], hx = Math.sin(p.heading), hz = -Math.cos(p.heading), rx = Math.cos(p.heading), rz = Math.sin(p.heading); return { x: p.x + rx * 8.5 + hx * 4.5, y: p.y - 1.8, z: p.z + rz * 8.5 + hz * 4.5, lx: p.x, ly: p.y - 2.9, lz: p.z, fov: 50 }; } } return null; });
    if (cabCam) { await camAt(page, cabCam); await shot(page, '04_cabin_doors_open'); }
    await camAt(page, { x: 3100, y: 90, z: 1140, lx: 3200, ly: 80, lz: 990, fov: 70 }); await shot(page, '05_line_over_city_day');
    // מבט מהקרון (נסיעה אמיתית מהעליונה)
    await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), C = T.api('city').cablecar(); if (P.mode() === 'drive') P.exit(); const pl = C.platform('top', 10, 6.4); P.teleport(pl.x, pl.z, 0); T.step(10); for (let k = 0; k < 800; k++) { C.setTime(40 + k * 0.5); if (C.poses().some((p) => p.st === 'top' && !p.arr && p.a > 5 && p.a < 12 && p.door > 0.9)) break; } C.board('top'); T.step(2); });
    for (const [nm, steps, yaw] of [['06_from_cabin_station', 120, 0], ['07_from_cabin_over_city', 60 * 25, 0], ['08_from_cabin_side_look', 60 * 20, 1.0], ['09_from_cabin_approach_bottom', 60 * 55, 0]]) {
      await page.evaluate(([steps, yaw]) => { const T = window.__TC3D, C = T.api('city').cablecar(); C.look(yaw, 0); T.step(steps); T.render(); T.step(1); T.render(); }, [steps, yaw]);
      await shot(page, nm);
    }
    await page.evaluate(() => window.__TC3D.api('city').cablecar().abort('shots'));
    // מפה
    await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'); P.teleport(3150, 1010, 0); T.api('render').setCameraOverride(null); T.step(20); });
    await shot(page, '11_minimap_hud');
    await page.evaluate(() => window.__TC3D.api('ui').openMap()); await page.waitForTimeout(900); await shot(page, '12_full_map'); await page.evaluate(() => window.__TC3D.api('ui').closeMap()); await page.waitForTimeout(300);
    // לילה
    await page.evaluate(() => { const T = window.__TC3D; T.setTime(22.5); T.step(30); });
    await place({ px: C0.top.x, pz: C0.top.z });
    await camAt(page, { x: C0.top.x - 38, y: C0.top.rope + 14, z: C0.top.z + 52, lx: C0.top.x + 2, ly: C0.top.rope - 4, lz: C0.top.z + 4, fov: 62 }); await shot(page, '13_top_station_night');
    await place({ px: C0.bot.x, pz: C0.bot.z });
    await camAt(page, { x: C0.bot.x + 36, y: C0.bot.rope + 13, z: C0.bot.z - 46, lx: C0.bot.x - 2, ly: C0.bot.rope - 3, lz: C0.bot.z + 2, fov: 62 }); await shot(page, '14_bottom_station_night');
    const p3 = C0.pyl[3];
    await place({ px: p3.x, pz: p3.z });
    await camAt(page, { x: p3.x + 60, y: p3.top + 2, z: p3.z - 20, lx: p3.x, ly: p3.top - 4, lz: p3.z, fov: 56 }); await shot(page, '15_pylon_warning_light_night');
    await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), C = T.api('city').cablecar(); const pl = C.platform('top', 10, 6.4); P.teleport(pl.x, pl.z, 0); T.step(10); for (let k = 0; k < 800; k++) { C.setTime(40 + k * 0.5); if (C.poses().some((p) => p.st === 'top' && !p.arr && p.a > 5 && p.a < 12 && p.door > 0.9)) break; } C.board('top'); T.step(2); });
    await page.evaluate(() => { const T = window.__TC3D; T.step(60 * 22); T.render(); T.step(1); T.render(); });
    await shot(page, '16_from_cabin_night');
    await page.evaluate(() => { const T = window.__TC3D; T.api('city').cablecar().abort('shots'); T.api('render').setCameraOverride(null); T.setTime(12); T.step(30); });
    ok(`צילומים נשמרו ב-${path.relative(ROOT, SHOTS)}`, shotN >= 14, String(shotN));
  }
  // --- נסיעה מלאה: התחתונה → העליונה ---
  const ride = async (from) => {
    const to = from === 'top' ? 'bottom' : 'top';
    const s0 = await page.evaluate((from) => {
      const T = window.__TC3D, P = T.api('player'), C = T.api('city').cablecar(), E = T.api('economy');
      if (P.mode() === 'drive') P.exit();
      const pl = C.platform(from, 12, 6.3);
      P.teleport(pl.x, pl.z, 0); T.step(20);
      const pp = P.position();
      return { money: E.money(), y: pp.y, floor: pl.y, prompt: T.state().ui.prompt, mode: P.mode(), state: C.state() };
    }, from);
    ok(`נסיעה מה${from === 'top' ? 'עליונה' : 'תחתונה'}: ברגל על הרציף (גובה הרצפה) והנחיה "כרטיס לרכבל ₪20"`, s0.mode === 'foot' && Math.abs(s0.y - s0.floor) < 0.35 && /כרטיס לרכבל · ₪20/.test(s0.prompt || ''), `y=${s0.y.toFixed(2)}/${s0.floor} "${s0.prompt}"`);
    await page.evaluate(() => window.__TC3D.input.tap('action'));
    const s1 = await page.evaluate(() => { const T = window.__TC3D; T.step(5); return { money: T.api('economy').money(), st: T.api('city').cablecar().state() }; });
    ok('כרטיס: המחיר נגבה (₪20) והכרטיס בידי השחקן', s1.money === s0.money - 20 && s1.st.ticket && s1.st.ticket.from === from, `${s0.money} → ${s1.money}`);
    const r0 = s1.st.rides;
    let modes = [], last = '', camErr = 1e9, follow = 1e9, hidden = null, ctlDuring = null;
    for (let i = 0; i < 500; i++) {
      const r = await page.evaluate(() => {
        const T = window.__TC3D, C = T.api('city').cablecar(), P = T.api('player'), R = T.api('render');
        T.step(30);
        const st = C.state(), o = { st };
        if (st.mode === 'riding') {
          const pose = C.poses()[st.rider], cam = R.camera(), pp = P.position();
          o.camErr = Math.hypot(cam.position.x - pose.x, cam.position.z - pose.z, cam.position.y - (pose.y - 2.28));
          o.follow = Math.hypot(pp.x - pose.x, pp.z - pose.z);
          o.hidden = P.hidden(); o.ctl = P.controlEnabled();
        }
        return o;
      });
      const m = r.st.mode;
      if (m !== last) { modes.push(m); last = m; }
      if (m === 'riding') { camErr = Math.min(camErr, r.camErr); follow = Math.min(follow, r.follow); hidden = r.hidden; ctlDuring = r.ctl; if (!r.st.ff) await page.evaluate(() => window.__TC3D.api('city').cablecar().skip(true)); }
      if (m === 'idle' && r.st.rides > r0) break;
    }
    ok(`נסיעה: רצף מצבים בכרטיס → עלייה → נסיעה → יציאה`, modes.join('>') === 'idle>boarding>riding>exiting>idle', modes.join('>'));
    ok('נסיעה: המצלמה בתוך הקרון, הדמות מוסתרת והשליטה כבויה בזמן הנסיעה', camErr < 0.5 && hidden === true && ctlDuring === false, `מצלמה ${camErr.toFixed(2)} מ' · הדמות ${follow.toFixed(1)} מ' מהקרון · מוסתרת ${hidden} · שליטה ${ctlDuring}`);
    const e = await page.evaluate(([to]) => {
      const T = window.__TC3D, P = T.api('player'), C = T.api('city').cablecar(), E = T.api('economy'), R = T.api('render');
      T.step(10); const pp = P.position(), s = C.stations()[to];
      return { mode: P.mode(), ctl: P.controlEnabled(), hidden: P.hidden(), pos: [pp.x, pp.y, pp.z], st: C.state(), money: E.money(), floor: s.floor, sx: s.x, sz: s.z };
    }, [to]);
    ok(`יציאה: ברגל על רציף התחנה ה${to === 'top' ? 'עליונה' : 'תחתונה'} (בתוך האולם), שליטה חזרה, הדמות נראית`, e.mode === 'foot' && e.ctl && !e.hidden && Math.hypot(e.pos[0] - e.sx, e.pos[2] - e.sz) < 22 && Math.abs(e.pos[1] - e.floor) < 0.6, `מרחק ${Math.hypot(e.pos[0] - e.sx, e.pos[2] - e.sz).toFixed(1)} מ' · y ${e.pos[1].toFixed(2)}/${e.floor}`);
    return e;
  };
  const e1 = await ride('bottom');
  await shot(page, '10_arrived_top');
  // --- חזרה לרכב ---
  const car = await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    // הולכים לחניה של התצפית (השחקן ברגל על הרציף אחרי הנסיעה), עולים על רכב שחונה שם ונוסעים
    const lx = 3452, lz = 589;
    const vid = V.spawn('sedan', { x: lx + 10, z: lz + 1, heading: 4.712 }, { driver: 'none' });
    T.step(5); P.teleport(lx + 10, lz + 4.6, 0); T.step(2);
    P.enter(vid); T.step(90);
    const m = P.mode(), v0 = V.get(vid);
    T.input.hold('up'); T.step(240); T.input.release('up');
    const v1 = V.get(vid);
    return { mode: m, vid: P.vehicle() === vid, moved: Math.hypot(v1.x - v0.x, v1.z - v0.z), ctl: P.controlEnabled() };
  });
  ok('אפשר לחזור לרכב אחרי הנסיעה: נכנסים, נוהגים', car.mode === 'drive' && car.vid && car.ctl && car.moved > 10, `זז ${car.moved.toFixed(1)} מ'`);
  // רכב בתחנה: הנחיה לרדת
  const dp = await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player'), C = T.api('city').cablecar();
    const pl = C.platform('top', 10, 6); P.teleport(pl.x, pl.z, 0); T.step(40);
    return { mode: P.mode(), prompt: T.state().ui.prompt };
  });
  ok('ברכב בתחנה: הנחיה "לרדת מהרכב ולנסוע ברכבל"', dp.mode === 'drive' && /לרדת מהרכב/.test(dp.prompt || ''), dp.prompt || '');
  const e2 = await ride('top');
  ok('נסיעה חזרה (מהעליונה לתחתונה) וסך ההוצאה ₪40', e2.st.rides === 2 && e2.st.spent === 40, JSON.stringify({ rides: e2.st.rides, spent: e2.st.spent }));

  // --- סגור בלילה, אין כסף, משטרה ---
  const neg = await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player'), C = T.api('city').cablecar(), E = T.api('economy'), Pol = T.api('police');
    if (P.mode() === 'drive') P.exit();
    const pl = C.platform('bottom', 12, 6.3); P.teleport(pl.x, pl.z, 0); T.step(20);
    const out = {};
    T.setTime(2.5); T.step(30);
    const m0 = E.money(); out.closedBuy = C.buy('bottom'); out.closedPrompt = T.state().ui.prompt; out.closedMoney = E.money() === m0;
    T.setTime(12); T.step(30);
    Pol.setWanted(2); T.step(5); const m1 = E.money(); out.wantedBuy = C.buy('bottom'); out.wantedMoney = E.money() === m1; Pol.clear(); Pol.setWanted(0); T.step(5);
    const have = E.money(); E.spend(have - 5, 'test'); out.poorBuy = C.buy('bottom'); out.poorMoney = E.money();
    E.add(500, 'test');
    return out;
  });
  ok('סגור 00:00–06:00: אין כרטיס, כסף לא נגבה, הנחיה "הרכבל סגור"', neg.closedBuy === false && neg.closedMoney && /סגור/.test(neg.closedPrompt || ''), neg.closedPrompt || '');
  ok('משטרה מחפשת: לא קונים כרטיס', neg.wantedBuy === false && neg.wantedMoney);
  ok('אין מספיק כסף: לא קונים, הכסף לא משתנה', neg.poorBuy === false && neg.poorMoney === 5, String(neg.poorMoney));

  // --- F4 ---
  await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'); if (P.mode() === 'drive') P.exit(); P.teleport(1960, 1720, 0); T.step(5); });
  await page.keyboard.press('F4');
  await page.waitForTimeout(400);
  const f4 = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.textContent).filter((t) => /הרכבל/.test(t)));
  ok('F4: שתי התחנות ברשימה ("חדשים ומרכזיים")', f4.length >= 2 && f4.some((t) => /העליונה/.test(t)) && f4.some((t) => /התחתונה/.test(t)), f4.join(' | '));
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /התחנה העליונה/.test(x.textContent)); if (b) b.click(); });
  await page.waitForTimeout(300);
  const wp = await page.evaluate(() => { const T = window.__TC3D; T.step(10); const p = T.api('player').position(), s = T.api('city').cablecar().stations().top; return { d: Math.hypot(p.x - s.x, p.z - s.z), mode: T.api('player').mode() }; });
  ok('F4: הקפיצה מביאה אל התחנה העליונה ברגל', wp.d < 40 && wp.mode === 'foot', wp.d.toFixed(1) + " מ'");

  ok('בלי שגיאות או אזהרות של הרכבל בקונסול', errs.length === 0, errs.slice(0, 3).join(' | '));
  await page.close();
} finally { await browser.close(); await server.close(); }
console.log(`\n${n - fails}/${n} עברו`);
process.exit(fails ? 1 : 0);
