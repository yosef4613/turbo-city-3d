// r9-cars-c, קבוצה 6: ארבעה דגמים חדשים — מפלצת הגלגלים, טנדר שש־על־שש, באגי החוף והסלון החשמלי הארוך. התיאור של השדות — looks_c.js.
export const LOOKS = {};
export const NEW = {
  // סלון חשמלי ארוך ונמוך עם קו גג אחד עד הזנב (קדילאק סלסטיק)
  celest: {
    q: 'VH-LX-61', name: 'סלון־על חשמלי "שחקים"', cat: 'lux', kind: 'car', seats: 4, mass: 2900, power: 480, vmax: 70, drive: 'awd', mu: 1.24, gears: 1, ev: true, colors: ['#5E7C93', '#23262A', '#7A1F2B', '#C9CED2', '#2F4A3E', '#B08D57'],
    d: { L: 5.52, W: 2.04, H: 1.45, wb: 3.3, of: 0.95, hood: 1.8, ws: 0.95, roof: 0.62, rw: 1.75, trunk: 0.4, nose: 0.82, belt: 0.98, tail: 1.0, gc: 0.13, wd: 0.79 }, tyre: 0.29,
    ds: {
      zf: 0.1, pf: 3.6, zr: 0.1, pr: 3, fl: 1.2, hl: 'slim', gr: 'none', tl: 'line', doors: 4, tumble: 0.22, rim: 'celest', noHead: 1, noTail: 1, feat: ['glassRoof', 'roofBlack', 'blackPillars'],
      nu: {
        zf: 0.5, pf: 3, zr: 0.62, pr: 2.7, liftF: 0.03, liftR: 0.1, tuck: 0.09, waist: 0.034, side: { lo: [0.2, 0.3], hi: [0.74, 0.8], a: 0.03, haunch: 0.06 }, rC: 0.085, bow: 0.16, bowR: 0.1, ridge: 0.2, sill: 0.09, kick: 0,
        fr: [[0, 0.1], [0.2, 0.03], [0.42, 0], [0.7, 0.012], [0.88, 0.035], [1, 0.1]], bk: [[0, 0.17], [0.16, 0.06], [0.36, 0], [0.7, 0.03], [0.92, 0.075], [1, 0.11]], bumpF: 0.42, bumpR: 0.36, lipL: 0.6, crown: [0.03, 0.022, 0.016],
        top: [[0, 0.8], [0.12, 0.835], [0.6, 0.925], [1.2, 0.99], [1.8, 1.03, 1], [2.3, 1.265], [2.75, 1.41], [3.15, 1.445], [3.6, 1.42], [4.1, 1.338], [4.6, 1.218], [5.12, 1.07], [5.52, 0.985]],
        sh: [[0, 0.77], [0.5, 0.86], [0.95, 0.905], [1.8, 0.95], [3.2, 0.985], [4.1, 1.03], [4.6, 1.045], [5.12, 1.0], [5.52, 0.93]],
      },
      face: { g: { w: 0.29, y: [0.2, 0.9], pts: [[0, 0.6], [0.3, 0.84], [0.78, 1], [1, 0.93]], frame: 'none', fill: 'vert', bar: 'satin', n: 19, t: 0.007, logo: 0 }, low: { y: [0.03, 0.13], w: [0.34, 0.36] }, plate: 0.24 }, back: { bar: 'none' }, lamp: {},
    },
  },
  // טנדר שטח עם שלושה סרנים (מרצדס G בגרסת 6×6)
  sixsix: {
    q: 'VH-PK-66', name: 'טנדר שש־על־שש "לווייתן"', cat: 'pickup', kind: 'car', seats: 4, mass: 3850, power: 400, vmax: 44.5, drive: 'awd', mu: 1.06, gears: 7, tandem: 1.1, com: 0.92, colors: ['#E9E7E0', '#23262A', '#5C6B4A', '#C9B27A', '#8A2A22', '#4A5F78'],
    d: { L: 5.87, W: 2.1, H: 2.2, wb: 3.62, of: 0.8, hood: 1.33, ws: 0.26, roof: 1.98, rw: 0.08, trunk: 2.22, nose: 1.35, belt: 1.45, tail: 1.42, gc: 0.46, wd: 0.94, floor: 1.12 }, tyre: 0.32,
    doors: [[3.16, 4.17, 0.6, 2.1], [2.42, 3.13, 0.6, 2.1]],
    ds: {
      zf: 0.04, pf: 8, zr: 0.03, pr: 9, fl: 0.6, hl: 'round', gr: 'ribs', tl: 'vert', doors: 4, tumble: 0.05, rim: 'six6', feat: ['bed', 'cladding', 'gbits'],
      nu: {
        ax: [0.8, 3.87, 4.97], zf: 0.09, pf: 6, zr: 0.06, pr: 9, liftF: 0, liftR: 0, tuck: 0.03, waist: 0.004, side: { lo: [0.3, 0.3], hi: [0.84, 0.84], a: 0.01, haunch: 0 }, rC: 0.045, bow: 0.015, ridge: 0.3, archN: 2.4, sill: 0.1,
        rE: 0.035, rake: 0.005, crown: [0.02, 0.014, 0.01], wid: [[0, 0.88], [5.87, 0.88]],
        top: [[0, 1.33], [0.1, 1.385], [0.5, 1.42], [1.33, 1.46, 1], [1.59, 2.1, 1], [1.8, 2.15], [2.6, 2.17], [3.57, 2.14, 1], [3.65, 1.5, 1], [5.87, 1.47]],
        sh: [[0, 1.33], [1.33, 1.42], [1.59, 1.44], [3.57, 1.44], [3.65, 1.44], [5.87, 1.42]],
      },
      face: { g: { w: 0.24, y: [0.62, 0.86], pts: [[0, 1], [1, 1]], frame: 'gloss', fill: 'bars', bar: 'silver', n: 3, t: 0.022, logo: 0.5 }, low: { y: [0.1, 0.3], w: [0.28, 0.28], n: 2 }, plate: 0.38 }, back: {},
      lamp: { hc: [0.7], hr: 0.105, hy: 1.13, tt: 1.02, th: 0.16, tx0: 0.66 },
    },
  },
  // באגי חוף: גיגית פתוחה, כנפיים מעוגלות וגלגלים חשופים (מאיירס מנקס)
  buggy: {
    q: 'VH-OF-61', name: 'באגי חוף "גלשן"', cat: 'suv', kind: 'car', seats: 2, mass: 650, power: 75, vmax: 39, drive: 'rwd', mu: 1.1, gears: 4, colors: ['#E0561A', '#1E7FB8', '#7A2FA0', '#2E9E57', '#D9A520', '#B3202A'],
    d: { L: 3.3, W: 1.75, H: 1.45, wb: 2.05, of: 0.6, hood: 0.98, ws: 0.1, roof: 0.98, rw: 0.1, trunk: 1.14, nose: 0.72, belt: 0.7, tail: 0.84, gc: 0.27, wd: 0.7 }, tyre: 0.27,
    doors: [[1.42, 2.1, 0.4, 0.8]],
    ds: {
      zf: 0.1, pf: 2.4, zr: 0.1, pr: 2.6, fl: 0.6, hl: 'round', gr: 'none', tl: 'round', doors: 2, tumble: 0.04, rim: 'buggy', noHead: 1, noTail: 1, feat: ['openTop'],
      nu: {
        zf: 0.36, pf: 2.3, zr: 0.4, pr: 2.6, liftF: 0.1, liftR: 0.1, tuck: 0.05, waist: 0.05, side: { lo: [0.2, 0.2], hi: [0.7, 0.7], a: -0.02, haunch: 0 }, rC: 0.07, bow: 0, ridge: 0.1, sill: 0.02,
        rE: 0.1, rake: 0.04, crown: [0.05, 0.02, 0.05],
        top: [[0, 0.62], [0.12, 0.72], [0.4, 0.84], [0.98, 0.94, 1], [1.08, 1.4, 1], [2.06, 1.2, 1], [2.16, 0.86, 1], [2.6, 0.93], [3.3, 0.8]],
        sh: [[0, 0.6], [0.3, 0.76], [0.6, 0.82], [0.9, 0.78], [1.2, 0.64], [1.6, 0.6], [2.0, 0.66], [2.4, 0.82], [2.7, 0.86], [3.3, 0.74]],
        fr: [[0, 0.34], [0.45, 0.06], [0.75, 0], [1, 0.1]], bk: [[0, 0.5], [0.5, 0.3], [0.85, 0], [1, 0.03]], bumpF: 0.75, bumpR: 0.85,
      },
      face: {}, back: { bar: 'none' }, lamp: {},
    },
  },
  // משאית מפלצת: גוף של טנדר גדול גבוה מעל צמיגי ענק, על שלדת צינורות
  monster: {
    q: 'VH-MT-61', name: 'מפלצת גלגלים "גוליית"', cat: 'pickup', kind: 'car', seats: 2, mass: 4500, power: 900, vmax: 32, drive: 'awd', mu: 1.08, gears: 3, com: 1.0, colors: ['#1B3FA0', '#15181C', '#5FA02C', '#6A34C4', '#C8262B', '#E06A1A'],
    d: { L: 5.3, W: 3.1, H: 3.05, wb: 3.25, of: 1.0, hood: 1.5, ws: 0.56, roof: 0.86, rw: 0.1, trunk: 2.28, nose: 2.28, belt: 2.42, tail: 2.4, gc: 0.9, wd: 1.64, floor: 2.0 }, tyre: 0.7,
    doors: [[2.42, 3.4, 1.6, 3.0]],
    ds: {
      zf: 0.06, pf: 5, zr: 0.03, pr: 8, fl: 1, hl: 'rect', gr: 'big', tl: 'vert', doors: 2, tumble: 0.1, rim: 'monster', feat: ['bed'],
      nu: {
        y0: 1.56, zf: 0.34, pf: 3.4, zr: 0.1, pr: 7, liftF: 0, liftR: 0, tuck: 0.05, waist: 0.01, side: { lo: [0.3, 0.3], hi: [0.8, 0.8], a: 0.02, haunch: 0 }, rC: 0.07, bow: 0.08, ridge: 0.3, sill: 0.7,
        rE: 0.08, rake: 0.02, crown: [0.03, 0.02, 0.01], wid: [[0, 0.68], [5.3, 0.68]],
        top: [[0, 2.24], [0.12, 2.32], [0.6, 2.4], [1.5, 2.48, 1], [2.06, 2.97], [2.4, 3.02], [2.92, 2.98, 1], [3.02, 2.46, 1], [5.3, 2.44]],
        sh: [[0, 2.22], [0.6, 2.34], [1.5, 2.42], [3.02, 2.42], [5.3, 2.4]],
      },
      face: { g: { w: 0.2, y: [0.7, 0.92], pts: [[0, 0.86], [1, 1]], frame: 'chrome', fill: 'mesh' }, plate: 0.53 }, back: {},
      lamp: { ht: 2.12, hh: 0.15, hx0: 0.7, hx1: 0.98, tt: 2.32, th: 0.46, tx0: 0.86 },
    },
  },
};

// ---- עזרים ----
const lerp = (a, b, t) => a + (b - a) * t, SX = [-1, 1];
/** פס ברוחב w לאורך קו שבור P ([[a, b], …]) על משטח at(a, b) → [x, y, z]; k — חלוקות לכל קטע */
function band(h, m, at, P, w, off, want, k = 1, uvf = null) {
  const n = P.length - 1, N = P.map((p, i) => {
    const d = (q, r) => { const x = r[0] - q[0], y = r[1] - q[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }, a = i ? d(P[i - 1], p) : d(p, P[1]), b = i < n ? d(p, P[i + 1]) : a;
    const c = Math.max(0.45, Math.sqrt((1 + a[0] * b[0] + a[1] * b[1]) / 2)), x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [-y / l / c, x / l / c];
  });
  h.put(m, (u, v) => { const t = u * n, i = Math.min(n - 1, Math.floor(t + 1e-6)), f = t - i, q = (v - 0.5) * w; return at(lerp(P[i][0], P[i + 1][0], f) + lerp(N[i][0], N[i + 1][0], f) * q, lerp(P[i][1], P[i + 1][1], f) + lerp(N[i][1], N[i + 1][1], f) * q); }, n * k, 1, off, want, uvf);
}
/** צינור ישר / שבור */
const tube = (h, m, P, r, seg = 7) => h.sweep(m, P, P.map(() => r), { seg, cap0: 'flat', cap1: 'flat', ref: Math.abs(P[0][0] - P[P.length - 1][0]) > 0.6 * Math.hypot(P[0][1] - P[P.length - 1][1], P[0][2] - P[P.length - 1][2]) ? [0, 1, 0] : [1, 0, 0] });

function celest(h) {
  const { S, F, R, SD, T, z, L, FW, RW, UP, lod } = h, near = !lod;
  // המגן: מסגרת אור סביב הלוח השחור
  const G = h.LP.grille, gx = (v) => G.w * (v < 0.3 ? lerp(0.6, 0.84, v / 0.3) : v < 0.78 ? lerp(0.84, 1, (v - 0.3) / 0.48) : lerp(1, 0.93, (v - 0.78) / 0.22));
  const E = [[0, G.y0], ...[0, 0.3, 0.78, 1].map((v) => [gx(v), lerp(G.y0, G.y1, v)]), [0, G.y1]];
  for (const sx of SX) {
    const f = (x, y) => F(sx * x, y), r = (x, y) => R(sx * x, y), sd = (d, y) => SD(d, y, sx);
    if (lod < 2) band(h, 'drl', f, E, 0.014, lod ? 0.036 : 0.02, FW, near ? 3 : 1);
    // פנסים: שני להבים אנכיים בפינה, ופס דק מתחת למכסה
    const V = [[0.8, 0.3], [0.835, 0.5], [0.85, 0.735]], V2 = [[0.745, 0.34], [0.775, 0.5], [0.79, 0.66]];
    if (near) { band(h, 'gloss', f, V.map((p) => [p[0], p[1]]), 0.055, 0.005, FW, 3); band(h, 'gloss', f, V2, 0.05, 0.005, FW, 3); }
    band(h, 'head', f, V, 0.036, lod ? 0.03 : 0.011, FW, near ? 4 : 1); band(h, 'drl', f, V2, 0.018, lod ? 0.03 : 0.011, FW, near ? 4 : 1);
    band(h, 'drl', f, [[0.6, 0.752], [0.72, 0.752], [0.8, 0.765]], 0.016, lod ? 0.028 : 0.01, FW, near ? 3 : 1);
    if (near) { band(h, sx < 0 ? 'indL' : 'indR', f, [[0.79, 0.27], [0.74, 0.27]], 0.02, 0.012, FW, 2); }
    { const p = f(0.835, 0.52); h.flare([p[0], p[1], p[2] - 0.03], FW, 0.42, h.LG.head, h.LIGHT_COLORS[0]); }
    // זנב: להב אנכי בפינה, ורגל דקה פנימה למטה
    const Q = [[0.79, 0.93], [0.845, 0.76], [0.85, 0.5]], Q2 = [[0.85, 0.5], [0.6, 0.47]];
    if (near) { band(h, 'gloss', r, Q, 0.06, 0.005, RW, 4); band(h, 'gloss', r, Q2, 0.04, 0.005, RW, 4); }
    band(h, 'tailLed', r, Q, 0.036, lod ? 0.03 : 0.011, RW, near ? 5 : 1); if (lod < 2) band(h, 'tailLed', r, Q2, 0.016, lod ? 0.03 : 0.011, RW, near ? 5 : 2);
    if (near) { band(h, sx < 0 ? 'indL' : 'indR', r, [[0.75, 0.52], [0.62, 0.505]], 0.018, 0.012, RW, 3); band(h, 'rev', r, [[0.56, 0.5], [0.46, 0.49]], 0.018, 0.012, RW, 2); }
    { const p = r(0.845, 0.72); h.flare([p[0], p[1], p[2] + 0.03], RW, 0.34, h.LG.tail, h.LIGHT_COLORS[1]); }
    // החלק השני של הפנס האחורי: L על הדופן, לפני הגלגל האחורי
    if (lod < 2) { const q = S.dB - S.ra - 0.09; band(h, 'tailLed', sd, [[q - 0.34, 0.245], [q, 0.245], [q + 0.012, 0.5]], 0.016, lod ? 0.014 : 0.006, [sx, 0, 0], near ? 3 : 1); }
    if (near) {
      band(h, 'silver', sd, Array.from({ length: 13 }, (_, i) => { const d = lerp(S.k0 - 0.02, S.k3 - 0.12, i / 12); return [d, S.ySh(d) - 0.012]; }), 0.012, 0.005, [sx, 0, 0]); // פס מתכת אחד לאורך כל החלונות
      band(h, 'gloss', sd, [[S.dA + S.ra + 0.05, 0.235], [S.dB - S.ra - 0.46, 0.235]], 0.014, 0.004, [sx, 0, 0], 8);
    }
  }
  if (near) h.put('paint', (u, v) => R((u - 0.5) * 0.12, lerp(0.384, 0.432, v)), 4, 2, 0.006, RW); // קצה התחתית השחורה בקו האמצע
  if (lod === 1) h.patch(h.B.lights, (u, v) => F((u - 0.5) * 0.5, 0.29 + v * 0.11), 3, 1, 0.042, { c: [1, 1, 1], mr: [0, 0.38], g: h.LG.plateF }, FW, (u, v) => [1 - u, v]);
  // שפת הזנב: להב דק וחד
  const n = near ? 14 : 4, xm = 0.79, zT = (x) => R(x, S.topR - 0.05)[2], yT = (x, o) => T(zT(x) - o + L / 2, x)[1], y0 = [yT(0, 0.2), yT(xm, 0.2)], y1 = [yT(0, 0.05), yT(xm, 0.05)];
  const tip = (u, v) => { const q = Math.abs(u - 0.5) * 2, x = (u - 0.5) * 2 * xm, k = q * q * q, e = 1 - k * k, zz = zT(x); return [x, lerp(lerp(y0[0], y0[1], k) + 0.001, lerp(y1[0] + 0.026, y1[1] + 0.003, k), v), lerp(zz - 0.2, zz + 0.05 * e, v)]; };
  if (lod < 2) { h.put('paint', tip, n, 2, 0, UP); h.put('gloss', (u, v) => { const p = tip(u, 1); return [p[0], p[1] - v * 0.03, p[2] - v * 0.03]; }, n, 1, 0, [0, -0.5, 1]); }
}
export const PARTS = { celest };
export const RIMS = (M, FIN) => ({
  celest: { ar: 0.79, lip: 0.88, tyre: 'road', sp: { n: 11, kind: 'twin', wH: 0.022, wL: 0.036, gap: 0.05, dep: 0.13, th: 0.03, st: 1, pw: 1.6 }, face: FIN.mach, side: FIN.black, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.8, lugs: 5, hub: 0.2 },
});
