// r9-cars-b — הגאומטריה המיוחדת של הדגמים ב-looks_b.js. ds.xb — השם כאן. בלי חומר, טקסטורה או קריאת ציור נוספת: אותן ארבע רשתות.
//   EXTRA[xb].car(h)  — ואן / טנדר (kind 'car'), אחרי carTrim (L0) או lodTrim (L1, L2)
//   EXTRA[xb].cab(h)  — קבינה של משאית, במערכת של הקבינה (z = d − S.L/2)
//   EXTRA[xb].back(h) — מרכב המשאית במקום truckBack; מחזירה true אם בנתה (אחרת נבנה הרגיל)
//   EXTRA[xb].body(h) — תוספת למרכב הרגיל, במערכת של הרכב השלם
// h = { S, info, B, glows, sf, level, z, dm, W, L }. level 0 — קרוב, 1 — ביניים, 2 — רחוק. ברמות 1–2 הכול ב-B.shell / B.lights / B.glass (לא ב-B.detail).
import { surf } from './body.js';
import { lin, LG } from './geo.js';
import { patch, doorPlan, nowAt, markDoor } from './trim.js';

// ==== עזרים משותפים ====


// ==================================================================================================================
// ---- קבוצה 1 ----
const g1lerp = (a, b, t) => a + (b - a) * t;
const G1P = { c: [1, 1, 1], m: 1 }, G1K = { c: lin('#0b0c0e'), m: 0 }; // צבע הרכב, שחור מבריק (ברשת הצבע)
const G1D = { c: lin('#1f2225'), mr: [0, 0.6] }, G1B = { c: lin('#0c0d0f'), mr: [0, 0.45] }, G1S = { c: lin('#aeb4ba'), mr: [0.8, 0.35] }, G1M = { c: lin('#a9b8c4'), mr: [0.55, 0.06] };
const G1T = { c: lin('#b3141c'), mr: [0.02, 0.26], g: LG.tail }, G1W = { c: [1, 1, 1], mr: [0, 0.3], g: LG.head };
const g1amb = (sx) => ({ c: lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? LG.indL : LG.indR });
const FW1 = [0, 0, -1], RW1 = [0, 0, 1];
// לוח מוטבע: שוליים משופעים ברוחב be ומשטח מורם ב-out. at(a, b) — נקודה על הפח, n — לאן הוא פונה
function g1emb(B, at, n, a0, a1, b0, b1, out, be, nu, nv, mat, base = 0.0015) {
  const grid = (p, q, k) => [p, p + Math.sign(q - p) * be, ...Array.from({ length: k - 1 }, (_, i) => g1lerp(p, q, (i + 1) / k)), q - Math.sign(q - p) * be, q];
  const U = grid(a0, a1, nu), V = grid(b0, b1, nv), get = (Q, t) => { const i = Math.min(Q.length - 2, Math.floor(t)); return g1lerp(Q[i], Q[i + 1], t - i); };
  const N = U.length - 1, M = V.length - 1;
  return patch(B, (u, v) => { const s = u * N, t = v * M, k = Math.min(1, s, N - s, t, M - t), p = at(get(U, s), get(V, t)); return p && [p[0] + n[0] * out * k, p[1], p[2] + n[2] * out * k]; }, N, M, base, mat, n);
}
const g1side = (h, sx) => (d, y) => h.sf.S(d, y, sx);
const g1rear = (h) => (x, y) => h.sf.R(x, y);
// תפר דק בצד לאורך קו [d, y]
const g1seam = (h, sx, pts, w = 0.009) => { for (let i = 1; i < pts.length; i++) { const [d0, y0] = pts[i - 1], [d1, y1] = pts[i], up = Math.abs(d1 - d0) < Math.abs(y1 - y0); patch(h.B.shell, (u, v) => h.sf.S(g1lerp(d0, d1, u) + (up ? (v - 0.5) * w : 0), g1lerp(y0, y1, u) + (up ? 0 : (v - 0.5) * w), sx), up ? 4 : Math.max(2, Math.round(Math.abs(d1 - d0) / 0.5)), 1, 0.0025, G1K, [sx, 0, 0]); } };
// מסילה של דלת הזזה: תעלה שחורה בין שתי שפות
function g1rail(h, sx, d0, d1, y) {
  g1emb(h.B.shell, g1side(h, sx), [sx, 0, 0], d0, d1, y - 0.032, y + 0.032, 0.007, 0.007, 3, 1, G1P);
  patch(h.B.shell, (u, v) => { const p = h.sf.S(g1lerp(d0 + 0.02, d1 - 0.015, u), y - 0.013 + v * 0.026, sx); return [p[0] + sx * 0.0115, p[1], p[2]]; }, 3, 1, 0, G1K, [sx, 0, 0]);
}
// כנף של דלת אחורית: מרווח כהה, לוח נפרד בצבע הרכב, צירים בקצה החיצוני. x0 — אמצע, x1 — ציר
function g1leaf(h, x0, x1, y0, y1, hinges) {
  const R = g1rear(h), B = h.B, s = Math.sign(x1 - x0), out = 0.008;
  patch(B.shell, (u, v) => R(g1lerp(x0 - s * 0.004, x1 + s * 0.012, u), g1lerp(y0 - 0.012, y1 + 0.012, v)), 4, 6, 0.0025, G1K, RW1);
  g1emb(B.shell, R, RW1, x0 + s * 0.004, x1, y0, y1, out, 0.012, 3, 5, G1P, 0.004);
  for (const y of hinges) { const p = R(x1, y); B.detail.box(x1 + s * 0.012, y, p[2] + 0.012, 0.05, 0.085, 0.03, G1D); }
}
const g1pane = (h, x0, x1, y0, y1, o = 0.013) => { const R = g1rear(h), e = 0.022 * Math.sign(x1 - x0); patch(h.B.detail, (u, v) => R(g1lerp(x0 - e, x1 + e, u), g1lerp(y0 - 0.022, y1 + 0.022, v)), 2, 3, o, G1B, RW1); patch(h.B.glass, (u, v) => R(g1lerp(x0, x1, u), g1lerp(y0, y1, v)), 2, 3, o + 0.004, { t: 2 }, RW1); };
const g1handle = (h, x, y, w = 0.16, hh = 0.045) => { const p = h.sf.R(x, y); h.B.detail.cbox(x, y, p[2] + 0.024, w, hh, 0.035, 0.012, G1D); };
const g1step = (h, y, hh, dep, w, mat = G1D) => { const p = h.sf.R(0, y); h.B.detail.cbox(0, y, p[2] + dep / 2 - 0.02, w, hh, dep + 0.04, 0.03, mat); };
// מראת ואן: בית גבוה, שתי זכוכיות (גדולה ורחבת זווית), זרוע ואיתות. m { w, hh, dep, mat, gap, up }
function g1mirror(h, m) {
  const { S, info, B, sf, z } = h, P = doorPlan(S, info), md = Math.max(S.k0 + Math.min(0.2, (S.k1 - S.k0) * 0.22), P.front.c0 + 0.07), y0 = S.ySh(md) + m.up;
  for (const sx of [-1, 1]) {
    const from = nowAt(B), p = sf.S(md, y0 + 0.05, sx), xc = p[0] + sx * (m.gap + m.w / 2), cy = y0 + m.hh / 2, cz = z(md) + 0.05, bk = cz + m.dep / 2;
    (m.mat ? B.detail : B.shell).cbox(xc, cy, cz, m.w, m.hh, m.dep, m.r || 0.035, m.mat || G1P, { top: [0.92, 0.86] });
    for (const q of m.arms || [0.12]) B.detail.box(p[0] + sx * m.gap * 0.5, y0 + m.hh * q, cz, m.gap + 0.08, 0.035, 0.07, G1B);
    const g = (y0g, y1g) => { const a = m.w * 0.42, k = (y) => bk + 0.003 - m.dep * 0.07 * ((y - cy) / m.hh + 0.5), Q = [[xc - a, y0g, k(y0g)], [xc + a, y0g, k(y0g)], [xc + a * 0.94, y1g, k(y1g)], [xc - a * 0.94, y1g, k(y1g)]]; B.detail.quad(...Q, G1M); };
    if (m.two) { g(cy - m.hh * 0.42, cy - m.hh * 0.18); g(cy - m.hh * 0.13, cy + m.hh * 0.42); } else g(cy - m.hh * 0.4, cy + m.hh * 0.42);
    patch(B.lights, (u, v) => [xc + sx * m.w * (0.05 + u * 0.38), cy - m.hh * 0.08 + v * 0.022, cz - m.dep * 0.5], 1, 1, 0.004, g1amb(sx), FW1);
    markDoor(B, from, sx < 0 ? 1 : 2);
  }
}
const X1 = {
  citivan: { car(h) {
    const { B, L, level } = h, SM = level ? B.shell : B.detail, K = level ? { c: G1D.c, m: 0 } : G1D;
    if (level) { if (level === 1) for (const sx of [-1, 1]) patch(SM, (u, v) => h.sf.S(g1lerp(1.36, 3.12, u), g1lerp(0.5, 0.62, v), sx), 2, 1, 0.012, K, [sx, 0, 0]); return; }
    for (const sx of [-1, 1]) {
      const S1 = g1side(h, sx), n = [sx, 0, 0];
      g1emb(SM, S1, n, 1.3, 2.32, 0.5, 0.63, 0.02, 0.018, 2, 1, K); // מגיני צד שחורים: דלת, דלת הזזה, וכנף אחורית
      g1emb(SM, S1, n, 2.37, 3.17, 0.5, 0.63, 0.02, 0.018, 2, 1, K);
      g1emb(SM, S1, n, 4.05, 4.44, 0.5, 0.63, 0.02, 0.018, 1, 1, K);
      g1seam(h, sx, [[2.4, 0.36], [2.4, 1.16]]); g1seam(h, sx, [[3.3, 0.9], [3.3, 1.62]]); g1seam(h, sx, [[2.4, 0.36], [3.18, 0.36]]);
      g1rail(h, sx, 3.33, 4.36, 1.1);
    }
    g1mirror(h, { w: 0.2, hh: 0.17, dep: 0.12, gap: 0.05, up: 0.03 });
    g1leaf(h, 0.14, -0.735, 0.56, 1.66, [0.72, 1.5]); g1leaf(h, 0.15, 0.735, 0.56, 1.66, [0.72, 1.5]); // שתי דלתות לא שוות
    g1pane(h, 0.06, -0.63, 1.16, 1.54); g1pane(h, 0.24, 0.63, 1.16, 1.54);
    g1handle(h, 0.03, 1.02, 0.18);
    g1step(h, 0.4, 0.13, 0.05, 1.62);
    void L;
  } },
  cargovan: { car(h) {
    const { B, level } = h;
    if (level) return;
    g1mirror(h, { w: 0.2, hh: 0.36, dep: 0.15, gap: 0.09, up: 0.06, two: 1, arms: [0.14, 0.8] });
    for (const sx of [-1, 1]) {
      const S1 = g1side(h, sx), n = [sx, 0, 0];
      g1emb(B.detail, S1, n, 1.5, 2.43, 0.52, 0.62, 0.016, 0.016, 2, 1, G1D); g1emb(B.detail, S1, n, 2.5, 4.08, 0.52, 0.62, 0.016, 0.016, 3, 1, G1D);
      g1emb(B.shell, S1, n, 2.68, 3.72, 1.56, 2.14, 0.007, 0.03, 2, 1, G1P); g1emb(B.shell, S1, n, 3.95, 5.4, 1.56, 2.14, 0.007, 0.03, 2, 1, G1P); // לוחות מוטבעים במקום חלונות
    }
    g1seam(h, 1, [[2.54, 0.42], [2.54, 2.26]]); g1seam(h, 1, [[3.84, 0.8], [3.84, 2.26]]); g1rail(h, 1, 3.86, 5.45, 1.26);
    for (const s of [-1, 1]) { g1leaf(h, s * 0.001, s * 0.82, 0.55, 2.24, [0.74, 1.4, 2.06]); g1emb(B.shell, g1rear(h), RW1, s * 0.12, s * 0.7, 1.45, 2.08, 0.008, 0.03, 1, 2, G1P, 0.013); }
    g1handle(h, 0.09, 1.14, 0.12, 0.05);
    g1step(h, 0.4, 0.14, 0.1, 1.78);
  } },
  longvan: { car(h) {
    const { B, level } = h;
    if (level) return;
    g1mirror(h, { w: 0.2, hh: 0.4, dep: 0.14, gap: 0.1, up: 0.04, two: 1, mat: G1D, arms: [0.1] });
    for (const sx of [-1, 1]) g1emb(B.shell, g1side(h, sx), [sx, 0, 0], 4.2, 6.1, 1.54, 2.2, 0.007, 0.03, 2, 1, G1P);
    g1emb(B.shell, g1side(h, -1), [-1, 0, 0], 2.72, 4.0, 1.54, 2.2, 0.007, 0.03, 2, 1, G1P);
    g1emb(B.shell, g1side(h, 1), [1, 0, 0], 2.74, 3.86, 1.54, 2.2, 0.007, 0.03, 2, 1, G1P);
    g1seam(h, 1, [[2.6, 0.42], [2.6, 2.34]]); g1seam(h, 1, [[4.0, 0.42], [4.0, 2.34]]); g1rail(h, 1, 4.03, 6.12, 1.28);
    for (const s of [-1, 1]) { g1leaf(h, s * 0.001, s * 0.8, 0.55, 2.36, [0.74, 1.45, 2.16]); g1pane(h, s * 0.12, s * 0.68, 1.5, 2.12); }
    g1handle(h, 0.09, 1.2, 0.12, 0.06);
    g1step(h, 0.36, 0.2, 0.13, 1.9);
  } },
  delivan: { car(h) {
    const { B, level } = h, R = g1rear(h);
    const bar = (nx, o) => patch(B.lights, (u, v) => R((u - 0.5) * 1.89, 2.15 + v * 0.05), nx, 1, o, G1T, RW1);
    if (level) { bar(level === 1 ? 3 : 2, 0.014); return; }
    g1mirror(h, { w: 0.17, hh: 0.34, dep: 0.12, gap: 0.08, up: 0.1, two: 1, mat: G1B, arms: [0.5] });
    // פס אור מסביב לדלת, מסגרת, ודלת גלילה עם שלבים
    patch(B.shell, (u, v) => R((u - 0.5) * 1.96, 2.125 + v * 0.1), 6, 1, 0.003, G1K, RW1); bar(8, 0.0075);
    g1emb(B.shell, R, RW1, -0.84, 0.84, 0.56, 2.1, 0.03, 0.03, 2, 3, G1P);
    patch(B.detail, (u, v) => { const p = R((u - 0.5) * 1.5, g1lerp(0.62, 2.03, v)); return p && [p[0], p[1], p[2] + 0.034 + (Math.round(v * 20) % 2 ? 0.014 : 0)]; }, 1, 20, 0.001, { c: lin('#c9ced2'), mr: [0.35, 0.45] }, RW1);
    g1handle(h, 0, 0.72, 0.3, 0.05);
    g1step(h, 0.4, 0.16, 0.13, 1.9);
    for (const sx of [-1, 1]) { // טבעת אור סביב הפנס
      const c = [sx * 0.775, 0.96], rx = 0.098, ry = 0.185, N = 14;
      patch(B.lights, (u, v) => { const t = u * Math.PI * 2, k = 1 + v * 0.14, p = h.sf.F(c[0] + Math.cos(t) * rx * k, c[1] + Math.sin(t) * ry * (1 + v * 0.07)); return p; }, N, 1, 0.012, G1W, FW1);
    }
  } },
};


// ==================================================================================================================
// ---- קבוצה 2 ----
const X2 = {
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
