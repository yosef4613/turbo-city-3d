// "פנס המפרץ" — המגדלור של אי הדקל (r4-island), בקצה המזרחי של הטבעת. עובד מההתחלה, בכל לילה.
// לא המגדלור של הסיפור (landmarks.js, לבן־אדום, על האי הישן, נדלק במשימה 30): כאן מגדל מתומן מאבן זהובה עם פסים טורקיז,
// כיפת נחושת כחולה, מרפסת שעולים אליה ברגל ושתי אלומות בגוון קר־לבן. נכנסים בהליכה דרך הדלת (core/walkdoor.js, בלי מקש): מדרגות הלולאה,
// ויוצאים אל המרפסת; ודרך הפתח של בית הפנס — חזרה למטה.
// כאן: הכלים המשותפים לבנייה במקומי (frame/face/lathe — גם ל-resort.js), הגרסה הקרובה (lightJobs), הצללית (lightFar),
// ההתנגשויות (lightColliders), והבקר (createLight): האלומה וההילה — רשת אחת שנוצרת בעליית המשחק (השיידר מתקמפל במסך הטעינה),
// והעלייה והירידה.
import * as THREE from 'three';
import { col, mixCol, rngOf } from '../geo.js';
import { K, U } from '../materials.js';
import { Geo } from '../geo.js';
import { ACTIONS } from '../../../core/input.js';
import { PALM, PALM_DISCS, palmXZ } from '../../../shared/palm.js';
import { walkDoor } from '../../../core/walkdoor.js';

// ---------- כלים ----------
/** מסגרת מקומית: ראשית ב-[s,l] של האי, ציר u בכיוון (ds,dl), v — מאונך (‎+90° ב-[s,l]). P(u,v) → עולם [x,z] */
export function frame(s, l, ds, dl) {
  const n = Math.hypot(ds, dl); ds /= n; dl /= n;
  const o = palmXZ(s, l), a = palmXZ(s + ds, l + dl), b = palmXZ(s - dl, l + ds);
  const ux = a[0] - o[0], uz = a[1] - o[1], vx = b[0] - o[0], vz = b[1] - o[1];
  return {
    o, P: (u, v) => [o[0] + ux * u + vx * v, o[1] + uz * u + vz * v],
    ang: (du = 1, dv = 0) => Math.atan2(uz * du + vz * dv, ux * du + vx * dv),
    inv: (x, z) => { const dx = x - o[0], dz = z - o[1]; return [dx * ux + dz * uz, dx * vx + dz * vz]; },
    heading: (du, dv) => Math.atan2(ux * du + vx * dv, -(uz * du + vz * dv)),
    SL: (u, v) => [s + ds * u - dl * v, l + dl * u + ds * v],
    turn: (u, v, rot) => frame(s + ds * u - dl * v, l + dl * u + ds * v, ds * Math.cos(rot) - dl * Math.sin(rot), dl * Math.cos(rot) + ds * Math.sin(rot)),
  };
}
const F0 = [0, 0], F4 = [F0, F0, F0, F0];
/** מרובע (עולם) שפונה לצד של hint=[x,y,z] — בלי לחשוב על סדר הנקודות */
export function face(g, a, b, c, d, hint, cl, par, uv = F4) {
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
  const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
  if (nx * hint[0] + ny * hint[1] + nz * hint[2] >= 0) g.quadAuto(a, b, c, d, cl, par, uv[0], uv[1], uv[2], uv[3]);
  else g.quadAuto(a, d, c, b, cl, par, uv[0], uv[3], uv[2], uv[1]);
}
const UP = [0, 1, 0], DOWN = [0, -1, 0];
export { UP, DOWN };
/** תיבה במסגרת: מרכז (u,v), w לאורך u, d לאורך v */
export function fbox(g, F, u, v, w, d, y, h, cl, par, opts, rot = 0) {
  const p = F.P(u, v);
  g.box(p[0], y, p[1], w, d, h, F.ang(Math.cos(rot), Math.sin(rot)), cl, par, opts);
}
export function fbeam(g, F, a, b, t, cl, par) { const p = F.P(a[0], a[1]), q = F.P(b[0], b[1]); g.beam(p[0], a[2], p[1], q[0], b[2], q[1], t, cl, par); }
/** מנסרה מסתובבת סביב (u,v): prof = [{ r, y, c, p }] — הצבע/החומר של הפס שמתחיל בנקודה. הפאה הראשונה פונה ל-rot */
export function lathe(g, F, u, v, prof, { n = 8, rot = 0, cap = false, inward = false, bays = 1, a0 = 0, a1 = 1 } = {}) {
  const c = F.P(u, v), sg = inward ? -1 : 1;
  const ring = [];
  for (let i = Math.round(a0 * n); i <= Math.round(a1 * n); i++) { const a = rot + ((i - 0.5) / n) * Math.PI * 2, q = F.P(u + Math.cos(a), v + Math.sin(a)); ring.push([q[0] - c[0], q[1] - c[1]]); }
  let cl = null, par = null;
  for (let k = 0; k + 1 < prof.length; k++) {
    const p = prof[k], q = prof[k + 1];
    cl = p.c || cl; par = p.p || par;
    if (p.skip) continue;
    const f0 = p.y - prof[0].y, f1 = q.y - prof[0].y, up = p.r - q.r, dy = q.y - p.y;
    for (let i = 0; i + 1 < ring.length; i++) {
      const A = ring[i], B = ring[i + 1], mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
      const hint = Math.abs(dy) < 1e-4 ? [0, up > 0 ? sg : -sg, 0] : [mx * sg * Math.sign(dy), up * sg, mz * sg * Math.sign(dy)];
      const P = (e, w) => [c[0] + e[0] * w.r, w.y, c[1] + e[1] * w.r];
      if (q.r < 1e-3) { face3(g, P(A, p), P(B, p), P(A, q), hint, cl, par); continue; }
      face(g, P(A, p), P(B, p), P(B, q), P(A, q), hint, cl, par, [[i * bays, f0], [(i + 1) * bays, f0], [(i + 1) * bays, f1], [i * bays, f1]]);
    }
  }
  if (cap) { const q = prof[prof.length - 1]; for (let i = 0; i + 1 < ring.length; i++) face3(g, [c[0] + ring[i][0] * q.r, q.y, c[1] + ring[i][1] * q.r], [c[0] + ring[i + 1][0] * q.r, q.y, c[1] + ring[i + 1][1] * q.r], [c[0], q.y, c[1]], [0, sg, 0], q.c || cl, q.p || par); }
}
export function face3(g, a, b, c, hint, cl, par) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
  const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
  if (nx * hint[0] + ny * hint[1] + nz * hint[2] >= 0) g.triAuto(a, b, c, cl, par); else g.triAuto(a, c, b, cl, par);
}
/** מצולע קמור אופקי שפונה למעלה (עולם) */
export function flat(g, pts, y, cl, par) { for (let i = 1; i + 1 < pts.length; i++) face3(g, [pts[0][0], y, pts[0][1]], [pts[i][0], y, pts[i][1]], [pts[i + 1][0], y, pts[i + 1][1]], UP, cl, par); }
export const disc = (F, u, v, r, n = 24) => Array.from({ length: n }, (_, i) => F.P(u + r * Math.cos((i / n) * 2 * Math.PI), v + r * Math.sin((i / n) * 2 * Math.PI)));
/** משטח מסומן (קו/מלבן) על הקרקע במסגרת */
export const rect = (F, u0, v0, u1, v1) => [F.P(u0, v0), F.P(u1, v0), F.P(u1, v1), F.P(u0, v1)];
export const lit = (a) => [K.PLAIN, 0, 3, a];
export const LAMPP = [K.LAMP, 0, 3, 0];
/** ספסל: מושב, משענת ורגליים — הפנים ל-‎+u המסובב */
export function bench(g, F, u, v, rot, y, cl) {
  const B = F.turn(u, v, rot), dk = col('#3B4A4E');
  fbox(g, B, 0, 0, 0.5, 1.9, y + 0.42, 0.08, cl, lit(0.12), { bottom: true });
  fbox(g, B, -0.27, 0, 0.07, 1.9, y + 0.55, 0.42, cl, lit(0.12), { bottom: true });
  for (const w of [-0.75, 0.75]) fbox(g, B, -0.04, w, 0.48, 0.09, y, 0.42, dk, lit(0), { noTop: true });
}
/** קופסת התנגשות לרכב ולהולך רגל (rail: רכבים בודקים רק אותה) — ריבוע מיושר לצירים סביב נקודה */
export function colAt(env, x, z, hx, hz, y0, y1, id) { const b = { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, h: y1 - y0, y0, y1, id, rail: true }; return env.addCollider(b) || b; }
/** שורת קופסאות לאורך קטע במסגרת (המפרץ מסובב מול צירי העולם — קופסאות קטנות במקום אחת גדולה) */
export function colLine(env, F, a, b, hw, y0, y1, id) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / (hw * 2)));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = F.P(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); colAt(env, p[0], p[1], hw * 0.92, hw * 0.92, y0, y1, id + ':' + i); }
}

// ---------- המקום ----------
const Y = PALM.Y, L0 = PALM_DISCS[0], RA = (PALM.RA * Math.PI) / 180;
// u — מהמגדל אל הכביש (הכניסה), v — החוצה מהטבעת. המגדל 5 מ' מעבר למרכז הרחבה; מרכז הרחבה ב-(5,0), קצה הכביש ב-u≈22.8
export const LF = (() => { const t = [-Math.sin(RA), Math.cos(RA)]; return frame(L0.s + 5 * t[0], L0.l + 5 * t[1], -t[0], -t[1]); })();
export const LIGHT = { floor: Y + 0.24, deck: 30.1, R: 6.4, lamp: 32.7, top: 38.8, H: 36, doorU: 7.4, upU: 3.2 };
// הסף למטה — בפתח האכסדרה; למעלה — בפאה של בית הפנס שפונה אל העיר והטיילת (TOP: אותה ראשית, u אל העיר)
const TOP = (() => { const c = LF.inv(1500, 1400), k = Math.round(Math.atan2(c[1], c[0]) / (Math.PI / 4)); return LF.turn(0, 0, (k * Math.PI) / 4); })();
const STONE = col('#F0CB82'), STONE2 = col('#D3A55C'), CREAM = col('#FBE9C4'), TURQ = col('#18A0AE'), TURQ_D = col('#14748C'), COPPER = col('#2B62A0'), GOLD = col('#D9A441'), IRON = col('#23424F'), WARM = col('#FFD59A'), COOL = col('#DCEBFF');
const FACE8 = Math.PI / 8;

// רדיוס הצריח (חיצוני) בגובה y
const shaftR = (y) => 4.9 - ((y - 8.1) / (27.4 - 8.1)) * 1.4;

function* buildTower(g) {
  const F = LF, r = LIGHT;
  // הפודיום: שתי מדרגות
  lathe(g, F, 0, 0, [{ r: 9.7, y: Y - 0.3, c: STONE2, p: lit(0.15) }, { r: 9.7, y: Y + 0.12, c: CREAM }, { r: 8.9, y: Y + 0.12, c: STONE2 }, { r: 8.9, y: r.floor, c: CREAM }, { r: 5, y: r.floor }]);
  // הבסיס המשופע, עם פס יסוד וכרכוב
  lathe(g, F, 0, 0, [
    { r: 6.7, y: r.floor, c: STONE2, p: lit(0.45) }, { r: 6.7, y: 3.7, c: CREAM }, { r: 6.25, y: 3.85, c: STONE, p: lit(0.55) }, { r: 5.75, y: 5.6, c: STONE2 }, { r: 5.65, y: 5.75, c: STONE }, { r: 5.35, y: 7.5, c: CREAM, p: lit(0.7) },
    { r: 5.8, y: 7.75 }, { r: 5.8, y: 8.15 }, { r: 4.9, y: 8.15 }]);
  yield;
  // הצריח: אבן זהובה, וביניהן ארבעה פסים טורקיז־כחולים בולטים
  const N = 4, y0 = 8.1, H = 27.4 - 8.1, bh = 1.55, sh = (H - N * bh) / (N + 1), prof = [];
  const zones = [];
  let y = y0;
  for (let i = 0; i <= N; i++) {
    const w = 0.62 - i * 0.05;
    prof.push({ r: shaftR(y), y, c: STONE, p: lit(w) }); zones.push([y, y + sh]); y += sh; prof.push({ r: shaftR(y), y, c: CREAM });
    if (i < N) {
      prof.push({ r: shaftR(y) + 0.16, y: y + 0.02, c: CREAM, p: lit(w) }, { r: shaftR(y + 0.16) + 0.16, y: y + 0.18, c: i % 2 ? TURQ_D : TURQ, p: lit(1.5) });
      y += bh; prof.push({ r: shaftR(y - 0.16) + 0.16, y: y - 0.16, c: CREAM, p: lit(w) }, { r: shaftR(y) + 0.16, y, c: CREAM });
    }
  }
  lathe(g, F, 0, 0, prof);
  yield;
  // עמודוני פינה
  for (let k = 0; k < 8; k++) { const a = FACE8 + (k * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a), r0 = shaftR(8.1) + 0.02, r1 = shaftR(27.4) + 0.02; fbeam(g, F, [c * r0, s * r0, 8.1], [c * r1, s * r1, 27.6], 0.42, STONE2, lit(0.45)); }
  // חלונות צרים: אחד בכל קטע אבן, מתקדמים סביב המגדל כמו המדרגות שבפנים
  const ap = Math.cos(FACE8);
  zones.forEach(([a, b], i) => {
    for (const k of [i * 2 + 1, i * 2 + 4, i * 2 + 6]) {
      const W = F.turn(0, 0, (k * Math.PI) / 4), yb = a + (b - a) / 2 - 0.95, rr = shaftR(yb) * ap;
      fbox(g, W, rr - 0.12, 0, 0.5, 1.12, yb - 0.16, 0.16, CREAM, lit(0.6), { bottom: true });
      for (const e of [-1, 1]) fbox(g, W, rr - 0.1, e * 0.42, 0.34, 0.16, yb, 1.9, CREAM, lit(0.6), { noTop: true });
      fbox(g, W, rr - 0.1, 0, 0.42, 1.04, yb + 1.9, 0.2, CREAM, lit(0.6), { bottom: true });
      const P = (v, yy) => { const p = W.P(rr + 0.03, v); return [p[0], yy, p[1]]; }, n = W.P(1, 0), o = W.P(0, 0);
      face(g, P(-0.35, yb), P(0.35, yb), P(0.35, yb + 1.9), P(-0.35, yb + 1.9), [n[0] - o[0], 0, n[1] - o[1]], col('#5E4322'), lit(6));
    }
  });
  yield;
  // המרפסת: צוואר מתרחב, זיזים, משטח ומעקה
  lathe(g, F, 0, 0, [{ r: 3.5, y: 27.4, c: CREAM, p: lit(0.7) }, { r: 3.75, y: 27.6, c: STONE }, { r: 4.0, y: 28.4 }, { r: 5.5, y: 29.45, c: CREAM }, { r: 6.15, y: 29.45, c: COOL, p: LAMPP }, { r: 6.15, y: 29.6, c: TURQ, p: lit(1.3) }, { r: r.R, y: 29.62 }, { r: r.R, y: r.deck, c: col('#DCC9A2'), p: lit(0.25) }, { r: 0.4, y: r.deck }]);
  for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, c = Math.cos(a), s = Math.sin(a); fbeam(g, F, [c * 3.7, s * 3.7, 28.0], [c * 5.7, s * 5.7, 29.4], 0.32, STONE2, lit(0.6)); }
  yield;
  const RR = 6.2;
  for (let k = 0; k < 8; k++) {
    const a = FACE8 + (k * Math.PI) / 4, b = a + Math.PI / 4, A = [Math.cos(a) * RR, Math.sin(a) * RR], B = [Math.cos(b) * RR, Math.sin(b) * RR];
    for (let j = 0; j < 4; j++) { const t = j / 4, p = F.P(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t); g.box(p[0], r.deck, p[1], j ? 0.06 : 0.16, j ? 0.06 : 0.16, j ? 1.08 : 1.22, 0, j ? IRON : GOLD, lit(0.2)); }
    for (const [h, t, c] of [[0.35, 0.045, IRON], [0.7, 0.045, IRON], [1.1, 0.11, GOLD]]) fbeam(g, F, [...A, r.deck + h], [...B, r.deck + h], t, c, lit(0.25));
  }
  yield;
  // בית הפנס: בסיס עם פתח אל המרפסת (הדלת עצמה נעה — doorMeshes), מוטות נחושת — והעדשה בפנים נראית דרכם
  const T = TOP, ped = [{ r: 2.75, y: r.deck, c: CREAM, p: lit(0.5) }, { r: 2.75, y: r.deck + 0.95, c: TURQ, p: lit(1.1) }, { r: 2.85, y: r.deck + 0.95 }, { r: 2.85, y: r.deck + 1.12 }, { r: 0.6, y: r.deck + 1.12 }];
  lathe(g, T, 0, 0, ped, { a0: 1 / 8 });
  for (const e of [-1, 1]) { fbox(g, T, 2.5, e * 0.82, 0.24, 0.5, r.deck, 1.12, CREAM, lit(0.5)); fbox(g, T, 2.56, e * 0.6, 0.26, 0.14, r.deck, 2.2, TURQ, lit(0.9)); }
  fbox(g, T, 2.56, 0, 0.3, 1.36, r.deck + 2.2, 0.16, GOLD, lit(0.6), { bottom: true });
  fbox(g, T, 1.75, 0, 0.1, 1.1, r.deck, 2.1, col('#7A5A30'), lit(5)); // האור מחדר המדרגות
  for (let k = 0; k < 8; k++) {
    const a = FACE8 + (k * Math.PI) / 4, b = a + Math.PI / 4, c = Math.cos(a) * 2.62, s = Math.sin(a) * 2.62, c1 = Math.cos(b) * 2.62, s1 = Math.sin(b) * 2.62;
    fbeam(g, F, [c, s, r.deck + 1.1], [c, s, 34.1], 0.11, COPPER, lit(0.5));
    fbeam(g, F, [c, s, r.deck + 2.5], [c1, s1, r.deck + 2.5], 0.06, COPPER, lit(0.5));
  }
  lathe(g, F, 0, 0, [{ r: 0.5, y: r.deck + 1.1, c: IRON, p: lit(0.2) }, { r: 0.5, y: 31.7, c: col('#BFE3EE'), p: lit(2.2) }, { r: 1.05, y: 31.85, c: col('#E6F6FA') }, { r: 1.3, y: 32.4, c: col('#FFFFFF'), p: LAMPP }, { r: 1.3, y: 33.0, c: col('#E6F6FA'), p: lit(2.2) }, { r: 1.05, y: 33.55, c: col('#BFE3EE') }, { r: 0.4, y: 33.8 }, { r: 0.4, y: 34.1 }], { n: 10 });
  yield;
  // הכיפה: נחושת כחולה עם צלעות זהב
  const dome = [{ r: 2.6, y: 34.0, c: CREAM, p: lit(0.5) }, { r: 3.35, y: 34.0, c: GOLD }, { r: 3.35, y: 34.25, c: COPPER, p: lit(0.75) }];
  for (let k = 0; k <= 5; k++) { const a = (k / 5) * 1.45; dome.push({ r: 3.0 * Math.cos(a), y: 34.3 + 2.55 * Math.sin(a) }); }
  lathe(g, F, 0, 0, dome, { n: 16 });
  for (let k = 0; k < 8; k++) { const a = FACE8 + (k * Math.PI) / 4; let q = null; for (let j = 0; j <= 3; j++) { const e = (j / 3) * 1.4, rr = 3.04 * Math.cos(e), p = [Math.cos(a) * rr, Math.sin(a) * rr, 34.32 + 2.6 * Math.sin(e)]; if (q) fbeam(g, F, q, p, 0.1, GOLD, lit(0.6)); q = p; } }
  lathe(g, F, 0, 0, [{ r: 0.42, y: 36.7, c: GOLD, p: lit(0.8) }, { r: 0.3, y: 37.1 }, { r: 0.5, y: 37.45 }, { r: 0.1, y: 37.9 }, { r: 0.03, y: r.top }], { n: 6 });
  yield;
  // הכניסה: אכסדרה פתוחה עם גמלון טורקיז, ובפנים אור חם מחדר המדרגות (הכנפיים — doorMeshes)
  for (const e of [-1, 1]) { fbox(g, F, 6.95, e * 1.28, 3.1, 0.62, r.floor, 3.0, STONE, lit(0.5)); fbox(g, F, 8.35, e * 1.28, 0.62, 0.74, r.floor, 3.0, CREAM, lit(0.6), { noTop: true }); }
  fbox(g, F, 7.0, 0, 3.6, 3.7, r.floor + 3.0, 0.24, CREAM, lit(0.6), { bottom: true });
  fbox(g, F, 6.95, 0, 0.36, 2.0, r.floor + 2.42, 0.6, CREAM, lit(0.6), { bottom: true });
  { const yb = r.floor + 3.24, P = (u, v, y) => { const p = F.P(u, v); return [p[0], y, p[1]]; }, o = F.P(0, 0), nu = F.P(1, 0), nv = F.P(0, 1);
    for (const e of [-1, 1]) face(g, P(4.9, e * 1.95, yb), P(8.9, e * 1.95, yb), P(8.9, 0, yb + 1.2), P(4.9, 0, yb + 1.2), [(nv[0] - o[0]) * e, 1, (nv[1] - o[1]) * e], TURQ, lit(0.9));
    face3(g, P(8.82, -1.9, yb), P(8.82, 1.9, yb), P(8.82, 0, yb + 1.17), [nu[0] - o[0], 0, nu[1] - o[1]], CREAM, lit(0.6));
    face(g, P(6.68, -1, r.floor), P(6.68, 1, r.floor), P(6.68, 1, r.floor + 3), P(6.68, -1, r.floor + 3), [nu[0] - o[0], 0, nu[1] - o[1]], col('#7A5A30'), lit(5)); }
  for (const e of [-1, 1]) fbox(g, F, 8.74, e * 1.28, 0.2, 0.26, r.floor + 2.05, 0.4, WARM, LAMPP, { bottom: true });
  yield;
  // בפנים (רואים בזמן העלייה): קיר, מדרגות לולאה לאורך הקיר ונורות
  lathe(g, F, 0, 0, [{ r: 3.15, y: r.floor, c: col('#CDB88C'), p: lit(0.5) }, { r: 3.15, y: 12 }, { r: 3.1, y: 27.3 }], { inward: true });
  lathe(g, F, 0, 0, [{ r: 3.1, y: r.floor + 0.02, c: TURQ_D, p: lit(0.5) }, { r: 0.02, y: r.floor + 0.02 }]);
  const ST = 84, y1 = 27;
  for (let i = 0; i < ST; i++) {
    const a = (i / 24) * 2 * Math.PI, b = ((i + 1.08) / 24) * 2 * Math.PI, yy = r.floor + 0.3 + ((y1 - r.floor) * i) / ST;
    const Q = (t, q, h) => { const p = F.P(Math.cos(t) * q, Math.sin(t) * q); return [p[0], h, p[1]]; };
    const c = i % 2 ? CREAM : STONE2;
    face(g, Q(a, 1.75, yy), Q(b, 1.75, yy), Q(b, 3.1, yy), Q(a, 3.1, yy), DOWN, c, lit(0.5));
    { const p = F.P(0, 0), q = Q((a + b) / 2, 1.75, yy); face(g, Q(a, 1.75, yy), Q(b, 1.75, yy), Q(b, 1.75, yy + 0.3), Q(a, 1.75, yy + 0.3), [p[0] - q[0], 0, p[1] - q[2]], TURQ, lit(0.9)); }
    if (i % 7 === 3) { const q = F.P(Math.cos(a) * 2.95, Math.sin(a) * 2.95); g.box(q[0], yy + 2.1, q[1], 0.22, 0.22, 0.34, 0, WARM, [K.GLOW, 0, 3, 0], { bottom: true }); }
    if (i % 28 === 27) yield;
  }
}

function* buildYard(g) {
  const F = LF;
  // בית השומר: קירות אבן, גג רעפים כחול, ארובה, חלונות דולקים
  const H = F.turn(4, 17.2, -0.35), wall = col('#F2E4C6'), y = Y - 0.1, w = 7.4, d = 5, h = 2.95;
  fbox(g, H, 0, 0, w + 0.3, d + 0.3, y, 0.4, STONE2, lit(0.15));
  fbox(g, H, 0, 0, w, d, y + 0.3, h, wall, lit(0.28));
  const P = (u, v, yy) => { const p = H.P(u, v); return [p[0], yy, p[1]]; }, o = H.P(0, 0), nu = H.P(1, 0), nv = H.P(0, 1), yb = y + 0.3 + h, rh = 2.0, e = 0.55;
  const NU = (k) => [(nu[0] - o[0]) * k, 0, (nu[1] - o[1]) * k], NV = (k, up = 0) => [(nv[0] - o[0]) * k, up, (nv[1] - o[1]) * k];
  for (const k of [-1, 1]) {
    face(g, P(-w / 2 - e, k * (d / 2 + e), yb - 0.35), P(w / 2 + e, k * (d / 2 + e), yb - 0.35), P(w / 2 + e, 0, yb + rh), P(-w / 2 - e, 0, yb + rh), NV(k, 1), TURQ, [K.TILES, 3, 3, 0], [[0, 0], [w + 1, 0], [w + 1, 3.6], [0, 3.6]]);
    face(g, P(-w / 2 - e, k * (d / 2 + e), yb - 0.36), P(w / 2 + e, k * (d / 2 + e), yb - 0.36), P(w / 2 + e, 0, yb + rh - 0.08), P(-w / 2 - e, 0, yb + rh - 0.08), NV(-k, -1), CREAM, lit(0.1));
    face3(g, P(k * w / 2, -d / 2, yb), P(k * w / 2, d / 2, yb), P(k * w / 2, 0, yb + rh - 0.35), NU(k), wall, lit(0.28));
  }
  fbox(g, H, 1.9, -1.1, 0.8, 0.8, yb + 0.6, 2.0, STONE2, lit(0.15));
  for (const [u, v, a] of [[-2.2, -1, 0], [2.0, -1, 0], [-2.2, 1, 0], [2.0, 1, 0]]) {
    fbox(g, H, u, v * (d / 2 + 0.03), 1.4, 0.12, y + 1.25, 1.3, CREAM, lit(0.3), { bottom: true });
    fbox(g, H, u, v * (d / 2 + 0.08), 1.14, 0.1, y + 1.38, 1.04, col('#5E4A2E'), lit(6), { noTop: true });
    for (const k of [-1, 1]) fbox(g, H, u + k * 0.95, v * (d / 2 + 0.05), 0.46, 0.1, y + 1.25, 1.3, TURQ, lit(0.5)); void a;
  }
  fbox(g, H, 0, -d / 2 - 0.05, 1.05, 0.14, y + 0.3, 2.15, TURQ_D, lit(0.6));
  fbox(g, H, 0, -d / 2 - 0.7, 1.7, 1.3, y, 0.28, CREAM, lit(0.2));
  fbox(g, H, 0.95, -d / 2 - 0.14, 0.2, 0.2, y + 2.0, 0.34, WARM, LAMPP, { bottom: true });
  yield;
  // ספסלים מול הים, ועמודוני אור סביב הרחבה
  for (const a of [105, 145, 180, 215, 255]) { const t = (a * Math.PI) / 180; bench(g, F, Math.cos(t) * 14, Math.sin(t) * 14, t, Y, col('#B98A52')); }
  for (let k = 0; k < 12; k++) { const t = ((k + 0.5) / 12) * 2 * Math.PI; if (Math.cos(t) > 0.9) continue; const p = F.P(Math.cos(t) * 15.6, Math.sin(t) * 15.6); g.box(p[0], Y, p[1], 0.26, 0.26, 0.8, 0.4, IRON, lit(0.2), { noTop: true }); g.box(p[0], Y + 0.8, p[1], 0.3, 0.3, 0.2, 0.4, WARM, LAMPP); }
  yield;
  // שובר הגלים: סלעים לאורך קו המים, בשתי שורות
  const R = rngOf(5714), rc = [col('#8D8578'), col('#A39A8A'), col('#776F64'), col('#B5AA95')];
  for (let i = 0; i < 54; i++) {
    const t = ((52 + (256 * (i + R() * 0.7)) / 54) * Math.PI) / 180, rr = 33.2 + (i % 2) * 2.2 + R() * 1.2, sz = 1.05 + R() * 1.0;
    const c = F.P(5 + Math.cos(t) * rr, Math.sin(t) * rr), yb = -0.7 + R() * 0.25, cl = rc[i % 4], a0 = R() * 6, ring = [[], [], []];
    for (let k = 0; k < 5; k++) { const a = a0 + (k / 5) * 2 * Math.PI; [[1.05, 0], [1, 0.55], [0.55, 1.05]].forEach(([q, h], j) => { const s = sz * q * (0.8 + R() * 0.4); ring[j].push([c[0] + Math.cos(a) * s, yb + h * sz * (0.85 + R() * 0.3), c[1] + Math.sin(a) * s]); }); }
    const top = [c[0], yb + sz * 1.2, c[1]];
    for (let k = 0; k < 5; k++) { const m = (k + 1) % 5; for (let j = 0; j < 2; j++) { const q = ring[j][k]; face(g, q, ring[j][m], ring[j + 1][m], ring[j + 1][k], [(q[0] + ring[j][m][0]) / 2 - c[0], 0.3, (q[2] + ring[j][m][2]) / 2 - c[1]], mixCol(cl, [0, 0, 0], j ? 0 : 0.18), lit(0.04)); } face3(g, ring[2][k], ring[2][m], top, UP, mixCol(cl, [1, 1, 1], 0.1), lit(0.04)); }
    if (i % 12 === 11) yield;
  }
}

function* buildYardGround(g) {
  const F = LF, y = Y + 0.05, PV = [K.PAVERS, 0, 3, 0];
  // הרחבה: עיגול מרצפות, טבעת טורקיז וכוכב שמונה (שושנת רוחות)
  const ring = (r0, r1, yy, c, p) => { const n = 28; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, Q = (t, r) => { const q = F.P(Math.cos(t) * r, Math.sin(t) * r); return [q[0], yy, q[1]]; }; face(g, Q(a, r0), Q(b, r0), Q(b, r1), Q(a, r1), UP, c, p); } };
  ring(8, 16.6, y, col('#E2D3B4'), PV);
  ring(15.0, 15.45, y + 0.02, TURQ, [K.MARK, 0, 3, 0]);
  yield;
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, len = 13.8, Q = (t, r) => { const q = F.P(Math.cos(t) * r, Math.sin(t) * r); return [q[0], y + 0.02, q[1]]; }; face3(g, Q(a - 0.24, 9.6), Q(a, len), Q(a, 9.6), UP, k % 2 ? GOLD : TURQ, [K.MARK, 0, 3, 0]); face3(g, Q(a + 0.24, 9.6), Q(a, len), Q(a, 9.6), UP, k % 2 ? STONE2 : TURQ_D, [K.MARK, 0, 3, 0]); }
  // השביל לכביש, השביל לבית השומר והחניה
  flat(g, rect(F, 14.5, -4, 21, 4), y - 0.01, col('#E2D3B4'), PV);
  flat(g, rect(F, 3, 13, 5, 15.4), y - 0.01, col('#E2D3B4'), PV);
  flat(g, rect(F, 9.5, -19.5, 20.5, -9.2), y - 0.015, col('#5C5F61'), [K.ASPHALT, 0, 3, 0]);
  flat(g, rect(F, 16.2, -9.4, 20.5, -3.6), y - 0.018, col('#5C5F61'), [K.ASPHALT, 0, 3, 0]);
  for (let i = 0; i < 4; i++) flat(g, rect(F, 10.2 + i * 3, -19, 10.32 + i * 3, -14), y + 0.01, col('#EDEDE8'), [K.MARK, 0, 3, 0]);
}

/** הגרסה הקרובה: עבודות ל-near.js */
export function lightJobs(mats) {
  const [x, z] = LF.o;
  return [
    { name: 'light', x, z, r: 14, mat: mats.facade, shadow: true, vis: 620, fn: buildTower },
    { name: 'light-yard', x, z, r: 36, mat: mats.facade, shadow: true, vis: 420, fn: buildYard },
    { name: 'light-pave', x, z, r: 26, mat: mats.ground, vis: 420, fn: buildYardGround },
  ];
}

/** הצללית: מתומן עם הפסים, המרפסת, הפנס והכיפה — קצת בפנים מהגרסה המפורטת */
export function lightFar(g) {
  const F = LF, k = 0.4;
  const prof = [{ r: 5.5, y: Y - 0.3, c: STONE, p: lit(0.5) }, { r: 4.9, y: 7.6 }, { r: shaftR(8.1) - k, y: 8.1 }];
  const sh = (19.3 - 6.2) / 5;
  let y = 8.1;
  for (let i = 0; i < 4; i++) { y += sh; prof.push({ r: shaftR(y) - k, y, c: i % 2 ? TURQ_D : TURQ, p: lit(1.5) }); y += 1.55; prof.push({ r: shaftR(y) - k, y, c: STONE, p: lit(0.5) }); }
  prof.push({ r: 3.2, y: 27.5 }, { r: 4.9, y: 29.65, c: TURQ, p: lit(1.1) }, { r: 5.4, y: 29.75 }, { r: 5.4, y: 29.98, c: CREAM }, { r: 0.35, y: 29.98, skip: true });
  prof.splice(prof.length - 1, 1); prof.push({ r: 0.35, y: 29.98 });
  lathe(g, F, 0, 0, prof, { n: 6 });
  lathe(g, F, 0, 0, [{ r: 1.0, y: 31.9, c: col('#F2FAFF'), p: LAMPP }, { r: 1.0, y: 33.3 }], { n: 5 });
  lathe(g, F, 0, 0, [{ r: 2.9, y: 34.35, c: COPPER, p: lit(0.75) }, { r: 1.9, y: 36.1 }, { r: 0, y: 36.7 }], { n: 6 });
  fbox(g, F.turn(4, 17.2, -0.35), 0, 0, 7, 4.6, Y, 3, col('#F2E4C6'), lit(0.25), { topCol: TURQ });
}

/** ההתנגשויות (בעליית המשחק). מחזיר את מתג "למעלה": המעקה ובית הפנס קיימים רק כשהשחקן על המרפסת, והבסיס — רק כשהוא למטה */
export function lightColliders(env) {
  const [x, z] = LF.o, R = LIGHT, id = 'palm:light';
  const low = [[6.1, 2.6], [4.5, 4.5], [2.6, 6.1]].map(([a, b], i) => colAt(env, x, z, a, b, 0, R.H, id + i));
  for (const v of [-1.3, 1.3]) colLine(env, LF, [5.6, v], [8.6, v], 0.38, 0, 6, id + ':door' + v); // האכסדרה: שני קירות, והפתח ביניהם פנוי
  const H = LF.turn(4, 17.2, -0.35); for (const v of [-1.3, 1.3]) colLine(env, H, [-3.7, v], [3.7, v], 1.25, 0, 5.8, id + ':house' + v);
  // המשטח: עיגול סביב המגדל. w = ‎-1 — כבוי (מי שעומד למטה, ליד הבסיס, לא "קופץ" למעלה); addDeck רושם לפי הרוחב המלא
  const deck = { ax: x, az: z, bx: x, bz: z, ya: R.deck, yb: R.deck, w: R.R };
  env.addDeck(deck); deck.w = -1;
  env.addDeck({ ax: x, az: z, bx: x, bz: z, ya: R.floor, yb: R.floor, w: 8.9 });
  const high = [];
  const box = (px, pz, a, b) => { const q = { minX: px - a, maxX: px + a, minZ: pz - b, maxZ: pz + b, h: -40, y0: R.deck, y1: R.deck + 1.3, id: id + ':up' }; return env.addCollider(q) || q; };
  const lantern = [[2.5, 1.1], [1.9, 1.9], [1.1, 2.5]].map(([a, b]) => box(x, z, a, b));
  for (let k = 0; k < 8; k++) for (let j = 0; j < 7; j++) { const a = FACE8 + (k * Math.PI) / 4, b = a + Math.PI / 4, t = (j + 0.5) / 7, q = 6.16, p = LF.P((Math.cos(a) * (1 - t) + Math.cos(b) * t) * q, (Math.sin(a) * (1 - t) + Math.sin(b) * t) * q); high.push(box(p[0], p[1], 0.36, 0.36)); }
  // המצלמה (BVH): הבסיס, הצריח, המרפסת ובית הפנס
  const T = [], prism = (r, y0, y1) => { const P = Array.from({ length: 8 }, (_, k) => { const a = FACE8 + (k * Math.PI) / 4; return LF.P(Math.cos(a) * r, Math.sin(a) * r); }); for (let i = 0; i < 8; i++) { const a = P[i], b = P[(i + 1) % 8]; T.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]); } for (const y of [y0, y1]) for (let i = 1; i < 7; i++) T.push(P[0][0], y, P[0][1], P[i][0], y, P[i][1], P[i + 1][0], y, P[i + 1][1]); };
  prism(6.4, 2, 8); prism(4.4, 8, 29.4); prism(R.R, 29.5, R.deck - 0.02); prism(2.85, R.deck, 36);
  if (env.addColliderTris) env.addColliderTris(T, id);
  return {
    set(on) { deck.w = on ? R.R - 0.1 : -1; for (const b of low) { b.h = on ? 0.01 : R.H; b.y1 = b.h; } // לא 0: player ממלא 8 כשאין h; y1 — תיבות rail נמדדות לפי הגובה המוחלט
      for (const b of high) b.h = on ? 1.3 : -40; for (const b of lantern) b.h = on ? 5 : -40; },
  };
}

/** השלט הקטן מעל הדלת (אטלס השלטים של העיר) */
export function lightSign(env) {
  const b = env.signBoard; if (!b) return;
  const cell = signCell(b, 640, 160, 'פנס המפרץ', { bg: '#156C80', fg: '#FFF3D2', border: '#D9A441' });
  const p = LF.P(8.86, 0), h = LF.heading(1, 0);
  b.add(cell, new THREE.PlaneGeometry(2.2, 0.55), p[0], LIGHT.floor + 3.55, p[1], Math.PI - h, [0.12, 0.95]);
}
/** תא שלט: רקע, מסגרת וכיתוב אחד (ושורה קטנה) */
export function signCell(board, w, h, text, { bg = '#156C80', fg = '#FFF3D2', border = '#D9A441', sub = '', maxW = 768 } = {}) {
  return board.cell(w, h, (g) => {
    const k = h * 0.06;
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = border; g.lineWidth = k; g.strokeRect(k * 1.2, k * 1.2, w - k * 2.4, h - k * 2.4);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
    let s = h * (sub ? 0.5 : 0.62); const F = (z, b) => `${b} ${Math.round(z)}px "Heebo", "Assistant", "Arial Hebrew", Arial, sans-serif`;
    g.font = F(s, 800); while (g.measureText(text).width > w * 0.86 && s > 10) { s *= 0.94; g.font = F(s, 800); }
    g.fillText(text, w / 2, h * (sub ? 0.4 : 0.54));
    if (sub) { g.font = F(h * 0.2, 600); g.fillText(sub, w / 2, h * 0.78); }
  }, maxW);
}

// ---------- האלומה וההילה: רשת אחת, חומר אחד ----------
// שני חרוטים גב אל גב (aB: x — המרחק לאורך האלומה 0..1, y — 1 בקודקודי ההילה) ומרובע שפונה תמיד למצלמה.
// בלי ערפל ובלי מישור רחוק: ב-low טווח הראייה 1000 מ', והאלומה צריכה להיראות מכל המפרץ (כמו farMaterial ב-far.js).
const BEAM = { len: 430, r0: 0.9, r1: 17 };
function beamMesh() {
  const P = [], N = [], B = [], seg = 24, cuts = [0, 0.08, 0.3, 1];
  const nl = Math.hypot(BEAM.len, BEAM.r1 - BEAM.r0), nr = BEAM.len / nl, nx = -(BEAM.r1 - BEAM.r0) / nl;
  for (const d of [1, -1]) for (let i = 0; i < seg; i++) for (let j = 0; j + 1 < cuts.length; j++) {
    const v = (k, t) => { const a = (k / seg) * 2 * Math.PI, r = BEAM.r0 + (BEAM.r1 - BEAM.r0) * t; P.push(d * (1.2 + BEAM.len * t), Math.cos(a) * r, Math.sin(a) * r); N.push(d * nx, Math.cos(a) * nr, Math.sin(a) * nr); B.push(t, 0); };
    const a = [i, cuts[j]], b = [i + 1, cuts[j]], c = [i + 1, cuts[j + 1]], e = [i, cuts[j + 1]];
    for (const q of [a, b, c, a, c, e]) v(q[0], q[1]);
  }
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { P.push(x, y, 0); N.push(0, 0, 1); B.push(0, 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('aB', new THREE.Float32BufferAttribute(B, 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), BEAM.len + 20);
  const mat = new THREE.ShaderMaterial({
    name: 'city-island-beam', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uNight: U.uNight, uCol: { value: new THREE.Color(0xdcebff) }, uBeam: { value: 0.72 }, uHalo: { value: new THREE.Vector2(8, 1) } },
    vertexShader: `attribute vec2 aB; uniform vec2 uHalo; varying vec3 vN; varying vec3 vV; varying vec2 vB; varying vec2 vQ;
      void main() {
        vec4 mv; vB = aB; vQ = position.xy;
        if ( aB.y > 0.5 ) { mv = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); float d = length( mv.xyz ); mv.xyz *= ( d - min( 5.0, d * 0.5 ) ) / d; mv.xy += position.xy * uHalo.x; vN = vec3( 0.0, 0.0, 1.0 ); }
        else { mv = modelViewMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); }
        vV = - mv.xyz;
        gl_Position = projectionMatrix * mv;
        #ifdef USE_REVERSED_DEPTH_BUFFER
          gl_Position.z = max( gl_Position.z, gl_Position.w * 1e-7 );
        #else
          gl_Position.z = min( gl_Position.z, gl_Position.w * 0.999999 );
        #endif
      }`,
    fragmentShader: `uniform float uNight; uniform vec3 uCol; uniform float uBeam; uniform vec2 uHalo; varying vec3 vN; varying vec3 vV; varying vec2 vB; varying vec2 vQ;
      void main() {
        float a;
        if ( vB.y > 0.5 ) { float r = length( vQ ); if ( r > 1.0 ) discard; float e = 1.0 - r; a = ( 0.42 * e * e + 0.9 * pow( e, 7.0 ) ) * uHalo.y; }
        else { float d = length( vV ), f = abs( dot( normalize( vN ), vV / d ) ); a = uBeam * pow( f, 1.8 ) * pow( 1.0 - vB.x, 1.35 ) * smoothstep( 1.0, 14.0, d ); }
        gl_FragColor = vec4( uCol, clamp( a, 0.0, 1.0 ) * uNight );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.name = 'city-island-beam'; m.castShadow = m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; m.renderOrder = 5;
  m.position.set(LF.o[0], LIGHT.lamp, LF.o[1]);
  m.visible = false; // ביום; renderer.compile מקמפל גם רשתות מוסתרות — השיידר מוכן במסך הטעינה
  return m;
}

// ---------- הדלתות: כנפיים שנפתחות לבד כשמתקרבים (חומר החזיתות הקיים) ----------
function doorMeshes(mats) {
  const leaf = (w, h) => { const g = new Geo(256); g.box(w / 2, 0, 0, w, 0.08, h, 0, TURQ_D, lit(0.9), { bottom: true }); for (const y of [0.18, h * 0.55]) g.box(w / 2, y, 0, w * 0.7, 0.13, h * 0.32, 0, TURQ, lit(1), { bottom: true }); g.box(w - 0.1, h * 0.47, 0, 0.07, 0.24, 0.12, 0, GOLD, lit(0.8), { bottom: true }); return g.build(); };
  const mk = (F, u, v, y, w, h, sd) => {
    const m = new THREE.Mesh(leaf(w, h), mats.facade), p = F.P(u, v), base = -F.ang(0, -sd);
    m.name = 'city-island-light-door'; m.position.set(p[0], y, p[1]); m.castShadow = false; m.receiveShadow = false; m.userData.tcShadowSet = true; m.visible = false;
    // הכנף נפתחת פנימה (אל ‎-u): הסימן נבדק מול הכיוון עצמו, כי המסגרת של האי משוקפת
    const inn = F.ang(-1, 0), da = Math.atan2(Math.sin(inn - F.ang(0, -sd)), Math.cos(inn - F.ang(0, -sd)));
    m.userData.set = (k) => { m.rotation.y = base - Math.sign(da) * 1.45 * k; };
    m.userData.set(0);
    return m;
  };
  const R = LIGHT;
  return { down: [mk(LF, 6.95, 0.95, R.floor, 0.94, 2.42, 1), mk(LF, 6.95, -0.95, R.floor, 0.94, 2.42, -1)], up: [mk(TOP, 2.6, 0.53, R.deck, 1.05, 2.18, 1)] };
}

// ---------- הבקר ----------
const anyKey = (inp) => { for (const a in ACTIONS) if (inp.pressed(a)) return true; return false; }; // ACTIONS — רק בזמן ריצה (הקובץ נטען לפני core/input בחלוקה לקבצים)
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const STAIRS = 1.4, OUT = 1.6, DOWN_T = 1.7, STEP = 1.2, SPIN = 0.62; // עלייה 3 שנ', ירידה 1.7; אחרי המעבר — 1.2 מ' מעבר לסף

export function createLight({ ctx, sw, mats }) {
  const mesh = beamMesh(), R = LIGHT, [cx, cz] = LF.o, doors = doorMeshes(mats);
  const S = { mode: 'idle', t: 0, up: false, on: false, angle: 0, near: false, climbs: 0, tk: 0 };
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const cam = (p) => call('render', 'setCameraOverride', p);
  const spot = (F, u) => { const p = F.P(u, 0); return { x: p[0], z: p[1], h: F.heading(1, 0) }; };
  const land = spot(TOP, R.upU + STEP), foot = spot(LF, R.doorU + STEP);
  const setUp = (v) => { S.up = v; sw.set(v); };
  const place = (up) => { setUp(up); const q = up ? land : foot; call('player', 'teleport', q.x, q.z, q.h); };
  const release = () => { S.mode = 'idle'; S.t = 0; call('player', 'setHidden', false); call('player', 'setControlEnabled', true); cam(null); };
  function start(mode) {
    if (S.mode !== 'idle' || call('player', 'mode') !== 'foot' || (mode === 'climb') === S.up) return false;
    S.mode = mode; S.t = 0;
    call('player', 'setControlEnabled', false); call('player', 'setHidden', true);
    return true;
  }
  function finish() {
    const up = S.mode === 'climb';
    place(up); release();
    ctx.emit(up ? 'baylight:up' : 'baylight:down', {});
    if (up && !S.climbs++) call('ui', 'toast', 'פנס המפרץ — כל העיר והמפרץ לרגליך', { kind: 'info', icon: 'lighthouse', ms: 3400 });
  }
  const out = (F) => { const p = F.P(1, 0); return [p[0] - F.o[0], p[1] - F.o[1]]; };
  const D = {
    down: walkDoor(ctx, { id: 'baylight', name: PALM.lightName, at: LF.P(R.doorU, 0), out: out(LF), halfW: 0.95, y: R.floor, side: 'enter', go: () => start('climb') }),
    up: walkDoor(ctx, { id: 'baylight-top', name: PALM.lightName, at: TOP.P(R.upU, 0), out: out(TOP), halfW: 0.8, y: R.deck, side: 'enter', go: () => start('descend') }),
  };
  // המצלמה: בתוך המגדל, מבט במעלה מדרגות הלולאה → בחוץ, עולה בקשת אל המרפסת
  const _p = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 62 };
  const at = (F, u, v, y, lu, lv, ly, fov) => { const a = F.P(u, v), b = F.P(lu, lv); _p.x = a[0]; _p.y = y; _p.z = a[1]; _p.lx = b[0]; _p.ly = ly; _p.lz = b[1]; _p.fov = fov; return _p; };
  const orbit = (k) => { const a = 1.7 * (1 - k) + 0.3, q = 24 - 12 * k; return at(TOP, Math.cos(a) * q, Math.sin(a) * q, 13 + 21.5 * k, 3.2 * k, 0, 12 + 19.6 * k, 60); };
  function camera(t) {
    if (S.mode === 'descend') return orbit(1 - smooth(0, DOWN_T, t));
    if (t < STAIRS) { const k = t / STAIRS, a = k * 1.5; return at(LF, Math.cos(a) * 0.5, Math.sin(a) * 0.5, R.floor + 1.5 + k * 8, Math.cos(a + 0.5) * 2.4, Math.sin(a + 0.5) * 2.4, R.floor + 8.5 + k * 8, 74); }
    return orbit(smooth(STAIRS, STAIRS + OUT, t));
  }
  const _pos = {};
  return {
    mesh, doors: [...doors.down, ...doors.up],
    step(dt) {
      if (S.mode !== 'idle') {
        S.t += dt;
        if (S.t >= (S.mode === 'climb' ? STAIRS + OUT : DOWN_T) || (S.t > 0.35 && anyKey(ctx.input))) finish();
        return;
      }
      if (!S.near && !S.up && S.tk++ % 10) return; // רחוק — בודקים מרחק 6 פעמים בשנייה
      const p = call('player', 'positionInto', _pos) || call('player', 'position'); if (!p) return;
      const d = Math.hypot(p.x - cx, p.z - cz);
      S.near = d < 60;
      if (S.up && d > R.R + 2) setUp(false); // קפיצה במפה, טעינה
      if (!S.near) return;
      p.foot = call('player', 'mode') !== 'drive';
      if (S.up) D.up.step(dt, p); else D.down.step(dt, p);
    },
    frame(night, t, cp, lit = true) { // lit — רק אחרי שהמגדלור הישן נדלק בסוף הסיפור
      S.on = lit && night > 0.02; S.angle = (t * SPIN) % (Math.PI * 2);
      const dx = cp.x - cx, dy = cp.y - R.lamp, dz = cp.z - cz, d = Math.hypot(dx, dy, dz) || 1;
      mesh.visible = S.on && d < 4200 && !(cp.x > 1010 && cp.y < 30 && d > 700); // בתוך העיר בגובה הרחוב הבניינים מסתירים (כמו הצללית ב-index.js)
      if (mesh.visible) {
        mesh.rotation.y = -S.angle; // ציר האלומה בעולם: (cos angle, 0, sin angle)
        const al = Math.abs(dx * Math.cos(S.angle) + dz * Math.sin(S.angle)) / d; // כשהאלומה פונה אלינו — הבזק
        const h = mesh.material.uniforms.uHalo.value; h.x = 7 + d * 0.022; h.y = 0.62 + 1.1 * Math.pow(al, 60);
      }
      for (const m of doors.down) { m.visible = d < 220; m.userData.set(D.down.amount); }
      for (const m of doors.up) { m.visible = d < 120; m.userData.set(D.up.amount); }
      if (S.mode !== 'idle') cam(camera(S.t));
    },
    reset() { if (S.mode !== 'idle') release(); if (S.up) setUp(false); },
    api: {
      get on() { return S.on; }, get angle() { return S.angle; }, x: cx, y: R.lamp, z: cz, get up() { return S.up; }, get mode() { return S.mode; }, get climbs() { return S.climbs; },
      get open() { return S.up ? D.up.amount : D.down.amount; }, deckY: R.deck,
      // הדלתות: הסף והכיוון החוצה (לבדיקות ולמשימות)
      door: { x: LF.P(R.doorU, 0)[0], z: LF.P(R.doorU, 0)[1], heading: foot.h }, topDoor: { x: TOP.P(R.upU, 0)[0], z: TOP.P(R.upU, 0)[1], heading: land.h },
      climb: () => start('climb'), descend: () => start('descend'),
      // דלת הכניסה למטה (למפה — "לאן נוסעים?")
      door: () => { const p = LF.P(R.doorU, 0), o = out(LF), n = Math.hypot(o[0], o[1]) || 1; return { x: p[0], z: p[1], nx: o[0] / n, nz: o[1] / n, name: PALM.lightName }; },
    },
  };
}
