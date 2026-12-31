// התא האחורי של האמבולנסים (r8-doors): ספסל צד בגובה הישיבה, ארון ציוד, ומנורת תקרה זוהרת. הדפנות, הרצפה והמחיצה שמאחורי הנהג —
// של mesh_trunk.js, בגוון בהיר. רק ברמה הקרובה, באותן רשתות; נראה רק כשהדלתות פתוחות. האמצע פנוי לאלונקה (x מ-‎-0.13 עד 0.49, jobs/ambulance.js).
// g: 900 — קוד 9 של חומר הפרטים (materials.js): מואר בלילה כשהתא פתוח, בלי מקור אור בסצנה.
import { lin } from './geo.js';

export { isAmbulance } from './trunk_plan.js';
const m = (c, r = 0.6, k = 0) => ({ c: lin(c), mr: [k, r], g: 900 });
export const AMB_WALL = m('#c9d0d3', 0.55), AMB_FLOOR = m('#7b858b', 0.8);
const SEAT = m('#2f5f86', 0.62), BASE = m('#dfe4e6', 0.5), DOORS = m('#eef1f2', 0.4), GAP = m('#59636a', 0.8), GRIP = m('#3a4248', 0.4), BAG = m('#d8542a', 0.7), RAIL = m('#c2c8cc', 0.3, 0.6);
const LAMP = { c: [1, 1, 1], mr: [0, 0.4] };
export const BENCH = { x: -0.42, h: 0.37 }; // הקצה הפנימי, וגובה הכרית מעל הרצפה

/** face, z, edgeX — הכלים של finishTrunk; q — trunkPlan; dW המחיצה, inn סוף הרצפה, fl הרצפה, top התקרה (d מהחרטום) */
export function ambulanceBay({ face, D, lights, q, dW, inn, fl, top, z, edgeX }) {
  // תיבה בלי הפאות שלא רואים: s — הצד שפונה לאמצע (1 = ‎+x), d0 < d1, הקצה האחורי והעליון
  const block = (x0, x1, y0, y1, d0, d1, s, a, front = false, under = false) => {
    const X = s > 0 ? x1 : x0;
    face(D, [X, y0, z(d0)], [X, y0, z(d1)], [X, y1, z(d1)], [X, y1, z(d0)], a, [s, 0, 0]);
    face(D, [x0, y1, z(d0)], [x1, y1, z(d0)], [x1, y1, z(d1)], [x0, y1, z(d1)], a, [0, 1, 0]);
    face(D, [x0, y0, z(d1)], [x1, y0, z(d1)], [x1, y1, z(d1)], [x0, y1, z(d1)], a, [0, 0, 1], 0, 0.9);
    if (front) face(D, [x0, y0, z(d0)], [x1, y0, z(d0)], [x1, y1, z(d0)], [x0, y1, z(d0)], a, [0, 0, -1], 0, 0.8);
    if (under) face(D, [x0, y0, z(d0)], [x1, y0, z(d0)], [x1, y0, z(d1)], [x0, y0, z(d1)], a, [0, -1, 0], 0, 0.6);
  };
  const xw = q.xb - 0.004, b0 = Math.max(dW + 0.04, q.L - 2.45), b1 = q.L - 0.72, ys = fl + BENCH.h, n = 3;
  // ---------- הספסל: ארגז, שלוש כריות, ומשענת על הדופן ----------
  block(-xw, BENCH.x - 0.24, fl, ys - 0.09, b0, b1, 1, BASE); // נסוג מתחת למושב: מקום לשוקיים
  for (let i = 0; i < n; i++) {
    const a = b0 + ((b1 - b0) * i) / n + 0.008, b = b0 + ((b1 - b0) * (i + 1)) / n - 0.008, y0 = ys + 0.14, y1 = ys + 0.52, xa = edgeX(q, y0) - 0.004, xc = edgeX(q, y1) - 0.004, t = 0.07;
    block(-xw, BENCH.x, ys - 0.09, ys, a, b, 1, SEAT, true, true);
    face(D, [-xa + t, y0, z(a)], [-xa + t, y0, z(b)], [-xc + t, y1, z(b)], [-xc + t, y1, z(a)], SEAT, [1, 0, 0]);
    face(D, [-xa, y0, z(b)], [-xa + t, y0, z(b)], [-xc + t, y1, z(b)], [-xc, y1, z(b)], SEAT, [0, 0, 1], 0, 0.85);
    face(D, [-xc, y1, z(a)], [-xc + t, y1, z(a)], [-xc + t, y1, z(b)], [-xc, y1, z(b)], SEAT, [0, 1, 0]);
  }
  // ---------- ארון הציוד: מהמחיצה אחורה, שתי מגירות ודלת מעליהן ----------
  const c0 = dW + 0.01, c1 = Math.min(c0 + 1.05, q.L - 1.15), xc = 0.64, yc = Math.min(fl + 1.32, top - 0.3), ym = fl + (yc - fl) * 0.52, nx = xc - 0.012;
  const xTop = Math.max(xc + 0.12, edgeX(q, yc) - 0.004);
  face(D, [xc, fl, z(c0)], [xc, fl, z(c1)], [xc, yc, z(c1)], [xc, yc, z(c0)], GAP, [-1, 0, 0]);
  face(D, [xc, yc, z(c0)], [xTop, yc, z(c0)], [xTop, yc, z(c1)], [xc, yc, z(c1)], BASE, [0, 1, 0]);
  { const yk = Math.min(yc, q.slant ? q.slant.y : yc); face(D, [xc, fl, z(c1)], [xw, fl, z(c1)], [xw, yk, z(c1)], [xc, yk, z(c1)], BASE, [0, 0, 1], 0, 0.95); if (yc > yk + 0.01) face(D, [xc, yk, z(c1)], [xw, yk, z(c1)], [xTop, yc, z(c1)], [xc, yc, z(c1)], BASE, [0, 0, 1], 0, 0.95); }
  for (const [y0, y1] of [[fl + 0.05, fl + 0.33], [fl + 0.35, ym - 0.012], [ym + 0.012, yc - 0.02]]) { // חריצים לרוחב בלבד
    const a = c0 + 0.014, b = c1 - 0.014, g = (a + b) / 2, yg = y0 > ym ? y0 + 0.08 : y1 - 0.07;
    face(D, [nx, y0, z(a)], [nx, y0, z(b)], [nx, y1, z(b)], [nx, y1, z(a)], DOORS, [-1, 0, 0]);
    block(nx - 0.022, nx, yg - 0.012, yg + 0.012, g - 0.14, g + 0.14, -1, GRIP);
  }
  // תיק ציוד על בית הגלגל / הרצפה, מאחורי הארון, ומוט אחיזה בתקרה
  { const d0 = c1 + 0.1, d1 = Math.min(d0 + 0.42, inn - 0.12), H = q.hump, on = H && H.x < q.xb - 0.05 && d0 > H.d0 && d1 < H.d1, y = on ? H.y : fl, x0 = on ? Math.max(H.x + 0.01, xc) : xc + 0.06; if (d1 > d0 + 0.2) { block(x0, xw - 0.02, y, y + 0.27, d0, d1, -1, BAG, true); face(D, [x0 - 0.004, y + 0.16, z(d0)], [x0 - 0.004, y + 0.16, z(d1)], [x0 - 0.004, y + 0.185, z(d1)], [x0 - 0.004, y + 0.185, z(d0)], DOORS, [-1, 0, 0]); } }
  block(-0.33, -0.3, top - 0.1, top - 0.07, b0, b1, 1, RAIL, false, true);
  // ---------- מנורת התקרה: מסגרת, ופנל זוהר (קבוצה 12 של חומר הפנסים) ----------
  const l1 = q.d0 - 0.35, l0 = Math.max(dW + 0.25, l1 - 1.5), yl = top - 0.035;
  block(-0.13, 0.13, yl, top - 0.002, l0, l1, 1, BASE, true, true);
  face(D, [-0.13, yl, z(l0)], [-0.13, yl, z(l1)], [-0.13, top, z(l1)], [-0.13, top, z(l0)], BASE, [-1, 0, 0]);
  face(lights, [-0.105, yl - 0.004, z(l0 + 0.03)], [0.105, yl - 0.004, z(l0 + 0.03)], [0.105, yl - 0.004, z(l1 - 0.03)], [-0.105, yl - 0.004, z(l1 - 0.03)], LAMP, [0, -1, 0], 12);
}
