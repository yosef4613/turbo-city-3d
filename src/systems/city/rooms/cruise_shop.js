// "כוכב הים" — חנות המזכרות (r7-cruise): דלפק זכוכית וקופת פליז, הגה ענק על הקיר, מדפים מוארים, ושני אשנבים אל הים האמיתי.
// הקנייה — במסך הקנייה הגדול (ui/shop); מה שנקנה נשמר ב-R.mem.souvenirs (מזהה → כמות). הצורות הכלליות שכאן משמשות גם את חדר המשחקים.
import { m, C, WALLS, lamp, hoop, disc, porthole, painting, rose } from './cruise_parts.js';
import { ROOM } from './cruise_plan.js';

const P = Math.PI, P2 = P * 2, [X0, Z0, X1, Z1] = ROOM.shop, CX = 7, CZ = 6.35; // CX, CZ — מרכז הדלפק, מול הפתח
const F = (c, o) => m('flat', c, o), RED = F('#c8443a', { gloss: 0.3 }), WHITE = C.white, BLUE = F('#2f78b8', { gloss: 0.3 }), AIR = F('#d3ecf7', { glow: 0.5 }), LIT = F('#ffedc9', { glow: 0.42 }), SEA = F('#3d9cc0', { gloss: 0.5 }), SAND = F('#ead7a6'), YEL = F('#f0b93a', { gloss: 0.2 }), PAPER = F('#fbf7ec');

// ---------- צורות ----------
let Q = 1; const small = () => Q < 0.65, both = () => (small() ? [-1] : [-1, 1]); const seg = (n, lo) => Math.max(lo, Math.round(n * Q));
/** ציור חסכוני: בתוך f כל העיגולים מקבלים פחות צלעות (k) — לסחורה קטנה על מדפים */
export function thin(g, k, f) { const { cyl, rod, ball } = g, q0 = Q; Q = k; g.cyl = (x, y, z, a, b, h, mt, n = 12, o) => cyl.call(g, x, y, z, a, b, h, mt, seg(n, 6), o); g.rod = (a, b, r, mt, n = 6) => rod.call(g, a, b, r, mt, seg(n, 4)); g.ball = (x, y, z, a, b, c, mt, n = 12, w = 8) => ball.call(g, x, y, z, a, b, c, mt, seg(n, 5), seg(w, 3)); try { f(g); } finally { Q = q0; if (q0 === 1) { delete g.cyl; delete g.rod; delete g.ball; } else Object.assign(g, { cyl, rod, ball }); } }
/** עיגול מלא במרחב: מרכז c, שני כיוונים U,V (הפנים — U×V) */
export function fan(g, c, U, V, r, mt, n = 14) {
  n = n > 8 ? seg(n, 8) : n; const N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], o = g.v(c[0], c[1], c[2], N[0], N[1], N[2], 0, 0, mt, 1, 1), f = g.n;
  for (let i = 0; i <= n; i++) { const a = (i / n) * P2, x = Math.cos(a) * r, y = Math.sin(a) * r; g.v(c[0] + U[0] * x + V[0] * y, c[1] + U[1] * x + V[1] * y, c[2] + U[2] * x + V[2] * y, N[0], N[1], N[2], x, y, mt, 1, 1); }
  for (let i = 0; i < n; i++) g.tri(o, f + i, f + i + 1);
}
/** טבעת ממוט במישור U,V */
export function ring(g, c, U, V, r, rad, mt, n = 20, k = 5) { n = seg(n, 7); const p = (i) => { const a = (i / n) * P2, x = Math.cos(a) * r, y = Math.sin(a) * r; return [c[0] + U[0] * x + V[0] * y, c[1] + U[1] * x + V[1] * y, c[2] + U[2] * x + V[2] * y]; }; for (let i = 0; i < n; i++) g.rod(p(i - 0.05), p(i + 1.05), rad, mt, k); }
/** כדור זכוכית: מציירים רק את הדופן הרחוקה (הפנים פנימה), ולכן רואים את מה שבתוכו מכל צד */
export function glassBall(g, x, y, z, rx, ry, rz, mt = AIR, ns = 12, rows = 7) {
  ns = seg(ns, 8); rows = seg(rows, 4); const f = g.n, w = ns + 1; for (let j = 0; j <= rows; j++) { const p = (j / rows) * P, s = Math.sin(p); for (let i = 0; i <= ns; i++) { const a = (i / ns) * P2; g.v(x + s * Math.cos(a) * rx, y + Math.cos(p) * ry, z + s * Math.sin(a) * rz, 0, 1, 0, 0, 0, mt, 1, 1); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < ns; i++) { const a = f + j * w + i; g.tri(a, a + w + 1, a + 1); g.tri(a, a + w, a + w + 1); }
}
/** משולש משני הצדדים */
export function tri2(g, a, b, c, N, mt) { const uv = [a, b, c, c].map((p) => [p[0], p[1]]); g.quad(a, b, c, c, N, mt, uv); g.quad(b, a, c, c, N.map((q) => -q), mt, [uv[1], uv[0], uv[2], uv[2]]); }
/** גוף של ספינה, החרטום ל-‎-z המקומי: L אורך, B רוחב, H גובה; deck — עומק הסיפון מתחת לשפה; rows — [[חלק הגובה, חומר]…] מלמטה למעלה */
export function hull(g, x, y, z, L, B, H, rows, deckM, o = {}) {
  const n = o.n || 10, sheer = o.sheer ?? H * 0.35, prof = (t) => (t > 0.5 ? Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.5) ** 2.2)) : 0.86 + 0.28 * t), P3 = (t, k, s) => { const w = (B / 2) * prof(t) * (0.6 + 0.4 * Math.sqrt(k)), l = L * (1 - 0.13 * (1 - k)), zz = z + L / 2 - 0.04 * L * (1 - k) - l * t; return [x + s * w, y + k * (H + sheer * t * t * t), zz]; };
  let k0 = 0; for (const [kk, mt] of rows) { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; for (const s of [-1, 1]) { const q = [P3(a, k0, s), P3(b, k0, s), P3(b, kk, s), P3(a, kk, s)], ux = q[1][0] - q[0][0], uz = q[1][2] - q[0][2], ll = Math.hypot(ux, uz) || 1, nn = [(-uz / ll) * s, 0, (ux / ll) * s], uv = q.map((p) => [p[2], p[1]]); if (s > 0) g.quad(q[0], q[1], q[2], q[3], nn, mt, uv); else g.quad(q[1], q[0], q[3], q[2], nn, mt, [uv[1], uv[0], uv[3], uv[2]]); } } { const a = P3(0, k0, -1), b = P3(0, k0, 1), c = P3(0, kk, 1), d = P3(0, kk, -1); g.quad(a, b, c, d, [0, 0, 1], mt, [a, b, c, d].map((p) => [p[0], p[1]])); } k0 = kk; }
  const dk = o.deck || 0, kd = 1 - dk / H, D = (t, s) => { const p = P3(t, kd, s); return [p[0] + (x - p[0]) * (dk ? 0.1 : 0), y + H - dk + (dk ? 0 : sheer * t * t * t), dk ? z + (p[2] - z) * 0.95 : p[2]]; };
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, q = [D(a, -1), D(a, 1), D(b, 1), D(b, -1)]; g.quad(q[0], q[1], q[2], q[3], [0, 1, 0], deckM, q.map((p) => [p[2], p[0]])); if (dk) for (const s of [-1, 1]) { const u = [D(a, s), D(b, s), P3(b, 1, s), P3(a, 1, s)], uv = u.map((p) => [p[2], p[1]]); if (s > 0) g.quad(u[1], u[0], u[3], u[2], [-1, 0, 0], o.inM || deckM, [uv[1], uv[0], uv[3], uv[2]], 0.85); else g.quad(u[0], u[1], u[2], u[3], [1, 0, 0], o.inM || deckM, uv, 0.85); } }
  if (dk) { const a = D(0, 1), b = D(0, -1), c = P3(0, 1, -1), d = P3(0, 1, 1); g.quad(a, b, c, d, [0, 0, -1], o.inM || deckM, [a, b, c, d].map((p) => [p[0], p[1]]), 0.85); }
  if (o.rail) for (const s of [-1, 1]) for (let i = 0; i < n; i++) g.rod(P3(Math.max(0, i - 0.06) / n, 1, s), P3(Math.min(n, i + 1.06) / n, 1, s), o.railR || 0.03, o.rail, 6); if (o.rail) g.rod(P3(0, 1, -1), P3(0, 1, 1), o.railR || 0.03, o.rail, 6); return P3;
}
/** הגה של אונייה: 8 זרועות (מסובב ב-22.5°, בלי פס אנכי ואופקי) */
export function helm(g, x, y, z, r, o = {}) {
  const w = o.wood || C.wood, b = o.brass || C.brass, U = [-1, 0, 0], V = [0, 1, 0]; ring(g, [x, y, z], U, V, r * 0.72, r * 0.055, w, o.n || 24, 5); ring(g, [x, y, z - r * 0.05], U, V, r * 0.72, r * 0.018, b, o.n || 24, 3);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * P2 + P / 8, c = Math.cos(a), s = Math.sin(a); g.rod([x + c * r * 0.1, y + s * r * 0.1, z], [x + c * r * 0.72, y + s * r * 0.72, z], r * 0.03, w, 6); g.rod([x + c * r * 0.76, y + s * r * 0.76, z], [x + c * r * 0.97, y + s * r * 0.97, z], r * 0.04, w, 6); g.ball(x + c * r, y + s * r, z, r * 0.05, r * 0.05, r * 0.05, w, 6, 4); }
  g.ball(x, y, z, r * 0.17, r * 0.17, r * 0.09, w, 14, 6); fan(g, [x, y, z - r * 0.095], U, V, r * 0.08, b, 12);
}

// ---------- הסחורה ----------  (x, y תחתית, z; הפנים ל-‎-z)
export const lighthouse = (g, x, y, z, h, n = 8) => { if (small() && h < 0.3) { for (let i = 0; i < 3; i++) g.cyl(x, y + h * 0.23 * i, z, h * (0.17 - i * 0.022), h * (0.148 - i * 0.022), h * 0.23, i % 2 ? WHITE : RED, 6, { noTop: true }); g.cyl(x, y + h * 0.69, z, h * 0.09, h * 0.08, h * 0.13, C.warm, 6, { noTop: true }); g.cyl(x, y + h * 0.82, z, h * 0.115, 0.001, h * 0.15, C.navy, 6); return; } for (let i = 0; i < 4; i++) g.cyl(x, y + h * 0.17 * i, z, h * (0.17 - i * 0.018), h * (0.152 - i * 0.018), h * 0.17, i % 2 ? RED : WHITE, n, { noTop: true }); g.cyl(x, y + h * 0.68, z, h * 0.125, h * 0.125, h * 0.03, C.navy, n); g.cyl(x, y + h * 0.71, z, h * 0.07, h * 0.07, h * 0.13, C.warm, n, { noTop: true }); g.cyl(x, y + h * 0.84, z, h * 0.105, 0.001, h * 0.13, RED, n); };
const liner = (g, x, y, z, s = 1) => { // הדגם של "כוכב הים": 0.6 מ' לאורך x
  g.box(x, y, z, 0.5 * s, 0.025 * s, 0.13 * s, C.woodD, { bev: 0.006 }); for (const k of [-1, 1]) g.box(x + k * 0.14 * s, y + 0.025 * s, z, 0.02 * s, 0.03 * s, 0.06 * s, C.brass);
  const Y = y + 0.05 * s, q = g, ox = q.ox, oz = q.oz, c = q.c, S = q.s, yw = q.yaw, oy = q.oy, w = q.P(x, z); q.at(w[0], w[1], yw + P / 2, oy); hull(q, 0, Y, 0, 0.62 * s, 0.115 * s, 0.08 * s, [[0.3, RED], [1, C.navy]], C.teak, { n: 8, sheer: 0.02 * s }); Object.assign(q, { ox, oz, c, s: S, yaw: yw, oy });
  for (let i = 0; i < 4; i++) { const l = (0.43 - i * 0.05) * s, yy = Y + (0.082 + i * 0.026) * s; g.box(x - 0.025 * s - i * 0.008 * s, yy, z, l, 0.018 * s, (0.09 - i * 0.008) * s, WHITE, { ao: 1 }); g.box(x - 0.025 * s - i * 0.008 * s, yy + 0.018 * s, z, l - 0.012 * s, 0.009 * s, (0.084 - i * 0.008) * s, C.navyD, { ao: 1 }); }
  g.cyl(x - 0.1 * s, Y + 0.185 * s, z, 0.026 * s, 0.022 * s, 0.05 * s, C.navy, 10); g.cyl(x - 0.1 * s, Y + 0.21 * s, z, 0.0255 * s, 0.0245 * s, 0.012 * s, YEL, 10, { noTop: true }); g.rod([x + 0.08 * s, Y + 0.18 * s, z], [x + 0.08 * s, Y + 0.26 * s, z], 0.0035 * s, C.brass, 4);
};
const boat = (g, x, y, z, s = 1, c = RED, sm = PAPER) => { // מפרשית: מפרשים משולשים, בלי מוט רוחבי
  g.box(x, y, z, 0.16 * s, 0.02 * s, 0.09 * s, C.woodD); g.box(x, y + 0.02 * s, z, 0.02 * s, 0.03 * s, 0.03 * s, C.brass); const Y = y + 0.045 * s;
  const { ox, oz, c: cc, s: S, yaw, oy } = g, w = g.P(x, z); g.at(w[0], w[1], yaw + P / 2, oy); hull(g, 0, Y, 0, 0.3 * s, 0.085 * s, 0.06 * s, [[0.45, c], [1, WHITE]], C.teak, { n: 6 }); Object.assign(g, { ox, oz, c: cc, s: S, yaw, oy });
  g.rod([x, Y + 0.05 * s, z], [x, Y + 0.42 * s, z], 0.005 * s, C.wood, 4); tri2(g, [x - 0.012 * s, Y + 0.09 * s, z], [x - 0.135 * s, Y + 0.09 * s, z], [x - 0.012 * s, Y + 0.4 * s, z], [0, 0, -1], sm); tri2(g, [x + 0.14 * s, Y + 0.075 * s, z], [x + 0.014 * s, Y + 0.095 * s, z], [x + 0.014 * s, Y + 0.35 * s, z], [0, 0, -1], sm === PAPER ? c : PAPER);
};
const bottleShip = (g, x, y, z, s = 1, c = RED) => { // בקבוק שוכב על עריסת עץ, ובתוכו ים ומפרשית
  const cy = y + 0.1 * s; for (const k of [-1, 1]) g.box(x + k * 0.09 * s - 0.02 * s, y, z, 0.022 * s, 0.05 * s, 0.12 * s, C.woodD); g.box(x - 0.02 * s, y, z, 0.24 * s, 0.014 * s, 0.05 * s, C.woodD);
  glassBall(g, x - 0.02 * s, cy, z, 0.165 * s, 0.075 * s, 0.075 * s, AIR, 14, 7); g.ball(x - 0.02 * s, cy - 0.037 * s, z, 0.13 * s, 0.03 * s, 0.05 * s, SEA, 10, 4);
  g.rod([x + 0.13 * s, cy, z], [x + 0.2 * s, cy, z], 0.024 * s, F('#b9dcea', { gloss: 0.8 }), 9); ring(g, [x + 0.2 * s, cy, z], [0, 1, 0], [0, 0, 1], 0.024 * s, 0.006 * s, AIR, 9, 4); g.rod([x + 0.2 * s, cy, z], [x + 0.235 * s, cy, z], 0.019 * s, F('#b98452'), 8);
  g.box(x - 0.02 * s, cy - 0.012 * s, z, 0.1 * s, 0.016 * s, 0.026 * s, c, { ao: 1 }); for (const [dx, h] of [[-0.03, 0.055], [0.012, 0.045]]) tri2(g, [x - 0.02 * s + (dx + 0.03) * s, cy + 0.006 * s, z - 0.002], [x - 0.02 * s + (dx - 0.012) * s, cy + 0.006 * s, z - 0.002], [x - 0.02 * s + (dx + 0.026) * s, cy + h * s, z - 0.002], [0, 0, -1], PAPER);
};
const globe = (g, x, y, z, s = 1) => { g.cyl(x, y, z, 0.07 * s, 0.058 * s, 0.045 * s, C.woodD, 14); g.cyl(x, y + 0.045 * s, z, 0.056 * s, 0.056 * s, 0.008 * s, C.brass, 14, { noTop: true }); g.ball(x, y + 0.055 * s, z, 0.05 * s, 0.022 * s, 0.05 * s, F('#eef6fb'), 8, 4); lighthouse(g, x, y + 0.068 * s, z, 0.105 * s, 6); glassBall(g, x, y + 0.115 * s, z, 0.076 * s, 0.076 * s, 0.076 * s); };
const compass = (g, x, y, z, s = 1) => { // מצפן פליז על מעמד קטן, הלוח מול הקונה
  const t = 0.5, U = [-1, 0, 0], V = [0, Math.cos(t), Math.sin(t)], N = [0, Math.sin(t), -Math.cos(t)], c = [x, y + 0.085 * s, z], o = (k) => c.map((v, i) => v + N[i] * k * s); g.box(x, y, z + 0.01 * s, 0.1 * s, 0.018 * s, 0.08 * s, C.woodD, { bev: 0.004 }); g.rod([x, y + 0.018 * s, z + 0.02 * s], [x, y + 0.07 * s, z + 0.012 * s], 0.009 * s, C.brass, 6);
  g.rod(o(-0.022), o(0), 0.074 * s, C.brass, 16); fan(g, o(0.001), U, V, 0.074 * s, C.brass, 16); fan(g, o(0.004), U, V, 0.058 * s, PAPER, 16); const A = (a, r, k = 0.008) => c.map((v, i) => v + N[i] * k * s + (U[i] * Math.cos(a) + V[i] * Math.sin(a)) * r * s); g.quad(A(1.0, 0.05), A(1.0 + P / 2, 0.009), A(1.0 + P / 2, 0.009), A(1.0 - P / 2, 0.009), N, RED, [[0, 0], [0, 0], [0, 0], [0, 0]]); g.quad(A(1.0 + P, 0.05), A(1.0 - P / 2, 0.009), A(1.0 - P / 2, 0.009), A(1.0 + P / 2, 0.009), N, C.navy, [[0, 0], [0, 0], [0, 0], [0, 0]]); fan(g, o(0.01), U, V, 0.007 * s, C.brassD, 6);
};
const scope = (g, x, y, z, s = 1) => { g.cyl(x, y, z, 0.05 * s, 0.045 * s, 0.016 * s, C.woodD, 12); g.rod([x, y, z], [x, y + 0.11 * s, z], 0.007 * s, C.brass, 5); const d = [0.88, 0.47], q = (t) => [x + d[0] * t * s, y + (0.13 + d[1] * t) * s, z]; g.rod(q(-0.14), q(-0.03), 0.017 * s, C.brass, 9); g.rod(q(-0.03), q(0.07), 0.023 * s, C.leather, 9); g.rod(q(0.07), q(0.17), 0.029 * s, C.brass, 10); fan(g, q(0.171), [-d[1], d[0], 0], [0, 0, 1], 0.029 * s, C.navyD, 10); };
const cap = (g, x, y, z, s = 1, stand = true) => { const Y = y + (stand ? 0.15 : 0) * s; if (stand) { g.cyl(x, y, z, 0.06 * s, 0.055 * s, 0.016 * s, C.woodD, 12); g.rod([x, y, z], [x, Y + 0.01 * s, z], 0.012 * s, C.wood, 6); g.ball(x, Y + 0.012 * s, z, 0.075 * s, 0.05 * s, 0.075 * s, C.woodL, 10, 5); } g.cyl(x, Y, z, 0.088 * s, 0.09 * s, 0.036 * s, C.navy, 16, { noTop: true }); g.cyl(x, Y + 0.03 * s, z, 0.092 * s, 0.132 * s, 0.058 * s, WHITE, 16, { noTop: true }); g.cyl(x, Y + 0.088 * s, z, 0.132 * s, 0.1 * s, 0.024 * s, WHITE, 16);
  const vn = small() ? 4 : 6; for (let i = 0; i < vn; i++) { const w = 1.7 / vn, a = -0.85 + i * w, b = a + w, p = (t, r, yy) => [x + Math.sin(t) * r * s, Y + yy * s, z - Math.cos(t) * r * s], q = [p(b, 0.086, 0.006), p(a, 0.086, 0.006), p(a, 0.135, -0.018), p(b, 0.135, -0.018)]; g.quad(q[3], q[2], q[1], q[0], [0, 1, 0], C.dark, [[0, 0], [0, 0], [0, 0], [0, 0]]); g.quad(q[0], q[1], q[2], q[3], [0, -1, 0], C.dark, [[0, 0], [0, 0], [0, 0], [0, 0]]); } g.cyl(x, Y + 0.002 * s, z, 0.0915 * s, 0.0915 * s, 0.008 * s, C.brass, 16, { noTop: true }); g.ball(x, Y + 0.042 * s, z - 0.098 * s, 0.016 * s, 0.018 * s, 0.008 * s, C.brass, 8, 4); };
const mug = (g, x, y, z, s = 1, c = BLUE) => { g.cyl(x, y, z, 0.04 * s, 0.042 * s, 0.09 * s, WHITE, 12, { top: F('#c9d3d8') }); for (const k of small() ? [0.02, 0.058] : [0.014, 0.04, 0.066]) g.cyl(x, y + k * s, z, 0.0425 * s, 0.0432 * s, 0.013 * s, c, 12, { noTop: true }); const h = [[0.04, 0.075], [0.07, 0.068], [0.072, 0.03], [0.04, 0.02]]; for (let i = 0; i < 3; i++) g.rod([x + h[i][0] * s, y + h[i][1] * s, z], [x + h[i + 1][0] * s, y + h[i + 1][1] * s, z], 0.007 * s, WHITE, 5); };
export const dolphin = (g, x, y, z, s = 1, c = F('#5fa9d8'), d = 1) => { const Y = y + 0.075 * s; g.ball(x, Y, z, 0.15 * s, 0.07 * s, 0.062 * s, c, 12, 7); g.ball(x + d * 0.01 * s, Y - 0.018 * s, z, 0.125 * s, 0.055 * s, 0.054 * s, WHITE, 10, 5); g.ball(x + d * 0.115 * s, Y + 0.012 * s, z, 0.062 * s, 0.05 * s, 0.05 * s, c, 9, 6); g.ball(x + d * 0.178 * s, Y - 0.004 * s, z, 0.036 * s, 0.015 * s, 0.018 * s, c, 7, 4); g.rod([x - d * 0.12 * s, Y + 0.005 * s, z], [x - d * 0.19 * s, Y + 0.055 * s, z], 0.02 * s, c, 6); for (const k of [-1, 1]) g.ball(x - d * 0.205 * s, Y + 0.068 * s, z + k * 0.03 * s, 0.026 * s, 0.01 * s, 0.038 * s, c, 7, 4); for (const k of both()) { g.ball(x + d * 0.135 * s, Y + 0.02 * s, z + k * 0.044 * s, 0.008 * s, 0.009 * s, 0.006 * s, C.dark, 5, 4); g.ball(x + d * 0.04 * s, Y - 0.035 * s, z + k * 0.06 * s, 0.024 * s, 0.011 * s, 0.036 * s, c, 6, 4); } tri2(g, [x + d * 0.03 * s, Y + 0.06 * s, z], [x - d * 0.045 * s, Y + 0.06 * s, z], [x - d * 0.04 * s, Y + 0.125 * s, z], [0, 0, -1], c); };
export const plushFish = (g, x, y, z, s = 1, c = YEL, c2 = WHITE) => { const Y = y + 0.075 * s; g.ball(x, Y, z, 0.095 * s, 0.075 * s, 0.05 * s, c, 11, 7); g.ball(x - 0.01 * s, Y, z, 0.022 * s, 0.0755 * s, 0.0515 * s, c2, 8, 7); for (const k of [-1, 1]) g.ball(x - 0.12 * s, Y + k * 0.032 * s, z, 0.036 * s, 0.026 * s, 0.016 * s, c, 7, 4); for (const k of both()) { g.ball(x + 0.06 * s, Y + 0.018 * s, z + k * 0.036 * s, 0.013 * s, 0.013 * s, 0.008 * s, C.dark, 6, 4); } tri2(g, [x + 0.03 * s, Y + 0.065 * s, z], [x - 0.05 * s, Y + 0.06 * s, z], [x - 0.04 * s, Y + 0.115 * s, z], [0, 0, -1], c); };
const NAVYF = m('fabric', '#24497c'), CRM = m('fabric', '#f4ecd8'), SEAF = m('fabric', '#8fc0d4');
const sweaters = (g, x, y, z, i = 0, n = 4) => { const cs = [NAVYF, CRM, NAVYF, SEAF, CRM]; for (let k = 0; k < n; k++) { const Y = y + k * 0.078; g.box(x, Y, z, 0.36, 0.076, 0.27, cs[(k + i) % 5], { bev: 0.028 }); if (cs[(k + i) % 5] === NAVYF) g.box(x, Y + 0.022, z - 0.137, 0.35, 0.012, 0.004, CRM, { ao: 1 }); } };
export function barrel(g, x, z, r = 0.32, h = 0.82, open = true) { const w = m('veneer', '#a86a3a', { gloss: 0.2 }), n = 16; g.cyl(x, 0, z, r * 0.84, r, h * 0.36, w, n, { noTop: true }); g.cyl(x, h * 0.36, z, r, r, h * 0.28, w, n, { noTop: true }); g.cyl(x, h * 0.64, z, r, r * 0.84, h * 0.36, w, n, { top: open ? F('#4a2c18') : C.woodL }); for (const [k, q] of [[0.05, 0.875], [0.3, 0.99], [0.66, 1.008], [0.9, 0.9]]) g.cyl(x, h * k, z, r * q + 0.006, r * q + 0.006, 0.035, C.brassD, n, { noTop: true }); }
export function coil(g, x, y, z, r = 0.2, n = 3, mt = m('fabric', '#d9bd86')) { for (let i = 0; i < n; i++) hoop(g, x, y + 0.024 + i * 0.042, z, r - (i % 2) * 0.012, 0.024, mt, 12, 0, P2, 4); hoop(g, x, y + 0.024 + (n - 1) * 0.042, z, r * 0.62, 0.024, mt, 9, 0, P2, 4); }
/** עוגן בלי מוט רוחבי: טבעת, גזע ושתי זרועות מעוגלות */
export function anchor(g, x, y, z, h, mt = C.brass) { const r = h * 0.03, U = [-1, 0, 0], V = [0, 1, 0]; ring(g, [x, y + h * 0.92, z], U, V, h * 0.075, r * 0.7, mt, 12); g.rod([x, y + h * 0.85, z], [x, y + 0.03, z], r * 1.2, mt, 7); for (const s of [-1, 1]) { let p = [x, y + 0.03, z]; const an = small() ? 3 : 6; for (let i = 1; i <= an; i++) { const a = (i / an) * 1.25, q = [x + s * Math.sin(a) * h * 0.36, y + 0.03 + (1 - Math.cos(a)) * h * 0.4, z]; g.rod(p, q, r * (1.25 - (i / an) * 0.3), mt, 6); p = q; } tri2(g, [p[0] - s * h * 0.12, p[1] - h * 0.01, z], [p[0] + s * h * 0.035, p[1] - h * 0.05, z], [p[0] + s * h * 0.01, p[1] + h * 0.13, z], [0, 0, -1], mt); } }

/** השקית של החנות (מקומי): נייר כחול, ידיות חבל ונייר משי */
function bag(g) { const c = F('#1f4d86'), n = WHITE; g.box(0, 0, 0, 0.3, 0.3, 0.17, c, { noTop: true, ao: 1 }); g.box(0, 0.02, 0, 0.304, 0.03, 0.174, n, { ao: 1, noTop: true }); g.box(0, 0.25, 0, 0.304, 0.014, 0.174, n, { ao: 1, noTop: true }); for (let i = 0; i < 6; i++) { const x = -0.12 + i * 0.048; tri2(g, [x + 0.03, 0.27, (i % 2) * 0.05 - 0.05], [x - 0.03, 0.27, (i % 2) * 0.05 - 0.05], [x + (i % 2 ? 0.012 : -0.012), 0.37, (i % 2) * 0.05 - 0.06], [0, 0, -1], F('#ffffff')); } for (const z of [-0.088, 0.088]) { const p = [[-0.07, 0.27], [-0.05, 0.38], [0.05, 0.38], [0.07, 0.27]]; for (let i = 0; i < 3; i++) g.rod([p[i][0], p[i][1], z], [p[i + 1][0], p[i + 1][1], z], 0.006, m('fabric', '#e8d9b0'), 5); } const U = [-1, 0, 0], V = [0, 1, 0]; fan(g, [0, 0.145, -0.0865], U, V, 0.07, n, 18); for (let i = 0; i < 8; i++) { const a = (i / 8) * P2 + P / 2, r = 0.058, q = (t, k) => [-Math.cos(t) * k, 0.145 + Math.sin(t) * k, -0.089]; g.quad([0, 0.145, -0.089], q(a - P / 8, 0.028), q(a, r), q(a + P / 8, 0.028), [0, 0, -1], i % 2 ? C.gold : C.navy, [[0, 0], [0, 0], [0, 0], [0, 0]]); } }

// ---------- מה מוכרים ----------
export const SOUVENIRS = [
  { id: 'liner', name: 'דגם של כוכב הים', price: 320, note: 'כל הסיפונים, והארובה הכחולה', say: 'הדגם הכי יפה בחנות. לשים אותו גבוה, שכולם יראו.', draw: (g) => liner(g, 0, 0, 0, 0.6) },
  { id: 'compass', name: 'מצפן פליז', price: 180, note: 'מחט אדומה שמראה צפון', say: 'מצפן של ימאים. איתו תמיד מוצאים את הדרך הביתה.', draw: (g) => compass(g, 0, 0, 0, 1.5) },
  { id: 'bottle', name: 'אונייה בבקבוק', price: 140, note: 'עבודת יד, על מעמד עץ', say: 'וכולם שואלים איך היא נכנסה לשם. זה הסוד של הים.', draw: (g) => bottleShip(g, 0, 0, 0, 0.95) },
  { id: 'cap', name: 'כובע קברניט', price: 110, note: 'לבן, עם סמל זהב', say: 'יפה לך! רק שהקברניט לא יתבלבל ביניכם.', draw: (g) => cap(g, 0, 0, 0, 0.95) },
  { id: 'globe', name: 'כדור מגדלור', price: 75, note: 'מנערים, ויורד שלג', say: 'תנער אותו, ושלג יורד על המגדלור. גם באמצע הקיץ.', draw: (g) => globe(g, 0, 0, 0, 1.5) },
  { id: 'dolphin', name: 'דולפין מבד', price: 60, note: 'רך, טוב לחיבוק', say: 'הדולפין הזה אוהב ילדים. עטפתי אותו יפה.', draw: (g) => dolphin(g, 0, 0, 0, 0.9) },
  { id: 'mug', name: 'ספל כחול', price: 35, note: 'פסים של מלחים', say: 'ספל לקפה של הבוקר, עם פסים כמו של מלחים.', draw: (g) => mug(g, 0, 0, 0, 1.7) },
];
/** המזכרות שיוסף קנה: { מזהה: כמות } (נשמר עם המשחק) */
export const owned = (R) => R.mem.souvenirs || (R.mem.souvenirs = {});

function openShop(R) {
  const have = owned(R);
  R.menu('חנות המזכרות', SOUVENIRS.map((q) => {
    const has = have[q.id] > 0, state = has ? 'כבר אצלך' : undefined;
    return { label: has ? `${q.name} · ${state}` : `${q.name} · ₪${q.price} — ${q.note}`, item: { name: q.name, price: q.price, note: q.note, state }, run: () => {
      if (have[q.id] > 0) { R.say('shop_seller', 'את זה כבר קנית אצלי. אולי משהו אחר?'); return; }
      if (R.pay(q.price, 'souvenir')) bought(R, q);
    } };
  }));
}
/** עוטפים: המזכרת עומדת על הדלפק, ונכנסת לשקית */
function bought(R, q) {
  const have = owned(R); have[q.id] = (have[q.id] || 0) + 1; R.sfx('spend'); hideWrap(R); const it = R.props['shop_it_' + q.id], b = R.props.shop_bag, T = BAG; it.hidden = b.hidden = false; b.position.set(T.x, T.y, T.z); b.scale.set(1.35, 1.12, 1.45); it.position.set(T.x + 0.4, T.y, T.z + 0.02);
  R.say('shop_seller', q.say, 4.5); const me = R.people.get('shop_seller'); if (me) me.anim.gesture('thanks', 1.4);
  R.slide(it, { x: T.x + 0.3, y: T.y + 0.5, z: T.z }, 0.9, () => R.slide(it, { x: T.x, y: T.y + 0.46, z: T.z }, 0.35, () => R.slide(it, { x: T.x, y: T.y + 0.25, z: T.z }, 0.5, () => R.sfx('place'))));
}
function hideWrap(R) { for (const q of SOUVENIRS) { const o = R.props['shop_it_' + q.id]; if (o) o.hidden = true; } if (R.props.shop_bag) R.props.shop_bag.hidden = true; }
const BAG = { x: CX + 0.72, y: 1.042, z: CZ + 0.06 };

// ---------- החדר ----------
/** ארון תצוגה מואר: בסיס עם דלתות כחולות, שלושה מדפים מוארים. rows — שלוש פונקציות (g, y, w), מלמטה למעלה */
function bay(K, side, u, w, rows) {
  K.put(K.wall(side, u, 0.2), w, 0.4, 2.62, (g) => {
    g.box(0, 0, 0.02, w, 0.09, 0.34, C.woodD); g.box(0, 0.09, 0, w, 0.69, 0.38, C.wood); g.box(0, 0.78, -0.01, w, 0.035, 0.42, C.woodD, { bev: 0.008 });
    for (const s of [-1, 1]) { const x = s * w / 4; g.box(x, 0.14, -0.195, w / 2 - 0.07, 0.59, 0.016, C.navy, { ao: 1 }); g.box(x, 0.2, -0.205, w / 2 - 0.2, 0.47, 0.012, F('#1d4475', { gloss: 0.2 }), { ao: 1 }); g.ball(x - s * (w / 4 - 0.075), 0.44, -0.215, 0.016, 0.016, 0.016, C.brass, 5, 3); }
    g.plane(0, 0.81, 0.148, w - 0.06, 1.72, LIT); for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.02), 0.8, 0, 0.04, 1.74, 0.38, C.wood); g.box(s * (w / 2 - 0.02), 0.8, -0.193, 0.045, 1.74, 0.012, C.brass, { ao: 1 }); }
    for (const y of [1.36, 1.92]) { g.box(0, y, 0, w - 0.08, 0.03, 0.34, C.woodL, { bottom: true, ao: 1 }); g.box(0, y + 0.002, -0.172, w - 0.08, 0.026, 0.008, C.brass, { ao: 1 }); g.box(0, y - 0.014, -0.13, w - 0.12, 0.014, 0.03, C.warm, { bottom: true, ao: 1 }); for (let i = 0; i < 3; i++) g.box((i - 1) * w * 0.29, y - 0.012, -0.178, 0.085, 0.045, 0.005, PAPER, { ao: 1 }); }
    g.box(0, 2.5, -0.01, w, 0.12, 0.42, C.wood, { bottom: true, bev: 0.02 }); g.box(0, 2.485, -0.13, w - 0.12, 0.015, 0.03, C.warm, { bottom: true, ao: 1 });
    thin(g, 0.5, () => rows.forEach((f, i) => f && f(g, [0.815, 1.39, 1.95][i], w)));
  });
}
const row = (n, f, pad = 0.05) => (g, y, w) => { const L = w - 0.08 - pad * 2; for (let i = 0; i < n; i++) f(g, -L / 2 + (L * (i + 0.5)) / n, y, -0.02, i); };
/** גגון פסים כחול־לבן מעל ארונות לאורך קיר: מ-u0 ל-u1 */
function awning(K, side, u0, u1) {
  const L = u1 - u0, n = Math.round(L / 0.24), w = L / n, p = K.wall(side, (u0 + u1) / 2, 0); K.put(p, 0, 0, 0, (g) => {
    const y0 = 2.72, y1 = 3.1, z0 = -0.66, z1 = -0.005; for (let i = 0; i < n; i++) {
      const a = -L / 2 + i * w, b = a + w, mt = i % 2 ? F('#f8f5ec') : F('#1f4d86'), uv = [[0, 0], [0, 0], [0, 0], [0, 0]]; g.quad([b, y0, z0], [a, y0, z0], [a, y1, z1], [b, y1, z1], [0, 0.86, -0.5], mt, uv); g.quad([a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1], [0, -0.86, 0.5], mt, uv, 0.8);
      const h = 0.13; for (const s of [1, -1]) { const q = [[a, y0], [a, y0 - h * 0.55], [a + w * 0.22, y0 - h * 0.92], [b - w * 0.22, y0 - h * 0.92], [b, y0 - h * 0.55], [b, y0]].map(([x, y]) => [x, y, z0]); for (let k = 1; k < 5; k++) { const t = s > 0 ? [q[0], q[k + 1], q[k]] : [q[0], q[k], q[k + 1]]; g.quad(t[2], t[1], t[0], t[0], [0, 0, -s], mt, uv); } }
    } g.rod([-L / 2, y0, z0], [L / 2, y0, z0], 0.014, C.brass, 6);
    for (const s of [-1, 1]) tri2(g, [s * L / 2, y0, z0], [s * L / 2, y0, z1], [s * L / 2, y1, z1], [s, 0, 0], F('#1f4d86'));
  });
}
/** שולחן עגול בשתי קומות */
function island(K, x, z, r, low, top) {
  K.put([x, z, 0], r * 2 - 0.1, r * 2 - 0.1, 0.8, (g) => {
    g.cyl(0, 0, 0, r * 0.62, r * 0.6, 0.08, C.woodD, 22); g.cyl(0, 0.08, 0, r * 0.52, r * 0.52, 0.56, C.navy, 22, { noTop: true }); for (const y of [0.1, 0.6]) g.cyl(0, y, 0, r * 0.53, r * 0.53, 0.022, C.brass, 22, { noTop: true });
    g.cyl(0, 0.64, 0, r * 0.94, r, 0.04, C.woodD, 28, { bottom: true, noTop: true }); g.cyl(0, 0.68, 0, r, r, 0.035, C.wood, 28); g.cyl(0, 0.688, 0, r + 0.006, r + 0.006, 0.018, C.brass, 28, { noTop: true });
    g.cyl(0, 0.715, 0, r * 0.4, r * 0.38, 0.3, C.wood, 18, { noTop: true }); g.cyl(0, 1.01, 0, r * 0.52, r * 0.52, 0.03, C.woodL, 20, { bottom: true }); g.cyl(0, 1.016, 0, r * 0.53, r * 0.53, 0.014, C.brass, 20, { noTop: true });
    thin(g, 0.6, () => low(g, 0.716, r * 0.74)); top(g, 1.041, r);
  });
}
/** על עיגול: כל חפץ פונה החוצה */
const around = (g, n, r, f, a0 = 0) => { const { ox, oz, c, s, yaw, oy } = g; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * P2; g.at(ox + Math.sin(yaw + a) * r, oz - Math.cos(yaw + a) * r, yaw + a, oy); f(g, i); } Object.assign(g, { ox, oz, c, s, yaw, oy }); };

function lantern(K, x, z, y) { K.put([x, z, 0], 0, 0, 0, (g) => { g.rod([0, y + 0.42, 0], [0, 3.6, 0], 0.009, C.brass, 5); g.cyl(0, 3.55, 0, 0.05, 0.07, 0.05, C.brass, 9, { bottom: true }); g.cyl(0, y, 0, 0.12, 0.13, 0.03, C.brass, 9, { bottom: true }); g.cyl(0, y + 0.03, 0, 0.085, 0.085, 0.22, C.globe, 9, { noTop: true }); for (let i = 0; i < 6; i++) { const a = (i / 6) * P2; g.rod([Math.cos(a) * 0.112, y + 0.02, Math.sin(a) * 0.112], [Math.cos(a) * 0.112, y + 0.27, Math.sin(a) * 0.112], 0.007, C.brass, 4); } for (const k of [0.1, 0.18]) g.cyl(0, y + k, 0, 0.115, 0.115, 0.01, C.brass, 9, { noTop: true }); g.cyl(0, y + 0.26, 0, 0.14, 0.05, 0.1, C.brass, 9, { bottom: true }); g.ball(0, y + 0.38, 0, 0.03, 0.04, 0.03, C.brass, 6, 4); }); }
/** צדי הלוח שמחזיק אשנב, שלא רואים רווח בינו לבין הקיר */
export const plateEdge = (K, p, w, y, mt, sill) => K.put(p, 0, 0, 0, (g) => { const a = w / 2 + 0.05; for (const s of [-1, 1]) g.box(s * a, y - 0.05, -0.022, 0.02, w + 0.1, 0.056, mt, { ao: 1 }); g.box(0, y + w + 0.04, -0.022, w + 0.12, 0.02, 0.056, mt, { ao: 1, bottom: true }); g.box(0, y - 0.075, -0.085, w + 0.26, 0.1, 0.19, sill, { bev: 0.015, bottom: true, ao: 1 }); });
/** מסגרת לפתח אל הלובי, ושלט מעליו (בצד של הלובי) */
export function portal(K, x, z, w, h, mt, trim, sign) {
  K.put([x, z, 0], 0, 0, 0, (g) => { for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.05), 0, 0, 0.12, h, 0.3, mt, { noTop: true }); g.box(s * (w / 2 - 0.05), 0, 0, 0.16, 0.16, 0.34, trim); g.box(s * (w / 2 - 0.115), 0.16, 0, 0.012, h - 0.2, 0.05, trim, { ao: 1 }); } g.box(0, h - 0.1, 0, w, 0.14, 0.3, mt, { bottom: true }); g.box(0, h - 0.115, 0, w - 0.24, 0.016, 0.05, trim, { bottom: true, ao: 1 }); g.box(0, h + 0.04, 0, w + 0.14, 0.05, 0.36, trim, { bottom: true }); });
  if (sign) K.sign({ x, z: z + 0.1, y: h + 0.2, w: 2.5, h: 0.5, yaw: P, px: 380, glow: 0.3, room: 'lobby', ...sign });
}
const FONT = 'Rubik, Assistant, "Arial Hebrew", Arial, sans-serif';
/** שלט: רקע, מסגרת, כיתוב, וכוכב מכל צד */
export const plate = (text, bg, fg, star, k = 0.58) => (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = star; c.lineWidth = h * 0.04; c.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14); c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fg; c.font = `800 ${h * k}px ${FONT}`; const t = c.measureText(text).width; if (t > w * 0.72) c.font = `800 ${(h * k * w * 0.72) / t}px ${FONT}`; c.fillText(text, w / 2, h * 0.53); for (const s of [-1, 1]) rose(c, w / 2 + s * (w / 2 - h * 0.45), h / 2, h * 0.27, star, fg); };
/** לוח גלויות: 3×3 נופים מצוירים */
function postcards(c, w, h) { c.fillStyle = '#7a4a2a'; c.fillRect(0, 0, w, h); const n = 3, W = w / n, H = h / 4; for (let i = 0; i < 12; i++) { const x = (i % n) * W + W * 0.07, y = Math.floor(i / n) * H + H * 0.1, a = W * 0.86, b = H * 0.76, k = (i * 5) % 4; c.fillStyle = '#fffdf4'; c.fillRect(x, y, a, b); const X = x + a * 0.05, Y = y + b * 0.07, A = a * 0.9, B = b * 0.86; c.fillStyle = ['#8fcbe6', '#f3b06a', '#bfe3ea', '#5f8fc0'][k]; c.fillRect(X, Y, A, B); c.fillStyle = ['#2f86a8', '#8a5a78', '#3aa0b0', '#1f4a78'][k]; c.fillRect(X, Y + B * 0.6, A, B * 0.4);
  if (k === 0) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(X + A * 0.5, Y + B * 0.15); c.lineTo(X + A * 0.75, Y + B * 0.66); c.lineTo(X + A * 0.5, Y + B * 0.66); c.fill(); c.fillStyle = '#c8443a'; c.fillRect(X + A * 0.3, Y + B * 0.69, A * 0.46, B * 0.08); } else if (k === 1) { c.fillStyle = '#fff0b8'; c.beginPath(); c.arc(X + A * 0.5, Y + B * 0.55, B * 0.16, P, 0); c.fill(); } else if (k === 2) { c.fillStyle = '#ead7a6'; c.fillRect(X, Y + B * 0.82, A, B * 0.18); c.fillStyle = '#4f8f4a'; c.beginPath(); c.ellipse(X + A * 0.7, Y + B * 0.6, A * 0.24, B * 0.2, 0, P, 0); c.fill(); } else for (let j = 0; j < 4; j++) { c.fillStyle = j % 2 ? '#c8443a' : '#fff'; c.fillRect(X + A * 0.44, Y + B * (0.62 - j * 0.12), A * 0.12, B * 0.13); } } }

function shop(K) {
  const g = K.G; portal(K, CX, Z1, 3, 2.75, C.wood, C.brass, { draw: plate('חנות המזכרות', '#16355f', '#ffe2a6', '#cf9b3c') });
  // רצפה: שטיח כחול מהפתח אל הדלפק, עם שושנת רוחות
  g.at(0, 0, 0, 0); g.flat(CX - 1.2, 7.35, CX + 1.2, 12.3, 0.012, m('carpet', '#d3b57c'), true); g.flat(CX - 1.12, 7.43, CX + 1.12, 12.22, 0.016, m('carpet', '#28548c'), true); disc(g, CX, 0.02, 9.9, 0, 0.92, m('carpet', '#f3e8cc'), true, 28); K.sign({ flat: true, x: CX, z: 9.9, y: 0.01, w: 1.7, h: 1.7, yaw: 0, px: 230, draw: (c, w) => { c.fillStyle = '#f1e5c8'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill(); rose(c, w / 2, w / 2, w * 0.47, '#1d3f6e', '#c9a04a'); } });
  // קורות עץ בתקרה, וחבל עם דגלונים
  for (const z of [5.1, 7.9, 10.7]) { g.box((X0 + X1) / 2, 3.44, z, X1 - X0 - 0.16, 0.16, 0.2, C.wood, { bottom: true, ao: 0.95 }); }
  for (const [z, k] of [[7.9, 0], [10.7, 3]]) { const n = 16, cs = [BLUE, YEL, RED, WHITE], y = (t) => 3.42 - Math.sin(((t * 2) % 1) * P) * 0.26, x = (t) => X0 + 0.15 + t * (X1 - X0 - 0.3); for (let i = 0; i < n; i++) g.rod([x(i / n), y(i / n), z - 0.12], [x((i + 1) / n), y((i + 1) / n), z - 0.12], 0.007, C.white, 3); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = x(t - 0.018), b = x(t + 0.018); tri2(g, [b, y(t + 0.018), z - 0.12], [a, y(t - 0.018), z - 0.12], [(a + b) / 2, y(t) - 0.27, z - 0.12], [0, 0, -1], cs[(i + k) % 4]); } }
  // הקיר הראשי: ארונות מוארים משני צידי ההגה, וגגון פסים
  const U = (x) => x - X0, side = 5.68, mm = 1.37; // u של הקיר הצפוני = x - X0
  bay(K, 'n', U(side - mm * 2.5), mm, [row(2, (q, x, y, z, i) => liner(q, x, y, z, i ? 0.85 : 0.95)), row(3, (q, x, y, z, i) => boat(q, x, y, z, 1, [RED, BLUE, YEL][i])), row(3, (q, x, y, z, i) => boat(q, x, y, z, 0.95, [C.navy, RED, SEA][i], PAPER))]);
  bay(K, 'n', U(side - mm * 1.5), mm, [row(3, (q, x, y, z, i) => bottleShip(q, x, y + 0.02, z, 0.95, [RED, C.navy, YEL][i])), row(4, (q, x, y, z) => compass(q, x, y, z, 1.55)), row(3, (q, x, y, z) => scope(q, x, y, z, 1.25))]);
  bay(K, 'n', U(side - mm * 0.5), mm, [row(6, (q, x, y, z, i) => { mug(q, x, y, z, 1.25, i % 2 ? RED : BLUE); mug(q, x, y + 0.114, z, 1.25, i % 2 ? BLUE : RED); }), row(4, (q, x, y, z) => globe(q, x, y, z, 1.35)), row(3, (q, x, y, z, i) => (i === 1 ? lighthouse(q, x, y, z, 0.42, 12) : globe(q, x, y, z, 1.6)))]);
  const e0 = 8.32, ew = (X1 - 0.09 - e0) / 2;
  bay(K, 'n', U(e0 + ew * 0.5), ew, [row(2, (q, x, y, z, i) => dolphin(q, x, y, z, 1.35, F(i ? '#7d9bd0' : '#5fa9d8'), i ? -1 : 1)), row(4, (q, x, y, z, i) => plushFish(q, x, y, z, 1.35, [YEL, F('#f08a5a'), F('#5cc0b0'), F('#e2708a')][i])), row(3, (q, x, y, z) => cap(q, x, y, z, 1.45))]);
  bay(K, 'n', U(e0 + ew * 1.5), ew, [row(3, (q, x, y, z, i) => sweaters(q, x, y, z, i)), row(3, (q, x, y, z, i) => sweaters(q, x, y, z, i + 2)), row(2, (q, x, y, z, i) => bottleShip(q, x, y, z, 1.35, i ? BLUE : RED))]);
  awning(K, 'n', U(X0 + 0.09), U(side)); awning(K, 'n', U(e0), U(X1 - 0.09));
  const wl = K.wall('n', U(CX), 0.02); K.put(wl, 0, 0, 0, (q) => { q.box(0, 0.12, 0, 2.5, 2.62, 0.1, C.navy, { ao: 1, bottom: true }); for (const s of [-1, 1]) q.box(s * 1.25, 0, -0.03, 0.1, 2.8, 0.14, C.wood, { ao: 1 }); q.box(0, 2.72, -0.03, 2.6, 0.1, 0.16, C.wood, { bottom: true }); for (const s of [-1, 1]) q.box(s * 1.14, 0.95, -0.055, 0.02, 1.72, 0.02, C.brass, { ao: 1 }); for (const y of [0.95, 2.65]) q.box(0, y, -0.055, 2.3, 0.02, 0.02, C.brass, { ao: 1 }); helm(q, 0, 1.79, -0.13, 0.78); });
  K.sign({ x: wl.x, z: wl.z + 0.02, y: 2.87, w: 2.5, h: 0.52, yaw: P, px: 400, glow: 0.4, draw: plate('מזכרות מהים', '#16355f', '#ffe2a6', '#cf9b3c') });
  // הדלפק: בסיס עץ, ויטרינה מוארת, וקופת פליז
  K.put([CX, CZ, P], 3.4, 0.76, 1.06, (q) => {
    q.box(0, 0, 0.02, 3.3, 0.08, 0.64, C.woodD); q.box(0, 0.08, 0, 3.4, 0.4, 0.72, C.wood); q.box(0, 0.48, 0, 3.44, 0.035, 0.76, C.brass); for (let i = 0; i < 5; i++) { const x = -1.32 + i * 0.66; q.box(x, 0.13, -0.366, 0.58, 0.3, 0.014, C.navy, { ao: 1, bev: 0.004 }); }
    q.box(0, 0.515, 0, 3.3, 0.012, 0.66, F('#fff3d8', { glow: 0.3 })); q.plane(0, 0.52, 0.32, 3.36, 0.46, F('#ffeccb', { glow: 0.35 })); q.box(0, 0.5, 0.345, 3.4, 0.5, 0.03, C.wood); for (const s of [-1, 1]) for (const z of [-0.35, 0.33]) q.box(s * 1.685, 0.515, z, 0.03, 0.47, 0.03, C.brass); for (const x of [-0.57, 0.57]) q.box(x, 0.515, -0.352, 0.018, 0.47, 0.018, C.brass, { ao: 1 }); q.box(0, 0.96, -0.32, 3.3, 0.018, 0.03, C.warm, { bottom: true, ao: 1 }); q.box(0, 0.978, 0, 3.5, 0.06, 0.8, C.wood, { bev: 0.015, bottom: true }); q.box(0, 0.988, 0, 3.515, 0.02, 0.815, C.brass, { ao: 1, bottom: true });
    for (const [x, f, k] of [[-1.45, compass, 1.5], [-1.15, compass, 1.2], [-0.8, globe, 1.3], [-0.32, bottleShip, 1.2], [0.18, scope, 1], [0.92, liner, 0.95], [1.5, globe, 1.3]]) thin(q, 0.62, () => f(q, x, 0.53, 0, k));
    // קופה: הכפתורים אל המוכר
    { const w = q.P(1.12, 0.08); q.at(w[0], w[1], 0); } const b = m('metal', '#c4954a', { gloss: 0.9 }), d = C.brassD; q.box(0, 1.038, 0, 0.44, 0.12, 0.4, C.woodD, { bev: 0.01 }); q.box(0, 1.158, 0.02, 0.4, 0.2, 0.28, b, { bev: 0.05 }); q.box(0, 1.33, 0.06, 0.34, 0.15, 0.13, b, { bev: 0.03 }); q.box(0, 1.35, 0.126, 0.27, 0.09, 0.012, F('#fdf6de', { glow: 0.3 }), { ao: 1 }); q.box(0, 1.35, -0.006, 0.27, 0.09, 0.012, F('#fdf6de', { glow: 0.3 }), { ao: 1 }); q.box(0, 1.06, 0.205, 0.3, 0.07, 0.012, d, { ao: 1 }); q.box(0, 1.2, 0.163, 0.3, 0.1, 0.01, d, { ao: 1 }); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) q.box(-0.1 + j * 0.066, 1.18 + i * 0.04, -0.13 - (2 - i) * 0.025, 0.036, 0.03, 0.036, WHITE, { ao: 1 }); q.rod([0.21, 1.2, 0], [0.27, 1.3, -0.05], 0.01, d, 5); q.ball(0.27, 1.31, -0.05, 0.024, 0.024, 0.024, C.woodD, 8, 5);
  });
  { const f = (lx, lz) => K.pt([CX, CZ, P], lx, lz), a = f(0, -0.362); K.glass(a.x, 0.515, a.z, 3.34, 0.46, P); for (const s of [-1, 1]) { const e = f(s * 1.69, 0); K.glass(e.x, 0.515, e.z, 0.66, 0.46, P / 2); } }
  K.put([CX, CZ, P], 0, 0, 0, (q) => { q.cyl(-1.53, 1.038, 0, 0.13, 0.12, 0.02, C.brass, 16); globe(q, -1.53, 1.058, 0, 1.7); q.box(0.55, 1.038, 0.12, 0.3, 0.012, 0.22, C.leatherN); q.box(0.55, 1.05, 0.12, 0.24, 0.012, 0.17, m('paper', '#ffffff')); q.cyl(0.14, 1.038, -0.2, 0.075, 0.1, 0.07, SEA, 14, { top: C.navyD }); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.02 + i * 0.006; q.ball(0.14 + Math.cos(a) * r, 1.115, -0.2 + Math.sin(a) * r, 0.021, 0.018, 0.021, [RED, YEL, WHITE][i % 3], 6, 4); } });
  for (const x of [CX - 1.15, CX + 1.15]) lantern(K, x, CZ, 2.35);
  // שני שולחנות עגולים
  island(K, 3.75, 8.9, 0.78, (q, y, r) => around(q, 8, r, (a, i) => { if (i % 2) plushFish(a, 0, y, 0, 1.25, [YEL, F('#f08a5a'), F('#5cc0b0'), F('#e2708a')][(i - 1) / 2]); else dolphin(a, 0, y, 0, 1.0, F(i % 4 ? '#7d9bd0' : '#5fa9d8')); }, 0.2), (q, y) => lighthouse(q, 0, y, 0, 0.72, 13));
  island(K, 9.45, 8.55, 0.74, (q, y, r) => around(q, 6, r, (a, i) => { if (i % 2) globe(a, 0, y, 0, 1.45); else for (const k of [-0.09, 0.09]) mug(a, k, y, 0, 1.2, i % 4 ? RED : BLUE); }, 0.5), (q, y) => liner(q, 0, y, 0, 1.15));
  // הקיר המערבי: סוודרים, כובעים וספלים; ציור; עוגן וחבלים
  const V = (z) => Z1 - z; // u של הקיר המערבי
  bay(K, 'w', V(5.6), 1.5, [row(3, (q, x, y, z, i) => sweaters(q, x, y, z, i + 1)), row(3, (q, x, y, z, i) => sweaters(q, x, y, z, i + 3)), row(4, (q, x, y, z) => cap(q, x, y, z, 1.3))]);
  bay(K, 'w', V(7.1), 1.5, [row(2, (q, x, y, z, i) => liner(q, x, y, z, i ? 0.95 : 0.9)), row(3, (q, x, y, z, i) => bottleShip(q, x, y + 0.02, z, 1.05, [YEL, RED, C.navy][i])), row(5, (q, x, y, z, i) => (i % 2 ? scope(q, x, y, z, 0.95) : compass(q, x, y, z, 1.5)))]);
  awning(K, 'w', V(7.86), V(4.84)); painting(K, K.wall('w', V(9.4), 0.02), 1.7, 1.1, 1.45, 'lighthouse');
  { const p = K.wall('w', V(11.55), 0.03); K.put(p, 0, 0, 0, (g0) => thin(g0, 0.6, (q) => { q.box(0, 1.1, 0.01, 1.2, 1.5, 0.05, C.woodL, { bottom: true, ao: 1, bev: 0.01 }); for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) { const x = -0.48 + j * 0.19, y = 2.4 - i * 0.44, c = [RED, BLUE, YEL, SEA, C.navy][(i * 2 + j) % 5]; q.rod([x, y, 0.0], [x, y + 0.012, -0.05], 0.006, C.brass, 4); q.rod([x, y, -0.045], [x, y - 0.09, -0.045], 0.004, C.brass, 3); if ((i + j) % 3 === 0) anchor(q, x, y - 0.24, -0.045, 0.16); else if ((i + j) % 3 === 1) { q.ball(x, y - 0.13, -0.045, 0.03, 0.045, 0.014, c, 8, 5); q.ball(x, y - 0.185, -0.045, 0.018, 0.02, 0.01, c, 6, 4); } else { ring(q, [x, y - 0.135, -0.045], [-1, 0, 0], [0, 1, 0], 0.034, 0.012, c, 10, 4); } } })); K.sign({ text: 'מחזיקי מפתחות', x: p.x + 0.04, z: p.z, y: 2.63, w: 1.1, h: 0.22, yaw: p.yaw, bg: '#16355f', fg: '#ffe2a6' }); }
  // הקיר המזרחי: שני אשנבים, עוגן, ספסל וטלסקופ אל הים
  for (const z of WZ) { const p = K.wall('e', z - Z0, 0); porthole(K, p, 1.7, 0.95, WALL); plateEdge(K, p, 1.7, 0.95, EDGE, C.wood); }
  K.put(K.wall('e', 7.95 - Z0, 0.03), 0, 0, 0, (q) => { anchor(q, 0, 1.25, -0.02, 1.05, C.brass); ring(q, [0, 1.78, 0], [-1, 0, 0], [0, 1, 0], 0.62, 0.022, m('fabric', '#d9bd86'), 26, 4); });
  K.put([10.35, 6.0, P / 2], 0.6, 0.6, 1.5, (q) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * P2; q.rod([Math.sin(a) * 0.05, 1.12, Math.cos(a) * 0.05], [Math.sin(a) * 0.36, 0.02, Math.cos(a) * 0.36], 0.02, C.wood, 6); q.ball(Math.sin(a) * 0.36, 0.025, Math.cos(a) * 0.36, 0.03, 0.025, 0.03, C.brass, 8, 4); } hoop(q, 0, 0.55, 0, 0.21, 0.008, C.brass, 12, 0, P2, 4); q.cyl(0, 1.1, 0, 0.06, 0.05, 0.12, C.brass, 12); const t = (k) => [0, 1.32 + k * 0.2, -k]; q.rod(t(-0.5), t(-0.42), 0.045, C.dark, 10); q.rod(t(-0.42), t(-0.1), 0.04, C.brass, 12); q.rod(t(-0.1), t(0.22), 0.055, C.leatherN, 12); q.rod(t(0.22), t(0.52), 0.066, C.brass, 14); fan(q, t(0.521), [-1, 0, 0], [0, 0.98, 0.196], 0.066, C.navyD, 14); fan(q, t(-0.501), [1, 0, 0], [0, 0.98, 0.196], 0.045, C.navyD, 10); });
  K.put(K.wall('e', 9.55 - Z0, 0.24), 1.9, 0.46, 0.46, (q) => { q.box(0, 0, 0.02, 1.9, 0.38, 0.4, C.wood, { bev: 0.01 }); for (let i = 0; i < 3; i++) q.box(-0.6 + i * 0.6, 0.06, -0.188, 0.52, 0.26, 0.012, C.navy, { ao: 1 }); q.box(0, 0.38, 0, 1.9, 0.1, 0.46, C.navyF, { bev: 0.03 }); for (const s of [-1, 1]) q.box(s * 0.72, 0.47, 0.13, 0.36, 0.3, 0.13, s > 0 ? C.creamF : m('fabric', '#c8544a'), { bev: 0.05 }); });
  // ליד הפתח: חבית בובות וחבלים משמאל, מתקן גלויות מימין
  K.put([4.55, 11.75, 0], 0.62, 0.62, 0.9, (q) => { barrel(q, 0, 0); for (const [x, z, a, k] of [[-0.1, -0.1, 0, 0], [0.12, 0.05, 2, 1], [-0.04, 0.14, 4, 2]]) { const { ox, oz, c, s, yaw, oy } = q, w = q.P(x, z); q.at(w[0], w[1], a, oy); if (k === 1) plushFish(q, 0, 0.8, 0, 1.3, YEL); else thin(q, 0.7, () => dolphin(q, 0, 0.8, 0, 1.1, F(k ? '#7d9bd0' : '#5fa9d8'))); Object.assign(q, { ox, oz, c, s, yaw, oy }); } });
  K.put([3.5, 12.2, 0.4], 0.5, 0.5, 0.6, (q) => { barrel(q, 0, 0, 0.26, 0.56, false); coil(q, 0, 0.56, 0, 0.19, 3); }); K.put([2.6, 12.25, 0], 0.5, 0.5, 0.2, (q) => coil(q, 0, 0, 0, 0.25, 3)); painting(K, K.wall('s', X1 - 3.35, 0.02), 1.7, 1.05, 1.5, 'sail');
  K.put([9.55, 11.75, 0.35], 0.56, 0.56, 1.75, (q) => { q.cyl(0, 0, 0, 0.27, 0.25, 0.04, C.woodD, 18); q.cyl(0, 0.04, 0, 0.03, 0.03, 0.4, C.brass, 8); q.box(0, 0.42, 0, 0.5, 1.2, 0.5, C.wood, { bottom: true, ao: 1 }); q.box(0, 1.62, 0, 0.56, 0.04, 0.56, C.woodD, { bottom: true }); q.ball(0, 1.72, 0, 0.07, 0.07, 0.07, C.brass, 12, 7); q.cyl(0, 1.65, 0, 0.03, 0.03, 0.03, C.brass, 8); }); for (let i = 0; i < 4; i++) { const p = K.pt([9.55, 11.75, 0.35], 0, 0), a = 0.35 + (i * P) / 2; K.sign({ x: p.x + Math.sin(a) * 0.252, z: p.z - Math.cos(a) * 0.252, y: 0.47, w: 0.46, h: 1.1, yaw: a, key: 'cruise-cards', px: 190, draw: postcards }); }
  K.plant([10.75, 12.2, 1], { s: 1.35, pot: '#1d3f6e', n: 16 }); painting(K, K.wall('s', X1 - 10.1, 0.02), 1.5, 1.0, 1.55, 'chart');
  // השקית והמזכרות שיוסף קונה (מוסתרות עד הקנייה)
  K.prop('shop_bag', [BAG.x, BAG.z, P], bag, { y: BAG.y }); for (const q of SOUVENIRS) K.prop('shop_it_' + q.id, [BAG.x, BAG.z, P], q.draw, { y: BAG.y });
}

const WALL = m('plaster', '#deeef2'), EDGE = m('plaster', '#deeef2', { glow: 0.55 }), WZ = [6.0, 9.55];
export const rooms = { shop: { id: 'shop', name: 'חנות המזכרות', r: ROOM.shop, h: 3.6, ...WALLS.grand, wall: WALL, dado: m('slats', '#2a5a92'), dadoH: 0.9, floor: m('wood', '#d3a470', { gloss: 0.3 }), light: 1.4,
  windows: WZ.map((z) => ({ side: 'e', a: z - Z0 - 0.85, b: z - Z0 + 0.85, y0: 0.95, y1: 2.65 })),
  lamps: [[2.9, 6.5], [2.9, 9.3], [2.9, 11.6], [5.2, 4.9], [CX, 9.3], [CX, 11.7], [8.8, 4.9], [10.2, 6.6], [10.2, 9.4], [10.2, 11.8]].map(([x, z]) => lamp(x, z, { range: 3 })).concat([-1.15, 1.15].map((d) => lamp(CX + d, CZ, { hide: true, power: 0.8 }))) } };
export const furnish = { shop };
export const people = () => [
  { id: 'shop_seller', role: 'seller', v: 3, room: 'shop', at: [CX, 5.35, P], name: 'המוכר, יענקי', lines: ['ברוכים הבאים! כל מה שפה עשוי באהבה לים.', 'הדגם של האונייה? בניתי אותו שלושה שבועות.', 'קח מזכרת הביתה. ההפלגה נגמרת, והמזכרת נשארת.'] },
  { id: 'shop_father', role: 'visitor', v: 1, room: 'shop', at: [5.25, 8.3, -P / 2], roam: [[5.2, 8.6, -P / 2], [8.2, 8.5, P / 2], [3.3, 6.6, -P / 2]], wait: [8, 15], name: 'שלומי', lines: ['אני מחפש מתנה לאחיין. הוא אוהב דולפינים.', 'איך הכניסו את האונייה לבקבוק? אני חושב על זה כבר שעה.'] },
  { id: 'shop_boy', role: 'boy', v: 2, room: 'shop', at: [9.75, 6.0, P / 2], name: 'דובי', lines: ['דרך הטלסקופ רואים הכול! ראיתי אפילו שחף.', 'כשאהיה גדול אני אהיה קברניט.'] },
];
export const actions = [{ id: 'shop', room: 'shop', at: [CX, 7.4], r: 1.6, text: 'חנות המזכרות', sub: 'לבחור מזכרת מההפלגה', run: openShop }];
export function start(R) { hideWrap(R); }       // בכל כניסה לאונייה
export function step() {}
