// r9-cars-b — הגאומטריה המיוחדת של הדגמים ב-looks_b.js. ds.xb — השם כאן. בלי חומר, טקסטורה או קריאת ציור נוספת: אותן ארבע רשתות.
//   EXTRA[xb].car(h)  — ואן / טנדר (kind 'car'), אחרי carTrim (L0) או lodTrim (L1, L2)
//   EXTRA[xb].cab(h)  — קבינה של משאית, במערכת של הקבינה (z = d − S.L/2)
//   EXTRA[xb].back(h) — מרכב המשאית במקום truckBack; מחזירה true אם בנתה (אחרת נבנה הרגיל)
//   EXTRA[xb].body(h) — תוספת למרכב הרגיל, במערכת של הרכב השלם
// h = { S, info, B, glows, sf, level, z, dm, W, L }. level 0 — קרוב, 1 — ביניים, 2 — רחוק. ברמות 1–2 הכול ב-B.shell / B.lights / B.glass (לא ב-B.detail).
import { surf } from './body.js';
import { lin, LG } from './geo.js';
import { patch, doorPlan, nowAt, markDoor } from './trim.js';
import { lin as g4lin, LG as G4LG } from './geo.js'; // קבוצה 4
import { patch as g4patch } from './trim.js'; // קבוצה 4
import { roofCap as g4roof } from './trim_trucks.js'; // קבוצה 4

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
// g4: קבינות כבדות. חומר אחד לשתי הרשתות (detail — mr, shell — צבע בלבד)
const g4M = (c, m = 0, r = 0.6) => ({ c: g4lin(c), mr: [m, r], m: 0 });
const G4C = {
  blk: g4M('#141619', 0.05, 0.42), plast: g4M('#24272b', 0, 0.62), void: g4M('#050607', 0, 0.85), iron: g4M('#4a4f55', 0.55, 0.42), steel: g4M('#a3aab1', 0.8, 0.34), chrome: g4M('#dde2e6', 1, 0.12),
  mirror: g4M('#a9b8c4', 0.55, 0.06), tread: g4M('#7d858c', 0.7, 0.42), yellow: g4M('#e8b51e', 0.1, 0.45), glassy: g4M('#0d1013', 0.05, 0.12), white: g4M('#f1f1ee', 0, 0.4),
};
const g4paint = { c: [1, 1, 1], m: 1, mr: [0, 0.4] }, g4paintD = { c: [1, 1, 1], m: 1, ao: 0.55, mr: [0, 0.4] };
const G4LAMP = { c: g4lin('#7d8894'), mr: [0.4, 0.06], g: G4LG.head }, G4DRL = { c: [1, 1, 1], mr: [0, 0.3], g: G4LG.head }, G4AMB = { c: g4lin('#ffa726'), mr: [0, 0.1], g: G4LG.aux };
const g4ind = (sx) => ({ c: g4lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? G4LG.indL : G4LG.indR });
const g4mix = (a, b, t) => a + (b - a) * t;
// קו מתאר במבט מלמעלה בגובה y: נקודות על החזית (xs), ואחריהן על הצד (ds — מרחק מהחרטום). חצי ימני
const g4line = (h, y, xs, ds = []) => [...xs.map((x) => { const p = h.sf.F(x, y) || [x, y, h.z(0.02)]; return [p[0], p[2]]; }), ...ds.map((d) => [h.sf.sideX(d, y), h.z(d)])];
// פס בולט לאורך קו: פנים (off למטה, למעלה), מדף עליון ותחתון וקצוות. y0 / y1 — מספר או מערך לכל נקודה. one — רק צד אחד
function g4band(P, line, y0, y1, off, a, o = {}) {
  const n = line.length, [o0, o1] = Array.isArray(off) ? off : [off, off], at = (q, i) => (Array.isArray(q) ? q[i] : q), top = o.top || a, bot = o.bot || a, back = o.back != null ? o.back : -0.004;
  const N = line.map((_, i) => { const p = line[Math.max(0, i - 1)], q = line[Math.min(n - 1, i + 1)]; let x = -(q[1] - p[1]), z = q[0] - p[0]; x = -x; z = -z; const l = Math.hypot(x, z) || 1; return i || line[0][0] > 0.02 ? [x / l, z / l] : [0, -1]; });
  for (const s of o.one ? [o.one] : [-1, 1]) {
    const V = (i, up, k) => { const e = k ? back : up ? o1 : o0; return [s * (line[i][0] + N[i][0] * e), at(up ? y1 : y0, i), line[i][1] + N[i][1] * e]; };
    const face = (p, q, r, t, np, nq, m) => { const L = s > 0 ? [[p, np], [r, nq], [q, nq], [p, np], [t, np], [r, nq]] : [[p, np], [q, nq], [r, nq], [p, np], [r, nq], [t, np]]; for (const [v, k] of L) P.vert(v[0], v[1], v[2], s * k[0], k[1], k[2], m); };
    for (let i = 0; i + 1 < n; i++) {
      const ny = (o0 - o1) / Math.max(0.02, at(y1, i) - at(y0, i)), nn = (k) => { const l = Math.hypot(1, ny); return [N[k][0] / l, ny / l, N[k][1] / l]; };
      face(V(i, 0), V(i + 1, 0), V(i + 1, 1), V(i, 1), nn(i), nn(i + 1), a);
      if (o.lip !== 0) { if (o.lip !== -1) face(V(i, 1), V(i + 1, 1), V(i + 1, 1, 1), V(i, 1, 1), [0, 1, 0], [0, 1, 0], top); face(V(i, 0, 1), V(i + 1, 0, 1), V(i + 1, 0), V(i, 0), [0, -1, 0], [0, -1, 0], bot); }
    }
    if (o.ends) for (const [i, k] of [[0, -1], [n - 1, 1]]) if (i || line[0][0] > 0.02) { const t = [N[i][1] * -k, 0, N[i][0] * k], p = V(i, 0), q = V(i, 0, 1), r = V(i, 1, 1), w = V(i, 1); if (k > 0) face(p, q, r, w, t, t, a); else face(q, p, w, r, t, t, a); }
  }
}
// מדרגות: שקע כהה בין d0 ל-d1, ומדרכים בולטים
function g4steps(h, d0, d1, y0, y1, n, a = G4C.tread) {
  const { sf, z, level } = h, T = level ? h.B.shell : h.B.detail;
  if (level > 1) return;
  for (const s of [-1, 1]) {
    g4patch(T, (u, v) => sf.S(g4mix(d0, d1, u), g4mix(y0, y1, v), s), level ? 1 : 4, level ? 1 : 3, level ? 0.035 : 0.007, G4C.void, [s, 0, 0]);
    for (let k = 0; k < (level ? 1 : n); k++) {
      const y = g4mix(y0 + 0.04, y1 - 0.12, n > 1 ? k / (n - 1) : 0.5), x = sf.sideX((d0 + d1) / 2, y);
      if (level) g4patch(T, (u, v) => { const p = sf.S(g4mix(d0, d1, u), y + (v - 0.5) * 0.06, s); return [p[0] + s * 0.035, p[1], p[2]]; }, 1, 1, 0.01, a, [s, 0, 0]); else T.box(s * (x - 0.03), y, z((d0 + d1) / 2), 0.15, 0.045, d1 - d0 - 0.03, a);
    }
  }
}
// שפת קשת הגלגל: פלסטיק שחור בולט
function g4arch(h, w, out, a = G4C.plast) {
  const { S, sf, z, level } = h, T = level ? h.B.shell : h.B.detail, n = 12, nv = 2;
  if (level) return;
  for (const s of [-1, 1]) {
    const at = (t, R) => [S.dA - Math.cos(t) * R, Math.max(S.gc + 0.03, S.r + Math.sin(t) * R)], X = (t) => { const [d, y] = at(t, S.ra + w + 0.01); return sf.sideX(Math.max(0.05, Math.min(S.L - 0.05, d)), Math.max(S.gc + 0.1, y)); };
    g4patch(T, (u, v) => { const t = g4mix(-0.15, Math.PI + 0.15, u), k = Math.round(v * 2), [d, y] = at(t, k === 2 ? S.ra + w : S.ra - 0.008 + k * w * 0.55), x = X(t); return [s * (k === 2 ? x + 0.003 : k ? x + out : x + out - 0.012), y, z(d)]; }, n, nv, 0, a, [s, 0, 0]);
  }
}
// ידית דלת בגובה של mesh_doors.js · hingesOf
function g4handle(h, d, a = G4C.blk) {
  if (h.level) return;
  const y = h.S.belt - 0.2;
  for (const s of [-1, 1]) { const p = h.sf.S(d, y, s); g4patch(h.B.detail, (u, v) => h.sf.S(d + (u - 0.5) * 0.26, y + (v - 0.5) * 0.09, s), 2, 1, 0.004, G4C.void, [s, 0, 0]); h.B.detail.box(p[0] + s * 0.02, y + 0.012, p[2], 0.022, 0.03, 0.21, a); }
}
// מאחז אנכי מאחורי הדלת
function g4rail(h, d, y0, y1, a = G4C.chrome) {
  if (h.level) return;
  for (const s of [-1, 1]) { const g = (y, o) => { const p = h.sf.S(d, y, s); return [p[0] + s * o, y, p[2]]; }; h.B.detail.sweep([g(y0, -0.01), g(y0 + 0.03, 0.05), g(y1 - 0.03, 0.05), g(y1, -0.01)], 0.014, a, { seg: 5, ref: [0, 0, 1] }); }
}
// מראות: H — [[מרכז y, גובה, רוחב, עומק], …] על זרועות; r — עיגול הפינות; a — צבע הקליפה
function g4mirrors(h, d, H, arms, o = {}) {
  const { sf, z, level, W, B } = h, xm = W / 2 + (o.x || 0.14), zm = z(d - (o.fwd || 0.05)), a = o.a || G4C.blk, P = B.shell, D = B.detail;
  for (const s of [-1, 1]) {
    if (level) { const y0 = Math.min(...H.map((q) => q[0] - q[1] / 2)), y1 = Math.max(...H.map((q) => q[0] + q[1] / 2)); P.box(s * xm, (y0 + y1) / 2, zm, H[0][2], y1 - y0, 0.12, a); continue; }
    for (const y of arms) { let q = d + 0.1; while (q < d + 0.6 && sf.sideX(q, y) < W * 0.43) q += 0.03; const xb = sf.sideX(q, y); D.sweep([[s * (xb - 0.04), y, z(q)], [s * (xb + 0.06), y, z(q) - 0.06], [s * xm, y, zm]], o.arm || 0.018, G4C.blk, { seg: 5 }); }
    for (const [y, hh, w, dp] of H) {
      (a.m ? P : D).cbox(s * xm, y, zm, w, hh, dp, o.r || 0.035, a, { ry: s * 0.1 });
      const c = Math.cos(0.1), q0 = Math.sin(s * 0.1), k = dp / 2 + 0.0015, q = (x, yy) => [s * xm + x * c + k * q0, yy, zm - x * q0 + k * c], e = 0.022;
      D.quad(q(-w / 2 + e, y - hh / 2 + e), q(w / 2 - e, y - hh / 2 + e), q(w / 2 - e, y + hh / 2 - e), q(-w / 2 + e, y + hh / 2 - e), G4C.mirror);
    }
    const [y, hh, w, dp] = H[0]; B.lights.box(s * (xm + 0.02), y + hh * 0.3, zm - dp / 2 - 0.004, w * 0.55, 0.03, 0.016, g4ind(s));
  }
}
// שן: פאה קדמית, ראש ושני צדדים (8 משולשים). w0 / w1 — רוחב למטה / למעלה, d0 / d1 — עומק
function g4tooth(P, x, y0, y1, zf, w0, w1, d0, d1, a) {
  const b = [[-w0 / 2, y0, zf], [w0 / 2, y0, zf], [w1 / 2, y1, zf + d0 - d1], [-w1 / 2, y1, zf + d0 - d1]].map((q) => [q[0] + x, q[1], q[2]]), k = zf + d0 + 0.02, c = b.map((q) => [q[0], q[1], k]);
  P.quad(b[1], b[0], b[3], b[2], a); P.quad(b[2], b[3], c[3], c[2], a); P.quad(b[0], c[0], c[3], b[3], a); P.quad(c[1], b[1], b[2], c[2], a);
}
// לוחית על החזית: מלבן [x0, x1] × [y0, y1] שצמוד לפח
const g4front = (h, P, x0, x1, y0, y1, off, a, nu = 4, nv = 1) => g4patch(P, (u, v) => h.sf.F(g4mix(x0, x1, u), g4mix(y0, y1, v)), nu, nv, off, a, [0, 0, -1]);
// אדן השמשה: פס נקי בין החזית לתחתית השמשה, מכסה את הקפל שביניהן. dy — כמה לרדת על החזית, up — כמה לעלות על השמשה
function g4cowl(h, w, a, dy = 0.07, up = 0.07, rise = 0.05) {
  const { S, sf, level } = h, T = level ? h.B.shell : a.m ? h.B.shell : h.B.detail, y0 = S.nose - dy, y2 = S.nose + up;
  if (level) return;
  g4patch(T, (u, v) => { const x = (u - 0.5) * 2 * w, p = sf.F(x, y0), q = sf.F(x, y2 + rise * Math.pow(Math.abs(x) / w, 2)), k = Math.round(v * 2); return k === 0 ? [x, y0, p[2] - 0.006] : k === 1 ? [x, S.nose - 0.004, p[2] - 0.004] : [x, q[1], q[2] - 0.012]; }, level ? 4 : 10, 2, 0, a, [0, 0.3, -1]);
}
const g4flare = (h, x, y, z, size, g, col, n = [0, 0, -1], omni) => h.glows.push({ p: [x, y, z], n, size, g, col, omni });

// ---- ארוקס: שלוש צלעות עמוקות עם "שיני" כף, פגוש פלדה בשלושה חלקים, מגן שמש, מראות גדולות, מדרגות פתוחות ----
function g4arocs(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, P = B.shell, full = !level, xs = full ? [0, 0.3, 0.6, 0.82] : [0, 0.82];
  // הגריל: שלוש צלעות שבולטות מהשקע, יורדות אל המרכז
  if (level < 2) for (const [y, w] of [[1.12, 0.78], [1.28, 0.85], [1.44, 0.89]]) {
    const X = xs.map((x) => (x / 0.82) * w), l = g4line(h, y, X), dy = X.map((x) => -0.05 + 0.05 * Math.min(1, x / 0.42));
    g4band(P, l, dy.map((q) => y - 0.035 + q), dy.map((q) => y + 0.05 + q), [0.03, 0.075], g4paint, { bot: G4C.void, ends: 1 });
  }
  g4cowl(h, 1.02, g4paint, 0.07, 0.07, 0);
  // פגוש פלדה: חלק אמצעי בולט, שיניים מעליו, ושתי פינות שעוטפות את הפנסים
  const cx = full ? [0, 0.35, 0.68] : [0, 0.68];
  g4band(T, g4line(h, 0.72, cx), 0.6, 0.86, [0.1, 0.085], G4C.steel, { ends: 1, bot: G4C.blk });
  g4band(T, g4line(h, 0.4, cx), 0.3, 0.4, 0.07, G4C.iron, { ends: 1, bot: G4C.blk });
  if (full) {
    for (const x of [-0.56, -0.28, 0, 0.28, 0.56]) { const p = sf.F(x, 0.92); g4tooth(T, x, 0.85, 1.0, p[2] - 0.085, 0.2, 0.12, 0.085, 0.05, G4C.steel); }
    for (const x of [-0.42, 0.42]) { const p = sf.F(x, 0.73); g4patch(T, (u, v) => [x + (u - 0.5) * 0.12, 0.7 + v * 0.06, p[2] - 0.1], 1, 1, 0, G4C.void, [0, 0, -1]); }
  }
  const cs = full ? [0.12, 0.16, 0.22, 0.32] : [0.16, 0.32], q = (y) => g4line(h, y, full ? [0.75, 0.95, 1.08] : [0.75, 1.08], cs);
  g4band(T, q(0.46), 0.32, 0.585, [0.07, 0.085], G4C.iron, { ends: 1, bot: G4C.blk });
  if (level < 2) { g4band(T, q(0.92), 0.88, 0.96, 0.075, G4C.iron, { ends: 1, bot: G4C.blk }); for (const s of [-1, 1]) { const p = sf.F(0.76, 0.74); T.box(s * 0.755, 0.735, p[2] - 0.03, 0.045, 0.32, 0.07, G4C.iron); } }
  if (level) B.lights.box(0, 3.02, z(0.62), 1.34, 0.1, 0.22, G4AMB); // גשר האורות מרחוק (מקרוב — trim.js · beaconAmber)
  // מגן שמש
  if (level < 2) g4band(T, g4line(h, 2.72, full ? [0, 0.4, 0.75, 1.0, 1.1] : [0, 0.7, 1.08]), 2.6, 2.76, [0.2, 0.05], G4C.blk, { ends: 1 });
  g4mirrors(h, S.k0 + 0.12, [[2.18, 0.5, 0.24, 0.13], [1.76, 0.26, 0.24, 0.13]], [2.36, 1.72]);
  g4steps(h, 0.37, S.dA - S.ra - 0.06, 0.36, 1.02, 3);
  g4arch(h, 0.075, 0.035);
  g4handle(h, 1.23);
  g4rail(h, 1.51, 1.2, 2.3);
  // כניסת אוויר מאחורי הדלת
  if (level < 2) for (const s of [-1, 1]) {
    const f = (y0, y1) => (u, v) => sf.S(g4mix(1.75, 2.36, u), g4mix(y0, y1, v), s);
    g4patch(T, f(1.72, 2.42), level ? 1 : 2, 1, level ? 0.014 : 0.006, G4C.blk, [s, 0, 0]);
    if (full) for (let k = 0; k < 6; k++) { const y = 1.77 + k * 0.105, x = sf.sideX(2.05, y); g4patch(T, (u, v) => [s * (x + 0.034 - v * 0.026), y + v * 0.06, z(g4mix(1.78, 2.33, u))], 1, 1, 0, G4C.iron, [s, 0.3, 0]); }
  }
}
// ---- ארוקס של טורבו: גג גבוה, להבי כרום, מגן צינורות עם פנסי עזר, פנסי עבודה על המנוף ----
function g4arocsT(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, full = !level;
  if (level < 2) for (const [y, w] of full ? [[0.84, 0.62], [1.0, 0.7], [1.16, 0.72], [1.32, 0.71]] : [[0.9, 0.64], [1.2, 0.7]]) {
    const X = (full ? [0, 0.3, 0.6, 1] : [0, 1]).map((k) => k * w), dy = X.map((x) => 0.05 * Math.min(1, x / 0.6)); // הלהבים עולים לצדדים
    g4band(T, g4line(h, y, X), dy.map((q) => y - 0.02 + q), dy.map((q) => y + 0.02 + q), [0.02, 0.045], G4C.chrome, { ends: full ? 1 : 0, lip: full ? 1 : 0 });
  }
  g4cowl(h, 0.98, g4paint);
  // מגן צינורות נמוך עם ארבעה פנסי עזר
  if (full) {
    const f = (x, y, o) => { const p = sf.F(x, y); return [p[0], y, p[2] - o]; };
    B.detail.sweep([-1.14, -0.95, -0.4, 0.4, 0.95, 1.14].map((x) => f(x, 0.62, Math.abs(x) > 1 ? 0.03 : 0.13)), 0.034, G4C.chrome, { seg: 7, ref: [0, 1, 0] });
    B.detail.sweep([-0.95, -0.4, 0.4, 0.95].map((x) => f(x, 0.36, 0.1)), 0.03, G4C.chrome, { seg: 6, ref: [0, 1, 0] });
    for (const x of [-0.78, -0.42, 0.42, 0.78]) {
      const p = sf.F(x, 0.62); B.detail.cyl(x, 0.76, p[2] - 0.13, 0.095, 0.08, 0.07, 'z', G4C.blk, 10); B.lights.cyl(x, 0.76, p[2] - 0.172, 0.082, 0.082, 0.012, 'z', { ...G4LAMP, c: g4lin('#dfe5ea') }, 10);
      B.detail.box(x, 0.49, p[2] - 0.09, 0.04, 0.24, 0.04, G4C.chrome);
    }
  } else if (level < 2) { const p = sf.F(0, 0.6); T.box(0, 0.62, p[2] - 0.1, 1.9, 0.07, 0.06, G4C.chrome); for (const s of [-1, 1]) B.lights.box(s * 0.6, 0.76, p[2] - 0.1, 0.5, 0.13, 0.05, { ...G4LAMP, c: g4lin('#dfe5ea') }); }
  // מגן שמש עם פנסי גג, ופס אורות כתומים על חרטום הגג
  if (level < 2) g4band(T, g4line(h, 2.6, full ? [0, 0.4, 0.75, 1.0, 1.08] : [0, 0.75, 1.05]), 2.5, 2.64, [0.17, 0.06], G4C.glassy, { ends: 1 });
  const yb = 3.32, db = 1.42;
  (level ? B.shell : B.detail).box(0, yb + 0.03, z(db), 1.86, 0.05, 0.3, G4C.blk);
  for (const s of [-1, 1]) for (const [x, w] of full ? [[0.76, 0.26], [0.42, 0.3], [0.11, 0.2]] : [[0.5, 0.8]]) {
    B.lights.box(s * x, yb + 0.105, z(db), w, 0.1, 0.24, G4AMB);
    if (full && x !== 0.42) g4flare(h, s * x, yb + 0.12, z(db), 0.55, G4LG.aux, '#ffa020', [0, 1, 0], true);
  }
  g4mirrors(h, S.k0 + 0.14, [[2.08, 0.56, 0.22, 0.14]], [2.28, 1.86], { a: g4paint, r: 0.05 });
  g4steps(h, 0.4, S.dA - S.ra - 0.05, 0.36, 1.0, 3, G4C.steel);
  g4arch(h, 0.05, 0.02);
  g4handle(h, 1.2, G4C.chrome);
  g4rail(h, 1.47, 1.58, 2.3);
  // תא השינה: חלון קטן במסגרת, ולוח צד אווירודינמי
  if (level < 2) for (const s of [-1, 1]) {
    const f = (e) => (u, v) => sf.S(g4mix(1.68 - e, 2.24 + e, u) + v * 0.05, g4mix(1.98 - e, 2.36 + e, v), s);
    g4patch(T, f(0.03), full ? 2 : 1, full ? 2 : 1, full ? 0.005 : 0.013, G4C.blk, [s, 0, 0]);
    if (full) g4patch(B.glass, f(0), 2, 2, 0.01, { t: 2 }, [s, 0, 0]);
  }
}
// פנסי עבודה על המנוף (המערכת של הרכב השלם — trim.js · boom)
function g4boomLights(h) {
  const { B, level, info } = h;
  if (level > 1) return;
  const dm = info.d, z0 = dm.hood + dm.ws + dm.roof + 0.18 - dm.L / 2, fy = dm.gc + 0.95, zb = z0 + 0.45, T = level ? B.shell : B.detail;
  for (const s of [-1, 1]) {
    const y = fy + 1.5, x = s * 0.36;
    T.box(x, y, zb + 0.18, 0.2, 0.14, 0.1, G4C.blk);
    B.lights.box(x, y, zb + 0.235, 0.17, 0.11, 0.012, { c: g4lin('#eef2f5'), mr: [0, 0.2], g: G4LG.aux });
    if (!level) { g4flare(h, x, y, zb + 0.27, 0.5, G4LG.aux, '#fff2d8', [0, 0, 1]); T.box(x * 0.72, y, zb + 0.12, 0.2, 0.04, 0.04, G4C.iron); }
  }
}

// ---- וולוו נמוכה: פס אלכסוני, פנסי V, מראות דקות בצבע, מסיטי רוח בפינות, חצאית צד ----
function g4fm(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, P = B.shell, full = !level;
  // פס דק אלכסוני על הגריל, מפינה לפינה
  if (level < 2) g4patch(T, (u, v) => sf.F(g4mix(-0.74, 0.74, u), g4mix(0.72, 1.18, u) + (v - 0.5) * 0.045), full ? 6 : 2, 1, full ? 0.042 : 0.04, G4C.chrome, [0, 0, -1]);
  g4cowl(h, 0.98, g4paint, 0.06);
  // פס מתחת לשמשה: חריץ כהה
  if (full) g4front(h, T, -0.86, 0.86, 1.305, 1.345, 0.006, G4C.blk, 8);
  // "V" של אור: שני פסים שנפגשים בקצה החיצוני
  if (level < 2) for (const s of [-1, 1]) for (const [xa, ya, xb, yb] of [[0.83, 1.02, 1.12, 1.165], [0.95, 0.74, 1.13, 0.98]]) g4patch(B.lights, (u, v) => sf.F(s * g4mix(xa, xb, u), g4mix(ya, yb, u) + (v - 0.5) * 0.034), full ? 3 : 1, 1, full ? 0.012 : 0.026, G4DRL, [0, 0, -1]);
  // פגוש: מדף בולט בצבע ושפה כהה
  const cs = full ? [0.1, 0.18, 0.3, 0.46, 0.62] : [0.2, 0.6];
  g4band(P, g4line(h, 0.5, full ? [0, 0.35, 0.7, 0.95] : [0, 0.9], cs), 0.5, 0.63, [0.05, 0.03], g4paint, { bot: G4C.blk, ends: 1 });
  if (level < 2) g4band(T, g4line(h, 0.3, full ? [0, 0.5, 0.85] : [0, 0.9], full ? [0.12, 0.3, 0.62] : cs), 0.2, 0.31, [0.02, 0.05], G4C.plast, { ends: 1 });
  if (full) for (const s of [-1, 1]) { const p = sf.F(s * 0.86, 0.4); B.detail.cyl(p[0], 0.4, p[2] - 0.01, 0.06, 0.05, 0.03, 'z', G4C.blk, 8); B.lights.cyl(p[0], 0.4, p[2] - 0.028, 0.045, 0.045, 0.01, 'z', { ...G4LAMP, c: g4lin('#cfd6dc') }, 8); }
  g4mirrors(h, S.k0 + 0.16, [[1.94, 0.44, 0.2, 0.15]], [2.1], { a: g4paint, r: 0.06, arm: 0.024 });
  g4steps(h, 0.36, S.dA - S.ra - 0.05, 0.32, 0.9, 2, G4C.iron);
  g4arch(h, 0.05, 0.022);
  g4handle(h, 1.18, G4C.blk);
  g4rail(h, 1.45, 1.1, 2.1, G4C.blk);
  // עמוד שחור מאחורי חלון הדלת — החלון נראה ארוך, כמו במקור
  if (level < 2) for (const s of [-1, 1]) g4patch(T, (u, v) => sf.S(g4mix(1.52, 1.78, u), g4mix(1.68, 2.16, v), s), 1, 1, full ? 0.006 : 0.014, G4C.glassy, [s, 0, 0]);
}

// ---- דאף XG: גריל אנכי במסגרת, פנסים אופקיים, פגוש ישר רחב, מגן שמש שטוח, מראות מרובעות ----
function g4xg(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, P = B.shell, full = !level;
  const cs = full ? [0.05, 0.1, 0.18, 0.6] : [0.1, 0.6];
  g4cowl(h, 0.97, g4paint, 0.045, 0.05, 0);
  g4band(P, g4line(h, 0.4, full ? [0, 0.6, 1.1] : [0, 1.1], cs), 0.3, 0.5, [0.045, 0.06], G4C.plast, { ends: 1 });
  if (level < 2) {
    // קורת כרום רחבה מעל הגריל ופס אור לכל הרוחב
    g4band(T, g4line(h, 1.25, full ? [0, 0.6, 1.0] : [0, 1.0]), 1.225, 1.275, [0.03, 0.03], G4C.chrome, { ends: 1 });
    for (const s of [-1, 1]) g4patch(B.lights, (u, v) => sf.F(s * g4mix(0.68, 1.16, u), g4mix(0.875, 0.9, v)), full ? 3 : 1, 1, full ? 0.012 : 0.026, G4DRL, [0, 0, -1]);
    g4band(T, g4line(h, 2.24, full ? [0, 0.6, 1.0, 1.12] : [0, 1.1]), 2.15, 2.3, [0.14, 0.05], G4C.glassy, { ends: 1 });
    // לוח כהה בין הפנס לפגוש
    for (const s of [-1, 1]) g4patch(T, (u, v) => sf.F(s * g4mix(0.7, 1.12, u), g4mix(0.52, 0.64, v)), full ? 2 : 1, 1, full ? 0.006 : 0.014, G4C.blk, [0, 0, -1]);
  }
  g4mirrors(h, S.k0 + 0.2, [[1.98, 0.36, 0.24, 0.1], [1.62, 0.22, 0.24, 0.1]], [2.14, 1.6], { r: 0.012, x: 0.15 });
  g4steps(h, 0.3, S.dA - S.ra - 0.04, 0.32, 0.92, 3, G4C.steel);
  g4arch(h, 0.045, 0.02);
  g4handle(h, 1.2, G4C.blk);
  g4rail(h, 1.47, 1.1, 2.2);
}
// ---- מאן TGL: "חיוך" כסוף בתחתית הגריל, פגוש פלסטיק מלבני עם פנסים אופקיים, מראות על זרועות צינור ----
function g4tgl(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, full = !level;
  g4cowl(h, 1.02, g4paint, 0.07, 0.07, 0);
  const k = 0.42 * W, X = (full ? [0, 0.35, 0.62, 0.84, 0.985] : [0, 0.6, 0.98]).map((q) => q * k), up = X.map((x) => 0.24 * Math.pow(x / k, 3.2));
  if (level < 2) {
    g4band(T, g4line(h, 0.92, X), up.map((q) => 0.885 + q), up.map((q) => 0.935 + q), [0.035, 0.03], G4C.steel, { ends: full ? 1 : 0, lip: full ? 1 : 0 }); // החיוך
    g4band(T, g4line(h, 1.4, full ? [0, 0.6, 1.0] : [0, 1.0]), 1.385, 1.42, 0.03, G4C.chrome, { ends: full ? 1 : 0, lip: full ? 1 : 0 });
    g4band(T, g4line(h, 2.52, full ? [0, 0.55, 0.95, 1.06] : [0, 1.04]), 2.44, 2.56, [0.15, 0.04], G4C.blk, { ends: 1 });
  }
  // פגוש: שפה עליונה מעל הפנסים, וגוש תחתון בולט
  const cs = full ? [0.07, 0.13, 0.3] : [0.12, 0.3];
  g4band(T, g4line(h, 0.52, full ? [0, 0.62, 0.95, 1.08] : [0, 1.05], cs), 0.5, 0.63, [0.055, 0.04], G4C.plast, { ends: 1 });
  if (full) for (const s of [-1, 1]) for (const [x, y] of [[0.93, 0.42]]) { const p = sf.F(s * x, y); B.lights.box(p[0], y, p[2] - 0.008, 0.16, 0.07, 0.02, { ...G4LAMP, c: g4lin('#cfd6dc') }); }
  g4mirrors(h, S.k0 + 0.14, [[2.06, 0.42, 0.22, 0.12], [1.7, 0.2, 0.22, 0.12]], [2.2, 1.68], { r: 0.02 });
  g4steps(h, 0.3, S.dA - S.ra - 0.03, 0.34, 1.02, 2, G4C.steel);
  g4arch(h, 0.045, 0.02);
  g4handle(h, 1.2);
  g4rail(h, 1.47, 1.2, 2.2, G4C.blk);
  // פתחי אוורור על הדופן האחורית של הקבינה
  if (full) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g4patch(T, (u, v) => sf.S(g4mix(1.6, 1.88, u), 1.86 + i * 0.07 + v * 0.034, s), 1, 1, 0.006, G4C.blk, [s, 0, 0]);
}
// ---- וולוו FE חשמלית: לוח חזית סגור, פס אור בין פנסי ה-V, מסיט רוח מעוגל על הגג וכנפיים לצדו ----
const G4DEF = [[0.72, 2.58, 2.66, 0.8], [0.9, 2.6, 2.88, 0.94], [1.15, 2.6, 3.1, 1.04], [1.45, 2.6, 3.26, 1.1], [1.75, 2.6, 3.34, 1.13], [1.96, 2.6, 3.36, 1.14]];
function g4fe(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, P = B.shell, full = !level;
  g4roof(P, full ? G4DEF : G4DEF.filter((_, i) => i % 2 || !i), z, full ? 16 : level === 1 ? 8 : 6, 0.62);
  g4cowl(h, 0.84, g4paint, 0.06);
  if (level < 2) {
    // הלוח הסגור: קו שקוע מסביב, ופס כהה דק עם אור לכל הרוחב
    g4front(h, T, -0.84, 0.84, 1.1, 1.18, full ? 0.006 : 0.012, G4C.glassy, full ? 8 : 3);
    g4front(h, B.lights, -0.82, 0.82, 1.132, 1.15, full ? 0.011 : 0.024, G4DRL, full ? 8 : 3);
    for (const s of [-1, 1]) for (const [xa, ya, xb, yb] of [[0.88, 0.95, 1.12, 1.085], [0.99, 0.79, 1.12, 0.92]]) g4patch(B.lights, (u, v) => sf.F(s * g4mix(xa, xb, u), g4mix(ya, yb, u) + (v - 0.5) * 0.03), full ? 3 : 1, 1, full ? 0.012 : 0.026, G4DRL, [0, 0, -1]);
  }
  if (full) for (const y of [0.78, 1.36]) g4front(h, T, -0.72, 0.72, y, y + 0.012, 0.004, G4C.void, 8); // תפרי הלוח
  const cs = full ? [0.1, 0.2, 0.4, 0.56] : [0.2, 0.56];
  g4band(T, g4line(h, 0.4, full ? [0, 0.45, 0.85] : [0, 0.9], cs), 0.25, 0.44, full ? [0.02, 0.045] : [0.045, 0.06], G4C.plast, { ends: 1 });
  g4mirrors(h, S.k0 + 0.14, [[2.0, 0.46, 0.2, 0.15]], [2.16], { a: G4C.glassy, r: 0.06, arm: 0.024 });
  g4arch(h, 0.045, 0.02);
  g4handle(h, 1.2);
  if (level < 2) for (const s of [-1, 1]) g4patch(T, (u, v) => sf.S(g4mix(1.5, 1.92, u), g4mix(1.74, 2.24, v), s), 1, 1, full ? 0.006 : 0.014, G4C.glassy, [s, 0, 0]); // זכוכית מדומה מאחורי הדלת
}
// לוחות צד חלקים בין הגלגלים (המערכת של הרכב השלם)
function g4skirts(h) {
  const { B, level, info, W, L } = h, d = info.d, a = d.hood + d.ws + d.roof + 0.24 - L / 2, b = info.zR - info.r - 0.16, y1 = 0.98;
  for (const s of [-1, 1]) {
    B.shell.box(s * (W / 2 - 0.035), (0.42 + y1) / 2, (a + b) / 2, 0.05, y1 - 0.42, b - a, g4paint);
    if (level < 2) { B.shell.box(s * (W / 2 - 0.035), 0.36, (a + b) / 2, 0.056, 0.12, b - a, G4C.blk); B.shell.box(s * (W / 2 - 0.008), 0.83, (a + b) / 2, 0.006, 0.05, b - a - 0.1, G4C.blk); }
  }
}
const X4 = {
  tgl: { cab: g4tgl },
  fe: { cab: g4fe, body: g4skirts },
  arocs: { cab: g4arocs },
  arocsT: { cab: g4arocsT, body: g4boomLights },
  fm: { cab: g4fm },
  xg: { cab: g4xg },
};


// ==================================================================================================================
// ---- קבוצה 5 ----
import { patch as g5patch, edgeOf as g5edge, truckPlan as g5plan, truckChassis as g5chassis, TK as g5TK } from './trim.js';
import { decalUV as g5uv } from './plates.js';
import { lin as g5lin, LG as g5LG, LIGHT_COLORS as g5LC } from './geo.js';
const g5fix = (c, ao) => ({ c: g5lin(c), m: 0, ...(ao ? { ao } : {}) }), g5m = (c, m, r) => ({ c: g5lin(c), mr: [m, r] });
const g5C = {
  white: g5fix('#f3f4f3'), whiteD: g5fix('#f3f4f3', 0.6), red: g5fix('#d3202a'), lime: g5fix('#d9e021'), ink: g5fix('#0b0c0e'), seam: g5fix('#6d747a'), frost: g5fix('#b4c2c7'), grey: g5fix('#8b9298'), dark: g5fix('#17191c'), black: g5fix('#101214'), yellow: g5fix('#f5b700'), alu: g5fix('#c6ccd2'), md: g5fix('#d3141c'),
  gloss: g5m('#0b0c0e', 0.05, 0.12), trim: g5m('#17191c', 0, 0.5), chrome: g5m('#e2e6ea', 1, 0.1), aluM: g5m('#c6ccd2', 0.85, 0.32), tread: g5m('#8b9298', 0.75, 0.46), void: g5m('#060708', 0, 0.85), refl: g5m('#d5201f', 0, 0.3), mirror: g5m('#a9b8c4', 0.55, 0.06),
};
const g5sirA = { c: g5lin('#b01216'), mr: [0, 0.1], g: g5LG.sirA }, g5sirB = { c: g5lin('#1434b4'), mr: [0, 0.1], g: g5LG.sirB }, g5scene = { c: g5lin('#e6ebee'), mr: [0.1, 0.15], g: g5LG.aux }, g5sign = { c: [1, 1, 1], mr: [0, 0.4], g: 10 };
const g5tail = { c: g5lin('#b3141c'), mr: [0.02, 0.26], g: g5LG.tail }, g5rev = { c: g5lin('#ecebea'), mr: [0.2, 0.15], g: g5LG.rev }, g5amber = (sx) => ({ c: g5lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? g5LG.indL : g5LG.indR });
const g5sir = (sx) => (sx < 0 ? g5sirA : g5sirB), g5mix = (a, b, t) => a + (b - a) * t, G5S = [-1, 1];
const g5glow = (glows, p, n, sx, size = 0.45) => glows.push({ p, n, size, g: sx < 0 ? g5LG.sirA : g5LG.sirB, col: g5LC[sx < 0 ? g5LG.sirA : g5LG.sirB], omni: true });
// מלבן על דופן הצד / האחור של הגוף
const g5side = (h, T, sx, d0, d1, y0, y1, off, a, nu = 1, nv = 1) => g5patch(T, (u, v) => h.sf.S(g5mix(d0, d1, u), g5mix(y0, y1, v), sx), nu, nv, off, a, [sx, 0, 0]);
const g5R = (h) => g5edge(h.sf.R, h.L / 2); // בקצה הדופן: הנקודה האחרונה שקיימת
const g5rear = (h, T, x0, x1, y0, y1, off, a, nu = 1, nv = 1) => g5patch(T, (u, v) => g5R(h)(g5mix(x0, x1, u), g5mix(y0, y1, v)), nu, nv, off, a, [0, 0, 1]);
// חיתוך מצולע במלבן (שברונים על דלת): מחזיר מצולע קמור
function g5clip(P, x0, x1, y0, y1) {
  for (const [k, s, c] of [[0, 1, x0], [0, -1, -x1], [1, 1, y0], [1, -1, -y1]]) {
    const o = [];
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], fa = a[k] * s - c, fb = b[k] * s - c; if (fa >= 0) o.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); o.push([g5mix(a[0], b[0], t), g5mix(a[1], b[1], t)]); } }
    P = o; if (P.length < 3) return [];
  }
  return P;
}
// שברוני אזהרה: פסים אלכסוניים שיורדים מהאמצע החוצה. at(x, y) — נקודה על הדלת
function g5chev(T, at, x0, x1, y0, y1, w, a) {
  const s = x0 + x1 < 0 ? -1 : 1, X0 = Math.min(Math.abs(x0), Math.abs(x1)), X1 = Math.max(Math.abs(x0), Math.abs(x1));
  for (let b = y0 - w; b < y1 + X1; b += w * 2) { // הקו: y = b − (x − X0)
    const P = g5clip([[X0, b], [X0, b + w], [X1, b + w - (X1 - X0)], [X1, b - (X1 - X0)]], X0, X1, y0, y1);
    for (let k = 1; k + 1 < P.length; k++) { const q = [P[0], P[k], P[k + 1]].map(([x, y]) => at(s * x, y)); const n = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); if (n >= 0) T.tri(q[0], q[1], q[2], a); else T.tri(q[0], q[2], q[1], a); }
  }
}
// גשר אורות משולב בגג: פרופיל [d, y] ×4 (תחתית אחורית, שפה תחתונה, שפה עליונה, גב) לכל הרוחב, והקצוות נמשכים לאחור.
// העדשות — הפס הקדמי: אדום בצד הנהג, כחול בצד הנוסע, ובאמצע לבן אטום
function g5pod(h, prof, xe, sweep, n, body) {
  const { B, z, sf, level } = h, P = B.shell, L = B.lights;
  const at = (t, k) => { const q = Math.abs(t) ** 2.6, d = prof[k][0] + sweep * q, x = t * xe, yb = sf.T(prof[k][0], x)[1]; return [x, k === 0 || k === 3 ? Math.min(prof[k][1], yb + 0.02) - (k === 3 ? 0.012 + 0.06 * q : 0.02) : prof[k][1] - 0.05 * q, z(d)]; };
  const strip = (T, t0, t1, k, m, a, w) => g5patch(T, (u, v) => { const t = g5mix(t0, t1, u), p = at(t, k), q = at(t, k + 1); return [p[0], g5mix(p[1], q[1], v), g5mix(p[2], q[2], v)]; }, m, 1, 0, a, w); // נורמלים חלקים
  if (!level) strip(P, -1, 1, 0, n, g5C.ink, [0, -1, 0]);
  strip(P, -1, 1, 2, n, body, [0, 1, 0]);
  if (level === 2) for (const s of G5S) strip(L, 0, s, 1, 1, g5sir(s), [0, 0, -1]);
  else { const m = level ? 2 : 6; for (const s of G5S) strip(L, s * 0.14, s, 1, m, g5sir(s), [0, 0, -1]); strip(P, -0.14, 0.14, 1, 1, g5C.dark, [0, 0, -1]); }
  if (level < 2) for (const s of G5S) { const q = [0, 1, 2, 3].map((k) => at(s, k)); if (s > 0) { P.quad(q[1], q[0], q[3], q[2], body); } else P.quad(q[0], q[1], q[2], q[3], body); }
  if (!level) for (const s of G5S) for (const u of [0.35, 0.8]) { const p = at(s * u, 1), r = at(s * u, 2); g5glow(h.glows, [p[0], (p[1] + r[1]) / 2, p[2] - 0.05], [0, 0.2, -1], s, 0.55); }
}
// חלון חלבי במסגרת שחורה על הצד
function g5frost(h, sx, d0, d1, y0, y1) {
  const P = h.B.shell, far = h.level > 0;
  if (!far) g5side(h, P, sx, d0 - 0.03, d1 + 0.03, y0 - 0.03, y1 + 0.03, 0.004, g5C.ink, 3, 1);
  g5side(h, P, sx, d0, d1, y0, y1, far ? 0.014 : 0.009, g5C.frost, far ? 1 : 3, 1);
}
// פנס זירה / מהבהב על הדופן: תושבת ועדשה
function g5sideLamp(h, sx, d, y, w, a) {
  const p = h.sf.S(d, y, sx);
  h.B.detail.box(p[0] + sx * 0.008, y, p[2], 0.034, 0.105, w + 0.03, g5C.trim);
  g5side(h, h.B.lights, sx, d - w / 2, d + w / 2, y - 0.036, y + 0.036, 0.031, a);
}
// דלת הזזה (ימין): תפרים, מסילה שקועה וידית
function g5slide(h, d0, d1, y0, y1, yr, d2) {
  const P = h.B.shell, D = h.B.detail, t = 0.005, sx = 1;
  for (const [a, b, c, e] of [[d0 - t, d0 + t, y0, y1], [d1 - t, d1 + t, y0, y1], [d0, d1, y0 - t, y0 + t], [d0, d1, y1 - t, y1 + t]]) g5side(h, P, sx, a, b, c, e, 0.0035, g5C.ink, b - a > 0.1 ? 3 : 1, e - c > 0.1 ? 4 : 1);
  g5side(h, D, sx, d1 - 0.12, d2, yr - 0.026, yr + 0.026, 0.0035, g5C.void, 5, 1);
  g5side(h, D, sx, d1 - 0.1, d2 - 0.02, yr - 0.008, yr + 0.008, 0.007, g5C.aluM, 5, 1);
  const p = h.sf.S(d0 + 0.13, yr - 0.24, sx);
  g5side(h, D, sx, d0 + 0.05, d0 + 0.21, yr - 0.285, yr - 0.195, 0.006, g5C.gloss);
  D.cbox(p[0] + 0.022, yr - 0.24, p[2], 0.022, 0.028, 0.15, 0.008, g5C.gloss);
}
// הדלתות האחוריות של ואן: תפרים, צירים, חלונות חלביים, ידית, מהבהבים, מדרגה
function g5vanBack(h, o) {
  const { B, glows, level } = h, P = B.shell, D = B.detail, far = level > 0;
  for (const s of G5S) {
    if (!far) g5rear(h, P, s * (o.w0 - 0.025), s * (o.w1 + 0.025), o.wy0 - 0.025, o.wy1 + 0.025, 0.005, g5C.ink, 2, 1);
    g5rear(h, P, s * o.w0, s * o.w1, o.wy0, o.wy1, far ? 0.014 : 0.01, g5C.frost, far ? 1 : 2, 1);
  }
  const R = g5R(h);
  if (far) { if (level === 1) for (const s of G5S) { const p = R(s * o.lx, o.ly); B.lights.box(p[0], o.ly, p[2] + 0.02, 0.24, 0.08, 0.05, g5sir(s)); } return; }
  const t = 0.005;
  g5rear(h, P, -0.007, 0.007, o.y0, o.y1, 0.004, g5C.ink, 1, 4);
  for (const s of G5S) {
    g5rear(h, P, s * (o.x - t), s * (o.x + t), o.y0, o.y1, 0.0035, g5C.ink, 1, 4);
    for (const y of [o.y0, o.y1]) g5rear(h, P, 0, s * o.x, y - t, y + t, 0.0035, g5C.ink, 2, 1);
    for (const y of o.hy) { const p = R(s * (o.x + 0.012), y); D.box(p[0], y, p[2] + 0.012, 0.085, 0.075, 0.04, g5C.gloss); }
    const p = R(s * o.lx, o.ly);
    D.cbox(p[0], o.ly, p[2] + 0.004, 0.3, 0.115, 0.05, 0.02, g5C.trim); B.lights.box(p[0], o.ly, p[2] + 0.026, 0.25, 0.072, 0.03, g5sir(s)); g5glow(glows, [p[0], o.ly, p[2] + 0.07], [0, 0, 1], s, 0.5);
  }
  const p = R(0.12, o.hd); g5rear(h, D, 0.03, 0.27, o.hd - 0.05, o.hd + 0.05, 0.006, g5C.gloss); D.cbox(0.15, o.hd + 0.01, p[2] + 0.024, 0.17, 0.026, 0.02, 0.008, g5C.chrome);
  // מדרגה אחורית
  const q = R(0, 0.47); q[2] -= 0.02; D.cbox(0, 0.4, q[2] + 0.0, 1.62, 0.13, 0.13, 0.02, g5C.trim); D.box(0, 0.468, q[2] + 0.005, 1.5, 0.01, 0.1, g5C.tread);
  for (const s of G5S) B.detail.box(s * 0.7, 0.4, q[2] + 0.066, 0.16, 0.05, 0.004, g5C.refl);
}
// מהבהבים בגריל
function g5grille(h, x, y) {
  for (const s of G5S) { const p = h.sf.F(s * x, y); if (!p) continue; h.B.detail.box(p[0], y, p[2] - 0.022, 0.17, 0.06, 0.03, g5C.trim); h.B.lights.box(p[0], y, p[2] - 0.034, 0.145, 0.038, 0.02, g5sir(s)); g5glow(h.glows, [p[0], y, p[2] - 0.08], [0, 0, -1], s, 0.4); }
}

// ---- אמבולנס קופסה: פאנל בולט עם שפה משופעת על מישור הצד (x) או האחור (z) ----
function g5panel(T, at, u0, u1, v0, v1, t, a, rim = 0.012) { // at(u, v, o) → נקודה, o — כמה החוצה; הסדר u ימינה ו-v למעלה כשמסתכלים מבחוץ
  const O = [at(u0, v0, 0), at(u1, v0, 0), at(u1, v1, 0), at(u0, v1, 0)], I = [at(u0 + rim, v0 + rim, t), at(u1 - rim, v0 + rim, t), at(u1 - rim, v1 - rim, t), at(u0 + rim, v1 - rim, t)];
  T.quad(I[0], I[1], I[2], I[3], a);
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; T.quad(O[k], O[j], I[j], I[k], a); }
}
const g5flat = (T, at, u0, u1, v0, v1, o, a) => T.quad(at(u0, v0, o), at(u1, v0, o), at(u1, v1, o), at(u0, v1, o), a);
const g5decal = (T, name, at, u0, u1, v0, v1, o) => { const p = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]], a = at(u0, v0, 0), b = at(u0, v0, 1), n = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; for (const [u, v] of p) { const q = at(g5mix(u0, u1, u), g5mix(v0, v1, v), o), w = g5uv(name, u, v); T.vert(q[0], q[1], q[2], n[0], n[1], n[2], g5sign, w[0], w[1]); } };
// מגן דוד: שני משולשים שלובים (קו)
function g5star(T, at, cu, cv, r, o, far) {
  const k = 0.68;
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
    const p = (j, q) => { const t = (j / 3) * Math.PI * 2 * s; return at(cu + Math.sin(t) * r * q, cv + s * Math.cos(t) * r * q, o + (s > 0 ? 0 : 0.001)); };
    T.quad(p(i + 1, 1), p(i, 1), p(i, k), p(i + 1, k), g5C.md);
  }
  void far;
}
function g5boxBody(h) {
  const { S, info, B, glows, level, W } = h, p = g5plan(info), P = B.shell, D = B.detail, Q = B.lights, far = level > 0, { z0, z1, zr, r } = p, top = p.top, hw = W / 2;
  const lo = 0.5, ch = 0.13, cf = 0.16, R = r + 0.09, zf = z0 + cf, near = level < 2;
  p.lid = r + R - 0.02;
  if (!far) g5chassis(p, info, B, { tanks: false, lift: true });
  // הדפנות: עמודות עם קשת גלגל אמיתית
  const arc = far ? (near ? 6 : 4) : 10, col = [[zf, lo], [zr - R, lo]];
  for (let k = 0; k <= arc; k++) { const t = Math.PI * (1 - k / arc); col.push([zr + Math.cos(t) * R, r + Math.sin(t) * R]); }
  col.push([zr + R, lo], [z1, lo]);
  const ys = top - ch;
  for (const s of G5S) {
    const V = (x, y, z) => [s * x, y, z], q4 = (a, b, c, d, m) => (s > 0 ? P.quad(d, c, b, a, m) : P.quad(a, b, c, d, m));
    for (let i = 1; i < col.length; i++) { const [a, ya] = col[i - 1], [b, yb] = col[i]; if (b - a > 1e-4) q4(V(hw, ya, a), V(hw, yb, b), V(hw, ys, b), V(hw, ys, a), g5C.white); if (!far && ya >= r - 0.01 && yb >= r - 0.01) q4(V(hw - 0.42, ya, a), V(hw - 0.42, yb, b), V(hw, yb, b), V(hw, ya, a), g5C.dark); }
    q4(V(hw, ys, zf), V(hw, ys, z1), V(hw - ch, top, z1), V(hw - ch, top, zf), g5C.white); // פינה חתוכה למעלה
    q4(V(hw - cf, lo, z0), V(hw, lo, zf), V(hw, ys, zf), V(hw - cf, ys, z0), g5C.white); // פינה חתוכה מלפנים
    P.tri(...(s < 0 ? [V(hw - cf, ys, z0), V(hw, ys, zf), V(hw - ch, top, zf)] : [V(hw - ch, top, zf), V(hw, ys, zf), V(hw - cf, ys, z0)]), g5C.white);
    if (near) for (const [a, b] of [[z0, zr - R], [zr + R, z1]]) q4(V(hw - 0.55, lo, a), V(hw - 0.55, lo, b), V(hw - (a === z0 ? 0.02 : 0), lo, b), V(hw - (a === z0 ? cf : 0), lo, a), g5C.dark);
  }
  const xf = hw - cf, xt = hw - ch;
  P.quad([xf, lo, z0], [-xf, lo, z0], [-xf, ys, z0], [xf, ys, z0], g5C.white);
  P.quad([xf, ys, z0], [-xf, ys, z0], [-xt, top, zf], [xt, top, zf], g5C.white);
  P.quad([-xt, top, z1], [xt, top, z1], [xt, top, zf], [-xt, top, zf], g5C.white);
  P.quad([-hw, lo, z1], [hw, lo, z1], [hw, ys, z1], [-hw, ys, z1], g5C.white); P.quad([-hw, ys, z1], [hw, ys, z1], [xt, top, z1], [-xt, top, z1], g5C.white);
  // ---- הצדדים ---- u — מהקצה השמאלי של מי שמסתכל מבחוץ
  const e = far ? 0.014 : 0.004, zm = (k) => g5mix(z0, z1, k);
  for (const s of G5S) {
    const at = (u, v, o) => [s * (hw + o), v, s > 0 ? -u : u], U = (a, b) => (s > 0 ? [-b, -a] : [a, b]);
    const F = (T, a, b, y0, y1, o, m) => { const [u0, u1] = U(a, b); g5flat(T, at, u0, u1, y0, y1, o, m); }, G = (a, b, y0, y1, t, m) => { const [u0, u1] = U(a, b); g5panel(P, at, u0, u1, y0, y1, t, m); };
    const fence = zr - R - 0.05, aft = zr + R + 0.05, yb0 = 1.12, yb1 = 1.36;
    F(P, zf, z1 - 0.01, yb0, yb1, e, g5C.red);
    if (near) F(P, zf, z1 - 0.01, 1.03, 1.08, e, g5C.lime);
    const w0 = z0 + (s > 0 ? 0.36 : 0.44), w1 = w0 + 0.84, wy0 = 1.92, wy1 = 2.42;
    if (far) F(P, w0, w1, wy0, wy1, 0.014, g5C.ink);
    else { F(P, w0 - 0.035, w1 + 0.035, wy0 - 0.035, wy1 + 0.035, s > 0 ? 0.0265 : 0.005, g5C.grey); const [a, b] = U(w0, w1); g5flat(B.glass, at, a, b, wy0, wy1, s > 0 ? 0.031 : 0.0095, { t: 2 }); }
    // מגן דוד וכיתוב
    const [sa, sb] = U(zm(0.4), zm(0.4) + 1.1), sc = s > 0 ? -1 : 1;
    if (near || s > 0 || s < 0) g5star(P, at, sc * zm(0.77), 2.13, 0.36, far ? 0.016 : 0.005);
    g5decal(Q, 'ambulance', at, sa, sb, 1.56, 1.835, far ? 0.016 : 0.005);
    // פסי אורות בראש התיבה
    const lamps = [[0.09, g5sir(s)], [0.5, g5scene], [0.91, g5sir(-s)]];
    for (const [k, m] of lamps) { if (far && m === g5scene) continue; const c = zm(k); if (far) { if (near) F(Q, c - 0.17, c + 0.17, ys - 0.15, ys - 0.05, 0.02, m); continue; } D.box(s * (hw + 0.012), ys - 0.1, c, 0.05, 0.135, 0.4, g5C.aluM); Q.box(s * (hw + 0.03), ys - 0.1, c, 0.03, 0.095, 0.35, m); if (m !== g5scene) g5glow(glows, [s * (hw + 0.09), ys - 0.1, c], [s, 0, 0], m === g5sirA ? -1 : 1, 0.5); }
    if (far) continue;
    // תאי ציוד: פאנל בולט, מסגרת כהה וידית
    const locker = (a, b, y0, y1, hx) => { F(P, a - 0.012, b + 0.012, y0 - 0.012, y1 + 0.012, 0.0035, g5C.seam); G(a, b, y0, y1, 0.022, g5C.white); D.box(s * (hw + 0.026), (y0 + y1) / 2 + 0.06, hx, 0.012, 0.1, 0.13, g5C.trim); D.box(s * (hw + 0.036), (y0 + y1) / 2 + 0.06, hx, 0.014, 0.024, 0.1, g5C.chrome); };
    if (s < 0) { const m = (zf + fence) / 2; locker(zf + 0.04, m - 0.02, 0.56, 0.99, m - 0.12); locker(m + 0.02, fence, 0.56, 0.99, fence - 0.1); } else {
      // דלת צד (ימין): עם החלון, מדרגה וידית
      const a = z0 + 0.22, b = a + 1.12; F(P, a - 0.012, b + 0.012, 0.55, 2.62, 0.0035, g5C.seam); G(a, b, 0.56, 2.61, 0.022, g5C.white);
      F(P, a + 0.012, b - 0.012, yb0, yb1, 0.0255, g5C.red); F(P, a + 0.012, b - 0.012, 1.03, 1.08, 0.0255, g5C.lime);
      D.box(hw + 0.03, 1.5, b - 0.12, 0.014, 0.12, 0.16, g5C.trim); D.box(hw + 0.042, 1.5, b - 0.12, 0.016, 0.026, 0.13, g5C.chrome);
      D.cbox(hw - 0.02, 0.42, (a + b) / 2, 0.24, 0.05, 0.8, 0.012, g5C.tread); for (const y of [0.8, 1.7, 2.45]) D.box(hw + 0.018, y, a - 0.01, 0.03, 0.09, 0.04, g5C.aluM);
      if (fence - b > 0.35) locker(b + 0.06, fence, 0.56, 0.99, fence - 0.1);
    }
    locker(aft, z1 - 0.1, 0.56, 0.99, z1 - 0.22);
    // שפת הקשת
    g5patch(P, (u, v) => { const t = Math.PI * (1 - u), q = R + v * 0.07; return [s * (hw + (v < 0.5 ? 0.03 : 0.004)), r + Math.sin(t) * q, zr + Math.cos(t) * q]; }, 10, 1, 0, g5C.black, [s, 0, 0]);
    D.box(s * (hw - 0.01), lo + 0.012, (zf + zr - R) / 2, 0.05, 0.05, zr - R - zf, g5C.aluM);
  }
  // ---- מלפנים, מעל הקבינה ----
  {
    const at = (u, v, o) => [-u, v, z0 - o], y = ys - 0.13;
    if (near) for (const [x, m] of [[-0.8, g5sirA], [-0.4, g5sirA], [0, g5scene], [0.4, g5sirB], [0.8, g5sirB]]) {
      if (far) { if (x) g5flat(Q, at, -x - 0.17, -x + 0.17, y - 0.05, y + 0.05, 0.02, m); continue; }
      D.box(x, y, z0 - 0.012, 0.38, 0.14, 0.05, g5C.aluM); Q.box(x, y, z0 - 0.032, 0.33, 0.1, 0.03, m); if (x) g5glow(glows, [x, y, z0 - 0.09], [0, 0, -1], x, 0.5);
    }
    if (!far) g5decal(Q, 'ambulance', at, -0.5, 0.5, 2.36, 2.61, 0.005);
  }
  // ---- מאחור: שתי דלתות, כל אחת גוף משלה ----
  const at = (u, v, o) => [u, v, z1 + o], ry0 = 0.66, ry1 = 2.62;
  for (const s of G5S) {
    const a = s > 0 ? 0.008 : -0.97, b = s > 0 ? 0.97 : -0.008;
    if (!far) {
      g5flat(P, at, a - 0.012, b + 0.012, ry0 - 0.012, ry1 + 0.012, 0.0035, g5C.seam); g5panel(P, at, a, b, ry0, ry1, 0.03, g5C.white);
      g5flat(P, at, s > 0 ? 0.13 : -0.82, s > 0 ? 0.82 : -0.13, 1.82, 2.44, 0.034, g5C.ink); g5flat(B.glass, at, s > 0 ? 0.16 : -0.79, s > 0 ? 0.79 : -0.16, 1.85, 2.41, 0.038, { t: 2 });
      g5flat(P, at, a + 0.015, b - 0.015, 0.7, 1.4, 0.034, g5C.lime); g5chev(P, (x, y) => at(x, y, 0.0385), s * 0.023, s * 0.955, 0.7, 1.4, 0.15, g5C.red);
      for (const y of [0.85, 1.6, 2.5]) D.cbox(s * 0.985, y, z1 + 0.024, 0.1, 0.1, 0.05, 0.012, g5C.aluM);
      D.box(s * 0.1, 1.6, z1 + 0.036, 0.09, 0.24, 0.012, g5C.trim); D.box(s * 0.1, 1.6, z1 + 0.05, 0.026, 0.2, 0.02, g5C.chrome);
    } else { g5flat(P, at, s > 0 ? 0.16 : -0.79, s > 0 ? 0.79 : -0.16, 1.85, 2.41, 0.014, g5C.ink); if (near) { g5flat(P, at, a, b, 0.7, 1.4, 0.014, g5C.lime); g5chev(P, (x, y) => at(x, y, 0.026), s * 0.023, s * 0.955, 0.7, 1.4, 0.24, g5C.red); } }
    // אשכול פנסים אנכי בפינה: אדום, ענבר, לבן
    const x = s * 1.1;
    if (far) Q.box(x, 1.2, z1 + 0.012, 0.12, 0.5, 0.03, g5tail);
    else {
      D.cbox(x, 1.2, z1 + 0.006, 0.15, 0.62, 0.04, 0.012, g5C.trim);
      Q.box(x, 1.39, z1 + 0.026, 0.115, 0.2, 0.02, g5tail); Q.box(x, 1.2, z1 + 0.026, 0.115, 0.13, 0.02, g5amber(s)); Q.box(x, 1.02, z1 + 0.026, 0.115, 0.17, 0.02, g5rev);
      glows.push({ p: [x, 1.39, z1 + 0.06], n: [0, 0, 1], size: 0.45, g: g5LG.tail, col: g5LC[1] });
    }
    const c = s * 0.78, y = ys - 0.1, m = g5sir(s);
    if (far) { if (near) Q.box(c, y, z1 + 0.014, 0.35, 0.09, 0.03, m); } else { D.box(c, y, z1 + 0.012, 0.42, 0.135, 0.05, g5C.aluM); Q.box(c, y, z1 + 0.03, 0.36, 0.095, 0.03, m); g5glow(glows, [c, y, z1 + 0.09], [0, 0, 1], s, 0.55); }
  }
  // מדרגה אחורית ולוחית
  if (far) { if (near) P.box(0, 0.5, z1 + 0.09, W * 0.86, 0.09, 0.26, g5C.grey); }
  else {
    Q.box(0, ys - 0.1, z1 + 0.02, 0.5, 0.07, 0.03, g5scene);
    D.cbox(0, 0.5, z1 + 0.1, W * 0.86, 0.08, 0.28, 0.015, g5C.tread); D.cbox(0, 0.37, z1 + 0.03, W * 0.9, 0.17, 0.1, 0.02, g5C.trim);
    for (const s of G5S) { D.box(s * 0.62, 0.38, z1 + 0.0815, 0.55, 0.055, 0.004, g5C.refl); }
    D.box(0, 0.47, z1 + 0.246, 0.57, 0.15, 0.02, g5C.trim); Q.box(0, 0.47, z1 + 0.256, 0.52, 0.11, 0.008, { c: [1, 1, 1], mr: [0, 0.38], g: g5LG.plateR });
  }
  void S;
}
// קבינת F‑550: פגוש כרום, כנפיים רחבות מעל הגלגלים, מדרגות צד ומראות גדולות
function g5cab(h) {
  const { S, B, sf, level, z, W, glows } = h, P = B.shell, D = B.detail, far = level > 0, near = level < 2, paint = { c: [1, 1, 1], m: 1 }, R = S.ra, hw = W / 2, X = 1.185;
  const front = -S.L / 2;
  for (const s of G5S) {
    // כנף: יוצאת מהפח בקשת רחבה, שפה עבה, וחזרה פנימה
    const n = far ? 5 : 12, prof = far ? [[0.24, 0], [0.0, 1]] : [[0.27, 0], [0.17, 0.6], [0.05, 0.96], [0.0, 1], [-0.02, 0.5]];
    const pt = (u, k) => { const t = Math.PI * (1.06 - 1.12 * u), q = R + prof[k][0], d = S.dA + Math.cos(t) * q, y = Math.max(S.gc + 0.14, S.r + Math.sin(t) * q), x0 = sf.sideX(Math.max(0.12, Math.min(S.L - 0.06, d)), Math.min(y, 1.3)) - 0.006; return [s * g5mix(x0, X, prof[k][1]), y, z(d)]; };
    for (let k = 0; k + 1 < prof.length; k++) g5patch(P, (u, v) => { const a = pt(u, k), b = pt(u, k + 1); return [0, 1, 2].map((i) => g5mix(a[i], b[i], v)); }, n, 1, 0, paint, k === 3 ? [0, -1, 0] : [s, 0.4, 0]);
    // פגוש: שני גושי כרום, ובאמצע שקע ללוחית
    if (far) { if (near) P.box(s * 0.68, 0.6, front - 0.03, 0.86, 0.3, 0.2, g5C.alu); } else {
      D.cbox(s * 0.74, 0.6, front - 0.02, 0.8, 0.3, 0.24, 0.04, g5C.chrome); D.cbox(s * 1.09, 0.6, front + 0.13, 0.12, 0.29, 0.28, 0.03, g5C.chrome, { ry: s * -0.35 });
      D.box(s * 0.72, 0.6, front - 0.141, 0.3, 0.11, 0.006, g5C.void); B.lights.box(s * 0.72, 0.6, front - 0.146, 0.24, 0.075, 0.008, { c: g5lin('#d4dce2'), mr: [0.1, 0.12], g: g5LG.head });
      D.box(s * 0.4, 0.42, front + 0.0, 0.05, 0.1, 0.12, g5C.trim);
      // מדרגת צד
      D.cbox(s * (hw + 0.03), 0.36, z(2.16), 0.2, 0.05, 1.24, 0.015, g5C.tread); D.box(s * (hw - 0.02), 0.42, z(2.16), 0.06, 0.1, 1.2, g5C.trim);
      // מראה גרירה גבוהה על שתי זרועות
    }
  }
  if (far) return;
  D.box(0, 0.727, front - 0.0, 0.62, 0.045, 0.13, g5C.chrome); D.box(0, 0.475, front - 0.03, 0.62, 0.05, 0.2, g5C.chrome);
  g5grille(h, 0.3, 1.07);
  // פנסי סימון על הגג (חמישה, כמו בטנדר כבד)
  for (const x of [-0.6, -0.2, 0.2, 0.6]) { const q = sf.T(S.k1 + 0.12, x); if (!q) continue; B.lights.box(x, q[1] + 0.014, q[2], 0.12, 0.035, 0.07, { c: g5lin('#e8931c'), mr: [0.05, 0.2], g: g5LG.aux }); }
  glows.push({ p: [0, S.H + 0.05, z(S.k1 + 0.12)], n: [0, 0.3, -1], size: 0.2, g: g5LG.aux, col: '#ffa020' });
}
const X5 = {
  g5sprint: {
    car(h) {
      const { B, level } = h, P = B.shell;
      g5pod(h, level === 2 ? [[1.98, 2.44], [1.9, 2.5], [1.96, 2.67], [2.5, 2.85]] : [[1.98, 2.44], [1.9, 2.49], [1.96, 2.67], [2.5, 2.85]], 0.82, level === 2 ? 0.1 : 0.3, level === 2 ? 2 : level ? 4 : 14, g5C.white);
      for (const s of G5S) if (level < 2 || s) g5frost(h, s, 2.8, 3.62, 1.6, 2.12);
      g5vanBack(h, { x: 0.81, y0: 0.5, y1: 2.56, w0: 0.13, w1: 0.7, wy0: 1.62, wy1: 2.24, hy: [0.78, 1.5, 2.4], lx: 0.66, ly: 2.72, hd: 1.12 });
      if (level) return;
      g5slide(h, 2.62, 3.84, 0.5, 2.3, 1.42, 6.0);
      for (const s of G5S) { g5sideLamp(h, s, 3.0, 2.64, 0.34, g5sir(s)); g5sideLamp(h, s, 4.3, 2.64, 0.26, g5scene); g5sideLamp(h, s, 5.9, 2.64, 0.34, g5sir(s)); const p = h.sf.S(3.0, 2.64, s); g5glow(h.glows, [p[0] + s * 0.07, 2.64, p[2]], [s, 0, 0], s, 0.45); }
      for (const s of G5S) { g5rear(h, P, s * 0.07, s * 0.8, 1.17, 1.3, 0.0045, g5C.red, 2, 1); }
      g5grille(h, 0.33, 0.93); g5grille(h, 0.52, 0.42);
    },
  },
  g5transit: {
    car(h) {
      const { B, level, glows, sf, z } = h, P = B.shell, D = B.detail;
      const y0 = sf.T(3.3, 0)[1];
      if (level) { P.box(0, y0 + 0.09, z(3.35), 1.1, 0.2, 1.1, g5C.dark); for (const s of G5S) { const x = s * 0.62, y = sf.T(2.2, 0.62)[1]; if (level === 1) B.lights.box(x, y + 0.07, z(2.2), 0.42, 0.12, 0.2, g5sir(s)); else for (const w of [-1, 1]) { const a = [x - w * 0.21, y - 0.02, z(2.2 + w * 0.1)], b = [x + w * 0.21, y - 0.02, z(2.2 + w * 0.1)]; B.lights.quad(a, b, [b[0], y + 0.13, z(2.2)], [a[0], y + 0.13, z(2.2)], g5sir(s)); } } }
      for (const s of G5S) g5frost(h, s, 2.78, 3.6, 1.56, 2.04);
      g5vanBack(h, { x: 0.82, y0: 0.5, y1: 2.34, w0: 0.12, w1: 0.72, wy0: 1.52, wy1: 2.08, hy: [0.78, 1.42, 2.2], lx: 0.68, ly: 2.41, hd: 1.42 });
      if (level) return;
      // יחידת מיזוג על הגג: גוף משופע, תריסים ומאוורר
      D.cbox(0, y0 + 0.02, z(3.35), 1.24, 0.06, 1.3, 0.02, g5C.trim); P.cbox(0, y0 + 0.12, z(3.35), 1.16, 0.2, 1.2, 0.05, g5C.dark, { top: [0.88, 0.8] });
      for (const x of [-0.26, 0.26]) D.cyl(x, y0 + 0.226, z(3.35), 0.2, 0.2, 0.014, 'y', g5C.trim, 10);
      for (const s of G5S) D.box(s * 0.24, y0 + 0.12, z(2.795), 0.42, 0.08, 0.02, g5C.void, 0, 0.35);
      // פסי אורות נפרדים: שניים מלפנים ושניים מאחור
      for (const [d, w] of [[2.2, 0.44], [5.55, 0.34]]) for (const s of G5S) {
        const q = sf.T(d, s * 0.62), y = q[1];
        D.box(s * 0.62, y + 0.018, z(d), w + 0.06, 0.055, 0.24, g5C.trim); B.lights.cbox(s * 0.62, y + 0.095, z(d), w, 0.1, 0.19, 0.03, g5sir(s)); g5glow(glows, [s * 0.62, y + 0.11, z(d)], [0, 1, 0], s, 0.55);
      }
      g5slide(h, 2.58, 3.76, 0.52, 2.1, 1.38, 5.75);
      for (const s of G5S) { g5sideLamp(h, s, 4.75, 2.28, 0.3, g5sir(s)); g5sideLamp(h, s, 5.5, 2.28, 0.24, g5scene); }
      g5grille(h, 0.3, 0.62);
    },
  },
  g5box: { cab: g5cab, back(h) { g5boxBody(h); return true; } },
};
void g5TK;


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
