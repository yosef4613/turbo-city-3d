// המטוס הקל — בהשראת ססנה 172: כנף עליונה עם תומכות, אף מעוגל עם חרוטון, גלגל אף, חיפויי גלגלים, זנב גבוה. מטרים; החרטום ב-‎-Z; הגלגלים ב-y = 0.
// ההגאים (מאזנות, מדפים, הגה גובה, הגה כיוון) — רשת אחת נפרדת (ctrl) שזזה עם הטיסה.
import { GeoBuilder, hull, poly, paintTris, lineCabin, foil, rings, outward, creased, mirrorX, finish, sm, clamp } from './mesh_kit.js';
import { mats, seat } from './mesh_heli.js';

const PI = Math.PI;

export function* buildPlane() {
  const M = mats(), P = new GeoBuilder(21000), D = new GeoBuilder(18000), G = new GeoBuilder(4000);
  //          z     bot    top   hw    nT   nB   yw
  const H = hull([
    [-2.33, 1.10, 1.34, 0.12, 2, 2, 0.5],
    [-2.32, 0.97, 1.47, 0.29, 2.3, 2.3, 0.55],
    [-2.26, 0.90, 1.53, 0.37, 2.5, 2.5, 0.55],
    [-2.05, 0.80, 1.585, 0.44, 2.6, 2.7, 0.52],
    [-1.6, 0.70, 1.63, 0.50, 2.7, 3.0, 0.5],
    [-1.16, 0.64, 1.67, 0.54, 2.8, 3.4, 0.5],
    [-1.02, 0.63, 1.72, 0.55, 3.2, 3.5, 0.48],
    [-0.76, 0.62, 1.95, 0.555, 4.0, 3.6, 0.42],
    [-0.5, 0.61, 2.12, 0.56, 4.2, 3.6, 0.38],
    [0.0, 0.61, 2.17, 0.56, 3.6, 3.6, 0.38],
    [0.6, 0.62, 2.16, 0.555, 3.4, 3.5, 0.38],
    [1.1, 0.65, 2.10, 0.53, 3.0, 3.3, 0.39],
    [1.5, 0.70, 1.95, 0.48, 2.7, 3.0, 0.42],
    [2.0, 0.77, 1.76, 0.40, 2.5, 2.7, 0.46],
    [3.0, 0.92, 1.62, 0.275, 2.3, 2.4, 0.5],
    [4.2, 1.07, 1.54, 0.165, 2.2, 2.2, 0.5],
    [5.18, 1.20, 1.47, 0.07, 2, 2, 0.5],
    [5.3, 1.26, 1.42, 0.03, 2, 2, 0.5],
  ]);
  const tris = H.tris([1, 1, 2, 3, 3, 2, 4, 3, 4, 4, 3, 3, 3, 3, 2, 2, 1], 40, 12), lin0 = H.tris([1, 1, 1, 1, 1, 2, 4, 3, 3, 3, 2, 3, 1, 1, 1, 1, 1], 28);
  const wind = poly([[-1.6, 1.705], [-1.06, 1.695], [-0.97, 1.69], [-0.76, 1.83], [-0.50, 1.985], [-0.44, 2.05], [-0.44, 2.6], [-1.6, 2.6]], 0.03);
  const w1 = poly([[-0.92, 1.32], [0.22, 1.30], [0.22, 2.0], [-0.38, 2.0], [-0.52, 1.90], [-0.76, 1.745], [-0.92, 1.62]], 0.08);
  const w2 = poly([[0.36, 1.32], [1.02, 1.38], [1.16, 1.56], [0.98, 1.97], [0.36, 2.0]], 0.09);
  const rearW = poly([[1.24, 2.5], [1.30, 1.99], [1.46, 1.80], [1.98, 1.66], [2.4, 2.5]], 0.05);
  const chain = (...p) => p.slice(1).map((q, i) => [...p[i], ...q]);
  const gaps = [...chain([-0.98, 0.78], [0.29, 0.74], [0.29, 2.04], [-0.45, 2.04], [-0.98, 1.65], [-0.98, 0.78]), ...chain([-2.2, 1.2], [-1.16, 1.2], [-1.16, 1.66]), [-1.16, 0.68, -1.16, 1.2]];
  const side = (f, k = 0.12) => (x, y, z) => Math.max(f(x, y, z), k - Math.abs(x));
  // פסים: קו כהה לאורך הגוף שמתרחב אל הזנב, פס לבן ופס זהב דק
  const line = (z) => 1.06 + 0.16 * sm(-2.4, -1.2, z) * 0 + 0.03 * sm(-2.3, 0.5, z) + 0.17 * sm(0.8, 4.6, z);
  const wd = (z) => 0.05 + 0.055 * sm(-2.3, -0.6, z) + 0.0 * z;
  const inCab = (p) => p[2] > -1.14 && p[1] > 0.66 && (p[2] < 1.4 || (p[1] > 1.4 && p[2] < 2.2));
  const ao = (v) => clamp(0.6 + 0.4 * sm(-0.95, 0.1, v[4]) - (v[2] > -0.6 && v[2] < 1.2 ? 0.25 * sm(1.86, 2.06, v[1]) * sm(0.3, 0.5, Math.abs(v[0])) : 0), 0.35, 1);
  const lining = { B: D, t: 0.028, test: inCab, a: (p) => (p[1] < 1.3 ? M.linD : M.lin) };
  const glassIn = { B: G, a: M.glass, glass: true };
  paintTris(tris, [
    { f: wind, w0: 0, w1: 0.02, band: M.frame, B: D, in: glassIn },
    { f: side(w1, 0.3), w0: 0, w1: 0.016, band: M.frame, B: D, in: glassIn },
    { f: side(w2, 0.3), w0: 0, w1: 0.016, band: M.frame, B: D, in: glassIn },
    { f: rearW, w0: 0, w1: 0.02, band: M.frame, B: D, in: glassIn },
    // מלמטה למעלה: צבע, פס זהב דק, פס כהה רחב
    { f: (x, y, z) => y - line(z) + wd(z) + 0.02, in: { a: M.paint } }, { f: (x, y, z) => y - line(z) + wd(z), in: { a: M.gold } }, { f: (x, y, z) => y - line(z) - wd(z), in: { a: M.coal } },
    { f: (x, y, z) => Math.max(z + 2.0, 1.47 - y, Math.abs(x) - 0.3), in: { a: M.coal } },
  ], { B: P, a: M.paint, ao });
  yield;
  lineCabin(lin0, [wind, side(w1, 0.3), side(w2, 0.3), rearW], lining, M.linD, (v) => 0.55 + 0.35 * sm(0.7, 1.7, v[1]));
  // פתחי האוויר בחזית: שני סגלגלים משני צדי החרטון ופתח תחתון
  for (const [x, y, w, h] of [[-0.235, 1.3, 0.095, 0.062], [0.235, 1.3, 0.095, 0.062], [0, 0.985, 0.13, 0.05]]) { const z = -2.3; D.sweep([[x, y, z + 0.06], [x, y, z - 0.02], [x, y, z - 0.03]], [[w, h, 2.4], [w, h, 2.4], [w * 0.92, h * 0.88, 2.4]], M.alu, { seg: 14 }); D.sweep([[x, y, z - 0.01], [x, y, z - 0.0305]], [[w * 0.92, h * 0.88, 2.4], [w * 0.92, h * 0.88, 2.4]], M.black, { seg: 14, cap1: 'flat' }); }

  yield;
  // ---------- הכנף ----------
  const HG = 0.72; // ציר ההגאים (חלק המיתר)
  const wy = (x) => 2.135 + 0.022 * Math.abs(x), wc = (x) => (x < 2.75 ? 1.63 : 1.63 - 0.5 * ((x - 2.75) / 2.7)), wz = (x) => -0.52 + (x < 2.75 ? 0 : 0.2 * ((x - 2.75) / 2.7)), wt = (x) => 0.125 - 0.004 * x;
  const S = (x, k = 1) => ({ p: [x, wy(x), wz(x) + wc(x) * (1 - k) * 0.35], c: wc(x) * k, t: wt(x) * (k < 1 ? 0.7 : 1) });
  const wingAo = (v) => (v[4] < 0 ? 0.68 + 0.14 * sm(0.5, 2, Math.abs(v[0])) : 1);
  const wingR = [{ f: (x) => 5.05 - Math.abs(x), in: { a: M.coal } }];
  const pieces = [foil([S(0), S(0.55), S(2.75), S(5.12)], { x1: HG - 0.012, n: 7, camber: 0.022, cap0: false }), foil([S(5.12), S(5.36), S(5.46, 0.86), S(5.5, 0.6)], { n: 7, camber: 0.022 })];
  for (const w of pieces) { paintTris(w, wingR, { B: P, a: M.paint, ao: wingAo }); paintTris(mirrorX(w), wingR, { B: P, a: M.paint, ao: wingAo }); }
  // הקטע הקבוע מאחורי המדפים מעל התא
  { const c = foil([S(-0.62), S(0), S(0.62)], { x0: HG - 0.02, n: 4, camber: 0.022 }); paintTris(c, [], { B: P, a: M.paint, ao: () => 0.92 }); }
  // תומכות הכנף
  for (const s of [-1, 1]) {
    const T = creased(outward(rings([0, 0.5, 1].map((k) => { const x = s * (0.52 + 2.05 * k), y = 0.76 + 1.32 * k, z = 0.02 + 0.06 * k, r = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, h = Math.sin(a) * 0.022 * (1 - 0.35 * (1 - Math.cos(a)) / 2); r.push([x - s * h * 0.54, y + h * 0.84, z - Math.cos(a) * 0.068]); } return r; }))), 60);
    paintTris(T, [], { B: P, a: M.paint, ao: () => 0.9 });
    D.sweep([[s * 0.5, 0.75, 0.02], [s * 0.6, 0.81, 0.02]], [[0.05, 0.09], [0.03, 0.075]], M.dark, { seg: 8, ref: [0, 1, 0] });
    // פתחי אוורור בשורש, צינור פיטו (בשמאל)
    if (s < 0) { D.sweep([[-3.0, 2.12, 0.0], [-3.0, 2.0, -0.05], [-3.0, 2.0, -0.32]], [0.013, 0.011, 0.009], M.alu, { seg: 6, cap1: true }); }
  }
  // ---------- הזנב ----------
  const finS = [{ p: [0, 1.42, 4.02], c: 1.42, t: 0.09 }, { p: [0, 1.62, 4.32], c: 1.18, t: 0.095 }, { p: [0, 2.62, 4.92], c: 0.7, t: 0.095 }, { p: [0, 2.72, 5.06], c: 0.5, t: 0.07 }];
  const FH = 0.6;
  const fin = [...foil(finS, { x1: FH, n: 7, vert: true }), ...foil([{ p: [0, 1.5, 2.95], c: 1.9, t: 0.022 }, { p: [0, 1.62, 3.5], c: 1.35, t: 0.03 }, { p: [0, 1.76, 4.2], c: 0.6, t: 0.05 }], { n: 5, vert: true })];
  const finTop = (x, y, z) => 2.2 - y + (z - 5) * 0.32, finR = [{ f: finTop, in: { a: M.coal } }, { f: (x, y, z) => finTop(x, y, z) - 0.028, in: { a: M.paint } }, { f: (x, y, z) => finTop(x, y, z) - 0.07, in: { a: M.white } }];
  paintTris(fin, finR, { B: P, a: M.paint, ao: (v) => 0.75 + 0.25 * sm(1.5, 1.8, v[1]) });
  const SH = 0.58, tS = (x) => ({ p: [x, 1.38, 4.2 + 0.2 * (x / 1.7)], c: 1.12 - 0.36 * (x / 1.7), t: 0.09 });
  for (const w of [foil([tS(0), tS(0.6), tS(1.62)], { x1: SH - 0.015, n: 6, cap0: false }), foil([tS(1.62), { ...tS(1.7), p: [1.7, 1.38, 4.5], c: 0.55, t: 0.07 }], { x1: SH - 0.015, n: 6 })]) { const r = [{ f: (x) => 1.42 - Math.abs(x), in: { a: M.coal } }]; paintTris(w, r, { B: P, a: M.paint, ao: wingAo }); paintTris(mirrorX(w), r, { B: P, a: M.paint, ao: wingAo }); }

  yield;
  // ---------- ההגאים (ctrl): כל חלק עם ציר ----------
  const C = new GeoBuilder(3000), parts = [];
  const ctl = (id, T, piv, axis, r = [], a = 0.97) => { const n0 = C.n; paintTris(T, r, { B: C, a: M.paint, ao: (v) => (v[4] < -0.3 ? 0.78 : a) }); parts.push({ id, n0, n1: C.n, p: piv, a: axis }); };
  const hp = (x) => [x, wy(x) - 0.01, wz(x) + wc(x) * HG], dirOf = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); return d.map((q) => q / l); };
  const flap = foil([S(0.64), S(2.74)], { x0: HG + 0.004, n: 5, camber: 0.022 }), ail = foil([S(2.8), S(5.1)], { x0: HG + 0.004, n: 5, camber: 0.022 });
  const mz = (p) => [-p[0], p[1], p[2]];
  ctl('flap', flap, hp(0.64), dirOf(hp(0.64), hp(2.74))); ctl('flap', mirrorX(flap), mz(hp(0.64)), dirOf(mz(hp(2.74)), mz(hp(0.64))));
  ctl('ailR', ail, hp(2.8), dirOf(hp(2.8), hp(5.1)), wingR); ctl('ailL', mirrorX(ail), mz(hp(2.8)), dirOf(mz(hp(5.1)), mz(hp(2.8))), wingR);
  const el = foil([tS(0.09), tS(1.68)], { x0: SH, n: 5 }), eh = (x) => [x, 1.38, tS(Math.abs(x)).p[2] + tS(Math.abs(x)).c * SH], tipR = [{ f: (x) => 1.42 - Math.abs(x), in: { a: M.coal } }];
  ctl('elev', el, eh(0.09), [1, 0, 0], tipR); ctl('elev', mirrorX(el), eh(-0.09), [1, 0, 0], tipR);
  const rud = foil(finS, { x0: FH + 0.012, n: 5, vert: true });
  ctl('rud', rud, [0, 1.62, 4.32 + 1.18 * FH], dirOf([0, 1.62, 4.32 + 1.18 * FH], [0, 2.62, 4.92 + 0.7 * FH]), finR);

  // ---------- כן הנסע ----------
  const wheel = (x, y, z, r, w) => { D.cyl(x, y, z, r, r, w, 'x', M.rubber, 18); D.cyl(x, y, z, r * 0.92, r * 0.92, w * 1.18, 'x', M.rubber, 18); D.cyl(x, y, z, r * 0.52, r * 0.52, w * 1.24, 'x', M.alu, 12); };
  const pant = (x, y, z, l, hw, h) => { // טיפת מים, פתוחה מלמטה (הצמיג יוצא)
    const st = [[-0.5, 0.02, 0.02], [-0.47, 0.35, 0.34], [-0.36, 0.72, 0.68], [-0.15, 1, 1], [0.08, 0.98, 1], [0.28, 0.7, 0.82], [0.45, 0.25, 0.42], [0.5, 0.04, 0.1]];
    const T = creased(outward(rings(st.map(([u, a, b]) => { const r = []; for (let i = 0; i < 12; i++) { const q = (i / 12) * 2 * PI, sy = Math.sin(q); r.push([x + Math.cos(q) * hw * a, y + 0.05 + (sy > 0 ? sy * h * b : sy * h * 0.62 * b) + 0.04 * u, z + u * l]); } return r; }))), 60);
    paintTris(T, [], { B: P, a: M.paint, ao: (v) => 0.62 + 0.38 * sm(-0.6, 0.3, v[4]) });
  };
  for (const s of [-1, 1]) {
    D.sweep([[s * 0.36, 0.68, 0.34], [s * 0.56, 0.6, 0.34], [s * 0.9, 0.38, 0.35], [s * 1.08, 0.23, 0.36]], [[0.02, 0.075, 3], [0.02, 0.07, 3], [0.016, 0.055, 3], [0.014, 0.045, 3]], M.dark, { seg: 8, ref: [0, 1, 0] });
    wheel(s * 1.17, 0.2, 0.36, 0.2, 0.12); pant(s * 1.17, 0.2, 0.42, 0.98, 0.105, 0.2);
    // מדרגה
    D.sweep([[s * 0.5, 0.66, 0.12], [s * 0.66, 0.46, 0.14], [s * 0.74, 0.45, 0.14]], 0.011, M.steel, { seg: 5 });
    // ידית
    D.box(s * (H.x(0.2, 1.16) + 0.012), 1.24, 0.17, 0.018, 0.03, 0.12, M.alu);
  }
  D.sweep([[0, 0.84, -1.62], [0, 0.42, -1.72]], [0.034, 0.03], M.alu, { seg: 8 }); D.sweep([[0, 0.5, -1.7], [0, 0.18, -1.76]], [[0.075, 0.022], [0.075, 0.022]], M.dark, { seg: 8 }); wheel(0, 0.175, -1.76, 0.175, 0.11); pant(0, 0.175, -1.7, 0.88, 0.1, 0.19);
  // אגזוז, אנטנות
  D.sweep([[0.18, 0.86, -1.62], [0.19, 0.68, -1.5], [0.19, 0.6, -1.34]], [0.036, 0.036, 0.037], M.burnt, { seg: 9, cap1: 'flat' });
  for (const [x, z] of [[0.22, 0.75], [-0.22, 0.75]]) D.sweep([[x, 2.2, z], [x, 2.44, z + 0.12]], [[0.007, 0.045], [0.004, 0.02]], M.white, { seg: 6, cap1: true });

  yield;
  // ---------- תא הטייס ----------
  const fy = 0.76;
  { const Z0 = -1.12, Z1 = 1.4, N = 8; for (let i = 0; i < N; i++) { const a = Z0 + ((Z1 - Z0) * i) / N, b = Z0 + ((Z1 - Z0) * (i + 1)) / N, xa = H.x(a, fy) - 0.02, xb = H.x(b, fy) - 0.02; D.quad([-xa, fy, a], [-xb, fy, b], [xb, fy, b], [xa, fy, a], M.floor); } }
  const wall = (z, y0, y1, m, back) => { const ring = []; const n = 7; for (let i = 0; i <= n; i++) { const y = y0 + ((y1 - y0) * i) / n; ring.push([Math.max(0.02, H.x(z, y) - 0.02), y]); } for (let i = 0; i < n; i++) { const [xa, ya] = ring[i], [xb, yb] = ring[i + 1]; if (back) D.quad([-xa, ya, z], [xa, ya, z], [xb, yb, z], [-xb, yb, z], m); else D.quad([xa, ya, z], [-xa, ya, z], [-xb, yb, z], [xb, yb, z], m); } };
  wall(1.36, fy, 1.42, M.linD, false); wall(1.36, fy, 1.42, M.linD, true); wall(-1.1, fy, 1.6, M.linD, true);
  // מדף מטען מתחת לחלון האחורי
  D.quad([-0.44, 1.42, 1.36], [-0.36, 1.46, 1.8], [0.36, 1.46, 1.8], [0.44, 1.42, 1.36], M.linD);
  for (const s of [-1, 1]) seat(D, M, s * 0.27, -0.28, 1.02, fy, { w: 0.44, h: 0.56 });
  seat(D, M, 0, 0.62, 0.98, fy, { w: 0.92, h: 0.5 });
  // לוח המחוונים: לכל רוחב התא, עם סוכך; מתגים, מקלט ומצערת
  { const z0 = -0.905, n = 8, top = 1.6; const xs = (y) => H.x(-0.92, y) - 0.03; for (let i = 0; i < n; i++) { const ya = 1.12 + ((top - 1.12) * i) / n, yb = 1.12 + ((top - 1.12) * (i + 1)) / n, za = z0 + (1.12 - ya) * 0.12, zb = z0 + (1.12 - yb) * 0.12; D.quad([-xs(ya), ya, za], [xs(ya), ya, za], [xs(yb), yb, zb], [-xs(yb), yb, zb], M.panel); }
    D.quad([-xs(1.12), 1.12, z0 - 0.15], [xs(1.12), 1.12, z0 - 0.15], [xs(1.12), 1.12, z0], [-xs(1.12), 1.12, z0], M.panel);
    const g = [[-1.14, 1.665, 0.5], [-1.0, 1.655, 0.5], [-0.9, 1.63, 0.5], [-0.88, 1.605, 0.49]]; for (let i = 0; i < 3; i++) { const [a, ya, xa] = g[i], [b, yb, xb] = g[i + 1]; D.quad([-xa, ya, a], [-xb, yb, b], [xb, yb, b], [xa, ya, a], M.black); }
    D.quad([-0.49, 1.605, -0.88], [-0.49, 1.595, -0.965], [0.49, 1.595, -0.965], [0.49, 1.605, -0.88], M.black); }
  D.cbox(0.08, 1.4, -0.93, 0.15, 0.3, 0.03, 0.006, M.black); for (let i = 0; i < 4; i++) { D.box(0.08, 1.3 + i * 0.068, -0.912, 0.12, 0.034, 0.006, M.linD); for (const s of [-1, 1]) D.cyl(0.08 + s * 0.045, 1.3 + i * 0.068, -0.904, 0.009, 0.008, 0.016, 'z', M.knob, 7); }
  D.cbox(0.32, 1.47, -0.94, 0.24, 0.17, 0.02, 0.006, M.black); D.box(0.32, 1.47, -0.928, 0.2, 0.13, 0.004, { c: [0.01, 0.045, 0.05], mr: [0, 0.3], g: 1 });
  for (let i = 0; i < 7; i++) D.box(-0.4 + i * 0.035, 1.165, -0.9, 0.012, 0.024, 0.02, M.knob);
  D.cyl(0.0, 1.2, -0.87, 0.007, 0.007, 0.08, 'z', M.steel, 6); D.cyl(0.0, 1.2, -0.825, 0.018, 0.016, 0.024, 'z', M.black, 10); D.cyl(0.08, 1.2, -0.87, 0.006, 0.006, 0.06, 'z', M.steel, 6); D.cyl(0.08, 1.2, -0.835, 0.014, 0.012, 0.02, 'z', M.red, 10);
  for (const s of [-1, 1]) for (const q of [-1, 1]) D.cbox(s * 0.27 + q * 0.08, 0.87, -1.03, 0.07, 0.1, 0.02, 0.006, M.dark, { rx: -0.4 });

  yield;
  // ---------- המדחף (מסתובב סביב z) עם חרוטון ----------
  const R = new GeoBuilder(1500), rp = [[0.0, -0.325], [0.045, -0.31], [0.09, -0.26], [0.13, -0.17], [0.15, -0.07], [0.155, 0.0], [0.15, 0.02]];
  { const ring = rp.map(([r, z]) => { const o = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI; o.push([Math.cos(a) * Math.max(r, 0.002), Math.sin(a) * Math.max(r, 0.002), z]); } return o; }); paintTris(creased(outward(rings(ring)), 50), [], { B: R, a: M.alu }); }
  const spin = R.n;
  for (const s of [-1, 1]) {
    const secs = [[0.1, 0.07, 0.05, 0.9], [0.22, 0.12, 0.036, 0.72], [0.45, 0.155, 0.026, 0.46], [0.7, 0.14, 0.018, 0.32], [0.9, 0.105, 0.012, 0.26], [0.95, 0.05, 0.008, 0.25]];
    const ring = secs.map(([r, c, t, tw]) => { const o = []; for (let k = 0; k < 10; k++) { const a = (k / 10) * 2 * PI, u = -Math.cos(a) * c * 0.5, h = Math.sin(a) * t * 0.5; o.push([s * (u * Math.cos(tw) - h * Math.sin(tw)), s * r, -0.07 - (u * Math.sin(tw) + h * Math.cos(tw))]); } return o; });
    paintTris(creased(outward(rings(ring)), 55), [{ f: (x, y) => 0.86 - Math.abs(y), in: { a: M.tip } }], { B: R, a: M.blade });
  }
  // ---------- גופי פנסים ----------
  D.sweep([[-5.47, wy(5.47), -0.02], [-5.49, wy(5.47), 0.03], [-5.47, wy(5.47), 0.12]], [0.01, 0.026, 0.006], M.red, { seg: 8, cap0: true, cap1: true }); D.sweep([[5.47, wy(5.47), -0.02], [5.49, wy(5.47), 0.03], [5.47, wy(5.47), 0.12]], [0.01, 0.026, 0.006], M.green, { seg: 8, cap0: true, cap1: true });
  D.sweep([[0, 2.68, 5.2], [0, 2.76, 5.22]], [0.03, 0.022], M.red, { seg: 8, cap1: true });
  D.sweep([[-2.2, wy(2.2) - 0.01, -0.515], [-2.02, wy(2.02) - 0.01, -0.515]], [0.032, 0.032], M.lamp, { seg: 8, cap0: true, cap1: true });
  return {
    P: finish(P, 'paint'), D: finish(D, 'detail'), G: finish(G, 'plain'), ctrl: finish(C, 'paint'), parts, rotor: finish(R, 'detail'), spin, tail: null, hullX: H.x, gaps,
    rotorAt: [0, 1.24, -2.325], R: 0.955,
    lamps: [[-5.56, wy(5.5), 0.0, 0, 0.44, [1, 0.03, 0.02]], [5.56, wy(5.5), 0.0, 1, 0.44, [0.02, 1, 0.25]], [0, 1.4, 5.7, 2, 0.45, [1, 0.95, 0.85]], [0, 2.82, 5.22, 3, 0.62, [1, 0.03, 0.02]], [-5.56, wy(5.5) + 0.02, 0.12, 4, 0.85, [0.9, 0.95, 1]], [5.56, wy(5.5) + 0.02, 0.12, 4, 0.85, [0.9, 0.95, 1]],
      [-2.11, wy(2.1) - 0.01, -0.62, 5, 0.7, [1, 0.94, 0.8], [0, -0.2, -1]]],
    beam: { p: [-2.11, 2.1, -0.6], d: [0, -4, -20], w: 3.6 },
    dials: { o: [-0.265, 1.405, -0.933], tilt: -0.12, r: 0.066, dx: 0.146, dy: 0.15, cols: 3 },
    stick: { p: [-0.27, 1.27, -0.92], kind: 'yoke' },
    decals: [{ k: 'num', z: [2.0, 3.2], y: 1.42, h: 0.19, w: 1.05 }, { k: 'logo', y: 1.0, h: 0.2, w: 0.6, cz: -1.62 }],
  };
}
