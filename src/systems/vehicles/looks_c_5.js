// r9-cars-c · קבוצה 5: טנדר פלדה זוויתי, קופה שרירים, קופה "פיקסלים" וניידת שטח. התיאור של השדות — בראש looks_c.js
const FLAT = { lo: [0.12, 0.12], hi: [0.985, 0.985], a: 0, haunch: 0 };

// קו ישר עם תחנות קבועות סביב הקשתות (בכל הרמות), כדי שפתח הטרפז יהיה שלם גם מרחוק
const STEP = (p, q, ra, ...ax) => [p, ...ax.flatMap((a) => [-1.04, -0.56, 0.56, 1.04].map((k) => a + k * ra)).map((d) => [d, p[1] + ((q[1] - p[1]) * (d - p[0])) / (q[0] - p[0])]), q].map((k) => [...k, 1]);

export const LOOKS = {
  // הייחוס: Ford Police Interceptor Utility — מכסה רחב ושטוח, סבכת טרפז בין פנסי C, שלושה חלונות, תחתית שחורה, חישוקי פלדה שחורים
  policesuv: {
    t: { doors: [[2.36, 3.42, 0.35, 1.7], [1.33, 2.354, 0.35, 1.7]] },
    d: { of: 0.89, hood: 1.42, ws: 0.72, roof: 2.35, rw: 0.31, nose: 1.0, belt: 1.09, tail: 1.13 },
    ds: {
      noHead: 1, rim: 'policeSteel', feat: ['pushguard', 'beacon', 'cladding', 'visor', 'floatRoof'], hl: 'slim', tl: 'L', fl: 1, tumble: 0.13,
      nu: {
        less: [1, 2, 1], rE: 0.06, zf: 0.3, pf: 4, zr: 0.24, pr: 4.4, liftF: 0.06, liftR: 0.09, tuck: 0.045, waist: 0.02, side: { lo: [0.1, 0.1], hi: [0.82, 0.84], a: 0.012, haunch: 0.02 }, rC: 0.08, bow: 0.1, bowR: 0.04, ridge: 0.3, crown: [0.02, 0.02, 0.015], qw: 0.08, archN: 2.4,
        top: [[0, 0.98], [0.08, 1.06], [0.5, 1.115], [1.0, 1.145], [1.42, 1.165], [2.14, 1.68], [2.55, 1.745], [3.3, 1.75], [4.1, 1.72], [4.49, 1.675], [4.8, 1.17], [4.9, 1.12]],
        sh: [[0, 0.95], [0.12, 1.0], [0.89, 1.045], [1.42, 1.065], [3.4, 1.11], [4.4, 1.14], [4.8, 1.125], [4.9, 1.09]], wid: [[0, 0.965], [0.89, 1], [2.3, 0.985], [3.77, 1], [4.9, 0.955]],
        fr: [[0, 0.09], [0.2, 0.02], [0.42, 0], [0.55, 0.005], [1, 0.045]], bumpF: 0.42, bk: [[0, 0.09], [0.16, 0.02], [0.36, 0], [0.5, 0.005], [0.56, 0.035], [1, 0.05]], bumpR: 0.36,
      },
      face: { g: { w: 0.262, y: [0.6, 0.925], pts: [[0, 0.76], [0.55, 1], [1, 0.97]], frame: 'gloss', fw: 0.016, fill: 'mesh', logo: 0 }, low: { y: [0.1, 0.4], w: [0.3, 0.38], n: 2 }, skid: 1, plate: 0.49 },
      back: { panel: [0.33, 0.8, 0.9], bar: 'none', low: 0.24 }, lamp: { tT: [[0, 1], [1, 1.04]], tB: [[0, 0.62], [0.42, 0.56], [0.6, 0.02], [1, 0]], th: 0.24, tx0: 0.52, tx1: 0.885, tt: 1.04 },
    },
  },
  // הייחוס: Ford Mustang 2024 — מכסה ארוך ושטוח עם שני פתחים, חרטום כריש, גב נופל קצר, ירכיים, שלושה פסי אור אנכיים בפנים ומאחור
  muscle: {
    t: { doors: [[1.79, 3.09, 0.2, 1.3]] },
    d: { of: 0.86, hood: 1.7, ws: 0.76, roof: 0.62, rw: 1.12, nose: 0.8, belt: 0.95, tail: 1.03 },
    ds: {
      noHead: 1, noTail: 1, lid: 1, qwin: [3.11, 3.6], rim: 'chunk5', feat: ['quad', 'lip'], hl: 'slim', tl: 'vert', fl: 1.4, tumble: 0.22,
      nu: {
        rE: 0.05, less: [0, 3, 1], hip: 0.015, zf: 0.38, pf: 3.8, zr: 0.28, pr: 3.8, liftF: 0.02, liftR: 0.07, tuck: 0.06, waist: 0, side: { lo: [0.2, 0.3], hi: [0.74, 0.8], a: 0.03, haunch: 0.08 }, rC: 0.08, bow: 0.12, bowR: 0.09, ridge: 0.4, crown: [0.03, 0.02, 0.015], sill: 0.09,
        top: [[0, 0.78], [0.08, 0.838], [0.4, 0.905], [1.1, 0.975], [1.7, 1.01], [2.46, 1.345], [2.78, 1.382], [3.08, 1.36], [3.6, 1.235], [4.2, 1.065], [4.4, 1.043], [4.62, 1.05], [4.72, 1.068, 1], [4.79, 1.03]],
        sh: [[0, 0.75], [0.12, 0.795], [0.86, 0.885], [1.7, 0.935], [2.5, 0.945], [3.1, 0.975], [3.62, 1.035], [4.15, 1.01], [4.79, 0.975]],
        wid: [[0, 0.95], [0.86, 0.99], [1.9, 0.945], [2.75, 0.945], [3.6, 1.005], [4.2, 0.985], [4.79, 0.94]],
        fr: [[0, 0.09], [0.2, 0.03], [0.45, 0.02], [0.86, 0], [1, 0.03]], bumpF: 0.86, bk: [[0, 0.07], [0.2, 0.012], [0.4, 0], [0.5, 0.012], [0.66, 0.04], [1, 0.06]], bumpR: 0.4,
      },
      face: { g: { w: 0.265, y: [0.6, 0.93], pts: [[0, 0.86], [0.5, 1], [1, 1]], frame: 'none', fill: 'mesh', logo: 0 }, low: { y: [0.08, 0.36], w: [0.34, 0.37], n: 2 }, plate: 0.38 },
      back: { bar: 'none', low: 0.2 }, lamp: { ht: 0.75, hh: 0.1, tt: 0.92, th: 0.14, tx0: 0.42 },
    },
  },
};

export const NEW = {
  // הייחוס: Hyundai N Vision 74 — טריז בסגנון 1974: מכסה שטוח, חרטום קטום, פנסי פיקסלים, בתי גלגלים מרובעים, תריס בעמוד וכנף גבוהה
  vision: {
    q: 'VH-SP-12', name: 'קופה חשמלית "פיקסל"', cat: 'sport', kind: 'car', seats: 2, mass: 2100, power: 500, vmax: 80, drive: 'rwd', mu: 1.34, gears: 1, ev: true, colors: ['#C4C9CE', '#23272C', '#F1F1EE', '#E06A1A'],
    d: { L: 4.95, W: 1.99, H: 1.33, wb: 2.9, of: 0.96, hood: 1.74, ws: 0.98, roof: 0.62, rw: 0.98, trunk: 0.63, nose: 0.745, belt: 0.88, tail: 1.0, gc: 0.12, wd: 0.7 },
    ds: { nofit: ['spoiler'],
      zf: 0.1, pf: 4, zr: 0.08, pr: 5, fl: 0, hl: 'line', gr: 'none', tl: 'line', doors: 2, tumble: 0.2, rim: 'pixelTurbine', noHead: 1, noTail: 1, lid: 1, qwin: 0, feat: [],
      nu: {
        hard: 1, zf: 0.1, pf: 5, zr: 0.06, pr: 6, liftF: 0.02, liftR: 0.07, tuck: 0.012, waist: 0, side: { lo: [0.3, 0.34], hi: [0.86, 0.9], a: 0, haunch: 0 }, batter: 0.045, crown: [0.012, 0.01, 0.008], ledge: 0.012, rC: 0.035, rE: 0.02, bow: 0.03, bowR: 0.02, sill: 0.13,
        top: [[0, 0.742, 1], [0.06, 0.772, 1], [1.74, 0.918, 1], [2.72, 1.3, 1], [2.98, 1.33], [3.34, 1.305, 1], [4.32, 1.02, 1], [4.7, 1.015, 1], [4.95, 1.05, 1]],
        sh: [...STEP([0, 0.722], [1.74, 0.883], 0.39, 0.96), ...STEP([1.74, 0.883], [4.32, 0.97], 0.39, 3.86).slice(1), [4.95, 0.985, 1]], wid: [[0, 0.88, 1], [0.5, 0.945, 1], [4.6, 0.945, 1], [4.95, 0.925, 1]],
        fr: [[0, 0.12], [0.2, 0.01], [0.3, 0, 1], [0.6, 0, 1], [1, 0.035]], bumpF: 0.45, bk: [[0, 0.06], [0.16, 0.01], [0.26, 0, 1], [0.95, 0, 1], [1, 0.005]], bumpR: 0.6,
      },
      face: { g: { w: 0.42, y: [0.62, 0.89], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0 }, low: { y: [0.05, 0.34], w: [0.36, 0.4], n: 3 }, plate: 0.37 }, back: { bar: 'none', low: 0.2 }, lamp: { pr: 0.43 },
    },
    tyre: 0.29, doors: [[1.9, 3.18, 0.2, 1.25]],
  },
  // הייחוס: Tesla Cybertruck — פאות שטוחות, משולש אחד מהחרטום לפסגה ומהפסגה לזנב, פס אור דק לכל הרוחב, קשתות טרפז
  cyber: {
    q: 'VH-PK-07', name: 'טנדר פלדה "זווית"', cat: 'pickup', kind: 'car', seats: 5, mass: 3000, power: 450, vmax: 56, drive: 'awd', mu: 1.16, gears: 1, ev: true, colors: ['#B9BEC2', '#1B1D20', '#4A4F55', '#F1F1EE'],
    d: { L: 5.68, W: 2.03, H: 1.79, wb: 3.64, of: 0.93, hood: 0.96, ws: 1.32, roof: 1.24, rw: 0.28, trunk: 1.88, nose: 0.99, belt: 1.09, tail: 1.25, gc: 0.27, floor: 0.95, wd: 0.88 },
    ds: { nofit: ['spoiler', 'roof', 'skirt', 'bumper'],
      zf: 0.05, pf: 6, zr: 0.03, pr: 8, fl: 0, hl: 'line', gr: 'none', tl: 'line', doors: 4, tumble: 0.25, rim: 'cyberDisc', noHead: 1, noTail: 1, feat: ['tonneau', 'cladding', 'roofBlack', 'glassRoof'],
      nu: {
        hard: 1, qw: 1, zf: 0.05, pf: 6, zr: 0.03, pr: 8, liftF: 0.05, liftR: 0.05, tuck: 0, waist: 0, side: FLAT, batter: 0.085, rail: 0.085, trap: 0.56, crown: [0, 0, 0], ledge: 0.008, rC: 0.02, rE: 0.02, bow: 0, bowR: 0, rr: 0.03, sill: 0.2,
        top: [[0, 0.99, 1], [0.96, 1.265, 1], [2.28, 1.79, 1], [5.68, 1.25, 1]], sh: STEP([0, 0.975], [5.68, 1.215], 0.5, 0.93, 4.57), wid: [[0, 0.935, 1], [0.62, 1, 1], [5.56, 1, 1], [5.68, 0.99, 1]],
fr: [[0, 0.13], [0.16, 0.03], [0.3, 0, 1], [1, 0]], bumpF: 0.97, bk: [[0, 0.05], [0.07, 0.01], [0.12, 0, 1], [1, 0]], bumpR: 0.97,
      },
      face: { g: { w: 0.44, y: [0.86, 0.955], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0 }, plate: 0.14 }, back: { bar: 'none' }, lamp: { pr: 0.49 },
    },
    tyre: 0.29, doors: [[2.93, 4.12, 0.36, 1.75], [1.9, 2.924, 0.36, 1.7]],
  },
};

// שפת קשת זוויתית: מצולע שחור עבה סביב הגלגל. inn / out — [[z מהסרן, y]] · t — עובי
function flare(h, da, inn, out, t, m = 'trim') {
  const { S, SD, put } = h, x = (d, y) => Math.abs(SD(d, Math.max(y, S.ybase(d) + 0.07), 1)[0]);
  for (const sx of [-1, 1]) for (let k = 0; k < inn.length - 1; k++) {
    const P = (Q, i, e) => { const [q, y] = Q[i], o = out[i], X = x(da + o[0], o[1]); return [sx * (X + e), y, h.z(da + q)]; };
    const q4 = (a, b, c, d, w) => put(m, (u, v) => { const s = (p, q) => p.map((n, i) => n + (q[i] - n) * u), A = s(a, b), B = s(c, d); return A.map((n, i) => n + (B[i] - n) * v); }, 1, 1, 0, w);
    const mz = (inn[k][0] + inn[k + 1][0]) / 2, my = (inn[k][1] + inn[k + 1][1]) / 2 - S.r;
    q4(P(inn, k, t), P(inn, k + 1, t), P(out, k, t * 0.55), P(out, k + 1, t * 0.55), [sx, 0, 0]);
    if (h.lod < 2) q4(P(out, k, t * 0.55), P(out, k + 1, t * 0.55), P(out, k, -0.02), P(out, k + 1, -0.02), [0, my > 0.2 ? 1 : 0, mz]);
    if (!h.lod) q4(P(inn, k, t), P(inn, k + 1, t), P(inn, k, -0.12), P(inn, k + 1, -0.12), [0, my > 0.2 ? -1 : 0, -mz]);
  }
}

// פגוש שעוטף את הפינות ברצף אחד: ys — הגבהים מלמטה למעלה, dS — עד איפה בצד (מהקצה), o — כמה הוא בולט
function bumper(h, rear, ys, dS, o, m = 'trim') {
  const { S, F, R, put } = h, D = (q) => (rear ? S.L - q : q), g = rear ? 1 : -1, E = rear ? R : F;
  if (h.lod) o += h.lod > 1 ? 0.018 : rear ? 0.002 : 0.008;
  const SD = (d, y, s) => h.SD(d, Math.max(y, S.ybase(d) + 0.045), s);
  const ring = (y, i) => { // [x, y, z] מהצד הימני אל האמצע
    const y1 = (q) => (i ? Math.max(y, S.ybase(D(q)) - 0.004) : S.ybase(D(q)) - 0.004), a = SD(D(dS), y1(dS), 1), b = SD(D(0.15), y1(0.15), 1), c = E(Math.abs(b[0]) * 0.93, y), m0 = E(0.55, y), d = E(0, y);
    const H = [[a[0] + o + 0.012, a[1], a[2]], [b[0] + o + 0.012, b[1], b[2]], [b[0] + o * 0.6 + 0.004, y, c[2] - g * (i > 1 ? 0.012 : -0.006)], [c[0], y, c[2] + g * (o + (i > 1 ? 0 : 0.008))], [0.55, y, m0[2] + g * o], [0, y, d[2] + g * o]];
    return [...H, ...H.slice(0, 5).reverse().map((p) => [-p[0], p[1], p[2]])];
  };
  const P = ys.map(ring); const top = ring(ys[ys.length - 1], 1).map((p) => { const l = Math.hypot(p[0], p[2]) || 1; return [p[0] * (1 - 0.05 / l), p[1] + 0.004, p[2] * (1 - 0.05 / l)]; });
  const strip = (A, B, up) => { for (let k = 0; k < A.length - 1; k++) put(m, (u, v) => [0, 1, 2].map((i) => h.lerp(h.lerp(A[k][i], A[k + 1][i], u), h.lerp(B[k][i], B[k + 1][i], u), v)), 1, 1, 0, up ? [0, 1, 0] : [Math.sign(A[k][0] + A[k + 1][0]) * (k % 9 ? 0.5 : 2), 0, g]); };
  for (let i = 0; i < P.length - 1; i++) strip(P[i], P[i + 1]);
  if (h.lod < 2) strip(P[P.length - 1], top, 1);
}

const FAR = (lod) => (o) => (!lod ? o : o < 0.0095 ? 0.02 + lod * 0.01 : 0.026 + lod * 0.01 + o); // מרחוק הפח גס יותר: הפרטים בולטים מעט, והאור מעל הלוח השחור
const sq = (x, y, w, h) => (u, v) => [x + (u - 0.5) * w, y + (v - 0.5) * h]; // ריבוע אור אחד

export const PARTS = {
  policesuv: (h) => {
    const { S, F, LP, SD, T, put, lod, lerp, FW, UP } = h, lo = lod > 0, e = FAR(lod), X = (y, k) => LP.wAtF(y) * k;
    // ---- פנסי C: בית שחור, ומסביבו פס אור — למעלה, בפינה החיצונית ולמטה ----
    const y0 = 0.735, y1 = 0.925, x0 = 0.545;
    if (!lo) for (const sx of [-1, 1]) { const p = F(0, h.info.d.gc + 0.35); h.box('black', sx * S.W * 0.22, 0.64, p[2] - 0.02, 0.035, 0.05, 0.1); } // מחברי המגן אל הפגוש
    for (const sx of [-1, 1]) {
      const P = (a, b, c, d) => (u, v) => { const q = lerp(a, b, u), t = lerp(c, d, v); return F(sx * lerp(x0 + 0.03 * (1 - t), X(0.83, 0.955), q), lerp(y0 + 0.03 * q * q, y1 + 0.012 * q, t)); };
      put('gloss', P(-0.05, 1.02, -0.07, 1.07), lo ? 3 - lod : 8, 1, e(0.004), FW);
      if (lod < 2) put('head', P(0.12, 0.74, 0.28, 0.74), lo ? 2 : 6, 1, e(0.01), FW, (u, v) => [u, v]);
      put('drl', P(0, 1, 0.84, 1), lo ? 1 : 6, 1, e(0.013), FW); put('drl', P(0.84, 1, 0, 0.84), 1, 1, e(0.013), FW);
      if (lod < 2) { put('drl', P(0.3, 0.84, 0, 0.14), lo ? 1 : 3, 1, e(0.013), FW); put(sx < 0 ? 'indL' : 'indR', P(0.02, 0.26, 0.02, 0.14), 1, 1, e(0.013), FW); }
      const p = P(0.45, 0.45, 0.5, 0.5)(0, 0); if (p) h.flare([p[0], p[1], p[2] - 0.03], FW, 0.42, h.LG.head, h.LIGHT_COLORS[0]);
      if (!lo) { // כיפת מכסה: קפל לאורך משני הצדדים; זרקור ליד העמוד הקדמי
        put('paint', (u, v) => T(lerp(0.35, 1.3, v), sx * (lerp(0.5, 0.53, u) + 0.06 * v)), 1, 6, 0.007, UP);
        if (sx > 0) continue;
        const q = SD(S.k0 + 0.16, h.info.d.belt + 0.1, sx); h.cyl('gloss', q[0] + sx * 0.06, q[1] + 0.03, q[2] - 0.02, 0.055, 0.045, 0.1, 'z', 10); h.disc('reflector', [q[0] + sx * 0.06, q[1] + 0.03, q[2] - 0.0715], FW, 0.048, 10);
      }
    }
  },
  vision: (h) => {
    const { S, F, R, T, SD, put, lod, lerp, FW, RW, UP } = h, ra = S.ra, r = S.r, lo = lod > 0, e = FAR(lod), xf = (y) => Math.abs(SD(0.1, y, 1)[0]) - 0.012, xb = (y) => Math.abs(SD(S.L - 0.08, y, 1)[0]) - 0.012;
    // ---- בתי גלגלים מרובעים: פתח עגול, מסגרת מרובעת בצבע הרכב ----
    for (const da of S.AX) {
      const yb = 0.17, n = lod === 2 ? 4 : lo ? 6 : 10, I = [[-ra + 0.004, yb]], O = [[-ra - 0.075, yb]], X = ra + 0.075, Y = ra + 0.062, cut = 0.72;
      for (let k = 0; k <= n; k++) { // הקרן מהסרן פוגשת את המסגרת המרובעת
        const t = Math.PI * (1 - k / n), c = Math.cos(t), q = Math.sin(t), m = Math.min(X / Math.max(1e-6, Math.abs(c)), Y / Math.max(1e-6, q), (X + Y) * 0.5 / cut / Math.max(1e-6, (Math.abs(c) + q) * 0.72));
        I.push([c * (ra - 0.004), r + q * (ra - 0.004)]); O.push([c * m, r + q * m]);
      }
      I.push([ra - 0.004, yb]); O.push([ra + 0.075, yb]);
      flare(h, da, I, O, 0.052, 'paint');
    }
    // ---- פנים שחורות לכל הרוחב, ובהן ריבועי אור ----
    const y0 = 0.505, y1 = 0.675, px = 0.05;
    put('gloss', (u, v) => { const y = lerp(y0, y1, v); return F((u - 0.5) * 2 * xf(y), y); }, lo ? 4 : 14, lo ? 1 : 2, e(0.004), FW);
    for (const sx of [-1, 1]) {
      const at = (x, y, w, q) => (u, v) => F(...sq(sx * x, y, w, q)(u, v));
      for (let k = 0; k < (lod === 2 ? 2 : 4); k++) { const x = lod === 2 ? 0.75 - k * 0.15 : 0.79 - k * 0.075; put('head', at(x, 0.592, lod === 2 ? 0.12 : 0.058, 0.1), 1, 1, e(0.01), FW, (u, v) => [0.3 + u * 0.4, 0.2 + v * 0.6]); if (!lo) for (const j of [-1, 1]) put('drl', at(x, 0.592 + j * 0.026, px * 0.86, 0.04), 1, 1, 0.014, FW); }
      if (!lo) for (let k = 0; k < 6; k++) put('drl', at(0.46 - k * 0.075, 0.592, 0.028, 0.028), 1, 1, 0.022, FW);
      if (lod < 2) put(sx < 0 ? 'indL' : 'indR', at(0.68, 0.522, 0.26, 0.014), 1, 1, e(0.011), FW);
      const p = F(sx * 0.68, 0.592); if (p) h.flare([p[0], p[1], p[2] - 0.03], FW, 0.42, h.LG.head, h.LIGHT_COLORS[0]);
    }
    // ---- מכסה המנוע: שני חריצים שחורים לפני השמשה ----
    if (lod < 2) for (const sx of [-1, 1]) put('gloss', (u, v) => T(lerp(1.28, 1.52, v), sx * (lerp(0.24, 0.62, u) - 0.05 * v)), lo ? 1 : 3, lo ? 1 : 2, e(0.004), UP);
    // ---- תריס בעמוד שמאחורי הדלת, ופתח אוויר מתחתיו ----
    for (const sx of [-1, 1]) {
      const c0 = 3.14, c1 = 3.56, Y = (d, v) => lerp(S.ySh(d) + 0.035, Math.max(S.ySh(d) + 0.05, S.ytop(d) - 0.085), v);
      if (lod < 2) put('grille', (u, v) => { const d = lerp(c0, c1, u); return SD(d, Y(d, v), sx); }, lo ? 2 : 6, lo ? 1 : 3, e(0.004), [sx, 0, 0]);
      if (!lo) for (let k = 0; k < 6; k++) put('metalD', (u, v) => { const d = c0 + 0.02 + k * 0.064 + u * 0.036, p = SD(d, Y(d, lerp(0.02, 0.98, v)), sx); return [p[0] + sx * 0.02 * u, p[1], p[2]]; }, 1, 3, 0.006, [sx, 0, -0.4]);
    }
    // ---- אחור: פנים שחורות וריבועי אור לכל הרוחב ----
    const t0 = 0.72, t1 = 0.93, yT = 0.825;
    put('gloss', (u, v) => { const y = lerp(t0, t1, v); return R((u - 0.5) * 2 * xb(y), y); }, lo ? 4 : 14, lo ? 1 : 2, e(0.004), RW);
    for (const sx of [-1, 1]) {
      const at = (x, y, w, q) => (u, v) => R(...sq(sx * x, y, w, q)(u, v));
      if (lod === 2) put('tail', at(0.5, yT, 0.72, 0.09), 1, 1, e(0.01), RW, (u, v) => [u, v]);
      else for (let k = 0; k < 9; k++) for (let j = 0; j < (lo ? 1 : 2); j++) put(k < 5 ? 'tailLed' : 'tail', at(0.83 - k * 0.088, lo ? yT : yT - 0.036 + j * 0.072, 0.064, lo ? 0.12 : 0.058), 1, 1, e(0.01), RW, (u, v) => [u, v]);
      if (lod < 2) { put('rev', at(0.5, 0.62, 0.12, 0.03), 1, 1, e(0.01), RW); put(sx < 0 ? 'indL' : 'indR', at(0.7, 0.62, 0.2, 0.03), 1, 1, e(0.01), RW); }
      const p = R(sx * 0.66, yT); if (p) h.flare([p[0], p[1], p[2] + 0.03], RW, 0.34, h.LG.tail, h.LIGHT_COLORS[1]);
    }
    // ---- כנף גבוהה: שני עמודים ולהב לכל הרוחב, נפתחים יחד עם המכסה ----
    h.onLid(() => {
    const zw = h.z(S.L - 0.2), yw = 1.165, xw = 0.87, G = 'gloss';
    for (const sx of [-1, 1]) {
      const b = T(S.L - 0.5, sx * xw)[1] - 0.03, P = (d, y, x = xw) => [sx * x, y, h.z(d)], L = S.L;
      for (const x of lo ? [xw + 0.02] : [xw + 0.02, xw - 0.02]) h.quad(G, ...(sx * (x - xw) > 0 ? [P(L - 0.24, b, x), P(L - 0.62, b, x), P(L - 0.34, yw + 0.02, x), P(L - 0.03, yw + 0.045, x)] : [P(L - 0.62, b, x), P(L - 0.24, b, x), P(L - 0.03, yw + 0.045, x), P(L - 0.34, yw + 0.02, x)]));
    }
    h.box(G, 0, yw + 0.012, zw, xw * 2, 0.028, 0.29, 0, -0.07);
    if (!lo) put(G, (u, v) => [(u - 0.5) * 2 * xw, yw + 0.02 + v * 0.03, zw + 0.147], 2, 1, 0, RW);
    });
  },
  muscle: (h) => {
    const { S, F, R, T, LP, put, lod, lerp, FW, RW, UP } = h, lo = lod > 0, e = FAR(lod), X = (y, k) => LP.wAtF(y) * k, XR = (y, k) => LP.wAtR(y) * k;
    // ---- פנים: פס שחור אחד מכנף לכנף; הפנס מתחת לגבה חדה, ובו שלושה פסי אור ----
    const y0 = 0.625, y1 = 0.752, gx = h.info.ds.face.g.w * S.W;
    for (const sx of [-1, 1]) {
      const x0 = gx * 0.93, B = (u) => lerp(y0 + 0.004, y0 + 0.045, u * u), H = (u) => lerp(y1 + 0.002, y1 - 0.018, u), P = (a, b, c, d) => (u, v) => { const q = lerp(a, b, u), x = lerp(x0, X(0.7, 0.955), q); return F(sx * x, lerp(B(q), H(q), lerp(c, d, v))); };
      put('gloss', P(0, 1, -0.06, 1), [10, 3, 1][lod], lo ? 1 : 2, e(0.004), FW);
      if (lod < 2) put('head', P(0.3, 0.96, 0.1, 0.5), lo ? 2 : 6, 1, e(0.012), FW, (u, v) => [u, v]);
      for (let k = 0; k < (lod === 2 ? 2 : 3); k++) { const c = 0.34 + k * (lod === 2 ? 0.34 : 0.21), w = lod === 2 ? 0.14 : 0.062; put('drl', (u, v) => P(c - 0.06 * (1 - v), c + w - 0.06 * (1 - v), 0.12, 0.92)(u, v), 1, 1, e(0.017), FW); }
      if (lod < 2) put(sx < 0 ? 'indL' : 'indR', P(0.12, 0.27, 0.12, 0.3), 1, 1, e(0.012), FW);
      if (!lo) put('paint', (u, v) => { const q = lerp(0.02, 1, u), p = P(q, q, 1, 1)(0, 0); return p && [p[0], p[1] + v * 0.012, p[2] - 0.022 * (1 - v)]; }, 8, 1, 0, UP); // הגבה
      const p = P(0.62, 0.62, 0.4, 0.4)(0, 0); if (p) h.flare([p[0], p[1], p[2] - 0.03], FW, 0.42, h.LG.head, h.LIGHT_COLORS[0]);
      // פתח אנכי בפינת הפגוש
      if (lod < 2) put('grille', (u, v) => F(sx * lerp(X(0.4, 0.86), X(0.4, 0.93), u), lerp(0.27, 0.52, v)), 1, lo ? 1 : 3, e(0.005), FW);
    }
    // ---- מכסה המנוע: שני פתחים שקועים ----
    if (lod < 2) for (const sx of [-1, 1]) {
      const V = (e2) => (u, v) => T(lerp(0.62 - e2, 1.02 + e2, v), sx * (lerp(0.17 - e2, 0.36 + e2, u) + 0.05 * v));
      put('gloss', V(0), lo ? 1 : 3, lo ? 1 : 4, e(0.004), UP);
      if (!lo) for (let k = 0; k < 4; k++) put('satin', (u, v) => { const p = T(0.67 + k * 0.095 + v * 0.05, sx * (lerp(0.18, 0.35, u) + 0.012 * k)); return [p[0], p[1] + v * 0.012, p[2]]; }, 2, 1, 0.006, UP);
    }
    // ---- אחור: לוח שחור שקוע, ובכל צד שלושה פסים אנכיים ----
    const a0 = 0.775, a1 = 0.925, xr = XR(0.86, 0.925);
    put('gloss', (u, v) => { const y = lerp(a0, a1, v); return R((u - 0.5) * 2 * lerp(XR(a0, 0.91), xr, v), y); }, [16, 4, 2][lod], lo ? 1 : 4, e(0.009), RW);
    // כנף שחורה דקה על קצה הזנב
    if (lod < 2) { const d = S.L - 0.15, w = Math.min(0.84, S.section(d).pts[18][0]), W8 = (u, v, o) => { const q = (u - 0.5) * 2, p = T(d, q * w); return [p[0], p[1] + 0.008 + v * 0.034 + o, h.z(d) - 0.03 * (1 - v) + 0.09 * v - 0.06 * q * q]; }; put('gloss', (u, v) => W8(u, v, 0), lo ? 2 : 8, 1, 0, UP); if (!lo) put('gloss', (u, v) => { const p = W8(u, 1, 0); return [p[0], p[1] - v * 0.03, p[2] - v * 0.01]; }, 8, 1, 0, RW); }
    for (const sx of [-1, 1]) {
      for (let k = 0; k < (lod === 2 ? 2 : 3); k++) {
        const x = xr - 0.075 - k * (lod === 2 ? 0.17 : 0.112), bar = (g, c, d) => (u, v) => R(sx * (x - 0.018 * (1 - Math.abs(v * 2 - 1)) + (u - 0.5) * g), lerp(a0 + c, a1 - d, v));
        put('tail', bar(0.07, 0.014, 0.014), 1, lo ? 1 : 2, e(0.015), RW, (u, v) => [u, v]);
        if (!lo) put('tailLed', bar(0.022, 0.024, 0.024), 1, 2, 0.02, RW);
      }
      const p = R(sx * (xr - 0.19), 0.855); if (p) h.flare([p[0], p[1], p[2] + 0.03], RW, 0.3, h.LG.tail, h.LIGHT_COLORS[1]);
      if (!lo) { put('rev', (u, v) => R(sx * lerp(0.3, 0.42, u), lerp(0.8, 0.825, v)), 1, 1, e(0.014), RW); put(sx < 0 ? 'indL' : 'indR', (u, v) => R(sx * lerp(0.3, 0.42, u), lerp(0.84, 0.865, v)), 1, 1, e(0.014), RW); }
    }
  },
  cyber: (h) => {
    const { S, F, R, T, put, lod, lerp, FW, RW, UP, W } = h, ra = S.ra, r = S.r, lo = lod > 0, e = (o) => o + (lo ? 0.028 : 0);
    // ---- קשתות ----
    for (const da of S.AX) {
      const f = da === S.dA, yb = S.ybase(da + (f ? -0.6 : 0.6)) + 0.01, a = ra - 0.004, b = ra * 0.56;
      const Q = [[-a, yb], [-a, r], [-b, r + ra - 0.004], [b, r + ra - 0.004], [a, r], [a, yb]], O = [[-a - 0.13, yb], [-a - 0.11, r + 0.02], [-b - 0.05, r + ra + 0.065], [b + 0.05, r + ra + 0.065], [a + 0.11, r + 0.02], [a + 0.13, yb]];
      flare(h, da, Q, O, 0.035);
    }
    // ---- חזית: פס אור דק לכל הרוחב, פגוש שחור ובראשו חריץ הפנסים ----
    const xf = Math.abs(h.SD(0.05, 0.95, 1)[0]) - 0.012, yL = 0.95, yF1 = 0.615;
    bumper(h, 0, lo ? [0.43, yF1] : [0.325, 0.39, 0.486, yF1], S.dA - ra - 0.1, 0.014);
    put('drl', (u, v) => F((u - 0.5) * 2 * xf, yL + v * 0.016), lo ? 2 : 10, 1, e(0.016), FW);
    for (const sx of [-1, 1]) {
      put('head', (u, v) => F(sx * lerp(0.56, 0.86, u), lerp(0.535, 0.595, v)), lo ? 1 : 4, 1, e(0.02), FW, (u, v) => [u, v]);
      put(sx < 0 ? 'indL' : 'indR', (u, v) => F(sx * lerp(0.4, 0.53, u), lerp(0.555, 0.575, v)), 1, 1, e(0.02), FW);
      const p = F(sx * 0.72, 0.565); if (p) h.flare([p[0], p[1], p[2] - 0.03], FW, 0.42, h.LG.head, h.LIGHT_COLORS[0]);
      const q = F(sx * 0.55, yL); if (q) h.flare([q[0], q[1], q[2] - 0.03], FW, 0.2, h.LG.head, h.LIGHT_COLORS[0]);
    }
    // ---- אחור: פס אדום דק לכל רוחב הדלת, פגוש שחור עם רוורס ואיתות ----
    const yT = 1.165, xr = Math.abs(h.SD(S.L - 0.04, 1.16, 1)[0]) - 0.012, yR1 = 0.65;
    put('gloss', (u, v) => R((u - 0.5) * 2 * xr, lerp(yT - 0.02, yT + 0.045, v)), lo ? 2 : 10, 1, e(0.004), RW);
    put('tailLed', (u, v) => R((u - 0.5) * 2 * (xr - 0.01), yT + 0.004 + v * 0.018), lo ? 2 : 10, 1, e(0.01), RW);
    bumper(h, 1, [0.375, 0.42, yR1], S.L - S.AX[1] - ra - 0.1, 0.005);
    for (const sx of [-1, 1]) {
      put('tail', (u, v) => R(sx * lerp(xr - 0.2, xr - 0.01, u), lerp(yT - 0.012, yT + 0.036, v)), 1, 1, e(0.014), RW, (u, v) => [u, v]);
      const p = R(sx * (xr - 0.12), yT); if (p) h.flare([p[0], p[1], p[2] + 0.03], RW, 0.3, h.LG.tail, h.LIGHT_COLORS[1]);
      if (lod < 2) { put(sx < 0 ? 'indL' : 'indR', (u, v) => R(sx * lerp(0.64, 0.86, u), lerp(0.565, 0.59, v)), 1, 1, e(0.011), RW); put('rev', (u, v) => R(sx * lerp(0.44, 0.61, u), lerp(0.565, 0.59, v)), 1, 1, e(0.011), RW); }
    }
    // ---- כיסוי הארגז: שלבים לרוחב ----
    if (!lod) for (let k = 1; k < 12; k++) { const d = lerp(S.k3 + 0.08, S.L - 0.08, k / 12), x = S.section(d).pts[18][0] * 0.97; put('gloss', (u, v) => T(d + (v - 0.5) * 0.012, (u - 0.5) * 2 * x), 2, 1, 0.003, UP); }
  },
};

export const RIMS = (M, FIN) => ({
  // פלדה שחורה של ניידת: דיסקה עבה עם חריצים קטנים ומכסה מרכזי קטן וכסוף
  policeSteel: { ar: 0.64, lip: 0.78, tyre: 'road', sp: { n: 9, kind: 'single', wH: 0.17, wL: 0.225, dep: 0.17, th: 0.045, st: 1, pw: 0.8 }, face: M('#2b2e32', 0.35, 0.42), side: FIN.black, lipF: M('#3a3e43', 0.45, 0.36), cap: FIN.chrome, ring: FIN.mach, disc: 0.7, lugs: 5, hub: 0.46 },
  // טורבינה: דיסקה שטוחה עם להבים ישרים וצפופים
  pixelTurbine: { ar: 0.77, lip: 0.9, tyre: 'sport', sp: { n: 18, kind: 'single', wH: 0.075, wL: 0.112, dep: 0.09, th: 0.03, st: 1, pw: 1 }, face: FIN.silver, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.gunD, hubF: FIN.gun, disc: 0.7, lugs: 0, hub: 0.46 },
  // חמישה חישורים עבים, כהים, עם שפה מלוטשת
  chunk5: { ar: 0.76, lip: 0.88, tyre: 'sport', sp: { n: 5, kind: 'single', wH: 0.23, wL: 0.17, dep: 0.24, th: 0.05, bw: 0.02, bd: 0.014, st: 2, pw: 1.3 }, face: FIN.black, side: FIN.black, bev: FIN.mach, lipF: FIN.gun, cap: FIN.black, ring: FIN.mach, disc: 0.88, lugs: 5, hub: 0.34 },
  // דיסקה כהה כמעט סגורה עם חתכים זוויתיים
cyberDisc: { ar: 0.66, lip: 0.84, tyre: 'at', sp: { n: 7, kind: 'single', wH: 0.2, wL: 0.235, dep: 0.1, th: 0.045, bw: 0.016, bd: 0.012, st: 1, pw: 1 }, face: M('#565b61', 0.65, 0.34), side: FIN.black, bev: M('#a7adb3', 0.85, 0.26), lipF: M('#24272a', 0.5, 0.4), cap: FIN.black, ring: FIN.gunD, disc: 0.62, lugs: 0, hub: 0.44 },
});
