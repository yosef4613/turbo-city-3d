// r9-cars-c, קבוצה 6: ארבעה דגמים חדשים — מפלצת הגלגלים, טנדר שש־על־שש, באגי החוף והסלון החשמלי הארוך. התיאור של השדות — looks_c.js.
export const LOOKS = {};
export const NEW = {
  // סלון חשמלי ארוך ונמוך עם קו גג אחד עד הזנב (קדילאק סלסטיק)
  celest: {
    q: 'VH-LX-61', name: 'סלון־על חשמלי "שחקים"', cat: 'lux', kind: 'car', seats: 4, mass: 2900, power: 480, vmax: 70, drive: 'awd', mu: 1.22, gears: 1, ev: true, colors: ['#5E7C93', '#23262A', '#7A1F2B', '#C9CED2', '#2F4A3E', '#B08D57'],
    d: { L: 5.52, W: 2.04, H: 1.45, wb: 3.3, of: 0.95, hood: 1.8, ws: 0.95, roof: 0.62, rw: 1.75, trunk: 0.4, nose: 0.82, belt: 0.98, tail: 1.0, gc: 0.13, wd: 0.79 }, tyre: 0.29,
    ds: { tailgate: 1,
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
  // טנדר שטח עם שלושה סרנים
  sixsix: {
    q: 'VH-PK-66', name: 'טנדר שש־על־שש "לווייתן"', cat: 'pickup', kind: 'car', seats: 4, mass: 3000, power: 400, vmax: 44.5, drive: 'awd', mu: 1.04, gears: 7, tandem: 1.1, com: 0.92, colors: ['#E9E7E0', '#23262A', '#5C6B4A', '#C9B27A', '#8A2A22', '#4A5F78'],
    d: { L: 5.87, W: 2.1, H: 2.2, wb: 3.62, of: 0.8, hood: 1.33, ws: 0.26, roof: 1.98, rw: 0.08, trunk: 2.22, nose: 1.36, belt: 1.45, tail: 1.42, gc: 0.46, wd: 0.94, floor: 1.12 }, tyre: 0.32,
    doors: [[3.16, 4.17, 0.6, 2.1], [2.42, 3.13, 0.6, 2.1]],
    ds: { nofit: ['spoiler', 'roof', 'skirt', 'bumper'],
      zf: 0.04, pf: 8, zr: 0.03, pr: 9, fl: 0.6, hl: 'round', gr: 'ribs', tl: 'vert', doors: 4, tumble: 0.05, rim: 'six6', noThird: 1, feat: ['bed', 'gbits'],
      nu: {
        ax: [0.8, 3.87, 4.97], zf: 0.09, pf: 6, zr: 0.06, pr: 9, liftF: 0, liftR: 0, tuck: 0.03, waist: 0.004, less: [0, 3, 0], side: { lo: [0.3, 0.3], hi: [0.84, 0.84], a: 0.01, haunch: 0 }, rC: 0.045, bow: 0.015, ridge: 0.3, archN: 2.4, sill: 0.1,
        rE: 0.035, rake: 0.005, crown: [0.02, 0.014, 0.01], wid: [[0, 0.88], [5.87, 0.88]], bk: [[0, 0.055], [0.3, 0.043], [0.6, 0.04], [1, 0.043]], bumpR: 0.6, liner: 0.44,
        top: [[0, 1.35], [0.07, 1.405], [0.5, 1.435], [1.33, 1.465, 1], [1.59, 2.1, 1], [1.8, 2.15], [2.6, 2.17], [3.57, 2.14, 1], [3.65, 1.5, 1], [5.87, 1.47]],
        sh: [[0, 1.35], [1.33, 1.42], [1.59, 1.44], [3.57, 1.44], [3.65, 1.44], [5.87, 1.42]],
      },
      face: { g: { w: 0.235, y: [0.62, 0.89], pts: [[0, 1], [1, 1]], frame: 'gloss', fill: 'bars', bar: 'silver', n: 3, t: 0.026, logo: 0.5 }, plate: 0.39 }, back: {},
      lamp: { hc: [0.7], hr: 0.118, hy: 1.13, tt: 1.17, th: 0.24, tx0: 0.72, pr: 0.95 },
    },
  },
  // באגי חוף: גיגית פתוחה, כנפיים מעוגלות וגלגלים חשופים
  buggy: {
    q: 'VH-OF-61', name: 'באגי חוף "גלשן"', cat: 'suv', kind: 'car', seats: 2, mass: 650, power: 75, vmax: 39, drive: 'rwd', mu: 1.1, gears: 4, colors: ['#E0561A', '#1E7FB8', '#7A2FA0', '#2E9E57', '#D9A520', '#B3202A'],
    d: { L: 3.3, W: 1.75, H: 1.42, wb: 2.03, of: 0.62, hood: 0.98, ws: 0.17, roof: 0.93, rw: 0.08, trunk: 1.14, nose: 0.74, belt: 0.72, tail: 0.86, gc: 0.27, wd: 0.7 }, tyre: 0.29,
    doors: [[1.4, 2.08, 0.4, 0.8]],
    ds: { noTrunk: 1, nofit: ['spoiler', 'roof', 'skirt', 'bumper', 'exhaust'],
      zf: 0.1, pf: 2.4, zr: 0.1, pr: 2.6, fl: 0.6, hl: 'round', gr: 'none', tl: 'round', doors: 2, tumble: 0.04, rim: 'buggy', noHead: 1, noTail: 1, bare: 1, noGap: 1, feat: ['openTop'],
      nu: {
        zf: 0.38, pf: 2.2, zr: 0.4, pr: 2.6, liftF: 0.1, liftR: 0.1, tuck: 0.05, waist: 0.06, side: { lo: [0.2, 0.2], hi: [0.7, 0.7], a: -0.02, haunch: 0 }, rC: 0.07, bow: 0, ridge: 0.42, sill: 0.02,
        crown: [0.05, 0.02, 0.05], wid: [[0, 0.95], [1.1, 0.95], [2.1, 1], [3.3, 1]],
        top: [[0, 0.62], [0.12, 0.72], [0.36, 0.82], [0.7, 0.92], [0.98, 0.965, 1], [1.15, 1.32, 1], [2.05, 1.32, 1], [2.12, 0.87, 1], [2.16, 0.87, 1], [2.55, 0.945], [2.9, 0.915], [3.3, 0.8]],
        sh: [[0, 0.6], [0.2, 0.75], [0.5, 0.855], [0.7, 0.85], [0.95, 0.75], [1.2, 0.625], [1.6, 0.585], [1.95, 0.64], [2.3, 0.8], [2.6, 0.875], [2.85, 0.85], [3.3, 0.72]],
        fr: [[0, 0.36], [0.45, 0.07], [0.75, 0], [1, 0.1]], bk: [[0, 0.62], [0.45, 0.4], [0.72, 0.22], [0.85, 0.2], [1, 0.24]], bumpF: 0.75, bumpR: 0.85,
      },
      face: { g: { w: 0.002, y: [0.5, 0.52], frame: 'none', fill: 'none', logo: 0 }, plate: 0.43 }, back: { bar: 'none' }, lamp: { pr: 0.655 },
    },
  },
  // משאית מפלצת: גוף של טנדר גדול גבוה מעל צמיגי ענק, על שלדת צינורות
  monster: {
    q: 'VH-MT-61', name: 'מפלצת גלגלים "גוליית"', cat: 'pickup', kind: 'car', seats: 2, mass: 4500, power: 700, vmax: 32, drive: 'awd', mu: 1.0, gears: 3, com: 1.25, colors: ['#1B3FA0', '#15181C', '#5FA02C', '#6A34C4', '#C8262B', '#E06A1A'],
    d: { L: 5.3, W: 3.1, H: 3.2, wb: 3.25, of: 1.0, hood: 1.5, ws: 0.56, roof: 0.86, rw: 0.1, trunk: 2.28, nose: 2.412, belt: 2.566, tail: 2.544, gc: 0.9, wd: 1.64, floor: 2.1 }, tyre: 0.7,
    doors: [[2.42, 3.4, 1.66, 3.2]],
    ds: { nofit: ['spoiler', 'roof', 'skirt', 'bumper', 'exhaust'],
      zf: 0.06, pf: 5, zr: 0.03, pr: 8, fl: 1, hl: 'rect', gr: 'big', tl: 'vert', doors: 2, tumble: 0.1, rim: 'monster', noThird: 1, noHead: 1, noTail: 1, feat: ['bed'],
      nu: {
        y0: 1.62, less: [0, 2, 0], zf: 0.34, pf: 3.4, zr: 0.1, pr: 7, liftF: 0, liftR: 0, tuck: 0.05, waist: 0.01, side: { lo: [0.3, 0.3], hi: [0.8, 0.8], a: 0.02, haunch: 0 }, rC: 0.07, bow: 0.08, ridge: 0.3, sill: 0.7,
        rE: 0.08, rake: 0.02, crown: [0.03, 0.02, 0.01], wid: [[0, 0.745], [5.3, 0.745]],
        top: [[0, 2.368], [0.12, 2.456], [0.6, 2.544], [1.5, 2.632, 1], [2.06, 3.094], [2.4, 3.149], [2.92, 3.116, 1], [3.02, 2.61, 1], [5.3, 2.588]],
        sh: [[0, 2.346], [0.6, 2.478], [1.5, 2.566], [3.02, 2.566], [5.3, 2.544]],
      },
      face: { g: { w: 0.21, y: [0.7, 0.92], pts: [[0, 0.86], [1, 1]], frame: 'chrome', fill: 'mesh' }, plate: 0.53 }, back: {},
      lamp: { ht: 2.27, hh: 0.2, hx0: 0.72, hx1: 1.08, tt: 2.456, th: 0.5, tx0: 0.94, pr: 1.76 },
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
  if (lod < 2) h.onLid(() => { h.put('paint', tip, n, 2, 0, UP); if (near) h.put('paint', (u, v) => { const p = tip(u, v); return [p[0], p[1] - 0.004, p[2]]; }, 7, 1, 0, [0, -1, 0]); h.put('gloss', (u, v) => { const p = tip(u, 1); return [p[0], p[1] - v * 0.03, p[2] - v * 0.03]; }, n, 1, 0, [0, -0.5, 1]); });
}

/** פנס עבודה: בית שחור ועדשה שפונה לכיוון n (‎-1 קדימה) */
function work(h, x, y, zz, w, t, n = -1, round = 0) {
  const a = { c: h.lin('#e9eef2'), mr: [0, 0.2], g: h.LG.aux };
  if (round) h.cyl('black', x, y, zz, w / 2, w / 2, 0.09, 'z', h.lod ? 6 : 8); else h.box('black', x, y, zz, w, t, 0.08);
  const zf = zz + n * 0.047;
  if (round) { h.disc('chrome', [x, y, zf - n * 0.002], [0, 0, n], w / 2, h.lod ? 6 : 12, w * 0.42); h.disc('drl', [x, y, zf], [0, 0, n], w * 0.42, h.lod ? 6 : 12); }
  else h.patch(h.B.lights, (u, v) => [x + (u - 0.5) * w * 0.88, y + (v - 0.5) * t * 0.7, zf], 1, 1, 0.001, a, [0, 0, n]);
}

function sixsix(h) {
  const { S, F, R, SD, T, z, L, W, FW, RW, lod } = h, near = !lod, ax = S.AX, mid = (ax[1] + ax[2]) / 2, hw = (d, y) => Math.abs(SD(d, y, 1)[0]), y0 = S.gc + 0.02;
  // קשתות רחבות ושחורות מעל כל ששת הגלגלים
  for (const da of ax) for (const sx of SX) {
    const ra = S.ra + 0.004, C = lod ? [[0, 0], [0.02, 1], [0.125, 0]] : [[-0.012, -0.5], [0, 0.96], [0.03, 1], [0.075, 0.72], [0.125, 0]], xo = W / 2;
    const lim = (s) => (da === ax[0] || Math.sign(mid - da) !== s ? Math.PI * 0.03 : Math.acos(Math.min(1, (mid - ax[1]) / (ra + 0.125))) * 0.98), a0 = lim(-1), a1 = Math.PI - lim(1);
    const f = (u, v) => { const t = lerp(a0, a1, u), k = v * (C.length - 1), i = Math.min(C.length - 2, Math.floor(k + 1e-6)), q = k - i, r = ra + lerp(C[i][0], C[i + 1][0], q), o = lerp(C[i][1], C[i + 1][1], q), y = S.r + Math.sin(t) * r, d = da - Math.cos(t) * r, b = hw(d, Math.min(y, 1.3)) + 0.002; return [sx * (b + (xo - b) * o), y, z(d)]; };
    h.put({ c: h.lin('#17191b'), mr: [0, 0.6], m: 0 }, f, near ? 16 : lod === 1 ? 6 : 4, C.length - 1, 0, [sx, 0.2, 0]);
  }
  // פגוש קדמי בולט: קורה שחורה, פתחים ומגן תחתון כסוף
  const zf = F(0, 0.72)[2];
  if (near) h.cbox('trim', 0, 0.68, zf - 0.015, W * 0.93, 0.2, 0.17, 0.03); else h.box('trim', 0, 0.68, zf - 0.015, W * 0.93, 0.2, 0.17);
  if (lod) { h.box('paint', 0, 0.75, z(L - 0.05), 1.5, 0.56, 0.03); h.box('metalD', 0, 0.79, z(L + 0.02), W * 0.94, 0.17, 0.17); } // מרחוק: דלת הארגז סגורה עד למטה, ופגוש
  if (near) {
    h.cbox('silver', 0, 0.55, zf - 0.005, 0.9, 0.12, 0.13, 0.02, { rx: 0.5 });
    for (const sx of SX) { h.put('grille', (u, v) => [sx * lerp(0.42, 0.82, u), lerp(0.62, 0.74, v), zf - 0.102], 2, 1, 0, FW); { h.put('drl', (u, v) => [sx * lerp(0.44, 0.8, u), lerp(0.745, 0.757, v), zf - 0.103], 2, 1, 0, FW); tube(h, '#c23a24', [[sx * 0.33, 0.6, zf - 0.09], [sx * 0.33, 0.6, zf - 0.112]], 0.026, 8); } }
  }
  for (const sx of SX) {
    const sd = (d, y) => SD(d, y, sx), O = [sx, 0, 0];
    // פס הגנה לאורך כל הדופן — הסימן של הקופסה הזו
    const M = [[ax[0] + S.ra + 0.09, ax[1] - S.ra - 0.09], [5.61, L - 0.09], [0.1, 0.24]];
    if (lod < 2) for (const [a, b] of M) { band(h, 'trim', sd, [[a, 0.93], [b, 0.93]], 0.075, lod ? 0.018 : 0.012, O, near ? 8 : 2); if (near) band(h, 'silver', sd, [[a + 0.01, 0.93], [b - 0.01, 0.93]], 0.024, 0.017, O, 8); }
    // מדרגת צינור, ושני צינורות פליטה לפני הגלגל האחורי
    const xs = 0.98, a = ax[0] + S.ra + 0.05, b = ax[1] - S.ra - 0.08;
    if (lod < 2) h.box('trim', sx * (xs - 0.06), 0.45, z((a + b) / 2), 0.17, 0.055, b - a);
    if (near) { for (let k = 0; k < 9; k++) h.box('silver', sx * (xs - 0.05), 0.48, z(lerp(a + 0.15, b - 0.15, k / 8)), 0.1, 0.006, 0.12); for (const q of [0, 0.13]) { h.cyl('chrome', sx * 0.93, 0.375, z(b - 0.16 - q), 0.045, 0.045, 0.2, 'x', 12, true); h.cyl('black', sx * 0.92, 0.375, z(b - 0.16 - q), 0.036, 0.036, 0.19, 'x', 10); } }
  }
  // קשתות נירוסטה בארגז
  const xh = hw(4.2, 1.35) - 0.06, st = near ? 'silver' : '#9aa0a5';
  for (const d of lod === 2 ? [3.95] : [3.92, 4.5]) {
    const top = d < 4 ? 2.02 : 1.86, P = [[xh, 1.44, 0.16], [xh, top - 0.2, 0.03], [xh - 0.05, top - 0.05, 0], [xh - 0.2, top, 0]].map(([x, y, q]) => [x, y, z(d + q)]);
    h.sweep(st, [...P, ...P.slice().reverse().map(([x, y, q]) => [-x, y, q])], Array(8).fill(0.036), { seg: near ? 8 : 4, ref: [0, 0, 1] });
  }
  if (near) for (const sx of SX) tube(h, st, [[sx * xh, 1.74, z(3.97)], [sx * xh, 1.6, z(4.55)]], 0.024, near ? 7 : 4);
  if (near) { // דלת הארגז מתחת ללוחית, וחצאית כהה מתחת לפגוש
    h.put('paint', (u, v) => R((u - 0.5) * 1.36, lerp(0.86, 0.925, v)), 6, 1, 0.003, RW); h.cbox('trim', 0, 0.56, z(L - 0.1), W * 0.8, 0.2, 0.1, 0.03);
    
  }
  // פס פנסים על הגג, עם תושבת
  const dg = S.k1 + 0.2, yg = T(dg, 0)[1] + 0.075;
  if (lod) work(h, 0, yg, z(dg), 1.26, 0.1); else { for (let k = 0; k < 6; k++) work(h, (k - 2.5) * 0.212, yg, z(dg), 0.2, 0.095); for (const sx of SX) h.box('black', sx * 0.56, yg - 0.065, z(dg + 0.01), 0.05, 0.08, 0.06); }
  if (lod < 2) h.put('tailLed', (u, v) => [(u - 0.5) * 0.5, 2.075 + v * 0.03, z(S.k2 + 0.03)], 1, 1, 0.012, RW); // פנס בלימה שלישי בראש הקיר האחורי
  // שלדה: שלושה סרנים, קורות וגל הינע
  if (near) {
    for (const da of ax) { h.cyl('metalD', 0, S.r, z(da), 0.06, 0.06, 1.3, 'x', 10); h.ellipsoid('metalD', [0.12, S.r, z(da)], 0.17, 0.15, 0.17, [0, 0, 0], 10, 6); }
    tube(h, 'steel', [[0.1, 0.5, z(ax[0] + 0.1)], [0.1, 0.47, z(ax[2])]], 0.035, 8);
  }
}

const CAGE = '#f2b21a', FIRE = ['#f2590c', '#ffc21f'];
/** להבות: לשונות מחודדות שיוצאות מהחרטום לאחור. at(d, y) → נקודה; Q — [התחלה, סוף, גובה, עלייה, חצי עובי, גל] */
function flames(h, at, Q, want, near) {
  for (const [k, col] of FIRE.entries()) for (const [i, [d0, d1, y, up, w, a]] of Q.entries()) {
    const s = k ? 0.5 : 1, b = k ? d0 + (d1 - d0) * 0.06 : d0, e = lerp(d0, d1, k ? 0.8 : 1);
    const f = (u, v) => { const t = (lerp(b, e, u) - d0) / (d1 - d0), W0 = Math.max(0.004, w * s * Math.pow(1 - u, 0.75) * (1 + 0.35 * Math.sin(u * 5.5 + i)) * (k || d0 > 0.4 ? Math.min(1, 0.25 + u * 5) : lerp(1.5, 1, Math.min(1, u * 5)))); return at(lerp(b, e, u), y + up * t + a * Math.sin(t * 6.3 + i * 1.7) * t + (v - 0.5) * 2 * W0); };
    h.put({ c: h.lin(col), mr: [0, 0.25], m: 0 }, f, near ? 12 : 4, near ? 2 : 1, near ? 0.004 + k * 0.006 : 0.012 + k * 0.01, want);
  }
}
/** בולם עם קפיץ בין שתי נקודות */
function coilover(h, a, b, near) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), at = (t) => [0, 1, 2].map((i) => lerp(a[i], b[i], t)), ax = [0, 1, 2].map((i) => (b[i] - a[i]) / L);
  tube(h, near ? 'chrome' : '#c9ced3', [a, at(0.5)], 0.028, near ? 6 : 3); tube(h, '#1a1c1f', [at(0.48), b], 0.052, near ? 8 : 4);
  if (!near) return;
  const u = [1 - ax[0] * ax[0], -ax[0] * ax[1], -ax[0] * ax[2]], l = Math.hypot(...u), U = u.map((x) => x / l), V = [ax[1] * U[2] - ax[2] * U[1], ax[2] * U[0] - ax[0] * U[2], ax[0] * U[1] - ax[1] * U[0]], n = 28, P = [];
  for (let k = 0; k <= n; k++) { const t = (k / n) * 5.2 * Math.PI * 2, p = at(0.1 + 0.68 * (k / n)); P.push([0, 1, 2].map((i) => p[i] + (U[i] * Math.cos(t) + V[i] * Math.sin(t)) * 0.078)); }
  h.sweep('#d3202a', P, P.map(() => 0.013), { seg: 4 });
  for (const t of [0.09, 0.79]) { const p = at(t); tube(h, 'silver', [p, p.map((x, i) => x + ax[i] * 0.02)], 0.096, 10); }
}

function monster(h) {
  const { S, F, R, SD, T, z, L, FW, RW, UP, lod } = h, near = !lod, far = lod === 2, ax = S.AX, r = S.r, sg = near ? 5 : 4;
  const pipe = (P, q = 0.042, m = CAGE) => tube(h, m, P.map(([x, y, d]) => [x, y, z(d)]), q, q < 0.036 ? 4 : sg); // צינור דק — ארבע צלעות (תקרת המשולשים של trunk.mjs)
  // סרנים, תיבות הילוכים וגל הינע
  for (const da of ax) { h.cyl('metalD', 0, r, z(da), 0.1, 0.1, 1.74, 'x', near ? 12 : 5); if (!far) { h.ellipsoid('metalD', [0, r, z(da)], 0.26, 0.24, 0.27, [0, 0, 0], near ? 8 : 6, near ? 5 : 4); } if (near) { h.cyl('steel', 0, r, z(da + (da < 2 ? -0.26 : 0.26)), 0.14, 0.14, 0.05, 'z', 10); for (const sx of SX) h.cyl('steel', sx * 0.8, r, z(da), 0.17, 0.17, 0.08, 'x', 10); } }
  tube(h, near ? 'steel' : '#8d9499', [[0, 0.86, z(ax[0] + 0.2)], [0, 1.08, z(2.15)], [0, 1.08, z(2.95)], [0, 0.86, z(ax[1] - 0.2)]], 0.05, sg);
  if (!far) h.box('black', 0, 1.2, z(2.5), 0.46, 0.34, 0.8);
  // שלדת צינורות: קורה תחתונה ועליונה בכל צד, עמודים ואלכסונים
  const D = [0.35, 1.0, 1.75, 2.62, 3.5, 4.25, 4.95], lo = (d) => (d < 0.5 || d > 4.8 ? 1.3 : 1.06), xl = 0.4, xu = 0.55, yu = 1.59, Y = (y) => 1.62 + (y - 1.56) * 1.1; // Y — גבהי המרכב: התא גדול ב-10% מהמידות המקוריות
  for (const sx of SX) {
    pipe([[sx * xl, 1.34, 0.12], [sx * xl, 1.06, 0.6], [sx * xl, 1.06, 4.7], [sx * xl, 1.34, 5.18]], 0.05);
    if (!far) pipe([[sx * xu, yu, 0.12], [sx * xu, yu, 5.18]], 0.045);
    if (near) for (let k = 0; k < D.length; k++) { pipe([[sx * xl, lo(D[k]), D[k]], [sx * xu, yu, D[k]]], 0.034); if (k) pipe(k % 2 ? [[sx * xl, lo(D[k - 1]), D[k - 1]], [sx * xu, yu, D[k]]] : [[sx * xu, yu, D[k - 1]], [sx * xl, lo(D[k]), D[k]]], 0.028); }
    else if (!far) for (const [a, b] of [[1.0, 1.75], [2.62, 1.75], [2.62, 3.5], [4.25, 3.5]]) pipe([[sx * xl, 1.06, a], [sx * xu, yu, b]], 0.036);
    // זרועות מתלה ובולמים: ארבעה בכל צד
    for (const da of ax) for (const q of [-1, 1]) {
      const m = da < 2 ? 1 : -1;
      if (q > 0 && !far) pipe([[sx * 0.52, r - 0.12, da + m * 0.06], [sx * 0.32, 1.0, da + m * 1.2]], 0.04, near ? 'silver' : '#aab0b6');
      if (!far || q === m) coilover(h, [sx * 0.6, r + 0.08, z(da + q * 0.12)], [sx * 0.46, 1.68, z(da + q * 0.46)], near);
    }
  }
  if (near) for (const d of D) for (const [x, y] of d === 1.75 || d === 3.5 ? [[xl, lo(d)], [xu, yu]] : [[xu, yu]]) pipe([[-x, y, d], [x, y, d]], 0.032);
  // פגושי צינור
  for (const [d, e] of far ? [] : [[0.12, 0.02], [5.18, 5.28]]) { pipe([[-0.92, 1.68, d], [-0.86, 1.4, e], [0.86, 1.4, e], [0.92, 1.68, d]], 0.05); if (near) for (const sx of SX) pipe([[sx * 0.3, 1.4, e], [sx * 0.3, 1.66, d]], 0.035); }
  if (!far) h.box('silver', 0, 1.24, z(0.2), 0.8, 0.3, 0.02, 0, 0.75);
  // מגדש ופתח אוויר דרך מכסה המנוע, וצינורות פליטה גלויים בשני הצדדים
  const yh = T(0.95, 0)[1];
  h.box(near ? 'chrome' : '#c3c9ce', 0, yh + 0.06, z(0.98), 0.4, 0.16, 0.52); if (near) for (let k = 0; k < 7; k++) h.box('metalD', 0, yh + 0.06, z(0.76 + k * 0.073), 0.43, 0.17, 0.018);
  if (!far) { h.box('#c8262b', 0, yh + 0.21, z(0.94), 0.36, 0.15, 0.36); h.box('black', 0, yh + 0.215, z(0.755), 0.31, 0.1, 0.012); if (near) for (const x of [-0.1, 0, 0.1]) h.cyl('chrome', x, yh + 0.215, z(0.747), 0.036, 0.036, 0.01, 'z', 12); }
  if (near) h.cyl('steel', 0, yh + 0.02, z(0.68), 0.12, 0.12, 0.05, 'z', 16);
  for (const sx of SX) for (let k = 0; k < (near ? 4 : far ? 0 : 2); k++) {
    const d = 0.74 + k * (near ? 0.17 : 0.34), x0 = Math.abs(SD(d, 2.24, 1)[0]) - 0.03, P = [[sx * x0, 2.22, d], [sx * (x0 + 0.1), 2.22, d + 0.02], [sx * (x0 + 0.17), 2.32, d + 0.08], [sx * (x0 + 0.2), 2.64, d + 0.2]];
    pipe(P, 0.042, near ? 'chrome' : '#c9ced3');
    if (near) { h.put('gloss', (u, v) => SD(d + (u - 0.5) * 0.13, 2.22 + (v - 0.5) * 0.14, sx), 1, 1, 0.006, [sx, 0, 0]); h.disc('black', [P[3][0], P[3][1] + 0.002, z(P[3][2] + 0.001)], [0, 0.93, 0.37], 0.036, 8); }
  }
  // להבות על הדפנות ועל מכסה המנוע
  if (!far) {
    for (const sx of SX) flames(h, (d, y) => SD(d, Y(y), sx), near ? [[0.24, 1.9, 2.22, 0.07, 0.05, 0.03], [0.24, 2.75, 2.09, 0.09, 0.07, 0.05], [0.24, 2.2, 1.95, 0.02, 0.06, -0.05], [0.24, 3.5, 1.82, 0.1, 0.065, 0.06], [1.35, 2.7, 1.74, 0.0, 0.055, 0.03], [2.5, 3.9, 2.18, 0.05, 0.045, 0.05], [2.9, 4.5, 1.98, 0.0, 0.05, -0.05]] : [[0.24, 2.75, 2.1, 0.08, 0.11, 0.05], [0.24, 3.5, 1.84, 0.09, 0.1, 0.06]], [sx, 0, 0], near);
    if (near) for (const sx of SX) flames(h, (d, x) => T(d, sx * x), [[0.2, 1.4, 0.76, -0.02, 0.06, 0.03], [0.17, 1.2, 0.58, 0.02, 0.06, -0.04], [0.15, 0.72, 0.42, 0.0, 0.055, 0.02]], UP, true);
  }
  // כלוב: קשת מאחורי התא ותמוכות אל סוף הארגז
  const xh = Math.abs(SD(3.3, Y(2.38), 1)[0]) - 0.1, yt = Y(2.96);
  pipe([[-xh, Y(2.3), 3.2], [-xh + 0.03, yt - 0.16, 3.2], [-xh + 0.16, yt, 3.2], [xh - 0.16, yt, 3.2], [xh - 0.03, yt - 0.16, 3.2], [xh, Y(2.3), 3.2]], 0.05);
  for (const sx of SX) { pipe([[sx * (xh - 0.06), yt - 0.06, 3.2], [sx * xh, Y(2.4), 4.55]], 0.045); if (near) { pipe([[sx * xh, Y(2.42), 3.2], [-sx * (xh - 0.12), yt - 0.04, 3.2]], 0.03); pipe([[sx * (xh - 0.04), Y(2.7), 3.8], [sx * xh, Y(2.4), 3.3]], 0.03); } }
  // חמישה פנסים עגולים על הגג
  const dg = S.k1 + 0.16, yg = T(dg, 0)[1];
  if (!far) { pipe([[-0.62, yg + 0.03, dg + 0.06], [0.62, yg + 0.03, dg + 0.06]], 0.025, 'black'); for (let k = 0; k < 5; k++) work(h, (k - 2) * 0.27, yg + 0.12, z(dg), 0.2, 0.2, -1, 1); } else h.box('black', 0, yg + 0.1, z(dg), 1.25, 0.16, 0.08);
  if (h.ex) for (const sx of SX) h.ex([sx * 1.36, 2.65, z(1.1), 1]);
  // פנסים קדמיים: בית כהה שקוע בקו הפח, שני מקרנים עגולים ופס יום למעלה ובצד החיצוני
  const f4 = (P, m, sx, x0, x1, y0, y1, o, nu = 2, n = FW) => h.put(m, (u, v) => P(sx * lerp(x0, x1, u), lerp(y0, y1, v)), near ? nu : 1, 1, near ? o : o + 0.02, n);
  for (const sx of SX) {
    f4(F, '#090a0b', sx, 0.7, 1.09, 2.14, 2.36, 0.004, 4);
    if (near) { f4(F, 'chrome', sx, 0.695, 1.095, 2.128, 2.14, 0.008, 4); f4(F, 'chrome', sx, 0.695, 1.095, 2.36, 2.372, 0.008, 4); f4(F, 'chrome', sx, 0.688, 0.7, 2.128, 2.372, 0.008, 1); f4(F, sx < 0 ? 'indL' : 'indR', sx, 1.03, 1.075, 2.155, 2.3, 0.008, 1); }
    f4(F, 'drl', sx, 0.715, 1.075, 2.327, 2.35, 0.01, 4);
    for (const x of near ? [0.785, 0.935] : []) { const p = F(sx * x, 2.232); h.disc('silver', [p[0], p[1], p[2] - 0.008], FW, 0.07, 16); h.disc('head', [p[0], p[1], p[2] - 0.012], FW, 0.053, 14); }
    if (!near && !far) f4(F, 'head', sx, 0.72, 1.02, 2.17, 2.3, 0.006);
    { const p = F(sx * 0.86, 2.23); h.flare([p[0], p[1], p[2] - 0.03], FW, 0.44, h.LG.head, h.LIGHT_COLORS[0]); }
    // אחור: פנס אנכי שקוע במסגרת כהה — בלם, איתות ורוורס
    f4(R, '#0a0607', sx, 0.93, 1.1, 1.98, 2.5, 0.004, 2, RW); f4(R, 'tail', sx, 0.945, 1.085, 2.24, 2.485, 0.009, 2, RW);
    if (near) { f4(R, 'tailLed', sx, 0.96, 1.07, 2.35, 2.375, 0.013, 2, RW); f4(R, sx < 0 ? 'indL' : 'indR', sx, 0.945, 1.085, 2.125, 2.225, 0.009, 2, RW); f4(R, 'rev', sx, 0.945, 1.085, 1.995, 2.11, 0.009, 2, RW); }
    { const p = R(sx * 1.01, 2.36); h.flare([p[0], p[1], p[2] + 0.03], RW, 0.34, h.LG.tail, h.LIGHT_COLORS[1]); }
  }
  // דלת הארגז: חריצי דלת, שני שקעים מוטבעים, ידית ופס פלדה לאורך השפה
  if (near) {
    const bar = (m, x0, x1, y0, y1, o, nu, push) => h.put(m, (u, v) => { const p = R(lerp(x0, x1, u), lerp(y0, y1, v)); return push ? [p[0], p[1], p[2] + lerp(push[0], push[1], v)] : p; }, nu, 1, o, RW);
    for (const sx of SX) { bar('#050608', sx * 0.885, sx * 0.895, 1.92, 2.52, 0.004, 1); bar('#05060a', sx * 0.17, sx * 0.83, 2.03, 2.04, 0.004, 4); bar('paint', sx * 0.17, sx * 0.83, 2.04, 2.07, 0.003, 4, [0, 0.016]); bar('paint', sx * 0.17, sx * 0.83, 2.07, 2.34, 0.003, 4, [0.016, 0.016]); bar('paint', sx * 0.17, sx * 0.83, 2.34, 2.37, 0.003, 4, [0.016, 0]); }
    bar('#050608', -0.89, 0.89, 1.915, 1.925, 0.004, 8); bar('steel', -0.88, 0.88, 2.47, 2.505, 0.006, 8); bar('black', -0.11, 0.11, 2.2, 2.31, 0.005, 2); h.box('chrome', 0, 2.262, R(0, 2.262)[2] + 0.022, 0.17, 0.034, 0.02); bar('tailLed', -0.3, 0.3, 2.4, 2.425, 0.007, 4);
  }
  void L;
}

function buggy(h) {
  const { S, F, R, SD, T, z, L, FW, RW, lod } = h, near = !lod, far = lod === 2, [d1, d2] = S.AX, r = S.r, sg = near ? 8 : 4, CH = near ? 'chrome' : '#c9ced3', ST = near ? 'steel' : '#8d9499';
  const pipe = (P, q, m = CH) => h.sweep(m, P.map(([x, y, d]) => [x, y, z(d)]), P.map((_, i) => (Array.isArray(q) ? q[i] : q)), { seg: sg, cap0: 'flat', cap1: 'flat', ref: [0.3, 0.2, 0.93] });
  // עיניים: פנסים עגולים על עמודים מעל המכסה
  for (const sx of SX) {
    const d = 0.3, x = sx * 0.43, y0 = T(d, x)[1], y = y0 + 0.125, q = 0.1, zf = z(d) - 0.05;
    if (!far) pipe([[x, y0 - 0.02, d + 0.03], [x, y - 0.05, d + 0.03]], 0.022);
    h.ellipsoid(CH, [x, y, zf + 0.005], q, q, 0.13, [0, 0, 0], near ? 16 : 6, near ? 5 : 3, [0, Math.PI]);
    h.disc(CH, [x, y, zf - 0.004], FW, q * 1.06, near ? 20 : 6, q * 0.86); if (near) { h.disc('housing', [x, y, zf - 0.001], FW, q * 0.9, 18, 0); h.disc('drl', [x, y, zf - 0.003], FW, q * 0.84, 18, q * 0.7); }
    h.disc(near ? 'head' : 'drl', [x, y, zf - 0.003], FW, q * (near ? 0.56 : 0.86), near ? 14 : 6);
    h.flare([x, y, zf - 0.03], FW, 0.42, h.LG.head, h.LIGHT_COLORS[0]);
    if (!far) { const p = F(sx * 0.62, 0.66); h.disc(sx < 0 ? 'indL' : 'indR', [p[0], p[1], p[2] - 0.022], FW, 0.034, near ? 12 : 5); if (near) h.cyl('black', p[0], p[1], p[2] - 0.004, 0.04, 0.04, 0.034, 'z', 12); }
    // זנב: שני פנסים עגולים בכל כנף
    for (const [xx, yy, rr, m] of [[0.62, 0.72, 0.05, 'tail'], [0.5, 0.72, 0.034, sx < 0 ? 'indL' : 'indR'], [0.42, 0.72, 0.022, 'rev']].slice(0, near ? 3 : 1)) { const p = R(sx * xx, yy), k = far ? 0.07 : 0; if (near) h.cyl('chrome', p[0], p[1], p[2] + 0.004, rr * 1.2, rr * 1.2, 0.04, 'z', 14); h.disc(m, [p[0], p[1], p[2] + 0.027], RW, rr + k * 0.3, near ? 14 : 5); if (m === 'tail') h.flare([p[0], p[1], p[2] + 0.05], RW, 0.3, h.LG.tail, h.LIGHT_COLORS[1]); }
  }
  // מסגרת השמשה: צינור כרום מסביב, וזכוכית שנראית גם מאחור
  const e0 = S.section(S.k0 + 0.01).pts, e1 = S.section(S.k1 - 0.003).pts, xb = e0[18][0] + 0.02, yb = e0[18][1] - 0.05, xt = e1[18][0] + 0.03, yt = e1[25][1] + 0.01;
  pipe([[-xb, yb, S.k0 + 0.01], [-xt, yt - 0.05, S.k1 - 0.01], [-xt + 0.05, yt, S.k1], [xt - 0.05, yt, S.k1], [xt, yt - 0.05, S.k1 - 0.01], [xb, yb, S.k0 + 0.01]], 0.018);
  if (!far) for (const sx of SX) { const m = [sx * (xb + 0.17), lerp(yb, yt, 0.42), S.k0 + 0.1]; pipe([[sx * lerp(xb, xt, 0.3), lerp(yb, yt, 0.3), lerp(S.k0, S.k1, 0.3)], [m[0], m[1] - 0.02, m[2]]], 0.01); h.ellipsoid(CH, [m[0], m[1], z(m[2])], 0.062, 0.062, 0.05, [0, Math.PI, 0], near ? 14 : 6, near ? 5 : 3, [0, Math.PI]); if (near) h.disc('mirror', [m[0], m[1], z(m[2]) + 0.002], RW, 0.058, 14); } // מראות עגולות על המסגרת
  if (lod) { // מרחוק אין תא נוסעים בקוד — רצפה, מושבים ודופן אחורית
    h.box('#17191c', 0, 0.36, z(1.6), 1.3, 0.04, 1.2); h.box('#17191c', 0, 0.58, z(2.14), 1.35, 0.46, 0.04); h.box('#17191c', 0, 0.74, z(1.14), 1.2, 0.16, 0.1);
    for (const sx of SX) { h.box('#2b3340', sx * 0.385, 0.76, z(1.93), 0.46, 0.7, 0.12, 0, 0.25); if (!far) h.box('#2b3340', sx * 0.385, 0.46, z(1.68), 0.46, 0.16, 0.48); }
    if (!far) h.patch(h.B.lights, (u, v) => [(u - 0.5) * 0.5, 0.66 + v * 0.11, R(0, 0.7)[2]], 1, 1, 0.02, { c: [1, 1, 1], mr: [0, 0.38], g: h.LG.plateR }, RW, (u, v) => [u, v]);
  }
  // קשת גלגול עם תמוכות
  const db = 2.08, xr = 0.6, top = 1.4;
  pipe([[-xr, 0.6, db], [-xr, top - 0.14, db], [-xr + 0.13, top, db], [xr - 0.13, top, db], [xr, top - 0.14, db], [xr, 0.6, db]], 0.03);
  if (!far) for (const sx of SX) pipe([[sx * (xr - 0.02), top - 0.1, db], [sx * 0.52, T(2.72, 0.52)[1] - 0.02, 2.72]], 0.024);
  // מנוע שטוח גלוי מאחור: בלוק, מפוח, גלילים, רצועה וצינורות פליטה
  h.box(ST, 0, 0.45, z(2.95), 0.36, 0.26, 0.5);
  if (!far) {
    h.box('black', 0, 0.62, z(2.92), 0.62, 0.22, 0.17); for (const sx of SX) h.box(near ? 'silver' : '#aab0b6', sx * 0.33, 0.43, z(2.95), 0.26, 0.15, 0.36);
    h.cyl(near ? 'silver' : '#aab0b6', 0, 0.6, z(3.03), 0.1, 0.1, 0.09, 'z', near ? 16 : 6); h.cyl('black', 0, 0.42, z(3.22), 0.085, 0.085, 0.03, 'z', near ? 16 : 6);
  }
  if (near) {
    for (const sx of SX) { for (let k = 0; k < 8; k++) h.box('metalD', sx * (0.235 + k * 0.028), 0.43, z(2.95), 0.008, 0.19, 0.39); for (const d of [2.86, 3.04]) h.box('chrome', sx * 0.47, 0.43, z(d), 0.05, 0.11, 0.13); }
    h.cyl('chrome', 0, 0.6, z(3.08), 0.05, 0.05, 0.02, 'z', 14); h.disc('steel', [0, 0.42, z(3.237)], RW, 0.05, 12); h.box('black', 0, 0.51, z(3.215), 0.02, 0.2, 0.02);
  }
  for (const sx of SX) {
    if (!far) for (const d of near ? [2.86, 3.04] : [2.95]) pipe([[sx * 0.4, 0.36, d], [sx * 0.42, 0.27, d + 0.03], [sx * 0.36, 0.25, 3.12], [sx * 0.2, 0.29, 3.25]], 0.024);
    pipe([[sx * 0.2, 0.28, 3.2], [sx * 0.22, 0.31, 3.27], [sx * 0.3, 0.46, 3.32], [sx * 0.42, 0.66, 3.36]], [0.026, 0.03, 0.038, 0.052]); // חרוט שעולה הצידה
    if (near) { const n = [0.5, 0.85, 0.17]; h.disc('black', [sx * 0.4215, 0.6625, z(3.361)], [sx * n[0], n[1], n[2]], 0.046, 10); }
    // קורות, זרועות ובולמים
    if (near) { pipe([[sx * 0.3, 0.33, 2.2], [sx * 0.56, 0.35, d2]], 0.04, 'black'); pipe([[sx * 0.52, 0.36, d2 + 0.05], [sx * 0.44, 0.74, d2 - 0.1]], 0.034, '#c8262b'); pipe([[sx * 0.52, 0.34, d1], [sx * 0.4, 0.72, d1 + 0.04]], 0.03, '#c8262b'); }
    // פגוש קדמי: לולאת כרום
    if (!far) pipe([[sx * 0.3, 0.42, 0.24], [sx * 0.3, 0.42, 0.03], [sx * 0.36, 0.41, 0.0], [sx * 0.52, 0.42, 0.02], [sx * 0.58, 0.47, 0.05], [sx * 0.52, 0.525, 0.03], [sx * 0.36, 0.53, 0.0], [sx * 0.3, 0.52, 0.03], [sx * 0.3, 0.5, 0.2]], 0.017);
    // פס ניקוי דק לאורך הדופן
    if (near) band(h, { c: h.lin('#f4efe2'), mr: [0, 0.3], m: 0 }, (d, y) => SD(d, y, sx), Array.from({ length: 17 }, (_, i) => { const d = lerp(1.02, 2.28, i / 16); return [d, S.ySh(d) - 0.075]; }), 0.016, 0.006, [sx, 0, 0]);
  }
  for (const [d, y] of near ? [[d1, r - 0.05], [d1, r + 0.07], [d2, r]] : [[d1, r], [d2, r]]) h.cyl('black', 0, y, z(d), 0.045, 0.045, 1.14, 'x', near ? 10 : 4);
  if (near) { h.box('black', 0, 0.35, z(0.62), 0.5, 0.2, 0.5); h.box('black', 0, 0.33, z(2.5), 0.4, 0.2, 0.5); }
  if (!far) h.box('black', 0, 0.415, z(0.2), 0.56, 0.07, 0.34); // מגן מתחת לחרטום
  if (h.ex) for (const sx of SX) h.ex([sx * 0.42, 0.66, z(3.37), 0.7]);
  void L;
}
export const PARTS = { celest, sixsix, monster, buggy };
export const RIMS = (M, FIN) => ({
  celest: { ar: 0.79, lip: 0.88, tyre: 'road', sp: { n: 11, kind: 'twin', wH: 0.022, wL: 0.036, gap: 0.05, dep: 0.13, th: 0.03, st: 1, pw: 1.6 }, face: FIN.mach, side: FIN.black, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.8, lugs: 5, hub: 0.2 },
  six6: { ar: 0.54, lip: 0.74, tyre: 'at', sp: { n: 6, kind: 'y', wH: 0.13, wL: 0.085, gap: 0.2, dep: 0.16, th: 0.045, st: 1, pw: 1 }, face: FIN.silver, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.gun, disc: 0.78, lugs: 6, hub: 0.36, lock: 16 },
  buggy: { ar: 0.56, lip: 0.6, tyre: 'at', sp: { n: 5, kind: 'single', wH: 0.32, wL: 0.36, dep: 0.2, th: 0.05, bw: 0.012, bd: 0.012, st: 1, pw: 1 }, face: FIN.chrome, side: FIN.graphD, bev: FIN.mach, lipF: FIN.chrome, cap: FIN.chrome, ring: FIN.mach, disc: 0.6, lugs: 5, hub: 0.46 },
  // צמיג ענק: גושי שברון גבוהים מאמצע הסוליה אל הכתף, וטבור פלנטרי בולט
  monster: {
    ar: 0.5, lip: 0.62, tyre: 'at', rk: 0.945, sp: { n: 8, kind: 'single', wH: 0.12, wL: 0.15, dep: 0.34, th: 0.06, st: 1, pw: 0.8 }, face: FIN.chrome, side: FIN.graphD, lipF: FIN.chrome, cap: FIN.black, ring: FIN.mach, disc: 0.7, lugs: 6, hub: 0.44, lock: 20,
    add: (B, k) => {
      const { r, r1, rimR, h, xl, lv, quadF, P3, sh, RUB, lathe } = k, xh = xl - rimR * 0.34, Y = M('#f2b21a', 0.1, 0.35);
      lathe(B, [[rimR * 0.36, xh], [rimR * 0.36, xh + 0.11], [rimR * 0.26, xh + 0.15], [0, xh + 0.155]], lv ? 6 : 14, [sh(Y, 0.7), Y, FIN.gunD], new Set([1, 2]));
      if (lv) return;
      const n = 17, w = 0.105, top = sh(RUB.lug, 1.15), side = sh(RUB.lug, 0.45), end = sh(RUB.lug, 0.9);
      for (let i = 0; i < n * 2; i++) {
        const s = i % 2 ? 1 : -1, a = (i / (n * 2)) * Math.PI * 2, X = [0.03 * h, 0.55 * h, 0.99 * h], G = [0, 0.13, 0.17], q = (j, g, rr) => P3(s * X[j], rr, a + G[j] + g * w * (j ? 1 : 0.7)), mid = P3(0, 1, a + 0.1);
        for (let j = 0; j < 2; j++) {
          const R1 = [r1, r1, r1 - 0.03], R0 = r - 0.01;
          quadF(B, [q(j, -1, R1[j]), q(j, 1, R1[j]), q(j + 1, 1, R1[j + 1]), q(j + 1, -1, R1[j + 1])], top, mid);
          for (const g of [-1, 1]) { const m = P3(0, g, a + 0.1 + Math.PI / 2); quadF(B, [q(j, g, R1[j]), q(j + 1, g, R1[j + 1]), q(j + 1, g, R0), q(j, g, R0)], side, m); }
        }
        quadF(B, [q(2, -1, r1 - 0.03), q(2, 1, r1 - 0.03), q(2, 1, r1 - 0.16), q(2, -1, r1 - 0.16)], end, [s, 0, 0]);
      }
    },
  },
});
