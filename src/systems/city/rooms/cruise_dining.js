// "כוכב הים" — חדר האוכל והמזנון (r7-cruise): בורדו, זהב ומהגוני; שולחנות ערוכים מול הים, מזנון חם לאורך הדופן, ושולחן הקינוחים עם עוגת האונייה.
import { m, C, WALLS, lamp, hoop, disc, panels, sconce, painting } from './cruise_parts.js';
import { FL, ROOM } from './cruise_plan.js';

const P = Math.PI, P2 = P * 2, E = P / 2, H = 4.2, [X0, Z0, X1, Z1] = ROOM.dining;
const T = {
  cloth: m('fabric', '#fffdf6'), wine: m('fabric', '#7b3440'), seat: m('fabric', '#ecd9ae'), mah: m('veneer', '#69402f', { gloss: 0.45 }), mahD: m('veneer', '#3f241a', { gloss: 0.4 }), gold: m('metal', '#d9b878', { gloss: 0.9 }), goldF: m('fabric', '#d6b478'),
  china: m('flat', '#ffffff', { gloss: 0.5 }), glass: m('flat', '#cfe6ea', { gloss: 1 }), silver: m('metal', '#b4bdc5', { gloss: 0.9 }), stone: m('marble', '#f6eee0', { gloss: 0.8 }), straw: m('slats', '#c99a55', { scale: 0.18 }), crust: m('flat', '#c47f38'), crustL: m('flat', '#dfa860'), leaf: m('flat', '#4f8a3a'), rose: m('flat', '#c8324a'), blush: m('flat', '#f7d9cf'), cream: m('flat', '#fff4dc'),
};
// ---------- המידות של החדר ----------
const TABLES = [[-4.9, 38.2, 5, 0.3], [4.7, 38.2, 5, 0], [-4.9, 42.4, 4, 0.785], [4.7, 42.4, 4, 0.785], [8.85, 42.4, 4, 0.785], [-4.9, 46.7, 5, 0.3], [0, 46.9, 4, 0], [4.7, 46.7, 5, 0.94], [8.85, 46.7, 4, 0.785]], TR = 0.82, SR = TR + 0.4;
const seat = (t, i) => { const [x, z, n, a0] = TABLES[t], a = a0 + (i / n) * P2; return { x: x + Math.sin(a) * SR, z: z - Math.cos(a) * SR, yaw: a + P, sit: true }; };
const EAT = [{ t: 1, i: 0 }, { t: 6, i: 0 }].map((q) => ({ ...q, s: seat(q.t, q.i) })); // המקומות שמחכים ליוסף
const BUF = { x: -9.3, z: 41.7, L: 9 }, CAKE = { x: 0, z: 41.3 };

// ---------- צורות חסכוניות ----------
/** כדור בלי משולשים מנוונים בקטבים · עיגול שטוח כמניפה */
const bl = (g, x, y, z, rx, ry, rz, mt, seg = 6, rows = 3) => { const f = g.n, w = seg + 1; for (let j = 0; j <= rows; j++) { const p = (j / rows) * P, sp = Math.sin(p), cp = Math.cos(p); for (let i = 0; i <= seg; i++) { const a = (i / seg) * P2, c = Math.cos(a), s = Math.sin(a), n = [sp * c / rx, cp / ry, sp * s / rz], l = Math.hypot(...n) || 1; g.v(x + sp * c * rx, y + cp * ry, z + sp * s * rz, n[0] / l, n[1] / l, n[2] / l, a * rx, y + cp * ry, mt, 0.9 + 0.1 * cp, 1); } } for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = f + j * w + i; if (j) g.tri(a, a + 1, a + w + 1); if (j < rows - 1) g.tri(a, a + w + 1, a + w); } };
const fan = (g, x, y, z, r, mt, n = 14, up = true) => { const c = g.v(x, y, z, 0, up ? 1 : -1, 0, x, z, mt, 1, 1); for (let i = 0; i <= n; i++) { const a = (i / n) * P2, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; g.v(X, y, Z, 0, up ? 1 : -1, 0, X, Z, mt, 1, 1); } for (let i = 0; i < n; i++) if (up) g.tri(c, c + i + 2, c + i + 1); else g.tri(c, c + i + 1, c + i + 2); };

// ---------- רהיטים ----------
/** כיסא מרופד עם משענת עגולה (מדליון) */
function chair(K, p) {
  K.put([p.x, p.z, p.yaw], 0.48, 0.5, 0.45, (g) => {
    for (const s of [-1, 1]) { g.box(s * 0.19, 0, -0.19, 0.038, 0.4, 0.038, T.mah, { noTop: true }); g.rod([s * 0.18, 0, 0.23], [s * 0.15, 0.62, 0.21], 0.019, T.mah, 4); }
    g.box(0, 0.36, 0, 0.46, 0.05, 0.46, T.mah, { noTop: true, ao: 0.9 }); g.box(0, 0.4, 0, 0.47, 0.1, 0.46, T.seat, { bev: 0.04 });
    const n = 6, el = (y0, rx, ry, z, mt, back) => { for (let j = 0; j < n; j++) { const a = (j * P) / n, b = a + P / n, ya = y0 - Math.cos(a) * ry, yb = y0 - Math.cos(b) * ry, ha = Math.sin(a) * rx, hb = Math.sin(b) * rx, uv = [[ha, ya], [-ha, ya], [-hb, yb], [hb, yb]]; if (back) g.quad([-ha, ya, z], [ha, ya, z], [hb, yb, z], [-hb, yb, z], [0, 0, 1], mt, uv); else g.quad([ha, ya, z], [-ha, ya, z], [-hb, yb, z], [hb, yb, z], [0, 0, -1], mt, uv); } };
    el(0.82, 0.235, 0.27, 0.185, T.mah); el(0.82, 0.195, 0.23, 0.17, T.seat); el(0.82, 0.235, 0.27, 0.235, T.seat, true);
    for (let j = 0; j < n; j++) { const a = (j * P) / n, b = a + P / n, ya = 0.82 - Math.cos(a) * 0.27, yb = 0.82 - Math.cos(b) * 0.27, ha = Math.sin(a) * 0.235, hb = Math.sin(b) * 0.235, c = (a + b) / 2, uv = [[0, 0], [0.05, 0], [0.05, 0.1], [0, 0.1]]; g.quad([ha, ya, 0.235], [ha, ya, 0.185], [hb, yb, 0.185], [hb, yb, 0.235], [Math.sin(c), -Math.cos(c), 0], T.mah, uv); g.quad([-ha, ya, 0.185], [-ha, ya, 0.235], [-hb, yb, 0.235], [-hb, yb, 0.185], [-Math.sin(c), -Math.cos(c), 0], T.mah, uv); }
  }, { a: 0.4 });
}
/** מפה עגולה שנופלת בקפלים: ראש בגובה y, רדיוס r, עד y0 */
function cloth(g, r, y, y0, mt, k = 9, wave = 0.035) {
  const n = k * 4; fan(g, 0, y, 0, r, mt, 24, true);
  for (let i = 0; i < n; i++) { const a = (i / n) * P2, b = ((i + 1) / n) * P2, R = (t) => r + 0.045 + wave * Math.cos(t * k), A = R(a), B = R(b), c = (a + b) / 2, s = Math.sin(c * k) * 0.5; g.quad([Math.sin(b) * B, y0, -Math.cos(b) * B], [Math.sin(a) * A, y0, -Math.cos(a) * A], [Math.sin(a) * r, y, -Math.cos(a) * r], [Math.sin(b) * r, y, -Math.cos(b) * r], [Math.sin(c), 0.1, -Math.cos(c)], mt, [[b * r, y0], [a * r, y0], [a * r, y], [b * r, y]], [0.72, 0.72, 1, 1], 0.94 + 0.1 * s); }
}
const posy = (g, y, s = 1) => { g.cyl(0, y, 0, 0.07 * s, 0.1 * s, 0.08 * s, T.gold, 10); for (let i = 0; i < 6; i++) { const a = i * 1.257, r = (i < 1 ? 0 : 0.075) * s; bl(g, Math.sin(a) * r, y + (0.155 - r * 0.45) * s, Math.cos(a) * r, 0.052 * s, 0.045 * s, 0.052 * s, i % 3 === 1 ? T.blush : T.rose, 5, 3); } for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4, x = Math.sin(a), z = -Math.cos(a), r = 0.17 * s, v = y + 0.075 * s; g.quad([x * 0.06 * s - z * 0.03 * s, v, z * 0.06 * s + x * 0.03 * s], [x * r, v - 0.012, z * r], [x * r, v - 0.01, z * r], [x * 0.06 * s + z * 0.03 * s, v, z * 0.06 * s - x * 0.03 * s], [0, 1, 0], T.leaf, [[0, 0], [0.1, 0], [0.1, 0.05], [0, 0.05]]); } };
function table(K, t) {
  const [x, z, n, a0] = TABLES[t];
  K.put([x, z, 0], TR * 1.9, TR * 1.9, 0.76, (g) => {
    cloth(g, TR, 0.76, 0.27, T.cloth); g.cyl(0, 0, 0, 0.34, 0.3, 0.3, T.mahD, 10, { noTop: true }); disc(g, 0, 0.763, 0, TR - 0.055, TR - 0.03, T.goldF, true, 24); fan(g, 0, 0.763, 0, 0.26, T.wine, 16, true); disc(g, 0, 0.765, 0, 0.235, 0.255, T.goldF, true, 16);
    posy(g, 0.765);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * P2, c = Math.cos(a), s = Math.sin(a), q = (r, u) => [s * r + c * u, -c * r + s * u], p = q(0.6, 0), v = q(0.42, 0.17), w = q(0.4, -0.02);
      fan(g, p[0], 0.768, p[1], 0.155, T.gold, 12); g.cyl(p[0], 0.77, p[1], 0.085, 0.13, 0.014, T.china, 10); g.cyl(p[0], 0.784, p[1], 0.06, 0.004, 0.15, i % 2 ? T.wine : T.goldF, 4); // מפית מקופלת
      g.cyl(v[0], 0.766, v[1], 0.028, 0.036, 0.12, T.glass, 6); fan(g, w[0] - c * 0.16, 0.772, w[1] - s * 0.16, 0.07, T.china, 8);
      for (const [u, L] of [[-0.19, 0.17], [0.19, 0.19]]) { const A = q(0.6 - L / 2, u), B = q(0.6 + L / 2, u), e = 0.008; g.quad([A[0] - c * e, 0.768, A[1] - s * e], [A[0] + c * e, 0.768, A[1] + s * e], [B[0] + c * e, 0.768, B[1] + s * e], [B[0] - c * e, 0.768, B[1] - s * e], [0, 1, 0], T.silver, [[0, 0], [0.01, 0], [0.01, 0.1], [0, 0.1]]); }
    }
  }, { a: 0.5 });
  for (let i = 0; i < n; i++) chair(K, seat(t, i));
}
/** נברשת קטנה: אותה משפחה כמו בלובי, עם אהילי בד */
function chandelier(K, x, z, y, R, n, big) {
  const g = K.G; g.at(x, z, 0, 0); const cry = m('flat', '#ffffff', { gloss: 1, glow: 0.55, kind: 4 });
  g.cyl(0, H - 0.1, 0, 0.12, 0.16, 0.08, T.gold, 12); g.rod([0, y + 0.55, 0], [0, H - 0.05, 0], 0.016, T.gold, 5); bl(g, 0, y + 0.55, 0, 0.07, 0.11, 0.07, T.gold, 7, 4);
  for (const [r, dy, k] of big ? [[R, 0.12, n], [R * 0.55, -0.16, n - 6]] : [[R, 0, n]]) {
    hoop(g, 0, y + dy, 0, r, 0.024, T.gold, big ? 18 : 14, 0, P2, 4);
    for (let i = 0; i < k; i++) { const a = (i / k) * P2, X = Math.sin(a) * r, Z = -Math.cos(a) * r, b = a + P / k; g.cyl(X, y + dy, Z, 0.012, 0.012, 0.1, T.gold, 3, { noTop: true }); g.cyl(X, y + dy + 0.09, Z, 0.085, 0.05, 0.12, C.shade, 8, { noTop: true }); if (i % (big ? 3 : 2) === 0) g.rod([X, y + dy, Z], [0, y + 0.52, 0], 0.007, T.gold, 3); const q = [Math.sin(b) * r, -Math.cos(b) * r]; bl(g, q[0], y + dy - 0.09, q[1], 0.026, 0.055, 0.026, cry, 4, 2); }
  }
  bl(g, 0, y - (big ? 0.42 : 0.12), 0, 0.075, 0.1, 0.075, C.globe, 7, 4); g.rod([0, y - (big ? 0.34 : 0.05), 0], [0, y + 0.5, 0], 0.012, T.gold, 5); g.at(0, 0, 0, 0);
  // רוזטה בתקרה: טבעת אור נסתרת בין שתי טבעות עץ
  const q = R + (big ? 0.95 : 0.5); disc(g, x, H - 0.03, z, q, q + 0.16, C.warm, false, 28); disc(g, x, H - 0.04, z, q + 0.16, q + 0.42, T.mah, false, 28); disc(g, x, H - 0.045, z, q + 0.4, q + 0.45, T.gold, false, 28); disc(g, x, H - 0.045, z, q - 0.02, q + 0.03, T.gold, false, 28);
}
/** וילון קטיפה אסוף בחבק זהב, על העמוד שבין שני חלונות */
function drape(K, side, u, w) {
  const p = K.wall(side, u, 0.05), g = K.G, rows = [[0.03, 0.86], [0.7, 0.66], [1.26, 0.44], [2.2, 0.8], [3.45, 1]], n = 8; g.at(p.x, p.z, p.yaw, 0);
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const [y0, k0] = rows[j], [y1, k1] = rows[j + 1], X = (t, k) => (0.5 - t / n) * w * k, z = (t) => (t % 2 ? -0.1 : -0.02), s = i % 2 ? 1 : -1; g.quad([X(i, k0), y0, z(i)], [X(i + 1, k0), y0, z(i + 1)], [X(i + 1, k1), y1, z(i + 1)], [X(i, k1), y1, z(i)], [s * 0.4, 0, -0.9], T.wine, [[i * 0.09, y0], [i * 0.09 + 0.09, y0], [i * 0.09 + 0.09, y1], [i * 0.09, y1]], 1, i % 2 ? 1.04 : 0.8); }
  g.box(0, 1.22, -0.06, w * 0.5, 0.09, 0.13, T.goldF, { bev: 0.02, bottom: true }); bl(g, 0, 1.13, -0.13, 0.035, 0.07, 0.03, T.goldF, 5, 3); g.at(0, 0, 0, 0);
}
function buffet(K) {
  const L = BUF.L, y = 0.93; S.buf = K.put([BUF.x, BUF.z, E], L, 0.92, 0.95, (g) => {
    g.box(0, 0, 0.03, L - 0.1, 0.12, 0.7, T.mahD); g.box(0, 0.12, 0.02, L, 0.76, 0.8, T.mah); g.box(0, 0.88, 0, L + 0.08, 0.05, 0.94, m('marble', '#5a4642', { gloss: 0.9 }), { bev: 0.012, bottom: true }); g.box(0, 0.845, -0.39, L, 0.025, 0.02, C.warm, { ao: 1 });
    for (let i = 0; i < 9; i++) { const x = -L / 2 + 0.5 + i; g.box(x, 0.2, -0.385, 0.84, 0.58, 0.012, T.wine, { ao: 1 }); for (const s of [-1, 1]) g.box(x + s * 0.42, 0.2, -0.39, 0.02, 0.6, 0.02, T.gold, { ao: 1 }); for (const v of [0.2, 0.78]) g.box(x, v, -0.39, 0.86, 0.02, 0.02, T.gold, { ao: 1 }); }
    for (const z of [-0.56, -0.64, -0.72]) g.rod([-L / 2 + 0.1, 0.84, z], [L / 2 - 0.1, 0.84, z], 0.012, T.gold, 5); for (let i = 0; i < 6; i++) { const x = -L / 2 + 0.3 + i * (L - 0.6) / 5; g.rod([x, 0.83, -0.4], [x, 0.83, -0.74], 0.014, T.gold, 5); }
    // צלחות
    for (const [x, z, n] of [[-4.2, -0.18, 9], [-4.2, 0.2, 6]]) for (let i = 0; i < n; i += 1) if (i % 2 === 0 || i === n - 1) g.cyl(x, y + i * 0.018, z, 0.09, 0.15, 0.022, T.china, 10);
    // לחמים: שני סלים, קרש עם כיכר פרוסה
    for (const [x, k] of [[-3.6, 0], [-2.95, 1]]) { g.cyl(x, y, 0.08, 0.2, 0.27, 0.13, T.straw, 14, { noTop: true }); fan(g, x, y + 0.1, 0.08, 0.255, T.cloth, 14, true); for (let i = 0; i < 7; i++) { const a = i * 1.05, r = i ? 0.15 : 0; if (k) bl(g, x + Math.sin(a) * r, y + (i ? 0.13 : 0.19), 0.08 + Math.cos(a) * r, 0.085, 0.055, 0.07, i % 2 ? T.crust : T.crustL, 6, 3); else if (i < 4) bl(g, x - 0.13 + i * 0.09, y + 0.15 + (i % 2) * 0.03, 0.08, 0.06, 0.055, 0.21, T.crust, 6, 3); } }
    g.box(-3.3, y, -0.24, 0.6, 0.025, 0.24, C.woodL, { bev: 0.008 }); for (let i = 0; i < 6; i++) bl(g, -3.52 + i * 0.075, y + 0.075, -0.24, 0.024, 0.062, 0.08, i > 4 ? T.crust : T.cream, 5, 3);
    // סלטים
    const salad = (x, z, a, b, c) => { g.cyl(x, y, z, 0.1, 0.215, 0.13, T.china, 14, { noTop: true }); bl(g, x, y + 0.11, z, 0.195, 0.06, 0.195, a, 10, 4); for (let i = 0; i < 7; i++) { const q = i * 2.4, r = 0.03 + i * 0.016; bl(g, x + Math.sin(q) * r, y + 0.165 - r * r * 2.4, z + Math.cos(q) * r, 0.026, 0.02, 0.026, i % 2 ? b : c, 5, 3); } };
    const red = m('flat', '#d8432f'), org = m('flat', '#ef8a2c'), yel = m('flat', '#f2c84a'), vio = m('flat', '#7c2f5e'), grn = m('flat', '#79a94a');
    salad(-2.3, 0.19, T.leaf, red, yel); salad(-1.86, -0.17, org, T.leaf, T.cream); salad(-1.42, 0.19, grn, red, T.cream); salad(-2.3, -0.24, vio, T.cream, T.leaf); salad(-1.42, -0.24, T.cream, T.leaf, red);
    // עמדת הפריסה של השף, עם שתי מנורות חימום
    g.box(-0.35, y, -0.02, 0.95, 0.03, 0.5, C.woodD, { bev: 0.01 }); bl(g, -0.5, y + 0.14, 0, 0.26, 0.13, 0.15, m('flat', '#8a4522', { gloss: 0.4 }), 12, 7); bl(g, -0.5, y + 0.145, 0, 0.262, 0.09, 0.12, m('flat', '#a8582b', { gloss: 0.4 }), 10, 6); for (let i = 0; i < 5; i++) g.cyl(-0.18 + i * 0.07, y + 0.03 + i * 0.004, -0.02 - (i % 2) * 0.02, 0.1, 0.1, 0.012, i % 2 ? m('flat', '#b06a48') : m('flat', '#8f4a2a'), 10); g.box(-0.05, y + 0.03, 0.18, 0.3, 0.015, 0.03, T.silver); g.box(0.16, y + 0.03, 0.18, 0.13, 0.025, 0.03, C.dark);
    g.rod([-0.92, y, 0.3], [-0.92, y + 0.86, 0.3], 0.016, T.gold, 6); g.rod([0.22, y, 0.3], [0.22, y + 0.86, 0.3], 0.016, T.gold, 6); g.rod([-0.92, y + 0.86, 0.3], [0.22, y + 0.86, 0.3], 0.016, T.gold, 6); for (const x of [-0.6, -0.1]) { g.rod([x, y + 0.86, 0.3], [x, y + 0.72, 0.02], 0.008, T.gold, 4); g.cyl(x, y + 0.56, 0.02, 0.13, 0.03, 0.16, m('metal', '#c9743a', { gloss: 0.9 }), 12); fan(g, x, y + 0.565, 0.02, 0.12, C.warm, 10, false); }
    // סירי מרק
    for (const x of [0.75, 1.3]) { g.cyl(x, y, 0, 0.2, 0.22, 0.04, T.gold, 14); g.cyl(x, y + 0.04, 0, 0.19, 0.22, 0.24, T.silver, 16); g.cyl(x, y + 0.28, 0, 0.225, 0.2, 0.02, T.gold, 16, { noTop: true }); bl(g, x, y + 0.29, 0, 0.2, 0.09, 0.2, T.silver, 14, 6); bl(g, x, y + 0.4, 0, 0.025, 0.03, 0.025, T.gold, 5, 3); for (const s of [-1, 1]) g.rod([x + s * 0.21, y + 0.2, -0.06], [x + s * 0.27, y + 0.2, 0.06], 0.014, T.gold, 5); g.rod([x + 0.1, y + 0.27, -0.1], [x + 0.2, y + 0.46, -0.24], 0.01, T.silver, 4); } for (let i = 0; i < 4; i++) g.cyl(1.02, y + i * 0.03, -0.32, 0.05, 0.09, 0.05, T.china, 10);
    // מגשי חימום עם מכסה מתגלגל פתוח
    [[1.95, yel, T.cream, 0], [2.6, m('flat', '#b8672c'), T.leaf, 1], [3.25, T.leaf, org, 2]].forEach(([x, a, b, k]) => {
      g.box(x, y, 0, 0.56, 0.05, 0.5, T.gold); g.box(x, y + 0.05, 0, 0.54, 0.15, 0.48, T.silver, { bev: 0.01 }); g.flat(x - 0.23, -0.2, x + 0.23, 0.2, y + 0.204, C.dark, true);
      for (let i = 0; i < 12; i++) { const X = x - 0.17 + (i % 4) * 0.113, Z = -0.13 + Math.floor(i / 4) * 0.13; if (k === 1) bl(g, X, y + 0.215, Z, 0.062, 0.035, 0.055, i % 2 ? a : T.crustL, 5, 3); else bl(g, X, y + 0.21, Z, 0.07, 0.04, 0.072, i % 5 ? a : b, 5, 3); }
      for (let i = 0; i < 4; i++) { const q = -0.15 + i * 0.4, w = q + 0.4, r = 0.25, A = (t) => [y + 0.2 + Math.sin(t) * r, 0.02 + Math.cos(t) * r]; const [ya, za] = A(q), [yb, zb] = A(w), c = (q + w) / 2; g.quad([x + 0.27, yb, zb], [x - 0.27, yb, zb], [x - 0.27, ya, za], [x + 0.27, ya, za], [0, -Math.sin(c), -Math.cos(c)], T.silver, [[0, 0], [0.5, 0], [0.5, 0.1], [0, 0.1]], 0.85); g.quad([x - 0.27, yb, zb], [x + 0.27, yb, zb], [x + 0.27, ya, za], [x - 0.27, ya, za], [0, Math.sin(c), Math.cos(c)], T.silver, [[0, 0], [0.5, 0], [0.5, 0.1], [0, 0.1]]); } g.rod([x - 0.1, y + 0.46, 0.0], [x + 0.1, y + 0.46, 0.0], 0.014, T.gold, 5);
    });
    // פירות על מגדל של שלוש קומות
    const fx = 4.05; g.rod([fx, y, 0], [fx, y + 0.72, 0], 0.014, T.gold, 6); bl(g, fx, y + 0.74, 0, 0.03, 0.04, 0.03, T.gold, 5, 3); [[0.02, 0.33, 11, 0.062], [0.3, 0.25, 8, 0.052], [0.54, 0.16, 6, 0.036]].forEach(([v, r, n, s], k) => { g.cyl(fx, y + v, 0, r * 0.8, r, 0.025, T.gold, 16); for (let i = 0; i < n; i++) { const a = (i / n) * P2; bl(g, fx + Math.sin(a) * (r - s - 0.01), y + v + 0.025 + s * 0.9, Math.cos(a) * (r - s - 0.01), s, s, s, [[red, org, grn], [org, yel, org], [vio, vio, rubyG()]][k][i % 3], 6, 3); } });
  }, { a: 0.6 });
}
const rubyG = () => m('flat', '#4f7a34');
/** שולחן הקינוחים במרכז: שתי קומות, כדורי קצף, כוסיות, ועוגת האונייה (הפעמון שמעליה — חפץ נייד) */
function desserts(K) {
  K.put([CAKE.x, CAKE.z, 0], 2.1, 2.1, 0.95, (g) => {
    cloth(g, 1.12, 0.78, 0.02, T.wine, 14, 0.04); disc(g, 0, 0.783, 0, 1.03, 1.08, T.goldF, true, 32); g.cyl(0, 0.78, 0, 0.56, 0.56, 0.16, T.stone, 24); g.cyl(0, 0.78, 0, 0.575, 0.575, 0.03, T.gold, 24, { noTop: true }); g.cyl(0, 0.925, 0, 0.575, 0.575, 0.02, T.gold, 24, { noTop: true });
    const ch = m('flat', '#4a2416', { gloss: 0.3 }), ber = m('flat', '#d2304a'), org = m('flat', '#f2a03a'), grn = m('flat', '#a9cc6a');
    for (let k = 0; k < 8; k++) { const a = (k / 8) * P2 + 0.2, x = Math.sin(a) * 0.82, z = -Math.cos(a) * 0.82; g.cyl(x, 0.784, z, 0.1, 0.18, 0.03, k % 2 ? T.china : T.gold, 12);
      if (k % 4 === 0) { g.cyl(x, 0.814, z, 0.13, 0.13, 0.09, ch, 14, { top: T.cream }); for (let i = 0; i < 6; i++) bl(g, x + Math.sin(i * 1.05) * 0.09, 0.915, z + Math.cos(i * 1.05) * 0.09, 0.022, 0.022, 0.022, ber, 5, 3); }
      else if (k % 4 === 1) for (let i = 0; i < 5; i++) { const q = i * 1.257; g.cyl(x + Math.sin(q) * 0.095, 0.814, z + Math.cos(q) * 0.095, 0.026, 0.036, 0.075, [ber, org, grn][i % 3], 7, { top: T.cream }); }
      else if (k % 4 === 2) for (let i = 0; i < 6; i++) { const q = i * 1.257, r = i > 4 ? 0 : 0.085; bl(g, x + Math.sin(q) * r, 0.835 + (r ? 0 : 0.05), z + Math.cos(q) * r, 0.045, 0.035, 0.045, i % 2 ? ch : T.crustL, 5, 3); }
      else { g.cyl(x, 0.814, z, 0.14, 0.14, 0.05, T.crustL, 14, { top: org }); for (let i = 0; i < 5; i++) bl(g, x + Math.sin(i * 1.257) * 0.07, 0.868, z + Math.cos(i * 1.257) * 0.07, 0.03, 0.012, 0.03, i % 2 ? ber : grn, 5, 3); } }
    // עוגת האונייה: גוף כחול, סיפונים לבנים וארובה
    g.cyl(0, 0.945, 0, 0.36, 0.4, 0.02, T.silver, 24); g.cyl(0, 0.965, 0, 0.34, 0.33, 0.025, m('flat', '#5fb3c9', { gloss: 0.4 }), 24); for (let i = 0; i < 14; i++) { const a = (i / 14) * P2; bl(g, Math.sin(a) * 0.32, 0.99, Math.cos(a) * 0.32, 0.03, 0.022, 0.03, T.china, 5, 3); }
    g.box(-0.02, 0.985, 0, 0.36, 0.09, 0.13, C.navy); for (const s of [-1, 1]) { const n = [0.45, 0, s * 0.9]; const q = [[0.16, 0.985, s * 0.065], [0.27, 1.0, 0], [0.29, 1.085, 0], [0.16, 1.075, s * 0.065]]; if (s < 0) q.reverse(); g.quad(...(s < 0 ? [q[0], q[1], q[2], q[3]] : q), n, C.navy, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]); } g.flat(-0.2, -0.065, 0.2, 0.065, 1.077, T.china, true); for (let i = 0; i < 3; i++) g.box(-0.03 - i * 0.012, 1.077 + i * 0.036, 0, 0.3 - i * 0.05, 0.036, 0.11 - i * 0.012, i % 2 ? T.blush : T.china); g.cyl(-0.08, 1.185, 0, 0.028, 0.026, 0.06, C.navy, 10); g.cyl(-0.08, 1.225, 0, 0.0275, 0.0275, 0.012, T.gold, 10); 
  }, { a: 0.5 });
  K.prop('din_dome', [CAKE.x, CAKE.z, 0], (g) => { const n = 20, k = 6, r = 0.375; for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = (i / n) * P2, b = ((i + 1) / n) * P2, u = (j / k) * E, v = ((j + 1) / k) * E, q = (t, w) => [Math.sin(t) * r * Math.cos(w), Math.sin(w) * r * 0.9, -Math.cos(t) * r * Math.cos(w)], c = (a + b) / 2, d = (u + v) / 2, N = [Math.sin(c) * Math.cos(d), Math.sin(d), -Math.cos(c) * Math.cos(d)]; g.quad(q(b, u), q(a, u), q(a, v), q(b, v), N, T.silver, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], 0.78 + 0.22 * Math.sin(d)); } hoop(g, 0, 0.01, 0, r, 0.016, T.gold, 20, 0, P2, 5); g.cyl(0, r * 0.88, 0, 0.02, 0.014, 0.05, T.gold, 8); bl(g, 0, r * 0.88 + 0.07, 0, 0.035, 0.035, 0.035, T.gold, 7, 4); }, { y: 0.965 });
}
const S = {};
function dining(K) {
  const g = K.G;
  // השטיח: מעוינים זהובים על בורדו, מסגרת לאורך הקירות, ושביל מהכניסה אל שולחן הקינוחים
  const gold = m('carpet', '#b99a68'), dark = m('carpet', '#4a2329'), rose = m('carpet', '#7d3f49'), path = m('carpet', '#74343e'), dia = (x, z, r, y, mt, k = 1) => g.quad([x - r, y, z], [x, y, z + r * k], [x + r, y, z], [x, y, z - r * k], [0, 1, 0], mt, [[x - r, z], [x, z + r], [x + r, z], [x, z - r]]);
  for (let i = 0; i < 18; i++) for (let j = 0; j < 12; j++) { const x = X0 + 1.2 + i * 1.2, z = Z0 + 0.95 + j * 1.2; if (x > X1 - 0.8 || z > Z1 - 0.8) continue; dia(x, z, 0.36, 0.006, dark); dia(x, z, 0.29, 0.01, rose); dia(x, z, 0.13, 0.014, dark); dia(x, z, 0.05, 0.018, gold); }
  const frame = (o, w, y, mt) => { const a = X0 + o, b = X1 - o, c = Z0 + o, d = Z1 - o; g.flat(a, c, b, c + w, y, mt, true); g.flat(a, d - w, b, d, y, mt, true); g.flat(a, c + w, a + w, d - w, y, mt, true); g.flat(b - w, c + w, b, d - w, y, mt, true); }; frame(0.28, 0.2, 0.007, dark); frame(0.34, 0.06, 0.012, gold);
  g.flat(-1.2, Z0, 1.2, 40.2, 0.018, gold, true); g.flat(-1.12, Z0, 1.12, 40.2, 0.022, dark, true); g.flat(-1.0, Z0, 1.0, 40.2, 0.026, path, true); for (let i = 0; i < 5; i++) { dia(0, 35.6 + i, 0.34, 0.03, gold, 1.3); dia(0, 35.6 + i, 0.27, 0.034, dark, 1.3); }
  fan(g, CAKE.x, 0.028, CAKE.z, 1.95, dark, 48, true); disc(g, CAKE.x, 0.032, CAKE.z, 1.72, 1.8, gold, true, 48); fan(g, CAKE.x, 0.032, CAKE.z, 1.62, path, 48, true);
  for (let t = 0; t < TABLES.length; t++) table(K, t);
  buffet(K); desserts(K);
  chandelier(K, CAKE.x, CAKE.z, 2.95, 1.05, 16, true); for (const [x, z] of [[-4.9, 38.2], [4.7, 38.2], [-4.9, 46.7], [4.7, 46.7]]) chandelier(K, x, z, 2.95, 0.55, 8, false);
  // וילונות ומסגרת עליונה בשלושת הקירות עם החלונות
  const LW = Z1 - Z0, LS = X1 - X0; for (const s of ['w', 'e']) { for (let i = 1; i < 4; i++) drape(K, s, (LW * i) / 4, 0.72); drape(K, s, 0.42, 0.5); drape(K, s, LW - 0.42, 0.5); } for (let i = 1; i < 5; i++) drape(K, 's', (LS * i) / 5, 0.95); drape(K, 's', 0.5, 0.6); drape(K, 's', LS - 0.5, 0.6);
  for (const [s, L] of [['w', LW], ['e', LW], ['s', LS]]) K.put(K.wall(s, L / 2, 0.1), 0, 0, 0, (q) => { q.box(0, 3.42, 0, L - 0.2, 0.36, 0.2, T.wine, { bottom: true, ao: 1 }); q.box(0, 3.76, -0.01, L - 0.2, 0.06, 0.24, T.mah, { bottom: true, ao: 1 }); q.box(0, 3.41, -0.01, L - 0.2, 0.04, 0.21, T.goldF, { bottom: true, ao: 1 }); });
  // קיר הכניסה: מזנון קר, כיור ליטול ידיים, תמונות ופאנלים
  for (const u of [4.0, 18.8]) { panels(K, 'n', u - 2.4, u + 2.4, 1.5, 3.7, 1); painting(K, K.wall('n', u, 0.02), 2.3, 1.4, 1.95, u < 9 ? 'dusk' : 'isle'); } for (const u of [8.4, 14.4]) sconce(K, K.wall('n', u, 0.03), 2.2);
  K.sign({ x: X0 + 7.3, z: Z0 + 0.13, y: 2.1, w: 1.5, h: 1.05, yaw: P, px: 380, draw: (c, w, h) => { c.fillStyle = '#6d1a29'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e7bd63'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16); c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffe2a6'; c.font = `800 ${h * 0.3}px Rubik, Assistant, Arial, sans-serif`; c.fillText('המזנון', w / 2, h * 0.36); c.fillStyle = '#fff6e2'; c.font = `600 ${h * 0.125}px Rubik, Assistant, Arial, sans-serif`; c.fillText('בשרי · כשר למהדרין', w / 2, h * 0.68); } });
  S.wash = K.put(K.wall('n', 7.3, 0.27), 1.1, 0.5, 0.95, (q) => { q.box(0, 0, 0.02, 1.0, 0.8, 0.44, T.mah, { bev: 0.01 }); for (const s of [-1, 1]) q.box(s * 0.25, 0.1, -0.205, 0.42, 0.6, 0.012, T.wine, { ao: 1 }); q.box(0, 0.8, 0, 1.12, 0.06, 0.52, T.stone, { bev: 0.012, bottom: true }); q.cyl(0, 0.862, -0.02, 0.15, 0.22, 0.09, T.gold, 18, { noTop: true }); fan(q, 0, 0.9, -0.02, 0.2, m('flat', '#a9dbe6', { gloss: 1 }), 16, true); for (const s of [-1, 1]) { q.rod([s * 0.1, 0.86, 0.2], [s * 0.1, 1.16, 0.2], 0.018, T.gold, 7); q.rod([s * 0.1, 1.16, 0.2], [s * 0.1, 1.12, 0.03], 0.015, T.gold, 6); } q.cyl(0.4, 0.86, -0.05, 0.06, 0.055, 0.12, T.silver, 12); for (const s of [-1, 1]) q.rod([0.4 + s * 0.06, 0.89, -0.05], [0.4 + s * 0.11, 0.95, -0.05], 0.01, T.silver, 5); q.box(-0.42, 0.86, 0, 0.17, 0.1, 0.24, T.cloth, { bev: 0.02 }); });
  K.put(K.wall('n', 18.8, 0.3), 3.6, 0.56, 0.95, (q) => { // שידת השתייה
    q.box(0, 0, 0.02, 3.5, 0.86, 0.5, T.mah, { bev: 0.01 }); q.box(0, 0.86, 0, 3.62, 0.05, 0.58, T.stone, { bev: 0.012, bottom: true }); for (let i = 0; i < 4; i++) { const x = -1.29 + i * 0.86; q.box(x, 0.12, -0.235, 0.76, 0.64, 0.014, T.wine, { ao: 1 }); bl(q, x + (i % 2 ? -0.3 : 0.3), 0.46, -0.255, 0.022, 0.022, 0.022, T.gold, 5, 3); } q.box(0, 0.79, -0.24, 3.4, 0.02, 0.015, T.gold);
    [['#f2952e', -1.25], ['#f4dd6a', -0.7], ['#c22c48', -0.15]].forEach(([c, x]) => { q.cyl(x, 0.91, 0.02, 0.15, 0.13, 0.05, T.gold, 14); q.cyl(x, 0.96, 0.02, 0.15, 0.15, 0.34, m('flat', c, { gloss: 1, glow: 0.12 }), 16); q.cyl(x, 1.3, 0.02, 0.152, 0.152, 0.09, T.glass, 16); q.cyl(x, 1.39, 0.02, 0.165, 0.09, 0.05, T.gold, 14); bl(q, x, 1.46, 0.02, 0.025, 0.025, 0.025, T.gold, 5, 3); q.rod([x, 1.0, -0.12], [x, 1.0, -0.2], 0.014, T.gold, 5); });
    for (let i = 0; i < 12; i++) q.cyl(0.35 + (i % 4) * 0.1, 0.91, -0.1 + Math.floor(i / 4) * 0.11, 0.03, 0.038, 0.12, T.glass, 7); q.cyl(1.25, 0.91, 0, 0.13, 0.1, 0.3, T.silver, 14); q.cyl(1.25, 1.21, 0, 0.1, 0.02, 0.08, T.silver, 14); q.rod([1.25, 1.02, -0.11], [1.25, 1.18, -0.26], 0.018, T.silver, 6); });
  for (const [x, z] of [[-2.5, 35.5], [2.5, 35.5], [10.75, 49.2], [-10.75, 49.2]]) K.plant([x, z, x + z], { s: Math.abs(x) < 3 ? 1.35 : 1.6, pot: '#d8b05e', n: 13 });
  // הצלחת שמוגשת ליוסף (מוסתרת עד שהוא יושב)
  EAT.forEach(({ s }, i) => K.prop('din_plate' + i, [s.x + Math.sin(s.yaw) * 0.62, s.z - Math.cos(s.yaw) * 0.62, s.yaw], (q) => { q.cyl(0, 0, 0, 0.09, 0.145, 0.02, T.china, 16); bl(q, 0.05, 0.03, -0.03, 0.065, 0.022, 0.05, m('flat', '#c98435'), 7, 4); bl(q, -0.055, 0.03, -0.03, 0.045, 0.03, 0.045, m('flat', '#f4dd9a'), 6, 3); for (let k = 0; k < 5; k++) bl(q, -0.04 + k * 0.022, 0.03, 0.055, 0.016, 0.014, 0.022, k % 2 ? T.leaf : m('flat', '#d8432f'), 5, 3); }, { y: 0.79 }));
}

export const rooms = { dining: { id: 'dining', name: 'חדר האוכל', r: ROOM.dining, h: H, ...WALLS.grand, wall: m('plaster', '#fbeed4'), dado: T.mah, dadoH: 1.2, rail: T.gold, base: T.mahD, ceil: m('plaster', '#fff8ea'), floor: m('carpet', '#5f2a33'), light: 1.42,
  windows: [{ side: 'w', n: 4, w: 2.95, y0: 0.55, y1: 3.4 }, { side: 'e', n: 4, w: 2.95, y0: 0.55, y1: 3.4 }, { side: 's', n: 5, w: 3.5, y0: 0.55, y1: 3.4 }],
  lamps: [...[[0, 36.6], [-2.4, 44.4], [2.4, 44.4], [-9.3, 38], [-9.3, 40.6], [-9.3, 43.2], [-9.3, 45.8], [9, 38], [9, 42.4], [9, 46.7], [0, 48.6], [-1.6, 37.6], [1.6, 37.6]].map(([x, z]) => lamp(x, z)), { x: 0, z: CAKE.z, hide: true, power: 1.7, range: 5.2, round: true, w: 0.05 }, ...[[-4.9, 38.2], [4.7, 38.2], [-4.9, 46.7], [4.7, 46.7], [-4.9, 42.4], [4.7, 42.4]].map(([x, z]) => ({ x, z, hide: true, power: 1.1, range: 3.4, round: true, w: 0.05 }))] } };
export const furnish = { dining };

// ---------- דמויות ----------
export const people = () => [
  { id: 'din_cook', role: 'cook', v: 0, room: 'dining', at: [BUF.x - 0.98, BUF.z - 0.35, E], name: 'השף', lines: ['המרק חם, והלחם יצא מהתנור לפני רבע שעה.', 'קח צלחת גדולה. הים עושה תיאבון.', 'היום יש שניצל, אורז וירקות. וגם תוספת, אם מבקשים יפה.'] },
  { id: 'din_waiter', role: 'seller', v: 1, room: 'dining', at: [2.5, 40.2, -E], roam: [[2.5, 40.2, -E], [6.8, 40.3, P], [6.75, 44.6, E], [2.3, 44.4, P], [-2.5, 44.5, -E], [-2.5, 40.2, E]], wait: [4, 9], name: 'המלצר', lines: ['ברוך הבא. כל שולחן ליד חלון הוא השולחן הכי טוב.', 'ליטול ידיים אפשר ליד הכניסה.', 'שמרו מקום לקינוח. מתחת לפעמון מחכה הפתעה.'] },
  { id: 'din_1', role: 'visitor', v: 0, room: 'dining', at: seat(0, 2), do: 'talk', name: 'נוסע', lines: ['אכלתי במקומות רבים, אבל בשום מקום השולחן לא היה בתוך הים.'] },
  { id: 'din_2', role: 'boy', v: 0, room: 'dining', at: seat(0, 3), name: 'ילד', lines: ['אבא אמר שקודם אוכלים, ורק אחר כך עולים לסיפון.'] },
  { id: 'din_3', role: 'visitor', v: 2, room: 'dining', at: seat(4, 1), name: 'בחור', lines: ['ראיתי דולפין מהחלון הזה! או שזה היה גל. נראה לי דולפין.'] },
  { id: 'din_4', role: 'elder', v: 0, room: 'dining', at: seat(7, 2), name: 'סבא', lines: ['חמישים שנה אני שט. המרק הזה הוא הטוב מכולם.'] },
  { id: 'din_5', role: 'boy', v: 1, room: 'dining', at: seat(7, 1), name: 'נכד', lines: ['ספרתי שבע סירות מהחלון. סבא ספר שמונה.'] },
];

// ---------- פעולות ----------
let busy = false, dome = false;
const has = (R) => !!R.mem.ticket;
const eat = (i) => ({ id: 'din_eat' + i, room: 'dining', at: [EAT[i].s.x - Math.sin(EAT[i].s.yaw) * 0.55, EAT[i].s.z + Math.cos(EAT[i].s.yaw) * 0.55], r: 1.15, text: 'לשבת לארוחה', sub: (R) => (R && has(R) ? 'כלול בכרטיס ההפלגה' : '₪45 · בשרי, כשר למהדרין'), when: (R) => !busy && !R.st.seated, run(R) {
  if (!has(R) && !R.pay(45, 'meal')) return; busy = true; const o = R.props['din_plate' + i]; R.sit(EAT[i].s); if (o) o.hidden = false; R.sfx('ding', { volume: 0.35 });
  R.work(4.5, 'אוכלים בנחת מול הים…', () => { busy = false; if (o) o.hidden = true; R.mem.meals = (R.mem.meals || 0) + 1; R.toast(['היה טעים. ועכשיו סיבוב על הסיפון?', 'אכלת טוב. נשאר מקום לקינוח קטן?', 'שבעים ומרוצים. לא לשכוח ברכת המזון.'][R.mem.meals % 3]); });
} });
const FOOD = [['מרק ירקות חם', 14, 'עם שקדי מרק ולחם טרי'], ['שניצל וירקות חמים', 32, 'פריך, ישר מהמגש החם'], ['סלט טרי גדול', 16, 'ירקות שנקצצו הבוקר'], ['קינוח קצפת ותות', 15, 'פרווה, בכוס קטנה']];
const buy = (R, [name, price, note]) => ({ label: has(R) ? name : `${name} · ₪${price}`, item: { name, price: has(R) ? 0 : price, note, ...(has(R) ? { state: 'כלול בכרטיס', verb: 'לקחת' } : {}) }, run: () => { if (!has(R) && !R.pay(price, 'buffet')) return; R.sfx('ding', { volume: 0.4 }); R.work(1.6, 'ממלאים צלחת…', () => R.toast(`${name}. בתיאבון, ולא לשכוח לברך!`)); } });
export const actions = [
  eat(0), eat(1),
  ...[39.3, 43.7].map((z, i) => ({ id: 'din_buffet' + (i || ''), room: 'dining', at: [BUF.x + 1.15, z], r: 1.7, text: 'לקחת מהמזנון', sub: 'חם, טרי וכשר למהדרין', run: (R) => R.menu('המזנון של כוכב הים', FOOD.map((q) => buy(R, q))) })),
  { id: 'din_cake', room: 'dining', at: [CAKE.x, CAKE.z - 1.65], r: 1.1, text: 'להרים את הפעמון', sub: 'מה מסתתר כאן?', when: () => !dome, run(R) { dome = true; const o = R.props.din_dome; R.sfx('ding'); R.slide(o, { x: CAKE.x, y: 1.66, z: CAKE.z + 0.12 }, 0.9); R.shot({ x: CAKE.x + 0.75, y: FL.prom + 1.55, z: CAKE.z - 1.2, fov: 44 }, { x: CAKE.x, y: FL.prom + 1.14, z: CAKE.z }, 3.8); R.after(0.9, () => R.toast('עוגה בצורת האונייה! הקונדיטור עבד עליה כל הלילה', 'info', 4200)); R.after(7, () => R.slide(o, { x: CAKE.x, y: 0.965, z: CAKE.z }, 0.9, () => { dome = false; })); } },
  { id: 'din_wash', room: 'dining', at: [X0 + 7.3, Z0 + 1.1], r: 0.95, text: 'ליטול ידיים', run: (R) => R.work(1.8, 'נוטלים ידיים…', () => R.toast('ידיים נקיות. אפשר לשבת לאכול')) },
];
export function start(R) { busy = dome = false; for (let i = 0; i < EAT.length; i++) { const o = R.props['din_plate' + i]; if (o) o.hidden = true; } } // בכל כניסה לאונייה
export function step() {}
