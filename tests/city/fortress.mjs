#!/usr/bin/env node
// בדיקת מגדל השעון והמבצר (r4-fortress). צריך dist בנוי (או TC3D_DIST).
//   node tests/city/fortress.mjs [--only tower|fort] [--shots <dir>] [--q low|high]
// א. Node: הפריסה, הרצפות והקירות (volumes) — הולכים על כל המסלולים בלי דפדפן, במנוע התנועה האמיתי (player/foot.js).
// ב. דפדפן: נבנה, נטען רק מקרוב, המחוגים לפי שעת המשחק, הצלצול, הגלגלים, מפה ו-F4, המשימה, תקציב הציור.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeWorldPart } from '../../src/shared/worldload.js';
import { heightAt } from '../../src/shared/terrain.js';
import { addVolume, volumeFloor, volumeMove } from '../../src/shared/volumes.js';
import { createFoot, stepFoot } from '../../src/systems/player/foot.js';
import { FORT, PATH, fortVolume, fortW, fortL, groundAt, RIM, rimOff, spotW, fortPois, PALACE, CISTERN, KEEP, STORES } from '../../src/shared/fortress.js';
import { planCablecar } from '../../src/shared/cablecar.js';
import { TOWER, towerVolume, towerFloorY, towerFlights, towerW, towerPoi } from '../../src/shared/clocktower.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ONLY = arg('--only', ''), SHOTS = arg('--shots', '');
let fails = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const dir = path.join(ROOT, 'data', 'world');
const W = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8'));
for (const p of W.parts || []) mergeWorldPart(W, JSON.parse(fs.readFileSync(path.join(dir, p), 'utf8')));

const segD = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1e-9))); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); };
const roadGap = (x, z) => { let d = 1e9; for (const e of W.roads.edges) { const w = ((W.roads.classes[e.cls] || {}).width || 8) / 2; for (let i = 0; i + 1 < e.pts.length; i++) d = Math.min(d, segD(x, z, e.pts[i], e.pts[i + 1]) - w); } return d; };
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const bldGap = (x, z) => { let d = 1e9; for (const b of W.buildings) { if (inPoly(x, z, b.poly)) return 0; for (let i = 0; i < b.poly.length; i++) d = Math.min(d, segD(x, z, b.poly[i], b.poly[(i + 1) % b.poly.length])); } return d; };

// הולך: מהנקודה הנוכחית אל נקודה (מקומית למקום), במנוע התנועה של השחקן. מחזיר אם הגיע (בתוכנית) והגובה
const env = { ground: (x, z, y) => volumeFloor(x, z, y, heightAt(x, z)), move: volumeMove, water: () => false, boxes: () => [], vehicles: () => [] };
export function walker(x, z, y) {
  const f = createFoot(); f.x = x; f.z = z; f.y = y; f.grounded = true;
  f.to = (tx, tz, { run = false, max = 60, tol = 0.35 } = {}) => {
    let fall = 0, top = f.y;
    for (let i = 0; i < max * 60; i++) {
      const dx = tx - f.x, dz = tz - f.z; if (Math.hypot(dx, dz) < tol) return { ok: true, y: f.y, fall };
      const y0 = f.y; stepFoot(f, 1 / 60, { fwd: 1, side: 0, run }, env, Math.atan2(dx, -dz)); if (f.grounded) top = f.y; else if (top - f.y > fall) { fall = top - f.y; f.fell = [f.x, f.z, f.y]; } void y0;
    }
    return { ok: false, y: f.y, fall, x: f.x, z: f.z };
  };
  return f;
}

if (ONLY !== 'fort') {
  const T = TOWER, Y = towerFloorY(), sq = W.areas.find((a) => a.id === 'city_square'), poi = W.poi.find((p) => p.id === 'city_square');
  const cs = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => towerW(a * T.plinth, b * T.plinth));
  ok('מגדל: כולו בתוך כיכר העיר', cs.every((p) => inPoly(p[0], p[1], sq.poly)));
  const rg = Math.min(...cs.map((p) => roadGap(p[0], p[1]))), bg = Math.min(...cs.map((p) => bldGap(p[0], p[1])));
  ok('מגדל: ≥5 מ\' מכל כביש ו-≥10 מ\' מכל בניין', rg >= 5 && bg >= 10, `${rg.toFixed(1)} / ${bg.toFixed(1)}`);
  ok('מגדל: ≥20 מ\' מהנקודה city_square (שם מתחילות משימות ובדיקות)', Math.min(...cs.map((p) => Math.hypot(p[0] - poi.x, p[1] - poi.z))) >= 20, Math.hypot(T.x - poi.x, T.z - poi.z).toFixed(1));
  addVolume(towerVolume());
  const w = walker(...(() => { const p = towerW(12, 0); return [p[0], p[1], heightAt(p[0], p[1])]; })());
  const go = (a, b, o) => { const p = towerW(a, b); return w.to(p[0], p[1], o); };
  let r = go(4.2, 0); ok('מגדל: עוברים בדלת', r.ok, JSON.stringify(r));
  r = go(1, 0); ok('מגדל: עומדים על רצפת הכניסה', r.ok && Math.abs(r.y - Y) < 0.02, r.y.toFixed(2));
  // אל תחילת המדרגות, ואז כל הגרמים
  go(2.2, 1.9); r = go(2.85, 2.85, { tol: 0.25 });
  let good = r.ok, at = [];
  for (const f of towerFlights()) { const m = T.IN - T.stairW / 2, k = go(f.corner[0] * m, f.corner[1] * m, { tol: 0.25 }); at.push(+(k.y - Y).toFixed(2)); if (!k.ok || Math.abs(k.y - Y - f.h1) > 0.15) { good = false; break; } }
  ok('מגדל: עולים ברגל בכל עשרת גרמי המדרגות', good, at.join(' '));
  r = go(-1.4, -2.85); r = go(2.2, -2.3); r = go(2.2, 0); const r2 = go(5.4, 0); ok('מגדל: יוצאים מחדר המנגנון אל המרפסת', r2.ok && Math.abs(r2.y - Y - T.mech) < 0.05, JSON.stringify(r2));
  let ring = true; for (const [a, b] of [[5.3, 5.3], [-5.3, 5.3], [-5.3, -5.3], [5.3, -5.3], [5.3, 0]]) { const k = go(a, b); if (!k.ok || Math.abs(k.y - Y - T.mech) > 0.05) ring = false; } ok('מגדל: מקיפים את המרפסת', ring);
  const out = go(9, 0, { max: 4 }); ok('מגדל: המעקה לא נותן ליפול', !out.ok && Math.abs(out.y - Y - T.mech) < 0.05, out.y.toFixed(2));
  go(5.3, 0); go(2.2, 0); go(2.2, -2.3); go(-1.4, -2.85); go(-2.85, -2.85);
  let dn = true; const fl = towerFlights(); for (let i = fl.length - 1; i >= 0; i--) { const m = T.IN - T.stairW / 2, c = i ? fl[i - 1].corner : [1, 1], k = go(c[0] * m, c[1] * m, { tol: 0.25 }); if (!k.ok || Math.abs(k.y - Y - fl[i].h0) > 0.6) { dn = false; break; } }
  ok('מגדל: יורדים בחזרה עד הרצפה', dn && Math.abs(w.y - Y) < 0.7, w.y.toFixed(2));
  { let n10 = 0; go(1, 0); for (let i = 0; i < 10; i++) { const o = go(9, 0, { max: 8 }), k = o.ok && Math.abs(o.y - heightAt(w.x, w.z)) < 0.1, q = go(1, 0, { max: 8 }); if (k && q.ok && Math.abs(q.y - Y) < 0.05) n10++; } ok('מגדל: יוצאים ונכנסים בהליכה 10 פעמים ברצף', n10 === 10, String(n10)); }
  // קירות: מכל הכיוונים מבחוץ לא נכנסים (חוץ מהדלת)
  let leak = 0; const lk = []; for (let i = 0; i < 48; i++) { const t = (i / 48) * Math.PI * 2, s = towerW(Math.cos(t) * 11, Math.sin(t) * 11), q = walker(s[0], s[1], heightAt(s[0], s[1])); const e = towerW(0, 0); q.to(e[0], e[1], { max: 6, tol: 0.5 }); const [a, b] = [(q.x - T.x) * T.ax + (q.z - T.z) * T.az, -(q.x - T.x) * T.az + (q.z - T.z) * T.ax]; if (Math.max(Math.abs(a), Math.abs(b)) < T.H && Math.abs(t) > 0.45 && Math.abs(t - Math.PI * 2) > 0.45) { leak++; lk.push(i); } }
  ok('מגדל: נכנסים רק בדלת (מכל כיוון שלא מחליק אליה)', leak === 0, lk.join(' '));
  const p = towerPoi(); ok('מגדל: הנקודה במפה לפני הדלת, על הכיכר', inPoly(p.x, p.z, sq.poly) && Math.hypot(p.x - T.x, p.z - T.z) < 12);
}

if (ONLY !== 'tower') {
  const Y = FORT.top, Pw = (a, b) => fortW(a, b);
  const foot = [...rimOff(14).map((p) => Pw(...p)), ...[[-2, -92], [78, -92], [92, -40], [108, -14], [108, 16]].map((p) => Pw(...p))];
  const rg = Math.min(...foot.map((p) => roadGap(p[0], p[1]))), bg = Math.min(...foot.map((p) => bldGap(p[0], p[1])));
  ok('מבצר: טביעת הרגל לא על כביש ולא על בניין', rg > 8 && bg > 8, `${rg.toFixed(0)} / ${bg.toFixed(0)} מ'`);
  const cc = planCablecar(W, { fresh: true }), cd = Math.min(...foot.map((p) => Math.hypot(p[0] - cc.top.x, p[1] - cc.top.z)));
  ok('מבצר: רחוק מתחנת הרכבל ומהכבלים', cd > 60, cd.toFixed(0));
  ok('מבצר: פני הרמה מעל כל הקרקע שמתחתיה, והצוקים ≥25 מ\'', RIM.every(([a, b]) => Y - groundAt(a, b) > 25), Math.min(...RIM.map(([a, b]) => Y - groundAt(a, b))).toFixed(0));
  let mx = 0; for (let a = CISTERN.a0; a <= CISTERN.a1; a += 2) for (let b = CISTERN.b0; b <= CISTERN.b1; b += 2) mx = Math.max(mx, groundAt(a, b));
  ok('מבצר: רצפת הבור מעל הקרקע (הבור כולו בתוך הצוק)', CISTERN.y - mx > 3, `${CISTERN.y} / ${mx.toFixed(0)}`);
  addVolume(fortVolume());
  const s = spotW('foot'), w = walker(s.x, s.z, heightAt(s.x, s.z)); let far = 0;
  const go = (a, b, o) => { const p = Pw(a, b), r = w.to(p[0], p[1], { run: true, tol: 0.5, max: 40, ...o }); if (!r.ok) { const l = fortL(w.x, w.z); r.at = [+l[0].toFixed(1), +l[1].toFixed(1)]; } far = Math.max(far, r.fall); return r; };
  const route = (name, pts, y) => { let r, i = 0; for (; i < pts.length; i++) { r = go(...pts[i]); if (!r.ok) break; } ok('מבצר: ' + name, r.ok && Math.abs(w.y - y) < 0.35, r.ok ? `גובה ${w.y.toFixed(1)}` : `נתקע בדרך לנקודה ${i} ${JSON.stringify(pts[i])} — ${JSON.stringify(r.at)} גובה ${w.y.toFixed(1)}`); };
  const L = PATH.legs, up = [[PATH.a0 + 1, L[0].b]]; L.forEach((l, k) => { up.push([l.a1 + Math.sign(l.a1 - l.a0) * 1.4, l.b]); if (k + 1 < L.length) up.push([l.a1 + Math.sign(l.a1 - l.a0) * 1.4, L[k + 1].b]); });
  const t0 = Date.now(); void t0;
  route('עולים ברגל בכל שביל הנחש', up, Y);
  route('נכנסים בשער אל הרמה', [[14, -42], [14, -36], [14, -30]], Y);
  for (let i = 0; i < 10; i++) { const a = go(14, -42.5), b = go(14, -30); if (!a.ok || !b.ok || Math.abs(b.y - Y) > 0.1) { ok('מבצר: השער, סיבוב ' + i, false); break; } if (i === 9) ok('מבצר: יוצאים ונכנסים בשער 10 פעמים ברצף', true); }
  route('יורדים במדרגות אל בור המים', [[-46, -24], [-46.5, -13.9], [-42, -13.9], [-30, -13.9], [-13, -13.9], [-10, -16.2]], CISTERN.y);
  route('מסתובבים ליד הבריכה', [[-6, -17], [-26, -17], [-10, -16.4]], CISTERN.y);
  route('עולים מהבור', [[-12, -13.9], [-30, -13.9], [-42, -13.9], [-46.5, -13.9]], Y);
  route('נכנסים למחסן ויוצאים', [[-40, 18], [-17, 18], [STORES.a0 + 4.5 * (STORES.a1 - STORES.a0) / 8, 18], [STORES.a0 + 4.5 * (STORES.a1 - STORES.a0) / 8, 26], [STORES.a0 + 4.5 * (STORES.a1 - STORES.a0) / 8, 18], [-40, 18]], Y);
  const K = KEEP; route('עולים לגג מגדל התצפית', [[-46, -4], [K.a + K.h + 4.5, K.b - K.h - 0.9], [K.a - K.h - 0.9, K.b - K.h - 0.9], [K.a - K.h - 0.9, K.b + K.h - 0.9], [K.a, K.b]], Y + K.top);
  route('יורדים מהמגדל', [[K.a - K.h - 0.9, K.b + K.h - 0.9], [K.a - K.h - 0.9, K.b - K.h - 0.9], [K.a + K.h + 4.5, K.b - K.h - 0.9]], Y);
  route('בית המפקד', [[31, -4], [31, 19], [22, 19], [31, 19], [31, 0]], Y);
  route('דרך האולם אל המרפסת העגולה', [[31, 0], [41, 0], [41, 4.7], [50, 4.7], [58, 0]], Y);
  route('יורדים למפלס האמצעי של הארמון', [[57.5, 5], [60, 8.8], [60.6, 13.4], [64.6, 13.4], [64.6, 0], [64.6, -12.6], [70, -12.4], [70, 0]], PALACE.mid.y);
  route('יורדים למפלס התחתון', [[70, -12.4], [85.6, -12.6], [85.6, 0], [85.6, 10.4], [90, 11], [97, 2]], PALACE.low.y);
  route('חוזרים עד המרפסת', [[90, 11], [85.6, 10.4], [85.6, -12.6], [70, -12.6], [64.6, -12.6], [64.6, 13.4], [60.6, 13.4], [60, 8.8], [57.5, 5]], Y);
  ok('מבצר: בכל המסלול לא נפלו', far < 0.7, far.toFixed(2) + (w.fell ? ' ' + JSON.stringify([...fortL(w.fell[0], w.fell[1]), w.fell[2]].map((v) => +v.toFixed(1))) : ''));
  // השפה: מכל נקודה על הרמה רצים החוצה — לא נופלים
  let falls = []; for (let i = 0; i < 72; i++) { const t = (i / 72) * Math.PI * 2; for (const [a0, b0] of [[-20, 0], [30, 0], [-60, -8], [58, 0]]) { const p = Pw(a0, b0), q = walker(p[0], p[1], Y), e = Pw(a0 + Math.cos(t) * 140, b0 + Math.sin(t) * 140); q.to(e[0], e[1], { run: true, max: 14 }); const l = fortL(q.x, q.z); if (q.y < Y - 0.5 && !(l[0] > 54 && Math.abs(l[1]) < 16) && !(l[1] < -36 && l[0] < 24 && l[0] > 5) && !(l[0] > -46 && l[0] < 6 && l[1] < -11 && l[1] > -32)) falls.push([a0, i, ...l.map((v) => +v.toFixed(0)), +q.y.toFixed(0)]); } }
  ok('מבצר: אי אפשר ליפול מהשפה (288 ריצות החוצה)', falls.length === 0, JSON.stringify(falls.slice(0, 6)));
  // מבחוץ: לא נכנסים לתוך הסלע
  let leak = []; for (let i = 0; i < 60; i++) { const t = (i / 60) * Math.PI * 2, p = Pw(10 + Math.cos(t) * 130, -10 + Math.sin(t) * 130), q = walker(p[0], p[1], heightAt(p[0], p[1])), e = Pw(10, -10); q.to(e[0], e[1], { run: true, max: 24 }); const l = fortL(q.x, q.z); if (inPoly(l[0], l[1], RIM) && q.y < Y - 1) leak.push([i, ...l.map((v) => +v.toFixed(0)), +q.y.toFixed(0)]); }
  ok('מבצר: לא נכנסים לתוך הצוק מבחוץ', leak.length === 0, JSON.stringify(leak.slice(0, 6)));
  const ps = fortPois(); ok('מבצר: שתי נקודות במפה, במקום שאפשר לעמוד בו', ps.length === 2 && ps.every((p) => roadGap(p.x, p.z) > 5));
}

// ---------- ב. בדפדפן ----------
if (!process.argv.includes('--node')) await (await import('./fortress_browser.mjs')).default({ ok, ONLY, SHOTS, ROOT, arg });
console.log(`\n${n - fails}/${n} עברו`);
process.exit(fails ? 1 : 0);
