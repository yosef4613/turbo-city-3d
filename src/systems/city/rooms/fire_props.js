// תחנת הכיבוי — חפצים: קסדה, חליפה תלויה, מגפיים, שק חול, צינור מגולגל, מטף, בלון אוויר, מיטה, משקולות, צלחות… הכול בגאומטריה של הערכה.
import { m } from './kit_mat.js';
import { face, ring, latheX, truck } from './fire_truck.js';
export { face, ring, latheX };

export const C = {
  red: m('flat', '#c02a20', { gloss: 0.5 }), dred: m('flat', '#8e1f18', { gloss: 0.3 }), white: m('flat', '#f3f1ea', { gloss: 0.3 }), dark: m('flat', '#23282e'), black: m('flat', '#121417', { gloss: 0.3 }), chrome: m('metal', '#e8ecef', { gloss: 1 }), steel: m('metal', '#b9c1c8', { gloss: 0.6 }), yel: m('flat', '#e9ec45', { glow: 0.3 }), silv: m('flat', '#e8ecec', { glow: 0.22 }), tan: m('fabric', '#c49a4c'), tan2: m('fabric', '#a87f3a'), brass: m('metal', '#e2b04a', { gloss: 1 }), gold: m('metal', '#d9a93e', { gloss: 0.9 }), oak: m('veneer', '#b07d49', { gloss: 0.3 }), wal: m('veneer', '#6e4a2f', { gloss: 0.3 }), hose: m('fabric', '#e0d2a8'), hoser: m('fabric', '#b5382c'), sand: m('fabric', '#cdb27c'), sand2: m('fabric', '#b99a64'), rubber: m('flat', '#1e2226', { gloss: 0.25 }), yb: m('flat', '#e8b521', { gloss: 0.35 }), navy: m('fabric', '#27395a'), sheet: m('fabric', '#eef0ec'),
};
/** גוף שכבות מלבני: [[y, חצי רוחב, חצי עומק, היסט z]…] מלמטה למעלה */
export function boxLoft(g, x, z, S, mt, cap = true) {
  for (let i = 0; i < S.length - 1; i++) { const [y0, w0, d0, o0 = 0] = S[i], [y1, w1, d1, o1 = 0] = S[i + 1]; for (const s of [-1, 1]) { face(g, [x - w0, y0, z + o0 + s * d0], [x + w0, y0, z + o0 + s * d0], [x + w1, y1, z + o1 + s * d1], [x - w1, y1, z + o1 + s * d1], [0, 0, s], mt, [0.85, 0.85, 1, 1]); face(g, [x + s * w0, y0, z + o0 - d0], [x + s * w0, y0, z + o0 + d0], [x + s * w1, y1, z + o1 + d1], [x + s * w1, y1, z + o1 - d1], [s, 0, 0], mt, 0.88); } }
  if (cap) { const [y, w, d, o = 0] = S[S.length - 1]; g.flat(x - w, z + o - d, x + w, z + o + d, y, mt, true); }
}
/** קסדת כבאי: הראשית במרכז השוליים; הפנים אל ‎-z */
export function helmet(g, x, y, z, c = C.red, k = 1) {
  g.ball(x, y + 0.02 * k, z, 0.128 * k, 0.135 * k, 0.158 * k, c, 12, 6); g.ball(x, y, z + 0.03 * k, 0.165 * k, 0.018 * k, 0.225 * k, c, 14, 2);
  for (let i = 0; i < 4; i++) { const a = -0.9 + i * 0.54, b = a + 0.54, p = (q, r) => [x, y + 0.02 * k + Math.cos(q) * r * k, z + Math.sin(q) * (r + 0.02) * k]; for (const s of [-1, 1]) face(g, [x + s * 0.011 * k, p(a, 0.12)[1], p(a, 0.12)[2]], [x + s * 0.011 * k, p(b, 0.12)[1], p(b, 0.12)[2]], [x + s * 0.007 * k, p(b, 0.162)[1], p(b, 0.162)[2]], [x + s * 0.007 * k, p(a, 0.162)[1], p(a, 0.162)[2]], [s, 0.2, 0], C.brass); face(g, [x - 0.008 * k, p(a, 0.162)[1], p(a, 0.162)[2]], [x + 0.008 * k, p(a, 0.162)[1], p(a, 0.162)[2]], [x + 0.008 * k, p(b, 0.162)[1], p(b, 0.162)[2]], [x - 0.008 * k, p(b, 0.162)[1], p(b, 0.162)[2]], [0, 1, 0], C.brass); }
  boxLoft(g, x, z - 0.162 * k, [[y + 0.01 * k, 0.03 * k, 0.012 * k], [y + 0.05 * k, 0.048 * k, 0.012 * k, 0.008 * k], [y + 0.115 * k, 0.034 * k, 0.012 * k, 0.03 * k]], C.brass); g.box(x, y + 0.045 * k, z - 0.174 * k, 0.035 * k, 0.035 * k, 0.012 * k, C.white, { bottom: true }); g.box(x, y - 0.004 * k, z + 0.02 * k, 0.262 * k, 0.018 * k, 0.32 * k, C.yel, { bottom: true });
}
export function boots(g, x, z, c = C.rubber, trouser = true) {
  for (const s of [-1, 1]) { const q = x + s * 0.09; boxLoft(g, q, z, [[0, 0.055, 0.135, -0.04], [0.09, 0.05, 0.11, -0.02], [0.13, 0.05, 0.06, 0.03], [0.32, 0.055, 0.062, 0.03]], c); g.box(q, 0.005, z - 0.04, 0.118, 0.025, 0.28, C.yb); if (trouser) { boxLoft(g, q, z + 0.03, [[0.24, 0.085, 0.085], [0.34, 0.095, 0.095], [0.42, 0.085, 0.085]], C.tan); boxLoft(g, q, z + 0.03, [[0.29, 0.097, 0.097], [0.325, 0.099, 0.099]], C.yel, false); } }
}
/** מעיל כיבוי תלוי; הגב לקיר (‎+z), תחתית המעיל ב-y */
export function coat(g, x, y, z, c = C.tan) {
  boxLoft(g, x, z, [[y, 0.25, 0.085], [y + 0.36, 0.235, 0.08], [y + 0.62, 0.225, 0.075], [y + 0.74, 0.12, 0.055], [y + 0.8, 0.075, 0.05]], c); for (const [a, h, mt] of [[0.06, 0.05, C.yel], [0.11, 0.025, C.silv], [0.4, 0.05, C.yel], [0.45, 0.025, C.silv]]) boxLoft(g, x, z, [[y + a, 0.252, 0.088], [y + a + h, 0.248, 0.087]], mt, false);
  g.box(x, y + 0.02, z - 0.088, 0.03, 0.7, 0.012, C.dark); for (const s of [-1, 1]) { g.box(x + s * 0.13, y + 0.17, z - 0.09, 0.15, 0.16, 0.03, C.tan2, { bottom: true, bev: 0.008 }); const a = [x + s * 0.21, y + 0.66, z], b = [x + s * 0.315, y + 0.12, z - 0.03]; g.rod(a, b, 0.062, c, 7); const f = (t) => a.map((v, i) => v + (b[i] - v) * t); g.rod(f(0.72), f(0.82), 0.066, C.yel, 7); g.rod(f(0.96), f(1.03), 0.056, C.dark, 7); }
}
/** עמדת חליפה שלמה: מתלה, קסדה על מדף, מעיל, מכנסיים במגפיים ושם */
export function gearSlot(g, x, i, o = {}) {
  g.box(x, 0, 0.02, 0.03, 2.2, 0.36, m('metal', '#7f2a22')); helmet(g, x + 0.39, 2.04, -0.02, [C.red, C.white, C.yb, C.red][i % 4]); if (!o.noCoat) { coat(g, x + 0.39, 0.98, 0.06); } g.rod([x + 0.39, 1.8, 0.2], [x + 0.39, 1.84, 0.04], 0.012, C.chrome, 5); boots(g, x + 0.39, -0.02);
}
export function sack(g, x, y, z, yaw = 0, i = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (lx, ly, lz) => [x + lx * c - lz * s, y + ly, z + lx * s + lz * c], mt = i % 3 === 1 ? C.sand2 : C.sand, N = 8, R = [[-0.34, 0.03, 0.05], [-0.29, 0.07, 0.15], [-0.12, 0.092, 0.19], [0.12, 0.092, 0.19], [0.29, 0.07, 0.15], [0.34, 0.03, 0.05]];
  for (let k = 0; k < R.length - 1; k++) for (let j = 0; j < N; j++) { const a = (j / N) * 6.2832, b = ((j + 1) / N) * 6.2832, q = (r, t) => P(r[0], 0.09 + Math.sin(t) * r[1], Math.cos(t) * r[2]), A = q(R[k], a), B = q(R[k + 1], a), D = q(R[k + 1], b), E = q(R[k], b), md = (a + b) / 2, o = [-Math.cos(md) * s, Math.sin(md) * 1.4, Math.cos(md) * c]; const ao = (t) => 0.62 + 0.38 * (Math.sin(t) * 0.5 + 0.5); face(g, A, B, D, E, o, mt, [ao(a), ao(a), ao(b), ao(b)]); }
  { const a = P(0.33, 0.09, 0), b = P(0.4, 0.1, 0); g.rod(a, b, 0.035, mt, 6); g.rod(P(0.325, 0.09, 0), P(0.345, 0.09, 0), 0.05, C.dred, 6); }
}
/** ערימת שקים: rows שורות, n בשורה, לאורך x */
export function sackPile(g, x, z, n, rows, deep = 1) { let k = 0; for (let r = 0; r < rows; r++) for (let d = 0; d < deep; d++) for (let i = 0; i < n - (r % 2); i++) { k++; sack(g, x - (n * 0.68) / 2 + 0.34 + i * 0.68 + (r % 2) * 0.34, r * 0.165, z + d * 0.38 - (deep - 1) * 0.19, ((k * 7) % 5 - 2) * 0.03, k); } }
export function coil(g, x, y, z, R, mt = C.hose, axis = 'x') { for (let r = R; r > 0.05; r -= 0.055) ring(g, x, y, z, r, 0.029, mt, axis, 14, 3); }
export function extinguisher(g, x, y, z, k = 1) { g.cyl(x, y, z, 0.075 * k, 0.075 * k, 0.4 * k, C.red, 12); g.ball(x, y + 0.4 * k, z, 0.075 * k, 0.05 * k, 0.075 * k, C.red, 12, 4); g.cyl(x, y + 0.42 * k, z, 0.022 * k, 0.022 * k, 0.07 * k, C.chrome, 6); g.box(x, y + 0.49 * k, z - 0.03 * k, 0.03 * k, 0.02 * k, 0.15 * k, C.black, { bottom: true }); g.rod([x, y + 0.46 * k, z], [x + 0.11 * k, y + 0.3 * k, z], 0.013 * k, C.black, 5); g.rod([x + 0.11 * k, y + 0.3 * k, z], [x + 0.095 * k, y + 0.1 * k, z], 0.013 * k, C.black, 5); g.box(x, y + 0.16 * k, z - 0.07 * k, 0.09 * k, 0.12 * k, 0.012 * k, C.white); }
export function airTank(g, x, y, z, c = C.yb) { g.cyl(x, y, z, 0.088, 0.088, 0.44, c, 9, { noTop: true }); g.cyl(x, y + 0.44, z, 0.088, 0.045, 0.045, c, 9); g.cyl(x, y + 0.48, z, 0.026, 0.026, 0.07, C.chrome, 5); g.cyl(x, y + 0.1, z, 0.0905, 0.0905, 0.05, C.dark, 9, { noTop: true }); g.cyl(x, y + 0.3, z, 0.0905, 0.0905, 0.03, C.silv, 9, { noTop: true }); g.box(x, y + 0.53, z, 0.07, 0.03, 0.03, C.black, { bottom: true }); }
/** מסכת אוויר על ראש בובה */
export function mask(g, x, y, z) { g.cyl(x, y, z, 0.09, 0.05, 0.12, C.dark, 12); g.ball(x, y + 0.27, z, 0.1, 0.15, 0.12, m('flat', '#cfc6b6'), 14, 10); g.ball(x, y + 0.27, z - 0.045, 0.095, 0.12, 0.1, m('flat', '#3c5a68', { gloss: 1 }), 12, 8); ring(g, x, y + 0.27, z - 0.075, 0.098, 0.016, C.black, 'z', 16, 5); g.cyl(x, y + 0.13, z - 0.17, 0.035, 0.035, 0.06, C.black, 10); g.rod([x, y + 0.16, z - 0.17], [x + 0.2, y + 0.02, z - 0.12], 0.02, C.black, 6); for (const s of [-1, 1]) g.rod([x + s * 0.09, y + 0.3, z - 0.06], [x + s * 0.09, y + 0.3, z + 0.08], 0.01, C.black, 4); }
/** מיטת כבאי: הראש ב-‎+z. o: {messy, sleeper} */
export function fireBed(g, o = {}) {
  const f = m('metal', '#8f2a22', { gloss: 0.4 }); for (const x of [-0.45, 0.45]) { for (const z of [-0.98, 0.98]) g.box(x, 0, z, 0.05, z > 0 ? 0.95 : 0.62, 0.05, f); g.box(x, 0.26, 0, 0.04, 0.07, 1.96, f, { bottom: true }); }
  for (const [z, h] of [[0.98, 0.88], [-0.98, 0.55]]) { g.box(0, h, z, 0.9, 0.05, 0.04, f, { bottom: true }); for (let i = -2; i <= 2; i++) g.box(i * 0.16, 0.3, z, 0.02, h - 0.3, 0.02, f); }
  g.box(0, 0.32, 0, 0.88, 0.17, 1.9, C.sheet, { bev: 0.04 }); g.box(0, 0.47, 0.72, 0.6, 0.12, 0.34, C.white, { bev: 0.05 }); if (o.noBlanket) return; const b = m('fabric', o.color || '#2c4468');
  if (o.sleeper) { g.ball(0, 0.57, -0.3, 0.37, 0.17, 0.84, b, 12, 6); g.box(0, 0.45, -0.28, 0.93, 0.07, 1.36, b, { bev: 0.03 }); } else { g.box(0, 0.33, -0.2, 0.93, 0.19, 1.5, b, { bev: 0.03 }); g.box(0, 0.505, 0.42, 0.93, 0.025, 0.24, C.sheet, { bev: 0.01 }); g.box(0, 0.523, -0.62, 0.935, 0.004, 0.1, C.red); g.box(0, 0.523, -0.82, 0.935, 0.004, 0.05, C.yb); }
}
export function dumbbell(g, x, y, z, r, c) { latheX(g, x, y, z, [[-0.15, 0.001, c], [-0.15, r, c], [-0.07, r, c], [-0.07, 0.016, C.chrome], [0.07, 0.016, c], [0.07, r, c], [0.15, r, c], [0.15, 0.001, c]], 8); }
export function barbell(g) { latheX(g, 0, 0, 0, [[-0.95, 0.001, C.chrome], [-0.95, 0.022, C.chrome], [0.95, 0.022, C.chrome], [0.95, 0.001, C.chrome]], 8); for (const s of [-1, 1]) for (const [x, r, c] of [[0.66, 0.21, C.red], [0.72, 0.21, C.navy], [0.77, 0.15, C.yb]]) latheX(g, s * x, 0, 0, [[-0.024, 0.02, c], [-0.024, r, c], [0.024, r, c], [0.024, 0.02, c]], 18); }
export function plate(g, x, y, z, food) { g.cyl(x, y, z, 0.08, 0.125, 0.018, C.white, 14, { top: C.white }); if (food) { g.ball(x - 0.03, y + 0.02, z, 0.05, 0.025, 0.045, m('flat', '#d9a24a'), 8, 4); g.ball(x + 0.045, y + 0.02, z + 0.02, 0.035, 0.022, 0.035, m('flat', '#5f9a3e'), 8, 4); g.ball(x + 0.02, y + 0.02, z - 0.045, 0.03, 0.02, 0.03, m('flat', '#c8402c'), 8, 4); } g.box(x + 0.17, y, z, 0.014, 0.006, 0.17, C.chrome); g.box(x - 0.17, y, z, 0.018, 0.006, 0.17, C.chrome); }
export function bowl(g, x, y, z, r, c, fill) { g.cyl(x, y, z, r * 0.55, r, r * 0.55, c, 16, { noTop: true }); g.cyl(x, y + r * 0.4, z, r * 0.86, r * 0.9, 0.012, fill, 16); }
export function bread(g, x, y, z) { g.box(x, y, z, 0.42, 0.02, 0.2, C.oak, { bev: 0.004 }); g.ball(x, y + 0.055, z, 0.17, 0.055, 0.075, m('flat', '#b9742e'), 12, 6); for (let i = -2; i <= 2; i++) g.box(x + i * 0.06, y + 0.1, z, 0.012, 0.012, 0.09, m('flat', '#ecc98a')); }
export function jug(g, x, y, z, c) { g.cyl(x, y, z, 0.06, 0.05, 0.22, m('flat', c, { gloss: 0.8 }), 12); ring(g, x + 0.08, y + 0.12, z, 0.05, 0.01, C.white, 'z', 10, 4); }
export function mug(g, x, y, z, c) { g.cyl(x, y, z, 0.038, 0.042, 0.09, m('flat', c, { gloss: 0.4 }), 10, { top: m('flat', '#4a2f1d') }); }
/** כבאית צעצוע (הכבאית האמיתית, בקנה מידה) */
export function toy(g, k) { const V = g.v; g.v = function (x, y, z, ...r) { return V.call(g, x * k, y * k, z * k, ...r); }; try { truck(g, { kind: 'ladder', toy: true }); } finally { delete g.v; } }
