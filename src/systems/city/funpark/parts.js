// הצורות של החלקים הנעים (r8-park): קרונות, סוסים, סירות, מכוניות, ספינה, נתז וזיקוקים. כל חלק במרחב שלו: ‎-Z קדימה, X ימינה, Y למעלה.
import { col, mixCol } from '../geo.js';
import { K } from '../materials.js';

export const PL = [K.PLAIN, 0, 3, 0], LIT = [K.PLAIN, 0, 3, 0.35], LAMP = [K.GLOW, 0, 3, 0], GLOW = [K.GLOW, 0, 3, 0];
export const C = {
  red: col('#D9342B'), redD: col('#9E1F1B'), cream: col('#F7EEDB'), white: col('#F4F4F0'), teal: col('#129A94'), tealD: col('#0B6460'), yellow: col('#F5B51E'), orange: col('#EF7A1C'),
  navy: col('#1E3A70'), blue: col('#2C7FD0'), sky: col('#8CCBEA'), green: col('#3FA34D'), purple: col('#7A4BB5'), pink: col('#E8779A'), dark: col('#23272E'), steel: col('#AEB7BF'), steelD: col('#6C757E'),
  wood: col('#A8713F'), woodD: col('#7A4E29'), woodL: col('#C79563'), gold: col('#E3B341'), water: col('#4FB3CF'), foam: col('#EAF7FB'), seat: col('#3A2A22'),
};
export const HUES = [C.red, C.yellow, C.teal, C.blue, C.orange, C.purple, C.green, C.navy];
export const BULB = ['#FFD37A', '#FF6A5A', '#6AE0FF', '#8BFF9A', '#E08BFF'].map((h) => col(h));

// לוח בין ארבע נקודות, משני הצדדים (דפנות דקות)
/** נורה קטנה: טיפה של ארבעה משולשים (במקום קופסה של 12). x, y, z — התחתית; s — רוחב */
export const drop = (g, x, y, z, s, h, c, par = LAMP) => {
  const T = [0, 1, 2].map((k) => { const a = (k / 3) * Math.PI * 2 + 0.4; return [x + Math.cos(a) * s * 0.72, y + h, z + Math.sin(a) * s * 0.72]; }), b = [x, y, z];
  for (let k = 0; k < 3; k++) g.triAuto(b, T[k], T[(k + 1) % 3], c, par); g.triAuto(T[0], T[2], T[1], c, par);
};
export const slab = (g, a, b, c, d, cl, par = PL) => { g.quadAuto(a, b, c, d, cl, par); g.quadAuto(a, d, c, b, cl, par); };
// גוף מתיחה לאורך Z: צורות [z, חצי רוחב, y תחתון, y עליון]; פתוח למעלה אם open
export function hull(g, S, cl, o = {}) {
  const top = o.top || cl, n = S.length;
  for (let i = 0; i + 1 < n; i++) {
    const [z0, w0, a0, b0] = S[i], [z1, w1, a1, b1] = S[i + 1], k = o.flare == null ? 0.78 : o.flare;
    for (const s of [-1, 1]) {
      const p = [s * w0 * k, a0, z0], q = [s * w1 * k, a1, z1], r = [s * w1, b1, z1], t = [s * w0, b0, z0];
      if (s > 0) g.quadAuto(q, p, t, r, cl, PL); else g.quadAuto(p, q, r, t, cl, PL);
      if (o.open) { if (s > 0) g.quadAuto(p, q, r, t, o.inner || cl, PL); else g.quadAuto(q, p, t, r, o.inner || cl, PL); }
    }
    if (!o.open) g.quadAuto([-w0, b0, z0], [-w1, b1, z1], [w1, b1, z1], [w0, b0, z0], top, PL);
    else g.quadAuto([-w0 * k, a0 + 0.02, z0], [-w1 * k, a1 + 0.02, z1], [w1 * k, a1 + 0.02, z1], [w0 * k, a0 + 0.02, z0], o.inner || cl, PL);
  }
  for (const [e, d] of [[0, -1], [n - 1, 1]]) { const [z, w, a, b] = S[e], k = o.flare == null ? 0.78 : o.flare; slab(g, [-w * k, a, z], [w * k, a, z], [w, b, z], [-w, b, z], cl); void d; }
}
const bench = (g, z, w, y, cl, h = 0.55) => { g.box(0, y, z, w, 0.42, 0.12, 0, cl, PL); g.box(0, y + 0.1, z + 0.24, w, 0.1, h, 0, cl, PL); };

/** קרון של רכבת ההרים: שני זוגות מושבים. הקודקוד הקדמי — חרטום */
export function coasterCar(g, i) {
  const a = i % 2 ? C.yellow : C.teal, head = i === 0;
  hull(g, head ? [[-2.15, 0.16, 0.42, 0.62], [-1.7, 0.5, 0.3, 0.86], [-1.05, 0.72, 0.24, 0.98]] : [[-1.25, 0.62, 0.26, 0.9], [-1.05, 0.72, 0.24, 0.98]], head ? C.red : a, { top: head ? C.yellow : a });
  hull(g, [[-1.05, 0.72, 0.24, 0.98], [-0.75, 0.72, 0.24, 0.74], [1.15, 0.72, 0.24, 0.74], [1.28, 0.7, 0.3, 1.0]], a, { open: true, inner: C.dark });
  for (const s of [-1, 1]) g.box(s * 0.74, 0.5, 0.1, 0.04, 2.3, 0.1, 0, C.cream, LIT);
  for (const z of [-0.1, 0.95]) { bench(g, z, 1.24, 0.42, C.seat, 0.5); for (const x of [-0.31, 0.31]) { g.box(x, 0.78, z - 0.36, 0.44, 0.07, 0.07, 0, C.steel, PL); g.box(x, 0.5, z - 0.42, 0.06, 0.06, 0.32, 0, C.steelD, PL, { noTop: true }); } }
  for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) g.box(s * 0.5, -0.06, z, 0.16, 0.44, 0.3, 0, C.steelD, PL, { bottom: true });
  if (head) for (const s of [-1, 1]) g.box(s * 0.34, 0.52, -1.72, 0.16, 0.1, 0.12, 0, BULB[0], GLOW);
}
/** מושבים בקרון: [x, y (מושב), z] */
export const COASTER_SEATS = [[-0.31, 0.66, -0.14], [0.31, 0.66, -0.14], [-0.31, 0.66, 0.91], [0.31, 0.66, 0.91]];

/** סירת עץ של מגלשת המים */
export function flumeBoat(g, i) {
  hull(g, [[-1.75, 0.2, 0.25, 0.85], [-1.2, 0.58, 0.02, 0.72], [-0.4, 0.66, 0, 0.62], [1.1, 0.66, 0, 0.62], [1.5, 0.56, 0.05, 0.75]], C.wood, { open: true, inner: C.woodD, flare: 0.85 });
  for (const s of [-1, 1]) g.box(s * 0.65, 0.58, 0.05, 0.1, 2.5, 0.08, 0, [C.red, C.teal, C.yellow][i % 3], PL);
  for (const z of [-0.45, 0.45, 1.2]) bench(g, z, 1.04, 0.2, C.woodL, 0.42);
  g.box(0, 0.56, -1.0, 0.9, 0.06, 0.06, 0, C.steel, PL);
}
export const FLUME_SEATS = [[0, 0.34, -0.48], [0, 0.34, 0.42], [0, 0.34, 1.17]];

/** מכונית מתנגשת */
export function bumperCar(g, i) {
  const c = HUES[i % 8], n = 14;
  for (let k = 0; k < n; k++) { // טבעת גומי אליפטית
    const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2, P = (a, r, y) => [Math.cos(a) * 0.78 * r, y, Math.sin(a) * 1.08 * r];
    g.quadAuto(P(a1, 1, 0.12), P(a0, 1, 0.12), P(a0, 1.03, 0.4), P(a1, 1.03, 0.4), C.dark, PL); g.quadAuto(P(a1, 1.03, 0.4), P(a0, 1.03, 0.4), P(a0, 0.88, 0.46), P(a1, 0.88, 0.46), C.dark, PL);
  }
  hull(g, [[-0.96, 0.42, 0.3, 0.52], [-0.6, 0.6, 0.3, 0.72], [-0.28, 0.64, 0.3, 0.76]], c, { flare: 1 });
  hull(g, [[-0.28, 0.64, 0.3, 0.76], [0.5, 0.64, 0.3, 0.72], [0.92, 0.46, 0.34, 0.92]], c, { open: true, inner: C.dark, flare: 1 });
  g.box(0, 0.42, 0.4, 0.9, 0.46, 0.12, 0, C.seat, PL); g.box(0, 0.5, 0.68, 0.9, 0.12, 0.55, 0, C.seat, PL);
  g.box(0, 0.62, -0.74, 0.14, 0.62, 0.12, 0, C.cream, LIT); for (const s of [-1, 1]) g.box(s * 0.3, 0.56, -0.9, 0.16, 0.08, 0.13, 0, BULB[0], GLOW);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, b = ((k + 1) / 8) * Math.PI * 2; g.beam(Math.cos(a) * 0.17, 0.86 + Math.sin(a) * 0.1, -0.2 - Math.sin(a) * 0.12, Math.cos(b) * 0.17, 0.86 + Math.sin(b) * 0.1, -0.2 - Math.sin(b) * 0.12, 0.035, C.dark, PL); } // הגה
  g.beam(0, 0.9, 0.95, 0, 3.02, 1.05, 0.035, C.steelD, PL); g.box(0, 3.0, 1.05, 0.1, 0.34, 0.05, 0, C.steel, PL);
}

/** הקרוסלה: רצפה, עמוד מראות, גג פסים ונורות (עצם אחד), והסוסים לחוד — עולים ויורדים */
export function carouselBody(g) {
  const R = 7, n = 24, P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r], T = Math.PI * 2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * T, b = ((k + 1) / n) * T, c = k % 2 ? C.red : C.cream;
    g.quadAuto(P(b, 0.4, 0.42), P(b, R, 0.42), P(a, R, 0.42), P(a, 0.4, 0.42), k % 2 ? C.woodL : C.wood, PL);
    g.quadAuto(P(a, R, 0.12), P(b, R, 0.12), P(b, R, 0.42), P(a, R, 0.42), C.gold, PL); g.quadAuto(P(b, R, 0.12), P(a, R, 0.12), P(a, R, 0.42), P(b, R, 0.42), C.gold, PL);
    // הגג: קונוס בפסים, שוליים גליים ונורות
    g.quadAuto(P(b, R + 0.6, 4.7), P(a, R + 0.6, 4.7), P(a, 0.7, 6.9), P(b, 0.7, 6.9), c, LIT); g.quadAuto(P(a, R + 0.6, 4.7), P(b, R + 0.6, 4.7), P(b, 0.7, 5.3), P(a, 0.7, 5.3), C.cream, LIT);
    const m = (a + b) / 2, q = k % 2 ? C.yellow : C.teal;
    slab(g, P(a, R + 0.62, 4.75), P(b, R + 0.62, 4.75), P(b, R + 0.62, 4.2), P(a, R + 0.62, 4.2), q, LIT); g.triAuto(P(a, R + 0.62, 4.2), P(b, R + 0.62, 4.2), P(m, R + 0.62, 3.85), q, LIT); g.triAuto(P(b, R + 0.62, 4.2), P(a, R + 0.62, 4.2), P(m, R + 0.62, 3.85), q, LIT);
    const l = P(a, R + 0.7, 4.66); g.box(l[0], l[1], l[2], 0.16, 0.16, 0.16, a, BULB[k % 5], LAMP, { bottom: true });
    const l2 = P(m, R * 0.55, 5.52); g.box(l2[0], l2[1], l2[2], 0.13, 0.13, 0.13, a, BULB[0], LAMP, { bottom: true });
  }
  g.cyl(0, 0.42, 0, 1.5, 1.5, 4.6, 12, C.cream, LIT, { noTop: true }); for (let k = 0; k < 12; k++) { const p = P(((k + 0.5) / 12) * T, 1.49, 1.1); g.box(p[0], p[1], p[2], 0.1, 0.5, 2.6, ((k + 0.5) / 12) * T, k % 2 ? C.sky : C.gold, LIT); }
  g.cyl(0, 6.8, 0, 0.7, 0.05, 1.3, 10, C.gold, LIT); g.cyl(0, 8.0, 0, 0.16, 0.16, 0.32, 8, BULB[0], LAMP);
}
export const HORSES = 14; // 8 בחוץ, 6 בפנים
export const horseAt = (i) => (i < 8 ? { r: 5.7, a: (i / 8) * Math.PI * 2 } : { r: 3.7, a: ((i - 8 + 0.35) / 6) * Math.PI * 2 });
export function horse(g, i) {
  const c = [C.white, C.cream, C.woodL, C.steel, C.wood][i % 5], tack = HUES[(i * 3) % 8], m = [C.woodD, C.dark, C.cream][i % 3];
  g.cyl(0, -2.4, -0.02, 0.035, 0.035, 5.6, 6, C.gold, PL, { noTop: true });
  hull(g, [[-0.62, 0.17, 0.72, 1.12], [-0.3, 0.23, 0.66, 1.2], [0.25, 0.23, 0.68, 1.16], [0.62, 0.17, 0.78, 1.14]], c, { flare: 0.7 });
  g.quadAuto([-0.14, 0.68, 0.6], [0.14, 0.68, 0.6], [0.14, 0.68, -0.6], [-0.14, 0.68, -0.6], c, PL);
  hull(g, [[-0.96, 0.08, 1.42, 1.72], [-0.74, 0.11, 1.05, 1.74], [-0.5, 0.15, 0.82, 1.2]], c, { flare: 0.9 }); // צוואר
  hull(g, [[-1.3, 0.07, 1.36, 1.52], [-1.1, 0.09, 1.36, 1.66], [-0.86, 0.1, 1.42, 1.76]], c, { flare: 0.9 }); // ראש
  for (const s of [-1, 1]) g.box(s * 0.06, 1.74, -0.86, 0.04, 0.06, 0.12, 0, c, PL);
  for (let k = 0; k < 4; k++) g.box(0, 1.2 + k * 0.14, -0.52 - k * 0.09, 0.07, 0.16, 0.2, 0, m, PL); // רעמה
  g.beam(0, 1.06, 0.62, 0, 0.62, 0.95, 0.13, m, PL); // זנב
  for (const s of [-1, 1]) { g.beam(s * 0.12, 0.76, -0.5, s * 0.12, 0.52, -0.9, 0.12, c, PL); g.beam(s * 0.12, 0.54, -0.88, s * 0.12, 0.28, -0.66, 0.09, c, PL); g.beam(s * 0.12, 0.78, 0.5, s * 0.12, 0.5, 0.78, 0.13, c, PL); g.beam(s * 0.12, 0.52, 0.77, s * 0.12, 0.2, 0.92, 0.09, c, PL); }
  g.box(0, 1.14, 0.02, 0.42, 0.5, 0.08, 0, tack, PL); g.box(0, 1.2, 0.26, 0.36, 0.08, 0.14, 0, tack, PL); // אוכף
  for (const s of [-1, 1]) g.box(s * 0.235, 0.82, 0.02, 0.02, 0.44, 0.34, 0, tack, PL);
}

/** ספינת הנדנדה: תלויה 9.5 מ' מתחת לציר (הציר ב-0,0,0); החרטום ב-‎-Z */
export const SHIP_ARM = 9.2;
export function shipBody(g) {
  const y = -SHIP_ARM, S = [[-5.2, 0.3, y + 2.1, y + 3.4], [-4.2, 1.05, y + 0.95, y + 2.5], [-2.6, 1.5, y + 0.25, y + 1.75], [0, 1.65, y, y + 1.5], [2.6, 1.5, y + 0.25, y + 1.75], [4.2, 1.15, y + 0.95, y + 2.6], [5.0, 0.8, y + 1.7, y + 3.4]];
  hull(g, S, C.woodD, { open: true, inner: C.wood, flare: 0.7 });
  for (let i = 0; i + 1 < S.length; i++) for (const s of [-1, 1]) { const a = S[i], b = S[i + 1]; g.beam(s * (a[1] + 0.03), a[3], a[0], s * (b[1] + 0.03), b[3], b[0], 0.16, C.gold, LIT); g.beam(s * (a[1] * 0.93 + 0.03), a[3] - 0.5, a[0], s * (b[1] * 0.93 + 0.03), b[3] - 0.5, b[0], 0.12, C.red, LIT); }
  for (const z of [-3.3, -2.1, -0.9, 0.9, 2.1, 3.3]) { const e = Math.abs(z) / 5, by = y + 0.45 + e * e * 1.5, s = z < 0 ? 1 : -1; g.box(0, by, z, 2.3, 0.45, 0.14, 0, C.redD, PL); g.box(0, by + 0.1, z - s * 0.27, 2.3, 0.1, 0.62, 0, C.redD, PL); g.box(0, by + 0.5, z + s * 0.42, 2.2, 0.06, 0.06, 0, C.steel, PL); }
  // הזרועות אל הציר (Λ — בלי קורות חוצות)
  for (const s of [-1, 1]) for (const z of [-2.7, 2.7]) g.beam(s * 1.52, y + 1.7, z, s * 1.05, 0, 0, 0.2, C.cream, LIT);
  g.beam(-1.5, 0, 0, 1.5, 0, 0, 0.42, C.gold, PL);
  // ראש אריה־ים בחרטום ופנס בירכתיים
  g.cyl(0, y + 3.3, -5.15, 0.34, 0.12, 0.7, 8, C.gold, LIT); g.box(0, y + 3.45, 4.95, 0.34, 0.34, 0.5, 0, BULB[0], LAMP); g.box(0, y + 3.95, 4.95, 0.44, 0.44, 0.1, 0, C.gold, PL);
  for (let k = 0; k <= 10; k++) for (const s of [-1, 1]) { const z = -4 + k * 0.8, e = Math.abs(z) / 5; g.box(s * (1.68 - e * e * 0.75), y + 1.32 + e * e * 1.35, z, 0.1, 0.12, 0.12, 0, BULB[k % 5], LAMP); }
}
export const SHIP_SEATS = (() => { const o = []; for (const z of [-3.3, -2.1, -0.9, 0.9, 2.1, 3.3]) for (const x of [-0.75, 0, 0.75]) { const e = Math.abs(z) / 5; o.push([x, -SHIP_ARM + 0.6 + e * e * 1.5, z + (z < 0 ? 0.02 : -0.02), z < 0 ? 1 : 0]); } return o; })(); // [x, y, z, הפוך]

/** הרכבת הקטנה: 0 — הקטר, 1..n — קרונות פתוחים */
export function trainCar(g, i) {
  for (const s of [-1, 1]) for (const z of i ? [-0.8, 0.8] : [-0.95, 0, 0.85]) { g.box(s * 0.44, 0.02, z, 0.1, 0.42, 0.4, 0, C.dark, PL); }
  if (!i) {
    g.box(0, 0.34, 0, 0.96, 2.9, 0.2, 0, C.dark, PL);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, b = ((k + 1) / 10) * Math.PI * 2, P = (q, z, r = 0.4) => [Math.cos(q) * r, 0.96 + Math.sin(q) * r, z]; g.quadAuto(P(b, 0.35), P(a, 0.35), P(a, -1.3), P(b, -1.3), k % 5 ? C.green : C.gold, PL); g.triAuto([0, 0.96, -1.36], P(b, -1.3), P(a, -1.3), C.gold, PL); }
    g.cyl(0, 1.3, -1.0, 0.13, 0.22, 0.62, 10, C.dark, PL); g.cyl(0, 1.32, -0.35, 0.16, 0.1, 0.28, 8, C.gold, PL); g.box(0, 1.24, -1.42, 0.24, 0.12, 0.24, 0, BULB[0], GLOW);
    g.quadAuto([-0.5, 0.2, -1.75], [0.5, 0.2, -1.75], [0.42, 0.5, -1.4], [-0.42, 0.5, -1.4], C.red, PL); g.quadAuto([0.5, 0.2, -1.75], [-0.5, 0.2, -1.75], [-0.42, 0.5, -1.4], [0.42, 0.5, -1.4], C.red, PL);
    for (const x of [-0.5, 0.5]) { g.box(x, 0.54, 0.95, 0.06, 1.1, 0.75, 0, C.green, PL); for (const z of [0.44, 1.44]) g.box(x, 1.28, z, 0.07, 0.07, 0.85, 0, C.green, PL); }
    g.box(0, 2.1, 0.95, 1.24, 1.3, 0.1, 0, C.red, LIT); g.box(0, 0.54, 1.1, 0.9, 0.42, 0.2, 0, C.seat, PL);
    return;
  }
  const c = [C.red, C.yellow, C.blue, C.teal][(i - 1) % 4];
  g.box(0, 0.3, 0, 1.06, 2.5, 0.14, 0, C.dark, PL, { bottom: true });
  for (const s of [-1, 1]) { g.box(s * 0.53, 0.44, 0, 0.06, 2.4, 0.42, 0, c, LIT); for (const z of [-1.15, 1.15]) g.box(s * 0.5, 0.86, z, 0.06, 0.06, 1.1, 0, C.cream, PL); g.box(s * 0.62, 1.9, 0, 0.05, 2.7, 0.12, 0, C.cream, LIT); for (let k = -3; k <= 3; k++) g.box(s * 0.66, 1.92, k * 0.42, 0.06, 0.08, 0.08, 0, BULB[(k + 3) % 5], LAMP); }
  g.box(0, 2.0, 0, 1.3, 2.8, 0.08, 0, c, LIT, { bottom: true });
  for (const z of [-0.35, 0.8]) bench(g, z, 0.96, 0.5, C.woodL, 0.42);
}
export const TRAIN_SEATS = [[-0.25, 0.64, -0.36], [0.25, 0.64, -0.36], [-0.25, 0.64, 0.79], [0.25, 0.64, 0.79]];

// ---------- המתקנים שקונים: כיסאות מעופפים ומגדל הנפילה ----------
export const CHAIRS = 12;
export function chairsBase(g) { g.cyl(0, 0, 0, 4.2, 4.0, 0.35, 20, C.tealD, PL, { topCol: C.cream }); g.cyl(0, 0.35, 0, 1.15, 0.8, 9.4, 14, C.cream, LIT); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; for (let j = 0; j < 7; j++) g.box(Math.cos(a) * (1.16 - j * 0.045), 1.2 + j * 1.25, Math.sin(a) * (1.16 - j * 0.045), 0.12, 0.12, 0.16, a, BULB[(k + j) % 5], LAMP); } }
export function chairsTop(g) {
  const n = 24, T = Math.PI * 2, P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  for (let k = 0; k < n; k++) { const a = (k / n) * T, b = ((k + 1) / n) * T, c = k % 2 ? C.yellow : C.red; g.quadAuto(P(b, 5.6, 0), P(a, 5.6, 0), P(a, 0.6, 1.7), P(b, 0.6, 1.7), c, LIT); g.quadAuto(P(a, 5.6, 0), P(b, 5.6, 0), P(b, 0.9, -0.6), P(a, 0.9, -0.6), C.cream, LIT); slab(g, P(a, 5.62, 0.1), P(b, 5.62, 0.1), P(b, 5.62, -0.45), P(a, 5.62, -0.45), k % 2 ? C.teal : C.cream, LIT); const l = P(a, 5.7, -0.15); g.box(l[0], l[1], l[2], 0.14, 0.14, 0.14, a, BULB[k % 5], LAMP, { bottom: true }); }
  g.cyl(0, 1.6, 0, 0.6, 0.08, 1.1, 10, C.gold, LIT);
}
// כיסא: תלוי מהנקודה (0,0,0), 5.4 מ' למטה
export const CHAIR_LEN = 5.4;
export function chair(g, i) { for (const x of [-0.26, 0.26]) { g.beam(x * 0.4, 0, 0, x, -CHAIR_LEN + 0.62, -0.18, 0.035, C.steelD, PL); g.beam(x * 0.4, 0, 0, x, -CHAIR_LEN + 0.62, 0.2, 0.035, C.steelD, PL); g.box(x, -CHAIR_LEN + 0.3, 0.02, 0.05, 0.46, 0.34, 0, HUES[i % 8], PL); } g.box(0, -CHAIR_LEN, 0.02, 0.56, 0.46, 0.08, 0, HUES[i % 8], PL, { bottom: true }); g.box(0, -CHAIR_LEN + 0.08, 0.24, 0.56, 0.06, 0.62, 0, HUES[i % 8], PL); g.box(0, -CHAIR_LEN + 0.34, -0.22, 0.54, 0.05, 0.05, 0, C.steel, PL); }

export const TOWER_H = 42;
export function towerMast(g) {
  g.box(0, 0, 0, 7.4, 7.4, 0.35, 0, C.navy, PL, { topCol: C.cream });
  // התורן: עמוד עגול בפסים אלכסוניים (סליל) — בלי סורג של קורות מצטלבות
  const n = 12, T = Math.PI * 2, R = 0.98; for (let j = 0; j < 21; j++) for (let k = 0; k < n; k++) { const a = (k / n) * T, b = ((k + 1) / n) * T, y = 0.3 + j * 1.986, h = 1.986, P = (q, yy) => [Math.cos(q) * R, yy, Math.sin(q) * R]; g.quadAuto(P(b, y), P(a, y), P(a, y + h), P(b, y + h), Math.floor((k + j) / 3) % 2 ? C.red : C.white, LIT); }
  for (let j = 0; j < 26; j++) for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.5; g.box(Math.cos(a) * 1.2, 1.4 + j * 1.55, Math.sin(a) * 1.2, 0.16, 0.16, 0.3, -a, BULB[(j + k) % 5], LAMP); }
  g.cyl(0, TOWER_H, 0, 1.9, 1.5, 0.9, 12, C.red, LIT); g.cyl(0, TOWER_H + 0.9, 0, 1.5, 0.1, 2.4, 12, C.yellow, LIT); g.cyl(0, TOWER_H + 3.3, 0, 0.22, 0.22, 0.4, 8, BULB[1], LAMP);
}
export function towerRing(g) {
  const n = 12, T = Math.PI * 2, P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * T, b = ((k + 1) / n) * T, m = (a + b) / 2, c = k % 2 ? C.yellow : C.red;
    slab(g, P(a, 1.7, 0.2), P(b, 1.7, 0.2), P(b, 1.7, 1.9), P(a, 1.7, 1.9), c, LIT); g.quadAuto(P(b, 1.4, 1.9), P(b, 1.75, 1.9), P(a, 1.75, 1.9), P(a, 1.4, 1.9), c, LIT);
    const s = P(m, 2.05, 0.35); g.box(s[0], s[1], s[2], 0.5, 0.56, 0.12, m, C.dark, PL, { bottom: true }); const q = P(m, 1.82, 0.4); g.box(q[0], q[1], q[2], 0.1, 0.56, 0.9, m, C.dark, PL); const h = P(m, 2.28, 0.72); g.box(h[0], h[1], h[2], 0.06, 0.5, 0.06, m, C.steel, PL); const l = P(m, 1.8, 1.75); g.box(l[0], l[1], l[2], 0.12, 0.2, 0.14, m, BULB[k % 5], LAMP);
  }
}

// ---------- הגלגל הענק: קפסולת זכוכית (הציר ב-0,0,0; ‎+X מזרחה אל העיר, ‎-X אל הים) ----------
export const CAB = { floor: -3.02, hx: 1.32, hz: 1.62, special: [0, 12] };
const CABH = [C.orange, C.navy, C.yellow, C.teal], N16 = 16;
const capAt = (i, k = 1) => { const a = ((i + 0.5 * 0) / N16) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.62 * CAB.hx * k, Math.sign(s) * Math.abs(s) ** 0.62 * CAB.hz * k]; };
// ספרות משבעה קטעים, על פאה שפונה ל-dir‏ (‎±1 בציר z)
const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
function digits(g, n, x0, y0, z, dir, h, cl) {
  const t = String(n), w = h * 0.52, th = h * 0.15, gap = w * 1.35, W = gap * (t.length - 1);
  const R = (cx, cy, a, b) => { const e = z + dir * 0.012, q = [[cx - a, cy - b, e], [cx + a, cy - b, e], [cx + a, cy + b, e], [cx - a, cy + b, e]]; if (dir > 0) g.quadAuto(...q, cl, LIT); else g.quadAuto(q[1], q[0], q[3], q[2], cl, LIT); };
  [...t].forEach((ch, i) => { const cx = x0 + dir * (i * gap - W / 2), s = SEG[+ch], u = h / 2, v = w / 2; const at = { a: [0, u, v, th / 2], g: [0, 0, v, th / 2], d: [0, -u, v, th / 2], f: [-v, u / 2, th / 2, u / 2], b: [v, u / 2, th / 2, u / 2], e: [-v, -u / 2, th / 2, u / 2], c: [v, -u / 2, th / 2, u / 2] }; for (const k of s) { const [dx, dy, a, b] = at[k]; R(cx + dir * dx, y0 + dy, a, b); } });
}
export function wheelCabin(g, i) {
  const gold = CAB.special.includes(i), c = gold ? C.gold : CABH[i % 4], y0 = -3.32, yF = CAB.floor, yK = gold ? -2.86 : -2.6, yW = -1.02, yR = -0.42, gl = mixCol(C.sky, C.white, 0.25);
  const wall = (a, b, ya, yb, cl, par, ka = 1, kb = 1, both = null) => { const A = [a[0] * ka, ya, a[1] * ka], B = [b[0] * ka, ya, b[1] * ka], D = [b[0] * kb, yb, b[1] * kb], E = [a[0] * kb, yb, a[1] * kb]; g.quadAuto(B, A, E, D, cl, par); if (both) g.quadAuto(A, B, D, E, both, par); };
  const post = (p, ya, yb, w = 0.075) => g.box(p[0], ya, p[1], w, w, yb - ya, 0, C.white, LIT, { noTop: true });
  for (let k = 0; k < N16; k++) {
    const a = capAt(k), b = capAt(k + 1), east = k === 15 || k === 0, west = k === 7 || k === 8, S = east ? 2 : west ? 4 : 0, P = (x, glow = 0.35) => [K.PLAIN, x, 3, glow];
    wall(a, b, y0, yF, c, LIT, 0.8, 1); if (S) wall(a, b, yF, yK, c, P(S), 1, 1, C.cream); else wall(a, b, yF, yK, c, LIT, 1, 1, C.cream);
    wall(a, b, yK, yW, gl, P(S + 1, 0.12)); // חלון מהברך ועד התקרה: זכוכית שרואים מבחוץ, ומבפנים הנוף פתוח
    wall(a, b, yW, yW + 0.14, C.white, LIT, 1.02, 1.02, C.cream); // קורת הראש
    wall(a, b, yW + 0.14, yR + 0.06, c, LIT, 1.02, 0.55); g.triAuto([0, yR + 0.16, 0], [b[0] * 0.55, yR + 0.06, b[1] * 0.55], [a[0] * 0.55, yR + 0.06, a[1] * 0.55], c, LIT); // גג
    g.triAuto([0, yW + 0.1, 0], [a[0], yW + 0.1, a[1]], [b[0], yW + 0.1, b[1]], C.cream, LIT); // תקרה
    if (!gold) g.triAuto([0, yF, 0], [b[0], yF, b[1]], [a[0], yF, a[1]], C.woodL, PL); else { wall(a, b, yF, yF, C.gold, PL); g.quadAuto([a[0], yF, a[1]], [a[0] * 0.86, yF, a[1] * 0.86], [b[0] * 0.86, yF, b[1] * 0.86], [b[0], yF, b[1]], C.gold, LIT); }
    if (gold) g.triAuto([0, y0, 0], [a[0] * 0.8, y0, a[1] * 0.8], [b[0] * 0.8, y0, b[1] * 0.8], gl, P(1, 0.12)); else g.triAuto([0, y0, 0], [a[0] * 0.8, y0, a[1] * 0.8], [b[0] * 0.8, y0, b[1] * 0.8], c, LIT);
    if (k % 2 && k !== 15 && k !== 7) post(a, yK, yW); if (k === 1 || k === 15 || k === 7 || k === 9) post(a, yF, yW, 0.09);
  }
  // סיפי הדלתות, ידיות, ספסלים בשני הקצוות, מנורה, מזגן, זרוע התלייה ומספר
  for (const s of [-1, 1]) { g.box(s * 1.3, yF - 0.05, 0, 0.16, 1.5, 0.06, 0, C.steel, PL, { bottom: true }); g.box(0, yF + 0.36, s * 1.1, 1.5, 0.5, 0.09, 0, gold ? C.redD : C.wood, PL, { bottom: true }); g.box(0, yF, s * 1.1, 1.3, 0.08, 0.36, 0, C.steelD, PL); g.beam(s * 1.2, yW + 0.2, 0, s * 0.95, 0, 0, 0.13, C.white, LIT); digits(g, i + 1, 0, (y0 + yK) / 2 + 0.06, s * (CAB.hz + 0.005), s, 0.3, i % 4 === 2 || gold ? C.navy : C.white); }
  g.beam(-0.95, 0, 0, 0.95, 0, 0, 0.17, C.steelD, PL); g.box(0, yW + 0.05, 0, 0.9, 0.24, 0.05, 0, BULB[0], GLOW, { bottom: true }); g.box(0, yR + 0.1, 0.5, 0.7, 0.45, 0.2, 0, C.steel, PL);
  if (gold) { g.cyl(0, yF, 0, 0.05, 0.05, 0.62, 8, C.steel, PL, { noTop: true }); g.cyl(0, yF + 0.62, 0, 0.3, 0.3, 0.04, 14, C.cream, LIT); g.cyl(0.1, yF + 0.66, 0.05, 0.05, 0.045, 0.16, 8, C.orange, LIT); g.cyl(-0.1, yF + 0.66, -0.06, 0.11, 0.13, 0.05, 10, C.white, LIT, { topCol: C.woodL }); }
}
/** לוח המקומות בתא של השחקן: על הקיר מתחת לחלון המערבי ובמזרחי — מפה קטנה עם נקודות */
export function wheelBoard(g) { for (const s of [-1, 1]) { const x = s * 1.12, y = CAB.floor + 0.3; for (const q of [1]) { void q; g.beam(x, y, 0.92 * s, x - s * 0.02, y + 0.42, 0.92 * s, 0.04, C.steelD, PL); } const P = (u, v) => [x - s * (0.02 + v * 0.16), y + 0.4 + v * 0.07, 0.92 * s + u * 0.24]; slab(g, P(-1, 0), P(1, 0), P(1, 1), P(-1, 1), C.navy, LIT); [[-0.6, 0.6, 0], [0, 0.35, 1], [0.55, 0.7, 2]].forEach(([u, v, k]) => { const c = P(u, v); g.box(c[0], c[1] + 0.005, c[2], 0.035, 0.035, 0.015, 0, BULB[k + 1], GLOW); }); } }
/** התאורה של הגלגל, בקבוצות: 0–5 החישוק (נורה מכל שש), 6–10 החישורים (טבעת לכל קבוצה). במישור הגלגל: x — הציר */
export const LIGHT_GROUPS = 11;
const RIM_OUT = 2.09; // פני החישוק החיצוניים
const LED = ['#c4161c', '#b86a00', '#0d9a3a', '#0a74c4', '#7a1fc0', '#b8127a'].map((h) => col(h)); // צבע מלא וכהה: אחרי הזוהר הוא נשאר צבע ולא נהיה לבן
export function wheelLights(g, k) {
  const R = 32, P = (u, a, r) => [u, Math.sin(a) * r, Math.cos(a) * r];
  if (k < 6) { // פס אור לאורך החישוק: 96 קטעים בכל צד, שש קבוצות
    for (let i = k; i < 96; i += 6) { const a = ((i + 0.08) / 96) * Math.PI * 2, b = ((i + 0.92) / 96) * Math.PI * 2; for (const u of [-RIM_OUT, RIM_OUT]) slab(g, P(u, a, R - 0.2), P(u, b, R - 0.2), P(u, b, R + 0.2), P(u, a, R + 0.2), LED[k], GLOW); }
    return;
  }
  const q = k - 6, r0 = 4.6 + q * 5, r1 = r0 + 4.3, X = (r) => 2.72 - (r - 1.9) * 0.0303; // לאורך החישורים: חמש טבעות מהמרכז החוצה
  for (let i = 0; i < 24; i++) for (const s of [-1, 1]) { const a = (i / 24) * Math.PI * 2, w0 = 0.13 / r0, w1 = 0.13 / r1; slab(g, P(s * X(r0), a - w0, r0), P(s * X(r0), a + w0, r0), P(s * X(r1), a + w1, r1), P(s * X(r1), a - w1, r1), LED[(q + (i % 2) * 3) % 6], GLOW); }
}

// ---------- נתז וזיקוקים: עצמות שגדלות ומתכווצות ----------
export function splashFan(g, i) { // נתז: טיפות קטנות בקשתות החוצה (לא במרכז — שם הסירה), ושולי קצף נמוכים
  const L = [K.PLAIN, 0, 3, 0.25]; for (let k = 0; k < 46; k++) { const a = k * 2.39996 + i, q = ((k * 7 + i * 5) % 11) / 10, r = 0.42 + q * 0.62, h = 0.2 + (((k * 5 + i * 3) % 9) / 9) * 0.8 * (1.1 - q * 0.6), d = 0.016 + ((k + i) % 4) * 0.006; g.box(Math.cos(a) * r, h, Math.sin(a) * r, d * 1.3, d * 1.3, d, a, C.foam, L, { bottom: true }); }
  for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, b = a + 0.3, r = 0.62, u = [Math.cos(a) * r, 0, Math.sin(a) * r], v = [Math.cos(b) * r, 0, Math.sin(b) * r], m = (a + b) / 2, t = [Math.cos(m) * 0.92, 0.1 + (k % 3) * 0.05, Math.sin(m) * 0.92]; g.triAuto(u, v, t, C.foam, L); g.triAuto(v, u, t, C.foam, L); }
}
export function firework(g, i) { // כדור ניצוצות ברדיוס 1: פסים שיוצאים מהמרכז
  const n = 70, c = ['#8a4a08', '#8a0f0a', '#0a4a8a', '#0f7a1c', '#5a118a', '#7a6a4a'].map((h) => col(h))[i % 6], c2 = mixCol(c, [1, 1, 1], 0.22);
  for (let k = 0; k < n; k++) { const y = 1 - (2 * (k + 0.5)) / n, r = Math.sqrt(1 - y * y), a = k * 2.39996, d = [Math.cos(a) * r, y, Math.sin(a) * r], w = 0.012, u = [-Math.sin(a) * w, 0, Math.cos(a) * w]; const A = [d[0] * 0.72, d[1] * 0.72, d[2] * 0.72], B = d; slab(g, [A[0] - u[0], A[1], A[2] - u[2]], [A[0] + u[0], A[1], A[2] + u[2]], [B[0] + u[0] * 2, B[1] + w, B[2] + u[2] * 2], [B[0] - u[0] * 2, B[1] - w, B[2] - u[2] * 2], k % 3 ? c : c2, GLOW); }
}
