// "מבצר הצוק" (r4-fortress) — הפריסה המשותפת, בלי three: רמה שטוחה עם צוקים על הרכס שמצפון־מזרח לתחנה העליונה של הרכבל.
// הקרקע של המשחק לא משתנה: הצוק הוא גאומטריה שעומדת עליה, ולכן יש בתוכו מקום לבור מים שיורדים אליו.
// מסגרת מקומית: a — לאורך הרמה אל החרטום (דרום־מערב, אל העיר והים), b — ימינה כשמסתכלים אל העיר (צפון־מערב).
// מי שמשתמש: city/fortress (ציור), player (volumes), world (מקומות, שטח בלי עצים), הבדיקות.
import { heightAt } from './terrain.js';
import { createVolume } from './volumes.js';

const L0 = Math.hypot(0.78, 0.6258);
export const FORT = { id: 'fortress', name: 'מבצר הצוק', x: 3530, z: 372, ax: -0.78 / L0, az: 0.6258 / L0, top: 210 };
const F = FORT, Y0 = F.top;
export const fortFrame = { x: F.x, z: F.z, ax: F.ax, az: F.az };
export const fortW = (a, b) => [F.x + F.ax * a - F.az * b, F.z + F.az * a + F.ax * b];
export const fortL = (x, z) => [(x - F.x) * F.ax + (z - F.z) * F.az, -(x - F.x) * F.az + (z - F.z) * F.ax];
export const groundAt = (a, b) => { const p = fortW(a, b); return heightAt(p[0], p[1]); };

// שפת הרמה (נגד כיוון השעון במישור a,b)
export const RIM = [[-78, -14], [-66, -29], [-44, -37], [-16, -41], [10, -39.5], [18, -39.5], [38, -33], [54, -24], [62, -14], [63, 0], [62, 14], [54, 24], [38, 34], [16, 40], [-10, 43], [-38, 41], [-60, 32], [-74, 14]];
// השפה בהרחבה d (קעור־קמור: מתרחקים מהמרכז לפי נורמל הצלעות)
export function rimOff(d, P = RIM) {
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = P[(i + n - 1) % n], q = P[i], r = P[(i + 1) % n];
    const e = (u, v) => { const x = v[0] - u[0], y = v[1] - u[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; };
    const m = e(p, q), k = e(q, r), s = [m[0] + k[0], m[1] + k[1]], l = Math.hypot(s[0], s[1]) || 1, c = Math.max(0.5, (s[0] * m[0] + s[1] * m[1]) / l);
    out.push([q[0] + (s[0] / l) * (d / c), q[1] + (s[1] / l) * (d / c)]);
  }
  return out;
}

// ---------- שביל הנחש: 7 קטעים על המדרון הדרום־מזרחי ----------
export const PATH = (() => {
  const a0 = 60, a1 = 14, b0 = -86, step = 7.2, n = 7, w = 1.6, legs = [];
  const g0 = groundAt(a0 + 3, b0) + 0.15, g1 = groundAt(a1, b0) + 0.35, rise = (Y0 - g1) / (n - 1);
  let h = g0;
  for (let k = 0; k < n; k++) { const h1 = k === 0 ? g1 : k === n - 1 ? Y0 : h + rise, s = k % 2 ? a1 : a0, e = k % 2 ? a0 : a1; legs.push({ a0: s, a1: e, b: b0 + k * step, h0: h, h1 }); h = h1; }
  return { legs, a0, a1, b0, step, w, turn: 3.6, bTop: b0 + (n - 1) * step };
})();
export const legH = (k, a) => { const l = PATH.legs[k], t = Math.max(0, Math.min(1, (a - l.a0) / (l.a1 - l.a0))); return l.h0 + (l.h1 - l.h0) * t; };

// ---------- השער, הארמון, הבור, המחסנים, מגדל התצפית ----------
export const GATE = { a: 14, b: -39.5, w: 3.4 };
export const PALACE = {
  upper: { a0: 34, a1: 62, r: 12.5, ca: 50 },            // האולם והמרפסת העגולה, בגובה הרמה
  st1: { a: 64.6, b0: 12, b1: -11, w: 1.5 },             // גרם 1: לאורך פני הצוק, יורד 13
  mid: { y: Y0 - 13, a0: 66.1, a1: 84, b0: -9.5, b1: 9.5, ca: 75.5, r: 6.2 },
  st2: { a: 85.6, b0: -11, b1: 9, w: 1.5 },              // גרם 2: יורד 11
  low: { y: Y0 - 24, a0: 87.1, a1: 104, b0: -10, b1: 13 },
};
export const CISTERN = {
  a0: -30, a1: 4, b0: -31, b1: -12, y: Y0 - 18, ceil: Y0 - 4.2,
  stair: { a0: -44, a1: -14, b: -13.9, w: 1.5 },         // בשיפוע אחיד, מהרמה עד רצפת הבור
  open: [-44.6, -39.2],                                  // הקטע הפתוח לשמיים
  pool: { a0: -28, a1: 2, b0: -29.6, b1: -20.5 },
  shafts: [[-20, -24], [-5, -23]], shaftR: 1.25,
  pillars: [[-21, -19.2], [-10, -19.2], [-1, -19.2]],
};
export const STORES = { a0: -36, a1: 2, b0: 5, bm0: 16, bm1: 20, b1: 31, n: 8, wall: 0.9, door: 1.5 };
export const KEEP = { a: -56, b: 2, h: 4.2, top: 7.4 };   // מגדל התצפית: מרכז, חצי רוחב, גובה הגג
export const HOUSE = { a0: 14, a1: 28, b0: 12, b1: 26 };  // בית המפקד (רצפת פסיפס)
export const SHADE = { a: 24, b: -22, w: 5, d: 3 };       // סככת צל וברז מים ליד השער
export const TOWERS = [[-70, 0], [-41, -34.5], [-36, 37.5], [14, 36.5], [40, -28.5]]; // מגדלי החומה
export const HT = 3.1;                                    // חצי הרוחב של מגדל חומה

// החומה: קטעים לאורך השפה (0.9 מ' פנימה), עם גובה לכל קטע — חלקים הרוסים נמוכים (תצפית) וחלקים משוחזרים גבוהים
export const WALL = (() => {
  const P = rimOff(-1.3), out = [], n = P.length, H = [2.6, 1.3, 3.0, 2.4, 0, 1.2, 2.8, 1.2, 0, 0, 1.2, 1.3, 2.9, 1.3, 2.7, 1.3, 2.9, 2.2];
  for (let i = 0; i < n; i++) if (H[i]) out.push({ p: i === 10 ? [59.4, 15.8] : P[i], q: P[(i + 1) % n], h: H[i], i }); // (10 — מתחיל אחרי ראש גרם המדרגות של הארמון)
  return out;
})();

export function fortVolume() {
  const v = createVolume('fortress', fortFrame, {}), R = v.rect, Y = Y0;
  v.solid(RIM, Y);
  v.solid(rimOff(4.5), Y - 13); v.solid(rimOff(8.5), Y - 27);
  // ---- השביל: הגוף חסום מהצדדים, הקטעים פתוחים ----
  const P = PATH, w = P.w, tn = P.turn;
  v.solid(R(P.a1 - 8, P.b0 + P.step - w - 0.4, P.a0 + tn + 4, P.bTop + w), Y - 1).cam = false; v.solids[v.solids.length - 1].walk = false;
  P.legs.forEach((l, k) => {
    v.ramp(l.a0, l.b, l.h0, l.a1, l.b, l.h1, w);
    if (k) { v.wall(l.a0, l.b - w, l.a1, l.b - w, l.h0, 0.95, 0.16, l.h1, false); } // מעקה אבן נמוך בצד החיצוני
    if (k < P.legs.length - 1) { // קיר תומך בצד ההר, עד לשביל שמעליו
      const u = P.legs[k + 1]; v.wall(l.a0, l.b + w + 0.1, l.a1, l.b + w + 0.1, l.h0, Math.max(0.6, u.h1 - l.h0 - 0.2), 0.1, l.h1);
      const e = l.a1, s = Math.sign(l.a1 - l.a0), h = l.h1; // רחבת הפנייה
      v.floor(R(Math.min(e, e + s * tn), l.b - w, Math.max(e, e + s * tn), u.b + w), h);
      v.wall(e + s * tn, l.b - w, e + s * tn, u.b + w, h, 1, 0.16, h, false); v.wall(e, l.b - w, e + s * tn, l.b - w, h, 1, 0.16, h, false); v.wall(e, u.b + w, e + s * tn, u.b + w, h, 1.4, 0.16, h, false);
      v.wall(e, l.b + w, e, u.b - w, h, 1.1, 0.16, h, false); // בין שני הקטעים, בפנים הפנייה: מי שחתך את הפינה בריצה נפל אל תוך הסלע, בלי דרך החוצה (m51)
    }
  });
  const g = GATE, last = P.legs[P.legs.length - 1];
  v.floor(R(last.a1 - tn, last.b - w, last.a1 + 0.1, last.b + w), Y); // הרחבה שלפני השער
  v.floor(R(g.a - tn, last.b - 0.4, g.a + 3.2, g.b + 1.2), Y);
  v.wall(last.a1 - tn, last.b - w, last.a1 - tn, g.b, Y, 1, 0.16, Y, false); v.wall(last.a1 - tn, last.b - w, last.a1, last.b - w, Y, 1, 0.16, Y, false);
  // ---- השער: שני מגדלונים ומעבר ----
  for (const s of [-1, 1]) { const c = g.a + s * (g.w / 2 + 2.2); v.ring(R(c - 2.2, g.b, c + 2.2, g.b + 6.4), Y - 2, 8, 0.05); }
  v.wall(g.a - 3.7, last.b + w - 0.2, g.a - g.w / 2, last.b + w - 0.2, Y, 3, 0.2); v.wall(g.a + g.w / 2 + 0.2, last.b + w - 0.2, g.a + 5, last.b + w - 0.2, Y, 3, 0.2); v.wall(g.a + 2.8, last.b + w - 0.2, g.a + 2.8, g.b, Y, 3, 0.1);
  v.ceil(R(g.a - g.w / 2, g.b, g.a + g.w / 2, g.b + 6.4), Y + 3.5);
  // ---- החומה ומגדליה ----
  for (const s of WALL) v.wall(s.p[0], s.p[1], s.q[0], s.q[1], Y - 1, s.h + 1, 0.5, Y - 1, s.h > 1.6);
  { const a = rimOff(-1.3)[4], b = rimOff(-1.3)[5]; v.wall(a[0], a[1], g.a - g.w / 2 - 0.1, a[1], Y - 1, 4, 0.4); v.wall(g.a + g.w / 2 + 0.1, b[1], b[0], b[1], Y - 1, 4, 0.4); }
  for (const [a, b] of TOWERS) v.ring(R(a - HT, b - HT, a + HT, b + HT), Y - 1, 7, 0.05);
  // ---- הארמון ----
  const pl = PALACE, m = pl.mid, lo = pl.low, s1 = pl.st1, s2 = pl.st2;
  // קיר החזית של האולם עם שלושה פתחים, וקירות הצד
  for (const [x0, x1] of [[-12, -7.2], [-5.4, -1.2], [1.2, 5.4], [7.2, 12]]) { v.wall(pl.upper.a0, x0, pl.upper.a0, x1, Y, 3.6, 0.35); }
  for (const [x0, x1] of [[-12, -6], [-3.5, 3.5], [6, 12]]) v.wall(48, x0, 48, x1, Y, 3.6, 0.35);
  for (const s of [-1, 1]) v.wall(34, s * 12, 48, s * 12, Y, 3.6, 0.35);
  // המעקה של המרפסת: חצי עיגול, עם פתח אל גרם 1
  const N = 14, ring = []; for (let i = 0; i <= N; i++) { const t = -Math.PI / 2 + (Math.PI * i) / N; ring.push([pl.upper.ca + Math.cos(t) * pl.upper.r, Math.sin(t) * pl.upper.r]); }
  for (let i = 0; i < N; i++) if (i !== N - 4 && i !== N - 5) v.wall(ring[i][0], ring[i][1], ring[i + 1][0], ring[i + 1][1], Y, 1.05, 0.15, Y, false);
  for (const s of [-1, 1]) v.wall(48, s * 12.3, 50.2, s * 12.5, Y, 1.05, 0.15, Y, false);
  // רחבת הראש של גרם 1, הגרם והמעקות
  const sw = s1.w;
  v.floor(R(57, s1.b0 - 0.1, s1.a + sw, s1.b0 + 3), Y);
  v.wall(s1.a + sw, s1.b0, s1.a + sw, s1.b0 + 3, Y, 1.05, 0.12, Y, false); v.wall(56, s1.b0 + 3, s1.a + sw, s1.b0 + 3, Y, 1.05, 0.12, Y, false);
  v.wall(56, s1.b0 + 3, 54.5, 11.6, Y, 1.05, 0.12, Y, false); v.wall(s1.a - sw, s1.b0, 61.3, 5.4, Y, 1.05, 0.12, Y, false);
  v.ramp(s1.a, s1.b0, Y, s1.a, s1.b1, m.y, sw);
  v.wall(s1.a + sw, s1.b0, s1.a + sw, s1.b1, Y, 1.05, 0.12, m.y, false); v.wall(s1.a - sw, s1.b0, s1.a - sw, s1.b1, Y, 3, 0.1, m.y);
  // המפלס האמצעי: רחבה, אולם עגול באמצע
  v.floor(R(s1.a - sw, s1.b1 - 3.4, s2.a + s2.w, s1.b1 + 0.1), m.y);
  v.floor(R(m.a0, m.b0 - 2, m.a1, m.b1), m.y);
  v.wall(s1.a - sw, s1.b1 - 3.4, s2.a + s2.w, s1.b1 - 3.4, m.y, 1.05, 0.12, m.y, false); v.wall(s1.a - sw, s1.b1 - 3.4, s1.a - sw, s1.b1, m.y, 3, 0.1);
  v.wall(s2.a + s2.w, s1.b1 - 3.4, s2.a + s2.w, s2.b0, m.y, 1.05, 0.12, m.y, false);
  v.wall(m.a1, m.b0 - 1.5, m.a1, m.b1, m.y, 1.05, 0.12, m.y, false); v.wall(m.a0, m.b1, m.a1, m.b1, m.y, 1.05, 0.12, m.y, false);
  v.wall(m.a0 - 0.1, s1.b1 + 0.6, m.a0 - 0.1, m.b1, m.y, 3.2, 0.1); // הקיר שמתחת לגרם 1
  for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2 + 0.26; const a = m.ca + Math.cos(t) * m.r, b = Math.sin(t) * m.r; v.wall(a - 0.05, b, a + 0.05, b, m.y, 4.2, 0.38, m.y, false); }
  // גרם 2 והמפלס התחתון
  v.ramp(s2.a, s2.b0, m.y, s2.a, s2.b1, lo.y, s2.w);
  v.wall(s2.a + s2.w, s2.b0, s2.a + s2.w, s2.b1, m.y, 1.05, 0.12, lo.y, false); v.wall(s2.a - s2.w, s2.b0, s2.a - s2.w, s2.b1, m.y, 3, 0.1, lo.y);
  v.floor(R(s2.a - s2.w, s2.b1 - 0.1, lo.a0 + 0.1, lo.b1), lo.y); v.floor(R(lo.a0, lo.b0, lo.a1, lo.b1), lo.y);
  v.wall(s2.a - s2.w, s2.b1, s2.a - s2.w, lo.b1, lo.y, 3, 0.1); v.wall(s2.a - s2.w, lo.b1, lo.a1, lo.b1, lo.y, 1.05, 0.12, lo.y, false);
  v.wall(lo.a1, lo.b0, lo.a1, lo.b1, lo.y, 1.05, 0.12, lo.y, false); v.wall(lo.a0, lo.b0, lo.a1, lo.b0, lo.y, 1.05, 0.12, lo.y, false);
  v.wall(lo.a0, lo.b0, lo.a0, s2.b1 - 1, lo.y, 3, 0.12); // הקיר שמתחת לגרם 2
  for (const b of [-6, -1, 4, 9]) for (const a of [90.5, 100.5]) v.wall(a - 0.05, b, a + 0.05, b, lo.y, 4, 0.42, lo.y, false);
  // גופי התמיכה (מצלמה וכניסה מבחוץ)
  for (const [q, y] of [[R(63, -14.6, s2.a - s2.w, 9.6), m.y - 0.02], [R(84, -10.2, 104.2, 13.2), lo.y - 0.02], [R(56, 11.5, 66.2, 15.2), Y - 0.02]]) v.solid(q, y);
  // ---- בור המים ----
  const C = CISTERN, st = C.stair, drop = (Y - C.y) / (st.a1 - st.a0), sh = (a) => Y - (a - st.a0) * drop;
  v.hollow(R(st.a0 - 0.6, st.b - st.w, C.a0 + 0.5, st.b + st.w), C.y - 1, Y + 0.3);
  v.hollow(R(C.a0, C.b0, C.a1, C.b1), C.y - 1, C.ceil);
  v.ramp(st.a0, st.b, Y, st.a1, st.b, C.y, st.w);
  v.floor(R(C.a0, C.b0, C.a1, C.b1), C.y);
  const sb = st.b - st.w, sB = st.b + st.w;
  v.wall(st.a0, sb, C.a0, sb, Y, 3.4, 0.05, sh(C.a0)); v.wall(st.a0, sB, st.a1, sB, Y, 3.4, 0.05, C.y); // קירות המנהרה
  v.wall(C.a0, sb, st.a1, sb, sh(C.a0), 1.05, 0.06, C.y, false); // מעקה בתוך הבור
  v.wall(C.a0 + 0.02, sb, -20, sb, C.y, sh(C.a0) - C.y - 0.3, 0.1, C.y); // המסד שמתחת לגרם
  v.wall(C.a0, C.b0, C.a1, C.b0, C.y - 1, 14.8, 0.2); v.wall(C.a1, C.b0, C.a1, C.b1, C.y - 1, 14.8, 0.2); v.wall(C.a0, C.b1, C.a1, C.b1, C.y - 1, 14.8, 0.2); v.wall(C.a0, C.b0, C.a0, sb, C.y - 1, 14.8, 0.2);
  v.ceil(R(C.a0, C.b0, C.a1, C.b1), C.ceil); v.ceil([[C.open[1], sb], [C.a0, sb], [C.a0, sB], [C.open[1], sB]], [sh(0) + 3.0, -drop, 0]);
  const p = C.pool; v.ring(R(p.a0, p.b0, p.a1, p.b1), C.y, 0.75, 0.15); // שפת הבריכה
  for (const [a, b] of C.pillars) v.ring(R(a - 0.9, b - 0.9, a + 0.9, b + 0.9), C.y, 14, 0.05);
  // הפתח למעלה: מעקה משלושה צדדים
  v.wall(C.open[0], sB + 0.1, C.open[1], sB + 0.1, Y, 1.05, 0.12, Y, false); v.wall(C.open[0], sb - 0.1, C.open[1], sb - 0.1, Y, 1.05, 0.12, Y, false); v.wall(C.open[1] + 0.1, sb, C.open[1] + 0.1, sB, Y, 1.05, 0.12, Y, false);
  for (const [a, b] of C.shafts) v.ring(R(a - 1.5, b - 1.5, a + 1.5, b + 1.5), Y, 1.1, 0.1);
  // ---- המחסנים ----
  const S = STORES, dw = (S.a1 - S.a0) / S.n;
  for (const [b0, b1, bd] of [[S.b0, S.bm0, S.bm0], [S.bm1, S.b1, S.bm1]]) {
    for (let i = 0; i <= S.n; i++) v.wall(S.a0 + i * dw, b0, S.a0 + i * dw, b1, Y, 2.6, S.wall / 2);
    const back = bd === b0 ? b1 : b0; v.wall(S.a0, back, S.a1, back, Y, 2.6, S.wall / 2);
    for (let i = 0; i < S.n; i++) { const c = S.a0 + (i + 0.5) * dw; v.wall(S.a0 + i * dw, bd, c - S.door / 2, bd, Y, 2.6, S.wall / 2); v.wall(c + S.door / 2, bd, S.a0 + (i + 1) * dw, bd, Y, 2.6, S.wall / 2); }
  }
  // ---- מגדל התצפית: מדרגות חיצוניות אל הגג ----
  const K = KEEP, k = K.h, kt = Y + K.top;
  v.ring(R(K.a - k, K.b - k, K.a + k, K.b + k), Y - 1, K.top + 0.6, 0.02);
  v.floor(R(K.a - k, K.b - k, K.a + k, K.b + k), kt);
  { // גרם א לאורך דופן b-, גרם ב לאורך דופן a-
    const w2 = 0.9, b1 = K.b - k - w2, a1 = K.a - k - w2, h1 = Y + 4.6;
    v.ramp(K.a + k + 3, b1, Y, K.a - k, b1, h1, w2); v.floor(R(K.a - k - 2 * w2, b1 - w2, K.a - k, b1 + w2), h1); v.ramp(a1, K.b - k, h1, a1, K.b + k - 1.8, kt, w2); v.floor(R(a1 - w2, K.b + k - 1.8, K.a - k + 0.1, K.b + k), kt);
    v.wall(K.a + k + 3, b1 - w2, K.a - k, b1 - w2, Y, 1, 0.08, h1, false); v.wall(K.a - k, b1 - w2, K.a - k - 2 * w2, b1 - w2, h1, 1, 0.08, h1, false); v.wall(K.a - k - 2 * w2, b1 - w2, K.a - k - 2 * w2, K.b - k, h1, 1, 0.08, h1, false); v.wall(K.a - k - 2 * w2, K.b - k, K.a - k - 2 * w2, K.b + k - 1.8, h1, 1, 0.08, kt, false);
    v.wall(K.a - k - 2 * w2, K.b + k - 1.8, K.a - k - 2 * w2, K.b + k, kt, 1, 0.08, kt, false); v.wall(K.a - k - 2 * w2, K.b + k, K.a + k, K.b + k, kt, 1, 0.15, kt, false); v.wall(K.a + k, K.b - k, K.a + k, K.b + k, kt, 1, 0.15, kt, false); v.wall(K.a - k, K.b - k, K.a + k, K.b - k, kt, 1, 0.15, kt, false); v.wall(K.a - k, K.b - k, K.a - k, K.b + k - 1.9, kt, 1, 0.1, kt, false);
  }
  // ---- בית המפקד ----
  const H = HOUSE, hc = (H.b0 + H.b1) / 2;
  v.wall(H.a0, H.b0, H.a1, H.b0, Y, 2.2, 0.35); v.wall(H.a0, H.b1, H.a1, H.b1, Y, 2.2, 0.35); v.wall(H.a0, H.b0, H.a0, H.b1, Y, 2.2, 0.35); v.wall(H.a1, H.b0, H.a1, hc - 1.2, Y, 2.2, 0.35); v.wall(H.a1, hc + 1.2, H.a1, H.b1, Y, 2.2, 0.35);
  // סככת הצל
  for (const s of [-1, 1]) for (const t of [-1, 1]) v.wall(SHADE.a + s * SHADE.w - 0.05, SHADE.b + t * SHADE.d, SHADE.a + s * SHADE.w + 0.05, SHADE.b + t * SHADE.d, Y, 3, 0.12, Y, false);
  return v;
}

// נקודות עניין: לבדיקות, ל-F4, למשימה ולמטיילים
export const SPOTS = {
  foot: { a: PATH.a0 + 7, b: PATH.b0, y: null },            // תחילת השביל
  gate: { a: 14, b: -31, y: Y0 }, plaza: { a: 6, b: -8, y: Y0 }, view: { a: 58, b: 0, y: Y0 },
  mid: { a: 75.5, b: 0, y: PALACE.mid.y }, low: { a: 97, b: 2, y: PALACE.low.y }, stairs: { a: -45.6, b: -13.9, y: Y0 }, cistern: { a: -10, b: -16, y: CISTERN.y },
  stores: { a: -17, b: 18, y: Y0 }, keep: { a: KEEP.a, b: KEEP.b, y: Y0 + KEEP.top }, dig: { a: 21, b: 19, y: Y0 },
};
export const spotW = (k) => { const s = SPOTS[k], p = fortW(s.a, s.b); return { x: p[0], z: p[1], y: s.y == null ? heightAt(p[0], p[1]) : s.y }; };
const hd = (a, b) => (Math.atan2(F.ax * a - F.az * b, -(F.az * a + F.ax * b)) + Math.PI * 2) % (Math.PI * 2); // כיוון מקומי → heading
export const fortHeading = hd;
export function fortPois() {
  const r1 = (v) => Math.round(v * 10) / 10, f = spotW('foot'), t = spotW('view');
  return [
    { id: 'fortress', kind: 'place', name: 'מבצר הצוק — שביל הנחש', x: r1(f.x), z: r1(f.z), heading: hd(-1, 0), radius: 30 },
    { id: 'fortress_top', kind: 'place', name: 'מבצר הצוק — הארמון והתצפית', x: r1(t.x), z: r1(t.z), heading: hd(1, 0), radius: 25 },
  ];
}
// שטח בלי עצים ושיחים: כל טביעת הרגל של הצוק והשביל
export function fortKeepOut() {
  const w = (P) => P.map((p) => fortW(p[0], p[1]).map((v) => Math.round(v * 10) / 10));
  return [w(rimOff(17)), w([[-2, -92], [74, -92], [92, -60], [92, -30], [-8, -30]]), w([[60, -26], [108, -22], [112, 20], [60, 26]])];
}
