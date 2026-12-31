const lerp = (a, b, t) => a + (b - a) * t;
// נקודה על קו שבור (u — 0..1 לפי מספר הנקודות), ומשטח בין שני קווים: תחתון A ועליון B
const on = (P, u) => { const f = u * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), t = f - i; return [lerp(P[i][0], P[i + 1][0], t), lerp(P[i][1], P[i + 1][1], t)]; };
const span = (A, B) => (u, v) => { const a = on(A, u), b = on(B, u); return [lerp(a[0], b[0], v), lerp(a[1], b[1], v)]; };
// מלבן בפינות עגולות סביב (cx, cy): k — כמה עגול (1 עיגול)
const pill = (cx, cy, hx, hy, k = 0.5) => (u, v) => { const a = u * 2 - 1, b = v * 2 - 1; return [cx + hx * a * Math.sqrt(1 - (k * b * b) / 2), cy + hy * b * Math.sqrt(1 - (k * a * a) / 2)]; };
// תומך גג מעופף: מקצה הגג (d0) אל הכנף האחורית (d1). y(t) — גובה הרכס, x1 — מקום הרכס בסוף, th — עובי
function buttress(h, o) {
  const { S, put, z, lod, T } = h, { d0, d1, x1, y1, k = 1.35, th = 0.09, drop = 0.03 } = o, p17 = S.section(d0).pts[17], a = lod === 2 ? [p17[0], T(d0, p17[0])[1] - 0.004] : p17, nu = lod === 2 ? 2 : lod ? 3 : 9;
  for (const sx of [-1, 1]) {
    const D = (u) => lerp(d0, d1, u), rx = (u) => lerp(a[0], x1, Math.pow(u, 0.9)), ry = (u) => a[1] + (y1 - a[1]) * (1 - Math.pow(1 - u, k)), w = (u) => th * (1 - 0.55 * u);
    const foot = (u) => { const p = S.section(D(u)).pts[10]; return [p[0] - 0.012, p[1] - 0.01]; };
    const out = (u, v) => { const f = foot(u), q = Math.sin((v * Math.PI) / 2); return [sx * lerp(f[0], rx(u), 0.35 * v + 0.65 * (1 - Math.cos((v * Math.PI) / 2))), lerp(f[1], ry(u), 0.35 * v + 0.65 * q), z(D(u))]; };
    put('paint', out, nu, lod === 2 ? 1 : lod ? 2 : 5, 0.002, [sx, 0.5, 0]);
    if (lod < 2) put('paint', (u, v) => [sx * (rx(u) - v * w(u)), ry(u) - 0.012 * v, z(D(u))], nu, 1, 0.002, [0, 1, 0]);
    if (lod < 2) put('paint', (u, v) => { const x = rx(u) - w(u) - v * 0.03, y = T(D(u), x)[1]; return [sx * x, lerp(ry(u) - 0.012, Math.min(ry(u) - 0.013, y - drop), v), z(D(u))]; }, nu, 1, 0.002, [-sx, 0.3, 0]);
  }
}
// מסגרת השמשה של רכב פתוח (בלעדיה השמשה "תלויה באוויר"): להב נקי אחד בכל צד — בחוץ בחומר m, ובפנים כהה — וקורה עליונה
function frame(h, m) {
  const { S, put, z, lod, UP } = h, n = lod ? 2 : 6, dk = lod ? '#0b0c0e' : 'trim', b = S.k1 + 0.036;
  if (lod === 2) return;
  let a = S.k0 - 0.03; while (a < S.k1 - 0.3 && S.section(a + 0.05).bh < 0.012) a += 0.02; // כשהכנף גבוהה מבסיס השמשה — העמוד מתחיל רק איפה שהזכוכית עולה מעליה
  const E = (d) => { const q = S.section(Math.min(d, S.k1 - 0.012)).pts; return [q[16][0], q[16][1], q[18][0], q[18][1]]; };
  for (const sx of [-1, 1]) {
    // החתך: פינה חיצונית תחתונה, חיצונית עליונה, פנימית עליונה, פנימית תחתונה
    const C = (d) => { const [x0, y0, x1, y1] = E(d), k = (d - a) / (b - a), w = lerp(0.052, 0.034, k); return [[x0 + 0.012, y0 - w], [x0 + 0.006, y0 + 0.012], [x1 - 0.03, y1 + 0.012], [x0 - 0.045, y0 - w * 0.8]]; };
    const f = (i, k) => (u, v) => { const d = lerp(a, b, u), c = C(d); return [sx * lerp(c[i][0], c[k][0], v), lerp(c[i][1], c[k][1], v), z(d)]; };
    put(m, f(0, 1), n, 1, 0, [sx, 0.2, 0]); put(m, f(1, 2), n, 1, 0, UP); put(dk, f(3, 0), n, 1, 0, [0, -1, 0]); if (!lod) put(dk, f(2, 3), n, 1, 0, [-sx, -0.3, 0]);
  }
  // הקורה: מהחתך של ראש השמשה, עם הקימור שלה
  const d = S.k1 - 0.012, p = S.section(d).pts, P = [[p[16][0] + 0.006, p[16][1] + 0.012, 0], ...(lod ? [18, 21] : [18, 19, 20, 21, 23]).map((k) => [p[k][0], p[k][1] + 0.012, S.shiftTop(d, p[k][0])]), [0, p[25][1] + 0.012, S.shiftTop(d, 0)]];
  const X = [...P.map(([x, y, q]) => [-x, y, q]), ...P.slice(0, -1).reverse()], N = X.length - 1, at = (u, dy, dz) => { const [x, y, q] = X[Math.round(u * N)]; return [x, y + dy, z(d) + q + dz]; };
  const strip = (mm, q0, q1, want) => put(mm, (u, v) => { const U = u * N, i = Math.min(N - 1, Math.floor(U)), t = U - i, A = at(i / N, lerp(q0[0], q1[0], v), lerp(q0[1], q1[1], v)), B = at((i + 1) / N, lerp(q0[0], q1[0], v), lerp(q0[1], q1[1], v)); return [0, 1, 2].map((k) => lerp(A[k], B[k], t)); }, N, 1, 0, want);
  strip(m, [0, -0.045], [0.002, 0.05], UP); strip(m, [0.002, 0.05], [-0.032, 0.046], [0, 0, 1]); if (!lod) strip(dk, [-0.032, 0.046], [-0.022, -0.04], [0, -1, 0]);
}
// פס דק לאורך קו שבור על הפח: P — [[x, y]…], w — רוחב
const line = (P, w) => (u, v) => { const p = on(P, u), a = on(P, Math.max(0, u - 0.02)), b = on(P, Math.min(1, u + 0.02)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = (v - 0.5) * w; return [p[0] - ((b[1] - a[1]) / l) * k, p[1] + ((b[0] - a[0]) / l) * k]; };
export const LOOKS = {
  superv8: { // Ferrari 296 GTB
    t: { doors: undefined },
    d: { hood: 1.2, ws: 0.92, roof: 0.66, rw: 0.22, nose: 0.55, belt: 0.86, tail: 0.98, gc: 0.105, H: 1.19, wd: 0.695 },
    ds: { frunk: { w: [0.42, 0.55] }, lid: 1,
      feat: ['lip'], tumble: 0.27, rim: 'star5c', ex: [[0, 0.6, 0.062]], hl: 'slim', tl: 'line',
      nu: {
        rE: 0.07, rake: 0.1, zf: 0.66, pf: 2.2, zr: 0.4, pr: 2.7, liftF: 0.02, liftR: 0.07, tuck: 0.12, waist: 0.03, rC: 0.08, bow: 0.24, bowR: 0.06, ridge: 0.05, bumpF: 0.5, bumpR: 0.64, crown: [0.02, 0.022, 0.022],
        side: { lo: [0.2, 0.34], hi: [0.66, 0.74], a: 0.05, haunch: 0.06 },
        fr: [[0, 0.07], [0.25, 0.02], [0.5, 0], [0.75, 0.04], [1, 0.16]], bk: [[0, 0.2], [0.3, 0.05], [0.6, 0], [0.85, 0.02], [1, 0.05]],
        wid: [[0, 0.98], [1.14, 1], [1.7, 0.955], [2.6, 0.94], [3.3, 0.99], [3.8, 1], [4.61, 0.97]],
        less: [0, 1, 1], top: [[0, 0.48], [0.16, 0.545], [0.45, 0.61], [0.8, 0.695], [1.1, 0.775], [1.2, 0.805, 1], [1.6, 1.0], [1.95, 1.13], [2.12, 1.172], [2.36, 1.19], [2.6, 1.17], [2.8, 1.12], [3.0, 0.88], [3.45, 0.835], [3.9, 0.85], [4.35, 0.97], [4.61, 1.0]],
        sh: [[0, 0.44], [0.25, 0.55], [0.6, 0.72], [0.95, 0.835], [1.2, 0.835], [1.5, 0.8], [2.1, 0.8], [2.7, 0.83], [3.25, 0.875], [3.75, 0.875], [4.2, 0.9], [4.61, 0.93]],
      },
      face: { low: { y: [0.06, 0.4], w: [0.3, 0.26], n: 1 }, duct: { c: [[0.33, 0.1], [0.44, 0.12], [0.31, 0.36], [0.455, 0.5]] }, plate: 0.2 }, back: { bar: 'none' },
      lamp: { ht: 0.69, hh: 0.15, hx0: 0.55, hx1: 0.86, hT: [[0, 0.42], [0.25, 0.72], [0.6, 0.94], [1, 1.12]], hB: [[0, 0.2], [0.2, 0], [0.5, 0.06], [0.8, 0.45], [1, 0.98]], tt: 0.83, th: 0.05, tx0: 0.44, tx1: 0.82, tT: [[0, 0.8], [0.06, 1], [0.94, 1], [1, 0.8]], tB: [[0, 0.2], [0.06, 0], [0.94, 0], [1, 0.2]], bar: 0, pr: 0.33 },
    },
  },
  superspider: { // McLaren 750S Spider
    t: { doors: undefined },
    d: { hood: 1.12, ws: 0.94, roof: 0.52, rw: 0.22, nose: 0.46, belt: 0.8, tail: 0.9, gc: 0.1, H: 1.18, wd: 0.71 },
    ds: { frunk: { w: [0.36, 0.52] }, lid: 1,
      feat: ['openTop', 'lip'], tumble: 0.26, noHead: 1, noTail: 1, tl: 'line', rim: 'fan7c', ex: [[-0.13, 0.63, 0.055], [0.13, 0.63, 0.055]],
      nu: {
        rE: 0.06, rake: 0.1, zf: 0.62, pf: 2.3, zr: 0.34, pr: 3, liftF: 0.02, liftR: 0.08, tuck: 0.14, waist: 0.05, rC: 0.07, bow: 0.1, ridge: 0.05, bumpF: 0.45, bumpR: 0.664, crown: [0.01, 0.01, 0.01], less: [0, 0, 1],
        side: { lo: [0.18, 0.4], hi: [0.6, 0.82], a: 0.06, haunch: 0.02 },
        fr: [[0, 0.05], [0.45, 0], [0.75, 0.05], [1, 0.16]], bk: [[0, 0.2], [0.25, 0.03], [0.4, 0.01], [0.62, 0], [1, 0.03]],
        wid: [[0, 0.98], [1.08, 1], [1.8, 0.95], [2.5, 0.95], [3.4, 1], [4.57, 0.97]],
        top: [[0, 0.42], [0.12, 0.465], [0.4, 0.545], [0.8, 0.665], [1.05, 0.745], [1.12, 0.77, 1], [1.5, 0.96], [1.85, 1.115], [2.06, 1.172], [2.5, 1.16], [2.7, 1.0], [2.755, 0.89], [2.8, 0.88], [3.2, 0.855], [3.7, 0.84], [4.1, 0.86], [4.4, 0.89], [4.57, 0.9]],
        sh: [[0, 0.4], [0.2, 0.495], [0.5, 0.63], [0.85, 0.755], [1.1, 0.8], [1.5, 0.765], [2.0, 0.76], [2.5, 0.8], [3.0, 0.86], [3.5, 0.885], [3.8, 0.88], [4.2, 0.85], [4.57, 0.835]],
      },
      face: { low: { y: [0.08, 0.46], w: [0.2, 0.26], n: 1 }, duct: { c: [[0.3, 0.12], [0.45, 0.16], [0.3, 0.42], [0.45, 0.5]] }, plate: 0.26 }, back: { bar: 'none' },
      lamp: { ht: 0.62, hh: 0.16, hx0: 0.5, hx1: 0.88, tt: 0.82, th: 0.06, tx0: 0.3, tx1: 0.86, bar: 0, pr: 0.3 },
    },
  },
  gt: { // Aston Martin DB12
    t: { doors: undefined },
    d: { L: 4.8, W: 1.96, H: 1.305, hood: 1.7, ws: 0.72, roof: 0.74, rw: 1.12, nose: 0.74, belt: 0.905, tail: 0.985, wd: 0.727 },
    ds: {
      feat: ['quad'], lid: 1, tumble: 0.24, hl: 'wrap', noTail: 1, tl: 'line', rim: 'my10c', qwin: [2.69, 3.56],
      nu: {
        rE: 0.09, rake: 0.05, zf: 0.62, pf: 2.4, zr: 0.46, pr: 2.6, liftF: 0.03, liftR: 0.08, tuck: 0.13, waist: 0.045, rC: 0.09, bow: 0.16, bowR: 0.12, ridge: 0.16, bumpF: 0.4, bumpR: 0.532, crown: [0.03, 0.022, 0.022], less: [0, 3, 1],
        side: { lo: [0.22, 0.3], hi: [0.7, 0.74], a: 0.04, haunch: 0.1 },
        fr: [[0, 0.06], [0.4, 0], [0.8, 0.05], [1, 0.15]], bk: [[0, 0.1], [0.3, 0.012], [0.5, 0], [0.75, 0.014], [1, 0.07]],
        wid: [[0, 0.98], [0.9, 1], [1.8, 0.96], [2.8, 0.955], [3.7, 1], [4.8, 0.97]],
        top: [[0, 0.67], [0.15, 0.745], [0.35, 0.805], [0.7, 0.872], [1.2, 0.93], [1.62, 0.96], [1.7, 0.968, 1], [2.05, 1.145], [2.28, 1.245], [2.42, 1.282], [2.62, 1.304], [2.88, 1.29], [3.18, 1.238], [3.6, 1.115], [4.0, 1.0], [4.28, 0.94], [4.44, 0.932], [4.6, 0.958], [4.74, 1.0], [4.8, 1.012]],
        sh: [[0, 0.62], [0.25, 0.72], [0.6, 0.812], [0.9, 0.85], [1.3, 0.86], [1.7, 0.875], [2.4, 0.9], [3.0, 0.92], [3.5, 0.95], [3.8, 0.93], [4.2, 0.885], [4.45, 0.858], [4.8, 0.85]],
      },
      face: { logo: 0, duct: { c: [[0.35, 0.13], [0.405, 0.14], [0.385, 0.46], [0.42, 0.5]] }, plate: 0.13 }, back: { bar: 'none' },
      lamp: { ht: 0.735, hh: 0.135, hx0: 0.6, hx1: 0.885, hT: [[0, 0.6], [0.15, 0.86], [0.5, 1.02], [0.85, 1.12], [1, 1.02]], hB: [[0, 0.36], [0.15, 0.08], [0.5, 0], [0.85, 0.28], [1, 0.66]], tt: 0.86, th: 0.13, tx0: 0.52, tx1: 0.88, bar: 0, pr: 0.4 },
    },
  },
  cabrio: { // Mercedes CLE Cabriolet
    t: { doors: undefined },
    d: { L: 4.85, W: 1.9, H: 1.39, hood: 1.6, ws: 0.8, roof: 1.18, rw: 0.34, nose: 0.765, belt: 0.925, tail: 0.955, wd: 0.732 },
    ds: {
      feat: ['openTop', 'quad'], lid: 1, tumble: 0.2, hl: 'wrap', tl: 'line', rim: 'mul20c', qwin: 0,
      nu: {
        rE: 0.09, rake: 0.03, zf: 0.56, pf: 2.6, zr: 0.42, pr: 2.8, liftF: 0.03, liftR: 0.07, tuck: 0.12, waist: 0.045, rC: 0.08, bow: 0.06, ridge: 0.2, bumpF: 0.45, bumpR: 0.53, crown: [0.03, 0.02, 0.02], less: [0, 3, 1],
        side: { lo: [0.14, 0.36], hi: [0.74, 0.8], a: 0.055, haunch: 0.06 },
        fr: [[0, 0.05], [0.45, 0], [0.85, 0.03], [1, 0.1]], bk: [[0, 0.07], [0.3, 0.008], [0.5, 0], [0.75, 0.01], [1, 0.06]],
        wid: [[0, 0.98], [0.9, 1], [1.8, 0.97], [3.0, 0.97], [3.8, 1], [4.85, 0.97]],
        top: [[0, 0.72], [0.1, 0.78], [0.3, 0.832], [0.8, 0.905], [1.3, 0.955], [1.52, 0.972], [1.6, 0.978, 1], [2.0, 1.195], [2.28, 1.33], [2.4, 1.372], [2.9, 1.38], [3.6, 1.32], [3.8, 1.12], [3.875, 1.0], [3.92, 0.99, 1], [4.2, 0.985], [4.6, 0.972], [4.76, 0.977], [4.85, 0.967]],
        sh: [[0, 0.68], [0.2, 0.755], [0.5, 0.828], [0.92, 0.877], [1.6, 0.9], [2.6, 0.912], [3.4, 0.932], [3.8, 0.938], [4.2, 0.915], [4.6, 0.885], [4.85, 0.868]],
      },
      face: { logo: 0, low: { y: [0.07, 0.2], w: [0.34, 0.3], n: 1 }, duct: { c: [[0.355, 0.15], [0.44, 0.17], [0.415, 0.42], [0.452, 0.45]] }, plate: 0.2 }, back: { bar: 'none' },
      lamp: { ht: 0.775, hh: 0.12, hx0: 0.5, hx1: 0.88, hT: [[0, 0.72], [0.5, 0.92], [1, 1.06]], hB: [[0, 0.42], [0.3, 0.02], [0.6, 0.12], [1, 0.72]], tt: 0.87, th: 0.11, tx0: 0.42, tx1: 0.83, tT: [[0, 0.92], [0.5, 1], [1, 0.94]], tB: [[0, 0.3], [0.3, 0.06], [0.8, 0], [1, 0.2]], bar: 0, pr: 0.43 },
    },
  },
};
export const NEW = {};
export const PARTS = {
  superv8(h) {
    const { put, F, R, SD, T, FW, RW, UP, lod } = h;
    buttress(h, { d0: 2.7, d1: 3.5, x1: 0.78, y1: 0.9, th: 0.1 });
    for (const sx of [-1, 1]) {
      // הכונס שעל הירך: פתח מעוגל מאחורי החלון, ובתוכו להב דק
      const I = pill(0.5, 0.5, 0.5, 0.5, 0.75), at = (e) => (u, v) => { const [a, b] = I(u, v), y = 0.762 + (b - 0.5) * (0.2 + e); return SD(3.185 + (a - 0.5) * (0.36 + e) - (y - 0.762) * 0.5, y, sx); };
      if (!lod) put('gloss', at(0.03), 10, 4, 0.004, [sx, 0, 0]);
      put('grille', at(0), lod ? 3 : 10, lod ? 1 : 4, 0.008, [sx, 0, 0]);
      if (lod) continue;
      put('metalD', (u, v) => at(0)(0.6 + 0.035 * v + 0.1 * u * u, lerp(0.1, 0.92, u)), 6, 1, 0.012, [sx, 0, 0]);
      // הכונס שבתוך הפנס, וסף תחתון שחור
      const L = span([[0.4, 0.47], [0.5, 0.465], [0.62, 0.503], [0.74, 0.56]], [[0.44, 0.535], [0.55, 0.588], [0.605, 0.532], [0.75, 0.585]]);
      put('grille', (u, v) => { const [x, y] = L(u, v); return F(sx * x, y); }, 9, 2, 0.004, FW);
      put('gloss', (u, v) => SD(lerp(1.6, 3.34, u), lerp(0.13, 0.14 + 0.075 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.55 + 0.02 + 0.45 * u * u)), 0.5), v), sx), 10, 1, 0.006, [sx, 0, 0]);
    }
    if (lod === 2) return;
    if (lod) { put('grille', (u, v) => F((u - 0.5) * 1.1, lerp(0.15, 0.27, v)), 3, 1, 0.012, FW); put('grille', (u, v) => R((u - 0.5) * 0.18, lerp(0.53, 0.68, v)), 1, 1, 0.012, RW); }
    // האחור: סבכה כהה לכל הרוחב סביב הלוחית והפליטה, וחריץ בין הפנסים
    for (const sx of [-1, 1]) {
      const g = span([[0.3, 0.205], [0.52, 0.205], [0.74, 0.21]], [[0.3, 0.505], [0.5, 0.46], [0.68, 0.4]]);
      put('grille', (u, v) => { const [x, y] = g(u, v); return R(sx * x, y); }, lod ? 2 : 6, lod ? 1 : 4, 0.004, RW);
      if (!lod) for (const x of [0.38, 0.52]) put('gloss', (u, v) => { const p = R(sx * (x + (u - 0.5) * 0.022), lerp(0.21, 0.36, v)); return [p[0], p[1], p[2] + 0.03 * (1 - v)]; }, 1, 2, 0.004, RW);
    }
    put('grille', (u, v) => R((u - 0.5) * 0.6, lerp(0.47, 0.505, v)), lod ? 1 : 6, 1, 0.004, RW);
    put('gloss', (u, v) => R((u - 0.5) * 0.9, 0.797 + v * 0.016), lod ? 2 : 8, 1, 0.004, RW);
    if (!lod) { put('gloss', (u, v) => { const [x, y] = pill(0, 0.6, 0.105, 0.085, 0.8)(u, v); return R(x, y); }, 6, 4, 0.006, RW); }
    // מכסה המנוע השקוף: מגן שמצטמצם לאחור, עם צלעות
    const E = (e) => (u, v) => { const d = lerp(3.12 - e, 4.02 + e, v); return T(d, (u - 0.5) * 2 * (lerp(0.46, 0.27, v * v) + e)); };
    put('gloss', E(0), lod ? 2 : 8, lod ? 2 : 7, 0.006, UP);
    if (!lod) for (const q of [0.3, 0.48, 0.66]) put('metalD', (u, v) => E(0)(lerp(0.08, 0.92, u), q + v * 0.028), 6, 1, 0.01, UP);
    put('grille', (u, v) => T(4.2 + v * 0.07, (u - 0.5) * 1.1), lod ? 1 : 8, 1, 0.006, UP);
  },
  superspider(h) {
    const { put, disc, F, R, SD, T, FW, RW, UP, lod, z, L, flare, LG, LIGHT_COLORS } = h, n0 = lod === 2;
    frame(h, 'gloss');
    if (!n0) put(lod ? '#0b0c0e' : 'under', (u, v) => [(u - 0.5) * 1.42, lerp(0.8, 0.872, Math.min(1, v * 2)) - 0.03 * Math.pow(Math.abs(u * 2 - 1), 4), z(2.7 + 0.12 * Math.max(0, v * 2 - 1))], lod ? 2 : 6, 2, 0, UP); // מדף כהה מאחורי המושבים
    // שני גבנונים מאחורי המושבים, שנמסים אל המכסה; ביניהם מכסה מנוע כהה
    const d0 = 2.76, d1 = 3.98, y0 = 1.06, xc = (u) => lerp(0.4, 0.5, u), hw = (u) => lerp(0.31, 0.2, u);
    const bell = (q) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(q), 2.6)), 0.75);
    const hump = (sx) => (u, v) => { const d = lerp(d0, d1, u), q = v * 2 - 1, x = xc(u) + q * hw(u), p = T(Math.max(2.84, d), x), y = lerp(p[1] - 0.006, lerp(y0, T(d1, xc(1))[1], 1 - Math.pow(1 - u, 1.45)), bell(q)); return [sx * x, y, z(d)]; };
    for (const sx of [-1, 1]) {
      put('paint', hump(sx), n0 ? 2 : lod ? 4 : 9, n0 ? 2 : lod ? 4 : 8, 0, UP);
      // החזית של הגבנון: קשת התהפכות מעוגלת וכהה, שבולטת אל המושב
      put('gloss', (u, v) => { const a = (v * Math.PI) / 2, p = hump(sx)(0, u), c = sx * xc(0); return [c + (p[0] - c) * (0.95 + 0.05 * Math.sin(a)), lerp(0.8, p[1] + 0.001, Math.pow(Math.sin(a), 0.75)), p[2] - 0.15 * Math.cos(a)]; }, n0 ? 2 : lod ? 4 : 10, n0 ? 1 : lod ? 2 : 5, 0, [0, 0.4, -1]);
      // תעלת האוויר לאורך הכתף של הדלת, שנפתחת אל הירך
      const C = span([[1.72, 0.672], [2.2, 0.655], [2.75, 0.63], [3.12, 0.64], [3.24, 0.69]], [[1.72, 0.678], [2.2, 0.705], [2.75, 0.755], [3.12, 0.79], [3.24, 0.765]]);
      put('grille', (u, v) => { const [d, y] = C(u, v); return SD(d, y, sx); }, lod ? 4 : 12, lod ? 1 : 2, 0.008, [sx, 0, 0]);
      // ארובת העין: שקע שחור גדול, ובתוכו קו אור דק ושתי עדשות קטנות
      const E = span([[0.47, 0.4], [0.6, 0.385], [0.76, 0.44], [0.905, 0.56]], [[0.49, 0.47], [0.6, 0.565], [0.74, 0.65], [0.885, 0.69]]);
      put('grille', (u, v) => { const [x, y] = E(u, v); return F(sx * x, y); }, lod ? 3 : 9, lod ? 1 : 4, lod ? 0.02 : 0.005, FW);
      const G = line([[0.535, 0.43], [0.66, 0.445], [0.77, 0.5], [0.862, 0.6], [0.852, 0.655]], 0.013);
      put('drl', (u, v) => { const [x, y] = G(u, v); return F(sx * x, y); }, lod ? 4 : 12, 1, lod ? 0.026 : 0.012, FW);
      if (!n0) put('head', (u, v) => { const [x, y] = pill(0.7, 0.555, 0.085, 0.034, 0.9)(u, v); return F(sx * x, y); }, lod ? 1 : 6, lod ? 1 : 3, lod ? 0.026 : 0.01, FW, (u, v) => [u, v]);
      { const p = F(sx * 0.7, 0.555); flare([p[0], p[1], p[2] - 0.03], FW, 0.42, LG.head, LIGHT_COLORS[0]); }
      if (!lod) put(sx < 0 ? 'indL' : 'indR', (u, v) => { const [x, y] = line([[0.79, 0.49], [0.84, 0.535], [0.875, 0.59]], 0.012)(u, v); return F(sx * x, y); }, 4, 1, 0.012, FW);
    }
    // האחור: סבכה לכל הרוחב מתחת לכנף, קווי אור דקים, וכנף פעילה לכל הרוחב שהיא סוף הגוף
    const m = span([[-0.86, 0.6], [-0.5, 0.52], [0.5, 0.52], [0.86, 0.6]], [[-0.87, 0.8], [-0.5, 0.83], [0.5, 0.83], [0.87, 0.8]]);
    put('grille', (u, v) => { const [x, y] = m(u, v); return R(x, y); }, n0 ? 1 : lod ? 4 : 12, lod ? 1 : 3, lod ? 0.02 : 0.004, RW);
    if (!lod) for (const k of [0.2, 0.42, 0.64]) put('metalD', (u, v) => { const [x, y] = m(lerp(0.03, 0.97, u), k + v * 0.03); return R(x, y); }, 12, 1, 0.006, RW);
    for (const sx of [-1, 1]) {
      const q = line([[0.26, 0.795], [0.6, 0.792], [0.8, 0.765], [0.885, 0.7], [0.87, 0.64]], 0.02);
      put('tailLed', (u, v) => { const [x, y] = q(u, v); return R(sx * x, y); }, lod ? 4 : 12, 1, lod ? 0.032 : 0.012, RW);
      { const p = R(sx * 0.7, 0.78); flare([p[0], p[1], p[2] + 0.03], RW, 0.3, LG.tail, LIGHT_COLORS[1]); }
      if (lod) continue;
      put(sx < 0 ? 'indL' : 'indR', (u, v) => { const [x, y] = line([[0.5, 0.762], [0.72, 0.744], [0.82, 0.7]], 0.014)(u, v); return R(sx * x, y); }, 5, 1, 0.012, RW);
      put('rev', (u, v) => R(sx * lerp(0.3, 0.42, u), 0.757 + v * 0.016), 2, 1, 0.012, RW);
      for (const x of [0.16, 0.34, 0.52]) put('gloss', (u, v) => { const p = R(sx * (x + (u - 0.5) * 0.02), lerp(0.2, 0.262, v)); return [p[0], p[1], p[2] + 0.02 * (1 - v)]; }, 1, 1, 0.01, RW);
    }
    // הכנף: פני השטח ממשיכים את המכסה, והשפה בולטת מעל הסבכה
    const W1 = 0.8, q4 = (x) => Math.pow(Math.abs(x) / W1, 3), zb = (x) => L / 2 - 0.025 - 0.16 * Math.pow(Math.abs(x) / W1, 2.6), zf = (x) => zb(x) - 0.36, top = (x, zz) => T(zz + L / 2, x)[1], yw = (x) => lerp(0.975, top(x, zb(x) - 0.05) + 0.004, q4(x)), nw = n0 ? 3 : lod ? 6 : 14;
    put('paint', (u, v) => { const x = (u - 0.5) * 2 * W1, y = top(x, zf(x)); return [x, lerp(y - 0.004, yw(x), 0.55 * v + 0.45 * v * v), lerp(zf(x), zb(x), v)]; }, nw, n0 ? 1 : 4, 0, UP);
    put('paint', (u, v) => { const x = (u - 0.5) * 2 * W1; return [x, yw(x) - 0.028 * v, zb(x) + 0.004 * v]; }, nw, 1, 0, RW);
    if (!n0) put('gloss', (u, v) => { const x = (u - 0.5) * 2 * W1; return [x, lerp(yw(x) - 0.028, top(x, zb(x) - 0.1) - 0.01, v), zb(x) - 0.1 * v]; }, nw, 1, 0, [0, -0.3, 1]);
    if (!n0) { put('gloss', (u, v) => T(lerp(2.9, 3.7, v), (u - 0.5) * lerp(0.2, 0.5, v)), lod ? 1 : 4, lod ? 2 : 6, 0.006, UP); if (!lod) for (const k of [0.35, 0.55, 0.75]) put('metalD', (u, v) => T(lerp(2.9, 3.7, k + v * 0.03), (u - 0.5) * lerp(0.2, 0.5, k) * 0.86), 3, 1, 0.01, UP); }
  },
  gt(h) {
    const { put, F, R, SD, FW, RW, lod, flare, LG, LIGHT_COLORS } = h, n0 = lod === 2;
    // (ברמה 1 הסבכה נגמרת מעל הלוחית — הלוחית שם שטוחה)
    // הסבכה: רחבה מלמטה, "כתפיים" מדורגות וראש צר — עם צלעות אופקיות
    const X = (v) => { const P = [[0, 0.4], [0.3, 0.475], [0.56, 0.48], [0.7, 0.4], [0.86, 0.33], [1, 0.29]]; let i = 0; while (i < P.length - 2 && v > P[i + 1][0]) i++; return lerp(P[i][1], P[i + 1][1], (v - P[i][0]) / (P[i + 1][0] - P[i][0])); };
    const Y = (v, u) => lerp(lod === 1 ? 0.335 : 0.265, 0.665, v) - (v > 0.5 ? 0.03 * (v - 0.5) * 2 * Math.pow(Math.abs(u * 2 - 1), 2) : 0), g = (e) => (u, v) => { const k = Math.min(1, Math.max(0, v)); return F((u - 0.5) * 2 * (X(k) + e), Y(k, u) + (k * 2 - 1) * e); };
    if (!n0) put(lod ? '#c9ced3' : 'silver', g(0.02), lod ? 2 : 12, n0 ? 3 : lod ? 5 : 10, lod ? 0.01 : 0.005, FW);
    put('grille', g(0), lod ? 2 : 12, n0 ? 2 : lod ? 5 : 10, lod ? 0.024 : 0.009, FW);
    if (!lod) for (let k = 1; k <= 7; k++) { const v = k / 8; put('silver', (u, q) => F((u - 0.5) * 1.95 * X(v), Y(v, u) + (q - 0.5) * 0.012), 10, 1, 0.014, FW); }
    if (!lod) put('gloss', (u, v) => { const x = (u - 0.5) * 1.5; return F(x, 0.15 + 0.045 * v + 0.02 * Math.abs(x)); }, 12, 1, 0.006, FW);
    for (const sx of [-1, 1]) {
      if (!n0) {
        // הפתח שמאחורי הגלגל הקדמי, והלהב שיוצא ממנו לאורך הדלת
        const V = span([[1.36, 0.42], [1.47, 0.42]], [[1.4, 0.68], [1.52, 0.7]]);
        put('grille', (u, v) => { const [d, y] = V(u, v); return SD(d, y, sx); }, lod ? 1 : 3, lod ? 1 : 4, 0.007, [sx, 0, 0]);
        put(lod ? '#c9ced3' : 'silver', (u, v) => SD(lerp(1.4, 2.06, u), lerp(0.612 - 0.012 * u, 0.612 + 0.03 * (1 - u), v), sx), lod ? 1 : 6, 1, 0.014, [sx, 0, 0]);
        put('gloss', (u, v) => SD(lerp(1.42, 3.2, u), lerp(0.16, 0.175 + 0.05 * Math.sin(Math.PI * Math.min(1, 0.1 + u)), v), sx), lod ? 2 : 8, 1, 0.006, [sx, 0, 0]);
      }
      // פנס אחורי: C דק
      const q = line([[0.4, 0.835], [0.62, 0.85], [0.84, 0.842], [0.885, 0.808], [0.87, 0.77], [0.76, 0.758], [0.64, 0.758]], 0.02);
      if (!lod) put('gloss', (u, v) => R(sx * lerp(0.41, 0.87, u), lerp(lerp(0.812, 0.76, Math.min(1, u * 2)), 0.846, v)), 8, 2, 0.003, RW);
      put('tailLed', (u, v) => { const [x, y] = q(u, v); return R(sx * x, y); }, n0 ? 2 : lod ? 6 : 18, 1, lod ? 0.035 : 0.009, RW);
      { const p = R(sx * 0.72, 0.79); flare([p[0], p[1], p[2] + 0.03], RW, 0.3, LG.tail, LIGHT_COLORS[1]); }
      if (lod) continue;
      put(sx < 0 ? 'indL' : 'indR', (u, v) => R(sx * lerp(0.7, 0.85, u), 0.795 + v * 0.016), 3, 1, 0.009, RW);
      put('rev', (u, v) => R(sx * lerp(0.56, 0.68, u), 0.797 + v * 0.016), 2, 1, 0.009, RW);
      for (const k of [0, 1, 2]) put('drl', (u, v) => { const x = 0.655 + k * 0.07 + (u - 0.5) * 0.014 + v * 0.012; return F(sx * x, lerp(0.628, 0.7, v) + k * 0.012); }, 1, 2, 0.014, FW);
    }
  },
  cabrio(h) {
    const { S, put, F, R, SD, T, FW, RW, UP, lod, z } = h, n0 = lod === 2;
    frame(h, 'paint');
    // הגג המקופל: כיסוי בד כהה בין גב הספסל למכסה, מורם מעט ועם תפרים
    const c0 = 3.7, c1 = 3.93, yT = (v, x) => lerp(1.045 + 0.02 * Math.sin(Math.PI * v), T(c1, x)[1] + 0.012, v * v) - 0.05 * (1 - v) * Math.pow(Math.abs(x) / 0.76, 4), cl = lod ? '#1a1b1e' : 'trim';
    put(cl, (u, v) => { const x = (u - 0.5) * 1.52; return [x, yT(v, x), z(lerp(c0, c1, v))]; }, n0 ? 2 : lod ? 4 : 10, n0 ? 1 : lod ? 2 : 5, 0, UP);
    if (!n0) put(cl, (u, v) => { const x = (u - 0.5) * 1.52; return [x, lerp(0.8, yT(0, x), v), z(c0)]; }, lod ? 2 : 10, 1, 0, FW);
    for (const sx of [-1, 1]) put(cl, (u, v) => { const q = lerp(c0, c1, u); return [sx * 0.76, lerp(0.86, yT(u, 0.76), v), z(q)]; }, lod ? 1 : 3, 1, 0, [sx, 0, 0]);
    // משענות ראש: שתיים מלפנים ושתיים על הספסל האחורי
    if (!lod) for (const [x, y, d, t] of [[0.418, 1.135, 2.955, 0.43], [0.36, 1.165, 3.69, 0.42]]) for (const sx of [-1, 1]) h.cbox('#8f7b60', sx * x, y, z(d), 0.25, 0.16, 0.1, 0.03, { rx: t });
    else if (!n0) { for (const sx of [-1, 1]) { h.box('#8f7b60', sx * 0.418, 0.88, z(2.84), 0.3, 0.66, 0.1, 0, 0.43); h.box('#8f7b60', sx * 0.36, 1.13, z(3.68), 0.24, 0.2, 0.1, 0, 0.42); } h.box('#8f7b60', 0, 0.95, z(3.6), 1.3, 0.3, 0.1, 0, 0.42); } // ברמה 1 אין תא נוסעים: מושבים פשוטים
    if (!lod) put('#6f5f4a', (u, v) => [(u - 0.5) * 1.3, lerp(0.98, 1.1, v), z(lerp(3.7, 3.725, v))], 2, 1, 0, RW); // גב הספסל האחורי
    // סבכה בצורת A: רחבה מלמטה, מסגרת כרום, להבים דקים שנפתחים כמניפה אל הבסיס, ופס אחד לרוחב
    const y0 = lod === 1 ? 0.375 : 0.34, y1 = 0.675, X = (v) => lerp(0.44, 0.3, Math.pow(v, 1.25)), g = (e) => (u, v) => F((u - 0.5) * 2 * (X(v) + e), lerp(y0 - e, y1 + e, v));
    put(lod ? '#c9ced3' : 'chrome', g(0.018), lod ? 2 : 12, lod ? 1 : 4, lod ? 0.014 : 0.005, FW);
    put('grille', g(0), lod ? 2 : 12, lod ? 1 : 4, lod ? 0.024 : 0.009, FW);
    if (!n0) put(lod ? '#c9ced3' : 'chrome', (u, v) => F((u - 0.5) * 2 * X(0.6) * 0.99, lerp(y0, y1, 0.58) + v * 0.02), lod ? 2 : 10, 1, lod ? 0.03 : 0.02, FW);
    if (!lod) for (let k = 1; k < 20; k++) put('silver', (u, v) => F((k / 10 - 1) * X(v) + (u - 0.5) * lerp(0.0085, 0.0055, v), lerp(y0 + 0.004, y1 - 0.004, v)), 1, 3, 0.013, FW);
    // פס שחור שמחבר את הפנסים האחוריים
    put('gloss', (u, v) => R((u - 0.5) * 0.8, lerp(0.785, 0.857, v)), lod ? 2 : 8, 1, lod ? 0.012 : 0.005, RW);
    if (lod) for (const sx of [-1, 1]) put('tail', (u, v) => R(sx * lerp(0.42, 0.81, u), lerp(0.765, 0.865, v)), n0 ? 1 : 3, 1, 0.03, RW); // מרחוק: פנס שטוח אחד, שלא נחתך בפינה
    if (!lod) for (const sx of [-1, 1]) {
      put('chrome', (u, v) => { const d = lerp(1.66, 3.9, u), p = S.section(d).pts[10]; return SD(d, p[1] - 0.004 - v * 0.012, sx); }, 14, 1, 0.004, [sx, 0, 0]);
      put('gloss', (u, v) => SD(lerp(1.4, 3.32, u), lerp(0.15, 0.15 + (0.075 + 0.05 * u) * Math.pow(Math.sin(Math.PI * lerp(0.04, 0.96, u)), 0.22), v), sx), 10, 1, 0.006, [sx, 0, 0]);
      put('chrome', (u, v) => SD(lerp(1.55, 3.18, u), 0.228 + 0.05 * u + v * 0.009, sx), 10, 1, 0.01, [sx, 0, 0]);
      put('chrome', (u, v) => F(sx * lerp(0.5, 0.84, u), 0.262 + 0.02 * u + v * 0.012), 5, 1, 0.012, FW);
    }
  },
};
export const RIMS = (M, FIN) => ({
  star5c: { ar: 0.77, lip: 0.9, tyre: 'sport', sp: { n: 5, kind: 'twin', wH: 0.06, wL: 0.085, gap: 0.12, dep: 0.3, th: 0.036, st: 2, pw: 1.3 }, face: FIN.gun, side: FIN.graphD, lipF: FIN.gun, cap: FIN.black, ring: FIN.mach, disc: 0.88, lugs: 5, hub: 0.26 },
  fan7c: { ar: 0.78, lip: 0.92, tyre: 'sport', sp: { n: 7, kind: 'y', wH: 0.075, wL: 0.042, gap: 0.2, dep: 0.3, th: 0.034, st: 2, pw: 1.25 }, face: FIN.black, side: FIN.black, lipF: FIN.gun, cap: FIN.black, ring: FIN.gun, disc: 0.9, lugs: 5, hub: 0.2 },
  my10c: { ar: 0.78, lip: 0.88, tyre: 'road', sp: { n: 10, kind: 'y', wH: 0.05, wL: 0.034, gap: 0.1, dep: 0.2, th: 0.032, st: 1, pw: 1.4 }, face: FIN.mach, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.86, lugs: 5, hub: 0.26 },
  mul20c: { ar: 0.75, lip: 0.86, tyre: 'road', sp: { n: 10, kind: 'twin', wH: 0.022, wL: 0.03, gap: 0.075, dep: 0.17, th: 0.028, st: 1, pw: 1.4 }, face: FIN.silver, side: FIN.silverD, lipF: FIN.mach, cap: FIN.silver, ring: FIN.mach, disc: 0.8, lugs: 5, hub: 0.3 },
});
