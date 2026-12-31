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
const g1front = (h) => (x, y) => h.sf.F(x, y);
const g1rear = (h) => (x, y) => h.sf.R(x, y);
// תפר דק בצד לאורך קו [d, y]
const g1seam = (h, sx, pts, w = 0.009) => { for (let i = 1; i < pts.length; i++) { const [d0, y0] = pts[i - 1], [d1, y1] = pts[i], up = Math.abs(d1 - d0) < Math.abs(y1 - y0); patch(h.B.shell, (u, v) => h.sf.S(g1lerp(d0, d1, u) + (up ? (v - 0.5) * w : 0), g1lerp(y0, y1, u) + (up ? 0 : (v - 0.5) * w), sx), up ? 4 : Math.max(2, Math.round(Math.abs(d1 - d0) / 0.5)), 1, 0.0025, G1K, [sx, 0, 0]); } };
// מסילה של דלת הזזה: תעלה שחורה בין שתי שפות
function g1rail(h, sx, d0, d1, y) {
  g1emb(h.B.shell, g1side(h, sx), [sx, 0, 0], d0, d1, y - 0.032, y + 0.032, 0.007, 0.007, 3, 1, G1P);
  patch(h.B.shell, (u, v) => { const p = h.sf.S(g1lerp(d0 + 0.02, d1 - 0.015, u), y - 0.013 + v * 0.026, sx); return [p[0] + sx * 0.017, p[1], p[2]]; }, 3, 1, 0, G1K, [sx, 0, 0]);
}
// דלתות אחוריות: מישור משלהן, כמה מ"מ מחוץ לפח (D.pl — [[y, נסיגה מהזנב]]), שוליים שיורדים אל הפח, תפר, קו אמצע וצירים בקצה החיצוני
function g1doors(h, D) {
  const { B, sf, L } = h, k = D.q || 0.012, pl = (y) => { const P = D.pl; let i = 1; while (i < P.length - 1 && y > P[i][0]) i++; return g1lerp(P[i - 1][1], P[i][1], (y - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); };
  const at = (o) => (x, y) => [x, y, L / 2 - pl(y) - k * (x / D.x1) ** 2 + 0.003 + o], P0 = at(0), be = 0.012, rows = [D.y0, D.y0 + be, ...D.pl.map((q) => q[0]).filter((y) => y > D.y0 + 0.05 && y < D.y1 - 0.05), D.y1 - be, D.y1], M = rows.length - 1;
  for (const s of [-1, 1]) {
    const a = D.x + s * 0.004, b = s * D.x1, U = [a, a + s * be, (a + b) / 2, b - s * be, b];
    patch(B.shell, (u, v) => { const i = u * 4, t = v * M, i0 = Math.min(3, Math.floor(i)), t0 = Math.min(M - 1, Math.floor(t)), x = g1lerp(U[i0], U[i0 + 1], i - i0), y = g1lerp(rows[t0], rows[t0 + 1], t - t0), e = Math.min(1, 4 - i, t, M - t), p = P0(x, y); if (e < 1) { const w = sf.R(x, y); p[2] = g1lerp(w[2], p[2], e); } return p; }, 4, M, 0, G1P, RW1);
    patch(B.shell, (u, v) => sf.R(b + s * (v * 0.014 - 0.002), g1lerp(D.y0, D.y1, u)), 5, 1, 0.003, G1K, RW1);
    for (const y of D.hinges) { const p = sf.R(b, y), z1 = P0(b, y)[2] + 0.014; B.detail.box(b + s * 0.004, y, (p[2] + z1) / 2, 0.055, 0.07, z1 - p[2] + 0.006, G1D); }
  }
  for (const y of [D.y0 - 0.006, D.y1 + 0.006]) patch(B.shell, (u, v) => sf.R(g1lerp(-D.x1 - 0.012, D.x1 + 0.012, u), y + (v - 0.5) * 0.014), 6, 1, 0.003, G1K, RW1);
  for (let i = 1; i < M; i++) patch(B.shell, (u, v) => P0(D.x + (u - 0.5) * 0.012, g1lerp(rows[i], rows[i + 1], v)), 1, 1, 0.004, G1K, RW1);
  return at;
}
const g1pane = (h, at, x0, x1, y0, y1) => { const e = 0.022 * Math.sign(x1 - x0); patch(h.B.detail, (u, v) => at(0.005)(g1lerp(x0 - e, x1 + e, u), g1lerp(y0 - 0.022, y1 + 0.022, v)), 2, 1, 0, G1B, RW1); patch(h.B.glass, (u, v) => at(0.01)(g1lerp(x0, x1, u), g1lerp(y0, y1, v)), 2, 1, 0, { t: 2 }, RW1); };
const g1handle = (h, at, x, y, w = 0.16, hh = 0.045) => { const p = at(0)(x, y); h.B.detail.cbox(x, y, p[2] + 0.016, w, hh, 0.035, 0.012, G1D); };
const g1lip = (h, w, y0, y1) => patch(h.B.detail, (u, v) => h.sf.F((u - 0.5) * 2 * w, g1lerp(y0, y1, v)), 10, 1, 0.004, G1D, FW1); // שפת פגוש כהה
// רמות 1–2: פגוש / פתח תחתון כהה ושמשות אחוריות — מעט רחוק יותר מהפח, שלא ייבלעו ברשת הדלילה. q — [x פנימי, x חיצוני, y0, y1]
const g1far = (h, w0, w1, y0, y1) => {
  patch(h.B.shell, (u, v) => h.sf.F((u - 0.5) * 2 * g1lerp(w0, w1, v), g1lerp(y0, y1, v)), 4, 1, h.level === 2 ? 0.055 : 0.022, G1K, FW1);
  if (h.level === 1) { const y = h.dm.gc + (h.dm.nose - h.dm.gc) * h.info.ds.face.plate, z = h.sf.F(0, y + 0.05)[2] - 0.06; patch(h.B.lights, (u, v) => [(u - 0.5) * 0.52, y + v * 0.11, z], 1, 1, 0, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateF }, FW1, (u, v) => [1 - u, v]); } // הלוחית מעל הפגוש הכהה
};
const g1panes1 = (h, Q) => { for (const [a, b, y0, y1] of Q) patch(h.B.shell, (u, v) => h.sf.R(g1lerp(a, b, u), g1lerp(y0, y1, v)), 1, 1, 0.02, G1K, RW1); };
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
    if (level) { g1far(h, 0.66, 0.57, 0.31, 0.57); if (level === 1) g1panes1(h, [[0.07, -0.61, 1.2, 1.56], [0.21, 0.61, 1.2, 1.56]]); if (level === 1) for (const sx of [-1, 1]) patch(SM, (u, v) => h.sf.S(g1lerp(1.36, 3.12, u), g1lerp(0.5, 0.62, v), sx), 2, 1, 0.012, K, [sx, 0, 0]); return; }
    for (const sx of [-1, 1]) {
      const S1 = g1side(h, sx), n = [sx, 0, 0];
      g1emb(SM, S1, n, 1.3, 2.32, 0.5, 0.63, 0.02, 0.018, 2, 1, K); // מגיני צד שחורים: דלת, דלת הזזה, וכנף אחורית
      g1emb(SM, S1, n, 2.37, 3.17, 0.5, 0.63, 0.02, 0.018, 2, 1, K);
      g1emb(SM, S1, n, 4.05, 4.44, 0.5, 0.63, 0.02, 0.018, 1, 1, K);
      g1seam(h, sx, [[2.4, 0.36], [2.4, 1.64]]); g1seam(h, sx, [[3.235, 0.36], [3.235, 1.64]]); g1seam(h, sx, [[2.4, 0.36], [3.235, 0.36]]);
      g1rail(h, sx, 3.27, 4.36, 1.1);
    }
    g1mirror(h, { w: 0.2, hh: 0.17, dep: 0.12, gap: 0.05, up: 0.03 });
    const at = g1doors(h, { x: 0.14, x1: 0.7, y0: 0.53, y1: 1.66, pl: [[0.5, 0], [0.65, 2e-3], [0.75, 8e-3], [1.05, 8e-3], [1.2, 0.021], [1.66, 0.04]], q: 0.02, hinges: [0.8, 1.52] }); // שתי דלתות לא שוות
    g1pane(h, at, 0.07, -0.61, 1.2, 1.56); g1pane(h, at, 0.21, 0.61, 1.2, 1.56);
    g1handle(h, at, 0.02, 1.0, 0.18);
    g1step(h, 0.34, 0.15, 0.05, 1.62);
    void L;
  } },
  cargovan: { car(h) {
    const { B, level } = h;
    if (level) { g1far(h, 0.88, 0.92, 0.19, 0.46); return; }
    g1mirror(h, { w: 0.2, hh: 0.36, dep: 0.15, gap: 0.09, up: 0.06, two: 1, arms: [0.14, 0.8] });
    for (const sx of [-1, 1]) {
      const S1 = g1side(h, sx), n = [sx, 0, 0];
      g1emb(B.detail, S1, n, 1.5, 2.43, 0.52, 0.62, 0.016, 0.016, 2, 1, G1D); g1emb(B.detail, S1, n, 2.5, 4.08, 0.52, 0.62, 0.016, 0.016, 3, 1, G1D);
      g1emb(B.shell, S1, n, 2.68, 3.72, 1.56, 2.14, 0.007, 0.03, 2, 1, G1P); g1emb(B.shell, S1, n, 3.95, 5.4, 1.56, 2.14, 0.007, 0.03, 2, 1, G1P); // לוחות מוטבעים במקום חלונות
    }
    g1seam(h, 1, [[2.54, 0.42], [2.54, 2.26]]); g1seam(h, 1, [[3.84, 0.8], [3.84, 2.26]]); g1rail(h, 1, 3.86, 5.45, 1.26);
    const at = g1doors(h, { x: 0, x1: 0.8, y0: 0.55, y1: 2.24, pl: [[0.5, 0], [0.75, 0], [0.9, 5e-3], [1.2, 5e-3], [1.36, 0.02], [2.4, 0.057]], hinges: [0.78, 1.5, 2.1] });
    for (const s of [-1, 1]) g1emb(B.shell, at(0), RW1, s * 0.13, s * 0.67, 1.46, 2.08, 0.008, 0.03, 1, 1, G1P);
    g1handle(h, at, 0.1, 1.12, 0.12, 0.06);
    g1step(h, 0.3, 0.15, 0.1, 1.86); g1lip(h, 0.88, 0.165, 0.24);
  } },
  longvan: { car(h) {
    const { B, level } = h;
    if (level) { if (level === 1) g1panes1(h, [[0.12, 0.66, 1.5, 2.1], [-0.66, -0.12, 1.5, 2.1]]); return; }
    g1mirror(h, { w: 0.2, hh: 0.4, dep: 0.14, gap: 0.1, up: 0.04, two: 1, mat: G1D, arms: [0.1] });
    for (const sx of [-1, 1]) g1emb(B.shell, g1side(h, sx), [sx, 0, 0], 4.2, 6.1, 1.54, 2.2, 0.007, 0.03, 2, 1, G1P);
    g1emb(B.shell, g1side(h, -1), [-1, 0, 0], 2.72, 4.0, 1.54, 2.2, 0.007, 0.03, 2, 1, G1P);
    g1emb(B.shell, g1side(h, 1), [1, 0, 0], 2.74, 3.86, 1.54, 2.2, 0.007, 0.03, 2, 1, G1P);
    g1seam(h, 1, [[2.6, 0.42], [2.6, 2.34]]); g1seam(h, 1, [[4.0, 0.42], [4.0, 2.34]]); g1rail(h, 1, 4.03, 6.12, 1.28);
    const at = g1doors(h, { x: 0, x1: 0.79, y0: 0.55, y1: 2.36, pl: [[0.5, 0], [0.75, 0], [0.9, 5e-3], [1.2, 5e-3], [1.36, 0.02], [2.4, 0.057]], hinges: [0.8, 1.42, 2.22] });
    for (const s of [-1, 1]) g1pane(h, at, s * 0.12, s * 0.66, 1.5, 2.1);
    g1handle(h, at, 0.1, 1.26, 0.12, 0.06);
    g1step(h, 0.28, 0.17, 0.13, 1.9);
  } },
  delivan: { car(h) {
    const { B, level } = h, R = g1rear(h);
    const bar = (nx, o, w = 1.78) => patch(B.lights, (u, v) => R((u - 0.5) * w, 2.14 + v * 0.045), nx, 1, o, G1T, RW1);
    if (level) { bar(3, 0.05, 1.5); g1far(h, 0.94, 0.98, 0.19, 0.55); if (level === 2) for (const sx of [-1, 1]) patch(B.lights, (u, v) => h.sf.F(sx * (0.65 + (u - 0.5) * (v === 0.5 ? 0.17 : 0.1)), 0.76 + v * 0.36), 1, 2, 0.06, G1W, FW1); return; }
    g1mirror(h, { w: 0.17, hh: 0.34, dep: 0.12, gap: 0.08, up: 0.1, two: 1, mat: G1B, arms: [0.5] });
    // פס אור מסביב לדלת, ודלת גלילה עם שלבים בתוך מסגרת בולטת
    patch(B.shell, (u, v) => R((u - 0.5) * 1.82, 2.12 + v * 0.085), 10, 1, 0.003, G1K, RW1); bar(10, 0.02);
    const zr = (y) => h.L / 2 - 0.004 - 0.034 * (y - 0.8), rx = -Math.atan(0.034), y0 = 0.8, y1 = 2.0, ym = (y0 + y1) / 2, n = 10, SL = { c: lin('#969ca2'), mr: [0.3, 0.45] };
    for (const s of [-1, 1]) B.shell.box(s * 0.79, ym + 0.02, zr(ym) - 0.035, 0.05, y1 - y0 + 0.09, 0.12, G1P, 0, rx);
    B.shell.box(0, y1 + 0.04, zr(y1) - 0.035, 1.63, 0.05, 0.12, G1P, 0, rx);
    for (let k = 0; k < n; k++) { const a = g1lerp(y0, y1, k / n), b = g1lerp(y0, y1, (k + 1) / n), za = zr(a) + 0.012, zb = zr(b) - 0.006, x = 0.763; B.detail.quad([-x, a, za], [x, a, za], [x, b, zb], [-x, b, zb], SL); B.detail.quad([-x, b - 0.014, zb + 0.004], [x, b - 0.014, zb + 0.004], [x, b, zb + 0.004], [-x, b, zb + 0.004], G1D); }
    g1handle(h, () => (x, y) => [x, y, zr(y) + 0.01], 0, 0.87, 0.34, 0.045);
    g1step(h, 0.32, 0.18, 0.1, 1.94);
    for (const s of [-1, 1]) for (const [w, o, m] of [[0.036, 0.004, { c: G1B.c, mr: [0, 0.3] }], [0.02, 0.012, G1T]]) patch(m === G1T ? B.lights : B.detail, (u, v) => R(s * (g1lerp(0.9, 0.86, v) + (u - 0.5) * 2 * w), g1lerp(1.49, 2.15, v)), 1, 5, o, m, RW1);
    g1emb(B.shell, g1front(h), FW1, -0.46, 0.46, 0.67, 0.99, 0.012, 0.03, 4, 2, G1P);
    g1lip(h, 0.9, 0.17, 0.27);
    for (const sx of [-1, 1]) { // טבעת אור סביב הפנס
      const c = [sx * 0.6875, 0.94], rx = 0.094, ry = 0.186, F = g1front(h), q = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => F(c[0] + a * rx, c[1] + b * ry)[2]), zc = (q[0] + q[1] + q[2] + q[3]) / 4; // טבעת מישורית: עגולה גם על פח מקומר
      patch(B.lights, (u, v) => { const t = u * Math.PI * 2, a = Math.cos(t), b = Math.sin(t), x = c[0] + a * rx * (1 + v * 0.15), y = c[1] + b * ry * (1 + v * 0.075); return [x, y, Math.min(F(x, y)[2] - 0.009, zc + (a * (q[1] - q[0]) + b * (q[3] - q[2])) / 2 - 0.012)]; }, 20, 1, 0, G1W, FW1);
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
