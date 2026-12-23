// הרחבה המערבית של אי הדקל: מסלול הנחיתה של קפיצת הפעלולים (ramp.js), ובסופו מרפסת תצפית אל השקיעה — ריצוף, ערוגות, ספסלים,
// פרגולה ומעקה אבן נמוך. מסגרת מקומית: u — קדימה מתחילת הרמפה, l — ימינה. הדקלים: shared/palm.js (palmPlan).
import { col, mixCol } from '../geo.js';
import { K } from '../materials.js';
import { PALM, PALM_RAMP as R, palmDist } from '../../../shared/palm.js';

const fx = Math.sin(R.heading), fz = -Math.cos(R.heading), nx = -fz, nz = fx, ANG = Math.atan2(fz, fx);
const at = (u, l, y) => [R.x + fx * u + nx * l, y, R.z + fz * u + nz * l];
const Y = PALM.Y;
const up = (g, a, b, c, d, cc, par) => { const ux = c[0] - a[0], uz = c[2] - a[2], wx = d[0] - b[0], wz = d[2] - b[2]; if (uz * wx - ux * wz >= 0) g.quadAuto(a, b, c, d, cc, par); else g.quadAuto(a, d, c, b, cc, par); };
const rect = (g, u0, u1, l0, l1, y, cc, par) => up(g, at(u0, l0, y), at(u1, l0, y), at(u1, l1, y), at(u0, l1, y), cc, par);
const VIEW = { u: 78, r: 13 }; // מרפסת התצפית שבסוף המסלול

/** הריצוף (mats.ground) */
export function westGround(g) {
  const PV = [K.PAVERS, 0, 3, 0], AS = [K.ASPHALT, 0, 3, 0], MK = [K.MARK, 0, 3, 0];
  const sand = col('#D8C7A4'), warm = col('#C9A87E'), asph = col('#43464A'), white = col('#EDEDE6'), yel = col('#F2C230'), red = col('#C8382B');
  for (let u = R.len + 0.4; u < 66; u += 8) { const e = Math.min(66, u + 8); rect(g, u, e, -7.4, 7.4, Y + 0.04, sand, PV); rect(g, u, e, -5, 5, Y + 0.075, asph, AS); }
  // שפת מסלול אדום־לבן, וחצים צהובים בכיוון הנחיתה
  for (let u = R.len + 0.4, i = 0; u < 65.4; u += 2, i++) for (const sd of [-1, 1]) rect(g, u, Math.min(66, u + 2), sd * 4.55, sd * 5, Y + 0.1, i % 2 ? red : white, MK);
  for (const u of [16, 26, 36, 46, 56]) for (const sd of [-1, 1]) up(g, at(u, sd * 2.8, Y + 0.1), at(u + 1.3, sd * 2.8, Y + 0.1), at(u + 4.1, 0, Y + 0.1), at(u + 2.8, 0, Y + 0.1), yel, MK);
  // המרפסת העגולה: טבעות ריצוף
  const ring = (r0, r1, c, y) => { const n = 32; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, P = (t, r) => at(VIEW.u + Math.cos(t) * r, Math.sin(t) * r, y); if (r0 > 0) up(g, P(a, r0), P(a, r1), P(b, r1), P(b, r0), c, PV); else { const o = at(VIEW.u, 0, y), p = P(a, r1), q = P(b, r1); if ((p[2] - o[2]) * (q[0] - o[0]) - (p[0] - o[0]) * (q[2] - o[2]) >= 0) g.triAuto(o, p, q, c, PV); else g.triAuto(o, q, p, c, PV); } } };
  ring(0, 3.2, warm, Y + 0.09); ring(3.2, 9.6, sand, Y + 0.08); ring(9.6, VIEW.r, warm, Y + 0.09);
}

/** העצמים (mats.facade) */
export function* westProps(g) {
  const P = (w = 0) => [K.PLAIN, 0, 3, w];
  const stone = col('#D9C9A8'), stoneD = col('#B79F78'), wood = col('#8A5A34'), teal = col('#1F8E96'), amb = col('#FFC98A'), leaf = col('#4F8F3E'), soil = col('#6B4A32');
  const FL = ['#E0457B', '#F2B632', '#F4F0E8', '#D95A2B', '#9A5BC4'].map((c) => col(c));
  // מעקה אבן נמוך סביב המרפסת (פתוח אל המסלול), עם עמודונים ופנסים
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const a = -2.35 + (4.7 * i) / n, c = at(VIEW.u + Math.cos(a) * VIEW.r, Math.sin(a) * VIEW.r, Y);
    g.box(c[0], Y, c[2], 0.42, 0.42, 0.95, ANG + a, stone, P(0.25), { topCol: stoneD });
    if (i % 4 === 1) { g.cyl(c[0], Y + 0.95, c[2], 0.05, 0.05, 0.35, 5, stoneD, P()); g.cyl(c[0], Y + 1.3, c[2], 0.16, 0.2, 0.28, 6, amb, [K.LAMP, 0, 3, 0]); }
    if (i < n) { const b = -2.35 + (4.7 * (i + 1)) / n, d = at(VIEW.u + Math.cos(b) * VIEW.r, Math.sin(b) * VIEW.r, Y); g.beam(c[0], Y + 0.78, c[2], d[0], Y + 0.78, d[2], 0.24, stone, P(0.2)); g.beam(c[0], Y + 0.3, c[2], d[0], Y + 0.3, d[2], 0.16, stoneD, P(0.12)); }
  }
  yield;
  // ספסלים שמביטים החוצה, אל הים
  for (const a of [-1.5, -0.9, -0.3, 0.3, 0.9, 1.5]) {
    const c = at(VIEW.u + Math.cos(a) * 10.4, Math.sin(a) * 10.4, Y), t = ANG + a, bx = Math.cos(t), bz = Math.sin(t);
    g.box(c[0], Y + 0.42, c[2], 0.5, 2.1, 0.08, t, wood, P());
    g.box(c[0] - bx * 0.27, Y + 0.5, c[2] - bz * 0.27, 0.07, 2.1, 0.48, t, wood, P());
    for (const s of [-0.8, 0.8]) g.box(c[0] - bz * s, Y, c[2] + bx * s, 0.44, 0.1, 0.42, t, teal, P());
  }
  yield;
  // פרגולה במרכז: ארבעה עמודי אבן, קורות עץ ופנס תלוי
  const c4 = [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]];
  for (const [u, l] of c4) { const c = at(VIEW.u + u, l, 0); g.box(c[0], Y, c[2], 0.5, 0.5, 2.9, ANG, stone, P(0.35)); }
  for (const s of [-2.4, 2.4]) { const c = at(VIEW.u, s, 0); g.box(c[0], Y + 2.9, c[2], 6.2, 0.26, 0.3, ANG, wood, P(0.1)); }
  for (let u = -2.8; u <= 2.81; u += 0.7) { const c = at(VIEW.u + u, 0, 0); g.box(c[0], Y + 3.2, c[2], 0.14, 6, 0.2, ANG, wood, P(0.1)); }
  { const c = at(VIEW.u, 0, 0); g.cyl(c[0], Y + 2.3, c[2], 0.22, 0.28, 0.42, 6, amb, [K.LAMP, 0, 3, 0]); g.beam(c[0], Y + 2.7, c[2], c[0], Y + 3.2, c[2], 0.04, teal, P()); }
  yield;
  // ערוגות פרחים משני צדי המסלול: שפת אבן, אדמה, ושיחים צבעוניים מעוגלים
  let k = 0;
  for (const u of [15, 27, 39, 51]) for (const sd of [-1, 1]) {
    const l = sd * 13.2, c = at(u + 3, l, 0);
    if (palmDist(c[0], c[2]) < 10.5) continue;
    g.box(c[0], Y - 0.05, c[2], 7.4, 2.6, 0.42, ANG, stone, P(0.12), { topCol: soil });
    for (let j = 0; j < 7; j++) { const q = at(u + 0.2 + j * 0.93, l + (j % 2 ? 0.45 : -0.45), 0), f = FL[(k + (j >> 1)) % FL.length], r = 0.52 + 0.1 * (j % 3); g.cyl(q[0], Y + 0.32, q[2], r * 0.75, r, 0.3, 7, leaf, P(), { noTop: true }); g.cyl(q[0], Y + 0.62, q[2], r, r * 0.35, 0.34, 7, f, P(0.12), { topCol: mixCol(f, [1, 1, 1], 0.25) }); }
    k++;
    yield;
  }
}

/** דפנות הרמפה עוצרות רכב שמגיע מהצד (קופסאות קטנות, מזהה לכל אחת) */
export function rampSides(env) {
  for (const sd of [-1, 1]) for (let u = 0.8; u < R.len; u += 0.8) {
    const c = at(u, sd * (R.wid / 2 + 0.12), 0), h = (R.rise * u) / R.len;
    if (h < 0.35) continue;
    const p = at(u - 0.4, sd * (R.wid / 2 + 0.12), 0), q = at(u + 0.4, sd * (R.wid / 2 + 0.12), 0); // קו הדופן לרכבים (vehicles/railPoly)
    env.addCollider({ minX: c[0] - 0.4, maxX: c[0] + 0.4, minZ: c[2] - 0.4, maxZ: c[2] + 0.4, h: h - 0.2, y0: Y - 0.4, y1: Y + h - 0.2, rail: true, id: `palmramp:${sd}:${u.toFixed(1)}`,
      seg: [p[0], p[2], q[0], q[2], 0.12, (R.rise * (u - 0.8)) / R.len < 0.35 ? 1 : 0, u + 0.8 >= R.len ? 1 : 0] });
  }
  // המעקה של מרפסת התצפית ועמודי הפרגולה: עוצרים גם רכב וגם הולך רגל
  const box = (c, r, h, id) => env.addCollider({ minX: c[0] - r, maxX: c[0] + r, minZ: c[2] - r, maxZ: c[2] + r, h, y0: Y - 0.3, y1: Y + h, rail: true, id });
  for (let i = 0; i <= 64; i++) { const a = -2.35 + (4.7 * i) / 64; box(at(VIEW.u + Math.cos(a) * VIEW.r, Math.sin(a) * VIEW.r, Y), 0.5, 1.05, 'palmview:' + i); }
  for (const [u, l] of [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]]) box(at(VIEW.u + u, l, Y), 0.3, 2.9, `palmview:p${u}:${l}`);
}
