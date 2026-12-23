// בית הכנסת מבפנים — המעטפת: המבואה, המעבר הנמוך שמתחת לעזרת הנשים, האולם — רצפת שיש, עמודים וקשתות, יציעות, חלונות מקושתים,
// קירות עבים, ארונות ספרים, כרכובים, ותקרת קסטות מצוירת. הכול לתוך Geo אחד (G) + רשימות: segs/boxes (התנגשות), rects (הצללת רצפה),
// lamps (אור מקומי לאפייה) ו-glows (הילות).
import { K } from './kinds.js';
import { L } from './tex.js';
import { Geo } from './geom.js';
import { VEST, INNER, NARTHEX, HALL, GAL, WIN, FWIN, COLS, CHAN, winZ } from './plan.js';

export const C = {
  wall: '#e3caa2', wallHi: '#efdcb8', trim: '#f0e4cb', floor: '#e9ddc6', honey: '#9c5a3c', pillar: '#c9a57a', white: '#eee6d8',
  wood: '#7a4324', woodD: '#4c2812', woodL: '#97592d', gold: '#e0a23c', goldD: '#b57a28', brass: '#d9a24a', black: '#17100c', velvet: '#7a1024', velvetB: '#1a2a63', plaster: '#efe4cd',
};
const Y = [0, 1, 0], PI = Math.PI;
const mn = Math.min, mx = Math.max;

// עזרי נגרות משותפים (גם לארון ולבימה)
export const plan = (y) => ({ O: [0, y, 0], A: [1, 0, 0], B: [0, 0, 1], N: Y });                 // קו על הרצפה: w — שמאלה, n — גובה
export const rect = (x0, z0, x1, z1, step = 0) => { // סדר שבו w חיובי = פנימה; עם נקודות ביניים (לאור אפוי)
  const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  if (!step) return c;
  const o = [];
  c.forEach((p, i) => { const q = c[(i + 1) % 4], n = mx(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)); for (let k = 0; k < n; k++) o.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); });
  return o;
};
export const line = (a0, b0, a1, b1, step = 0) => { const n = step ? mx(1, Math.round(Math.hypot(a1 - a0, b1 - b0) / step)) : 1, o = []; for (let i = 0; i <= n; i++) o.push([a0 + (a1 - a0) * i / n, b0 + (b1 - b0) * i / n]); return o; };
// פרופיל כרכוב קלאסי: [w (למעלה), n (החוצה), ao] — בגובה h ובבליטה d
export const cornice = (h, d) => [[0, 0, 0.6], [h * 0.12, d * 0.16, 0.75], [h * 0.2, d * 0.16, 0.7], [h * 0.34, d * 0.42, 0.85], [h * 0.46, d * 0.72, 0.8], [h * 0.72, d * 0.76], [h * 0.94, d], [h, d], [h, 0]];
export const bandProf = (w, d) => [[0, 0, 0.7], [0, d * 0.55, 0.8], [w * 0.22, d], [w * 0.4, d * 0.7, 0.8], [w * 0.62, d * 0.7, 0.8], [w * 0.8, d], [w, d * 0.5, 0.8], [w, 0, 0.7]];
export const sidePl = (s, x) => ({ O: [s * x, 0, 0], A: [0, 0, 1], B: [0, 1, 0], N: [-s, 0, 0] });
export const zPl = (z, n) => ({ O: [0, 0, z], A: [1, 0, 0], B: [0, 1, 0], N: [0, 0, n] });
const on = (pl, a, b, n) => [pl.O[0] + pl.A[0] * a + pl.B[0] * b + pl.N[0] * n, pl.O[1] + pl.A[1] * a + pl.B[1] * b + pl.N[1] * n, pl.O[2] + pl.A[2] * a + pl.B[2] * b + pl.N[2] * n];

export function capital(G, x, y, z, r, h, { n = 8, seg = 12, leafC = C.gold, k = K.gold } = {}) { // כותרת עלים מוזהבת
  G.mat(leafC, k, 0, 0.8); G.lathe(x, z, [[r * 0.92, 0, 0.6], [r * 1.1, h * 0.05], [r * 0.95, h * 0.1, 0.6], [r * 0.98, h * 0.55, 0.5], [r * 1.3, h * 0.84, 0.7]], seg, { y });
  G.mat(leafC, k);
  for (const [hh, out, off] of [[0.5, 0.42, 0], [0.82, 0.62, 0.5]]) for (let i = 0; i < n; i++) {
    const a = (i + off) / n * PI * 2, c = Math.cos(a), s = Math.sin(a), w = r * 0.42;
    G.surf(2, 2, (u, v) => {
      const q = (u - 0.5) * 2 * w * (1 - v * v * 0.55), rr = r * (1.0 + 0.1 * v) + r * out * v * v * v - Math.abs(u - 0.5) * 0.18 * r, yy = h * (0.08 + hh * (v < 0.95 ? v : 0.9));
      return [x + c * rr - s * q, y + yy, z + s * rr + c * q];
    }, { flip: true, ao: (u, v) => 0.5 + 0.5 * v });
  }
  G.box(x - r * 1.42, y + h * 0.84, z - r * 1.42, x + r * 1.42, y + h, z + r * 1.42, '', 0.95, 0.7);
}
export function column(G, x, z, y0, y1, r, { ped = 0.55, cap = 0.62, seg = 10, c = C.pillar, flute = false } = {}) {
  const b = y0 + ped * 0.62;
  G.mat('#c9ab7e', K.marble); G.box(x - r * 1.5, y0, z - r * 1.5, x + r * 1.5, b, z + r * 1.5, 'b', 1, 0.7);
  G.mat(C.goldD, K.gold); G.lathe(x, z, [[r * 1.42, 0, 0.6], [r * 1.46, 0.05], [r * 1.42, 0.1], [r * 1.18, 0.13, 0.6], [r * 1.24, 0.18], [r * 1.02, 0.22, 0.7]], seg, { y: b });
  G.mat(c, flute ? K.flute : K.marble);
  const h0 = b + 0.2, h1 = y1 - cap;
  G.lathe(x, z, [[r, h0, 0.75], [r, h0 + (h1 - h0) * 0.33], [r * 0.95, h0 + (h1 - h0) * 0.7], [r * 0.87, h1, 0.8]], seg, { uvr: flute ? 16 : 2 });
  capital(G, x, h1, z, r * 0.87, cap, { seg });
}
// לוח ממוסגר (פאנל) במישור pl, מלבן a0..a1, b0..b1, עם גילוף
export function framed(G, pl, a0, b0, a1, b1, { m = 0.09, d = 0.05, c = C.wood, layer = L.panel, k = K.carve, gold = false } = {}) {
  G.mat(gold ? C.goldD : C.woodL, gold ? K.gold : K.wood);
  G.sweep(pl, [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], [[0, 0, 0.8], [m * 0.25, d], [m * 0.6, d * 0.9, 0.85], [m, d * 0.2, 0.6]], { closed: true });
  G.mat(c, k, layer);
  const e = d * 0.2, u = layer === L.vine ? mx(1, Math.round((a1 - a0) / (b1 - b0) / 2)) : 1;
  G.quad(on(pl, a0 + m, b0 + m, e), on(pl, a1 - m, b0 + m, e), on(pl, a1 - m, b1 - m, e), on(pl, a0 + m, b1 - m, e), pl.N, [0, 0, u, 1], 0.85);
}
// ממלא פתח מקושת (זכוכית, סורג, גב) בעומק d; uv — לפי המלבן החוסם
export function archFill(G, pl, h, d, seg = 14, uv = [0, 0, 1, 1]) {
  const top = h.hs + (h.ry ?? h.w);
  const V = (a, b) => G.v(on(pl, a, b, d), pl.N, uv[0] + (uv[2] - uv[0]) * (a - h.a + h.w) / (2 * h.w), uv[1] + (uv[3] - uv[1]) * (b - h.b0) / (top - h.b0));
  const pts = Geo.archPath(h, seg), c = V(h.a, h.hs);
  let pv = V(pts[0][0], pts[0][1]); const first = pv;
  for (let i = 1; i < pts.length; i++) { const q = V(pts[i][0], pts[i][1]); G.f(c, q, pv); pv = q; }
  G.f(c, first, pv);
}

// G1 — האולם; G0 — המבואה והמעבר הנמוך (רשת נפרדת: לא מצוירת כשהגב אליה)
export function buildHall(G1, G0, leaves, E) {
  let G = G0;
  const { segs, boxes, rects, lamps, glows } = E;
  const wall = (ax, az, bx, bz, t = 0.3) => segs.push([ax, az, bx, bz, t / 2]);
  const block = (x0, z0, x1, z1) => boxes.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2 });
  const xbox = (xa, y0, z0, xb, y1, z1, skip, ao, aoB) => G.box(mn(xa, xb), y0, z0, mx(xa, xb), y1, z1, skip, ao, aoB);
  const { z0: Z0, z1: Z1, x: HX, corn: CY, ceil: TOP } = HALL;
  const wallAO = (a, b) => (0.72 + 0.28 * mn(1, mx(0, (CY + 0.6 - b) / 3))) * mn(1, 0.55 + mx(0, b - 6.7) / 4);

  // ---------- עזרים ----------
  function lantern(x, z, top, y, r) { // פנס תלוי קטן: כלוב פליז וזכוכית חמה
    G.mat(C.brass, K.gold); G.box(x - 0.012, y + r * 1.6, z - 0.012, x + 0.012, top, z + 0.012, 'bt');
    G.lathe(x, z, [[0.02, r * 1.9], [r * 0.5, r * 1.5], [r * 1.05, r * 1.1], [r, r]], 6, { y }); G.lathe(x, z, [[0.02, -r * 1.3], [r * 0.4, -r * 1.05], [r * 0.95, -r * 0.8], [r, -r * 0.7]], 6, { y });
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; G.tube([[x + c, y - r * 0.75, z + s], [x + c * 1.02, y + r * 1.05, z + s * 1.02]], 0.012, 3); }
    G.mat('#ffcf8c', K.lamp); G.lathe(x, z, [[r * 0.8, -r * 0.7], [r * 0.86, r]], 6, { y }); glows.push([x, y, z, 0.9, 0, 0.35]);
  }
  // ארון ספרים, גב אל הקיר. side: 0 — קיר הכניסה הפנימי (פונה ‎+z), ±1 — קיר צד; w — רוחב
  function bookcase(x, z, side, w) {
    G.push(x, 0, z, side === 0 ? 0 : -side * PI / 2);     // במרחב המקומי: פונה אל ‎+z, הגב ב-0
    const h = 4.25, d = 0.42, W = w / 2, n = 7, h0 = 0.75, sh = (h - h0 - 0.35) / n;
    const pf = { O: [0, 0, d], A: [1, 0, 0], B: [0, 1, 0], N: [0, 0, 1] }, pd = { ...pf, O: [0, 0, d + 0.12] };
    G.mat(C.wood, K.wood); G.box(-W, 0, 0, W, h0, d + 0.12, 'bk'); G.quad([-W, 0, d + 0.12], [W, 0, d + 0.12], [W, h0, d + 0.12], [-W, h0, d + 0.12], [0, 0, 1]);
    for (const s of [-1, 1]) xbox(s * W, h0, 0, s * (W - 0.1), h, d, 'bt');
    G.box(-0.05, h0, 0, 0.05, h, d, 'bt'); G.box(-W, h - 0.3, 0, W, h, d, '');
    G.mat(C.woodL, K.wood); G.sweep(pf, line(-W - 0.08, h - 0.1, W + 0.08, h - 0.1), cornice(0.32, 0.26)); G.quad([-W - 0.08, h + 0.22, d + 0.26], [W + 0.08, h + 0.22, d + 0.26], [W + 0.08, h + 0.22, 0], [-W - 0.08, h + 0.22, 0], Y);
    for (const s of [-1, 1]) framed(G, pd, s < 0 ? -W + 0.1 : 0.05, 0.08, s < 0 ? -0.05 : W - 0.1, h0 - 0.06, { m: 0.06, d: 0.03 });
    G.mat('#ffffff', K.books); const sd = Math.abs(Math.round(x * 7 + z * 13)) % 97;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const a = s < 0 ? -W + 0.1 : 0.05, b = s < 0 ? -0.05 : W - 0.1, y = h0 + i * sh + 0.02, t = d - 0.13, y1 = y + sh - 0.03;
      G.quad([a, y, t], [b, y, t], [b, y1, t], [a, y1, t], [0, 0, 1], [a + sd * 3.1, sd + i + 0.001, b + sd * 3.1, sd + i + 0.999], [0.95, 0.95, 0.65, 0.65]);
    }
    G.mat(C.woodL, K.wood); for (let i = 1; i < n; i++) { const y = h0 + i * sh; G.box(-W + 0.1, y - 0.03, d - 0.14, W - 0.1, y + 0.02, d - 0.02, 'lrf'); }
    G.pop();
    if (side === 0) { block(x - W, z, x + W, z + d + 0.15); rects.push([x - W, z, x + W, z + d + 0.12, 0.5]); } else { block(x - side * (d + 0.15), z - W, x, z + W); rects.push([mn(x, x - side * 0.54), z - W, mx(x, x - side * 0.54), z + W, 0.5]); }
  }
  // חזית היציעה: כרכוב, לוחות גילוף מוזהבים, מעקה
  function front(pl, a0, a1) {
    G.mat(C.trim, K.stone); G.sweep(pl, line(a0, 5.85, a1, 5.85, 3), [[0, 0, 0.7], [0.05, 0.1], [0.12, 0.12], [0.16, 0.26, 0.9], [0.3, 0.3], [0.34, 0.2], [0.34, 0]]);
    const n = mx(1, Math.round((a1 - a0) / 2.05)), w = (a1 - a0) / n, pp = { ...pl, O: on(pl, 0, 0, 0.1) };
    G.mat(C.wood, K.wood, 0, 0.9); G.quad(on(pl, a0, 6.18, 0.1), on(pl, a1, 6.18, 0.1), on(pl, a1, 7.6, 0.1), on(pl, a0, 7.6, 0.1), pl.N);
    for (let i = 0; i < n; i++) { const a = a0 + i * w; framed(G, pp, a + 0.16, 6.3, a + w - 0.16, 7.5, { k: K.gilt, layer: L.vine, m: 0.08, d: 0.06 }); G.mat(C.woodL, K.wood); const q = on(pl, a, 0, 0.13), e = 0.1; G.box(q[0] - e, 6.18, q[2] - e, q[0] + e, 7.62, q[2] + e, 'bt'); }
    G.mat(C.woodL, K.wood); G.sweep(pl, line(a0, 7.55, a1, 7.55, 4), [[0, 0.08], [0.05, 0.2], [0.13, 0.26], [0.2, 0.24], [0.22, -0.15]]);
    G.mat(C.goldD, K.gold); G.sweep(pl, line(a0, 6.2, a1, 6.2, 4), [[0, 0.1], [0.02, 0.15], [0.06, 0.15], [0.08, 0.1]]);
  }
  function windowAt(pl, h, d, seg) { // שקע עמוק (קיר עבה), כרכוב מקושת, עמודוני אבן וזכוכית
    const g = { a: h.a, w: h.w - 0.35, b0: h.b0 + 0.35, hs: h.hs };
    G.mat(C.wallHi, K.stone); G.reveal(pl, h, 0, -d, 0.35, seg, 0.85); G.sweep(pl, [[h.a - h.w, h.b0], [h.a + h.w, h.b0]], [[0, 0], [0.35, -d, 0.8]]);
    G.mat(C.trim, K.stone); G.sweep(pl, Geo.archPath(h, seg), bandProf(0.42, 0.22)); G.sweep(pl, line(h.a - h.w - 0.55, h.b0 - 0.3, h.a + h.w + 0.55, h.b0 - 0.3), cornice(0.3, 0.34));
    G.mat(C.goldD, K.gold); G.sweep(pl, Geo.archPath({ ...h, w: h.w + 0.13 }, seg), [[0, 0.16], [0.05, 0.27], [0.12, 0.27], [0.17, 0.16]]);
    G.mat('#ffffff', K.glass, L.glass); archFill(G, pl, g, -d, seg);
    G.mat(C.trim, K.stone);
    for (const s of [-1, 1]) { const a = h.a + s * g.w * 0.36; G.tube([on(pl, a, g.b0, -d + 0.08), on(pl, a, h.hs + g.w * 0.05, -d + 0.08)], 0.075, 6); }
    for (const [c, w] of [[-0.68, 0.32], [0, 0.36], [0.68, 0.32]]) G.sweep({ ...pl, O: on(pl, 0, 0, -d + 0.03) }, Geo.archPath({ a: h.a + c * g.w, w: g.w * w, b0: h.hs, hs: h.hs + 0.05 }, 6, false), [[-0.06, 0], [-0.05, 0.1], [0.05, 0.1], [0.06, 0]]);
    G.mat(C.gold, K.gold); const k = on(pl, h.a, h.hs + h.w + 0.24, 0.24); G.box(k[0] - 0.2, k[1] - 0.34, k[2] - 0.2, k[0] + 0.2, k[1] + 0.34, k[2] + 0.2, '');
  }
  function disc(x, y, z, r, nz, layer, k) {
    G.mat('#ffffff', k, layer); const c = G.v([x, y, z], [0, 0, nz], 0.5, 0.5); let p = null;
    for (let i = 0; i <= 32; i++) { const a = i / 32 * PI * 2, ca = Math.cos(a), sa = Math.sin(a), q = G.v([x + ca * r, y + sa * r, z], [0, 0, nz], 0.5 + ca * 0.485, 0.5 + sa * 0.485); if (p !== null) G.f(c, p, q); p = q; }
  }
  const ringZ = (x, y, z, r, w, d, n, nz = -1) => { const p = []; for (let i = 0; i < n; i++) { const a = -i / n * PI * 2; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } G.sweep(zPl(z, nz), p, [[0, 0], [w * 0.2, d], [w * 0.7, d], [w, 0]], { closed: true }); };

  // ===== רצפה =====
  G = G1;
  G.mat(C.floor, K.floor);
  for (let i = 0; i < 24; i++) for (let j = 0; j < 33; j++) { const x = -24 + i * 2, z = j * 2; G.quad([x, 0, z + 2], [x + 2, 0, z + 2], [x + 2, 0, z], [x, 0, z], Y); }

  // ===== המבואה (z 0..6) =====
  G = G0;
  {
    G.mat(C.floor, K.floor); G.quad([-1.7, 0, 0], [1.7, 0, 0], [1.7, 0, -2.4], [-1.7, 0, -2.4], Y, null, 0.8);
    const V = VEST, H = V.h;
    for (const s of [-1, 1]) {
      const p = sidePl(s, V.x), q = sidePl(s, V.x - 0.08);
      G.mat(C.wall, K.stone); G.archWall(p, V.z0, V.z1, 0, H, null, { div: 1.5 }); wall(s * V.x, V.z0, s * V.x, V.z1);
      G.mat(C.wood, K.wood); xbox(s * V.x, 0, 0, s * (V.x - 0.08), 1.5, 6, 'b');
      G.mat(C.woodL, K.wood); G.sweep(p, line(V.z0, 1.5, V.z1, 1.5), cornice(0.14, 0.17));
      for (let k = 0; k < 3; k++) if (s > 0 || k !== 1) framed(G, q, 0.35 + k * 1.9, 0.25, 1.95 + k * 1.9, 1.35);
      G.mat(C.trim, K.stone); G.sweep(p, line(V.z0, H - 0.5, V.z1, H - 0.5), cornice(0.5, 0.35));
    }
    // קיר הכניסה עם דלתות העץ הכפולות (סגורות)
    const D = { a: 0, w: 1.7, b0: 0, hs: 2.9 }, pe = zPl(0, 1);
    G.mat(C.wall, K.stone); G.archWall(pe, -V.x, V.x, 0, H, D, { div: 2 }); wall(-V.x, 0, V.x, 0);
    G.mat(C.trim, K.stone); G.sweep(pe, Geo.archPath(D, 12), bandProf(0.42, 0.16)); G.mat(C.wallHi, K.stone); G.reveal(pe, D, 0, -0.35, 0, 12);
    // מאחורי הדלתות: מעבר קצר באבן ואור הרחבה (כשהדלת נפתחת רואים אותו)
    G.mat(C.wallHi, K.stone); G.reveal(pe, D, -0.35, -2.4, 0, 12, 0.5); G.mat('#ffffff', K.outside); archFill(G, pe, D, -2.4, 12);
    // כל כנף — רשת משלה, סביב הציר (הציר ב-(±1.68, ‎-0.3)); index.js מסובב אותן כשמתקרבים
    leaves.forEach((Q, i) => {
      const s = i ? 1 : -1, w = 1.68, seg = 7, top = (x) => D.hs + Math.sqrt(Math.max(0, D.w * D.w - x * x)) - 0.03, px = (t) => s * (w - t) - s * w; // t — מהציר אל האמצע
      for (const [d, nz] of [[0.04, 1], [-0.04, -1]]) { Q.mat(C.wood, K.wood); for (let k = 0; k < seg; k++) { const t0 = w * k / seg, t1 = w * (k + 1) / seg, h0 = top(w - t0), h1 = top(w - t1); Q.quad([px(t0), 0.02, d], [px(t1), 0.02, d], [px(t1), h1, d], [px(t0), h0, d], [0, 0, nz], [t0, 0, t1, (h0 + h1) / 2]); } }
      Q.mat(C.woodL, K.wood); Q.quad([px(w), 0.02, 0.04], [px(w), 0.02, -0.04], [px(w), top(0), -0.04], [px(w), top(0), 0.04], [-s, 0, 0]);
      const a0 = Math.min(px(0.1), px(w - 0.1)), a1 = Math.max(px(0.1), px(w - 0.1));
      for (const nz of [1, -1]) for (const [b0, b1] of [[0.15, 0.95], [1.05, 1.9], [2.0, 2.85]]) framed(Q, { O: [0, 0, nz * 0.04], A: [1, 0, 0], B: [0, 1, 0], N: [0, 0, nz] }, a0, b0, a1, b1, { k: K.gilt });
      Q.mat(C.goldD, K.gold); const hx = px(w - 0.06); Q.tube([[hx, 0.95, 0.06], [hx, 1.0, 0.15], [hx, 1.5, 0.15], [hx, 1.55, 0.06]], 0.025, 6);
    });
    G.mat(C.trim, K.stone); G.sweep(pe, line(-V.x, H - 0.5, V.x, H - 0.5), cornice(0.5, 0.35));
    // תקרה עם קורות וציור
    G.mat(C.plaster, K.stone); G.quad([-V.x, H, 0], [V.x, H, 0], [V.x, H, 6], [-V.x, H, 6], [0, -1, 0], null, 0.8);
    G.mat(C.wood, K.wood); for (const x of [-5, -2.5, 2.5, 5]) G.box(x - 0.16, H - 0.34, 0, x + 0.16, H, 6, 't');
    G.mat('#ffffff', K.paint, L.medal); G.quad([-1.9, H - 0.02, 1.1], [1.9, H - 0.02, 1.1], [1.9, H - 0.02, 4.9], [-1.9, H - 0.02, 4.9], [0, -1, 0], [0, 0, 1, 1]);
    lamps.push([0, 3.6, 3, 6.5], [-5.2, 3.7, 3, 3.6], [5.2, 3.7, 3, 3.6]); lantern(0, 3, H, 4.3, 0.24); for (const s of [-1, 1]) lantern(s * 5.6, 3, H, 4.0, 0.2);
    // נטילת ידיים: גומחת אבן, אגן, ברזי פליז ונטלות — בצד מזרח (‎-x), מימין לנכנסים; בלי כיתוב
    const bx = -V.x + 0.08, bz = 3.1, pb = sidePl(-1, V.x - 0.09), Q = { a: bz, w: 1.0, b0: 0.7, hs: 2.0 };
    G.mat('#d9c7a6', K.stone); archFill(G, pb, Q, 0.02, 10); G.mat(C.trim, K.stone); G.sweep(pb, Geo.archPath(Q, 10), bandProf(0.26, 0.14));
    G.mat('#cdb487', K.stone); G.box(bx, 0.02, bz - 0.85, bx + 0.5, 0.78, bz + 0.85, 'b', 0.9, 0.6); for (const s of [-1, 0]) framed(G, { O: [bx + 0.5, 0, 0], A: [0, 0, 1], B: [0, 1, 0], N: [1, 0, 0] }, bz + s * 0.8 + 0.04, 0.12, bz + s * 0.8 + 0.76, 0.7, { c: '#cdb487', m: 0.06, d: 0.03 }); G.mat('#dcc598', K.stone); G.box(bx, 0.78, bz - 1.0, bx + 0.66, 0.9, bz + 1.0, ''); G.box(bx + 0.62, 0.9, bz - 1.0, bx + 0.7, 1.02, bz + 1.0, 'b');
    for (const s of [-1, 1]) G.box(bx, 0.9, bz + s * 0.96 - 0.04, bx + 0.66, 1.02, bz + s * 0.96 + 0.04);
    G.mat('#8f8a80', K.marble); G.quad([bx, 0.905, bz + 0.92], [bx + 0.62, 0.905, bz + 0.92], [bx + 0.62, 0.905, bz - 0.92], [bx, 0.905, bz - 0.92], Y, null, 0.55);
    G.mat(C.brass, K.gold);
    for (const s of [-0.42, 0.42]) { G.tube([[bx + 0.02, 1.35, bz + s], [bx + 0.2, 1.38, bz + s], [bx + 0.26, 1.3, bz + s]], 0.022, 6); G.box(bx + 0.1, 1.39, bz + s - 0.05, bx + 0.13, 1.42, bz + s + 0.05, ''); }
    for (const s of [-0.75, 0.78]) { G.lathe(bx + 0.4, bz + s, [[0.05, 0.9], [0.065, 0.93], [0.06, 1.05], [0.075, 1.1], [0.068, 1.09, 0.4], [0.02, 1.0, 0.3]], 10); for (const q of [-1, 1]) G.tube([[bx + 0.4, 1.08, bz + s + q * 0.07], [bx + 0.4, 1.06, bz + s + q * 0.12], [bx + 0.4, 0.98, bz + s + q * 0.11], [bx + 0.4, 0.95, bz + s + q * 0.065]], 0.01, 4); }
    block(bx - 0.2, bz - 1.0, bx + 0.7, bz + 1.0); rects.push([bx, bz - 1, bx + 0.6, bz + 1, 0.6]);
    // ספסל מול הכיור
    G.mat(C.wood, K.wood); G.box(V.x - 0.62, 0.42, 1.6, V.x - 0.1, 0.5, 4.6, ''); for (const z of [1.8, 3.1, 4.4]) G.box(V.x - 0.55, 0, z - 0.05, V.x - 0.12, 0.42, z + 0.05);
    block(V.x - 0.7, 1.6, V.x, 4.6); rects.push([V.x - 0.6, 1.6, V.x, 4.6, 0.6]);
  }
  // ===== הקיר הפנימי והדלתות הפתוחות (z 6..6.7) =====
  {
    const I = INNER, h = { a: 0, w: I.w / 2, b0: 0, hs: I.h - I.w * 0.24, ry: I.w * 0.24 }, p0 = zPl(I.z0, -1), p1 = zPl(I.z1, 1);
    G.mat(C.wall, K.stone); G.archWall(p0, -VEST.x, VEST.x, 0, VEST.h, h, { div: 2 }); G.archWall(p1, -HX, HX, 0, NARTHEX.h, h, { div: 3 });
    G.mat(C.woodL, K.wood); G.reveal(p1, h, 0, -0.7, 0, 12, 0.8);
    for (const p of [p0, p1]) { G.mat(C.wood, K.wood); G.sweep(p, Geo.archPath(h, 12), bandProf(0.46, 0.16)); }
    // הקיר שרואים כשנכנסים: חיפוי עץ, לוחות גילוף, כרכוב ופנסי קיר משני צדי הפתח
    for (const s of [-1, 1]) {
      const a = Math.min(s * (h.w + 0.5), s * VEST.x), b = a + VEST.x - h.w - 0.5, z = I.z0 - 0.07, pw = zPl(z, -1), m = (a + b) / 2, w = (b - a) / 2;
      G.mat(C.wood, K.wood); G.box(a, 0, z, b, 4.5, I.z0, 'bk'); G.mat(C.woodL, K.wood); G.sweep(pw, line(a, 4.42, b, 4.42), cornice(0.34, 0.28)); G.sweep(pw, line(a, 1.3, b, 1.3), cornice(0.14, 0.12)); G.mat(C.wood, K.gilt, L.vine); G.quad([a, 4.0, z - 0.01], [b, 4.0, z - 0.01], [b, 4.42, z - 0.01], [a, 4.42, z - 0.01], [0, 0, -1], [0, 0, 4, 1]);
      for (const q of [-1, 1]) { const c0 = Math.min(m, m + q * w) + 0.1, c1 = Math.max(m, m + q * w) - 0.1; framed(G, pw, c0, 0.16, c1, 1.2, {}); framed(G, pw, c0, 1.55, c1, 3.88, { k: K.gilt, m: 0.12, d: 0.07 }); }
      lantern(m, z - 0.3, 3.5, 2.75, 0.17); G.mat(C.brass, K.gold); G.tube([[m, 3.45, z - 0.3], [m, 3.5, z - 0.15], [m, 3.3, z]], 0.02, 4); lamps.push([m, 2.8, z - 0.55, 2.6]);
    }
    G.mat(C.goldD, K.gold); G.sweep(p1, Geo.archPath({ ...h, w: h.w + 0.16, ry: h.ry + 0.16 }, 12), [[0, 0.1], [0.03, 0.17], [0.06, 0.1]]);
    for (const s of [-1, 1]) {
      wall(s * (h.w + 0.35), 6.35, s * HX, 6.35, 0.7);
      const px = s * (h.w + 0.05);                         // כנף פתוחה אל תוך המעבר
      G.mat(C.wood, K.wood); G.box(px - 0.04, 0.02, 6.75, px + 0.04, 3.75, 9.0, '');
      for (const q of [-1, 1]) { const pl = { O: [px + q * 0.04, 0, 0], A: [0, 0, 1], B: [0, 1, 0], N: [q, 0, 0] }; for (const [b0, b1] of [[0.15, 1.25], [1.35, 2.45], [2.55, 3.65]]) framed(G, pl, 6.87, b0, 8.88, b1, { k: K.gilt }); }
      G.mat(C.brass, K.gold); G.tube([[px - s * 0.05, 0.95, 8.82], [px - s * 0.13, 1.0, 8.82], [px - s * 0.13, 1.45, 8.82], [px - s * 0.05, 1.5, 8.82]], 0.022, 6);
      block(px - 0.12, 6.7, px + 0.12, 9.05); rects.push([px - 0.1, 6.7, px + 0.1, 9.05, 0.6]);
    }
  }
  // ===== המעבר הנמוך (z 6.7..12.4) =====
  {
    const H = NARTHEX.h, z0 = NARTHEX.z0, z1 = NARTHEX.z1;
    G.mat(C.woodD, K.carve, L.rosette);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { const x = -24 + i * 3, z = z0 + j * 2.7; G.quad([x, H, z], [x + 3, H, z], [x + 3, H, z + 2.7], [x, H, z + 2.7], [0, -1, 0], [0, 0, 1, 1], 0.75); }
    G.mat(C.wood, K.wood); for (let i = 0; i <= 16; i++) { const x = -24 + i * 3; G.box(x - 0.11, H - 0.2, z0, x + 0.11, H, z1, 't', 0.9); } for (const z of [z0 + 0.1, z0 + 2.7]) G.box(-24, H - 0.2, z - 0.11, 24, H, z + 0.11, 't', 0.9);
    G.mat(C.trim, K.stone); G.sweep(zPl(INNER.z1, 1), line(-24, H - 0.75, 24, H - 0.75, 6), cornice(0.5, 0.3));
    for (const s of [-1, 1]) { G.mat(C.wall, K.stone); G.archWall(sidePl(s, HX), z0, z1, 0, H, null, { div: 3 }); }
    lamps.push([0, 3.4, 10.4, 7], [-5, 3.2, 10.2, 5], [5, 3.2, 10.2, 5]);
    for (const x of [-16.5, -10, 10, 16.5]) { lamps.push([x, 4.2, 9.4, 6]); lantern(x, 9.4, H, 4.8, 0.22); }
    for (const x of [-20.6, -17, -13.4, -9.8, -6.2, 6.2, 9.8, 13.4, 17, 20.6]) bookcase(x, INNER.z1, 0, 3.3);
  }
  G = G1;
  // ===== הקיר האחורי של האולם: עמודים, עזרת הנשים מאחורי סורג, ומעליו קשתות =====
  {
    const p = zPl(Z0, 1), xs = [-19.25, -14.4, -9.4, -4.0, 4.0, 9.4, 14.4, 19.25];
    for (let i = 0; i + 1 < xs.length; i++) {
      const h = { a: (xs[i] + xs[i + 1]) / 2, w: (xs[i + 1] - xs[i]) / 2 - 0.42, b0: 4.15, hs: 4.15, ry: 1.25 };
      G.mat(C.wallHi, K.stone); G.archWall(p, xs[i], xs[i + 1], 4.15, 5.9, h, { seg: 12 }); G.archWall(zPl(Z0 - 0.6, -1), xs[i], xs[i + 1], 4.15, 5.9, h, { seg: 12 }); G.reveal(p, h, 0, -0.6, 0, 12, 0.9);
      G.mat(C.goldD, K.gold); G.sweep(p, Geo.archPath(h, 12, false), [[0, 0], [0.03, 0.07], [0.1, 0.08], [0.16, 0.02]]);
    }
    for (const x of xs) { column(G, x, Z0 - 0.3, 0, 4.2, 0.27); block(x - 0.38, Z0 - 0.68, x + 0.38, Z0 + 0.08); rects.push([x - 0.42, Z0 - 0.7, x + 0.42, Z0 + 0.1, 0.75]); }
    front(p, -19.4, 19.4);
    // עזרת הנשים: מסגרות עץ מקושתות, ומאחוריהן סורג צפוף אטום — אין מבט פנימה, ואין שם איש
    const n = 10, W = 38.8 / n;
    for (let i = 0; i < n; i++) {
      const a = -19.4 + (i + 0.5) * W, h = { a, w: W / 2 - 0.3, b0: 7.95, hs: 10.0, ry: 1.25 };
      G.mat(C.wood, K.wood); G.archWall(p, a - W / 2, a + W / 2, 7.75, 11.9, h, { seg: 10 }); G.reveal(p, h, 0, -0.16, 0, 10, 0.6);
      G.mat(C.woodL, K.lattice, L.lattice); archFill(G, p, h, -0.15, 10, [0, 0, 2.6, 2.6]);
      G.mat(C.goldD, K.gold); G.sweep(p, Geo.archPath(h, 10), [[0, 0], [0.02, 0.05], [0.07, 0.05], [0.09, 0]]);
      G.mat(C.woodL, K.wood); G.lathe(a - W / 2, Z0 + 0.06, [[0.15, 7.75], [0.15, 8.0], [0.09, 8.05], [0.1, 9.0], [0.085, 10.5], [0.16, 10.8], [0.16, 11.9]], 8);
    }
    G.mat(C.wood, K.gilt, L.vine); G.quad([-19.4, 11.9, Z0 + 0.1], [19.4, 11.9, Z0 + 0.1], [19.4, 12.5, Z0 + 0.1], [-19.4, 12.5, Z0 + 0.1], [0, 0, 1], [0, 0, 32, 1]);
    G.mat(C.woodL, K.wood); G.sweep(p, line(-19.4, 12.5, 19.4, 12.5, 4), cornice(0.5, 0.55)); G.sweep(p, line(-19.4, 11.72, 19.4, 11.72), [[0, 0], [0.04, 0.16], [0.14, 0.16], [0.18, 0.1]]);
    G.mat(C.wall, K.stone); for (const s of [-1, 1]) G.archWall(p, s < 0 ? -HX : 19.3, s < 0 ? -19.3 : HX, 6.7, 12.4, null, { div: 2.4, ao: wallAO });
    // מעליו: שלוש קשתות וחלונות
    const brk = [-24, -13, -5.4, 5.4, 13, 24], ho = [null, { a: -9.2, w: 1.7, b0: 13.8, hs: 17.6 }, { a: 0, w: 3.4, b0: 14.2, hs: 16.4 }, { a: 9.2, w: 1.7, b0: 13.8, hs: 17.6 }, null];
    for (let i = 0; i < 5; i++) {
      const h = ho[i]; G.mat(C.wall, K.stone); G.archWall(p, brk[i], brk[i + 1], 12.4, CY, h, { div: 2.6, ao: wallAO });
      if (!h) continue;
      G.mat(C.wallHi, K.stone); G.reveal(p, h, 0, -0.7, 0.12, 12); G.mat(C.trim, K.stone); G.sweep(p, Geo.archPath(h, 14), bandProf(0.45, 0.2));
      if (i === 2) { G.mat('#e6c684', K.stone); archFill(G, p, h, -0.68, 14); } else { G.mat('#ffffff', K.glass, L.glass); archFill(G, p, { ...h, w: h.w - 0.1 }, -0.68, 14, [0, 0.3, 1, 0.86]); }
    }
    disc(0, 16.6, Z0 - 0.62, 2.2, 1, L.rose, K.glass); G.mat(C.gold, K.gold); ringZ(0, 16.6, Z0 - 0.62, 2.2, 0.25, 0.14, 28, 1);
  }
  // ===== הצדדים: עמודים, קשתות, יציעות, חלונות =====
  for (const s of [-1, 1]) {
    const cx = s * (GAL.x + 0.27), pa = sidePl(s, GAL.x), pw = sidePl(s, HX), pb = { ...sidePl(s, GAL.x + 0.55), N: [s, 0, 0] };
    for (let i = 0; i < COLS.n; i++) {
      const z = COLS.z0 + i * COLS.step, a0 = i === 0 ? Z0 : z - COLS.step, h = { a: (a0 + z) / 2, w: (z - a0) / 2 - 0.4, b0: 4.05, hs: 4.05, ry: 1.35 };
      if (z < Z1 - 2) { column(G, cx, z, 0, 4.1, 0.27); block(cx - 0.36, z - 0.36, cx + 0.36, z + 0.36); rects.push([cx - 0.42, z - 0.42, cx + 0.42, z + 0.42, 0.75]); }
      G.mat(C.wallHi, K.stone);
      if (h.w > 0.5) { G.archWall(pa, a0, z, 4.05, 5.9, h, { seg: 10 }); G.archWall(pb, a0, z, 4.05, 5.9, h, { seg: 8 }); G.reveal(pa, h, 0, -0.55, 0, 8, 0.9); G.mat(C.goldD, K.gold); G.sweep(pa, Geo.archPath(h, 10, false), [[0, 0], [0.03, 0.07], [0.1, 0.08], [0.16, 0.02]]); } else G.archWall(pa, a0, z, 4.05, 5.9, null);
    }
    G.mat(C.wallHi, K.stone); G.archWall(pa, COLS.z0 + (COLS.n - 1) * COLS.step, Z1, 4.05, 5.9, null); xbox(s * GAL.x, 0, 63.6, s * (GAL.x + 0.55), 4.05, Z1, 'b'); wall(s * (GAL.x + 0.27), 63.5, s * (GAL.x + 0.27), Z1, 0.5);
    front(pa, Z0, Z1);
    // רצפת היציעה ותחתיתה
    for (let z = Z0; z < Z1 - 0.1; z += 5.26) {
      G.mat(C.plaster, K.stone); G.quad([s * GAL.x, 5.9, z], [s * HX, 5.9, z], [s * HX, 5.9, z + 5.26], [s * GAL.x, 5.9, z + 5.26], [0, -1, 0], null, [0.95, 0.6, 0.6, 0.95]);
      G.mat(C.wood, K.wood); G.quad([s * GAL.x, 6.7, z + 5.26], [s * HX, 6.7, z + 5.26], [s * HX, 6.7, z], [s * GAL.x, 6.7, z], Y, null, 0.8);
    }
    // הקיר למטה: ארונות ספרים
    G.mat(C.wall, K.stone); G.archWall(pw, Z0, Z1, 0, 5.9, null, { div: 3, ao: (a, b) => 0.55 + 0.3 * mn(1, b / 3) }); wall(s * HX, 6.7, s * HX, Z1);
    for (let i = 0; i < 12; i++) bookcase(s * HX, COLS.z0 + (i + 0.5) * COLS.step, s, 3.5);
    for (let i = 0; i < 12; i += 2) { const z = COLS.z0 + (i + 0.5) * COLS.step; lamps.push([s * 21.6, 4.8, z, 5.5]); lantern(s * 21.6, z, 5.9, 4.9, 0.2); }
    // הקיר הגבוה עם החלונות
    for (let i = 0; i < WIN.n; i++) {
      const z = winZ(i), a0 = i === 0 ? Z0 : z - WIN.step / 2, a1 = i === WIN.n - 1 ? Z1 : z + WIN.step / 2, h = { a: z, w: WIN.hw + 0.35, b0: WIN.sill - 0.35, hs: WIN.spring };
      G.mat(C.wall, K.stone); G.archWall(pw, a0, a1, 6.7, CY, h, { div: 2.1, seg: 13, ao: wallAO }); windowAt(pw, h, 0.75, 13);
    }
    for (let i = 0; i <= WIN.n; i++) { // חצאי עמודים ענקיים בין החלונות
      const z = mn(Z1 - 0.7, mx(Z0 + 0.7, WIN.z0 + (i - 0.5) * WIN.step)), x = s * HX, q = x - s * 0.62, a0 = s > 0 ? PI / 2 : -PI / 2, o = { a0, a1: a0 + PI };
      G.mat(C.trim, K.stone); xbox(x, 6.7, z - 0.62, q, 8.3, z + 0.62); xbox(x, 8.1, z - 0.7, x - s * 0.7, 8.32, z + 0.7, ''); xbox(x, 20.05, z - 0.6, q, CY, z + 0.6, 't');
      G.push(x - s * 0.12, 0, z);
      G.mat(C.goldD, K.gold); G.lathe(0, 0, [[0.6, 8.32], [0.64, 8.42], [0.58, 8.5], [0.5, 8.55, 0.7], [0.53, 8.63], [0.46, 8.7]], 9, o);
      G.mat(C.honey, K.marble); G.lathe(0, 0, [[0.46, 8.7, 0.8], [0.46, 12], [0.44, 15.5], [0.4, 18.7, 0.85]], 9, { ...o, uvr: 1.6 });
      G.pop(); capital(G, x - s * 0.12, 18.7, z, 0.4, 1.35, { seg: 10 });
    }
  }
  // ===== קיר הארון =====
  {
    const p = zPl(Z1, -1), brk = [-24, -15.3, -8.9, 8.9, 15.3, 24], big = { a: 0, w: 7.6, b0: 0, hs: 12.5 }, zb = Z1 + 0.93;
    const ho = [FWIN[0], FWIN[1], null, FWIN[2], FWIN[3]].map((a) => (a === null ? big : { a, w: 1.95, b0: WIN.sill - 0.3, hs: 17.4 }));
    for (let i = 0; i < 5; i++) { const h = ho[i]; G.mat(C.wall, K.stone); G.archWall(p, brk[i], brk[i + 1], 0, CY, h, { div: 2.2, seg: 20, ao: wallAO }); if (i !== 2) windowAt(p, h, 0.7, 13); }
    wall(-HX, Z1, HX, Z1);
    // הגומחה הגדולה שמאחורי הארון: גב בהיר־זהוב, קרני זהב סביב חלון הוורדה, ומסגרת עבה
    G.mat('#ecd09a', K.gilt, L.panel); archFill(G, p, big, -1.0, 24, [0.5, 0, 8.5, 10.6]); G.mat(C.wallHi, K.stone); G.reveal(p, big, 0, -1.0, 0, 24, 0.8);
    G.mat(C.trim, K.stone); G.sweep(p, Geo.archPath(big, 24), bandProf(0.95, 0.38)); G.mat(C.goldD, K.gold); G.sweep(p, Geo.archPath({ ...big, w: 7.9 }, 24), [[0, 0.18], [0.08, 0.34], [0.2, 0.34], [0.28, 0.2]]);
    disc(0, 17.35, zb, 1.75, -1, L.rose, K.glass); G.mat(C.gold, K.gold); ringZ(0, 17.35, zb, 1.75, 0.26, 0.16, 32);
    for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2, r0 = 2.05, r1 = i % 2 ? 2.35 : 2.62, w = 0.035, c = Math.cos(a), d = Math.sin(a), t = w * 0.3; G.quad([c * r0 - d * w, 17.35 + d * r0 + c * w, zb], [c * r0 + d * w, 17.35 + d * r0 - c * w, zb], [c * r1 + d * t, 17.35 + d * r1 - c * t, zb - 0.02], [c * r1 - d * t, 17.35 + d * r1 + c * t, zb - 0.02], [0, 0, -1]); }
    // חיפוי עץ בצדי הארון עד קו היציעה
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -19 : 9.0, x1 = x0 + 10, pz = zPl(Z1 - 0.12, -1);
      G.mat(C.wood, K.wood); G.box(x0, 0, Z1 - 0.12, x1, 5.6, Z1, 'bk');
      for (let k = 0; k < 4; k++) { framed(G, pz, x0 + 0.3 + k * 2.4, 0.4, x0 + 2.5 + k * 2.4, 1.6); framed(G, pz, x0 + 0.3 + k * 2.4, 1.85, x0 + 2.5 + k * 2.4, 5.1, { k: K.gilt, m: 0.14, d: 0.08 }); }
      G.mat(C.wood, K.gilt, L.vine); G.quad([x0, 5.3, Z1 - 0.14], [x1, 5.3, Z1 - 0.14], [x1, 5.9, Z1 - 0.14], [x0, 5.9, Z1 - 0.14], [0, 0, -1], [0, 0, 8, 1]);
      G.mat(C.woodL, K.wood); G.sweep(p, line(x0, 5.9, x1, 5.9, 3), cornice(0.6, 0.6));
    }
  }
  // ===== כרכוב היקפי, קימור מצויר ותקרת הקסטות =====
  {
    const R = rect(-HX, Z0, HX, Z1, 2.7), P0 = plan(0), up = (h, d, y) => cornice(h, d).map(([w, n, a]) => [n, y + w, a]);
    G.mat(C.trim, K.stone); G.sweep(P0, R, up(1.0, 0.95, CY - 0.75), { flip: true, closed: true });
    G.mat(C.goldD, K.gold); G.sweep(P0, R, [[0.42, CY - 0.36], [0.5, CY - 0.38], [0.52, CY - 0.28], [0.44, CY - 0.26]], { flip: true, closed: true });
    G.mat(C.wallHi, K.gilt, L.vine); G.sweep(P0, R, [[0.05, CY - 1.55], [0.05, CY - 0.78]], { flip: true, closed: true, uv: 0.65, vLen: 1 });
    G.mat(C.trim, K.stone); G.sweep(P0, R, [[0, CY - 1.75], [0.12, CY - 1.7], [0.14, CY - 1.58], [0, CY - 1.54]], { flip: true, closed: true });
    const cv = []; for (let i = 0; i <= 7; i++) { const t = i / 7 * PI / 2; cv.push([0.35 + 4.45 * (1 - Math.cos(t)), CY + 0.25 + (TOP - CY - 0.25) * Math.sin(t), 0.8 + 0.2 * Math.sin(t * 2)]); }
    G.mat('#ffffff', K.paint, L.cove); G.sweep(P0, R, cv, { flip: true, closed: true, uv: 0.19, vLen: 1 });
    G.mat(C.gold, K.gold); // צלעות זהב על הקימור
    for (const s of [-1, 1]) for (let i = 0; i < WIN.n - 1; i++) { const z = WIN.z0 + (i + 0.5) * WIN.step; G.surf(1, 7, (u, v) => { const q = cv[Math.round(v * 7)]; return [s * (HX - q[0] - 0.05), q[1] - 0.05, z + (u - 0.5) * 0.34]; }, { flip: s < 0 }); }
    // תחתית הקורות: שמנת עם פס ענפים מוזהב
    const X0 = -19.2, ZZ = [Z0 + 4.8, Z1 - 4.8], cx = CHAN.xs, cz = CHAN.zs, bw = 0.85, hx = 6.4 - bw, hz = 7.17 - bw, dn = [0, -1, 0];
    const xE = [X0], zE = [ZZ[0]]; for (const x of cx) xE.push(x - hx, x + hx); xE.push(-X0); for (const z of cz) zE.push(z - hz, z + hz); zE.push(ZZ[1]);
    const cq = (x0, z0, x1, z1, y, uv) => G.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], dn, uv);
    G.mat(C.trim, K.stone);
    for (let i = 0; i + 1 < xE.length; i++) for (let j = 0; j + 1 < zE.length; j++) {
      if (i % 2 === 1 && j % 2 === 1) continue;
      const a = xE[i], b = xE[i + 1], c = zE[j], d = zE[j + 1]; if (b - a < 0.01 || d - c < 0.01) continue;
      const lg = b - a > d - c, n = mx(1, Math.round((lg ? b - a : d - c) / 3));
      for (let q = 0; q < n; q++) cq(lg ? a + (b - a) * q / n : a, lg ? c : c + (d - c) * q / n, lg ? a + (b - a) * (q + 1) / n : b, lg ? d : c + (d - c) * (q + 1) / n, TOP);
    }
    G.mat(C.trim, K.gilt, L.vine);
    const zc = [cz[0] + 7.17, cz[1] + 7.17];
    for (const x of [-6.4, 6.4]) G.quad([x - 0.4, TOP - 0.02, ZZ[0]], [x - 0.4, TOP - 0.02, ZZ[1]], [x + 0.4, TOP - 0.02, ZZ[1]], [x + 0.4, TOP - 0.02, ZZ[0]], dn, [0, 0, 27, 1]);
    for (const z of zc) for (const x of cx) cq(x - 5.5, z - 0.4, x + 5.5, z + 0.4, TOP - 0.02, [0, 0, 7, 1]);
    G.mat(C.trim, K.gilt, L.rosette); for (const x of [-6.4, 6.4]) for (const z of zc) cq(x - 0.75, z - 0.75, x + 0.75, z + 0.75, TOP - 0.06, [0, 0, 1, 1]);
    for (const x of cx) for (const z of cz) { // הקסטות: מדרגות עמוקות, ציור מדליון, ורדות
      const r = rect(x - hx, z - hz, x + hx, z + hz, 3), y = TOP, y2 = y + 1.0, mxx = hx - 0.54, mz = hz - 0.54, m = 4;
      G.mat(C.trim, K.stone); G.sweep(P0, r, [[-0.12, y], [-0.12, y - 0.1], [0.1, y - 0.12], [0.14, y + 0.1, 0.85], [0.14, y + 0.42, 0.75], [0.36, y + 0.42, 0.85]], { flip: true, closed: true });
      G.mat(C.gold, K.gold); G.sweep(P0, r, [[0.36, y + 0.42], [0.4, y + 0.36], [0.52, y + 0.4], [0.54, y + 0.55, 0.8]], { flip: true, closed: true });
      G.mat(C.wallHi, K.stone); G.sweep(P0, r, [[0.54, y + 0.5], [0.54, y + 1.0, 0.6]], { flip: true, closed: true });
      G.mat('#ffffff', K.paint, L.medal);
      for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) cq(x - mxx + 2 * mxx * i / m, z - mxx + 2 * mxx * j / m, x - mxx + 2 * mxx * (i + 1) / m, z - mxx + 2 * mxx * (j + 1) / m, y2, [i / m, j / m, (i + 1) / m, (j + 1) / m]);
      G.mat('#e8d8b0', K.gilt, L.rosette);
      for (const s of [-1, 1]) { const w = mz - mxx, n = Math.round(2 * mxx / w), q = 2 * mxx / n; for (let i = 0; i < n; i++) { const c = s > 0 ? z + mxx : z - mz; cq(x - mxx + q * i, c, x - mxx + q * (i + 1), c + w, y2 - 0.03, [0, 0, 1, 1]); } }
    }
  }
}
