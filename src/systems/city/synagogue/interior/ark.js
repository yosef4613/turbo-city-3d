// בית הכנסת מבפנים — ארון הקודש: 12 מ', עץ אגוז מגולף בשכבות עומק. מלמטה: מסד עם לוחות; שמונה עמודים (המרכזיים — מסולסלים) עם
// כותרות עלים; הפתח המקושת והפרוכת; גומחות צד מגולפות; כרכוב עם שיניים שבולט מעל כל עמוד; קומה עליונה — קשת גדולה, ורדה,
// סלסולים, כדי זהב; ובראש — כתר עיטורי. לפניו במת שיש, מדרגות ומעקה פליז, ונר התמיד. עיטורים בלבד — בלי אותיות ובלי לוחות.
import { K } from './material.js';
import { L } from './tex.js';
import { Geo } from './geom.js';
import { ARK, DAIS, HALL } from './plan.js';
import { C, plan, capital, framed, archFill } from './hall.js';

const PI = Math.PI, TAU = PI * 2, BODY = '#5a2e17'; // גוף הארון — כהה מהעמודים, כדי שהם יבלטו

// עמוד מסולסל: חבלים שמתלפפים + פס זהב בחריץ
export function twisted(G, x, z, y0, y1, r, { turns = 3.2, lobes = 3, nu = 15, nv = 24, c = C.woodL } = {}) {
  const f = (u, v) => { const a = u * TAU, y = y0 + (y1 - y0) * v, e = Math.min(1, Math.min(v, 1 - v) * 9), k = Math.cos(lobes * a - v * turns * TAU), rr = r * (1 + 0.17 * k * e) * (1 - 0.1 * v); return [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr]; };
  G.mat(c, K.wood); G.surf(nu, nv, f, { closed: true, flip: true, uv: [0, y0, 1.2, y1], ao: (u, v) => 0.62 + 0.38 * Math.cos(lobes * u * TAU - v * turns * TAU) });
  G.mat(C.gold, K.gold); // חוט הזהב בתוך השקע
  for (let l = 0; l < lobes; l++) { const p = []; for (let i = 0; i <= 22; i++) { const v = 0.03 + 0.94 * i / 22, a = (v * turns * TAU + PI + l * TAU) / lobes, rr = r * 0.9 * (1 - 0.1 * v); p.push([x + Math.cos(a) * rr, y0 + (y1 - y0) * v, z + Math.sin(a) * rr]); } G.tube(p, r * 0.1, 3); }
}
// בסיס עמוד מוזהב
const base = (G, x, z, y, r) => { G.mat(C.goldD, K.gold); G.lathe(x, z, [[r * 1.5, 0, 0.6], [r * 1.55, 0.06], [r * 1.42, 0.12], [r * 1.18, 0.15, 0.6], [r * 1.28, 0.22], [r * 1.02, 0.26, 0.7]], 12, { y }); };
// כד זהב עם להבת עלים (ראש עמוד)
function urn(G, x, y, z, s) {
  G.mat(C.gold, K.gold); G.lathe(x, z, [[0.2 * s, 0], [0.2 * s, 0.06 * s], [0.07 * s, 0.12 * s, 0.7], [0.08 * s, 0.2 * s], [0.24 * s, 0.4 * s], [0.27 * s, 0.56 * s], [0.2 * s, 0.68 * s, 0.7], [0.23 * s, 0.74 * s], [0.12 * s, 0.8 * s], [0.13 * s, 0.95 * s], [0.0, 1.25 * s]], 9, { y });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), d = Math.sin(a); G.surf(1, 3, (u, v) => { const q = (u - 0.5) * 0.16 * s * (1 - v * 0.8), r = (0.2 + 0.14 * Math.sin(v * PI * 0.9)) * s; return [x + c * r - d * q, y + (0.72 + 0.42 * v) * s, z + d * r + c * q]; }, { flip: true, ao: (u, v) => 0.55 + 0.45 * v }); }
}
// סלסול (וולוטה) במישור החזית: ספירלה עבה עם עובי; s = כיוון
function volute(G, pl, a, b, r, s, turns = 1.35, d = 0.3, w = 0.17) {
  const p = []; const n = Math.ceil(16 * turns);
  for (let i = 0; i <= n; i++) { const t = i / n, rr = r * (1 - 0.86 * Math.pow(t, 0.85)), g = PI / 2 + t * turns * TAU; p.push([a + s * Math.cos(g) * rr, b + Math.sin(g) * rr]); }
  if (s < 0) p.reverse();
  G.sweep(pl, p, [[-w / 2, 0, 0.6], [-w / 2, d * 0.7, 0.8], [-w * 0.2, d], [w * 0.2, d], [w / 2, d * 0.7, 0.8], [w / 2, 0, 0.6]]);
  const q = pl.O; G.push(q[0] + a, q[1] + b, q[2] - d * 0.55); G.surf(8, 3, (u, v) => { const t = v * PI / 2, k = u * TAU; return [Math.cos(k) * Math.cos(t) * r * 0.22, Math.sin(k) * Math.cos(t) * r * 0.22, -Math.sin(t) * r * 0.22 - d * 0.3]; }, { closed: true }); G.pop();
}
// ורדת עלים תלת־ממדית במישור החזית (פונה ‎-z)
export function flower3(G, x, y, z, r, n = 8, k = 0.35) {
  for (const [m, rr, off, up] of [[n, r, 0, 0.0], [n, r * 0.62, 0.5, 0.35]]) for (let i = 0; i < m; i++) {
    const a = (i + off) / m * TAU, c = Math.cos(a), d = Math.sin(a), w = rr * 1.9 / m;
    G.surf(2, 3, (u, v) => { const q = (u - 0.5) * 2 * w * Math.sin(Math.min(1, v * 0.86 + 0.14) * PI * 0.86 + 0.25), t = rr * (0.15 + 0.85 * v), h = r * k * (up + Math.sin(v * PI * 0.62) * 0.8 - Math.abs(u - 0.5) * 0.5); return [x + c * t - d * q, y + d * t + c * q, z - h]; }, { ao: (u, v) => 0.5 + 0.5 * v });
  }
  G.push(x, y, z); G.surf(8, 2, (u, v) => { const t = v * PI / 2, q = u * TAU, s = r * 0.2; return [Math.cos(q) * Math.cos(t) * s, Math.sin(q) * Math.cos(t) * s, -r * k * 0.7 - Math.sin(t) * s * 0.8]; }, { closed: true }); G.pop();
}

export function buildArk(G, E) {
  const { segs, boxes, rects, lamps, glows } = E;
  const Y0 = ARK.base;                       // הגב בתוך הגומחה; y מכאן — מעל הבמה
  const zf = (d) => ARK.z - d;                                   // d — עומק החזית אל האולם
  const FP = (d, y = 0) => ({ O: [0, Y0 + y, zf(d)], A: [1, 0, 0], B: [0, 1, 0], N: [0, 0, -1] });
  const bx = (x0, y0, x1, y1, d0, d1, skip = 'k') => G.box(Math.min(x0, x1), Y0 + y0, zf(Math.max(d0, d1)), Math.max(x0, x1), Y0 + y1, zf(Math.min(d0, d1)), skip);
  // קו החזית (במבט על) של הכרכובים: בולט מעל זוגות העמודים. [x, d]
  const front = (hw, d0, dp, prs) => { const p = [[-hw, -0.6], [-hw, d0]]; for (const [a, b] of prs) p.push([a, d0], [a, d0 + dp], [b, d0 + dp], [b, d0]); p.push([hw, d0], [hw, -0.6]); return p.map(([x, d]) => [x, zf(d)]); };

  // ===== הבמה, המדרגות, המעקה =====
  {
    const D = DAIS, y = ARK.base, r = y / D.n;
    G.mat('#efe7d9', K.floor); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const x = -D.x + i * D.x / 4, z = D.z0 + j * 1.95, w = D.x / 4; G.quad([x, y, z + 1.95], [x + w, y, z + 1.95], [x + w, y, z], [x, y, z], [0, 1, 0]); }
    G.mat('#e6dac6', K.marble);
    for (const s of [-1, 1]) { const a = s * D.stairHw, b = s * D.x; G.quad([Math.min(a, b), 0, D.z0], [Math.max(a, b), 0, D.z0], [Math.max(a, b), y, D.z0], [Math.min(a, b), y, D.z0], [0, 0, -1], [0, 0, 2, 1], [0.6, 0.6, 1, 1]); G.quad([b, 0, D.z0], [b, 0, HALL.z1], [b, y, HALL.z1], [b, y, D.z0], [s, 0, 0], [0, 0, 3, 1], [0.6, 0.6, 1, 1]); }
    G.mat('#c9b691', K.marble); G.sweep(plan(0), [[-D.x, HALL.z1], [-D.x, D.z0], [-D.stairHw, D.z0]], [[0.02, y - 0.12], [-0.07, y - 0.1], [-0.07, y - 0.02], [-0.02, y]]);
    G.sweep(plan(0), [[D.stairHw, D.z0], [D.x, D.z0], [D.x, HALL.z1]], [[0.02, y - 0.12], [-0.07, y - 0.1], [-0.07, y - 0.02], [-0.02, y]]);
    for (let i = 0; i < D.n - 1; i++) { // מדרגות שיש עם חרטום מעוגל
      const y1 = r * (i + 1), z = D.z0 - D.step * (D.n - 1 - i), hw = D.stairHw + 0.0;
      G.mat(i % 2 ? '#eae0ce' : '#e2d4bb', K.marble); G.quad([-hw, i * r, z], [hw, i * r, z], [hw, y1, z], [-hw, y1, z], [0, 0, -1], [0, i * 0.37, 2.6, i * 0.37 + 0.2], [0.55, 0.55, 0.9, 0.9]);
      G.quad([-hw, y1, z + D.step], [hw, y1, z + D.step], [hw, y1, z - 0.03], [-hw, y1, z - 0.03], [0, 1, 0], [0, i * 0.61, 2.6, i * 0.61 + 0.3], [0.75, 0.75, 1, 1]); G.quad([-hw, y1 - 0.045, z - 0.03], [hw, y1 - 0.045, z - 0.03], [hw, y1, z - 0.03], [-hw, y1, z - 0.03], [0, 0, -1], [0, i * 0.2, 2.6, i * 0.2 + 0.04]);
    }
    { const z = D.z0, hw = D.stairHw; G.mat('#e2d4bb', K.marble); G.quad([-hw, r * (D.n - 1), z], [hw, r * (D.n - 1), z], [hw, y, z], [-hw, y, z], [0, 0, -1], [0, 0.8, 2.6, 1], [0.55, 0.55, 0.9, 0.9]); }
    for (const s of [-1, 1]) { // צדי המדרגות
      const a = s * D.stairHw, z0 = D.z0 - D.step * (D.n - 1); G.mat('#e6dac6', K.marble); G.box(Math.min(a, a + s * 0.32), 0, z0 - 0.15, Math.max(a, a + s * 0.32), y + 0.0, D.z0, 'k'); rects.push([Math.min(a, a + s * 0.4), z0 - 0.2, Math.max(a, a + s * 0.4), D.z0, 0.5]);
      rail([[a + s * 0.16, y, z0 - 0.05], [a + s * 0.16, y, D.z0 + 0.12], [s * (D.x - 0.14), y, D.z0 + 0.12], [s * (D.x - 0.14), y, 63.8]]);
      segs.push([a + s * 0.16, z0 - 0.1, a + s * 0.16, D.z0 + 0.1, 0.03], [a, D.z0 + 0.1, s * D.x, D.z0 + 0.1, 0.03], [s * D.x, D.z0, s * D.x, HALL.z1, 0.03]);
    }
    rects.push([-D.stairHw, D.z0 - D.step * D.n, D.stairHw, D.z0, 0.25], [-D.x - 0.1, D.z0 - 0.1, D.x + 0.1, 65, 0.35]);
    // שטיח על הבמה לפני הפרוכת
    G.mat('#ffffff', K.paint, L.rug); for (let i = 0; i < 3; i++) G.quad([-3.6 + i * 2.4, y + 0.015, 60.9], [-1.2 + i * 2.4, y + 0.015, 60.9], [-1.2 + i * 2.4, y + 0.015, 58.5], [-3.6 + i * 2.4, y + 0.015, 58.5], [0, 1, 0], [0, 0, 1, 1]);
  }
  function rail(p) { // מעקה פליז: ניצבים מחורטים ומאחז
    G.mat(C.brass, K.gold);
    for (let i = 0; i + 1 < p.length; i++) {
      const a = p[i], b = p[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.42));
      for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, big = k === 0 || k === n; if (big) { G.lathe(x, z, [[0.075, 0], [0.075, 0.08], [0.045, 0.12], [0.06, 0.3], [0.04, 0.5], [0.055, 0.86], [0.07, 0.9], [0.07, 1.0], [0.03, 1.02], [0.085, 1.1], [0.085, 1.16], [0, 1.24]], 8, { y: a[1] }); } else G.lathe(x, z, [[0.03, 0], [0.018, 0.08], [0.036, 0.32], [0.016, 0.5], [0.03, 0.72], [0.016, 0.9]], 5, { y: a[1] }); }
      G.tube([[a[0], a[1] + 0.93, a[2]], [b[0], b[1] + 0.93, b[2]]], 0.036, 6); G.tube([[a[0], a[1] + 0.1, a[2]], [b[0], b[1] + 0.1, b[2]]], 0.018, 4);
    }
  }

  // ===== המסד (0..1.35) =====
  const W = ARK.hw, prs = [[-6.3, -4.5], [-2.75, -1.62], [1.62, 2.75], [4.5, 6.3]], xs = [-5.85, -4.95, -2.42, 2.42, 4.95, 5.85], tw = [-1.95, 1.95];
  G.mat(C.wood, K.wood);
  { // גוף המסד לפי אותו קו מתאר
    const pth = (y0, y1, d, dp, c, k, l) => { G.mat(c, k, l); G.sweep(plan(Y0), front(W, d, dp, prs), [[0, y0], [0, y1]].map((q) => [q[0], q[1], y0 === 0 ? 0.8 : 1])); };
    pth(0, 0.16, 1.32, 0.42, C.woodD, K.wood); pth(0.16, 1.2, 1.18, 0.42, C.wood, K.wood);
    G.mat(C.woodL, K.wood); G.sweep(plan(Y0), front(W, 1.18, 0.42, prs), [[0, 0.14], [-0.13, 0.16], [-0.1, 0.24], [0, 0.28]]); G.sweep(plan(Y0), front(W, 1.18, 0.42, prs), [[0, 1.12], [-0.06, 1.16], [-0.14, 1.24], [-0.15, 1.35], [0.9, 1.35]]);
    G.mat(C.goldD, K.gold); G.sweep(plan(Y0), front(W, 1.18, 0.42, prs), [[0, 1.05], [-0.04, 1.06], [-0.04, 1.1], [0, 1.12]]);
    for (const [a, b] of prs) framed(G, FP(1.6), a + 0.1, 0.34, b - 0.1, 1.02, { k: K.gilt, m: 0.09, d: 0.05 });
    for (const s of [-1, 1]) framed(G, FP(1.18), s < 0 ? -4.4 : 2.85, 0.34, s < 0 ? -2.85 : 4.4, 1.02, { k: K.gilt, m: 0.09, d: 0.05 });
    G.mat(C.woodL, K.wood); G.box(-1.62, Y0, zf(1.95), 1.62, Y0 + 0.17, zf(1.1), 'bk'); G.box(-1.62, Y0 + 0.17, zf(1.6), 1.62, Y0 + 0.34, zf(1.0), 'bk'); // שתי מדרגות עץ אל הפתח
  }
  // ===== הגוף האחורי =====
  G.mat(BODY, K.wood); bx(-W, 1.35, -W + 0.2, 7.2, 0.95, -0.6, 'bt'); bx(W - 0.2, 1.35, W, 7.2, 0.95, -0.6, 'bt');
  const h0 = { a: 0, w: 1.5, b0: 0.34, hs: 5.0 };                  // הפתח המרכזי
  G.archWall(FP(0.95), -2.75, 2.75, 0.34, 7.2, h0, { seg: 18, div: 1.2 });
  G.mat(C.woodL, K.wood); G.reveal(FP(0.95), h0, 0, -0.55, 0, 18, 0.55);
  G.mat(C.wood, K.gilt, L.border); G.sweep(FP(0.95), Geo.archPath(h0, 20), [[0.12, 0.05], [0.36, 0.05]], { uv: 1.6, vLen: 1 });
  G.mat(C.gold, K.gold); G.sweep(FP(0.95), Geo.archPath(h0, 20), [[0, 0], [0, 0.1], [0.05, 0.16], [0.11, 0.1], [0.12, 0.03]]); G.sweep(FP(0.95), Geo.archPath({ ...h0, w: 1.86 }, 20), [[0, 0.03], [0.02, 0.12], [0.08, 0.12], [0.1, 0]]);
  // משולשי הפינות מעל הקשת: ורדות מוזהבות
  for (const s of [-1, 1]) rosette(s * 1.6, 6.72, 0.27);
  function rosette(x, y, r) { // ורדה עגולה במסגרת טבעת
    G.mat(C.goldD, K.gold); const p = []; for (let i = 0; i < 20; i++) { const a = -i / 20 * TAU; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
    G.sweep(FP(0.95), p, [[0, 0], [0.01, 0.07], [0.05, 0.08], [0.07, 0]], { closed: true }); G.mat(C.gold, K.gold); flower3(G, x, Y0 + y, zf(0.96), r * 0.92, 8);
  }
  function leaf(x, y, a, len, d, w = 0.17) { // עלה תלת־ממדי שוכב על החזית
    const c = Math.cos(a), q = Math.sin(a); G.mat(C.gold, K.gold);
    G.surf(2, 5, (u, v) => { const t = (u - 0.5) * 2 * w * Math.sin(Math.min(1, v + 0.12) * PI * 0.93) * (1 + 0.22 * Math.sin(v * 21)), l = len * v; return [x + c * l - q * t, Y0 + y + q * l + c * t, zf(d + 0.07 + 0.14 * Math.sin(v * PI) * len - Math.abs(u - 0.5) * 0.1)]; }, { ao: (u, v) => 0.55 + 0.45 * Math.sin(v * PI) });
  }
  // הפרוכת: קטיפה בקפלים עם רקמה, תלויה על מוט פליז, וכפורת קצרה מעליה
  {
    const zc = zf(0.62), top = 5.95, w = 1.46, fold = (x) => Math.sin(x * 8.2) * 0.05 + Math.sin(x * 19.0 + 1) * 0.018;
    G.mat(C.velvet, K.velvet, L.parochet); G.surf(34, 14, (u, v) => { const x = (u - 0.5) * 2 * w, y = 0.42 + (top - 0.42) * v; return [x, Y0 + y, zc - fold(x) * (1.25 - 0.5 * v)]; }, { flip: true, uv: [0.0, 0.0, 1.0, 1.0], ao: (u) => 0.76 + 0.24 * Math.max(0, Math.min(1, 0.5 + 9 * fold((u - 0.5) * 2 * w))) });
    G.mat(C.velvetB, K.velvet, L.border); G.surf(30, 3, (u, v) => { const x = (u - 0.5) * 2 * w, y = 5.02 + 1.4 * v - (1 - v) * 0.12 * Math.abs(Math.sin(u * PI * 5)); return [x, Y0 + y, zc - 0.13 - fold(x * 0.8 + 2) * 0.7]; }, { flip: true, uv: [0, 0, 5, 1] });
    G.mat(C.gold, K.gold); for (let i = 0; i <= 40; i++) { const u = i / 40, x = (u - 0.5) * 2 * w, y = 5.02 - 0.12 * Math.abs(Math.sin(u * PI * 5)); G.drop(x, Y0 + y - 0.04, zc - 0.15, 0.018, 0.05, 0.11, 3); }
    G.tube([[-w, Y0 + 0.44, zc - 0.05], [w, Y0 + 0.44, zc - 0.05]], 0.028, 5);
    glows.push([0, Y0 + 3.4, zf(1.2), 2.6, 0, 0.05]);
  }
  // ===== העמודים (1.35..7.2) =====
  for (const x of xs) { base(G, x, zf(1.42), Y0 + 1.35, 0.23); G.mat(C.woodL, K.flute); G.lathe(x, zf(1.42), [[0.23, 1.6, 0.8], [0.235, 3.2], [0.225, 4.8], [0.195, 6.45, 0.85]], 16, { y: Y0, uvr: 14 }); ringG(x, zf(1.42), 2.9, 0.24); capital(G, x, Y0 + 6.45, zf(1.42), 0.2, 0.75, { seg: 10 }); }
  for (const x of tw) { base(G, x, zf(1.5), Y0 + 1.35, 0.25); twisted(G, x, zf(1.5), Y0 + 1.6, Y0 + 6.45, 0.25); capital(G, x, Y0 + 6.45, zf(1.5), 0.21, 0.75, { seg: 10 }); }
  function ringG(x, z, y, r) { G.mat(C.gold, K.gold); G.lathe(x, z, [[r, 0], [r * 1.14, 0.03], [r * 1.14, 0.08], [r, 0.11]], 12, { y: Y0 + y }); }
  // לוחות הצד: גומחה מקושתת עם קונכייה, לוח גילוף ופס
  for (const s of [-1, 1]) {
    const a = s * 3.7, h = { a, w: 0.72, b0: 1.7, hs: 5.1 };
    G.mat(BODY, K.wood); G.archWall(FP(0.95), s < 0 ? -4.6 : 2.75, s < 0 ? -2.75 : 4.6, 1.35, 7.2, h, { seg: 14, div: 1.2 }); G.reveal(FP(0.95), h, 0, -0.38, 0, 14, 0.5);
    G.mat(C.woodL, K.gilt, L.panel); archFill(G, FP(0.95), h, -0.36, 14, [0, 0, 1, 2.9]);
    G.mat(C.gold, K.gold); G.sweep(FP(0.95), Geo.archPath(h, 16), [[0, 0], [0.01, 0.07], [0.06, 0.1], [0.1, 0.07], [0.12, 0]]);
    for (let i = 0; i < 9; i++) { const t = PI * (i + 0.5) / 9; G.surf(1, 3, (u, v) => { const r = 0.1 + 0.6 * v, q = (u - 0.5) * 0.24 * v; return [a + Math.cos(t) * r - Math.sin(t) * q, Y0 + 5.12 + Math.sin(t) * r + Math.cos(t) * q, zf(0.66 + 0.2 * v * v - Math.abs(u - 0.5) * 0.08 * v)]; }, { ao: (u, v) => 0.5 + 0.5 * v }); } // הקונכייה
    flower3(G, a, Y0 + 3.35, zf(0.62), 0.42, 10); rosette(a, 6.4, 0.3);
    // כן עם אגרטל זהב בתוך הגומחה
    G.mat(C.woodL, K.wood); G.box(a - 0.34, Y0 + 1.7, zf(1.1), a + 0.34, Y0 + 1.95, zf(0.6), 'k'); urn(G, a, Y0 + 1.95, zf(0.86), 0.72);
    // בין זוג העמודים החיצוניים
    G.mat(BODY, K.wood); bx(s * 4.6, 1.35, s * W, 7.2, 0.95, 0.9, 'k'); framed(G, FP(0.95), s < 0 ? -5.68 : 5.12, 1.6, s < 0 ? -5.12 : 5.68, 6.9, { k: K.gilt, layer: L.panel, m: 0.07 });
  }
  // ===== הכרכוב הראשי (7.2..8.35), בולט מעל העמודים =====
  {
    const P = front(W + 0.02, 1.12, 0.62, [[-6.35, -4.5], [-2.8, -1.55], [1.55, 2.8], [4.5, 6.35]]), pl = plan(Y0), rv = (a) => a.map(([w, n, o]) => [-w, n, o]);
    G.mat(C.wood, K.wood); G.sweep(pl, P, rv([[-0.4, 7.2], [0, 7.2, 0.7], [0, 7.32], [0.04, 7.33, 0.8], [0.04, 7.44]])); G.mat(C.goldD, K.gold); G.sweep(pl, P, rv([[0.04, 7.44], [0.09, 7.47], [0.09, 7.52], [0.02, 7.55, 0.7]]));
    G.mat(C.wood, K.gilt, L.vine); G.sweep(pl, P, [[0, 7.54], [0, 7.98]], { uv: 1.14, vLen: 1 });
    G.mat(C.woodL, K.wood); G.sweep(pl, P, rv([[0, 7.98, 0.6], [0.08, 8.0], [0.08, 8.12, 0.7], [0.28, 8.14, 0.75], [0.3, 8.24], [0.38, 8.3], [0.4, 8.38], [-0.6, 8.4]])); G.mat(C.gold, K.gold); G.sweep(pl, P, rv([[0.38, 8.3], [0.42, 8.33], [0.42, 8.38], [0.38, 8.4]]));
    // שיניים
    G.mat(C.woodL, K.wood); for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; if (Math.abs(a[1] - b[1]) > 0.01) continue; const n = Math.floor(Math.abs(b[0] - a[0]) / 0.19); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * (k + 0.5) / n; G.box(x - 0.05, Y0 + 8.0, a[1] - 0.2, x + 0.05, Y0 + 8.13, a[1], 'tk', 1, 0.8); } }
  }
  // ===== הקומה העליונה (8.4..12) =====
  {
    const y = 8.4, H = { a: 0, w: 2.0, b0: y, hs: y + 1.0 }, pf = FP(0.7);
    // גוף הקשת: קיר עץ עם קשת עיוורת ובתוכה ורדה מוזהבת גדולה
    G.mat(BODY, K.wood); const out = { a: 0, w: 2.72, b0: y, hs: y + 0.95 }; archFill(G, pf, out, 0, 22, [0, 0, 5.4, 4]); G.reveal(pf, out, 0, -1.3, 0, 22, 1);
    G.mat(C.woodL, K.gilt, L.rosette); G.quad([1.42, Y0 + y + 0.5, zf(0.76)], [-1.42, Y0 + y + 0.5, zf(0.76)], [-1.42, Y0 + y + 3.0, zf(0.76)], [1.42, Y0 + y + 3.0, zf(0.76)], [0, 0, -1], [0, 0, 1, 1]);
    G.mat(C.wood, K.gilt, L.vine); G.sweep(pf, Geo.archPath({ ...H, w: 2.0 }, 22), [[0, 0.1], [0.42, 0.1]], { uv: 1.2, vLen: 1 });
    G.mat(C.woodL, K.wood); G.sweep(pf, Geo.archPath(H, 22), [[-0.16, 0], [-0.14, 0.16], [-0.06, 0.24], [0, 0.18], [0, 0.08]]); G.sweep(pf, Geo.archPath({ ...H, w: 2.42 }, 22), [[0, 0.08], [0.02, 0.24], [0.12, 0.42], [0.24, 0.46], [0.3, 0.5], [0.34, 0.4], [0.34, 0]]);
    G.mat(C.gold, K.gold); G.sweep(pf, Geo.archPath({ ...H, w: 2.4 }, 24), [[0, 0.12], [0.02, 0.28], [0.08, 0.28], [0.1, 0.12]]);
    flower3(G, 0, Y0 + y + 1.76, zf(0.8), 0.95, 12, 0.3);
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, c = Math.cos(a), q = Math.sin(a), r0 = 1.0, r1 = i % 2 ? 1.18 : 1.32; G.quad([c * r0 - q * 0.05, Y0 + y + 1.76 + q * r0 + c * 0.05, zf(0.8)], [c * r0 + q * 0.05, Y0 + y + 1.76 + q * r0 - c * 0.05, zf(0.8)], [c * r1 + q * 0.01, Y0 + y + 1.76 + q * r1 - c * 0.01, zf(0.86)], [c * r1 - q * 0.01, Y0 + y + 1.76 + q * r1 + c * 0.01, zf(0.86)], [0, 0, -1]); }
    // צדדים יורדים: וולוטות גדולות, אדנים וכדים
    for (const s of [-1, 1]) {
      const pv = { ...FP(0.5), O: [0, Y0, zf(0.55)] };
      G.mat(BODY, K.wood); // לוח מדורג עקום: מהקשת אל הקצה
      { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push([s * (2.6 + 3.55 * t), y + 2.15 * Math.pow(1 - t, 1.6) + 0.45]); } for (let i = 0; i < 12; i++) { const a = p[i], b = p[i + 1]; G.quad([a[0], Y0 + y, zf(0.5)], [b[0], Y0 + y, zf(0.5)], [b[0], Y0 + b[1], zf(0.5)], [a[0], Y0 + a[1], zf(0.5)], [0, 0, -1], [a[0], 0, b[0], 1], [0.6, 0.6, 1, 1]); } const q = s > 0 ? p : p.slice().reverse(); G.mat(C.woodL, K.wood); G.sweep(pv, q, [[-0.14, 0], [-0.1, 0.16], [0, 0.26], [0.1, 0.24], [0.14, 0.1], [0.14, -1.0]]); G.mat(C.gold, K.gold); G.sweep(pv, q, [[-0.05, 0.2], [-0.03, 0.29], [0.03, 0.29], [0.05, 0.2]]); }
      G.mat(C.gold, K.gold); volute(G, pv, s * 3.2, y + 0.86, 0.72, s, 1.4, 0.34, 0.16); volute(G, pv, s * 4.42, y + 0.42, 0.36, -s, 1.3, 0.28, 0.11); leaf(s * 3.6, y + 0.36, s > 0 ? 0.12 : PI - 0.12, 1.0, 0.62, 0.2); leaf(s * 4.7, y + 0.3, s > 0 ? 0.05 : PI - 0.05, 0.8, 0.6, 0.15);
      for (const [x, k, d] of [[5.4, 1.55, 1.3], [2.18, 1.05, 1.45]]) { G.mat(C.wood, K.wood); G.box(s * x - 0.3, Y0 + y, zf(d + 0.3), s * x + 0.3, Y0 + y + 0.42, zf(d - 0.3), 'b'); G.mat(C.goldD, K.gold); G.box(s * x - 0.35, Y0 + y + 0.4, zf(d + 0.35), s * x + 0.35, Y0 + y + 0.48, zf(d - 0.35), ''); urn(G, s * x, Y0 + y + 0.48, zf(d), k); }
    }
    G.push(0, Y0 + 12.25, zf(0.6), 0, 1.32); crown(0, 0, 0); G.pop(); glows.push([0, Y0 + 12.9, zf(1.8), 2.2, 0, 0.12]);
  }
  // הכתר העיטורי: טבעת, אבני חן, שמונה קשתות ועלים
  function crown(x, y, z) {
    G.mat(C.wood, K.wood); G.box(x - 0.75, y - 0.32, z - 0.5, x + 0.75, y, z + 0.5, 'b'); G.mat(C.velvet, K.matte); G.lathe(x, z, [[0.6, 0.12], [0.62, 0.3], [0.42, 0.62], [0.1, 0.78]], 14, { y });
    G.mat(C.gold, K.gold); G.lathe(x, z, [[0.66, 0], [0.72, 0.03], [0.72, 0.09], [0.66, 0.12], [0.68, 0.26], [0.75, 0.29], [0.75, 0.34], [0.69, 0.36], [0.6, 0.34, 0.6]], 24, { y });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = Math.cos(a), d = Math.sin(a); G.mat(C.gold, K.gold); G.surf(1, 3, (u, v) => { const q = (u - 0.5) * 0.3 * (1 - v * v), r = 0.7 + 0.1 * v; return [x + c * r - d * q, y + 0.33 + 0.4 * v * (i % 2 ? 0.7 : 1), z + d * r + c * q]; }, { flip: true }); G.mat(i % 3 === 0 ? '#c21f35' : i % 3 === 1 ? '#2450b8' : '#1f8a5a', K.crystal); G.drop(x + c * 0.71, y + 0.19, z + d * 0.71, 0.055, 0.06, 0.06, 4); }
    G.mat(C.gold, K.gold); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2, p = []; for (let k = 0; k <= 8; k++) { const t = k / 8, r = 0.66 * Math.cos(t * PI / 2) + 0.1 * Math.sin(t * PI); p.push([x + Math.cos(a) * r, y + 0.34 + 0.72 * Math.sin(t * PI / 2), z + Math.sin(a) * r]); } G.tube(p, 0.045, 4, 0.03); }
    G.lathe(x, z, [[0.1, 1.02], [0.13, 1.08], [0.05, 1.13], [0.17, 1.26], [0.19, 1.34], [0.15, 1.45], [0.0, 1.52]], 10, { y });
  }
  // נר התמיד: תלוי בשלוש שרשראות לפני הארון
  {
    const x = 0, z = zf(2.75), y = Y0 + 6.7; G.mat(C.gold, K.gold);
    G.lathe(x, z, [[0, -0.42], [0.05, -0.36], [0.03, -0.3], [0.14, -0.2], [0.21, -0.05], [0.23, 0.04], [0.2, 0.06], [0.16, 0.02, 0.6]], 12, { y }); G.lathe(x, z, [[0.14, 0.72], [0.17, 0.78], [0.08, 0.86], [0.02, 0.96]], 10, { y });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; G.tube([[x + Math.cos(a) * 0.21, y + 0.04, z + Math.sin(a) * 0.21], [x + Math.cos(a) * 0.14, y + 0.74, z + Math.sin(a) * 0.14]], 0.011, 3); }
    G.tube([[x, y + 0.95, z], [x, 25.2, z]], 0.014, 3); G.mat('#a32a1c', K.crystal); G.lathe(x, z, [[0.1, 0.05], [0.14, 0.16], [0.12, 0.3], [0.13, 0.34]], 10, { y }); G.mat('#ffb45a', K.lamp); G.drop(x, y + 0.2, z, 0.05, 0.17, 0.07, 5); glows.push([x, y + 0.24, z, 0.95, 0, 0.9]); lamps.push([x, y, z - 0.4, 2.2]);
  }
  // שני כני מנורות זהב גבוהים בצדי הארון (קנה אחד, שישה גביעים בעיגול)
  for (const s of [-1, 1]) {
    const x = s * 7.7, z = 61.6; G.mat(C.gold, K.gold); G.lathe(x, z, [[0.42, 0], [0.42, 0.07], [0.3, 0.12], [0.12, 0.25, 0.7], [0.1, 0.5], [0.16, 0.62], [0.07, 0.72], [0.065, 1.7], [0.13, 1.8], [0.06, 1.9], [0.06, 2.9], [0.12, 3.0], [0.05, 3.1]], 10, { y: Y0 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), d = Math.sin(a); G.mat(C.gold, K.gold); G.tube([[x, Y0 + 2.95, z], [x + c * 0.28, Y0 + 2.8, z + d * 0.28], [x + c * 0.44, Y0 + 2.95, z + d * 0.44], [x + c * 0.45, Y0 + 3.15, z + d * 0.45]], 0.02, 4); G.lathe(x + c * 0.45, z + d * 0.45, [[0.03, 3.13], [0.075, 3.2], [0.05, 3.22]], 6, { y: Y0 }); G.mat('#ffe2b0', K.lamp); G.lathe(x + c * 0.45, z + d * 0.45, [[0.035, 3.2], [0.045, 3.3], [0.0, 3.42]], 5, { y: Y0 }); }
    glows.push([x, Y0 + 3.3, z, 1.5, 0, 0.45]); lamps.push([x, Y0 + 3.4, z - 0.3, 6]); boxes.push({ x, z, hw: 0.45, hd: 0.45 }); rects.push([x - 0.4, z - 0.4, x + 0.4, z + 0.4, 0.7]);
  }
  lamps.push([-5.2, 13.2, 63.4, 8], [5.2, 13.2, 63.4, 8], [0, 9.5, 60.5, 10], [-4.5, 4.5, 60.5, 5], [4.5, 4.5, 60.5, 5]); // אור מוסתר על הארון ועל הגומחה
  segs.push([-W, ARK.z - 1.9, W, ARK.z - 1.9, 0.12], [-9.6, 63.9, -W, 63.9, 0.1], [W, 63.9, 9.6, 63.9, 0.1]);
}
