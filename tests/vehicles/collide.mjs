#!/usr/bin/env node
// התנגשויות — בדיקות מספריות ב-Node (שתי שניות, בלי דפדפן): שפשוף מעקה גשר, נגיחה בקיר, מעקה דק במהירות גבוהה, רכב ברכב,
// סירה בחוף ובגדה תלולה. נוסף בביקורת הנהיגה (סבב 4, מכונה 61) אחרי שהתקלות האלה שוחזרו בעיר.
// שימוש: node tests/vehicles/collide.mjs
import { makeCar, set, step, accelTo, upY, flatGround } from './sim.mjs';
import { createStatic, collideStatic, collidePair, railPoly } from '../../src/systems/vehicles/collide.js';
import { headingOfQ } from '../../src/systems/vehicles/physics.js';

const results = [];
const ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const f = (x, d = 1) => x.toFixed(d);
const tick = (v, S, E, extra) => { v.prevP.copy(v.p); step(v); collideStatic(v, S, E, extra); v.heading = headingOfQ(v.q); };

// ---- 1) שפשוף מעקה (קטעים של 1.5 מ', כמו city/bridges) בזווית 7° עם הגה אל המעקה: ממשיכים לאורכו ----
for (const [t, k] of [['sedan', 60], ['sport', 120], ['truck', 60], ['motorbike', 80], ['bus', 60]]) for (const a of [0, 0.35, 0.785]) {
  const dx = Math.sin(a), dz = -Math.cos(a), rails = [];
  for (let s = -30; s < 330; s += 1.5) rails.push(railPoly([dx * s, dz * s, dx * (s + 1.5), dz * (s + 1.5), 0.2, 0, 0], 0, 1, s));
  const v = makeCar(t, { x: 0, z: 0, heading: a + 0.12 }); v.tier = 'full'; accelTo(v, k);
  v.p.x = dz * 4; v.p.z = -dx * 4;
  let min = 999, max = 0; const S = createStatic(), E = { hit(_, __, ___, dv) { max = Math.max(max, dv); } };
  for (let i = 0; i < 240; i++) { set(v, { throttle: 0.6, steer: 0.25 }); tick(v, S, E, rails.filter((P) => Math.abs(P.minX - v.p.x) < 15 && Math.abs(P.minZ - v.p.z) < 15)); min = Math.min(min, v.vel.length() * 3.6); }
  const side = v.p.x * -dz + v.p.z * dx;
  ok(`שפשוף מעקה (${t} ${k} קמ"ש, מעקה ${f(a * 57.3, 0)}°)`, min > k * 0.45 && max < 6 && side < 0, `מהירות מזערית ${f(min, 0)}, מכה מרבית ${f(max)}`);
}
// ---- 2) נגיחה ישרה בקיר: לא מסובבת; 3) מעקה דק במהירות: לא עוברים ----
const wall = (t, k, ang, thick) => {
  const v = makeCar(t, { x: 0, z: 0, heading: ang }); v.tier = 'full'; accelTo(v, k);
  const S = createStatic(), zf = v.p.z - 14 * Math.cos(ang) - v.info.len / 2, xc = v.p.x;
  S.add([[xc - 900, zf - thick], [xc + 900, zf - thick], [xc + 900, zf], [xc - 900, zf]], 4, 1);
  let through = false, dv = 0; const E = { hit(_, __, ___, d) { dv = Math.max(dv, d); } };
  for (let i = 0; i < 180; i++) { set(v, { throttle: 1 }); tick(v, S, E); if (v.p.z < zf - thick) through = true; }
  return { turn: Math.abs(Math.atan2(Math.sin(v.heading - ang), Math.cos(v.heading - ang))) * 57.3, through, dv, up: upY(v) };
};
for (const t of ['sedan', 'motorbike', 'truck', 'bus', 'sport']) { const r = wall(t, 50, 0, 20); ok(`נגיחה ישרה בקיר (${t}): לא מסתובב`, r.turn < 3 && !r.through && r.up > 0.95, `${f(r.turn)}°, מכה ${f(r.dv)}`); }
for (const [t, k, a] of [['sport', 200, 0], ['sport', 200, 1.1], ['wedge', 300, 0.5], ['motorbike', 150, 0.3], ['sedan', 160, 0.8]]) { const r = wall(t, k, a, 0.3); ok(`מעקה דק במהירות (${t} ${k} קמ"ש, ${f(a * 57.3, 0)}°): לא עובר`, !r.through); }
// ---- 4) רכב ברכב: אין אנרגיה מהאוויר, אין סחרור מטורף, המכה הישרה לא מסובבת ----
const KE = (v) => 0.5 * v.ph.m * v.vel.lengthSq() + 0.5 * v.ph.I[1] * v.w.y ** 2;
for (const [a, b, k, off, h] of [['sedan', 'sedan', 50, 0, 0], ['sedan', 'sedan', 50, 1.5, 1.57], ['truck', 'sedan', 50, 1.5, 1.57], ['sedan', 'truck', 50, 1, 0], ['motorbike', 'sedan', 50, 1, 0], ['sedan', 'motorbike', 50, 0, 1.57], ['truck', 'motorbike', 90, 0.3, 1.57], ['bus', 'micro', 50, 1.5, 1.57], ['sport', 'sedan', 150, 0.8, 0]]) {
  const A = makeCar(a), E = { hit() {} }; A.tier = 'full'; accelTo(A, k);
  const lb = makeCar(b).info.len, B = makeCar(b, { x: off, z: A.p.z - (A.info.len + lb) / 2 - 3, heading: h }, { driver: 'none' }); B.tier = 'full'; set(B, { brake: 1, handbrake: 1 });
  let gain = 0, spin = 0, vB = 0; const x0 = B.p.x, z0 = B.p.z;
  for (let i = 0; i < 240; i++) { set(A, i < 60 ? { throttle: 1 } : {}); step(A); step(B); const e0 = KE(A) + KE(B); if (collidePair(A, B, E) > 0) gain = Math.max(gain, (KE(A) + KE(B)) / e0); spin = Math.max(spin, Math.abs(A.w.y), Math.abs(B.w.y)); vB = Math.max(vB, B.vel.length() * 3.6); }
  const moved = Math.hypot(B.p.x - x0, B.p.z - z0);
  ok(`${a} פוגע ב-${b} ב-${k} (היסט ${off})`, gain <= 1.001 && spin <= 11 && vB < k * 1.35 + 5 && moved > 0.1 && (off || h || spin < 0.05), `אנרגיה ×${f(gain, 2)}, סיבוב ${f(spin)} רד/שנ', הנפגע עד ${f(vB, 0)} קמ"ש, זז ${f(moved)} מ'`);
}
// ---- 5) סירה: חוף מתון — רוורס מוציא אותה; גדה תלולה — לא עפה ולא מתהפכת ----
for (const t of ['motorboat', 'fishboat', 'yacht']) for (const k of [0.08, 1.5]) {
  const H = (x, z) => (z > -300 ? -6 : Math.min(3, -6 + k * (-300 - z)));
  const g = { ...flatGround(), height: H, water: () => 0, info: () => ({ nx: 0, ny: 1, nz: 0, mu: 1, surf: 'water', bridge: null, water: 0, fakeFloor: false }) };
  const v = makeCar(t, { x: 0, z: 0, heading: 0 }, { ground: g }); let top = 0, up = 1;
  for (let i = 0; i < 60 * 40; i++) { set(v, { throttle: 1 }); step(v); top = Math.max(top, v.p.y); up = Math.min(up, upY(v)); }
  const z = v.p.z; for (let i = 0; i < 60 * 10; i++) { set(v, { brake: 1 }); step(v); }
  ok(`סירה (${t}) ${k > 1 ? 'בגדה תלולה: לא עפה' : 'על החוף: רוורס מחזיר למים'}`, Number.isFinite(v.p.y) && top < 4.5 && up > 0.4 && v.p.z - z > 5, `גובה מרבי ${f(top)} מ', רוורס ב-10 שנ' ${f(v.p.z - z)} מ'`);
}
const bad = results.filter((r) => !r).length;
console.log(`\nהתנגשויות: ${results.length - bad}/${results.length} עברו`);
process.exit(bad ? 1 : 0);
