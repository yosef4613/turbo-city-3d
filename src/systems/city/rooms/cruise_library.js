// "כוכב הים" — הספרייה והטרקלין, ובית הכנסת (r7-cruise). ספרייה: עץ חם, כחול עמוק ועור; בצד ימין — טרקלין סביב אח חשמלית ושטיח עגול.
// בית הכנסת: עץ דבש בהיר, שטיח ירוק עמוק, ארון קודש עם פרוכת. בלי אותיות, בלי ציטוטים, ובלי שני קווים שחוצים זה את זה.
import { m, C, WALLS, lamp, hoop, disc, sconce, armchair, sofa, lowTable, floorLamp, painting } from './cruise_parts.js';
import { FL, ROOM } from './cruise_plan.js';

const P = Math.PI, P2 = P * 2, E = P / 2, HL = 4.2, HS = 4.0;
const L = {
  wood: m('veneer', '#7d5236', { gloss: 0.35 }), woodD: m('veneer', '#4c3020', { gloss: 0.4 }), woodL: m('veneer', '#a87c56', { gloss: 0.3 }), brass: m('metal', '#d6b372', { gloss: 0.9 }), books: m('books', '#ffffff'), top: m('flat', '#d8cdb6'), page: m('paper', '#fffaf0', { scale: 3 }), pageF: m('flat', '#fdf6e6'),
  tan: m('leather', '#9c6a45'), green: m('flat', '#2f7a57', { gloss: 0.9, glow: 0.35, kind: 4 }), navy: m('carpet', '#2c4668'), sand: m('carpet', '#b9a27a'), burg: m('carpet', '#6e4238'), stone: m('marble', '#efe8da', { gloss: 0.6 }), soot: m('flat', '#1d1a19'),
};
const BK = ['#8c3b34', '#2b4c70', '#3a6a4e', '#c29d56', '#5e4263', '#d8ceb8', '#454a52', '#9d6238', '#3f7480'].map((c) => m('flat', c, { gloss: 0.12 }));
const S = {};

// ---------- ספרייה ----------
/** ארון ספרים גבוה: ארוניות למטה, מדפים מלאים, כרכוב ופליז. n — יחידות, w — רוחב יחידה; gap — יחידה שנשארת פתוחה (גומחה) */
function bookcase(K, p, n, w, h, seed = 1) {
  const W = n * w, D = 0.4, base = 0.72, rows = Math.round((h - base - 0.3) / 0.43), sh = (h - base - 0.24) / rows;
  return K.put(p, W, D, h, (g) => {
    g.box(0, 0, 0.02, W, 0.1, D - 0.04, L.woodD); g.box(0, 0.1, 0, W, base - 0.12, D, L.wood); g.box(0, base - 0.02, -0.02, W + 0.04, 0.05, D + 0.06, L.woodD, { bev: 0.012, bottom: true }); g.box(0, base, D / 2 - 0.02, W, h - base - 0.2, 0.03, L.woodD, { ao: 0.7 });
    g.box(0, h - 0.22, -0.01, W + 0.06, 0.13, D + 0.04, L.wood, { bottom: true, ao: 1 }); g.box(0, h - 0.09, -0.03, W + 0.14, 0.09, D + 0.1, L.woodD, { bottom: true, bev: 0.02, ao: 1 }); g.box(0, h - 0.13, -D / 2 - 0.045, W + 0.06, 0.018, 0.012, L.brass, { ao: 1 });
    for (let i = 0; i <= n; i++) { g.box(-W / 2 + i * w, base, -0.005, 0.07, h - base - 0.2, D + 0.01, L.wood, { ao: 0.95 }); }
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + (i + 0.5) * w; for (const s of [-1, 1]) { g.box(x + s * w * 0.235, 0.17, -D / 2 - 0.008, w * 0.42, base - 0.28, 0.018, L.woodL, { bev: 0.004, ao: 1 }); g.ball(x + s * 0.06, 0.45, -D / 2 - 0.03, 0.018, 0.018, 0.018, L.brass, 6, 4); }
      for (let j = 0; j < rows; j++) {
        const y = base + 0.02 + j * sh, q = i * 5 + j * 3 + seed, hh = Math.min(sh - 0.08, 0.3), t = L.books.tile / 4, v = (q % 4) * t, u0 = q * 0.41, a = -w / 2 + 0.045, b = w / 2 - 0.045; if (j) g.box(x, y - 0.03, 0.01, w - 0.07, 0.03, D - 0.05, L.wood, { bottom: true, ao: 0.95 });
        const deco = q % 7 === 3 && j > 0 && j < rows - 1, cut = deco ? 0.1 : b; // מדף עם חפץ: ספרים רק בחצי
        g.quad([x + cut, y, -0.07], [x + a, y, -0.07], [x + a, y + hh, -0.07], [x + cut, y + hh, -0.07], [0, 0, -1], L.books, [[u0, v + 0.01], [u0 + cut - a, v + 0.01], [u0 + cut - a, v + t - 0.02], [u0, v + t - 0.02]], [0.62, 0.62, 0.95, 0.95]); g.flat(x + a, -0.07, x + cut, 0.12, y + hh, L.top, true, 0.6);
        if (deco) { const X = x + 0.1 + (b - 0.1) / 2; if (q % 2) { g.box(X, y, -0.05, 0.3, 0.03, 0.1, L.woodD); g.box(X, y + 0.03, -0.05, 0.26, 0.04, 0.06, C.navy); g.rod([X, y + 0.05, -0.05], [X, y + 0.3, -0.05], 0.006, L.brass, 4); g.quad([X + 0.11, y + 0.09, -0.05], [X + 0.01, y + 0.09, -0.05], [X + 0.01, y + 0.29, -0.05], [X + 0.02, y + 0.29, -0.05], [0, 0, -1], L.pageF, [[0, 0], [0.1, 0], [0.1, 0.2], [0, 0.2]]); } else { g.cyl(X, y, -0.05, 0.05, 0.09, 0.12, m('flat', '#3f7480', { gloss: 0.8 }), 10); g.cyl(X, y + 0.12, -0.05, 0.09, 0.045, 0.1, m('flat', '#3f7480', { gloss: 0.8 }), 10); } }
        else { let X = x + a + 0.06 + ((q * 13) % 9) * 0.07; for (let k = 0; k < 5; k++) { const bw = 0.036 + ((q + k * 7) % 5) * 0.007, bh = 0.23 + ((q * 3 + k * 5) % 6) * 0.017; if (X + bw > x + b) break; const mt = BK[(q * 5 + k * 4) % BK.length]; g.box(X + bw / 2, y, -0.09, bw - 0.004, Math.min(bh, sh - 0.05), 0.13, mt, { ao: 0.95 }); X += bw; } }
      }
    }
  }, { a: 0.6 });
}
/** מנורת קריאה: רגל פליז ואהיל ירוק מוארך */
const deskLamp = (g, x, y, z) => { g.box(x, y, z, 0.17, 0.02, 0.13, L.brass, { bev: 0.006 }); g.cyl(x, y + 0.02, z, 0.012, 0.012, 0.3, L.brass, 6); g.rod([x - 0.16, y + 0.32, z], [x + 0.16, y + 0.32, z], 0.009, L.brass, 4); const n = 5; for (let i = 0; i < n; i++) { const a = (i / n) * P, b = ((i + 1) / n) * P, q = (t, k) => [x + k, y + 0.29 + Math.sin(t) * 0.075, z - Math.cos(t) * 0.075], c = (a + b) / 2; g.quad(q(a, 0.18), q(a, -0.18), q(b, -0.18), q(b, 0.18), [0, Math.sin(c), -Math.cos(c)], L.green, [[0, 0], [0.3, 0], [0.3, 0.05], [0, 0.05]]); } g.flat(x - 0.17, z - 0.07, x + 0.17, z + 0.07, y + 0.292, C.warm, false); };
/** ספר פתוח */
const openBook = (g, x, y, z, s = 1, c = BK[1]) => { g.box(x, y, z, 0.36 * s, 0.012, 0.25 * s, c); for (const k of [-1, 1]) { const a = [x + (k > 0 ? 0.004 : -0.17) * s, x + (k > 0 ? 0.17 : -0.004) * s], hi = y + 0.035 * s, lo = y + 0.02 * s, yl = k > 0 ? hi : lo, yr = k > 0 ? lo : hi, z0 = z - 0.115 * s, z1 = z + 0.115 * s; g.quad([a[0], yl, z1], [a[1], yr, z1], [a[1], yr, z0], [a[0], yl, z0], [0, 1, 0], L.page, [[0, 0], [0.17, 0], [0.17, 0.23], [0, 0.23]]); g.quad([a[1], y + 0.01, z0], [a[0], y + 0.01, z0], [a[0], yl, z0], [a[1], yr, z0], [0, 0, -1], L.pageF, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]); g.quad([a[0], y + 0.01, z1], [a[1], y + 0.01, z1], [a[1], yr, z1], [a[0], yl, z1], [0, 0, 1], L.pageF, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]); } };
const pile = (g, x, y, z, n, k = 0) => { for (let i = 0; i < n; i++) g.box(x + ((i * 7 + k) % 3 - 1) * 0.012, y + i * 0.04, z, 0.24 - (i % 2) * 0.03, 0.038, 0.17, BK[(i * 2 + k) % BK.length], { ao: 1 }); };
/** גלובוס ענק במעמד עץ */
const LAND = [[0.13, 0.27, 0.085, 0.11], [0.17, 0.4, 0.035, 0.07], [0.225, 0.6, 0.05, 0.13], [0.24, 0.74, 0.025, 0.08], [0.3, 0.13, 0.04, 0.06], [0.52, 0.27, 0.07, 0.07], [0.52, 0.45, 0.075, 0.09], [0.555, 0.6, 0.04, 0.12], [0.7, 0.25, 0.17, 0.1], [0.71, 0.4, 0.03, 0.09], [0.8, 0.38, 0.05, 0.08], [0.88, 0.64, 0.05, 0.06], [0.61, 0.62, 0.012, 0.05]]; // יבשות: אורך, רוחב, חצאי צירים
function globe(K, x, z, r = 0.56) {
  K.put([x, z, 0], 1.5, 1.5, 1.5, (g) => {
    const cy = 1.02, land = m('flat', '#c9ad72', { gloss: 0.35 }), sea = m('flat', '#3e7f97', { gloss: 0.5 }), ice = m('flat', '#efe9d8', { gloss: 0.3 }), n = 36, k = 18, q = (i, j, R) => { const a = (i / n) * P2, b = (j / k) * P; return [Math.sin(b) * Math.sin(a) * R, cy + Math.cos(b) * R, -Math.sin(b) * Math.cos(a) * R]; };
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const U = (i + 0.5) / n, V = (j + 0.5) / k, on = LAND.some(([a, b, c, d]) => ((U - a) / c) ** 2 + ((V - b) / d) ** 2 < 1), c = q(i + 0.5, j + 0.5, 1); g.quad(q(i + 1, j + 1, r), q(i, j + 1, r), q(i, j, r), q(i + 1, j, r), [c[0], c[1] - cy, c[2]], j === k - 1 || j === 0 ? ice : on ? land : sea, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], 0.82 + 0.18 * (c[1] - cy)); }
    hoop(g, 0, cy, 0, r + 0.1, 0.035, L.wood, 28, 0, P2, 6); hoop(g, 0, cy + 0.03, 0, r + 0.1, 0.012, L.brass, 28, 0, P2, 4); for (let i = 0; i < 18; i++) { const a = (i / 18) * P2, b = ((i + 1) / 18) * P2, R = r + 0.035; g.rod([Math.cos(a) * R, cy + Math.sin(a) * R, 0], [Math.cos(b) * R, cy + Math.sin(b) * R, 0], 0.014, L.brass, 5); }
    for (let i = 0; i < 4; i++) { const a = i * E + P / 4, X = Math.sin(a), Z = Math.cos(a); g.rod([X * (r + 0.1), cy, Z * (r + 0.1)], [X * 0.42, 0.06, Z * 0.42], 0.035, L.wood, 7); g.ball(X * 0.42, 0.05, Z * 0.42, 0.055, 0.05, 0.055, L.brass, 7, 5); g.rod([X * 0.44, 0.3, Z * 0.44], [0, 0.34, 0], 0.02, L.wood, 5); } g.cyl(0, 0.3, 0, 0.05, 0.03, 0.12, L.brass, 8);
  }, { a: 0.4 });
}
function telescope(K, x, z, yaw) {
  K.put([x, z, yaw], 0.8, 0.8, 1.5, (g) => { for (let i = 0; i < 3; i++) { const a = i * 2.094 + P / 3; g.rod([Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42], [Math.sin(a) * 0.05, 1.2, -Math.cos(a) * 0.05], 0.022, L.wood, 6); g.ball(Math.sin(a) * 0.42, 0.02, -Math.cos(a) * 0.42, 0.03, 0.025, 0.03, L.brass, 6, 4); } g.cyl(0, 1.16, 0, 0.06, 0.05, 0.1, L.brass, 10); g.rod([0, 1.26, 0], [0, 1.36, 0], 0.025, L.brass, 6); const q = (t) => [0, 1.38 - t * 0.2, t]; for (const [a, b, r, mt] of [[-0.62, 0.12, 0.062, L.brass], [-0.3, 0.02, 0.066, C.leatherN], [0.1, 0.42, 0.045, L.brass], [0.4, 0.56, 0.032, L.brass], [-0.68, -0.6, 0.075, L.brass], [0.54, 0.6, 0.04, C.dark]]) { g.rod(q(a), q(b), r, mt, 14); } const e = q(-0.68), f = q(0.6); for (const [c, r, s, mt] of [[e, 0.075, 1, m('flat', '#9fc7d6', { gloss: 1 })], [f, 0.04, -1, C.dark]]) for (let i = 0; i < 10; i++) { const a = (i / 10) * P2, b = ((i + 1) / 10) * P2, A = [Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]], B = [Math.cos(b) * r, c[1] + Math.sin(b) * r, c[2]], O = [0, c[1], c[2]]; if (s > 0) g.quad(B, A, O, O, [0, 0, -1], mt, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]); else g.quad(A, B, O, O, [0, 0, 1], mt, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]); } }, { a: 0.2 });
}
const CH = { x: -9.75, z: 8.6, s: 0.062 }; // שולחן השחמט
function chess(K) {
  K.put([CH.x, CH.z, 0], 0.8, 0.8, 0.7, (g) => {
    g.box(0, 0.64, 0, 0.78, 0.05, 0.78, L.wood, { bev: 0.012, bottom: true }); g.cyl(0, 0.04, 0, 0.06, 0.045, 0.6, L.woodD, 10); g.cyl(0, 0, 0, 0.26, 0.2, 0.05, L.woodD, 14); g.ball(0, 0.32, 0, 0.085, 0.1, 0.085, L.wood, 10, 6);
    const s = CH.s, dk = m('flat', '#5b3a26'), lt = m('flat', '#eadcc0'), wh = m('flat', '#fbf3e0', { gloss: 0.4 }), bl = m('flat', '#33241d', { gloss: 0.4 }), y = 0.69; g.box(0, y, 0, s * 8.7, 0.012, s * 8.7, dk); g.flat(-s * 4, -s * 4, s * 4, s * 4, y + 0.0135, lt, true); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) g.flat((i - 4) * s, (j - 4) * s, (i - 3) * s, (j - 3) * s, y + 0.016, dk, true);
    const pc = (i, j, mt, k) => { const x = (i - 3.5) * s, z = (j - 3.5) * s, h = [0.045, 0.06, 0.075, 0.09][k]; g.cyl(x, y + 0.016, z, 0.021, 0.018, 0.01, mt, 7); g.cyl(x, y + 0.024, z, 0.014, 0.008, h, mt, 6, { noTop: true }); if (k === 1) g.cyl(x, y + 0.024 + h, z, 0.015, 0.017, 0.018, mt, 6); else g.ball(x, y + 0.03 + h, z, 0.013 + k * 0.001, 0.014 + k * 0.002, 0.013 + k * 0.001, mt, 6, 4); };
    for (const [i, j, k] of [[0, 7, 1], [2, 7, 2], [4, 7, 3], [5, 7, 2], [7, 7, 1], [0, 6, 0], [1, 6, 0], [2, 5, 0], [3, 4, 0], [5, 6, 0], [6, 6, 0], [7, 5, 0]]) pc(i, j, wh, k); for (const [i, j, k] of [[0, 0, 1], [3, 0, 3], [4, 0, 3], [6, 0, 2], [7, 0, 1], [0, 1, 0], [1, 2, 0], [3, 3, 0], [4, 2, 0], [6, 1, 0], [7, 1, 0]]) pc(i, j, bl, k); g.cyl(0.31, 0.69, 0.18, 0.02, 0.016, 0.05, bl, 7); g.cyl(0.32, 0.69, 0.08, 0.018, 0.012, 0.04, bl, 7);
  }, { a: 0.4 });
  K.prop('lib_knight', [CH.x + 1.5 * CH.s, CH.z + 2.5 * CH.s, 0], (g) => { const w = m('flat', '#fbf3e0', { gloss: 0.4 }); g.cyl(0, 0, 0, 0.022, 0.019, 0.012, w, 8); g.cyl(0, 0.012, 0, 0.016, 0.012, 0.03, w, 7); g.box(0, 0.038, -0.004, 0.018, 0.036, 0.024, w, { bev: 0.006 }); g.box(0, 0.052, -0.02, 0.015, 0.016, 0.026, w); }, { y: 0.706 });
  S.ch = [[CH.x, CH.z - 0.78, P], [CH.x, CH.z + 0.78, 0]].map((p) => armchair(K, p, L.tan, { pillow: C.navyF }));
}
const FIRE = { x: 7.7, z: ROOM.library[1] }, RUG = { x: 7.7, z: 2.55 };
function fireplace(K) {
  K.put([FIRE.x, FIRE.z + 0.36, P], 2.9, 0.62, 1.4, (g) => {
    g.box(0, 0, -0.08, 3.0, 0.07, 0.95, C.marbleN, { bev: 0.01 }); for (const s of [-1, 1]) { g.box(s * 1.05, 0.07, 0, 0.5, 1.2, 0.5, L.stone, { bev: 0.015 }); g.box(s * 1.05, 0.2, -0.262, 0.34, 0.92, 0.02, m('marble', '#d9cdb8', { gloss: 0.5 }), { bev: 0.006, ao: 1 }); g.box(s * 1.05, 1.17, -0.02, 0.58, 0.1, 0.58, L.stone, { bev: 0.02, bottom: true }); }
    g.box(0, 0.95, 0, 1.62, 0.33, 0.5, L.stone, { bottom: true }); g.ball(0, 1.11, -0.25, 0.3, 0.1, 0.04, m('marble', '#d9cdb8', { gloss: 0.5 }), 14, 6); g.box(0, 1.27, -0.05, 2.95, 0.09, 0.72, L.wood, { bev: 0.025, bottom: true });
    // תא האש: דפנות כהות, גזעים, גחלים ולהבות מרצדות
    g.plane(0, 0.07, 0.2, 1.62, 0.9, L.soot); for (const s of [-1, 1]) g.quad(...(s > 0 ? [[0.8, 0.07, 0.2], [0.8, 0.07, -0.24], [0.8, 0.95, -0.24], [0.8, 0.95, 0.2]].reverse() : [[-0.8, 0.07, -0.24], [-0.8, 0.07, 0.2], [-0.8, 0.95, 0.2], [-0.8, 0.95, -0.24]].reverse()).map((v) => v), [-s, 0, 0], m('brick', '#6b4a3c'), [[0, 0.95], [0.44, 0.95], [0.44, 0.07], [0, 0.07]]);
    const f = (c) => m('flat', c, { glow: 1, kind: 3 }), em = f('#ff6a1c'); for (let i = 0; i < 9; i++) g.ball(-0.42 + i * 0.105, 0.1, -0.02 + (i % 3) * 0.05, 0.075, 0.04, 0.07, i % 2 ? em : f('#d8401a'), 6, 4); for (const [a, b] of [[[-0.5, 0.16, 0.06], [0.45, 0.2, 0.0]], [[-0.4, 0.2, -0.05], [0.5, 0.15, 0.1]], [[-0.3, 0.28, 0.04], [0.32, 0.29, 0.02]]]) g.rod(a, b, 0.06, m('wood', '#6e4a30'), 7);
    [[-0.34, 0.26, 0.09], [-0.18, 0.4, 0.11], [0.02, 0.52, 0.13], [0.2, 0.38, 0.11], [0.36, 0.24, 0.08]].forEach(([x, h, r], i) => { g.ball(x, 0.26 + h * 0.36, 0.05 + (i % 2) * 0.03, r, h * 0.42, 0.05, f('#ff8a1e'), 8, 6); g.ball(x, 0.25 + h * 0.26, 0.0 + (i % 2) * 0.03, r * 0.6, h * 0.28, 0.05, f('#ffd765'), 7, 5); });
    for (let i = 0; i < 7; i++) g.box(-0.6 + i * 0.2, 0.07, -0.23, 0.014, 0.2, 0.014, L.brass); g.rod([-0.7, 0.28, -0.23], [0.7, 0.28, -0.23], 0.014, L.brass, 5);
    for (const s of [-1, 1]) { g.cyl(s * 1.2, 1.36, -0.05, 0.07, 0.1, 0.2, m('flat', '#2f5c86', { gloss: 0.8 }), 12); g.cyl(s * 1.2, 1.56, -0.05, 0.1, 0.05, 0.08, m('flat', '#2f5c86', { gloss: 0.8 }), 12); } g.box(0.72, 1.36, -0.05, 0.2, 0.22, 0.1, L.wood, { bev: 0.02 }); pile(g, -0.7, 1.36, -0.05, 3, 2);
  }, { a: 0.5 });
  painting(K, { x: FIRE.x, z: FIRE.z + 0.1, yaw: P }, 2.5, 1.45, 1.95, 'lighthouse'); const p = { x: FIRE.x, z: FIRE.z + 0.1, yaw: P }; for (const s of [-1, 1]) sconce(K, K.pt(p, s * 1.95, 0), 2.35);
}
function library(K) {
  const g = K.G, [X0, Z0, X1, Z1] = ROOM.library;
  // תקרה: קורות עץ מקבילות ולוחות בהירים ביניהן
  for (let i = 0; i < 6; i++) { const z = Z0 + 1.3 + i * 2.46; g.box((X0 + X1) / 2, HL - 0.2, z, X1 - X0 - 0.16, 0.2, 0.24, L.wood, { bottom: true, ao: 1, noTop: true }); g.box((X0 + X1) / 2, HL - 0.215, z, X1 - X0 - 0.16, 0.016, 0.1, L.brass, { bottom: true, ao: 1, noTop: true }); }
  // ארונות הספרים והסולם
  bookcase(K, K.wall('n', 9.83, 0.2), 4, 1.72, 3.75, 1); bookcase(K, K.wall('n', 2.15, 0.2), 2, 1.72, 3.75, 5); bookcase(K, K.wall('s', 11.4 - 3.45, 0.2), 2, 1.72, 3.75, 3); bookcase(K, K.wall('s', 11.4 + 3.45, 0.2), 2, 1.72, 3.75, 8);
  { const y = 3.12, z = Z0 + 0.62; g.rod([-4.95, y, z], [1.8, y, z], 0.02, L.brass, 6); for (const x of [-4.9, -1.57, 1.75]) g.rod([x, y, z], [x, y, z - 0.16], 0.014, L.brass, 5); K.put([-3.3, z + 0.36, 0], 0.6, 0.62, 3, (q) => { for (const s of [-1, 1]) { q.rod([s * 0.24, 0.05, 0.26], [s * 0.24, y + 0.12, -0.36], 0.028, L.woodL, 7); q.ball(s * 0.24, 0.05, 0.26, 0.05, 0.05, 0.05, C.dark, 8, 5); q.box(s * 0.24, y - 0.05, -0.35, 0.05, 0.14, 0.06, L.brass); } for (let i = 1; i < 9; i++) { const t = i / 9; q.box(0, 0.05 + t * (y + 0.07) - 0.015, 0.26 - t * 0.62, 0.48, 0.03, 0.1, L.woodL, { bottom: true, ao: 1 }); } }, { a: 0.3 }); }
  // הגומחה שבין שני הארונות מדרום: מפת ים ומנורות
  { const p = K.wall('s', 11.4, 0.02); painting(K, p, 2.4, 1.6, 1.75, 'chart'); for (const s of [-1, 1]) sconce(K, K.pt(p, s * 1.52, 0), 2.35); K.put(K.wall('s', 11.4, 0.26), 2.6, 0.48, 0.85, (q) => { q.box(0, 0, 0, 2.5, 0.8, 0.42, L.wood, { bev: 0.01 }); q.box(0, 0.8, 0, 2.62, 0.05, 0.5, L.woodD, { bev: 0.012, bottom: true }); for (let i = 0; i < 4; i++) { q.box(-0.93 + i * 0.62, 0.1, -0.215, 0.54, 0.62, 0.014, L.woodL, { ao: 1 }); q.ball(-0.93 + i * 0.62, 0.62, -0.235, 0.02, 0.02, 0.02, L.brass, 6, 4); } pile(q, -0.9, 0.85, 0, 4, 1); q.box(0.1, 0.85, 0, 0.6, 0.05, 0.2, L.woodD); q.box(0.1, 0.9, 0, 0.44, 0.07, 0.1, C.navy); q.box(0.08, 0.97, 0, 0.3, 0.04, 0.08, C.white); q.cyl(0.02, 1.01, 0, 0.022, 0.02, 0.06, C.navy, 8); q.cyl(0.95, 0.85, 0, 0.09, 0.07, 0.02, L.brass, 12); q.cyl(0.95, 0.87, 0, 0.012, 0.012, 0.28, L.brass, 6); q.cyl(0.95, 1.12, 0, 0.17, 0.1, 0.18, C.shade, 16); }); }
  // שולחן הקריאה על שטיח כחול
  const T = { x: -2.1, z: 5.3 }; g.flat(T.x - 3.0, T.z - 2.05, T.x + 3.0, T.z + 2.05, 0.008, L.navy, true); g.flat(T.x - 2.85, T.z - 1.9, T.x + 2.85, T.z + 1.9, 0.012, L.sand, true); g.flat(T.x - 2.78, T.z - 1.83, T.x + 2.78, T.z + 1.83, 0.016, L.navy, true); for (const [x, z, w, d] of [[0, -1.55, 5.0, 0.05], [0, 1.55, 5.0, 0.05], [-2.5, 0, 0.05, 3.15], [2.5, 0, 0.05, 3.15]]) g.flat(T.x + x - w / 2, T.z + z - d / 2, T.x + x + w / 2, T.z + z + d / 2, 0.02, L.sand, true);
  K.put([T.x, T.z, 0], 3.6, 1.3, 0.77, (q) => { q.box(0, 0.71, 0, 3.6, 0.06, 1.3, L.wood, { bev: 0.018, bottom: true }); q.box(0, 0.772, 0, 3.3, 0.004, 1.0, m('leather', '#35566f', { gloss: 0.3 })); q.box(0, 0.58, 0, 3.3, 0.13, 1.04, L.woodD, { noTop: true }); for (const s of [-1, 1]) { q.box(s * 1.4, 0, 0, 0.16, 0.6, 0.72, L.wood, { bev: 0.01, noTop: true }); q.box(s * 1.4, 0, 0, 0.26, 0.08, 1.0, L.woodD, { bev: 0.02 }); } q.box(0, 0.14, 0, 2.7, 0.08, 0.1, L.woodD); for (const x of [-1.1, 0, 1.1]) deskLamp(q, x, 0.776, 0); openBook(q, -1.1, 0.778, 0.42, 1, BK[0]); openBook(q, 0.55, 0.778, -0.38, 1, BK[2]); openBook(q, 1.1, 0.778, 0.4, 0.9, BK[4]); pile(q, -1.48, 0.778, 0.3, 3, 3); pile(q, 0.5, 0.778, 0.33, 2, 5); pile(q, -0.6, 0.778, -0.36, 4, 0); });
  S.read = []; for (const [x, s] of [[-1.1, 1], [0, 1], [1.1, 1], [-1.1, -1], [0, -1], [1.1, -1]]) { const p = [T.x + x * 1.0 + (s > 0 ? 0.55 - 0.55 : 0), T.z + s * 0.92, s > 0 ? 0 : P]; K.put(p, 0.52, 0.52, 0.46, (q) => { for (const a of [-1, 1]) { q.box(a * 0.21, 0, -0.19, 0.04, 0.42, 0.04, L.woodD, { noTop: true }); q.box(a * 0.21, 0, 0.21, 0.04, 0.96, 0.04, L.woodD); } q.box(0, 0.4, 0, 0.47, 0.08, 0.46, L.tan, { bev: 0.03, bottom: true }); q.box(0, 0.58, 0.21, 0.38, 0.36, 0.05, L.tan, { bev: 0.02, bottom: true }); }, { a: 0.4 }); S.read.push({ x: p[0], z: p[1], yaw: p[2], sit: true, desk: true }); }
  globe(K, 3.1, 9.3); telescope(K, -10.2, 0.48, -E); chess(K);
  // שבילי שטיח מהדלתות
  const run = (x0, z0, x1, z1) => { g.flat(x0, z0, x1, z1, 0.006, L.sand, true); g.flat(x0 + 0.08, z0 + 0.08, x1 - 0.08, z1 - 0.08, 0.01, L.navy, true); g.flat(x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2, 0.014, L.sand, true); g.flat(x0 + 0.23, z0 + 0.23, x1 - 0.23, z1 - 0.23, 0.018, L.burg, true); for (let z = z0 + 0.95; z < z1 - 0.6; z += 1.1) for (const [q, y, mt] of [[0.3, 0.022, L.navy], [0.2, 0.026, L.sand]]) { const x = (x0 + x1) / 2; g.quad([x - q, y, z], [x, y, z + q * 1.3], [x + q, y, z], [x, y, z - q * 1.3], [0, 1, 0], mt, [[0, 0], [q, q], [q * 2, 0], [q, -q]]); } }; run(-7.95, -1.0, -6.05, 12.3); run(6.05, 6.3, 7.95, 12.3);
  // מנורת תקרה ארוכה מעל שולחן הקריאה
  { const y = 2.75; g.at(T.x, T.z, 0, 0); g.rod([-1.5, y, 0], [1.5, y, 0], 0.024, L.brass, 6); for (const x of [-1.0, 1.0]) { g.rod([x, y, 0], [x, HL, 0], 0.012, L.brass, 4); g.cyl(x, HL - 0.05, 0, 0.08, 0.1, 0.05, L.brass, 10); } for (let i = 0; i < 5; i++) { const x = -1.4 + i * 0.7; g.cyl(x, y - 0.1, 0, 0.05, 0.02, 0.1, L.brass, 8); g.ball(x, y - 0.19, 0, 0.115, 0.115, 0.115, C.globe, 12, 8); } g.at(0, 0, 0, 0); }
  // צד הטרקלין: אח, שטיח עגול, ספה וכורסאות
  fireplace(K); { const { x, z } = RUG; [[2.75, L.navy], [2.55, L.sand], [2.45, m('carpet', '#7c4a38')], [1.75, L.sand], [1.67, m('carpet', '#8e5a44')], [0.82, L.sand], [0.76, L.navy]].forEach(([r, mt], i) => disc(g, x, 0.008 + i * 0.004, z, i < 6 ? 0 : 0, r, mt, true, 48)); for (let i = 0; i < 24; i++) { const a = (i / 24) * P2, X = x + Math.sin(a) * 2.1, Z = z - Math.cos(a) * 2.1, e = 0.15; g.quad([X - e, 0.036, Z], [X, 0.036, Z + e], [X + e, 0.036, Z], [X, 0.036, Z - e], [0, 1, 0], i % 2 ? L.sand : L.navy, [[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2]]); } }
  S.sofa = sofa(K, [RUG.x, RUG.z + 2.35, 0], { w: 2.6, tex: 'leather', color: '#34516f' }); S.arm = [armchair(K, [RUG.x - 2.3, RUG.z - 0.15, E - 0.15], L.tan, { pillow: C.navyF }), armchair(K, [RUG.x + 2.3, RUG.z - 0.15, -E + 0.15], L.tan, { pillow: C.navyF })]; lowTable(K, RUG.x, RUG.z, 0.55, C.marble); K.put([RUG.x, RUG.z, 0], 0, 0, 0, (q) => openBook(q, 0.2, 0.445, -0.22, 0.8, BK[5])); { const a = S.arm[1]; K.put([a.x, a.z, a.yaw], 0, 0, 0, (q) => openBook(q, 0, 0.64, -0.4, 0.85, BK[0])); } floorLamp(K, 10.75, 0.1); floorLamp(K, 9.6, 5.2);
  // פינת קריאה ליד החלון המזרחי
  S.nook = [armchair(K, [10.1, 8.3, -E - 0.5], C.navyF, { pillow: C.gold }), armchair(K, [10.1, 10.7, -E + 0.5], C.navyF, { pillow: C.gold })]; lowTable(K, 10.3, 9.5, 0.36, L.wood);
  // ספסלי חלון מרופדים במערב, צמחים
  for (const z of [5.45]) { const r = K.put([-10.95, z, E], 2.6, 0.62, 0.5, (b) => { b.box(0, 0, 0.02, 2.6, 0.4, 0.58, L.wood, { bev: 0.01 }); b.box(0, 0.4, 0, 2.6, 0.11, 0.62, C.navyF, { bev: 0.04 }); for (const s of [-1, 1]) b.box(s * 1.0, 0.5, 0.15, 0.42, 0.34, 0.14, C.gold, { bev: 0.05 }); }); S.bench = { x: r.x, z: r.z, yaw: r.yaw, sit: true }; }
  for (const [x, z] of [[-10.7, 12.2], [10.75, 12.2], [10.8, -1.3], [4.65, -1.3]]) K.plant([x, z, x + z], { s: 1.55, pot: '#a9794c', n: 18 });
}

// ---------- בית הכנסת ----------
const Y = { oak: m('veneer', '#b98d62', { gloss: 0.3 }), oakD: m('veneer', '#7f5a3b', { gloss: 0.35 }), pale: m('plaster', '#f7efdd'), marble: m('marble', '#f7f0e2', { gloss: 0.8 }), gold: m('metal', '#dcb970', { gloss: 0.9 }), goldF: m('fabric', '#d9b672'), velvet: m('fabric', '#7a3445'), green: m('carpet', '#335a52'), greenD: m('carpet', '#26443f') };
const AR = { x: (ROOM.shul[0] + ROOM.shul[2]) / 2, z: ROOM.shul[1] + 0.75 }, BM = { x: AR.x, z: -7.6 };
/** קשת: חצי טבעת עומדת, מרכז (x, y), רדיוסים r0–r1, עומק d */
function arch(g, x, y, z, r0, r1, d, mt, n = 14) { for (let i = 0; i < n; i++) { const a = (i / n) * P, b = ((i + 1) / n) * P, q = (t, r, w) => [x + Math.cos(t) * r, y + Math.sin(t) * r, w], c = (a + b) / 2, uv = (...v) => v.map((p) => [p[0], p[1]]), f = [q(a, r1, z - d / 2), q(a, r0, z - d / 2), q(b, r0, z - d / 2), q(b, r1, z - d / 2)]; g.quad(f[0], f[1], f[2], f[3], [0, 0, -1], mt, uv(...f)); g.quad(q(a, r1, z + d / 2), q(a, r1, z - d / 2), q(b, r1, z - d / 2), q(b, r1, z + d / 2), [Math.cos(c), Math.sin(c), 0], mt, [[0, 0], [d, 0], [d, 0.2], [0, 0.2]]); if (r0 > 0.01) g.quad(q(a, r0, z - d / 2), q(a, r0, z + d / 2), q(b, r0, z + d / 2), q(b, r0, z - d / 2), [-Math.cos(c), -Math.sin(c), 0], mt, [[0, 0], [d, 0], [d, 0.2], [0, 0.2]], 0.85); } }
/** מנורת קיר יחידה: כדור אור על זרוע קצרה */
const orb = (K, p, y = 2.3) => K.put(p, 0, 0, 0, (g) => { g.ball(0, y - 0.12, 0, 0.07, 0.07, 0.03, Y.gold, 8, 5); g.rod([0, y - 0.12, -0.02], [0, y - 0.1, -0.15], 0.014, Y.gold, 5); g.cyl(0, y - 0.1, -0.15, 0.03, 0.055, 0.05, Y.gold, 8); g.ball(0, y + 0.03, -0.15, 0.095, 0.1, 0.095, C.globe, 10, 7); });
function pew(K, p, n) {
  const w = n * 0.64, r = K.put(p, w, 0.98, 0.9, (g) => { g.box(0, 0.38, 0.18, w - 0.08, 0.04, 0.42, Y.oakD, { bottom: true }); g.box(0, 0.42, 0.17, w - 0.1, 0.05, 0.4, m('fabric', '#4a7268'), { bev: 0.02 }); g.box(0, 0.42, 0.42, w, 0.54, 0.05, Y.oak, { bev: 0.018 }); for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.03), 0, 0.04, 0.065, 0.64, 0.84, Y.oakD, { bev: 0.03 }); } g.box(0, 0.12, -0.42, w - 0.06, 0.78, 0.035, Y.oak); g.box(0, 0.9, -0.33, w, 0.04, 0.32, Y.oakD, { bottom: true, bev: 0.012 }); for (let i = 0; i < n; i++) { const x = -w / 2 + 0.32 + i * 0.64, k = Math.abs(Math.round(p[1] * 3 + p[0] + i)); if (k % 3 === 0) openBook(g, x, 0.942, -0.33, 0.8, BK[7]); else if (k % 3 === 1) g.box(x, 0.94, -0.33, 0.17, 0.04, 0.22, BK[k % 3 + 1], { bev: 0.006 }); } }, { a: 0.5 });
  return Array.from({ length: n }, (_, i) => ({ ...K.pt(r, -w / 2 + 0.32 + i * 0.64, 0.12), sit: true, seatH: 0.48 }));
}
function shul(K) {
  const g = K.G, [X0, Z0, X1, Z1] = ROOM.shul, cx = AR.x;
  // תקרה: לוח מוגבה מסביב, ופס אור נסתר
  g.box(X0 + 0.6, HS - 0.24, (Z0 + Z1) / 2, 1.05, 0.24, Z1 - Z0 - 0.2, Y.pale, { bottom: true, noTop: true, ao: 1 }); g.box(X1 - 0.6, HS - 0.24, (Z0 + Z1) / 2, 1.05, 0.24, Z1 - Z0 - 0.2, Y.pale, { bottom: true, noTop: true, ao: 1 }); for (const s of [-1, 1]) { const x = cx + s * (cx - X0 - 1.16); g.box(x, HS - 0.09, (Z0 + Z1) / 2, 0.05, 0.05, Z1 - Z0 - 0.5, C.warm, { bottom: true, ao: 1 }); g.box(cx + s * (cx - X0 - 1.12), HS - 0.27, (Z0 + Z1) / 2, 0.05, 0.05, Z1 - Z0 - 0.2, Y.gold, { bottom: true, ao: 1 }); }
  // שטיח מרכזי מהדלת אל הארון
  g.flat(cx - 1.05, Z0 + 2.6, cx + 1.05, Z1, 0.01, Y.goldF, true); g.flat(cx - 0.98, Z0 + 2.6, cx + 0.98, Z1, 0.014, Y.greenD, true);
  // ארון הקודש
  K.put([AR.x, AR.z, P], 4.4, 1.5, 3.6, (q) => {
    q.box(0, 0, -0.35, 4.6, 0.15, 2.0, Y.marble, { bev: 0.02 }); q.box(0, 0.15, -0.2, 4.0, 0.15, 1.6, Y.marble, { bev: 0.02 }); q.flat(-0.9, -1.0, 0.9, -0.2, 0.304, Y.green, true);
    q.box(0, 0.3, 0.32, 4.2, 2.95, 0.5, Y.oak); for (const s of [-1, 1]) { q.box(s * 1.66, 3.25, 0.28, 1.02, 0.12, 0.66, Y.oakD, { bottom: true, ao: 1, bev: 0.02 }); q.box(s * 1.66, 3.27, -0.056, 0.96, 0.025, 0.01, Y.gold, { ao: 1 }); } for (const s of [-1, 1]) { q.box(s * 1.62, 0.5, 0.062, 0.74, 1.9, 0.02, Y.oakD, { ao: 1, bev: 0.004 }); q.box(s * 1.62, 0.56, 0.05, 0.62, 1.78, 0.02, m('veneer', '#c79c70', { gloss: 0.3 }), { ao: 1, bev: 0.004 }); arch(q, s * 1.62, 2.4, 0.06, 0.0, 0.37, 0.02, Y.oakD, 10); arch(q, s * 1.62, 2.34, 0.05, 0.0, 0.31, 0.02, m('veneer', '#c79c70', { gloss: 0.3 }), 10); }
    for (const s of [-1, 1]) { q.cyl(s * 1.08, 0.3, -0.12, 0.17, 0.15, 0.14, Y.gold, 16); q.cyl(s * 1.08, 0.44, -0.12, 0.125, 0.11, 1.86, Y.marble, 16, { noTop: true }); q.cyl(s * 1.08, 2.3, -0.12, 0.11, 0.18, 0.14, Y.gold, 16); } q.box(0, 2.44, 0.0, 2.6, 0.12, 0.36, Y.oakD, { bottom: true, ao: 1, bev: 0.01 }); arch(q, 0, 2.56, 0.0, 0.0, 1.0, 0.3, Y.oak, 18); arch(q, 0, 2.56, -0.03, 0.98, 1.2, 0.34, Y.oakD, 20); arch(q, 0, 2.56, -0.16, 0.99, 1.03, 0.12, Y.gold, 20); arch(q, 0, 2.56, -0.16, 1.16, 1.2, 0.12, Y.gold, 20);
    for (const s of [-1, 1]) { q.box(s * 0.2, 2.68, -0.18, 0.36, 0.36, 0.06, Y.marble, { ao: 1 }); arch(q, s * 0.2, 3.04, -0.18, 0, 0.18, 0.06, Y.marble, 10); } // לוחות, חלקים
    // פרוכת: קפלי קטיפה, פס ופרנזים זהובים
    const n = 20, w = 1.9; for (let i = 0; i < n; i++) { const a = -w / 2 + (i * w) / n, b = a + w / n, z = (k) => (k % 2 ? -0.02 : 0.03); q.quad([b, 0.36, z(i + 1)], [a, 0.36, z(i)], [a, 2.44, z(i)], [b, 2.44, z(i + 1)], [i % 2 ? 0.35 : -0.35, 0, -0.93], Y.velvet, [[b, 0.36], [a, 0.36], [a, 2.44], [b, 2.44]], 1, i % 2 ? 1.05 : 0.84); } q.box(0, 2.16, -0.04, w, 0.28, 0.03, Y.velvet, { bottom: true, ao: 1 }); q.box(0, 2.15, -0.06, w, 0.03, 0.012, Y.goldF, { ao: 1 }); for (let i = 0; i < 19; i++) q.box(-w / 2 + 0.05 + i * 0.1, 2.07, -0.055, 0.035, 0.08, 0.012, Y.goldF, { ao: 1 }); q.box(0, 0.42, -0.035, w, 0.05, 0.012, Y.goldF, { ao: 1 }); q.box(0, 0.36, -0.035, w, 0.02, 0.012, Y.goldF, { ao: 1 });
    // נר תמיד
    for (const s of [-1, 1]) q.rod([s * 0.09, 3.0, -0.72], [0, HS, -0.72], 0.006, Y.gold, 4); q.cyl(0, 2.86, -0.72, 0.05, 0.11, 0.14, Y.gold, 12); q.cyl(0, 2.82, -0.72, 0.015, 0.05, 0.04, Y.gold, 8); q.ball(0, 3.05, -0.72, 0.045, 0.09, 0.045, m('flat', '#ffb24a', { glow: 1, kind: 3 }), 8, 6);
  }, { cz: 0.1 });
  { const q = K.pt([AR.x, AR.z, P], 0, -0.05); K.sign({ x: q.x, z: q.z, y: 0.82, w: 1.2, h: 1.15, yaw: P, bg: null, px: 230, key: 'cruise-parochet', draw: (c, w, h) => { c.fillStyle = '#ecc673'; c.strokeStyle = '#ecc673'; const X = w / 2; // כתר, ענפים ושיבולים; בלי אותיות
    c.beginPath(); c.moveTo(w * 0.3, h * 0.36); c.lineTo(w * 0.25, h * 0.14); c.lineTo(w * 0.39, h * 0.25); c.lineTo(X, h * 0.06); c.lineTo(w * 0.61, h * 0.25); c.lineTo(w * 0.75, h * 0.14); c.lineTo(w * 0.7, h * 0.36); c.closePath(); c.fill(); c.fillRect(w * 0.3, h * 0.385, w * 0.4, h * 0.035); for (const [x, y] of [[0.25, 0.12], [0.5, 0.045], [0.75, 0.12]]) { c.beginPath(); c.arc(w * x, h * y, w * 0.026, 0, 7); c.fill(); }
    c.lineWidth = w * 0.014; for (const s of [-1, 1]) { c.beginPath(); c.arc(X, h * 0.56, w * 0.34, s > 0 ? 0 : P, s > 0 ? P / 2 - 0.1 : P / 2 + 0.1, s < 0); c.stroke(); for (let i = 0; i < 9; i++) { const a = s > 0 ? 0.05 + i * 0.165 : P - 0.05 - i * 0.165; for (const k of [-1, 1]) { const r = w * (0.34 + k * 0.045); c.beginPath(); c.ellipse(X + Math.cos(a) * r, h * 0.56 + Math.sin(a) * r, w * 0.036, w * 0.015, a + P / 2 + k * s * 0.6, 0, 7); c.fill(); } } } for (let i = 0; i < 8; i++) { const a = i * P / 4 + P / 8; c.beginPath(); c.ellipse(X + Math.cos(a) * w * 0.075, h * 0.62 + Math.sin(a) * w * 0.075, w * 0.06, w * 0.022, a, 0, 7); c.fill(); } } }); }
  // בימה עגולה־מתומנת, שולחן קריאה מכוסה
  K.put([BM.x, BM.z, 0], 2.1, 2.1, 1.0, (q) => {
    q.cyl(0, 0, 0, 1.22, 1.2, 0.09, Y.oakD, 8); q.cyl(0, 0.09, 0, 1.08, 1.06, 0.09, Y.oak, 8, { top: Y.green });
    for (let i = 0; i < 8; i++) { const a = i * P / 4, b = a + P / 4, R = 1.0, A = [Math.cos(a) * R, Math.sin(a) * R], B = [Math.cos(b) * R, Math.sin(b) * R], open = i === 1 || i === 2; q.cyl(A[0], 0.18, A[1], 0.05, 0.045, 0.94, Y.oakD, 8); q.ball(A[0], 1.17, A[1], 0.06, 0.06, 0.06, Y.gold, 8, 6); if (open) continue; q.rod([A[0], 1.06, A[1]], [B[0], 1.06, B[1]], 0.04, Y.oak, 7); q.rod([A[0], 0.28, A[1]], [B[0], 0.28, B[1]], 0.02, Y.oak, 5); for (let k = 1; k < 5; k++) { const t = k / 5; q.cyl(A[0] + (B[0] - A[0]) * t, 0.28, A[1] + (B[1] - A[1]) * t, 0.02, 0.016, 0.76, Y.gold, 6, { noTop: true }); } }
    q.box(0, 0.18, -0.12, 1.0, 0.8, 0.6, Y.oak, { bev: 0.01 }); q.box(0, 0.98, -0.12, 1.16, 0.05, 0.76, Y.velvet, { bev: 0.015, bottom: true }); for (const z of [-0.505, 0.265]) { q.box(0, 0.7, z, 1.14, 0.3, 0.012, Y.velvet, { ao: 1 }); q.box(0, 0.7, z + (z < 0 ? -0.008 : 0.008), 1.14, 0.03, 0.008, Y.goldF, { ao: 1 }); }
  }, { a: 0.5 });
  // נברשת: טבעת אחת של כדורי אור מעל הבימה
  { const y = 2.95; g.at(BM.x, BM.z, 0, 0); g.cyl(0, HS - 0.07, 0, 0.12, 0.16, 0.07, Y.gold, 12); g.rod([0, y + 0.5, 0], [0, HS - 0.05, 0], 0.014, Y.gold, 5); g.ball(0, y + 0.48, 0, 0.09, 0.12, 0.09, Y.gold, 10, 6); hoop(g, 0, y, 0, 0.8, 0.026, Y.gold, 24, 0, P2, 5); for (let i = 0; i < 12; i++) { const a = (i / 12) * P2, x = Math.sin(a) * 0.8, z = Math.cos(a) * 0.8; g.cyl(x, y, z, 0.03, 0.055, 0.06, Y.gold, 7); g.ball(x, y + 0.13, z, 0.075, 0.08, 0.075, C.globe, 9, 6); if (i % 2 === 0) g.rod([x, y + 0.01, z], [0, y + 0.45, 0], 0.007, Y.gold, 3); } g.at(0, 0, 0, 0); }
  // ספסלים משני הצדדים, עמוד לחזן, ארונות ספרים
  S.pews = []; for (const z of [-4.35, -6.05, -7.75, -9.45]) for (const x of [X0 + 1.55, X1 - 1.55]) S.pews.push(pew(K, [x, z, 0], 3));
  K.put([cx + 1.75, -11.15, 0], 0.7, 0.5, 1.2, (q) => { q.box(0, 0, 0, 0.66, 0.06, 0.48, Y.oakD, { bev: 0.01 }); q.box(0, 0.06, 0, 0.54, 1.0, 0.36, Y.oak, { bev: 0.012 }); q.box(0, 1.06, -0.01, 0.7, 0.045, 0.5, Y.oakD, { bev: 0.015, bottom: true }); q.box(0, 0.62, 0.0, 0.5, 0.44, 0.372, Y.velvet, { ao: 1 }); openBook(q, 0, 1.106, -0.01, 1, BK[7]); });
  for (const u of [1.95, 8.45]) { const n = 2; bookcaseLow(K, K.wall('s', u, 0.18), n); }
  for (const u of [1.6, 4.4, 7.2, 10.0]) orb(K, K.wall('e', u, 0.02), 2.35); for (const u of [3.1, 5.9, 9.0]) orb(K, K.wall('w', u, 0.02), 2.4);
  // קשתות עץ מוארות בקיר הפנימי (מול החלונות), מסגרת עץ לחלונות, וקופת צדקה ליד הדלת
  const glow = m('flat', '#ffe9c4', { glow: 0.5, kind: 4 }); for (const u of [3.0, 5.8, 8.6]) K.put(K.wall('e', u, 0.02), 0, 0, 0, (q) => { q.box(0, 1.45, 0.02, 1.16, 1.25, 0.05, glow, { bottom: true, ao: 1 }); arch(q, 0, 2.7, 0.02, 0, 0.58, 0.05, glow, 12); for (const s of [-1, 1]) q.box(s * 0.64, 1.45, 0, 0.13, 1.25, 0.12, Y.oak, { ao: 1 }); arch(q, 0, 2.7, 0, 0.575, 0.705, 0.12, Y.oak, 14); arch(q, 0, 2.7, -0.03, 0.56, 0.59, 0.1, Y.gold, 14); q.box(0, 1.4, -0.03, 1.5, 0.09, 0.2, Y.oakD, { bev: 0.015, bottom: true }); for (let i = 0; i < 3; i++) { const x = -0.29 + i * 0.29; q.box(x, 1.49, -0.012, 0.035, 1.2 + (i === 1 ? 0.52 : 0.4), 0.02, Y.gold, { ao: 1 }); } });
  for (const u of [1.7, 4.5, 7.3]) K.put(K.wall('w', u, 0.02), 0, 0, 0, (q) => { for (const s of [-1, 1]) q.box(s * 0.89, 1.15, 0, 0.16, 2.1, 0.1, Y.oak, { ao: 1 }); q.box(0, 3.2, 0, 2.1, 0.2, 0.14, Y.oak, { bottom: true, ao: 1 }); q.box(0, 3.4, -0.02, 2.24, 0.06, 0.2, Y.oakD, { bottom: true, ao: 1, bev: 0.01 }); q.box(0, 3.22, -0.075, 1.9, 0.025, 0.01, Y.gold, { ao: 1 }); });
  K.put([-4.72, Z1 - 0.3, 0], 0.32, 0.26, 1.1, (q) => { q.cyl(0, 0, 0, 0.14, 0.12, 0.03, Y.oakD, 12); q.cyl(0, 0.03, 0, 0.03, 0.03, 0.9, Y.oakD, 8); q.box(0, 0.92, 0, 0.26, 0.24, 0.18, Y.gold, { bev: 0.02 }); q.box(0, 1.163, 0, 0.11, 0.004, 0.02, C.dark); });
}
const bookcaseLow = (K, p, n) => bookcase(K, p, n, 1.45, 2.5, 4);

export const rooms = {
  library: { id: 'library', name: 'הספרייה והטרקלין', r: ROOM.library, h: HL, ...WALLS.navy, wall: m('fabric', '#465a72'), dado: L.wood, dadoH: 0.95, rail: L.brass, base: L.woodD, ceil: m('plaster', '#f6ecd8'), floor: m('herring', '#86654e', { gloss: 0.5, scale: 0.7 }), light: 1.42, windows: [{ side: 'w', n: 3, w: 3.7, y0: 0.55, y1: 3.4 }, { side: 'e', n: 3, w: 3.7, y0: 0.55, y1: 3.4 }],
    lamps: [...[-9.3, -5.6, -1.9, 1.8, 5.5, 9.2].flatMap((x) => [0.53, 5.45, 10.37].map((z) => lamp(x, z))), { x: -2.1, z: 5.3, hide: true, power: 1.2, range: 4, round: true, w: 0.05 }, { x: 7.7, z: 0.2, hide: true, power: 1.2, range: 4, round: true, w: 0.05 }] },
  shul: { id: 'shul', name: 'בית הכנסת', r: ROOM.shul, h: HS, ...WALLS.wood, wall: Y.pale, dado: Y.oak, dadoH: 1.35, rail: Y.gold, base: Y.oakD, ceil: m('plaster', '#fffaf0'), floor: Y.green, light: 1.45, windows: [{ side: 'w', a: 0.9, b: 2.5, y0: 1.2, y1: 3.2 }, { side: 'w', a: 3.7, b: 5.3, y0: 1.2, y1: 3.2 }, { side: 'w', a: 6.5, b: 8.1, y0: 1.2, y1: 3.2 }],
    lamps: [...[-12.6, -9.8, -6.2, -3.4].flatMap((z) => [-8.6, -3.8].map((x) => lamp(x, z))), { x: AR.x, z: -11.9, hide: true, power: 1.5, range: 4, round: true, w: 0.05 }, { x: BM.x, z: BM.z, hide: true, power: 1.3, range: 4.2, round: true, w: 0.05 }] },
};
export const furnish = { library, shul };

// ---------- דמויות ----------
export const people = () => [
  { id: 'lib_elder', role: 'elder', v: 0, room: 'library', at: S.arm[1], name: 'סבא ישראל', lines: ['בגילי, ספר טוב ואח חמה הם הפלגה בפני עצמה.', 'כל ערב אני קורא פרק אחד. היום אני בפרק של הסערה.'] },
  { id: 'lib_chess1', role: 'elder', v: 1, room: 'library', at: S.ch[0], name: 'סבא חיים', lines: ['אני משחק שחמט שישים שנה. ועדיין שוכח של מי התור.'] },
  { id: 'lib_chess2', role: 'visitor', v: 2, room: 'library', at: S.ch[1], name: 'בחור', lines: ['הוא אומר ששכח של מי התור, ואז מנצח בשלושה מהלכים.'] },
  { id: 'lib_boy', role: 'boy', v: 0, room: 'library', at: S.read[0], name: 'ילד', lines: ['אני קורא על תמנונים. ידעת שיש להם שלושה לבבות?'] },
  { id: 'shul_1', role: 'visitor', v: 0, room: 'shul', at: S.pews[2][1], name: 'המתפלל', lines: ['לומדים כאן קצת לפני מנחה. יש מקום.'] },
  { id: 'shul_2', role: 'elder', v: 1, room: 'shul', at: S.pews[1][0], name: 'יהודי מבוגר', lines: ['שקט כאן. שומעים רק את הים.'] },
  { id: 'shul_3', role: 'visitor', v: 2, room: 'shul', at: S.pews[5][1], name: 'בחור', lines: ['באתי לחמש דקות. אני כאן כבר שעה.'] },
];

// ---------- פעולות ----------
const PAGES = [
  'קראת: לתמנון יש שלושה לבבות, ודם בצבע כחול.',
  'קראת: דולפין ישן עם חצי מוח. החצי השני נשאר ער ושומר עליו.',
  'קראת: העדשה של המגדלור בנויה טבעות־טבעות, וכך מנורה אחת נראית ממרחק של עשרות קילומטרים.',
  'קראת: "הסערה נרגעה. מרחוק הבהב אור קטן. זה לא כוכב, לחש הנער, זה המגדלור שלנו!"',
  'קראת: "רב החובל פתח את המפה הישנה. האי היה מסומן שם, אבל מישהו מחק את שמו."',
  'קראת: הים מכסה יותר משני שלישים מכדור הארץ, ורובו עוד לא נחקר.',
];
const MOVES = ['סבא חיים: "מהלך יפה. חבל שהוא היה טוב בשבילי."', 'סבא חיים: "אה, הסוס! שישים שנה אני מפחד מהסוס הזה."', 'סבא חיים: "רגע, רגע. עכשיו אני צריך כוס תה כדי לחשוב."'];
let pg = 0, mv = 0, moved = false;
const read = (id, at, spot, text) => ({ id, room: 'library', at, r: 1.15, text, sub: 'ספר מהמדף', when: (R) => !R.st.seated && !!spot(), run: (R) => { R.sit(spot()); R.work(2.4, 'קוראים…', () => { R.toast(PAGES[pg++ % PAGES.length], 'info', 7000); }); } });
export const actions = [
  read('lib_read', [-2.1, 7.0], () => S.read[1], 'לשבת לקרוא'), read('lib_nook', [8.95, 9.5], () => S.nook[1], 'לקרוא ליד החלון'), read('lib_fire', [6.4, 4.0], () => S.sofa.seats[0], 'לקרוא מול האח'),
  { id: 'lib_chess', room: 'library', at: [CH.x + 1.05, CH.z], r: 1.05, text: 'להציע מהלך', sub: 'שחמט עם סבא חיים', run: (R) => R.menu('הלוח של סבא חיים', [{ label: 'להזיז את הסוס', run: () => { const o = R.props.lib_knight; moved = !moved; R.sfx('click', { volume: 0.5 }); R.slide(o, { x: CH.x + (moved ? 2.5 : 1.5) * CH.s, y: 0.706, z: CH.z + (moved ? 0.5 : 2.5) * CH.s }, 0.7); R.people.talk('lib_chess1', true); R.after(3, () => R.people.talk('lib_chess1', false)); return MOVES[mv++ % MOVES.length]; } }, { label: 'לשאול מי מנצח', run: () => 'סבא חיים: "אני. אבל אל תגלה לו, הוא עוד לא יודע."' }, { label: 'לשחק נגדו', run: (q) => { q.work(3, 'משחקים שחמט…', () => q.say('lib_chess1', 'מט! שיחקת יפה. החזקת מעמד ארבעה מהלכים שלמים.')); } }]) },
  { id: 'lib_scope', room: 'library', at: [-9.3, 0.6], r: 0.95, text: 'להביט בטלסקופ', run: (R) => { R.shot({ x: -11.05, y: FL.prom + 1.75, z: 0.3, fov: 14, to: { x: -11.05, y: FL.prom + 1.75, z: 0.62 } }, { x: -61, y: FL.prom + 1.3, z: 4 }, 5.5, () => R.toast('ככה רואים את הים כמו רב חובל')); } },
  { id: 'shul_sit', room: 'shul', at: [ROOM.shul[0] + 3.0, -6.0], r: 1.3, text: 'להיכנס בשקט ולשבת', when: (R) => !R.st.seated, run: (R) => { R.sit(S.pews[4][2]); R.toast('יושבים בשקט. מהחלון רואים את הים'); } },
  { id: 'shul_charity', room: 'shul', at: [-4.72, -3.1], r: 0.85, text: 'לשים ₪5 בקופת הצדקה', run: (R) => { if (R.pay(5, 'charity')) { R.sfx('ding', { volume: 0.4 }); return 'תזכה למצוות'; } } },
];
export function start(R) { moved = false; void R; } // בכל כניסה לאונייה
export function step() {}
