// r9-cars-c · מכוניות־העל: טריז · V12 · מנוע מרכזי · היפר חשמלית
const lerp = (a, b, t) => a + (b - a) * t;
const SX = [-1, 1];
// מרובע חופשי: פינות [a, b] — תחתון קדמי / פנימי, תחתון אחורי / חיצוני, עליון קדמי, עליון אחורי
const bi = (c, u, v) => [0, 1].map((k) => lerp(lerp(c[0][k], c[1][k], u), lerp(c[2][k], c[3][k], u), v));
// ברמות הרחוקות הפח מצולע — הפרטים יושבים גבוה יותר
const far = (h, k = 0.014) => (h.lod ? k * (h.lod === 2 ? 2 : 1.3) : 0);
// דופן פנימית כהה מעל הצמיג: לא רואים דרך הרכב בפינות הקשת
function liner(h) {
  const { S, info } = h; if (h.lod) return;
  for (const da of S.AX) for (const sx of SX) h.put('under', (u, v) => { const d = da + (u - 0.5) * 2 * S.ra, x = sx * (h.W / 2 - info.tw - 0.05), y1 = Math.min(S.r + S.ra + 0.02, h.T(d, x)[1] - 0.012); return [x, lerp(S.r, y1, v), h.z(d)]; }, 6, 1, 0, [sx, 0, 0]);
}
const onS = (h, c, sx) => (u, v) => { const [d, y] = bi(c, u, v); return h.SD(d, y, sx); };
const onF = (h, c, sx) => (u, v) => { const [x, y] = bi(c, u, v); return h.F(sx * x, y); };
const onR = (h, c, sx) => (u, v) => { const [x, y] = bi(c, u, v); return h.R(sx * x, y); };
const onT = (h, c, sx = 1) => (u, v) => { const [x, d] = bi(c, u, v); return h.T(d, sx * x); };
// כונס צד בולט: פה שחור שפונה קדימה, ומאחוריו פח שנמס אל הגוף. c — כמו למעלה (צד), H — כמה בולט הפה, p — עקומת הדעיכה
function scoop(h, c, H, o = {}) {
  const { put, SD, lod } = h, vs = lod ? [0, 0.2, 0.8, 1] : [0, 0.12, 0.35, 0.65, 0.88, 1], nv = vs.length - 1, nu = lod ? 2 : o.nu || 6, ed = (k) => (k === 0 || k === nv ? 0 : 1);
  for (const sx of SX) {
    const at = (u, k, e = 0) => { const v = vs[k], [d, y] = bi(c, u, v), q = SD(d, y, sx), w = H * ed(k) * Math.pow(1 - u, o.p || 1.4); return [q[0] + sx * (w + e), q[1], q[2]]; };
    const step = (v) => Math.min(nv, Math.round(v * nv));
    put('paint', (u, v) => { const j = v * nv, i = Math.min(nv - 1, Math.floor(j)), a = at(u, i), b = at(u, i + 1), t = j - i; return [0, 1, 2].map((m) => lerp(a[m], b[m], t)); }, nu, nv, 0.002, [sx, 0, 0]);
    put('grille', (u, v) => { const k = step(v), a = at(0, k), b = SD(...bi(c, 0, vs[k]), sx); return [lerp(b[0] - sx * 0.012, a[0], u), a[1], a[2] + 0.004]; }, 1, nv, 0, h.FW);
  }
}
// תריסים על מכסה המנוע: משטח שחור, ומעליו להבים מורמים בקצה האחורי. w(t) — חצי רוחב
function slats(h, d0, d1, w, n, o = {}) {
  const { put, T, lod, UP } = h, m = lod ? Math.min(3, n) : n, k0 = o.fill || 0.62, up = o.up || 0.01;
  put('grille', (u, v) => T(lerp(d0, d1, v), (u - 0.5) * 2 * w(v)), lod ? 1 : 4, lod ? 1 : 6, lod ? 0.012 : 0.004, UP);
  if (lod === 2) return;
  for (let k = 0; k < m; k++) put(o.mat || 'paint', (u, v) => { const t = (k + (1 - k0) / 2 + v * k0) / m, p = T(lerp(d0, d1, t), (u - 0.5) * 1.9 * w(t)); return p && [p[0], p[1] + 0.008 + v * up, p[2]]; }, lod ? 1 : 4, 1, 0.002, UP);
}
// פנס אחורי / קדמי בקו חופשי: P — [[x, y תחתון, y עליון], …] מבפנים החוצה; e — הרחבה לכל הכיוונים
function shape(h, m, P, sx, side, off, e = 0, nv = 1) {
  const f = side < 0 ? h.F : h.R, n = P.length - 1;
  h.put(m, (u, v) => { const j = Math.min(n - 1, Math.floor(u * n)), t = u * n - j, a = P[j], b = P[j + 1], x = lerp(a[0], b[0], t) + (u - 0.5) * 2 * e; return f(sx * x, lerp(lerp(a[1], b[1], t) - e, lerp(a[2], b[2], t) + e, v)); }, n, nv, off, side < 0 ? h.FW : h.RW, (u, v) => [u, v]);
}
// פס אור על קו שבור: P — [[x, y], …], t — חצי עובי; on — 1 אחור, ‎-1 חזית
function line(h, m, P, t, sx, on, off, nv = 2) {
  const f = on < 0 ? h.F : h.R, n = P.length - 1;
  for (let i = 0; i < n; i++) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; h.put(m, (u, v) => { const w = (v - 0.5) * 2 * t; return f(sx * (lerp(a[0], b[0], u) + nx * w), lerp(a[1], b[1], u) + ny * w); }, h.lod ? 1 : nv, 1, off, on < 0 ? h.FW : h.RW); }
}
// לוח צד צף בין שני קווים (A — השפה הקדמית, Q — האחורית; [[d, y, מרחק מהפח], …]), עם דפנות עד הפח
function panel(h, m, A, Q, side = m) {
  const n = A.length - 1, at = (P, t, k, sx) => { const x = t * n, i = Math.min(n - 1, Math.floor(x)), q = [0, 1, 2].map((j) => lerp(P[i][j], P[i + 1][j], x - i)), p = h.SD(q[0], q[1], sx); return [p[0] + sx * q[2] * k, p[1], p[2]]; };
  for (const sx of SX) {
    h.put(m, (u, v) => { const a = at(A, u, 1, sx), b = at(Q, u, 1, sx); return [0, 1, 2].map((j) => lerp(a[j], b[j], v)); }, n * (h.lod ? 1 : 2), 1, 0.003 + far(h, 0.03), [sx, 0, 0]);
    if (h.lod) continue;
    h.put(side, (u, v) => at(A, u, v, sx), n * 2, 1, 0, h.FW); h.put(side, (u, v) => at(Q, u, v, sx), n * 2, 1, 0, h.RW);
  }
}
const hexa = (x, y, w, t) => [[x - w, y - t * 0.15, y + t * 0.15], [x - w * 0.6, y - t, y + t], [x + w * 0.6, y - t, y + t], [x + w, y - t * 0.15, y + t * 0.15]];
// צינור פליטה: משושה או עגול, עם פנים שחור ומקום ללהבת הניטרו
function pipe(h, x, y, r, seg, o = {}) {
  const p = h.R(x, y), z = p[2] + (o.out || 0);
  if (h.lod) { h.disc(o.m || 'chrome', [x, y, z + 0.02], h.RW, r, 5); return; }
  h.cyl(o.m || 'chrome', x, y, z - 0.03, r, r, 0.12, 'z', seg, true); h.cyl('black', x, y, z - 0.034, r * 0.86, r * 0.86, 0.115, 'z', seg, false);
  h.disc(o.m || 'chrome', [x, y, z + 0.0305], h.RW, r, seg, r * 0.8); h.disc('#26282a', [x, y, z + 0.0309], h.RW, r * 0.81, seg, r * 0.62); h.disc('#020202', [x, y, z + 0.0313], h.RW, r * 0.63, seg); // טבעת מלאה, דופן פנימית ופתח
  if (!h.lod) (h.glows.ex || (h.glows.ex = [])).push([x, y, z + 0.04, o.k || 0.75]);
}
const glowR = (h, x, y, s = 0.3) => { for (const sx of SX) { const p = h.R(sx * x, y); h.flare([p[0], p[1], p[2] + 0.03], h.RW, s, h.LG.tail, h.LIGHT_COLORS[1]); } };
const glowF = (h, x, y, s = 0.42) => { for (const sx of SX) { const p = h.F(sx * x, y); h.flare([p[0], p[1], p[2] - 0.03], h.FW, s, h.LG.head, h.LIGHT_COLORS[0]); } };
export const LOOKS = {
  // ---- טריז: קו ישר אחד מהחרטום לראש הגג, תא טרפז שטוח, זנב הפוך ----
  wedge: {
    t: { doors: [[1.92, 3.24, 0.16, 1.1]] },
    d: { hood: 1.4, ws: 0.78, roof: 0.64, rw: 0.26, nose: 0.46, belt: 0.81, tail: 0.9 },
    ds: { frunk: { w: [0.55, 0.62] }, lid: 1,
      tumble: 0.27, feat: [], hl: 'slim', tl: 'line', rim: 'dial', qwin: 0, noHead: 1, noTail: 1, noPipe: 1,
      nu: {
        top: [[0, 0.4], [0.175, 0.475, 1], [1.4, 0.86], [2.155, 1.112, 1], [2.82, 1.105, 1], [3.04, 1.052, 1], [4.6, 0.915], [4.78, 0.9]],
        sh: [[0, 0.38], [0.175, 0.435], [1.4, 0.81], [2.835, 0.85], [3.3, 0.885], [4.62, 0.865], [4.78, 0.85]],
        fr: [[0, 0.2], [0.4, 0], [0.75, 0.02], [1, 0.16]], bk: [[0, 0.36], [0.45, 0.16], [0.8, 0], [1, 0.043]], bumpF: 0.4, bumpR: 0.8,
        need: 0.012, zf: 0.5, pf: 3, zr: 0.22, pr: 3.6, liftF: 0.02, liftR: 0.05, tuck: 0.07, waist: 0.03, side: { lo: [0.2, 0.3], hi: [0.72, 0.8], a: 0.03, haunch: 0 },
        rC: 0.045, crown: [0.012, 0.01, 0.01], bow: 0.12, bowR: 0.04, ridge: 0.05, archN: 8, hard: 1, soft: 24, ledge: 0.02, less: [4, 6, 1], stx: [0.94, 1.26, 3.64, 3.96],
      },
      face: { duct: { c: [[0.17, 0.12], [0.43, 0.12], [0.13, 0.5], [0.465, 0.55]] }, plate: 0.16 }, back: { low: 0.05, bar: 'none' },
      lamp: { ht: 0.437, hh: 0.05, hx0: 0.5, hx1: 0.93, hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0]], tt: 0.83, th: 0.1, tx0: 0.4, tx1: 0.9, bar: 0, pr: 0.5 },
    },
  },
  // ---- V12: קו חלונות נשבר ועולה, גב מכופף, זנב קצר וגבוה ----
  superv12: {
    t: { doors: [[2.19, 3.39, 0.16, 1.1]] },
    d: { hood: 1.3, ws: 1.0, roof: 0.44, rw: 0.5, nose: 0.5, belt: 0.82, tail: 1.0 },
    ds: { frunk: { w: [0.42, 0.55] }, lid: 1,
      tumble: 0.3, feat: ['blackPillars'], hl: 'slim', tl: 'line', rim: 'star5', qwin: 0, noHead: 1, noTail: 1, noPipe: 1,
      nu: {
        top: [[0, 0.42], [0.21, 0.5, 1], [0.7, 0.675], [1.3, 0.85], [1.8, 1.03], [2.275, 1.13, 1], [2.74, 1.125], [3.22, 1.0, 1], [3.7, 0.97], [4.5, 0.945], [4.95, 0.97]],
        sh: [[0, 0.4], [0.21, 0.455], [0.7, 0.66], [1.3, 0.815], [2.4, 0.835, 1], [3.22, 0.965, 1], [3.8, 1.02], [4.45, 0.95], [4.95, 0.93]],
        fr: [[0, 0.14], [0.35, 0], [0.7, 0.07], [1, 0.2]], bk: [[0, 0.5], [0.4, 0.3], [0.86, 0], [1, 0.045]], bumpF: 0.35, bumpR: 0.86,
        need: 0.03, zf: 0.6, pf: 2.6, zr: 0.26, pr: 3, liftF: 0.02, liftR: 0.16, tuck: 0.09, waist: 0.055, side: { lo: [0.14, 0.5], hi: [0.62, 0.86], a: 0.06, haunch: 0 },
        rC: 0.055, crown: [0.015, -0.02, 0], bow: 0.18, bowR: 0.05, ridge: 0.05, hard: 1, soft: 26, less: [5, 6, 1],
      },
      face: { plate: 0.16 }, back: { low: 0.05, bar: 'none' },
      lamp: { ht: 0.47, hh: 0.05, hx0: 0.5, hx1: 0.93, hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0]], tt: 0.9, th: 0.1, tx0: 0.4, tx1: 0.9, bar: 0, pr: 0.42 },
    },
  },
  // ---- מנוע מרכזי: כנפיים גבוהות מהמכסה, תא מאחור, גב נופל אל סיפון ושפה ----
  midengine: {
    d: { hood: 1.36, ws: 0.84, roof: 0.46, rw: 0.76, nose: 0.53, belt: 0.88, tail: 0.97 },
    ds: { frunk: { w: [0.36, 0.5] }, lid: 1,
      tumble: 0.24, feat: [], hl: 'slim', tl: 'line', rim: 'trident', qwin: 0, noHead: 1, noTail: 1, noPipe: 1,
      nu: {
        top: [[0, 0.43], [0.2, 0.53], [0.6, 0.65], [1.02, 0.745], [1.36, 0.82, 1], [1.8, 1.06], [2.12, 1.175], [2.36, 1.195], [2.66, 1.165], [3.1, 1.035], [3.42, 0.94, 1], [4.0, 0.95], [4.54, 0.97]],
        sh: [[0, 0.43], [0.2, 0.51], [0.6, 0.71], [1.02, 0.825], [1.36, 0.835], [2.6, 0.87], [3.1, 0.905], [3.7, 0.93], [4.2, 0.935], [4.54, 0.925]],
        fr: [[0, 0.12], [0.36, 0], [0.7, 0.05], [1, 0.2]], bk: [[0, 0.2], [0.3, 0.02], [0.4, 0], [0.7, 0.03], [1, 0.075]], bumpF: 0.36, bumpR: 0.4,
        need: 0.05, zf: 0.64, pf: 2.1, zr: 0.3, pr: 3.2, liftF: 0.02, liftR: 0.08, tuck: 0.1, waist: 0.05, side: { lo: [0.22, 0.3], hi: [0.74, 0.86], a: 0.05, haunch: 0.03 },
        rC: 0.065, crown: [0.02, 0.02, 0.01], bow: 0.2, bowR: 0.04, ridge: 0.3, less: [4, 6, 1],
      },
      face: { low: { y: [0.1, 0.36], w: [0.26, 0.22], n: 1 }, plate: 0.2 }, back: { low: 0.05, bar: 'none' },
      lamp: { ht: 0.56, hh: 0.1, hx0: 0.45, hx1: 0.9, hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0]], tt: 0.9, th: 0.12, tx0: 0.4, tx1: 0.88, bar: 0, pr: 0.6 },
    },
  },
  // ---- היפר חשמלית: טיפה חלקה, תא קדמי עגול ----
  hyperev: {
    t: { doors: [[2.05, 3.3, 0.16, 1.1]] },
    d: { hood: 1.2, ws: 1.02, roof: 0.56, rw: 1.0, nose: 0.55, belt: 0.86, tail: 0.78 },
    ds: { frunk: { w: [0.5, 0.6] }, lid: 1,
      tumble: 0.32, feat: ['roofBlack', 'blackPillars'], hl: 'line', tl: 'line', rim: 'rotor', qwin: 0, noHead: 1, noTail: 1,
      nu: {
        top: [[0, 0.43], [0.22, 0.55], [0.6, 0.705], [1.2, 0.88], [1.65, 1.075], [2.05, 1.185], [2.3, 1.197], [2.75, 1.165], [3.4, 1.03], [3.95, 0.895], [4.4, 0.805], [4.75, 0.74]],
        sh: [[0, 0.41], [0.22, 0.5], [0.6, 0.69], [1.2, 0.83], [2.2, 0.85], [2.7, 0.875], [3.2, 0.9], [3.75, 0.85], [4.3, 0.765], [4.75, 0.69]],
        fr: [[0, 0.09], [0.4, 0], [0.7, 0.05], [1, 0.22]], bk: [[0, 0.34], [0.35, 0.14], [0.62, 0], [0.85, 0.03], [1, 0.1]], bumpF: 0.4, bumpR: 0.62,
        need: 0.04, zf: 0.66, pf: 2.15, zr: 0.5, pr: 2.4, liftF: 0.02, liftR: 0.12, tuck: 0.13, waist: 0.06, side: { lo: [0.24, 0.3], hi: [0.66, 0.74], a: 0.022, haunch: 0.12 },
        rC: 0.1, crown: [0.02, 0.03, 0.02], bow: 0.26, bowR: 0.1, ridge: 0.05, less: [4, 6, 1],
      },
      face: { low: { y: [0.09, 0.4], w: [0.27, 0.2], n: 0 }, plate: 0.22 }, back: { low: 0.05, bar: 'none' },
      lamp: { ht: 0.52, hh: 0.05, hx0: 0.5, hx1: 0.88, hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0]], tt: 0.68, th: 0.05, tx0: 0.4, tx1: 0.88, bar: 0, pr: 0.45 },
    },
  },
};
export const NEW = {};
export const PARTS = {
  wedge(h) {
    const { put, lod } = h; liner(h);
    // תעלת הדלת: מתחילה בחוד ונפתחת אחורה, ומעליה כונס הכתף הגבוה שמאחורי החלון
    for (const sx of SX) {
      put('grille', onS(h, [[1.74, 0.565], [3.0, 0.47], [1.74, 0.58], [3.0, 0.7]], sx), lod ? 3 - lod : 6, lod ? 1 : 2, 0.006 + far(h), [sx, 0, 0]);
      put('grille', onS(h, [[2.875, 0.76], [3.07, 0.76], [2.84, 1.02], [3.1, 0.99]], sx), lod ? 1 : 2, lod ? 1 : 4, 0.005 + far(h), [sx, 0, 0]);
      if (!lod) for (const y of [0.82, 0.88, 0.94]) put('satin', onS(h, [[2.875, y], [3.08, y], [2.875, y + 0.014], [3.08, y + 0.014]], sx), 1, 1, 0.014, [sx, 0.3, 0]);
    }
    if (lod < 2) scoop(h, [[3.05, 0.74], [3.75, 0.8], [3.09, 1.01], [3.7, 0.92]], 0.1, { p: 1.15 });
    if (!lod) scoop(h, [[2.99, 0.46], [3.36, 0.46], [2.99, 0.72], [3.36, 0.72]], 0.035, { p: 1.1, nu: 4 });
    slats(h, 3.13, 4.42, (t) => lerp(0.46, 0.4, t), 6);
    // פנסים: פס מלבני דק וארוך בתוך חריץ שחור
    for (const sx of SX) {
      if (lod < 2) put('gloss', onF(h, [[0.36, 0.358], [0.975, 0.358], [0.4, 0.45], [0.975, 0.45]], sx), lod ? 3 : 12, lod ? 1 : 2, 0.004 + far(h), h.FW);
      put('head', onF(h, [[0.47, 0.388], [0.955, 0.388], [0.48, 0.436], [0.955, 0.436]], sx), lod ? 4 - lod : 12, lod ? 1 : 2, 0.007 + far(h), h.FW, (u, v) => [u, v]);
      if (!lod) put('drl', onF(h, [[0.42, 0.372], [0.96, 0.372], [0.42, 0.381], [0.96, 0.381]], sx), lod ? 2 : 10, 1, 0.009 + far(h), h.FW);
      if (!lod) put(sx < 0 ? 'indL' : 'indR', onF(h, [[0.82, 0.392], [0.95, 0.392], [0.82, 0.404], [0.95, 0.404]], sx), 4, 1, 0.01 + far(h), h.FW);
    }
    glowF(h, 0.7, 0.41);
    // האחור: פאנל שחור לכל הרוחב, שלושה משושים בכל צד
    put('gloss', (u, v) => h.R((u - 0.5) * 2 * lerp(0.84, 0.92, v), lerp(0.67, 0.855, v)), lod ? 6 - 2 * lod : 12, lod ? 1 : 3, 0.006 + far(h), h.RW);
    for (const sx of SX) {
      if (lod) put('tail', onR(h, [[0.42, 0.72], [0.86, 0.72], [0.42, 0.8], [0.88, 0.8]], sx), 2, 1, 0.012 + far(h), h.RW);
      else [0.785, 0.6, 0.415].forEach((x, k) => {
        const G = (q) => hexa(x, 0.762, 0.082 * q, 0.05 * q);
        shape(h, 'tail', G(1), sx, 1, 0.008); shape(h, 'gloss', G(0.72), sx, 1, 0.006); shape(h, k === 2 ? 'rev' : k === 1 ? (sx < 0 ? 'indL' : 'indR') : 'tailLed', G(0.5), sx, 1, 0.006);
      });
    }
    glowR(h, 0.66, 0.762);
    put('grille', (u, v) => h.R((u - 0.5) * 2 * lerp(0.7, 0.8, v), lerp(0.17, 0.43, v)), lod ? 6 - 2 * lod : 8, lod ? 1 : 2, 0.006 + far(h), h.RW);
    if (lod < 2) for (const x of [-0.21, -0.1, 0.1, 0.21]) pipe(h, x, 0.375, 0.042, lod ? 5 : 12, { out: 0.02 });
    if (!lod) for (const x of [-0.6, -0.42, 0.42, 0.6]) { const p = h.R(x, 0.27); h.box('trim', x, 0.27, p[2] - 0.06, 0.014, 0.17, 0.24); }
    // פתחי מכסה מול השמשה
    if (lod < 2) for (const sx of SX) put('grille', onT(h, [[0.2, 1.05], [0.5, 1.0], [0.24, 1.25], [0.62, 1.22]], sx), lod ? 1 : 3, 1, 0.004 + far(h), h.UP);
  },
  superv12(h) {
    const { put, lod } = h; liner(h);
    // הפתח הענק שמאחורי הדלת, ולפניו להב צף בצבע הרכב
    for (const sx of SX) put('grille', onS(h, [[2.78, 0.27], [3.42, 0.29], [2.98, 0.9], [3.38, 0.96]], sx), lod ? 1 : 5, lod ? 2 : 4, 0.005 + far(h), [sx, 0, 0]);
    if (lod < 2) scoop(h, [[3.36, 0.27], [3.62, 0.34], [3.36, 0.97], [3.9, 0.96]], 0.07, { p: 1.2 });
    panel(h, 'paint', [[2.77, 0.29, 0], [2.79, 0.56, 0], [2.99, 0.92, 0]], [[2.88, 0.29, 0.05], [3.06, 0.6, 0.085], [3.2, 0.955, 0.02]]);
    for (const sx of SX) {
      // חזית: שקע שחור, ולפניו פס האור בצורת Y; העדשה עצמה — חריץ דק מעל
      put('gloss', onF(h, [[0.42, 0.17], [0.86, 0.17], [0.38, 0.478], [0.985, 0.485]], sx), lod ? 6 - 2 * lod : 10, lod ? 3 - lod : 3, 0.004 + far(h), h.FW);
      put('head', onF(h, [[0.5, 0.425], [0.95, 0.437], [0.48, 0.458], [0.95, 0.468]], sx), lod ? 3 - lod : 10, 1, 0.007 + far(h), h.FW, (u, v) => [u, v]);
      if (lod < 2) { line(h, 'drl', [[0.46, 0.27], [0.68, 0.3], [0.93, 0.4]], 0.011, sx, -1, 0.02 + far(h), 5); line(h, 'drl', [[0.67, 0.295], [0.83, 0.2]], 0.011, sx, -1, 0.02 + far(h), 3); }
      if (!lod) put(sx < 0 ? 'indL' : 'indR', onF(h, [[0.72, 0.265], [0.84, 0.3], [0.72, 0.28], [0.84, 0.32]], sx), 3, 1, 0.01, h.FW);
    }
    glowF(h, 0.7, 0.44);
    // פתחים אלכסוניים במכסה, נפגשים לכיוון החרטום
    if (lod < 2) for (const sx of SX) put('grille', onT(h, [[0.2, 0.62], [0.27, 0.62], [0.46, 1.16], [0.66, 1.12]], sx), lod ? 1 : 3, lod ? 1 : 4, 0.004 + far(h), h.UP);
    // המנוע הגלוי: פתח משושה, שני מכסי ראש וצלעות
    put('grille', (u, v) => h.T(lerp(3.26, 4.36, v), (u - 0.5) * 2 * (0.24 + 0.2 * Math.sin(Math.PI * Math.min(1, v * 1.3 + 0.12)))), lod ? 1 : 4, lod ? 2 : 6, 0.004 + far(h, 0.008), h.UP);
    if (!lod) {
      for (const sx of SX) { for (let k = 0; k < 6; k++) { const d = 3.42 + k * 0.125, p = h.T(d, sx * 0.17); h.box('silver', sx * 0.17, p[1] + 0.014, p[2], 0.17, 0.022, 0.05); } h.box('#c8641e', sx * 0.055, h.T(3.75, 0.05)[1] + 0.02, h.z(3.75), 0.026, 0.024, 0.8, 0, 0.02); }
    }
    // הזנב: פאנל שחור גבוה, פנסי Y, שני מפלטים משושים גדולים, ודיפיוזר פתוח
    put('gloss', (u, v) => h.R((u - 0.5) * 2 * lerp(0.6, 0.93, v), lerp(0.62, 0.93, v)), lod ? 6 - 2 * lod : 12, lod ? 3 - lod : 4, 0.005 + far(h), h.RW);
    for (const sx of SX) {
      line(h, lod ? 'tail' : 'tailLed', [[0.3, 0.845], [0.62, 0.845], [0.9, 0.905]], lod ? 0.018 : 0.013, sx, 1, 0.014 + far(h), 4);
      line(h, lod ? 'tail' : 'tailLed', [[0.61, 0.84], [0.82, 0.755]], lod ? 0.018 : 0.013, sx, 1, 0.014 + far(h), 3);
      if (!lod) { put(sx < 0 ? 'indL' : 'indR', onR(h, [[0.66, 0.795], [0.78, 0.745], [0.66, 0.81], [0.78, 0.76]], sx), 2, 1, 0.012, h.RW); put('rev', onR(h, [[0.36, 0.79], [0.52, 0.79], [0.36, 0.81], [0.52, 0.81]], sx), 2, 1, 0.012, h.RW); }
    }
    glowR(h, 0.66, 0.84);
    for (const x of [-0.115, 0.115]) pipe(h, x, 0.72, 0.09, 6, { out: 0.03, k: 1 });
    for (const sx of SX) put('grille', onR(h, [[0.31, 0.26], [0.64, 0.26], [0.31, 0.6], [0.8, 0.6]], sx), lod ? 1 : 4, lod ? 1 : 2, 0.005 + far(h), h.RW);
    put('grille', (u, v) => h.R((u - 0.5) * 0.64, lerp(0.26, 0.39, v)), lod ? 1 : 3, 1, 0.005 + far(h), h.RW);
    if (!lod) for (const x of [-0.62, -0.42, 0.42, 0.62]) { const p = h.R(x, 0.42); h.box('trim', x, 0.4, p[2] - 0.06, 0.014, 0.3, 0.3, 0, 0.5); }
    // כנפון פעיל, צמוד לסיפון
    if (lod < 2) { const y = (u) => 1.012 - 0.03 * Math.pow(Math.abs(u - 0.5) * 2, 4), hw = 0.6; for (const [m, v0, v1, w] of [['paint', 0, 1, h.UP]]) put(m, (u, v) => { const x = (u - 0.5) * 2 * hw, p = h.T(4.62, x); return [x, lerp(p[1] + 0.004, y(u), lerp(v0, v1, v)), h.z(lerp(4.62, 4.9, v))]; }, lod ? 2 : 8, 1, 0, w); put('gloss', (u, v) => { const x = (u - 0.5) * 2 * hw; return [x, y(u) - 0.045 * (1 - v), h.z(4.9)]; }, lod ? 2 : 8, 1, 0, h.RW); }
  },
  midengine(h) {
    const { put, lod } = h; liner(h);
    for (const sx of SX) {
      // פנס חד שנמשך לאחור על הכנף, ומתחתיו פתח משולש בפגוש
      const P = [[0.44, 0.47, 0.5], [0.6, 0.46, 0.545], [0.78, 0.475, 0.6], [0.915, 0.53, 0.64]];
      if (lod < 2) shape(h, 'gloss', P, sx, -1, 0.004 + far(h), lod ? 0.006 : 0.014, lod ? 1 : 2);
      put('head', (u, v) => { const t = Math.min(2, Math.floor(u * 3)), k = u * 3 - t, a = P[t], b = P[t + 1]; return h.F(sx * lerp(a[0], b[0], k), lerp(lerp(a[1], b[1], k), lerp(a[2], b[2], k), v)); }, lod ? 3 : 12, lod ? 1 : 3, 0.008 + far(h), h.FW, (u, v) => [u, v]);
      if (!lod) line(h, 'drl', [[0.45, 0.474], [0.6, 0.464], [0.78, 0.478], [0.9, 0.522]], 0.007, sx, -1, 0.013, 3);
      if (!lod) put(sx < 0 ? 'indL' : 'indR', onF(h, [[0.66, 0.43], [0.8, 0.445], [0.66, 0.442], [0.8, 0.457]], sx), 3, 1, 0.006, h.FW);
      if (lod < 2) put('grille', onF(h, [[0.55, 0.17], [0.86, 0.2], [0.6, 0.35], [0.9, 0.42]], sx), lod ? 4 : 7, lod ? 2 : 3, 0.005 + far(h), h.FW);
      if (!lod) line(h, 'gloss', [[0.57, 0.27], [0.88, 0.31]], 0.008, sx, -1, 0.012, 5);
      // כונס הצד, ולפניו בומרנג שחור מבריק מראש הדלת עד הסף
      put('grille', onS(h, [[2.8, 0.36], [3.16, 0.38], [2.84, 0.84], [3.2, 0.86]], sx), lod ? 1 : 4, lod ? 3 - lod : 4, 0.005 + far(h), [sx, 0, 0]);
    }
    if (lod < 2) scoop(h, [[3.08, 0.36], [3.32, 0.4], [3.08, 0.9], [3.5, 0.92]], 0.07, { p: 1.2 });
    panel(h, 'gloss', [[2.71, 0.9, 0.006], [2.86, 0.72, 0.012], [2.86, 0.6, 0.012], [2.71, 0.34, 0.006]], [[2.95, 0.92, 0.02], [3.03, 0.73, 0.05], [3.03, 0.58, 0.05], [2.88, 0.34, 0.025]]);
    if (!lod) for (const sx of SX) put('gloss', onS(h, [[2.1, 0.868], [2.72, 0.878], [2.1, 0.876], [2.72, 0.905]], sx), 4, 1, 0.006, [sx, 0, 0]);
    glowF(h, 0.7, 0.53);
    // קפלי המכסה: במה מרכזית שנפתחת מהחרטום אל השמשה, בשני קווים חדים
    if (!lod) put('paint', (u, v) => { const x = [-1, -0.82, -0.4, 0, 0.4, 0.82, 1][Math.round(u * 6)], q = u * 6 - Math.round(u * 6), d = lerp(0.36, 1.27, v), w = lerp(0.2, 0.56, v), e = Math.abs(x) === 1 ? 0 : 0.02 * Math.min(1, v * 5), p = h.T(d, x * w + q * 0.01); return p && [p[0], p[1] + e + 0.001, p[2]]; }, 6, 5, 0, h.UP);
    // תמוכות צפות בצידי השמשה האחורית, ותריסים בסופה
    for (const sx of SX) put('paint', (u, v) => { const d = lerp(2.6, 3.62, v), e = h.S.section(d).pts[18][0], x0 = lerp(0.52, 0.36, v), p = h.T(d, sx * lerp(x0, e, u)); return p && [p[0], p[1] + 0.02 * (1 - u) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1)) + 0.003, p[2]]; }, lod ? 1 : 3, lod ? 2 : 8, 0.002 + far(h, 0.006), h.UP);
    if (lod < 2) for (let k = 0; k < (lod ? 2 : 4); k++) put('gloss', (u, v) => { const d = 3.0 + k * (lod ? 0.2 : 0.1) + v * 0.06, p = h.T(d, (u - 0.5) * 0.74); return p && [p[0], p[1] + 0.012 + 0.014 * v, p[2]]; }, lod ? 1 : 3, 1, 0.002 + far(h, 0.006), h.UP);
    // האחור: שני פנסים מרובעים בכל צד בתוך חריץ שחור, פגוש כהה, ארבעה מפלטים במרכז
    for (const sx of SX) {
      if (lod < 2) put('gloss', onR(h, [[0.36, 0.715], [0.88, 0.735], [0.33, 0.875], [0.88, 0.893]], sx), lod ? 2 : 6, lod ? 1 : 3, 0.004 + far(h), h.RW);
      for (const [k, x, y] of [[0, 0.5, 0.798], [1, 0.755, 0.812]]) {
        const G = (q, e = 0) => [[x - 0.105 * q, y - 0.05 * q, y + 0.058 * q], [x - 0.06 * q, y - 0.056 * q - e, y + 0.062 * q], [x + 0.085 * q, y - 0.04 * q, y + 0.068 * q], [x + 0.105 * q, y - 0.015 * q, y + 0.055 * q]];
        if (lod) { shape(h, 'tail', [G(1)[0], G(1)[3]], sx, 1, 0.012 + far(h)); continue; }
        shape(h, 'tail', G(1), sx, 1, 0.012, 0, 2);
      }
      if (!lod) { put(sx < 0 ? 'indL' : 'indR', onR(h, [[0.66, 0.728], [0.86, 0.736], [0.66, 0.742], [0.86, 0.75]], sx), 3, 1, 0.014, h.RW); put('rev', onR(h, [[0.4, 0.722], [0.6, 0.727], [0.4, 0.736], [0.6, 0.741]], sx), 3, 1, 0.014, h.RW); }
      put('grille', onR(h, [[0.3, 0.19], [0.74, 0.19], [0.33, 0.44], [0.86, 0.5]], sx), lod ? 1 : 4, lod ? 1 : 2, 0.005 + far(h), h.RW);
    }
    glowR(h, 0.63, 0.805);
    put('grille', (u, v) => h.R((u - 0.5) * 2 * lerp(0.3, 0.33, v), lerp(0.19, 0.44, v)), lod ? 1 : 4, lod ? 1 : 2, 0.005 + far(h), h.RW);
    if (lod < 2) for (const x of [-0.23, -0.115, 0.115, 0.23]) pipe(h, x, 0.36, 0.05, 8, { out: 0.02 });
    if (!lod) for (const x of [-0.6, -0.42, 0.42, 0.6]) { const p = h.R(x, 0.27); h.box('trim', x, 0.265, p[2] - 0.06, 0.014, 0.15, 0.24); }
    // שפת זנב: עולה מהסיפון, עם פס שחור מאחור
    if (lod < 2) { const w = 0.7, y1 = (u) => 1.07 - 0.09 * Math.pow(Math.abs(u - 0.5) * 2, 6), at = (u, v) => { const x = (u - 0.5) * 2 * w, p = h.T(4.2, x); return p && [x, lerp(p[1] + 0.002, y1(u), v * v), h.z(lerp(4.2, 4.47, v))]; };
      put('paint', at, lod ? 2 : 8, lod ? 1 : 3, 0, h.UP); put('gloss', (u, v) => { const p = at(u, 1); return p && [p[0], p[1] - 0.05 * (1 - v), p[2]]; }, lod ? 2 : 8, 1, 0, h.RW); }
  },
  hyperev(h) {
    const { put, lod } = h; liner(h);
    // הלהב בצורת C: מהעמוד האחורי, מאחורי הדלת, אל הסף — ובתוכו פתח האוויר
    const N = lod ? 5 - lod : 8, arc = (rx, ry, o) => Array.from({ length: N + 1 }, (_, i) => { const t = lerp(1.6, 4.62, i / N), k = Math.sin((Math.PI * i) / N); return [3.3 + rx * Math.cos(t), 0.625 + ry * Math.sin(t), o * k]; });
    const A = arc(0.6, 0.31, 0), Q = arc(0.4, 0.24, 0.075), n = N, at = (P, t) => { const x = t * n, i = Math.min(n - 1, Math.floor(x)); return [0, 1].map((j) => lerp(P[i][j], P[i + 1][j], x - i)); };
    for (const sx of SX) {
      put('grille', (u, v) => { const [d, y] = at(arc(0.5, 0.3, 0), u); return h.SD(lerp(d, 3.335, v), y, sx); }, n, lod ? 1 : 2, 0.004 + far(h), [sx, 0, 0]);
      if (!lod) for (const y of [0.5, 0.62, 0.74]) put('satin', onS(h, [[2.95, y], [3.32, y], [2.95, y + 0.016], [3.32, y + 0.016]], sx), 2, 1, 0.012, [sx, 0.3, 0]);
      if (!lod) put('silver', (u, v) => { const a = at(Q, u), q = h.SD(a[0], a[1], sx), o = 0.075 * Math.sin(Math.PI * u) + 0.004, m = lerp(-0.012, 0.004, v), c = [3.3, 0.625], l = Math.hypot(a[0] - c[0], a[1] - c[1]); return [q[0] + sx * o, q[1] + ((c[1] - a[1]) / l) * m, q[2] + ((c[0] - a[0]) / l) * m]; }, 16, 1, 0.004, [sx, 0, 0]);
    }
    panel(h, 'paint', A, Q);
    // חזית: פס שחור דק לכל הרוחב, ובכל צד ארבעה פנסים קטנים בשורה
    const yb = (x) => 0.475 + 0.045 * Math.pow(Math.abs(x) / 0.9, 2);
    put('gloss', (u, v) => { const x = (u - 0.5) * 1.84, a = Math.abs(x); return h.F(x, yb(x) + (v - 0.5) * lerp(0.03, 0.075, Math.min(1, Math.max(0, (a - 0.3) / 0.25)))); }, lod ? 8 - 2 * lod : 24, lod ? 1 : 2, 0.004 + far(h), h.FW);
    for (const sx of SX) {
      if (lod) put('head', (u, v) => { const x = lerp(0.48, 0.88, u); return h.F(sx * x, yb(x) + (v - 0.5) * 0.045); }, 2, 1, 0.012 + far(h), h.FW, (u, v) => [u, v]);
      else {
        for (let k = 0; k < 4; k++) put('head', (u, v) => { const x = 0.485 + k * 0.103 + u * 0.082; return h.F(sx * x, yb(x) + 0.006 + (v - 0.5) * 0.036); }, 3, 1, 0.009, h.FW, (u, v) => [u, v]);
        put('drl', (u, v) => { const x = lerp(0.46, 0.9, u); return h.F(sx * x, yb(x) - 0.026 + (v - 0.5) * 0.008); }, 10, 1, 0.01, h.FW);
        put(sx < 0 ? 'indL' : 'indR', (u, v) => { const x = lerp(0.34, 0.44, u); return h.F(sx * x, yb(x) + (v - 0.5) * 0.014); }, 3, 1, 0.01, h.FW);
      }
      if (lod < 2) put('grille', onF(h, [[0.66, 0.17], [0.84, 0.2], [0.74, 0.37], [0.9, 0.385]], sx), lod ? 2 : 5, lod ? 1 : 2, 0.005 + far(h), h.FW);
    }
    glowF(h, 0.68, 0.5);
    // פתח רחב וקמור במכסה
    if (lod < 2) put('grille', (u, v) => { const q = (u - 0.5) * 2, x = q * lerp(0.38, 0.5, v); return h.T(lerp(0.68, 0.86, v) + 0.13 * q * q, x); }, lod ? 2 : 10, lod ? 1 : 2, 0.004 + far(h, 0.008), h.UP);
    if (!lod) put('gloss', (u, v) => h.T(4.13 + 0.014 * v - 0.12 * Math.pow((u - 0.5) * 2, 2), (u - 0.5) * 1.36), 12, 1, 0.003, h.UP); // קו הכנף הפעילה
    // האחור: פס אור דק אחד לכל הרוחב בתוך פס שחור, ודיפיוזר פתוח
    const yt = (x) => 0.675 + 0.03 * Math.pow(Math.abs(x) / 0.9, 2);
    put('gloss', (u, v) => { const x = (u - 0.5) * 1.8; return h.R(x, yt(x) + lerp(-0.05, 0.045, v)); }, lod ? 6 - 2 * lod : 18, lod ? 1 : 2, 0.004 + far(h), h.RW);
    put(lod ? 'tail' : 'tailLed', (u, v) => { const x = (u - 0.5) * 1.74; return h.R(x, yt(x) + 0.012 + (v - 0.5) * (lod ? 0.03 : 0.018)); }, lod ? 6 - lod : 22, 1, 0.01 + far(h), h.RW);
    for (const sx of SX) {
      if (!lod) { put('tail', (u, v) => { const x = lerp(0.52, 0.87, u); return h.R(sx * x, yt(x) - 0.026 + (v - 0.5) * 0.026); }, 6, 1, 0.01, h.RW, (u, v) => [u, v]); put(sx < 0 ? 'indL' : 'indR', (u, v) => { const x = lerp(0.36, 0.5, u); return h.R(sx * x, yt(x) - 0.026 + (v - 0.5) * 0.018); }, 3, 1, 0.01, h.RW); put('rev', (u, v) => { const x = lerp(0.22, 0.34, u); return h.R(sx * x, yt(x) - 0.026 + (v - 0.5) * 0.018); }, 3, 1, 0.01, h.RW); }
      put('grille', onR(h, [[0.34, 0.21], [0.64, 0.21], [0.34, 0.53], [0.82, 0.55]], sx), lod ? 1 : 5, lod ? 1 : 3, 0.005 + far(h), h.RW);
      if (!lod) for (const x of [0.36, 0.5, 0.64]) { const p = h.R(sx * x, 0.42); h.box('trim', sx * x, 0.39, p[2] - 0.08, 0.014, 0.28, 0.22, 0, 0.36); }
    }
    glowR(h, 0.7, 0.685);
    if (lod < 2) put('grille', (u, v) => h.R((u - 0.5) * 0.7, lerp(0.21, 0.48, v)), lod ? 1 : 4, lod ? 1 : 2, 0.005 + far(h), h.RW);
  },
};
// חישוקים
export const RIMS = (M, FIN) => ({
  // רוטור: שבעה להבי אוויר רחבים ומעוקלים על רקע שחור
  rotor: { ar: 0.78, lip: 0.9, tyre: 'sport', sp: { n: 7, kind: 'swirl', wH: 0.075, wL: 0.235, dep: 0.13, th: 0.03, st: 2, pw: 1.3 }, face: FIN.aeroL, side: FIN.black, lipF: FIN.black, cap: FIN.black, ring: FIN.black, disc: 0.86, lugs: 5, hub: 0.22, hubF: FIN.black },
  // קלשון: חמישה חישורים שכל אחד נפתח לשלוש שיניים
  trident: { ar: 0.77, lip: 0.9, tyre: 'sport', cover: 'trident', lipF: FIN.mach, lugs: 5, draw(k) {
    const { B, rimR, rIn, xl, lv, sh, TAU, lathe, fan, brake, spoke, hub, r, h } = k, F = FIN.silver, D = FIN.graphD, xh = xl - rimR * 0.24, hr = rimR * 0.26;
    if (lv === 2) { lathe(B, [[rIn, xl], [hr, xh + 0.01], [0, xh + 0.016]], 10, (i, j) => (i ? sh(F, 0.6) : j % 2 ? sh(D, 0.4) : F)); return; }
    if (lv === 0) brake(B, rimR, r - rimR, 0.86, xh - 0.048, h, 16); else fan(B, xh - 0.03, rimR - 0.02, 10, M('#0c0d0e', 0, 0.8), 1);
    const o = { face: F, side: D, bev: F, th: 0.034, k0: 0.7, topOnly: lv > 0 }, r0 = hr * 0.8, at = (p, t, w) => ({ phi: p, rho: r0 + (rIn - r0) * t, x: xh + (xl - 0.004 - xh) * Math.pow(t, 1.3), w: rimR * w });
    for (let q = 0; q < 5; q++) {
      const p = (q / 5) * TAU;
      spoke(B, [at(p, 0, 0.13), at(p, 0.36, 0.1)], o);
      for (const g of lv ? [-1, 1] : [-1, 0, 1]) { const rho = (t) => r0 + (rIn - r0) * t; spoke(B, [at(p + (g * rimR * 0.075) / rho(0.32), 0.32, 0.034), at(p + (g * rimR * 0.27) / rho(1), 1, g ? 0.05 : 0.032)], o); }
    }
    hub(B, hr, 0.034, xh, { cap: FIN.black, ring: FIN.mach, face: F }, lv ? 8 : 12, lv);
  } },
  // כוכב: חמישה חישורי Y שהענפים שלהם נפגשים בשפה
  star5: { ar: 0.78, lip: 0.92, tyre: 'sport', sp: { n: 5, kind: 'y', wH: 0.1, wL: 0.055, gap: 0.5, dep: 0.26, th: 0.034, st: 1, pw: 1.3 }, face: M('#868d95', 0.8, 0.28), side: FIN.black, lipF: FIN.gun, cap: FIN.black, ring: FIN.mach, disc: 0.88, lugs: 5, hub: 0.24, hubF: FIN.black },
  // חיוג טלפון: דיסק עם חמישה חורים עגולים
  dial: { ar: 0.76, lip: 0.88, tyre: 'sport', cover: 'dial', lipF: FIN.mach, lugs: 5, disc: 0.8, draw(k) {
    const { B, rimR, rIn, xl, lv, quadF, P3, sh, TAU, lathe, fan, brake, r, h } = k, F = FIN.hyper, S = M('#23262a', 0.5, 0.4), xf = xl - 0.03, n = 5, rc = rIn * 0.63, rh = rIn * 0.265;
    if (lv === 2) { lathe(B, [[rIn, xl - 0.004], [rIn * 0.42, xf], [0, xf + 0.01]], 8, (i, j) => (i ? F : j % 2 ? sh(F, 0.12) : F)); return; }
    if (lv === 0) brake(B, rimR, r - rimR, 0.84, xf - 0.09, h, 16); else fan(B, xf - 0.05, rIn, 10, M('#0a0b0c', 0, 0.8), 1);
    const m = lv ? 5 : 12, X = (rho) => xf + 0.022 * (1 - Math.min(1, rho / rIn));
    for (let q = 0; q < n; q++) {
      const a0 = (q / n) * TAU, P = [], Q = [];
      for (let i = 0; i <= m; i++) {
        const t = (i / m) * TAU, dx = Math.cos(t), dy = Math.sin(t); // dx — החוצה, dy — לצד
        P.push([rc + dx * rh, dy * rh]);
        // מרכז החור אל גבול הגזרה: עיגול השפה, או קו האמצע שבין החורים
        let lo = rh, hi = rIn; for (let j = 0; j < 14; j++) { const s = (lo + hi) / 2, x = rc + dx * s, y = dy * s, ok = Math.hypot(x, y) < rIn && Math.hypot(x, y) > rIn * 0.17 && Math.abs(Math.atan2(y, x)) < Math.PI / n; if (ok) lo = s; else hi = s; }
        Q.push([rc + dx * lo, dy * lo]);
      }
      const V = ([x, y], o = 0) => { const rho = Math.hypot(x, y); return P3(X(rho) - o, rho, a0 + Math.atan2(y, x)); };
      for (let i = 0; i < m; i++) {
        quadF(B, [V(P[i]), V(P[i + 1]), V(Q[i + 1]), V(Q[i])], F, [1, 0, 0]);
        if (!lv) { const c = V([rc, 0]), a = V(P[i]); quadF(B, [V(P[i]), V(P[i + 1]), V(P[i + 1], 0.045), V(P[i], 0.045)], [F, F, S, S], [0, c[1] - a[1], c[2] - a[2]]); }
      }
    }
    lathe(B, [[rIn * 0.2, X(0) - 0.012], [rIn * 0.17, X(0) + 0.008], [0, X(0) + 0.012]], lv ? 6 : 10, [F, FIN.black], new Set([1]));
  } },
});
