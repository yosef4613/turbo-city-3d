// r9-cars-b — הגאומטריה המיוחדת של הדגמים ב-looks_b.js. ds.xb — השם כאן. בלי חומר, טקסטורה או קריאת ציור נוספת: אותן ארבע רשתות.
//   EXTRA[xb].car(h)  — ואן / טנדר (kind 'car'), אחרי carTrim (L0) או lodTrim (L1, L2)
//   EXTRA[xb].cab(h)  — קבינה של משאית, במערכת של הקבינה (z = d − S.L/2)
//   EXTRA[xb].back(h) — מרכב המשאית במקום truckBack; מחזירה true אם בנתה (אחרת נבנה הרגיל)
//   EXTRA[xb].body(h) — תוספת למרכב הרגיל, במערכת של הרכב השלם
// h = { S, info, B, glows, sf, level, z, dm, W, L }. level 0 — קרוב, 1 — ביניים, 2 — רחוק. ברמות 1–2 הכול ב-B.shell / B.lights / B.glass (לא ב-B.detail).
import { surf } from './body.js';

// ==== עזרים משותפים ====


// ==================================================================================================================
// ---- קבוצה 1 ----
const X1 = {
};


// ==================================================================================================================
// ---- קבוצה 2 ----
import { patch as g2p, markDoor as g2mark, nowAt as g2now, doorPlan as g2doors, glassZones as g2zones } from './trim.js';
import { lin as g2lin, LG as g2LG } from './geo.js';
const g2f = (c) => ({ c: g2lin(c), m: 0 }), g2paint = { c: [1, 1, 1], m: 1 };
const G2A = { gloss: { c: g2lin('#0a0b0d'), mr: [0.1, 0.12] }, black: { c: g2lin('#141518'), mr: [0, 0.6] }, metal: { c: g2lin('#a9b0b6'), mr: [0.85, 0.35] }, dark: { c: g2lin('#4a4f55'), mr: [0.7, 0.45] }, yellow: { c: g2lin('#f2b400'), mr: [0, 0.45] } };
// קו דק (תפר) על הדופן: מ-(d0, y0) אל (d1, y1) · g2back — על הדופן האחורית
const g2seam = (h, sx, d0, y0, d1, y1, n = 3, w = 0.008) => { const v = Math.abs(d1 - d0) < Math.abs(y1 - y0); g2p(h.B.detail, (u, t) => { const o = (t - 0.5) * w; return h.sf.S(d0 + (d1 - d0) * u + (v ? o : 0), y0 + (y1 - y0) * u + (v ? 0 : o), sx); }, n, 1, 0.0035, G2A.black, [sx, 0, 0]); };
const g2back = (h, x0, y0, x1, y1, n = 3, w = 0.008, a = G2A.black, off = 0.0045) => { const v = Math.abs(x1 - x0) < Math.abs(y1 - y0); g2p(h.B.detail, (u, t) => { const o = (t - 0.5) * w; return h.sf.R(x0 + (x1 - x0) * u + (v ? o : 0), y0 + (y1 - y0) * u + (v ? 0 : o)); }, n, 1, off, a, [0, 0, 1]); };
// דלתות אחוריות של ואן: מסגרת, צירים בולטים וידית (התפר האמצעי והחלונות — trim.js)
function g2barn(h, xo) {
  const { B, sf, S } = h, { y0, y1 } = h.info.ds.rearDoors;
  for (const sx of [-1, 1]) {
    g2back(h, sx * xo, y0, sx * xo, y1, 4);
    for (const y of [y0 + 0.16, (y0 + y1) / 2 + 0.06, y1 - 0.14]) { const p = sf.R(sx * (xo + 0.012), y); B.detail.cyl(p[0], y, p[2] + 0.008, 0.014, 0.014, 0.1, 'y', G2A.dark, 6, true); }
  }
  g2back(h, -xo, y0, xo, y0, 6);
  const p = sf.R(0.1, S.belt - 0.02); B.detail.box(0.1, S.belt - 0.02, p[2] + 0.014, 0.05, 0.16, 0.03, G2A.gloss);
}
// דלת הזזה: תפר, מסילה שקועה וידית. right — רק בימין
function g2slide(h, d0, d1, y0, y1, yr, sides = [1]) {
  for (const sx of sides) {
    g2seam(h, sx, d1, y0 + 0.4, d1, y1, 4); g2seam(h, sx, d0, y1, d1, y1, 2);
    g2p(h.B.detail, (u, v) => h.sf.S(d1 + (h.S.L - 0.2 - d1) * u, yr + (v - 0.5) * 0.03, sx), 3, 1, 0.004, G2A.gloss, [sx, 0, 0]);
    const p = h.sf.S(d0 + 0.16, yr - 0.05, sx); h.B.detail.box(p[0] + sx * 0.008, p[1], p[2], 0.024, 0.032, 0.15, G2A.gloss);
  }
}
// צביעה מחדש של פאות הגוף (בלי משולשים): pick(d, y, |x|, y הכי נמוך, |נורמל x|) → צבע או null
function g2tint(h, pick) {
  const B = h.B.shell, P = B._pos, half = h.L / 2;
  for (let i = 0; i + 2 < h.n0; i += 3) {
    if (!B._msk[i]) continue;
    const c = pick((P[i * 3 + 2] + P[i * 3 + 5] + P[i * 3 + 8]) / 3 + half, (P[i * 3 + 1] + P[i * 3 + 4] + P[i * 3 + 7]) / 3, Math.abs(P[i * 3] + P[i * 3 + 3] + P[i * 3 + 6]) / 3, Math.min(P[i * 3 + 1], P[i * 3 + 4], P[i * 3 + 7]), Math.abs(B._nor[i * 3]));
    if (c) for (let j = i; j < i + 3; j++) { B._msk[j] = 0; B._col.set(c, j * 3); }
  }
}
// רמות 1–2: תחתית הרכב השטוחה (לא נראית מרחוק) — שני משולשים במקום עשרות
function g2under(h) {
  const B = h.B.shell, P = B._pos, y0 = h.S.gc + 0.09; let k = 0;
  const A = [['pos', 3], ['nor', 3], ['uv', 2], ['col', 3], ['msk', 1], ['mr', 2], ['grp', 1], ['ao', 1], ['tint', 1]];
  for (let i = 0; i + 2 < B.n; i += 3) {
    if (!B._msk[i] && P[i * 3 + 1] < y0 && P[i * 3 + 4] < y0 && P[i * 3 + 7] < y0 && B._nor[i * 3 + 1] < -0.6) continue;
    if (k !== i) for (const [n, w] of A) B['_' + n].copyWithin(k * w, i * w, (i + 3) * w);
    k += 3;
  }
  B.n = k;
  const x = h.W * 0.42, z0 = h.z(0.3), z1 = h.z(h.L - 0.2), y = h.S.gc + 0.03;
  B.quad([-x, y, z0], [x, y, z0], [x, y, z1], [-x, y, z1], g2f('#121315'));
}
// רמות 1–2: תחתית, חלון אחורי [[x0, x1, y0, y1]…] ופתח הפגוש — כך שהחזית והאחור נשארים של הדגם מרחוק
function g2far(h, win) {
  const { B, S, sf, W } = h, bl = g2f('#0b0c0e'), lo = (h.info.ds.face || {}).low, Y = (f) => S.gc + (S.nose - S.gc) * f;
  g2under(h);
  for (const [x0, x1, y0, y1] of win) { // לוח שטוח מעל הפח הגס
    const Z = (y) => Math.max(...[0, 0.35, 0.7, 1].map((k) => (sf.R(x1 * k, y) || [0, 0, 0])[2])), a = Z(y0), b = Z(y1), m = Math.max(0, Z((y0 + y1) / 2) - (a + b) / 2) + 0.018;
    B.shell.quad([x0, y0, a + m], [x1, y0, a + m], [x1, y1, b + m], [x0, y1, b + m], bl);
  }
  if (lo) g2p(B.shell, (u, v) => sf.F((u - 0.5) * 2 * W * (lo.w[0] + (lo.w[1] - lo.w[0]) * v), Y(lo.y[0]) + (Y(lo.y[1]) - Y(lo.y[0])) * v), h.level === 1 ? 4 : 2, 1, h.level === 1 ? 0.014 : 0.03, bl, [0, 0, -1]);
}
// זכוכית כהה (פרטיות) מאחור: אותם משולשים, אטומים
const g2priv = (h, d0) => { const B = h.B.glass; for (let i = 0; i + 2 < B.n; i += 3) if (B._tint[i] === 1 && (B._pos[i * 3 + 2] + B._pos[i * 3 + 5] + B._pos[i * 3 + 8]) / 3 + h.L / 2 > d0) B._tint[i] = B._tint[i + 1] = B._tint[i + 2] = 2; };
const X2 = {
  g2svc: { car(h) {
    const { B, S, z, level: lv } = h, d = S.k1 + 0.25, y = S.ytop(d) + 0.01;
    // גשר אור כתום
    if (lv) { g2far(h, [[-0.62, 0.62, 1.33, 1.68]]); B.lights.box(0, y + 0.07, z(d), 1.28, 0.13, 0.2, { c: g2lin('#ff9a10'), mr: [0, 0.1], g: g2LG.aux }); return; }
    B.detail.box(0, y + 0.02, z(d), 1.34, 0.05, 0.24, G2A.black);
    for (const s of [-1, 1]) {
      const a = { c: g2lin('#ff9a10'), mr: [0, 0.1], g: g2LG.aux };
      B.lights.cbox(s * 0.33, y + 0.09, z(d), 0.6, 0.1, 0.2, 0.03, a); h.glows.push({ p: [s * 0.33, y + 0.1, z(d)], n: [0, 1, 0], size: 0.55, g: g2LG.aux, col: '#ffa020', omni: true });
    }
    g2barn(h, 0.78); g2slide(h, 2.47, 3.6, 0.42, 1.8, 1.13);
  } },
  g2custom: { car(h) {
    if (h.level) { g2far(h, [[-0.64, 0.64, 1.4, 1.81]]); return; }
    g2barn(h, 0.8); g2slide(h, 2.5, 3.62, 0.44, 1.92, 1.2);
  } },
  g2atak: { car(h) {
    const { B, S, sf, level: lv, z, W } = h, FW = [0, 0, -1], bl = lv ? g2f('#0b0c0e') : null, far = lv ? 0.014 : 0;
    h.n0 = B.shell.n; g2tint(h, (d, y) => (d < (lv === 2 ? 0.9 : 0.72) && y > (d < 0.3 ? 1.07 : S.ySh(d) - 0.004) ? g2lin('#0a0b0d') : null)); // מסכה שחורה סביב השמשה
    g2priv(h, 1.24);
    if (!lv) for (const sx of [-1, 1]) g2p(B.lights, (u, v) => sf.F(sx * (0.66 + 0.22 * u), 0.72 + 0.14 * v), 5, 2, 0.02, { c: g2lin('#dfe5ea'), mr: [0, 0.2], g: g2LG.head }, FW, (u, v) => [u, v]); // העדשה מעל הבית
    // בית שחור לפנסי הבומרנג, מתחת לפנס
    for (const sx of [-1, 1]) g2p(lv ? B.shell : B.detail, (u, v) => { const y = 0.6 + 0.5 * v; return sf.F(sx * W * ((0.265 + 0.05 * v) * (1 - u) + (0.452 + 0.028 * v) * u), y); }, lv ? 2 : 5, lv ? 1 : 3, lv ? 0.006 : 0.0035, lv ? bl : G2A.gloss, FW);
    if (lv) g2far(h, [[-0.88, 0.88, 1.32, 2.48]]);
    else for (const sx of [-1, 1]) for (const d of [2.44, 3.72, 5.0]) g2p(B.detail, (u, v) => sf.S(d + (u - 0.5) * 0.07, 1.26 + 1.02 * v, sx), 1, 2, 0.004, G2A.gloss, [sx, 0, 0]); // עמודים שחורים דקים
    // לוח היעד מעל השמשה
    const yd = 2.3;
    g2p(lv ? B.shell : B.detail, (u, v) => sf.F((u - 0.5) * W * 0.66, yd + v * 0.2), lv ? 2 : 6, 1, 0.006 + far, lv ? bl : G2A.gloss, FW);
    for (const [x0, x1] of lv ? [[-0.27, 0.27]] : [[-0.29, -0.2], [-0.14, 0.12], [0.16, 0.29]]) g2p(B.lights, (u, v) => sf.F((x0 + (x1 - x0) * u) * W, yd + 0.065 + v * 0.07), 1, 1, 0.012 + far * 1.6, { c: g2lin('#e08a10'), mr: [0, 0.3], g: g2LG.aux }, FW);
    // תיבת הסוללות על הגג
    const zc = z(3.55), y = 2.62;
    if (lv) B.shell.box(0, y + 0.06, zc, W * 0.66, 0.16, 3.1, g2paint);
    else {
      B.shell.cbox(0, y + 0.07, zc, W * 0.66, 0.17, 3.1, 0.05, g2paint, { top: [0.9, 0.95] });
      for (const k of [-1, 0, 1]) B.detail.box(0, y + 0.158, zc + k * 0.9, W * 0.42, 0.012, 0.5, G2A.black);
    }
    // דלת הנוסעים (ימין): זכוכית כמעט עד הרצפה, תפר אמצעי ומוט אחיזה
    const q = g2doors(S, h.info).front, a = q.c0 + 0.07, b = q.c1 - 0.06, y0 = q.y0 + 0.12, y1 = 1.38, n0 = g2now(B);
    g2p(lv ? B.shell : B.glass, (u, v) => sf.S(a + (b - a) * u, y0 + (y1 - y0) * v, 1), lv ? 1 : 3, lv ? 1 : 3, 0.007 + far, lv ? bl : { t: 2 }, [1, 0, 0]);
    if (!lv) {
      g2p(B.detail, (u, v) => sf.S((a + b) / 2 + (u - 0.5) * 0.03, y0 + (y1 - y0) * v, 1), 1, 3, 0.011, G2A.gloss, [1, 0, 0]);
      const p = sf.S((a + b) / 2 + 0.07, 0.95, 1); B.detail.cyl(p[0] + 0.03, 0.98, p[2], 0.012, 0.012, 0.6, 'y', G2A.yellow, 6, true);
      g2mark(B, n0, 2);
    }
  } },
  g2camper: { car(h) {
    const { B, S, sf, level: lv, z, info } = h, tone = g2f(info.ds.tone), far = lv ? 0.012 : 0, FW = [0, 0, -1];
    h.n0 = B.shell.n; g2tint(h, (d, y, x, y0, nx) => (d < S.k0 + 0.3 && (y0 > 0.95 || (nx < 0.45 && y > 0.93) || (d < 0.3 && y > 0.8 && x < 0.5)) ? tone.c : null)); // החזית מעל הפנסים בגוון העליון
    for (let i = 0, P = B.shell._pos; i + 2 < h.n0; i += 3) { // הדלת האחורית מתחת לחלון — בצבע הרכב
      const y = [1, 4, 7].map((k) => P[i * 3 + k]), z0 = Math.min(P[i * 3 + 2], P[i * 3 + 5], P[i * 3 + 8]);
      if (!B.shell._msk[i] && z0 > h.L / 2 - 0.3 && Math.min(...y) < 0.95 && Math.min(...y) > 0.4) for (let j = i; j < i + 3; j++) { B.shell._msk[j] = 1; B.shell._col.set([1, 1, 1], j * 3); }
    }
    g2priv(h, 2.33);
    // קו V: הגוון העליון יורד מהפנסים אל הסמל והפגוש
    const V = [[0.47, 0.07], [0.79, 0.545], [0.97, 0.545]], n = lv ? 1 : 3;
    for (const [[y0, w0], [y1, w1]] of [[V[0], V[1]], [V[1], V[2]]]) g2p(B.shell, (u, v) => sf.F((u - 0.5) * 2 * (w0 + (w1 - w0) * v), y0 + (y1 - y0) * v), lv ? 2 : 5, y0 < 0.5 ? n : 1, 0.003 + far * 0.6, tone, FW);
    if (!lv) for (const sx of [-1, 1]) g2p(B.shell, (u, v) => sf.F(sx * (0.53 + 0.38 * u), 0.912 + 0.085 * v) || sf.S(0.2, 0.912 + 0.085 * v, sx), lv ? 2 : 4, 1, 0.004 + far * 0.6, tone, FW); // מעל הפנסים
    if (lv < 2) g2p(B.lights, (u, v) => sf.F((u - 0.5) * 1.12, 0.878 + 0.013 * v), lv ? 2 : 8, 1, 0.016 + far, { c: [1, 1, 1], mr: [0, 0.3], g: g2LG.head }, FW); // פס האור
 if (!lv) { const p = sf.F(0.02, 0.865); B.detail.cyl(0, 0.925, p[2] - 0.006, 0.095, 0.088, 0.05, 'z', G2A.metal, 14); } // עיגול במרכז — סמל בדיוני
    // העמוד האחורי: לבן, עם שפה מעוגלת לחלון ושלושה חריצים
    for (const sx of [-1, 1]) {
      const q = [sx, 0, 0], y0 = S.belt + 0.012, y1 = 1.74, c = (v) => Math.pow(Math.abs(v * 2 - 1), 3) * 0.11;
      g2p(B.shell, (u, v) => { const a = 4.27 + (lv ? 0 : -c(v)) + 0.1 * v; return sf.S(a + (4.58 - a) * u, y0 + (y1 - y0) * v, sx); }, lv ? 1 : 2, lv ? 1 : 5, 0.006 + far, tone, q);
      if (!lv) for (const k of [0, 1, 2]) g2p(B.detail, (u, v) => sf.S(4.35 + u * 0.12, 1.25 + k * 0.05 + v * 0.02, sx), 2, 1, 0.012, G2A.gloss, q);
    }
    // גג נפתח: רווח כהה דק, ומעליו מכסה נמוך
    const zc = z(3.15), len = 2.7, w = 1.3, y = S.ytop(3.15);
    if (lv) { g2far(h, [[-0.76, 0.76, 1.2, 1.78]]); B.shell.box(0, y + 0.045, zc, w, 0.09, len, tone); return; }
    else { B.shell.box(0, y + 0.006, zc, w - 0.05, 0.04, len - 0.06, g2f('#15171a')); B.shell.cbox(0, y + 0.066, zc, w, 0.09, len, 0.04, tone, { top: [0.9, 0.93] }); }
    // סוכך מגולגל בצד ימין
    const e = S.section(3.1).pts[18], ax = e[0] + 0.05, ay = e[1] - 0.005;
    B.detail.cyl(ax, ay, z(3.1), 0.048, 0.048, 2.3, 'z', { c: g2lin('#3a3e43'), mr: [0.2, 0.5] }, 10);
    for (const s of [-1, 1]) B.detail.box(ax, ay, z(3.1 + s * 1.16), 0.105, 0.105, 0.04, G2A.black);
  } },
};


// ==================================================================================================================
// ---- קבוצה 3 ----
const X3 = {
};


// ==================================================================================================================
// ---- קבוצה 4 ----
const X4 = {
};


// ==================================================================================================================
// ---- קבוצה 5 ----
const X5 = {
};


// ==================================================================================================================
// ---- קבוצה 6 ----
const X6 = {
};


// ==================================================================================================================
const EXTRA = { ...X1, ...X2, ...X3, ...X4, ...X5, ...X6 };
const call = (part, S, info, B, glows, level) => {
  const x = info.ds && info.ds.xb && EXTRA[info.ds.xb], f = x && x[part];
  return f ? f({ S, info, B, glows, sf: surf(S), level, z: (d) => d - S.L / 2, dm: info.d, W: S.W, L: S.L }) : false;
};
export const extraB = (part, S, info, B, glows, level) => { call(part, S, info, B, glows, level); };
export const backB = (S, info, B, glows, level) => call('back', S, info, B, glows, level) === true;
