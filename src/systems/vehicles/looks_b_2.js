// r9-cars-b — הגאומטריה המיוחדת של הדגמים ב-looks_b.js. ds.xb — השם כאן. בלי חומר, טקסטורה או קריאת ציור נוספת: אותן ארבע רשתות.
//   EXTRA[xb].car(h)  — ואן / טנדר (kind 'car'), אחרי carTrim (L0) או lodTrim (L1, L2)
//   EXTRA[xb].cab(h)  — קבינה של משאית, במערכת של הקבינה (z = d − S.L/2)
//   EXTRA[xb].back(h) — מרכב המשאית במקום truckBack; מחזירה true אם בנתה (אחרת נבנה הרגיל)
//   EXTRA[xb].body(h) — תוספת למרכב הרגיל, במערכת של הרכב השלם
// h = { S, info, B, glows, sf, level, z, dm, W, L }. level 0 — קרוב, 1 — ביניים, 2 — רחוק. ברמות 1–2 הכול ב-B.shell / B.lights / B.glass (לא ב-B.detail).
import { onTrunk } from './mesh_trunk.js';
import { read as g1read, write as g1write, split as g1split } from './mesh_doors.js';
import { lampPlan as g3plan, headShape as g3shape } from './lamps.js';
import { surf } from './body.js';
import { lin, LG, lin as g4lin, LG as G4LG, LIGHT_COLORS, lin as g5lin, LG as g5LG, LIGHT_COLORS as g5LC, lin as g6lin, LG as g6LG, LIGHT_COLORS as g6LC } from './geo.js';
import { patch, doorPlan, nowAt, markDoor, patch as g4patch, truckPlan, truckChassis, sideQuad, backQuad, TK, SIDES, edgeOf, patch as g5patch, edgeOf as g5edge, truckPlan as g5plan, truckChassis as g5chassis, TK as g5TK } from './trim.js';
import { roofCap as g4roof, fuelTank as g7tank, sideMarkers as g7marks } from './trim_trucks.js';
import { decalUV, decalUV as g5uv, decalUV as g6D } from './plates.js';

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
  for (const y of [D.y0 - 0.006, D.y1 + 0.006]) patch(B.shell, (u, v) => sf.R(g1lerp(-D.x1 - 0.012, D.x1 + 0.012, u), y + (v - 0.5) * 0.014), D.sn || 6, 1, 0.003, G1K, RW1);
  for (let i = 1; i < M; i++) patch(B.shell, (u, v) => P0(D.x + (u - 0.5) * 0.012, g1lerp(rows[i], rows[i + 1], v)), 1, 1, 0.004, G1K, RW1);
  return at;
}
const g1pane = (h, at, x0, x1, y0, y1) => { const e = 0.022 * Math.sign(x1 - x0); patch(h.B.detail, (u, v) => at(0.005)(g1lerp(x0 - e, x1 + e, u), g1lerp(y0 - 0.022, y1 + 0.022, v)), 2, 1, 0, G1B, RW1); patch(h.B.glass, (u, v) => at(0.01)(g1lerp(x0, x1, u), g1lerp(y0, y1, v)), 2, 1, 0, { t: 2 }, RW1); };
const g1handle = (h, at, x, y, w = 0.16, hh = 0.045) => { const p = at(0)(x, y); h.B.detail.cbox(x, y, p[2] + 0.016, w, hh, 0.035, 0.012, G1D); };
const g1lip = (h, w, y0, y1) => patch(h.B.detail, (u, v) => h.sf.F((u - 0.5) * 2 * w, g1lerp(y0, y1, v)), 10, 1, 0.004, G1D, FW1); // שפת פגוש כהה
// רמות 1–2: פגוש / פתח תחתון כהה ושמשות אחוריות — מעט רחוק יותר מהפח, שלא ייבלעו ברשת הדלילה. q — [x פנימי, x חיצוני, y0, y1]
const g1far = (h, w0, w1, y0, y1) => {
  patch(h.B.shell, (u, v) => h.sf.F((u - 0.5) * 2 * g1lerp(w0, w1, v), g1lerp(y0, y1, v)), 4, 1, h.level === 2 ? 0.055 : 0.034, G1K, FW1);
  if (h.level === 1) { const y = h.dm.gc + (h.dm.nose - h.dm.gc) * h.info.ds.face.plate, z = h.sf.F(0, y + 0.05)[2] - 0.075; patch(h.B.lights, (u, v) => [(u - 0.5) * 0.52, y + v * 0.11, z], 1, 1, 0, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateF }, FW1, (u, v) => [1 - u, v]); } // הלוחית מעל הפגוש הכהה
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
// פנס אליפסה: בית שחור חלק שבולט מהפח, טבעת אור רציפה, עדשה כהה עם מקרן במרכז ואיתות בצד החיצוני. מישורי — נקי גם על פח מקומר
function g1oval(h, sx, xc, yc, rx, ry) {
  const { B, level } = h, F = g1front(h), c = [sx * xc, yc], P = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => F(c[0] + a * rx, c[1] + b * ry)[2]);
  const gx = (P[1] - P[0]) / 2, gy = (P[3] - P[2]) / 2; let z0 = 9; // המישור: מקביל לפח, ולפני הנקודה הכי בולטת בתוך האליפסה
  for (let i = 0; i < 12; i++) for (const k of [0, 0.5, 1]) { const a = Math.cos(i / 6 * Math.PI) * k, b = Math.sin(i / 6 * Math.PI) * k; z0 = Math.min(z0, F(c[0] + a * rx, c[1] + b * ry)[2] - gx * a - gy * b); }
  z0 -= level ? 0.03 : 0.016;
  let nx = gx / rx, ny = gy / ry; { const l = Math.hypot(nx, ny, 1); nx /= l; ny /= l; } const nz = -Math.sqrt(1 - nx * nx - ny * ny);
  const N = level === 2 ? 8 : level ? 10 : 24, at = (t, k, o = 0) => { const a = Math.cos(t) * k, b = Math.sin(t) * k; return [c[0] + a * rx, c[1] + b * ry, z0 + gx * a + gy * b - o]; };
  const tri = (T, a, b, d, m, na, nb, nd) => { const w = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); for (const [p, n] of w < 0 ? [[a, na], [b, nb], [d, nd]] : [[a, na], [d, nd], [b, nb]]) T.vert(p[0], p[1], p[2], n[0], n[1], n[2], m); };
  const nr = (t, k) => { const v = [nx + Math.cos(t) * k, ny + Math.sin(t) * k, nz], l = Math.hypot(...v); return v.map((q) => q / l); };
  const ring = (T, k0, k1, o, m, n0 = 0, n1 = 0, t0 = 0, t1 = Math.PI * 2, n = N) => { for (let i = 0; i < n; i++) { const a = g1lerp(t0, t1, i / n), b = g1lerp(t0, t1, (i + 1) / n), p = at(a, k1, o), q = at(b, k1, o), na = nr(a, n1), nb = nr(b, n1); if (k0) { const r = at(a, k0, o), s = at(b, k0, o); tri(T, r, p, q, m, nr(a, n0), na, nb); tri(T, r, q, s, m, nr(a, n0), nb, nr(b, n0)); } else tri(T, at(0, 0, o), p, q, m, [nx, ny, nz], na, nb); } };
  const LENS = { c: lin('#10141a'), mr: [0.25, 0.08] };
  if (level === 2) { ring(B.lights, 0, 1, 0, G1W); ring(B.shell, 0, 0.72, 0.012, G1K, 0, 0, 0, Math.PI * 2, 6); return; }
  if (level) { ring(B.shell, 0, 1, 0, G1K); ring(B.lights, 0.72, 0.92, 0.012, G1W); return; }
  for (let i = 0; i < N; i++) { // דופן הבית: מהמישור אל תוך הפח
    const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2, p = at(a, 1), q = at(b, 1), na = [Math.cos(a), Math.sin(a), 0], nb = [Math.cos(b), Math.sin(b), 0], p1 = [p[0], p[1], p[2] + 0.12], q1 = [q[0], q[1], q[2] + 0.12];
    for (const [v, n] of [[p, na], [p1, na], [q1, nb], [p, na], [q1, nb], [q, nb]]) B.detail.vert(v[0], v[1], v[2], n[0], n[1], n[2], G1B);
  }
  ring(B.detail, 0.9, 1, 0, G1B, 0.1, 0.7); ring(B.lights, 0.8, 0.9, 0.001, G1W); ring(B.detail, 0, 0.8, 0.001, LENS, 0, 0.35);
  // שני מקרנים זה מעל זה בתוך הבית הכהה, וכיסוי שקוף
  patch(B.lights, (u, v) => { const a = (u - 0.5) * 0.92 * rx, b = (v - 0.5) * 1.12 * ry; return [c[0] + a, c[1] + b, z0 + gx * a / rx + gy * b / ry - 0.004]; }, 1, 1, 0, G1LF, FW1, (u, v) => [v * 0.88, u * 0.75]);
  { const G = (k) => at(k / N * Math.PI * 2, 0.985, 0.014), m = at(0, 0, 0.026); for (let i = 0; i < N; i += 2) { const p = G(i), q = G(i + 2); tri(B.glass, m, p, q, { t: 0 }, [nx, ny, nz], nr(i / N * Math.PI * 2, 0.4), nr((i + 2) / N * Math.PI * 2, 0.4)); } }
}
// ---- ערכת הוואנים: משטח → לוח / סרט / שקע. M(a, b, off) → [x, y, z, nx, ny, nz] — נקודה על הפח, במרחק off ממנו, והנורמל
//   g1wrap(h, -1 | 1)  — מתאר הפגוש (מלפנים / מאחור): a — מרחק לאורך ההיקף מהאמצע (שלילי — שמאל), b — גובה. sD(d, y), sX(x, y) — a של נקודה
//   g1flank(h, sx)     — הצד: a — d, b — y
//   g1sheet(T, M, nu, nv, at, mat, o) — רשת; at(i, j) → [a, b, off]; o.hole(i, j) — תא פתוח; o.th — עומק הדפנות סביב הפתחים והשפות (o.open: 'lrbt' — בלי)
//   g1ribbon(T, M, pts, w, off, mat, o) — סרט לאורך קו (o.th — דפנות, o.closed) · g1dent — שקע רך: רק נורמלים שנוטים פנימה (o.k — חוזק, שלילי — בליטה)
//   g1clip(h, R)       — מוחק מהפח את מה שבתוך האזורים הקמורים R = [[f(x, y, d)…]…] (חיובי — בפנים); רק ברמה 0
//   (yb — הקו הקדמי מתחיל מכאן: מתחתיו קו הדלת כבר מצויר)
//   g1slide / g1strip / g1handleS / g1window — דלת הזזה, חיפוי צד, ידית שחורה, חלון עם פינות מעוגלות
const G1PL = { c: lin('#44474b'), mr: [0, 0.78] }, G1PD = { c: lin('#25272a'), mr: [0, 0.8] }, G1X = { c: lin('#060708'), mr: [0, 0.75] }, G1R = { c: lin('#1b1d20'), mr: [0.1, 0.42] };
const g1n3 = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const g1x3 = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const g1sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
// מרובע a, b, c, d (סביב) עם נורמל לכל פינה (או אחד לכולן)
function g1q4(T, P, N, mat) {
  const c = g1x3(g1sub(P[2], P[0]), g1sub(P[3], P[1])), n0 = N.length === 4 ? N : [N, N, N, N], f = c[0] * n0[0][0] + c[1] * n0[0][1] + c[2] * n0[0][2] >= 0;
  for (const i of f ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) T.vert(P[i][0], P[i][1], P[i][2], n0[i][0], n0[i][1], n0[i][2], mat);
}
function g1wrap(h, end, e = 0.02) { // e — המרחק שבו נמדד הנורמל: גדול יותר — הצללה חלקה על פגוש צבוע
  const { S, L } = h, fr = end < 0, ref = S.section(fr ? S.dA - S.ra - 0.03 : L - Math.min(0.5, L - S.dB - S.ra - 0.03)).pts, rec = fr ? S.recF : S.recR, K = fr ? S.dA : L - S.dB, C = new Map(), D = (k) => (fr ? k : L - k);
  const X0 = (y) => { for (let i = 4; i < 18; i++) if (y <= ref[i + 1][1]) return y <= ref[i][1] ? ref[i][0] : g1lerp(ref[i][0], ref[i + 1][0], (y - ref[i][1]) / (ref[i + 1][1] - ref[i][1])); return ref[18][0]; };
  const line = (y) => {
    const key = Math.round(y * 2000); let P = C.get(key); if (P) return P;
    const k0 = rec(y), w = X0(y); P = [[0, k0, 0]];
    for (let i = 1; i <= 46; i++) { const k = k0 + (K - k0) * (i / 46) ** 2.2, x = w * S.taperY(D(k), y), q = P[P.length - 1]; P.push([x, k, q[2] + Math.hypot(x - q[0], k - q[1])]); }
    C.set(key, P); return P;
  };
  const find = (P, c, v) => { let i = 1; while (i < P.length - 1 && P[i][c] < v) i++; const a = P[i - 1], b = P[i], t = Math.max(0, Math.min(1.5, (v - a[c]) / (b[c] - a[c] || 1e-9))); return [0, 1, 2].map((k) => g1lerp(a[k], b[k], t)); };
  const pt = (s, y) => { const q = find(line(y), 2, Math.abs(s)); return [s < 0 ? -q[0] : q[0], y, end * (L / 2 - q[1])]; };
  const M = (s, y, off = 0) => {
    const p = pt(s, y), n = g1n3(g1x3(g1sub(pt(s + e, y), pt(s - e, y)), g1sub(pt(s, y + e * 0.6), pt(s, y - e * 0.6)))), f = n[2] * end + n[0] * Math.sign(s) * 0.5 < 0 ? -1 : 1;
    return [p[0] + n[0] * f * off, p[1] + n[1] * f * off, p[2] + n[2] * f * off, n[0] * f, n[1] * f, n[2] * f];
  };
  M.sD = (d, y) => find(line(y), 1, fr ? d : L - d)[2]; M.sX = (x, y) => find(line(y), 0, x)[2]; M.dS = (s, y) => D(find(line(y), 2, s)[1]);
  M.arch = (y, e = 0.004) => { const r = S.ra + e, v = r * r - (y - S.r) ** 2, q = v > 0 ? Math.sqrt(v) : 0; return M.sD(fr ? S.dA - q : S.dB + q, y); }; // a של שפת הקשת בגובה y
  return M;
}
const g1flank = (h, sx) => (d, y, off = 0) => {
  const S0 = h.sf.S, p = S0(d, y, sx), a = S0(d - 0.06, y, sx), b = S0(d + 0.06, y, sx), c = S0(d, y - 0.05, sx), e = S0(d, y + 0.05, sx);
  const ny = -(e[0] - c[0]) * sx / 0.1, nz = -(b[0] - a[0]) * sx / 0.12, n = Math.hypot(ny, nz) > 0.8 ? [sx, 0, 0] : g1n3([sx, ny, nz]);
  return [p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off, ...n];
};
function g1sheet(T, M, nu, nv, at, mat, o = {}) {
  const V = [], ok = (i, j) => i >= 0 && j >= 0 && i < nu && j < nv && !(o.hole && o.hole(i, j)), th = o.th || 0, wm = o.wall || mat;
  for (let i = 0; i <= nu; i++) { const r = []; for (let j = 0; j <= nv; j++) { const q = at(i, j); r.push(M(q[0], q[1], q[2] || 0)); } V.push(r); }
  const P = (v) => v.slice(0, 3), N = (v) => v.slice(3), back = (v) => [0, 1, 2].map((k) => v[k] - v[k + 3] * th);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    if (!ok(i, j)) continue;
    const Q = [V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]], c = [0, 1, 2].map((k) => (Q[0][k] + Q[1][k] + Q[2][k] + Q[3][k]) / 4);
    g1q4(T, Q.map(P), o.flat ? N(Q[0]) : Q.map(N), mat);
    if (!th) continue;
    for (const [di, dj, a, b, k] of [[-1, 0, 0, 3, 'l'], [1, 0, 1, 2, 'r'], [0, -1, 0, 1, 'b'], [0, 1, 3, 2, 't']]) {
      if (ok(i + di, j + dj)) continue;
      const edge = i + di < 0 || i + di >= nu || j + dj < 0 || j + dj >= nv; if (edge && (o.open || '').includes(k)) continue;
      const A = Q[a], E = Q[b], m = [0, 1, 2].map((q) => (A[q] + E[q]) / 2 - c[q]), W = [P(A), P(E), back(E), back(A)]; let n = g1n3(g1x3(g1sub(W[1], W[0]), g1sub(W[3], W[0])));
      if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map((x) => -x);
      g1q4(T, W, n, wm);
    }
  }
}
// נקודות הקו עם הכיוון החוצה (שמאלה) בכל פינה
function g1offs(pts, closed) {
  const n = pts.length, dir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; };
  return pts.map((p, i) => { const a = i ? dir(pts[i - 1], p) : closed ? dir(pts[n - 1], p) : null, b = i < n - 1 ? dir(p, pts[i + 1]) : closed ? dir(p, pts[0]) : null; if (!a) return b; if (!b) return a; const m = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...m) || 1, c = Math.max(0.45, (m[0] * a[0] + m[1] * a[1]) / l); return [m[0] / l / c, m[1] / l / c]; });
}
const g1loop = (pts, closed) => (closed ? [...pts, pts[0]] : pts);
function g1ribbon(T, M, pts, w, off, mat, o = {}) {
  const Q = g1offs(pts, o.closed), P = g1loop(pts, o.closed), O = g1loop(Q, o.closed), W = (i) => (Array.isArray(w) ? w[i % w.length] : w);
  g1sheet(T, M, P.length - 1, 1, (i, j) => [P[i][0] + O[i][0] * W(i) * (j - 0.5), P[i][1] + O[i][1] * W(i) * (j - 0.5), off], mat, { th: o.th, open: o.closed ? 'lr' : o.open, wall: o.wall });
}
function g1dent(T, M, pts, w, o = {}) {
  const k = o.k != null ? o.k : 0.32, P = g1loop(pts, o.closed), O = g1loop(g1offs(pts, o.closed), o.closed).map((q, i) => (o.thin && o.fade && ((!i && !o.fade[0]) || (i === P.length - 1 && !o.fade[1])) ? [q[0] * 0.1, q[1] * 0.1] : q), 0), mat = o.mat || G1P, off = o.off || 0.0035;
  const R = P.map((p, i) => [-1, 0, 1].map((e) => M(p[0] + O[i][0] * w * e / 2, p[1] + O[i][1] * w * e / 2, off)));
  R.forEach((r, m) => { const t = g1n3(g1sub(r[2], r[0])), f = k * (o.fade && (!m || m === R.length - 1) ? o.fade[m ? 1 : 0] : 1); r[1] = [...r[1].slice(0, 3), ...g1n3([3, 4, 5].map((q, i) => r[1][q] + t[i] * f))]; }); // fade: [התחלה, סוף] 0 — נמוג
  for (let i = 1; i < R.length; i++) for (const j of [0, 1]) { const Q = [R[i - 1][j], R[i][j], R[i][j + 1], R[i - 1][j + 1]]; g1q4(T, Q.map((v) => v.slice(0, 3)), Q.map((v) => v.slice(3)), mat); }
}
// מצולע [a, b, רדיוס] → פינות מעוגלות וקטעים קצרים. הסדר נגד השעון — הסרט / השקע פונים פנימה
function g1round(V, seg = 3, max = 0.42, open = 0) {
  const out = [], n = V.length;
  V.forEach((p, i) => { const a = V[(i + n - 1) % n], b = V[(i + 1) % n], r = p[2] || 0; if (!r) { out.push([p[0], p[1]]); return; } const u = (q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) / l * r, p[1] + (q[1] - p[1]) / l * r]; }, A = u(a), E = u(b); for (let k = 0; k <= seg; k++) { const t = k / seg, m = (1 - t) * (1 - t), c = 2 * t * (1 - t), e = t * t; out.push([m * A[0] + c * p[0] + e * E[0], m * A[1] + c * p[1] + e * E[1]]); } });
  const res = []; out.forEach((p, i) => { res.push(p); if (open && i === out.length - 1) return; const q = out[(i + 1) % out.length], m = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / max); for (let k = 1; k < m; k++) res.push([g1lerp(p[0], q[0], k / m), g1lerp(p[1], q[1], k / m)]); });
  return res;
}
function g1clip(h, regions, B = h.B.shell) {
  const keep = [], n0 = B.n, half = h.L / 2, F = regions.map((R) => R.map((f) => (r) => f(Math.abs(r[0]), r[1], r[2] + half)));
  for (let i = 0; i < n0; i += 3) {
    let L0 = [[g1read(B, i), g1read(B, i + 1), g1read(B, i + 2)]];
    for (const R of F) { const next = []; for (const P0 of L0) { let P = P0; const outs = []; for (const f of R) { const [a, b] = g1split(P, f); if (b) outs.push(b); P = a; if (!P) break; } if (P) next.push(...outs); else next.push(P0); } L0 = next; }
    for (const P of L0) for (let k = 1; k < P.length - 1; k++) keep.push(P[0], P[k], P[k + 1]);
  }
  if (keep.length > B.cap) B._grow(keep.length);
  keep.forEach((r, i) => g1write(B, i, r)); B.n = keep.length;
}
// תחתית שטוחה: שני משולשים בין הקשתות במקום רצועה בכל תחנה
function g1under(h) {
  const B = h.B.detail, S = h.S, P = B._pos, y0 = S.gc + 0.05, a = h.z(S.dA + S.ra + 0.02), b = h.z(S.dB - S.ra - 0.02), keep = [];
  for (let i = 0; i < B.n; i += 3) if (!([0, 1, 2].every((k) => P[(i + k) * 3 + 1] < y0 && P[(i + k) * 3 + 2] > a - 0.03 && P[(i + k) * 3 + 2] < b + 0.03) && B._nor[i * 3 + 1] < -0.6)) keep.push(i);
  keep.forEach((i, k) => { if (i !== k * 3) for (let j = 0; j < 3; j++) g1write(B, k * 3 + j, g1read(B, i + j)); }); B.n = keep.length * 3;
  const x = S.W / 2 - 0.06, y = S.gc + 0.016; g1q4(B, [[-x, y, a - 0.03], [x, y, a - 0.03], [x, y, b + 0.03], [-x, y, b + 0.03]], [0, -1, 0], { c: lin('#121315'), mr: [0, 0.95] });
}
// חיפוי צד: rows [[y, d0, d1]…] מלמטה למעלה
function g1strip(h, sx, rows, nu, o = {}) {
  const M = g1flank(h, sx), be = o.be || 0.014, off = o.off || 0.02, n = rows.length - 1, at = (y) => { let i = 1; while (i < n && y > rows[i][0]) i++; const a = rows[i - 1], b = rows[i], t = (y - a[0]) / (b[0] - a[0]); return [y, g1lerp(a[1], b[1], t), g1lerp(a[2], b[2], t), 1]; }, R = [[...rows[0], 0], at(rows[0][0] + be), ...rows.slice(1, n).map((r) => [...r, 1]), at(rows[n][0] - be), [...rows[n], 0]];
  g1sheet(o.T || h.B.detail, M, nu + 2, R.length - 1, (i, j) => { const r = R[j], e = i === 0 || i === nu + 2, d = i === 0 ? r[1] : e ? r[2] : g1lerp(r[1] + be, r[2] - be, (i - 1) / nu); return [d, r[0], e || !r[3] ? 0.001 : off]; }, o.mat || G1PL);
}
// ידית שחורה מעל שקע בצבע הרכב
function g1handleS(h, sx, d, y, w = 0.25) {
  const M = g1flank(h, sx);
  g1dent(h.B.shell, M, g1round([[d - w * 0.42, y - 0.055, 0.03], [d + w * 0.42, y - 0.055, 0.03], [d + w * 0.42, y + 0.03, 0.02], [d - w * 0.42, y + 0.03, 0.02]], 2), 0.03, { closed: 1, k: 0.5 });
  const p = M(d, y, 0.024); h.B.detail.cbox(p[0], y, p[2], 0.03, 0.036, w, 0.012, G1D);
}
// דלת הזזה: o { d0, d1, y0, y1 — קווי הדלת; rail: [d0, d1, y] (רק בצד הפתיחה); handle: [d, y] }
function g1slide(h, sx, o) {
  const M = g1flank(h, sx);
  for (const [d, a] of [[o.d0, o.yb || o.y0], [o.d1, o.y0]]) if (d) g1ribbon(h.B.shell, M, [a, ...(o.ys || [0.75, 1.1, 1.25, 1.4, 1.47, 1.8, 2.1, 2.2, 2.3]).filter((y) => y > a + 0.05 && y < o.y1 - 0.05), o.y1].map((y) => [d, y]), 0.009, 0.0045, G1K);
  if (o.sill) g1seam(h, sx, [[o.d0, o.y0], [o.d1, o.y0]], 0.008);
  if (o.rail) {
    const [a, b, y] = o.rail; // תעלה שחורה עם שפה עליונה בולטת ופס פלדה בתוכה
    g1sheet(h.B.detail, M, 5, 1, (i, j) => [g1lerp(a, b, i / 5), y - 0.034 + j * 0.068, 0.004], G1X);
    g1ribbon(h.B.shell, M, [0, 1, 2, 3, 4].map((k) => [g1lerp(a, b, k / 4), y + 0.036]), 0.014, 0.018, G1P, { th: 0.018 });
    g1ribbon(h.B.detail, M, [0, 1, 2, 3, 4].map((k) => [g1lerp(a + 0.02, b - 0.04, k / 4), y - 0.012]), 0.016, 0.011, G1D, { th: 0.008 });
  }
  if (o.handle) g1handleS(h, sx, o.handle[0], o.handle[1]);
}
// החלק האחורי של חלון הצד: הפח מכסה את הזכוכית עד הקו המעוגל E = [[y, d]…], עם מסגרת שחורה. d1 — סוף הזכוכית
function g1window(h, sx, E, d1, fw = 0.026) {
  const M = g1flank(h, sx), n = E.length - 1;
  g1sheet(h.B.shell, M, 2, n, (i, j) => [g1lerp(E[j][1], d1, i / 2), E[j][0], 0.0035], G1P);
  g1sheet(h.B.shell, (a, b, o) => { const p = M(a, b, o); return [p[0], p[1], p[2], -p[3], -p[4], -p[5]]; }, 1, n, (i, j) => [i ? d1 : E[j][1], E[j][0], -0.006], G1K);
  g1ribbon(h.B.shell, M, E.map((e) => [e[1] - fw * 0.4, e[0]]), fw, 0.0055, G1K, { th: 0.007 });
}
// לוחית אחורית: מזיזים אותה הצידה והחוצה (היא נבנית באמצע) — שלא תשב על הקו שבין שתי הדלתות
const g1plateR = (h, dx, dz) => { const T = h.B.lights; for (let i = 0; i < T.n; i++) if (T._grp[i] === LG.plateR) { T._pos[i * 3] += dx; T._pos[i * 3 + 2] += dz; } };
const g1disc = (T, c, n, r, mat, seg = 12, r0 = 0) => { const u = g1n3(g1x3([0, 1, 0], n)), v = g1x3(n, u), p = (a, q) => [0, 1, 2].map((k) => c[k] + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * q); for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2; g1q4(T, [p(a, r0), p(a, r), p(b, r), p(b, r0)], n, mat); } };

// ---- הוואן הגדול ----
function g1big(h) {
  const { B, S, L, level, glows } = h, sides = [-1, 1];
  if (level) { g1bigFar(h); return; }
  const F = g1wrap(h, -1), R = g1wrap(h, 1), DT = B.detail, YL = 1.302;
  const yB = (d) => 0.98 - 0.89 * (d - 0.26); // הקו העליון של הפגוש בצד: מתחתית הפנס אל הקשת
  // הפח שמתחת לפגוש, לסבכה ולפנסים — החוצה
  g1clip(h, [[(x, y, d) => 0.9 - d, (x, y) => y - 0.335, (x, y, d) => yB(d) - 0.014 - y], [(x, y, d) => 0.24 + 0.4 * (y - 1) - d, (x, y) => YL - y, (x, y) => y - 0.8], [(x, y) => 0.36 - y]]);
  g1under(h);
  g1sill(h, F, { y: 0.366, b0: 0.215, b1: 0.25, yf: 0.328, X: [0, 0.7, 0.95, 1.12, 1.3] }); // פלסטיק שחור עמום, מעט פנימה מהפח (במקום לכה כהה שמחזירה את צבע הקרקע)
  g1clip(h, [[(x) => x - 0.6, (x, y, d) => 0.7 - d, (x, y) => 0.33 - y]], DT); // ציפוי הקשת לא יורד מתחת לפגוש
  // גב שחור אחד לכל השקעים
  { const Y = [0.33, 0.6, 0.86, 1.06, YL + 0.004], X = [-1.12, -1.02, -0.9, -0.6, 0, 0.6, 0.9, 1.02, 1.12]; g1sheet(DT, F, X.length - 1, Y.length - 1, (i, j) => [X[i], Y[j], -0.06], G1X); }
  // ---------- הפגוש הקדמי ----------
  const Yv = [0.325, 0.39, 0.6, 0.675, 0.735, 0.8, 0.85], Us = [0, 0.33, 0.66, 0.71, 0.765, 0.87, 0.985, 1.05, 1.14, 1.25], NU = Us.length, yT = (s) => (s <= 0.74 ? 0.85 : s <= 0.985 ? g1lerp(0.85, 0.985, (s - 0.74) / 0.245) : Math.min(0.985, yB(F.dS(s, 0.9))));
  for (const sx of sides) {
    const at = (i, j) => {
      if (i === NU) { const y = g1lerp(0.345, 0.705, j / 6); return [sx * F.arch(y, 0.016), y, 0.012]; }
      const s = Us[i], t = yT(s), y = j === 6 ? t : i > 6 ? g1lerp(0.325 + 0.02 * (i - 6) / 4, t, (Yv[j] - 0.325) / 0.525) : Yv[j];
      const out = (j === 1 || j === 0) && i < 7 ? 0.014 : j === 2 || j === 3 ? 0.014 : j === 6 && i < 7 ? 0.012 : 0.01;
      return [sx * s, y, out];
    };
    // פתחים: תחתון, חריץ עליון, וכיס הערפל
    g1sheet(DT, F, NU, 6, at, G1PL, { th: 0.055, wall: G1PD, open: 'l', hole: (i, j) => (i < 3 && (j === 1 || j === 4)) || (i > 3 && i < 6 && j > 0 && j < 4) });
    // כיס הערפל: מדף באמצע ופנס עגול שקוע
    g1ribbon(DT, F, [[sx * 0.775, 0.575], [sx * 0.88, 0.58], [sx * 0.975, 0.6]], 0.045, -0.006, G1PL, { th: 0.05, wall: G1PD });
    g1ribbon(DT, F, [[sx * 0.775, 0.665], [sx * 0.975, 0.68]], 0.014, -0.02, G1PD, { th: 0.03 });
    const f = F(sx * 0.865, 0.47, -0.03), n = f.slice(3); g1disc(DT, f, n, 0.046, G1PL, 10, 0.03); g1disc(B.lights, f.map((v, k) => (k < 3 ? v - n[k] * 0.004 : v)), n, 0.031, { c: lin('#c8d0d6'), mr: [0.4, 0.06], g: LG.head }, 10);
  }
  // צלעות דקות בפתחים: תחתון ועליון. צלע — פנים ושתי דפנות
  const ribs = (y0, y1, s1, p, w, off, dep, mat, bot, top) => { const n = Math.floor(s1 * 2 / p); for (let k = 0; k <= n; k++) { const s = (k - n / 2) * p, a = bot ? Math.max(y0, bot(Math.abs(s))) : y0, b = top ? top(Math.abs(s)) : y1; if (b - a < 0.02) continue; g1sheet(DT, F, 1, 1, (i, j) => [s + (i - 0.5) * w, j ? b : a, off], mat, { th: dep, open: 'bt', wall: G1X }); } };
  ribs(0.385, 0.605, 0.655, 0.0437, 0.0205, -0.028, 0.026, G1R); ribs(0.73, 0.805, 0.655, 0.0437, 0.0205, -0.02, 0.026, G1R);
  // ---------- הסבכה: שתי קומות, צלעות אנכיות עמוקות, פס בהיר ביניהן ----------
  const gb = (s) => (s < 0.46 ? 0.885 : g1lerp(0.885, 1.02, (s - 0.46) / 0.14));
  ribs(1.16, YL, 0.555, 0.035, 0.02, -0.012, 0.042, G1R); ribs(0.885, 1.136, 0.6, 0.035, 0.02, -0.008, 0.045, G1R, gb);
  // הלוח הצבוע: פס מתחת לסבכה, ולחי בינה לבין הפנס
  { const X = [-0.755, -0.66, -0.33, 0, 0.33, 0.66, 0.755]; g1sheet(B.shell, F, 6, 1, (i, j) => [X[i], j ? 0.903 : 0.851, 0.002], G1P, { th: 0.05, open: 'lrb' }); }
  const cheek = [[0.852, 0.44, 0.755], [0.9, 0.462, 0.775], [0.96, 0.53, 0.83], [1.03, 0.6, 0.893], [1.07, 0.602, 0.905], [1.138, 0.602, 0.905]];
  for (const sx of sides) {
    g1sheet(B.shell, F, 3, cheek.length - 1, (i, j) => [sx * g1lerp(cheek[j][1], cheek[j][2], i / 3), cheek[j][0], 0.0025], G1P, { th: 0.05 });
    // ---------- פנס C ----------
    const hw = [[1.10, YL], [1.075, 1.2], [1.03, 1.08], [0.965, 0.985], [0.87, 0.905], [0.752, 0.846]]; // הקצה החיצוני
    g1ribbon(B.shell, F, hw.map(([s, y]) => [sx * s, y]), 0.02, 0.004, G1K, { th: 0.06 });
    // עדשות: שני מקרנים בבית כהה, שקועים
    g1sheet(DT, F, 4, 1, (i, j) => [sx * g1lerp(0.565, 0.93, i / 4), j ? 1.262 : 1.162, -0.036], G1B, { th: 0.02 });
    patch(B.lights, (u, v) => F(sx * g1lerp(0.575, 0.905, u), g1lerp(1.166, 1.256, v), -0.032).slice(0, 3), 5, 1, 0.001, { c: lin('#7d8894'), mr: [0.4, 0.06], g: LG.head }, FW1, (u, v) => [u * 0.88, v * 0.75]);
    // פס היום: זרוע עליונה, עמוד, ואלכסון אל הפגוש — גוף אור בולט בתוך הבית
    const drl = [[0.7, 1.279], [0.86, 1.28], [0.945, 1.268], [0.958, 1.235], [0.957, 1.13], [0.94, 1.05], [0.88, 0.965], [0.785, 0.882]];
    g1ribbon(B.lights, F, drl.map(([s, y]) => [sx * s, y]), [0.02, 0.026, 0.034, 0.038, 0.038, 0.038, 0.034, 0.022], -0.012, G1W, { th: 0.02 });
    g1ribbon(DT, F, [[1.045, 1.27], [1.02, 1.17], [0.99, 1.08], [0.92, 0.975], [0.82, 0.888]].map(([s, y]) => [sx * s, y]), [0.05, 0.045, 0.035, 0.028, 0.016], -0.03, G1D, { th: 0.02 });
    g1ribbon(B.lights, F, [[sx * 1.0, 1.245], [sx * 0.992, 1.15]], 0.02, -0.022, g1amb(sx)); // איתות
    // כיסוי שקוף אחד לכל הצורה
    const cv = [[0.852, 0.756, 0.79], [0.9, 0.787, 0.862], [0.98, 0.862, 0.958], [1.07, 0.912, 1.024], [1.155, 0.912, 1.058], [1.157, 0.566, 1.06], [1.3, 0.566, 1.098]];
    g1sheet(B.glass, F, 4, cv.length - 1, (i, j) => [sx * g1lerp(cv[j][1], cv[j][2], i / 4), cv[j][0], 0.001], { t: 0 }, { hole: (i, j) => j === 4 });
    const p = F(sx * 0.74, 1.21, 0.02); glows.push({ p: p.slice(0, 3), n: FW1, size: 0.6, g: LG.head, col: LIGHT_COLORS[0] });
  }
  // הפס הבהיר — נקי, בלי סמל
  g1sheet(DT, F, 10, 1, (i, j) => [g1lerp(-0.93, 0.93, i / 10), 1.137 + j * 0.021, 0.006], G1S, { th: 0.03 });
  // ---------- הצד ----------
  const arc = (y, s, e = 0.03) => { const r = S.ra + e, v = r * r - (y - S.r) ** 2; return s < 0 ? S.dB - Math.sqrt(Math.max(0, v)) : S.dB + Math.sqrt(Math.max(0, v)); };
  for (const sx of sides) {
    const M = g1flank(h, sx);
    // חיפוי: דלת (עם אף אלכסוני), דלת הזזה, ועד הקשת
    g1strip(h, sx, [[0.45, 1.5, 2.362], [0.56, 1.5, 2.362], [0.65, 1.62, 2.362], [0.715, 1.8, 2.362]], 2);
    g1strip(h, sx, [[0.45, 2.378, 3.968], [0.715, 2.378, 3.968]], 4);
    g1strip(h, sx, [[0.45, 3.984, arc(0.45, -1)], [0.6, 3.984, arc(0.6, -1)], [0.715, 3.984, arc(0.715, -1)]], 1);
    // לוחות שקועים: פינה מעוגלת מאחור, אלכסון למטה
    g1dent(B.shell, M, g1round([[3.962, 2.17], [2.55, 2.17, 0.13], [2.55, 1.52, 0.24], [3.962, 1.52]], 5, 0.4, 1), 0.05);
    g1dent(B.shell, M, g1round([[3.99, 1.52], [4.82, 1.535, 0.2], [5.3, 1.8, 0.2], [5.3, 2.17, 0.15], [3.99, 2.17]], 5, 0.4, 1), 0.05);
    // קו הצד: קו רציף אחד מהקשת הקדמית ועד הפנס, נמוג בקצוות; נקטע רק בתפרי הדלתות
    const CR = [0.98, 1.15, 1.352, 1.358, 1.85, 2.366, 2.378, 3.17, 3.97, 3.982, 4.6, 5.2, 5.48], yc = (d) => 1.115 + (d < 2 ? 0.012 * ((2 - d) / 1.02) ** 2 : 0);
    for (const [i, j] of [[0, 2], [3, 5], [6, 8], [9, 12]]) g1dent(B.shell, M, CR.slice(i, j + 1).map((d) => [d, yc(d)]), 0.05, { k: -0.3, fade: [i ? 1 : 0, j < 12 ? 1 : 0] });
    g1seam(h, sx, [[2.4, 2.275], [3.2, 2.275], [3.96, 2.275], [4.7, 2.275], [5.4, 2.262]], 0.007);
    g1ribbon(B.shell, M, [[2.4, 2.292], [3.5, 2.292], [4.6, 2.292], [5.42, 2.28]], 0.02, 0.013, G1P, { th: 0.012, open: 'lr' }); // מרזב הגג
    g1slide(h, sx, { d0: 2.371, d1: 3.976, y0: 0.42, yb: 1.44, y1: 2.34, sill: 1, ...(sx > 0 && { rail: [4.0, 5.44, 1.31], handle: [2.68, 1.24] }) });
    g1handleS(h, sx, 2.1, 1.24);
    // חלון: פינה אחורית תחתונה מעוגלת מאוד, ומשולש שחור לפני המראה
    g1window(h, sx, [[1.447, 1.7], [1.462, 1.84], [1.49, 1.95], [1.54, 2.05], [1.61, 2.12], [1.71, 2.165], [1.86, 2.185], [2.0, 2.185], [2.06, 2.175], [2.1, 2.14], [2.122, 2.07]], 2.345);
    g1sheet(B.shell, M, 2, 2, (i, j) => [[[0.95, 1.0, 1.05], [0.9, 1.05, 1.2], [0.88, 1.12, 1.4]][j][i], [1.36, 1.41, 1.458][j], 0.004], G1K);
  }
  g1mirrorV(h, { d: 1.43, y: 1.5, w: 0.215, hh: 0.34, dep: 0.17, gap: 0.075 });
  // ---------- האחור ----------
  g1bigBack(h, R);
}
// מראה שחורה גדולה: בית מעוגל, שתי זכוכיות, זרוע עבה על בסיס משולש
function g1mirrorV(h, m) {
  const { B, sf, z } = h, D = B.detail;
  for (const sx of [-1, 1]) {
    const from = nowAt(B), p = sf.S(m.d, m.y + 0.08, sx), xa = p[0] + sx * m.gap, xc = xa + sx * m.w / 2, cy = m.y + m.hh / 2, cz = z(m.d) + 0.01;
    D.sweep([[xc, m.y, cz], [xc, m.y + 0.05, cz], [xc, cy, cz + 0.004], [xc, m.y + m.hh - 0.06, cz + 0.01], [xc, m.y + m.hh, cz + 0.02]], [[m.w * 0.38, m.dep * 0.36, 3.4], [m.w * 0.48, m.dep * 0.47, 3.4], [m.w * 0.5, m.dep * 0.5, 3.4], [m.w * 0.48, m.dep * 0.48, 3.4], [m.w * 0.38, m.dep * 0.34, 3.4]], G1PL, { seg: 12, cap0: 'flat', cap1: 'flat', ref: [0, 0, 1] });
    for (const [y0, y1] of m.one ? [[m.y + 0.025, m.y + m.hh - 0.025]] : [[m.y + 0.03, m.y + 0.105], [m.y + 0.12, m.y + m.hh - 0.035]]) { const zz = cz + m.dep * 0.5 + 0.004, a = m.w * 0.41; g1q4(D, [[xc - a, y0, zz], [xc + a, y0, zz], [xc + a, y1, zz], [xc - a, y1, zz]], [0, 0, 1], G1M); }
    for (const dy of m.one ? [0.045] : [0.055, 0.15]) D.box((p[0] - sx * 0.02 + xa) / 2 + sx * 0.02, m.y + dy, cz, m.gap + 0.09, 0.05, 0.085, G1D);
    const M = g1flank(h, sx), sl = m.sail || [[1.452, 1.365, 1.56], [1.6, 1.365, 1.5], [1.74, 1.365, 1.44]]; g1sheet(B.shell, M, 1, 2, (i, j) => [sl[j][1 + i], sl[j][0], 0.006], G1K, { th: 0.006 });
    g1q4(B.lights, ((a, b) => [[xc + sx * 0.02, cy - 0.03, cz - a], [xc + sx * b, cy - 0.03, cz - a + m.dep * 0.03], [xc + sx * b, cy - 0.008, cz - a + m.dep * 0.03], [xc + sx * 0.02, cy - 0.008, cz - a]])(m.dep * 0.5 + 0.003, m.sail ? 0.06 : 0.085), FW1, g1amb(sx));
    markDoor(B, from, sx < 0 ? 1 : 2);
  }
}
function g1bigBack(h, R) {
  const { B, L, glows } = h, DT = B.detail, pl = (y) => L / 2 - h.sf.R(0.3, y)[2];
  const at = g1doors(h, { x: 0, x1: 0.79, y0: 0.6, y1: 2.24, pl: [0.6, 0.76, 0.875, 0.9, 1.4, 1.45, 2.3].map((y) => [y, pl(y) - 0.004]), sn: 10, hinges: [] });
  for (const s of [-1, 1]) {
    // לוחות שקועים בדלתות: למעלה במקום החלון, למטה
    const M = (a, b, o) => [...at(o)(a, b), 0, 0.05, 1];
    for (const [y0, y1] of [[1.5, 2.1], [0.93, 1.36]]) if (y0 > 1.4 || s > 0) g1dent(B.shell, M, g1round([[s * 0.13, y0, 0.06], [s * 0.68, y0, 0.06], [s * 0.68, y1, 0.06], [s * 0.13, y1, 0.06]], 2, 0.6), 0.045, { closed: 1, k: s * 0.35, off: 0.002 });
    for (const y of [0.8, 1.47, 2.12]) { const w = h.sf.R(s * 0.86, y), q = at(0)(s * 0.77, y), zz = Math.max(w[2], q[2] - 0.004); DT.cyl(s * 0.803, y, zz + 0.012, 0.013, 0.013, 0.062, 'y', G1D, 6, true); DT.box(s * 0.76, y, q[2] + 0.004, 0.1, 0.05, 0.016, G1D); { const e = h.sf.R(s * 0.832, y); DT.box(s * 0.83, y, e[2] - 0.004, 0.05, 0.05, 0.034, G1D); } }
    // פנס גבוה בפינה: בית שחור, עדשה אדומה, פס C, רוורס ואיתות
    const a0 = 0.86, a1 = 1.03, y0 = 0.815, y1 = 1.395, G = (u, v, o) => { const a = R(s * g1lerp(a0, a1, u), y0, o + 0.004), b = R(s * g1lerp(a0, a1, u), y1, o + 0.004); return a.map((q, k) => g1lerp(q, b[k], v)); }, be = [0, 0.08, 0.5, 0.92, 1], bv = [0, 0.022, 0.5, 0.978, 1];
    g1sheet(B.shell, G, 4, 4, (i, j) => [be[i], bv[j], i % 4 && j % 4 ? 0.026 : -0.002], G1K);
    patch(B.lights, (u, v) => G(g1lerp(0.12, 0.88, u), g1lerp(0.27, 0.965, v), 0.028).slice(0, 3), 3, 3, 0.0015, G1T, RW1, (u, v) => [u, v]);
    const led = { c: lin('#d8262e'), mr: [0, 0.22], g: LG.tail };
    g1ribbon(B.lights, G, [[0.72, 0.9], [0.3, 0.9], [0.27, 0.86], [0.27, 0.6], [0.6, 0.44], [0.62, 0.32]], 0.09, 0.034, led);
    g1sheet(B.lights, G, 2, 1, (i, j) => [g1lerp(0.12, 0.88, i / 2), g1lerp(0.15, 0.25, j), 0.03], g1amb(s)); g1sheet(B.lights, G, 2, 1, (i, j) => [g1lerp(0.12, 0.88, i / 2), g1lerp(0.04, 0.14, j), 0.03], { c: lin('#c9ced4'), mr: [0.2, 0.15], g: LG.rev });
    const p = G(0.4, 0.6, 0.06); glows.push({ p: p.slice(0, 3), n: RW1, size: 0.3, g: LG.tail, col: LIGHT_COLORS[1] });
  }
  // לוחית בשקע על הדלת השמאלית, פס עם תאורה מעליה
  g1plateR(h, -0.41, 0.024);
  { const y = h.info.ds.lamp.pr, M = (a, b, o) => [...at(o)(a, b), 0, 0, 1]; g1ribbon(B.shell, M, [[-0.69, y - 0.02], [-0.13, y - 0.02], [-0.13, y + 0.13], [-0.69, y + 0.13]], 0.02, 0.022, G1P, { closed: 1, th: 0.022 }); g1sheet(DT, M, 1, 1, (i, j) => [i ? -0.14 : -0.68, y - 0.012 + j * 0.134, 0.003], G1X); g1sheet(DT, M, 1, 1, (i, j) => [i ? -0.2 : -0.62, y + 0.145 + j * 0.03, 0.03], G1D, { th: 0.03 }); }
  g1handle(h, at, 0.1, 1.1, 0.13, 0.055);
  { const M = (a, b, o) => [...h.sf.R(a, b).map((v, k) => (k === 2 ? v + (o || 0) : v)), 0, 0, 1]; g1sheet(DT, M, 2, 1, (i, j) => [(i - 1) * 0.2, 2.315 + j * 0.045, 0.02], G1B, { th: 0.03 }); g1sheet(B.lights, M, 2, 1, (i, j) => [(i - 1) * 0.18, 2.323 + j * 0.028, 0.0235], { c: lin('#d8262e'), mr: [0, 0.22], g: LG.tail }); }
  // פגוש: מדרגה באמצע, פינות גבוהות עד הקשת, מחזירי אור
  const Us = [0, 0.4, 0.74, 0.8, 0.9, 1.0, 1.1, 1.25, 1.42], NU = Us.length, top = (s) => (s < 0.79 ? 0.585 : 0.775), bot = (s) => (s < 1.15 ? 0.31 : 0.45);
  for (const sx of [-1, 1]) {
    const X = (i, j) => { if (i === NU) { const y = g1lerp(0.45, 0.7, [0, 0.12, 0.5, 0.9, 1][j]); return [sx * R.arch(y, 0.055), y, 0.02]; } const s = Us[i], y = g1lerp(bot(s), top(s), [0, 0.12, 0.5, 0.9, 1][j]), k = s < 0.79 ? 0.075 : s < 0.95 ? 0.05 : s < 1.15 ? 0.03 : 0.02; return [sx * s, y, j === 0 || j === 4 ? k - 0.014 : k]; };
    g1sheet(DT, R, NU, 4, X, G1PL, { th: 0.09, open: 'l', wall: G1PD });
    g1sheet(DT, R, 1, 1, (i, j) => [sx * (i ? 0.93 : 0.83), 0.44 + j * 0.035, 0.058], { c: lin('#b01218'), mr: [0.2, 0.25] });
  }
  { const p = R(0, 0.585, 0), n = 12; for (let k = -n / 2; k < n / 2; k++) g1q4(DT, [[k, 0], [k, 1], [k + 0.6, 1], [k + 0.6, 0]].map(([a, b]) => [(a + 0.2) * 0.115, 0.591, p[2] + 0.005 + b * 0.05]), [0, 1, 0], G1X); }
}
// מראה מרחוק: פנים, גב וצד חיצוני בלבד ברמה 2
function g1farMir(h, s, x, y, z, w, hh, dep, m) {
  const T = h.B.shell; if (h.level === 1) { T.box(x, y, z, w, hh, dep, m); return; }
  const a = w / 2, b = hh / 2, c = dep / 2;
  for (const e of [-1, 1]) g1q4(T, [[x - a, y - b, z + e * c], [x + a, y - b, z + e * c], [x + a, y + b, z + e * c], [x - a, y + b, z + e * c]], [0, 0, e], m);
  g1q4(T, [[x + s * a, y - b, z - c], [x + s * a, y - b, z + c], [x + s * a, y + b, z + c], [x + s * a, y + b, z - c]], [s, 0, 0], m);
}
function g1bigFar(h) {
  const { B, L, level, sf } = h, { RR, quad, side, plate, paint, cut, mid, arch } = g1farKit(h), H = level === 1, P = { c: G1PL.c, m: 0 }, K = { c: lin('#0b0c0e'), m: 0 }, lamp = (x, y, d) => 0.24 + 0.4 * (y - 1) - d, C = (y) => 0.735 + 0.633 * (y - 0.86);
  cut(0.3, [0.5, 0.845], [L - 0.13, 0.585]); paint([
    ...(H ? [[G1FS, [(x, y) => y - 1.134, (x, y) => 1.162 - y, (x) => 0.57 - x, (x, y, d) => 0.5 - d]]] : []), // הפס הבהיר
    [G1W, [(x, y, d) => 0.4 - d, (x, y) => 1.162 - y, (x, y) => y - 0.86, (x, y) => x - C(y), (x, y) => C(y) + 0.055 - x]],
    [G1FL, [(x, y) => y - 1.162, (x, y) => 1.302 - y, (x) => x - 0.57, lamp]],
    [G1FK, [(x, y) => y - 0.86, (x, y) => 1.162 - y, (x, y) => x - C(y) - 0.055, lamp]],
    [G1FK, [(x, y, d) => 0.5 - d, (x, y) => y - 0.9, (x, y) => 1.302 - y, (x) => 0.57 - x, (x, y) => 0.45 + 0.9 * (y - 0.9) - x]],
    [G1FP, [(x, y, d) => 0.6 - d, (x, y) => y - 0.835, (x) => x - 0.735, (x, y, d) => 0.98 - 0.89 * (d - 0.26) - y]],
    [G1T, [(x, y, d) => d - L + 0.3, (x) => x - 0.86, (x, y) => y - 0.8, (x, y) => 1.39 - y]],
    ...(H ? [[G1FP, [(x, y, d) => d - L + 0.3, (x) => x - 0.8, (x, y) => 0.775 - y, (x, y) => y - 0.57]]] : []),
  ]);
  mid(0.905, 1.295); arch();
  for (const s of [-1, 1]) {
    if (H) { quad(B.shell, side(s), [[1.95, 1.44], [2.36, 1.44], [2.36, 2.12], [2.2, 2.12]], 0.012, G1P, 1, [s, 0, 0]); if (s > 0) quad(B.shell, side(s), [[4.0, 1.28], [5.44, 1.28], [5.44, 1.34], [4.0, 1.34]], 0.012, K, 1, [s, 0, 0]); }
    const p = sf.S(1.43, 1.55, s); g1farMir(h, s, p[0] + s * 0.17, 1.67, p[2] + 0.02, 0.2, 0.34, 0.15, P);
  }
  if (H) { plate(); for (const x of [0, -0.8, 0.8]) quad(B.shell, RR, [[x - 0.006, 0.6], [x + 0.006, 0.6], [x + 0.006, 2.24], [x - 0.006, 2.24]], 0.03, K, 1, RW1); g1plateR(h, -0.41, 0.01); }
}
// ---- כלים משותפים לחזית ולסף (ארוך וקטן) ----
// סף תחתון עמום בין הקשתות ומאחור, ולוח תחתית מתחת לפגוש. o { y — ראש הסף, b0, b1 — תחתית (בין הקשתות, מאחור), yf — תחתית הפגוש, X — נקודות לאורך ההיקף }
function g1sill(h, F, o) {
  const { S, L } = h, DT = h.B.detail, K = { c: lin('#121315'), mr: [0, 0.95] }, z1 = h.z(S.dA - S.ra + 0.04);
  for (const sx of [-1, 1]) {
    const M = g1flank(h, sx);
    for (const [a, b, y] of [[S.dA + S.ra - 0.012, S.dB - S.ra + 0.012, o.b0], [S.dB + S.ra - 0.012, L - 0.22, o.b1]]) g1sheet(DT, (d, q, e) => { const c = Math.max(a + 0.04, Math.min(b - 0.04, d)), p = M(c, o.y + 0.034, e); return [p[0], q, p[2] + d - c, sx, 0, 0]; }, 2, 1, (i, j) => [g1lerp(a, b, i / 2), j ? o.y : y, o.in || -0.022], K);
    for (let i = 1; i < o.X.length; i++) { const p = F(sx * o.X[i - 1], o.yf + 0.007, -0.01), q = F(sx * o.X[i], o.yf + 0.007, -0.01); g1q4(DT, [[p[0], o.yf, p[2]], [q[0], o.yf, q[2]], [q[0], o.yf - 0.028, Math.max(z1, q[2])], [p[0], o.yf - 0.028, z1]], [0, -1, 0], K); }
  }
}
const g1top = (F, tY) => (s) => { let y = 0.95; for (let i = 0; i < 6; i++) y = tY(F.dS(s, y)); return y; }; // איפה הפח נחתך בראש החזית: y = tY(d)
// סגירת החלל שמאחורי החזית: תקרה שחורה מתחת לשפת מכסה המנוע, ולוח בין הפגוש לבית הגלגל (y0..y1)
function g1lid(h, F, tY, X, y0, y1) {
  const n = X.length - 1, Y = X.map((s) => g1top(F, tY)(Math.abs(s)) + 0.003);
  g1sheet(h.B.detail, F, n, 1, (i, j) => [X[i], Y[i], j ? 0.001 : -0.09], G1X);
  for (const sx of [-1, 1]) g1sheet(h.B.detail, F, 1, 2, (i, j) => { const y = g1lerp(y0, y1, j / 2); return [sx * F.arch(y, 0.016), y, i ? -0.3 : -0.04]; }, G1X);
}
const g1arcX = (S) => (y, s, e = 0.03) => { const r = S.ra + e, v = r * r - (y - S.r) ** 2, q = Math.sqrt(Math.max(0, v)); return s > 1 ? S.dA + q : s < 0 ? S.dB - q : S.dB + q; }; // d של שפת הקשת: 2 — אחרי הגלגל הקדמי, −1 / 1 — לפני / אחרי האחורי
const g1T = (h, off = 0) => (d, x, o = 0) => { const p = h.sf.T(d, x); return [p[0], p[1] + off + o, p[2], 0, 1, 0]; };
// פנס חופשי: S1 — תחנות לאורך ההיקף, lo(s) / hi(s) — הקו התחתון והעליון. בית שחור עמוק, אטם מסביב וכיסוי שקוף
function g1lampBox(h, F, sx, S1, lo, hi, dep = 0.05) {
  const n = S1.length - 1, M = (s, y, o) => F(sx * s, y, o);
  g1sheet(h.B.detail, M, n, 1, (i, j) => [S1[i], j ? hi(S1[i]) : lo(S1[i]), -dep], G1B);
  g1ribbon(h.B.shell, M, [...S1.map((s) => [s, lo(s)]), ...S1.slice().reverse().map((s) => [s, hi(s)])], 0.012, 0.005, G1K, { closed: 1, th: dep });
  g1sheet(h.B.glass, M, n, 1, (i, j) => [S1[i], j ? hi(S1[i]) - 0.004 : lo(S1[i]) + 0.004, 0.002], { t: 0 });
  return M;
}
// זכוכית בדלת אחורית: rows [[y, x0, x1]…] — מסגרת שחורה וזכוכית כהה
function g1rearGlass(h, at, rows) {
  const M = (a, b, o) => [...at(o)(a, b), 0, 0.05, 1], n = rows.length - 1;
  g1sheet(h.B.shell, M, 2, n, (i, j) => { const r = rows[j], e = 0.016, s = Math.sign(r[2]), a = r[1] - s * e, b = r[2] + s * e; return [g1lerp(a, b, i / 2), r[0] + (j === 0 ? -e : j === n ? e : 0), 0.0045]; }, G1K);
  g1sheet(h.B.glass, M, 2, n, (i, j) => [g1lerp(rows[j][1], rows[j][2], i / 2), rows[j][0], 0.0095], { t: 2 });
}
// רמות 1–2: paint — עותק צמוד (1–3 ס"מ מהפח, לפי הסדר) של פאות הפח, חתוך בקווי הדגם. RG = [[חומר, [f(x, y, d)…]]…] — אזורים קמורים (חיובי — בפנים),
// הראשון למעלה; חומר עם g — ברשת הפנסים. הפגושים ופס הצד — ds.bands בשיידר, בלי משולשים. quad — מרובע צמוד לפח, plate — לוחית, arch — גב כהה בקשתות (בלי חור מעל הגלגל)
function g1farKit(h) {
  const { S, B, L, sf, level } = h, FF = (x, y, o) => { const p = sf.F(x, y) || [x, y, -L / 2 + 0.1]; return [p[0], p[1], p[2] - o]; }, RR = (x, y, q) => { const p = sf.R(x, y) || [x, y, L / 2 - 0.1]; return [p[0], p[1], p[2] + q]; };
  const quad = (T, F, c, off, m, nu = 1, w = FW1, uv = null) => patch(T, (u, v) => F(g1lerp(g1lerp(c[0][0], c[1][0], u), g1lerp(c[3][0], c[2][0], u), v), g1lerp(g1lerp(c[0][1], c[1][1], u), g1lerp(c[3][1], c[2][1], u), v), off), nu, 1, 0, m, w, uv);
  const side = (s) => (d, y, q) => { const p = sf.S(d, y, s); return [p[0] + s * q, p[1], p[2]]; };
  const plate = (e = 0) => { const y = h.dm.gc + (h.dm.nose - h.dm.gc) * h.info.ds.face.plate, Z = (v) => Math.min(...[0, 0.13, 0.26].map((x) => sf.F(x, v)[2])) - 0.016 - e, a = Z(y), b = Z(y + 0.11); patch(B.lights, (u, v) => [(u - 0.5) * 0.52, y + v * 0.11, g1lerp(a, b, v)], 1, 1, 0, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateF }, FW1, (u, v) => [1 - u, v]); };
  // הפאות של הפח, כל זוג משולשים של הלופט כמרובע אחד
  const faces = (T, n) => { const out = [], P = T._pos, same = (i, j) => Math.abs(P[i * 3] - P[j * 3]) + Math.abs(P[i * 3 + 1] - P[j * 3 + 1]) + Math.abs(P[i * 3 + 2] - P[j * 3 + 2]) < 1e-6; for (let i = 0; i < n; i += 3) { const far = i + 6 > n ? 0 : same(i + 1, i + 3) && same(i + 2, i + 5) ? 4 : same(i + 2, i + 4) && same(i + 1, i + 3) ? 5 : 0; if (far) { out.push([g1read(T, i), g1read(T, i + 1), g1read(T, i + far), g1read(T, i + 2)]); i += 3; } else out.push([g1read(T, i), g1read(T, i + 1), g1read(T, i + 2)]); } return out; };
  const area = (P) => { let s = 0; for (let k = 1; k < P.length - 1; k++) s += Math.hypot(...g1x3(g1sub(P[k], P[0]), g1sub(P[k + 1], P[0]))); return s / 2; };
  // cut — הפח שמתחת לגובה y יורד (לא נראה מרחוק); במקומו רצפה וסף שחור בין הקשתות. f, r — [עד איזה d, ראש הפגוש]: הפח עצמו נצבע מתחת לקו, מלפנים ומאחור
  const cut = (y, f, r) => {
    const T = B.shell, keep = [], add = (P, m) => { for (let k = 1; k < P.length - 1; k++) if (area([P[0], P[k], P[k + 1]]) > (level === 2 ? 5e-4 : 4e-5)) for (const v of [P[0], P[k], P[k + 1]]) { if (!m) { keep.push(v); continue; } const q = Float64Array.from(v); q.set(m.c, 8); q[11] = 0; q[15] = m.ao; keep.push(q); } };
    for (const P0 of faces(T, T.n)) {
      const [P] = g1split(P0, (v) => v[1] - y); if (!P) continue;
      const d = P.reduce((s, v) => s + v[2], 0) / P.length + L / 2, e = d < f[0] ? f[1] : d > r[0] ? r[1] : 0;
      if (!e) { add(P); continue; }
      const [lo, hi] = g1split(P, (v) => e - v[1]); if (lo) add(lo, G1FP); if (hi) add(hi);
    }
    if (keep.length > T.cap) T._grow(keep.length);
    keep.forEach((r, i) => g1write(T, i, r)); T.n = keep.length;
    { const x = S.W / 2 - 0.12, a = h.z(0.25), b = h.z(L - 0.2); g1q4(T, [[-x, y + 0.01, a], [x, y + 0.01, a], [x, y + 0.01, b], [-x, y + 0.01, b]], [0, -1, 0], { c: lin('#08090a'), m: 0, ao: 0.4 }); }
    for (const s of [-1, 1]) { const x = s * (S.W / 2 - 0.09), a = h.z(S.dA + S.ra), b = h.z(S.dB - S.ra); g1q4(T, [[x, y - 0.1, a], [x, y - 0.1, b], [x, y + 0.02, b], [x, y + 0.02, a]], [s, 0, 0], { c: lin('#08090a'), m: 0, ao: 0.4 }); }
  };
  const paint = (RG) => {
    const src = faces(B.shell, B.shell.n);
    RG.forEach(([m, F0], k) => {
      const F = F0.map((f) => (r) => f(Math.abs(r[0]), r[1], r[2] + L / 2)), T = m.g != null ? B.lights : B.shell, off = 0.008 + 0.0035 * (RG.length - 1 - k) * (level === 2 ? 1.2 : 0.8), a = { m: 0, ...m };
      for (const P0 of src) { let P = P0; for (const f of F) { P = g1split(P, f)[0]; if (!P) break; } if (P && area(P) > (level === 2 ? 2e-3 : 5e-4)) for (let q = 1; q < P.length - 1; q++) if (area([P[0], P[q], P[q + 1]]) > (level === 2 ? 5e-4 : 1e-4)) for (const r of [P[0], P[q], P[q + 1]]) T.vert(r[0] + (Math.abs(r[0]) < 2e-3 ? 0 : r[3] * off), r[1] + r[4] * off, r[2] + r[5] * off, r[3], r[4], r[5], a); }
    });
  };
  const mid = (y0, y1) => { const Z = (y) => sf.F(0.05, y)[2] - 0.03; g1q4(B.shell, [[-0.07, y0, Z(y0)], [0.07, y0, Z(y0)], [0.07, y1, Z(y1)], [-0.07, y1, Z(y1)]], FW1, { m: 0, ...G1FK }); }; // אמצע הסבכה: מכסה את התפר בין שני הצדדים
  const arch = () => { for (const da of S.AX) for (const s of [-1, 1]) { const x = s * (S.W / 2 - 0.2), e = S.ra * 0.98, y = S.r + S.ra * 0.97; g1q4(B.shell, [[x, S.gc + 0.05, da - e - L / 2], [x, S.gc + 0.05, da + e - L / 2], [x, y, da + e * 0.6 - L / 2], [x, y, da - e * 0.6 - L / 2]], [s, 0, 0], { c: lin('#08090a'), m: 0, ao: 0.4 }); } };
  return { FF, RR, quad, side, plate, paint, cut, mid, arch };
}
// חומרים לרמות הרחוקות: עדשה נקייה אחת, פלסטיק, שחור, פס בהיר
const G1FL = { c: [0.93, 0.93, 0.92], mr: [0.2, 0.2], g: LG.head }, G1FP = { c: G1PL.c, ao: 0.6 }, G1FK = { c: lin('#0b0c0e'), ao: 0.6 }, G1FS = { c: lin('#9aa1a8') };
const G1LF = { c: lin('#7d8894'), mr: [0.4, 0.06], g: LG.head }, G1LED = { c: lin('#d8262e'), mr: [0, 0.22], g: LG.tail }, G1REV = { c: lin('#c9ced4'), mr: [0.2, 0.15], g: LG.rev }, G1REF = { c: lin('#b01218'), mr: [0.2, 0.25] };
const g1brakeTop = (h, y, w) => { const M = (a, b, o) => [...h.sf.R(a, b).map((v, k) => (k === 2 ? v + (o || 0) : v)), 0, 0, 1]; g1sheet(h.B.detail, M, 2, 1, (i, j) => [(i - 1) * (w + 0.02), y - 0.008 + j * 0.045, 0.02], G1B, { th: 0.03 }); g1sheet(h.B.lights, M, 2, 1, (i, j) => [(i - 1) * w, y + j * 0.028, 0.0235], G1LED); };
// צירים: גליל קצר וכנף לכל צד. m — צבע
const g1hinges = (h, at, x1, Y, m) => { for (const s of [-1, 1]) for (const y of Y) { const q = at(0)(s * (x1 - 0.03), y), e = h.sf.R(s * (x1 + 0.035), y), T = m === G1P ? h.B.shell : h.B.detail; T.box(s * (x1 - 0.035), y, q[2] + 0.004, 0.08, 0.055, 0.018, m); T.box(s * (x1 + 0.035), y, e[2] - 0.002, 0.045, 0.055, 0.036, m); h.B.detail.cyl(s * (x1 + 0.007), y, Math.max(q[2], e[2]) + 0.012, 0.013, 0.013, 0.066, 'y', G1D, 6, true); } };
// לוחית בשקע על דלת אחורית, במרכז xc: מסגרת בצבע הרכב ומצע שחור
function g1plateBox(h, at, xc, y, dz = 0.024) {
  const M = (a, b, o) => [...at(o)(a, b), 0, 0, 1]; g1plateR(h, xc, dz);
  g1ribbon(h.B.shell, M, [[xc - 0.28, y - 0.02], [xc + 0.28, y - 0.02], [xc + 0.28, y + 0.13], [xc - 0.28, y + 0.13]], 0.018, 0.02, G1P, { closed: 1, th: 0.02 });
  g1sheet(h.B.detail, M, 1, 1, (i, j) => [xc + (i ? 0.272 : -0.272), y - 0.012 + j * 0.134, 0.003], G1X);
  return M;
}
// פגוש אחורי: Us — תחנות, top / bot(s), k(s) — בליטה, side [y0, y1] — הקצה בקשת
function g1rearBumper(h, R, Us, top, bot, k, side, mat = G1PL) {
  const V = [0, 0.14, 0.5, 0.88, 1], n = Us.length;
  for (const sx of [-1, 1]) g1sheet(h.B.detail, R, n, 4, (i, j) => { if (i === n) { const y = g1lerp(side[0], side[1], V[j]); return [sx * R.arch(y, 0.055), y, 0.018]; } const s = Us[i]; return [sx * s, g1lerp(bot(s), top(s), V[j]), k(s) - (j % 4 ? 0 : 0.014)]; }, mat, { th: 0.08, open: 'l', wall: G1PD });
}

// ---- הוואן הארוך: מכסה מנוע משופע, "מצח" גבוה, פנסי טיפה שנמשכים אל הכנף, סבכת טרפז עם שלבים במסגרת צבועה, פס שחור רחב לכל האורך ----
function g1long(h) {
  const { B, S, L, level, glows } = h, sides = [-1, 1];
  if (level) { g1longFar(h); return; }
  const F = g1wrap(h, -1), R = g1wrap(h, 1), DT = B.detail, tY = (d) => 1.045 + 0.16 * d, lY = (d) => Math.max(0.865, 0.75 + 0.6 * d), bY = (d) => 0.93 - 0.59 * (d - 0.4), D = (s, y = 0.95) => F.dS(s, y), top = g1top(F, tY);
  g1clip(h, [[(x, y, d) => 0.95 - d, (x, y) => y - 0.335, (x, y, d) => bY(d) - 0.014 - y, (x, y, d) => tY(d) - y], [(x, y, d) => 0.7 - d, (x, y, d) => tY(d) - y, (x, y, d) => y - 0.75 - 0.6 * d], [(x, y) => 0.36 - y]]);
  g1under(h); g1sill(h, F, { y: 0.366, b0: 0.215, b1: 0.25, yf: 0.3, in: -0.06, X: [0, 0.6, 0.95, 1.2, 1.3] }); g1lid(h, F, tY, [-1.25, -1.0, -0.8, -0.45, 0, 0.45, 0.8, 1.0, 1.25], 0.3, 0.7);
  g1clip(h, [[(x) => x - 0.6, (x, y, d) => 0.85 - d, (x, y) => 0.31 - y]], DT);
  { const X = [-1.25, -1.05, -0.88, -0.6, 0, 0.6, 0.88, 1.05, 1.25]; g1sheet(DT, F, 8, 3, (i, j) => [X[i], g1lerp(0.31, top(Math.abs(X[i])) + 0.004, j / 3), -0.065], G1X); }
  // הפגוש: שפה, מדף ללוחית, פתח רחב עם שקעים משופעים לצדדים, ולמעלה — עד המסגרת והפנסים
  const Us = [0, 0.25, 0.47, 0.565, 0.72, 0.88, 1.0, 1.12, 1.26, 1.4], NU = Us.length, Yv = [0.28, 0.345, 0.465, 0.6], yT = (s) => (s < 0.5 ? 0.628 : Math.min(lY(D(s)), bY(D(s))));
  for (const sx of sides) {
    g1sheet(DT, F, NU, 4, (i, j) => {
      if (i === NU) { const y = g1lerp(0.31, 0.7, j / 4); return [sx * F.arch(y, 0.016), y, 0.012]; }
      const s = Us[i], t = yT(s), y = j === 4 ? t : i > 5 ? g1lerp(0.28 + 0.03 * (i - 5) / 4, t, (Yv[j] - 0.28) / 0.5) : Yv[j];
      return [sx * s, y, i > 6 ? 0.012 : [0.004, 0.01, 0.012, 0.012, 0.012][j]];
    }, G1PL, { th: 0.06, wall: G1PD, open: 'l', hole: (i, j) => j === 2 && i < 5 });
    g1sheet(DT, F, 3, 1, (i, j) => [sx * g1lerp(0.47, 0.885, i / 3), 0.46 + j * 0.145, g1lerp(-0.055, 0.012, i / 3)], G1PD);
  }
  for (const y of [0.495, 0.53, 0.565]) g1sheet(DT, F, 6, 1, (i, j) => [g1lerp(-0.47, 0.47, i / 6), y - 0.008 + j * 0.016, -0.02 - 0.014 * (1 - j)], G1R, { th: 0.02, open: 'lr' });
  // הסבכה: ארבעה שלבים עמוקים עם שפה בהירה דקה, במסגרת בצבע הרכב
  for (const [y, w] of [[0.728, 0.45], [0.812, 0.49], [0.896, 0.505], [0.98, 0.515]]) {
    g1sheet(DT, F, 8, 1, (i, j) => [g1lerp(-w, w, i / 8), y - 0.03 + j * 0.055, j ? -0.008 : -0.045], G1R);
    g1sheet(DT, F, 8, 1, (i, j) => [g1lerp(-w, w, i / 8), y + 0.024 + j * 0.011, -0.006], { c: lin('#6f757b'), mr: [0.6, 0.42] }, { th: 0.03, open: 'lr' });
  }
  { const U = [[0.545, 1.054], [0.545, 0.93], [0.522, 0.8], [0.48, 0.705], [0.41, 0.66], [0.2, 0.652]]; g1ribbon(B.shell, F, [...U, [0, 0.651], ...U.slice().reverse().map(([s, y]) => [-s, y])], 0.054, 0.016, G1P, { th: 0.06, open: 'lr' }); }
  // הפנסים: טיפה — צרה ליד הסבכה, רחבה באמצע, ונמשכת אחורה על הכנף
  const sE = F.sD(0.655, 1.14), S1 = [0.58, 0.7, 0.84, 0.96, 1.06, 1.16, sE - 0.09, sE];
  for (const sx of sides) {
    const lo = (s) => lY(D(s)) + 0.004, hi = (s) => Math.max(lo(s) + 0.006, top(s) - 0.006), M = g1lampBox(h, F, sx, S1, lo, hi, 0.05);
    const E = S1.slice(0, 7), n = E.length - 1;
    g1sheet(DT, M, n, 1, (i, j) => [E[i], g1lerp(lo(E[i]), hi(E[i]), j ? 0.24 : 0.02), j ? -0.03 : -0.004], G1S); // רצפה בהירה שעולה אל המחזיר
    patch(B.lights, (u, v) => { const t = u * n, i = Math.min(n - 1, Math.floor(t)), s = g1lerp(E[i], E[i + 1], t - i); return M(s, g1lerp(lo(s), hi(s), 0.22 + v * 0.74), -0.03).slice(0, 3); }, n, 1, 0.001, G1LF, FW1, (u, v) => [u, v]);
    g1ribbon(B.lights, M, S1.slice(1, 7).map((s) => [s, hi(s) - 0.018]), 0.013, -0.012, G1W, { th: 0.012 });
    g1ribbon(B.lights, M, S1.slice(4, 7).map((s) => [s, lo(s) + 0.024]), 0.02, -0.01, g1amb(sx));
    const p = F(sx * 0.82, 0.96, 0.02); glows.push({ p: p.slice(0, 3), n: FW1, size: 0.6, g: LG.head, col: LIGHT_COLORS[0] });
    // פתחי אוורור שחורים לפני השמשה
    g1sheet(DT, g1T(h, 0.005), 1, 3, (i, j) => [0.84 + i * 0.1 - 0.045 * (j / 3), sx * g1lerp(0.24, 0.7, j / 3)], G1X);
    for (const q of [0.3, 0.7]) g1sheet(DT, g1T(h, 0.009), 1, 3, (i, j) => [0.84 + q * 0.1 + i * 0.012 - 0.045 * (j / 3), sx * g1lerp(0.25, 0.69, j / 3)], G1D);
  }
  // ---------- הצד ----------
  const arc = g1arcX(S);
  for (const sx of sides) {
    const M = g1flank(h, sx), y0 = 0.56, y1 = 0.79, bow = (s, a, b, r) => (r ? [[y0, a, arc(y0, s)], [0.66, a, arc(0.66, s)], [0.74, a, arc(0.74, s)], [y1, a, arc(y1, s)]] : [[y0, arc(y0, s), b], [0.66, arc(0.66, s), b], [0.74, arc(0.74, s), b], [y1, arc(y1, s), b]]);
    g1strip(h, sx, bow(2, 0, 1.468), 1); g1strip(h, sx, [[y0, 1.482, 2.432], [y1, 1.482, 2.432]], 2); g1strip(h, sx, [[y0, 2.448, 3.922], [y1, 2.448, 3.922]], 3); g1strip(h, sx, bow(-1, 3.938, 0, 1), 2);
    for (const d of [2.53, 4.05, 5.98]) { const p = M(d, 0.61, 0.024); DT.cbox(p[0], 0.61, p[2], 0.012, 0.034, 0.075, 0.005, { c: lin('#c9661a'), mr: [0.1, 0.3] }); }
    // לוח שקוע אחד גדול לאורך כל תא המטען, ושני קווי מרזב על כתף הגג
    g1dent(B.shell, M, g1round([[3.925, 2.2], [2.6, 2.2, 0.16], [2.6, 1.42, 0.2], [3.925, 1.4]], 4, 0.3, 1), 0.05, { off: 0.0055 });
    g1dent(B.shell, M, g1round([[3.95, 1.4], [6.12, 1.42, 0.1], [6.12, 2.2, 0.22], [3.95, 2.2]], 4, 0.4, 1), 0.05, { off: 0.0055 });
    g1seam(h, sx, [[1.74, 2.262], [2.42, 2.275], [3.4, 2.275], [5, 2.275], [6.15, 2.262]], 0.008);
    g1dent(B.shell, M, [2.3, 2.7, 3.3, 3.92].map((d) => [d, 2.44]), 0.06, { k: 0.3, fade: [0, 1], off: 0.007, thin: 1 }); g1dent(B.shell, M, [3.95, 4.6, 5.2, 5.9].map((d) => [d, 2.44]), 0.06, { k: 0.3, fade: [1, 0], off: 0.007, thin: 1 });
    g1slide(h, sx, { d0: 2.441, d1: 3.936, y0: 0.42, yb: 1.41, y1: 2.5, sill: 1, ...(sx > 0 && { rail: [3.97, 6.0, 1.3], handle: [2.66, 1.2] }) });
    g1handleS(h, sx, 2.2, 1.2);
    g1window(h, sx, [[1.402, 1.5], [1.42, 1.72], [1.455, 1.93], [1.5, 2.08], [1.56, 2.19], [1.64, 2.255], [1.8, 2.285], [2.0, 2.29], [2.08, 2.275], [2.13, 2.23], [2.152, 2.16]], 2.415);
    g1ribbon(B.shell, M, [[1.79, 1.42], [1.79, 1.75], [1.8, 2.15]], 0.032, 0.004, G1K);
    g1sheet(B.shell, M, 2, 2, (i, j) => [[[1.2, 1.27, 1.34], [1.13, 1.3, 1.46], [1.08, 1.3, 1.5]][j][i], [1.3, 1.36, 1.422][j], 0.004], G1K);
  }
  g1mirrorV(h, { d: 1.56, y: 1.46, w: 0.2, hh: 0.38, dep: 0.15, gap: 0.1, sail: [[1.42, 1.5, 1.7], [1.6, 1.5, 1.63], [1.76, 1.5, 1.57]] });
  g1longBack(h, R);
}
function g1longBack(h, R) {
  const { B, L, glows } = h, DT = B.detail, pl = (y) => L / 2 - h.sf.R(0.3, y)[2], y0 = 0.46, y1 = 2.38, x1 = 0.8;
  const at = g1doors(h, { x: 0, x1, y0, y1, pl: [0.46, 0.6, 0.72, 0.875, 0.9, 1.35, 1.42, 2.45].map((y) => [y, pl(y) - 0.004]), sn: 14, hinges: [] });
  for (const s of [-1, 1]) {
    g1rearGlass(h, at, [[1.43, s * 0.035, s * 0.56], [1.47, s * 0.035, s * 0.66], [1.55, s * 0.035, s * 0.715], [2.08, s * 0.035, s * 0.705], [2.17, s * 0.035, s * 0.675], [2.21, s * 0.035, s * 0.6]]);
    DT.box(s * 0.12, 1.62, at(0)(s * 0.12, 1.62)[2] + 0.022, 0.012, 0.34, 0.012, G1B, 0, 0, s * 0.18); // מגב
    // פנס צר וגבוה: אדום, חלון בהיר באמצע, איתות
    const G = (u, v, o) => { const S2 = (y) => R(s * g1lerp(0.9, 1.05, u), y, o + 0.004), a = S2(0.79), b = S2(1.42); return a.map((q, k) => g1lerp(q, b[k], v)); };
    g1sheet(B.shell, G, 3, 3, (i, j) => [[0, 0.1, 0.9, 1][i], [0, 0.02, 0.98, 1][j], (i % 3) && (j % 3) ? 0.024 : -0.002], { c: lin('#3a0508'), m: 0 });
    patch(B.lights, (u, v) => G(g1lerp(0.1, 0.9, u), g1lerp(0.025, 0.975, v), 0.026).slice(0, 3), 3, 3, 0.0015, G1T, RW1, (u, v) => [u, v]);
    g1sheet(B.lights, G, 1, 1, (i, j) => [i ? 0.56 : 0.14, j ? 0.68 : 0.5, 0.033], G1REV, { th: 0.01 }); g1sheet(B.lights, G, 1, 1, (i, j) => [i ? 0.56 : 0.14, j ? 0.485 : 0.33, 0.033], g1amb(s), { th: 0.01 });
    g1ribbon(B.lights, G, [[0.72, 0.92], [0.72, 0.5], [0.72, 0.1]], 0.12, 0.033, G1LED);
    const p = G(0.5, 0.6, 0.06); glows.push({ p: p.slice(0, 3), n: RW1, size: 0.3, g: LG.tail, col: LIGHT_COLORS[1] });
  }
  g1hinges(h, at, x1, [0.72, 1.82], G1P);
  const y = h.info.ds.lamp.pr, M = g1plateBox(h, at, -0.42, y);
  g1sheet(DT, M, 2, 1, (i, j) => [g1lerp(-0.74, -0.1, i / 2), y + 0.155 + j * 0.05, 0.034], G1PL, { th: 0.034 });
  { const p = at(0)(0.24, 1.08); DT.cbox(0.24, 1.08, p[2] + 0.018, 0.2, 0.04, 0.034, 0.012, G1D); }
  g1brakeTop(h, 2.47, 0.16);
  g1rearBumper(h, R, [0, 0.45, 0.78, 0.84, 0.95, 1.05, 1.15, 1.3], (s) => (s < 0.8 ? 0.445 : 0.795), (s) => (s < 1.12 ? 0.3 : 0.56), (s) => (s < 0.8 ? 0.06 : s < 1 ? 0.04 : 0.022), [0.57, 0.77]);
  for (const s of [-1, 1]) g1sheet(DT, R, 1, 1, (i, j) => [s * (i ? 0.76 : 0.56), 0.35 + j * 0.032, 0.064], G1REF);
}
function g1longFar(h) {
  const { B, L, level, sf } = h, { RR, quad, side, plate, paint, cut, mid, arch } = g1farKit(h), H = level === 1, P = { c: G1PL.c, m: 0 }, K = { c: lin('#0b0c0e'), m: 0 }, top = (x, y, d) => 1.045 + 0.16 * d - y;
  const grille = [(x, y, d) => 0.5 - d, (x, y) => y - 0.69, top, (x) => 0.515 - x, (x, y) => 0.42 + 0.6 * (y - 0.69) - x];
  cut(0.3, [0.64, 0.625], [L - 0.13, 0.445]); paint([
    ...(H ? [0.79, 0.9].map((q) => [G1FS, [(x, y, d) => 0.5 - d, (x, y) => y - q, (x, y) => q + 0.02 - y, (x) => 0.47 - x]]) : []),
    [G1FL, [(x, y, d) => 0.7 - d, (x) => x - 0.575, top, (x, y) => y - 0.865, (x, y, d) => y - 0.75 - 0.6 * d]],
    [G1FK, grille],
    [G1FP, [(x, y, d) => 0.9 - d, (x) => x - 0.565, (x, y) => y - 0.6, (x, y) => 0.956 - y, (x, y, d) => 0.93 - 0.59 * (d - 0.4) - y]],
    [G1T, [(x, y, d) => d - L + 0.3, (x) => x - 0.88, (x, y) => y - 0.79, (x, y) => 1.42 - y]],
    ...(H ? [[G1FP, [(x, y, d) => d - L + 0.24, (x) => x - 0.81, (x, y) => 0.79 - y, (x, y) => y - 0.43]]] : []),
  ]);
  mid(0.695, 1.05); arch();
  for (const s of [-1, 1]) {
    quad(B.shell, RR, [[s * 0.05, 1.44], [s * 0.66, 1.44], [s * 0.69, 2.19], [s * 0.05, 2.19]], 0.025, K, 1, RW1); const p = sf.S(1.56, 1.52, s); g1farMir(h, s, p[0] + s * 0.19, 1.65, p[2] + 0.02, 0.19, 0.38, 0.14, P);
    if (H) { quad(B.shell, side(s), [[2.0, 1.4], [2.43, 1.4], [2.43, 2.15], [2.29, 2.15]], 0.012, G1P, 1, [s, 0, 0]); if (s > 0) quad(B.shell, side(s), [[3.97, 1.27], [6.0, 1.27], [6.0, 1.33], [3.97, 1.33]], 0.012, K, 1, [s, 0, 0]); }
  }
  if (H) { plate(); quad(B.shell, RR, [[-0.006, 0.45], [0.006, 0.45], [0.006, 2.38], [-0.006, 2.38]], 0.03, K, 1, RW1); g1plateR(h, -0.42, 0.01); }
}

// ---- הוואן הקטן: כל החזית מפלסטיק כהה עד מכסה המנוע, פנסים שטוחים עם פס אור עליון, קו כרום בצורת קערה, חלון גדול, אחור נוטה ופנסי משושה ----
function g1city(h) {
  const { B, S, L, level, glows } = h, sides = [-1, 1];
  if (level) { g1cityFar(h); return; }
  const F = g1wrap(h, -1), R = g1wrap(h, 1), DT = B.detail, tY = (d) => 0.93 + 0.11 * d, lY = (d) => Math.max(0.77, 0.352 + 1.3 * d), bY = (d) => 0.82 - 0.83 * (d - 0.36), D = (s, y = 0.85) => F.dS(s, y), top = g1top(F, tY);
  g1clip(h, [[(x, y, d) => 0.8 - d, (x, y) => y - 0.29, (x, y, d) => bY(d) - 0.012 - y, (x, y, d) => tY(d) - y], [(x, y, d) => 0.52 - d, (x, y, d) => tY(d) - y, (x, y, d) => y - 0.352 - 1.3 * d], [(x, y) => 0.31 - y]]);
  g1under(h); g1sill(h, F, { y: 0.316, b0: 0.195, b1: 0.22, yf: 0.262, in: -0.06, X: [0, 0.55, 0.85, 1.05, 1.12] }); g1lid(h, F, tY, [-1.06, -0.86, -0.7, -0.4, 0, 0.4, 0.7, 0.86, 1.06], 0.27, 0.6);
  g1clip(h, [[(x) => x - 0.55, (x, y, d) => 0.7 - d, (x, y) => 0.28 - y]], DT);
  { const X = [-1.06, -0.92, -0.78, -0.5, 0, 0.5, 0.78, 0.92, 1.06]; g1sheet(DT, F, 8, 3, (i, j) => [X[i], g1lerp(0.28, top(Math.abs(X[i])) + 0.004, j / 3), -0.06], G1X); }
  // הפגוש: פתח תחתון רחב, כיס ערפל מרובע בכל צד, ולמעלה — שקע הסבכה בצורת קערה
  const Us = [0, 0.33, 0.45, 0.545, 0.66, 0.86, 0.95, 1.05, 1.16], NU = Us.length, Yv = [0.25, 0.325, 0.46, 0.625], yT = (s) => (s < 0.34 ? 0.628 : s < 0.46 ? 0.735 : s < 0.55 ? 0.79 : Math.min(lY(D(s)), bY(D(s))));
  for (const sx of sides) {
    g1sheet(DT, F, NU, 4, (i, j) => {
      if (i === NU) { const y = g1lerp(0.275, 0.61, j / 4); return [sx * F.arch(y, 0.014), y, 0.01]; }
      const s = Us[i], t = yT(s), y = j === 4 ? t : i > 5 ? g1lerp(0.25 + 0.025 * (i - 5) / 3, t, (Yv[j] - 0.25) / 0.53) : j === 3 && i > 3 ? 0.635 : Yv[j];
      return [sx * s, y, i > 6 ? 0.01 : [0.004, 0.018, 0.014, 0.012, 0.01][j]];
    }, G1PL, { th: 0.055, wall: G1PD, open: 'l', hole: (i, j) => (j === 1 && i < 3) || (j === 2 && i === 4) });
    const f = F(sx * 0.765, 0.53, -0.03), n = f.slice(3); g1disc(DT, f, n, 0.05, G1PL, 10, 0.032); g1disc(B.lights, f.map((v, k) => (k < 3 ? v - n[k] * 0.004 : v)), n, 0.033, { c: lin('#c8d0d6'), mr: [0.4, 0.06], g: LG.head }, 10);
  }
  // פתח תחתון: שלבים אופקיים ועמוד באמצע, עם מסגרת בהירה יותר
  for (const y of [0.352, 0.386, 0.42]) g1sheet(DT, F, 6, 1, (i, j) => [g1lerp(-0.54, 0.54, i / 6), y + j * 0.017, j ? -0.012 : -0.026], G1R, { th: 0.02, open: 'lr' });
  g1sheet(DT, F, 1, 1, (i, j) => [(i - 0.5) * 0.12, j ? 0.462 : 0.322, -0.006], G1PL, { th: 0.04, open: 'bt' });
  // הסבכה: שלבים מקוטעים, פס פלסטיק עליון, קו כרום בצורת קערה ושני פסים בהירים שנמשכים אל הפנסים
  for (const [y, w] of [[0.668, 0.39], [0.722, 0.43], [0.776, 0.48], [0.83, 0.51]]) for (let k = 0; k < 8; k++) { const a = g1lerp(-w, w, k / 8), b = g1lerp(-w, w, (k + 1) / 8), c = k % 2 ? 0.008 : 0; g1sheet(DT, F, 1, 1, (i, j) => [i ? b : a, y - 0.017 + c + j * 0.03, j ? -0.012 : -0.032], G1R); }
  g1sheet(DT, F, 8, 1, (i, j) => [g1lerp(-0.545, 0.545, i / 8), j ? top(Math.abs(g1lerp(-0.545, 0.545, i / 8))) - 0.003 : 0.885, 0.004], { c: lin('#17181b'), mr: [0, 0.65] }, { th: 0.05 });
  { const U = [[0.565, 0.792], [0.505, 0.788], [0.45, 0.735], [0.395, 0.66], [0.34, 0.634], [0.17, 0.63]]; g1ribbon(DT, F, [...U, [0, 0.63], ...U.slice().reverse().map(([s, y]) => [-s, y])], 0.024, 0.016, G1S, { th: 0.035 }); }
  for (const sx of sides) g1ribbon(DT, F, [[sx * 0.13, 0.868], [sx * 0.33, 0.87], [sx * 0.53, 0.874]], 0.02, 0.004, G1S, { th: 0.03 });
  // ---------- הפנסים ----------
  const sE = F.sD(0.47, 0.96), S1 = [0.56, 0.68, 0.8, 0.9, 0.98, sE - 0.09, sE];
  for (const sx of sides) {
    const lo = (s) => lY(D(s)) + 0.004, hi = (s) => Math.max(lo(s) + 0.006, top(s) - 0.006), M = g1lampBox(h, F, sx, S1, lo, hi, 0.05);
    patch(B.lights, (u, v) => M(g1lerp(0.6, 0.9, u), g1lerp(0.805, 0.905, v), -0.035).slice(0, 3), 4, 1, 0.001, G1LF, FW1, (u, v) => [u * 0.88, v * 0.75]);
    g1sheet(DT, M, 3, 1, (i, j) => [g1lerp(0.575, 0.93, i / 3), j ? 0.812 : 0.792, j ? -0.034 : -0.012], G1S); // שפה מוכספת מתחת לעדשות
    g1ribbon(B.lights, M, S1.slice(0, 6).map((s) => [s + 0.01, hi(s) - 0.022]), 0.02, -0.01, G1W, { th: 0.02 });
    g1ribbon(B.lights, M, [[sE - 0.12, hi(sE - 0.12) - 0.05], [sE - 0.15, lo(sE - 0.15) + 0.04], [0.94, 0.8], [0.86, 0.79]], 0.018, -0.01, G1W, { th: 0.02 });
    g1ribbon(B.lights, M, [[0.6, 0.79], [0.74, 0.79]], 0.018, -0.01, g1amb(sx));
    const p = F(sx * 0.74, 0.86, 0.02); glows.push({ p: p.slice(0, 3), n: FW1, size: 0.45, g: LG.head, col: LIGHT_COLORS[0] });
  }
  // ---------- הצד ----------
  for (const sx of sides) {
    const M = g1flank(h, sx);
    g1dent(B.shell, M, g1round([[3.42, 1.64], [2.5, 1.64, 0.03], [2.5, 1.19, 0.03], [3.42, 1.19]], 3, 0.16, 1), 0.04, { off: 0.006 });
    g1dent(B.shell, M, g1round([[3.47, 1.19], [3.85, 1.21, 0.2], [4.16, 1.34, 0.16], [4.08, 1.63, 0.14], [3.47, 1.64]], 4, 0.25, 1), 0.04, { off: 0.006 });
    g1seam(h, sx, [[2.44, 1.71], [3.0, 1.72], [3.455, 1.72]], 0.007);
    g1dent(B.shell, M, [1.36, 1.6, 2.0, 2.41].map((d) => [d, 0.47]), 0.05, { k: -0.25, fade: [0, 1], thin: 1, off: 0.005 }); g1dent(B.shell, M, [2.45, 2.7, 2.95, 3.18].map((d) => [d, 0.47]), 0.05, { k: -0.25, fade: [1, 0], thin: 1, off: 0.005 });
    g1slide(h, sx, { d0: 2.431, d1: 3.445, y0: 0.36, yb: 1.13, y1: 1.72, ys: [0.6, 0.72, 0.84, 0.95, 1.05, 1.14, 1.2, 1.35, 1.5, 1.6, 1.66], sill: 1, rail: [3.47, 4.2, 1.09], handle: [2.66, 0.99] });
    g1handleS(h, sx, 2.24, 0.99, 0.22);
    g1window(h, sx, [[1.128, 2.24], [1.14, 2.3], [1.17, 2.325], [1.35, 2.32], [1.55, 2.31], [1.59, 2.295], [1.612, 2.25]], 2.395);
    g1ribbon(B.shell, M, [[1.42, 1.112], [1.8, 1.122], [2.3, 1.138]], 0.024, 0.005, G1K); g1ribbon(B.shell, M, [[1.7, 1.13], [1.715, 1.35], [1.76, 1.6]], 0.05, 0.004, G1K);
    g1sheet(B.shell, M, 2, 2, (i, j) => [[[1.16, 1.24, 1.32], [1.08, 1.22, 1.38], [1.02, 1.2, 1.4]][j][i], [0.995, 1.05, 1.112][j], 0.004], G1K);
    if (sx > 0) g1ribbon(B.shell, M, g1round([[3.66, 0.86, 0.03], [3.9, 0.86, 0.03], [3.9, 1.02, 0.03], [3.66, 1.02, 0.03]], 1), 0.006, 0.0035, G1K, { closed: 1 }); // מכסה הדלק
  }
  g1mirrorV(h, { d: 1.44, y: 1.17, w: 0.2, hh: 0.17, dep: 0.13, gap: 0.055, one: 1, sail: [[1.112, 1.33, 1.56], [1.2, 1.33, 1.51], [1.3, 1.33, 1.42]] });
  g1cityBack(h, R);
}
function g1cityBack(h, R) {
  const { B, L, glows } = h, DT = B.detail, pl = (y) => L / 2 - Math.max(...[0, 0.14, 0.3].map((x) => h.sf.R(x, y)[2])), y0 = 0.48, y1 = 1.66, x1 = 0.71, X = 0.14;
  const at = g1doors(h, { x: X, x1, y0, y1, pl: [0.48, 0.6, 0.7, 0.8, 0.83, 1.12, 1.2, 1.3, 1.42, 1.54, 1.7].map((y) => [y, pl(y) - 0.008]), q: 0.02, sn: 14, hinges: [] }), M = (a, b, o) => [...at(o)(a, b), 0, 0.05, 1];
  g1dent(B.shell, M, g1round([[X - 0.05, 1.16, 0.03], [X - 0.05, 1.59, 0.03], [-0.6, 1.59, 0.12], [-0.63, 1.16, 0.12]], 3, 0.3), 0.04, { closed: 1, k: 0.35, off: 0.005 });
  g1dent(B.shell, M, g1round([[X + 0.05, 1.16, 0.03], [0.63, 1.16, 0.12], [0.6, 1.59, 0.12], [X + 0.05, 1.59, 0.03]], 3, 0.3), 0.04, { closed: 1, k: 0.35, off: 0.005 });
  // קורה כהה לרוחב שתי הדלתות, מעל הלוחית — בה הידית והתאורה
  for (const [a, b] of [[-0.6, X - 0.012], [X + 0.012, 0.6]]) g1sheet(DT, M, 3, 2, (i, j) => [g1lerp(a, b, i / 3), [0.985, 1.0, 1.05][j], [0.012, 0.03, 0.026][j]], G1PL, { th: 0.026 });
  { const p = at(0)(0.05, 1.02); DT.cbox(0.03, 1.018, p[2] + 0.036, 0.15, 0.03, 0.02, 0.008, G1B); }
  g1plateBox(h, at, -0.27, h.info.ds.lamp.pr); g1hinges(h, at, x1, [0.72, 1.42], G1D); g1brakeTop(h, 1.71, 0.13);
  for (const s of [-1, 1]) {
    // פנס משושה: הקצה החיצוני בולט באמצע הגובה, פס אור שעוקב אחריו, וחלק בהיר בצד הפנימי
    const Q = [[0.81, 0.86], [0.9, 0.955], [1.05, 1.06], [1.17, 1.05], [1.3, 0.95], [1.37, 0.87]], a = 0.765, n = Q.length - 1, ed = (y) => { let i = 1; while (i < n && y > Q[i][0]) i++; return g1lerp(Q[i - 1][1], Q[i][1], (y - Q[i - 1][0]) / (Q[i][0] - Q[i - 1][0])); }, G = (u, y, o) => R(s * g1lerp(a, ed(y), u), y, o);
    g1sheet(B.shell, G, 4, n, (i, j) => [[0, 0.07, 0.5, 0.93, 1][i], Q[j][0], i % 4 && j % n ? 0.024 : -0.002], G1K);
    const I = [0.835, 0.93, 1.05, 1.17, 1.28, 1.345]; g1sheet(B.lights, G, 3, 5, (i, j) => [g1lerp(0.12, 0.9, i / 3), I[j], 0.034], G1T);
    g1ribbon(B.lights, G, [[0.3, 1.31], [0.7, 1.27], [0.74, 1.12], [0.7, 0.98], [0.42, 0.88]], [0.03, 0.05, 0.08, 0.06, 0.03], 0.048, G1LED);
    g1sheet(B.lights, G, 1, 1, (i, j) => [i ? 0.42 : 0.12, 1.12 + j * 0.1, 0.041], G1REV, { th: 0.008 }); g1sheet(B.lights, G, 1, 1, (i, j) => [i ? 0.42 : 0.12, 1.005 + j * 0.1, 0.041], g1amb(s), { th: 0.008 });
    const p = G(0.5, 1.1, 0.06); glows.push({ p: p.slice(0, 3), n: RW1, size: 0.28, g: LG.tail, col: LIGHT_COLORS[1] });
  }
  g1rearBumper(h, R, [0, 0.4, 0.7, 0.75, 0.86, 0.96, 1.06, 1.18], (s) => (s < 0.72 ? 0.462 : s < 0.97 ? 0.806 : g1lerp(0.806, 0.66, (s - 0.97) / 0.24)), (s) => (s < 1.1 ? 0.25 : 0.28), (s) => (s < 0.72 ? 0.055 : s < 0.9 ? 0.03 : 0.016), [0.29, 0.6]);
  for (const s of [-1, 1]) g1sheet(DT, R, 1, 1, (i, j) => [s * (i ? 0.84 : 0.7), 0.355 + j * 0.032, i ? 0.045 : 0.06], G1REF);
  g1sheet(DT, R, 8, 1, (i, j) => [g1lerp(-0.68, 0.68, i / 8), 0.3 + j * 0.02, 0.062], G1PD);
}
function g1cityFar(h) {
  const { B, level, sf } = h, { RR, quad, side, plate, paint, cut, mid, arch } = g1farKit(h), H = level === 1, P = { c: G1PL.c, m: 0 }, K = { c: lin('#0b0c0e'), m: 0 }, top = (x, y, d) => 0.93 + 0.11 * d - y, F5 = (x, y, d) => 0.55 - d;
  cut(0.26, [0.5, 0.77], [h.L - 0.21, 0.465]); paint([
    [G1W, [F5, (x) => x - 0.555, top, (x, y, d) => y - 0.898 - 0.11 * d, (x, y, d) => y - 0.352 - 1.3 * d]],
    [G1FL, [F5, (x) => x - 0.555, top, (x, y) => y - 0.77, (x, y, d) => y - 0.352 - 1.3 * d]],
    ...(H ? [[G1FS, [F5, (x, y) => y - 0.622, (x, y) => 0.645 - y, (x) => 0.37 - x]], [G1FS, [F5, (x, y) => y - 0.86, (x, y) => 0.88 - y, (x) => 0.53 - x, (x) => x - 0.13]]] : []),
    [G1FK, [F5, (x, y) => y - 0.645, top, (x) => 0.55 - x, (x, y) => 0.37 + 1.2 * (y - 0.645) - x]],
    [G1T, [(x) => x - 0.755, (x, y) => y - 0.81, (x, y) => 1.37 - y, (x, y, d) => d - 4.17 - 0.6 * (y - 1.1), (x, y, d) => d - 4.17 + 0.6 * (y - 1.1)]],
    [G1FP, [(x, y, d) => d - 4.03, (x) => x - 0.73, (x, y) => 0.8 - y, (x, y) => y - 0.45, (x, y, d) => 0.62 + 0.58 * (d - 4.05) - y]],
    [G1FP, [(x, y, d) => d - 4.2, (x) => 0.6 - x, (x, y) => y - 0.985, (x, y) => 1.05 - y]],
  ]);
  mid(0.65, 0.925); arch();
  for (const s of [-1, 1]) { const p = sf.S(1.44, 1.2, s); g1farMir(h, s, p[0] + s * 0.15, 1.255, p[2] + 0.02, 0.19, 0.16, 0.12, P); quad(B.shell, side(s), [[3.47, 1.06], [4.2, 1.06], [4.2, 1.12], [3.47, 1.12]], H ? 0.012 : 0.03, K, 1, [s, 0, 0]); }
  if (H) { plate(); quad(B.shell, RR, [[0.134, 0.48], [0.146, 0.48], [0.146, 1.66], [0.134, 1.66]], 0.028, K, 1, RW1); g1plateR(h, -0.27, 0.01); }
}
// ---- ואן החלוקה: חזית שטוחה עם פנסי אליפסה בבית עמוק, פגוש כהה עם פתחים אמיתיים, דלת הזזה עם מסילה, דלת גלילה בין פנסי פינה צמודים לפח ----
function g1deliv(h) {
  const { B, S, L, level, glows } = h, sides = [-1, 1], P = B.shell, DT = B.detail;
  if (level) { g1delivFar(h); return; }
  const F = g1wrap(h, -1), R = g1wrap(h, 1), yB = 0.56, arc = g1arcX(S);
  g1clip(h, [[(x, y, d) => 0.9 - d, (x, y) => yB - 0.012 - y], [(x, y) => 0.3 - y]]); g1under(h);
  g1sill(h, F, { y: 0.306, b0: 0.2, b1: 0.22, yf: 0.215, X: [0, 0.6, 0.95, 1.12, 1.25] });
  g1clip(h, [[(x) => x - 0.6, (x, y, d) => 0.8 - d, (x, y) => 0.22 - y]], DT);
  // ---------- הפגוש ----------
  { const X = [-1.2, -0.95, -0.6, 0, 0.6, 0.95, 1.2]; g1sheet(DT, F, 6, 1, (i, j) => [X[i], j ? yB : 0.22, -0.075], G1X); }
  const Us = [0, 0.3, 0.37, 0.6, 0.84, 0.92, 1.03, 1.15], NU = Us.length, Yv = [0.21, 0.255, 0.305, 0.455, 0.51, yB];
  for (const sx of sides) {
    g1sheet(DT, F, NU, 5, (i, j) => { if (i === NU) { const y = g1lerp(0.23, yB, j / 5); return [sx * F.arch(y, 0.014), y, 0.01]; } return [sx * Us[i], Yv[j], i > 5 ? 0.012 : j === 0 || j === 5 ? 0.012 : i < 2 ? 0.02 : 0.032]; }, G1D, { th: 0.07, wall: G1B, open: 'l', hole: (i, j) => j === 2 && i > 1 && i < 4 });
    for (const y of [0.342, 0.38, 0.418]) g1sheet(DT, F, 2, 1, (i, j) => [sx * g1lerp(0.37, 0.84, i / 2), y - 0.007 + j * 0.014, -0.012], G1R, { th: 0.02, open: 'lr' });
    g1sheet(B.lights, F, 1, 1, (i, j) => [sx * (i ? 1.0 : 0.88), 0.375 + j * 0.03, 0.034], g1amb(sx), { th: 0.01 });
    g1oval(h, sx, 0.69, 0.9, 0.112, 0.185);
    const p = F(F.sX(0.69, 0.9) * sx, 0.9, 0.03); glows.push({ p: p.slice(0, 3), n: FW1, size: 0.5, g: LG.head, col: LIGHT_COLORS[0] });
  }
  // לוח השירות: תפר מעוגל סביבו, ופס שחור שקוע עם מצלמה בין הפנסים
  g1ribbon(P, F, g1round([[-0.52, 0.64, 0.05], [0.52, 0.64, 0.05], [0.52, 1.07, 0.05], [-0.52, 1.07, 0.05]], 2, 0.3), 0.009, 0.003, G1K, { closed: 1 });
  g1dent(P, F, g1round([[-0.46, 0.885, 0.04], [0.46, 0.885, 0.04], [0.46, 1.025, 0.04], [-0.46, 1.025, 0.04]], 2, 0.4), 0.03, { closed: 1, k: 0.5 });
  g1sheet(DT, F, 8, 1, (i, j) => [g1lerp(-0.435, 0.435, i / 8), j ? 1.0 : 0.91, 0.004], G1B); // לוח שחור בין הפנסים
  { const p = F(0, 0.955, 0.012); DT.cyl(0, 0.955, p[2], 0.024, 0.024, 0.014, 'z', G1D, 10); DT.cyl(0, 0.955, p[2] - 0.008, 0.015, 0.015, 0.006, 'z', G1M, 8); }
  // ---------- הצד ----------
  for (const sx of sides) {
    const M = g1flank(h, sx);
    g1strip(h, sx, [[0.27, arc(0.27, 2), 2.39], [0.36, arc(0.36, 2), 2.39], [0.448, arc(0.448, 2), 2.39]], 2, { mat: G1D, off: 0.024 });
    g1strip(h, sx, [[0.27, 2.402, arc(0.27, -1)], [0.36, 2.402, arc(0.36, -1)], [0.448, 2.402, arc(0.448, -1)]], 3, { mat: G1D, off: 0.024 });
    g1dent(P, M, g1round([[3.43, 2.3], [2.5, 2.3, 0.1], [2.5, 1.5, 0.1], [3.43, 1.5]], 3, 0.32, 1), 0.045, { off: 0.0055 });
    g1dent(P, M, g1round([[3.46, 1.5], [5.32, 1.5, 0.12], [5.26, 2.26, 0.14], [3.46, 2.3]], 3, 0.4, 1), 0.045, { off: 0.0055 });
    g1slide(h, sx, { d0: 2.402, d1: 3.445, y0: 0.46, yb: 1.4, y1: 2.36, sill: 1, ...(sx > 0 && { rail: [3.47, 4.55, 1.32], handle: [2.62, 1.16] }) });
    g1seam(h, sx, [[2.402, 2.36], [2.9, 2.37], [3.445, 2.37]], 0.008);
    g1handleS(h, sx, 2.2, 1.16, 0.22);
    g1window(h, sx, [[1.42, 1.9], [1.437, 2.03], [1.48, 2.13], [1.55, 2.19], [1.66, 2.215], [1.95, 2.215], [2.03, 2.2], [2.08, 2.16], [2.104, 2.08]], 2.36);
    g1sheet(P, M, 1, 1, (i, j) => [5.36 + i * 0.09, 0.78 + j * 0.03, 0.006], { c: lin('#8a1015'), m: 0 }); // מחזיר אור בצד
  }
  g1mirrorV(h, { d: 1.42, y: 1.48, w: 0.18, hh: 0.36, dep: 0.13, gap: 0.09, sail: [[1.425, 1.26, 1.5], [1.6, 1.26, 1.42], [1.76, 1.26, 1.34]] });
  // ---------- האחור: מסגרת סגורה, דלת גלילה, פנסי פינה ופס אור מעל ----------
  const zr = (y) => L / 2 - 0.004 - 0.034 * (y - 0.8), rx = -Math.atan(0.034), y0 = 0.8, y1 = 2.0, ym = (y0 + y1) / 2; // התריס עצמו — mesh_trunk.js (rearDoors.kind roll + cut)
  for (const s of sides) P.box(s * 0.79, ym, zr(ym) - 0.035, 0.055, y1 - y0 + 0.11, 0.12, G1P, 0, rx);
  for (const y of [y0 - 0.027, y1 + 0.027]) P.box(0, y, zr(y) - 0.036, 1.53, 0.055, 0.12, G1P, 0, rx);
  g1sheet(P, R, 10, 1, (i, j) => [g1lerp(-0.84, 0.84, i / 10), 2.1 + j * 0.095, 0.008], G1K, { th: 0.02 });
  g1sheet(B.lights, R, 10, 1, (i, j) => [g1lerp(-0.81, 0.81, i / 10), 2.128 + j * 0.04, 0.0125], G1T);
  for (const s of sides) {
    const Y = [0.86, 0.9, 1.1, 1.3, 1.5, 1.54], G = (u, y, o) => R(s * g1lerp(0.86, 0.985, u), y, o);
    g1sheet(P, G, 4, 5, (i, j) => [[0, 0.12, 0.5, 0.88, 1][i], Y[j], i % 4 && j % 5 ? 0.022 : -0.002], G1K);
    const I = (a, b, m, o = 0.0265) => g1sheet(B.lights, G, 2, 2, (i, j) => [g1lerp(0.16, 0.84, i / 2), g1lerp(a, b, j / 2), o], m, { th: 0.006 });
    I(1.12, 1.5, G1T); I(1.01, 1.1, g1amb(s)); I(0.9, 0.99, G1REV);
    g1ribbon(B.lights, G, [[0.5, 1.15], [0.5, 1.3], [0.5, 1.47]], 0.22, 0.031, G1LED);
    const p = G(0.5, 1.3, 0.06); glows.push({ p: p.slice(0, 3), n: RW1, size: 0.3, g: LG.tail, col: LIGHT_COLORS[1] });
  }
  g1rearBumper(h, R, [0, 0.4, 0.78, 0.86, 0.97, 1.08, 1.2], (s) => (s < 0.8 ? 0.47 : 0.6), () => 0.27, (s) => (s < 0.8 ? 0.085 : s < 0.9 ? 0.06 : 0.022), [0.29, 0.58], G1D);
  { const p = R(0, 0.47, 0); for (let k = -6; k < 6; k++) g1q4(DT, [[k, 0], [k, 1], [k + 0.6, 1], [k + 0.6, 0]].map(([a, b]) => [(a + 0.2) * 0.115, 0.476, p[2] + 0.012 + b * 0.05]), [0, 1, 0], G1S); }
  for (const s of sides) g1sheet(DT, R, 1, 1, (i, j) => [s * (i ? 0.72 : 0.54), 0.345 + j * 0.035, 0.09], G1REF);
}
function g1delivFar(h) {
  const { B, L, level, sf } = h, { FF, RR, quad, side, plate, paint, cut, arch } = g1farKit(h), H = level === 1, K = { c: lin('#0b0c0e'), m: 0 };
  cut(0.26, [0.5, 0.56], [L - 0.2, 0.5]); paint([
    [G1T, [(x, y, d) => d - L + 0.32, (x) => x - 0.87, (x, y) => y - 0.87, (x, y) => 1.53 - y]],
    [G1T, [(x, y, d) => d - L + 0.4, (x) => 0.82 - x, (x, y) => y - 2.12, (x, y) => 2.175 - y]],
  ]);
  arch(); for (const sx of [-1, 1]) g1oval(h, sx, 0.69, 0.9, 0.112, 0.185);
  for (const s of [-1, 1]) { const p = sf.S(1.42, 1.5, s); g1farMir(h, s, p[0] + s * 0.18, 1.66, p[2] + 0.02, 0.17, 0.35, 0.12, K); }
  const SL = { c: lin('#8b9197'), m: 0 }; quad(B.shell, RR, [[-0.76, 0.8], [0.76, 0.8], [0.76, 2.0], [-0.76, 2.0]], H ? 0.03 : 0.075, SL, 1, RW1);
  if (H) {
    for (let k = 1; k < 6; k++) quad(B.shell, RR, [[-0.76, 0.8 + k * 0.2], [0.76, 0.8 + k * 0.2], [0.76, 0.812 + k * 0.2], [-0.76, 0.812 + k * 0.2]], 0.036, K, 1, RW1);
    plate(0.025); quad(B.shell, FF, [[-0.42, 0.91], [0.42, 0.91], [0.42, 1.0], [-0.42, 1.0]], 0.02, K, 3);
    quad(B.shell, side(1), [[3.47, 1.29], [4.55, 1.29], [4.55, 1.35], [3.47, 1.35]], 0.012, K, 1, [1, 0, 0]);
    for (const s of [-1, 1]) quad(B.shell, side(s), [[2.14, 1.44], [2.38, 1.44], [2.38, 2.1], [2.26, 2.1]], 0.012, G1P, 1, [s, 0, 0]);
  }
}
const X1 = {
  citivan: { car: g1city },
  cargovan: { car: g1big },
  longvan: { car: g1long },
  delivan: { car: g1deliv },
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
    const c = pick((P[i * 3 + 2] + P[i * 3 + 5] + P[i * 3 + 8]) / 3 + half, (P[i * 3 + 1] + P[i * 3 + 4] + P[i * 3 + 7]) / 3, Math.abs(P[i * 3] + P[i * 3 + 3] + P[i * 3 + 6]) / 3, Math.min(P[i * 3 + 1], P[i * 3 + 4], P[i * 3 + 7]), Math.abs(B._nor[i * 3]), Math.min(P[i * 3 + 2], P[i * 3 + 5], P[i * 3 + 8]) + half);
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
// זכוכית כהה ואחידה מאחור (d > d0; שלילי — כל חלונות הצד, והשמשה נשארת זכוכית): משולשי החלון עוברים לרשת הגוף. חומר הזכוכית לא כותב עומק, ולכן דרך חלון אטום ראו את החלון
// שבצד השני, חתוך לפי המושבים — ריבועים ופסים. חלון שעל דלת נשאר גם זכוכית (הדלת נפתחת), ומאחוריו לוח אטום
function g2priv(h, d0) {
  const G = h.B.glass, P = G._pos, N = G._nor, K = [['pos', 3], ['nor', 3], ['uv', 2], ['col', 3], ['msk', 1], ['mr', 2], ['grp', 1], ['ao', 1], ['tint', 1]], c = g2lin('#0c1118'); let k = 0;
  for (let i = 0; i + 2 < G.n; i += 3) {
    const priv = G._tint[i] > 0.5 && (P[i * 3 + 2] + P[i * 3 + 5] + P[i * 3 + 8]) / 3 + h.L / 2 > d0 && !(d0 < 0 && Math.abs(N[i * 3]) < 0.6), door = priv && G._grp[i] > 0;
    if (priv) for (let j = i; j < i + 3; j++) { const o = j * 3, e = door ? -0.004 : 0; h.B.shell.vert(P[o] + N[o] * e, P[o + 1], P[o + 2] + N[o + 2] * e, N[o] * 0.92, Math.max(0.4, N[o + 1]), N[o + 2] * 0.92, { c, m: 0, g: G._grp[j] }); } // הנורמל נוטה למעלה: השתקפות של שמיים חלקים
    if (priv && !door) continue;
    if (door) G._tint[i] = G._tint[i + 1] = G._tint[i + 2] = 2;
    if (k !== i) for (const [n, w] of K) G['_' + n].copyWithin(k * w, i * w, (i + 3) * w);
    k += 3;
  }
  G.n = k;
}
// ---- אוטובוס עירוני נמוך־רצפה: גוף שלם משלו (ds.hull) במקום הלופט — bus, turbo_citybus. y מהקרקע, d מהחזית ----
// פרופיל הגובה: [y, חצי רוחב, נסיגת החזית, נסיגת הגב]. החזית והגב קמורים מעט במבט מלמעלה, עם פינה מעוגלת
const HB = [[0.3, 1.238, 0.05, 0.045], [0.36, 1.264, 0.014, 0.014], [0.46, 1.275, 0, 0], [1.02, 1.275, 0, 0], [1.08, 1.275, 0.004, 0.004], [2.86, 1.262, 0.09, 0.055], [2.92, 1.25, 0.11, 0.07], [2.99, 1.222, 0.16, 0.11], [3.045, 1.18, 0.26, 0.19], [3.083, 1.11, 0.42, 0.33], [3.1, 0.98, 0.72, 0.6]];
const HBE = { '-1': { bow: 0.075, cx: 0.155, cy: 0.18 }, 1: { bow: 0.04, cx: 0.13, cy: 0.15 } };
const hbAt = (y, k, T = HB) => { let i = 1; while (i < T.length - 1 && y > T[i][0]) i++; const a = T[i - 1], b = T[i], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return a[k] + (b[k] - a[k]) * t; };
const hbDy = (y, k, T = HB) => { const a = Math.max(T[0][0], y - 0.012), b = Math.min(T[T.length - 1][0], y + 0.012); return (hbAt(b, k, T) - hbAt(a, k, T)) / (b - a); };
const hbN = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
/** e: ‎-1 חזית, 1 גב · u: ‎-1..1 לרוחב הפנים, 1..2 הפינה (2 — תחילת הצד) → [נקודה, נורמל] */
function hbEnd(L, e, u, y, T = HB, E = HBE) {
  const q = E[e], w = hbAt(y, 1, T), xc = w - q.cx, s = u < 0 ? -1 : 1, m = Math.abs(u), sl = (2 * q.bow * xc) / 1.2544, a0 = Math.atan(sl), ins = hbAt(y, e < 0 ? 2 : 3, T);
  let x = m * xc, d = ins + q.bow * (x * x) / 1.2544, hx = (2 * q.bow * x) / 1.2544, hz = 1;
  if (m > 1) { const a = a0 + (Math.PI / 2 - a0) * (m - 1), k = Math.sin(a0); x = xc + (q.cx * (Math.sin(a) - k)) / (1 - k); d = ins + (q.bow * xc * xc) / 1.2544 + (q.cy * (Math.cos(a0) - Math.cos(a))) / Math.cos(a0); hx = Math.sin(a); hz = Math.cos(a); }
  const l = Math.hypot(hx, hz); hx /= l; hz /= l;
  return [[s * x, y, e * (L / 2 - d)], hbN(s * hx, hx * -hbDy(y, 1, T) + hz * hbDy(y, e < 0 ? 2 : 3, T), e * hz)];
}
const hbStart = (y, e, T = HB, E = HBE) => { const q = E[e], xc = hbAt(y, 1, T) - q.cx; return hbAt(y, e < 0 ? 2 : 3, T) + (q.bow * xc * xc) / 1.2544 + q.cy; }; // איפה מתחיל הצד
const hbSide = (L, s, d, y, T = HB, E = HBE) => { const D = Math.max(hbStart(y, -1, T, E), Math.min(L - hbStart(y, 1, T, E), d)); return [[s * hbAt(y, 1, T), y, D - L / 2], hbN(s, -hbDy(y, 1, T), 0)]; };
/** רשת U×V על פונקציה f(u, v) → [נקודה, נורמל]; off — החוצה, skip(u, v) — תא חסר, uvf — UV */
function hbGrid(T, U, V, f, a, off = 0, skip = null, uvf = null) {
  const G = U.map((u) => V.map((v) => { const [p, n] = f(u, v); return [p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off, n]; }));
  const put = (i, j) => { const q = G[i][j], t = uvf ? uvf(U[i], V[j]) : a.g != null ? [0, 0] : null, k = Math.max(0, Math.min(1, (q[1] - 0.3) / 0.45)); T.vert(q[0], q[1], q[2], q[3][0], q[3][1], q[3][2], a, t ? t[0] : q[2] * 6, t ? t[1] : q[1] * 6, a.ao != null ? a.ao : 0.62 + 0.38 * k); };
  for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j + 1 < V.length; j++) {
    if (skip && skip((U[i] + U[i + 1]) / 2, (V[j] + V[j + 1]) / 2)) continue;
    const C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    for (const [r, s, t] of [[0, 1, 2], [0, 2, 3]]) {
      const A = G[C[r][0]][C[r][1]], B = G[C[s][0]][C[s][1]], D = G[C[t][0]][C[t][1]], e = [0, 1, 2].map((k) => B[k] - A[k]), g = [0, 1, 2].map((k) => D[k] - A[k]);
      const m = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; if (Math.hypot(...m) < 1e-7) continue;
      const w = A[3], o = m[0] * w[0] + m[1] * w[1] + m[2] * w[2] > 0 ? [r, s, t] : [r, t, s]; for (const k of o) put(...C[k]);
    }
  }
}
function g2busHull(h) {
  const { B, level: lv, info, glows, L, S } = h, P = B.shell, D = lv ? B.shell : B.detail, turbo = info.livery === 'turbo', o = info.ds.hull, M = (c, mr) => (lv ? { c: g2lin(c), m: 0 } : { c: g2lin(c), mr });
  const flat = (c, x) => ({ c: g2lin(c), m: 0, ...x }), PT = { c: [1, 1, 1], m: 1 }, INK = flat('#0a0b0d'), LOW = flat('#1b1d20'), ROOF = turbo ? flat('#15171b') : flat('#eef0ee'), DARKG = flat('#1d2731');
  const SAT = M('#17191c', [0.1, 0.4]), RUBB = M('#0d0e10', [0, 0.75]), SIL = M('#c9ced3', [0.85, 0.28]), HOLE = M('#060708', [0, 0.8]), YEL = M('#e3b21c', [0.1, 0.4]), n3 = (a, b, c) => (lv === 2 ? a : lv ? b : c);
  const F = (u, y) => hbEnd(L, -1, u, y), R = (u, y) => hbEnd(L, 1, u, y), lin2 = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  const xu = (e, x, y) => x / (hbAt(y, 1) - HBE[e].cx), Fx = (x, y) => F(xu(-1, x, y), y), Rx = (x, y) => R(xu(1, x, y), y);
  const CORN = n3(lin2(1, 2, 2), lin2(1, 2, 3), lin2(1, 2, 6)), ROWS = n3([0.3, 0.46, 1.08, 2.86, 3.045, 3.1], [0.3, 0.46, 1.02, 2.86, 2.99, 3.083, 3.1], HB.map((q) => q[0])), U = n3([-1, 0, 1], lin2(-1, 1, 4), lin2(-1, 1, 10));
  const TOP = ROWS.filter((y) => y >= 2.86), rimH = 0.014;
  // ---- הפינות: "חישוק" בצבע שמקיף את החזית ואת הגב, מהפגוש ועד הגג ----
  for (const f of [F, R]) for (const s of [-1, 1]) { const yl = turbo ? (f === F && lv < 2 ? 0.56 : 0.46) : lv === 2 ? 0 : 0.36, V = [...new Set([...ROWS, ...(yl ? [yl] : [])])].sort((a, b) => a - b); if (yl) hbGrid(P, CORN.map((u) => u * s), V.filter((y) => y <= yl), f, LOW); hbGrid(P, CORN.map((u) => u * s), V.filter((y) => y >= yl), f, PT); }
  // ---- שפת הגג לאורך הצד, והגג ----
  for (const s of [-1, 1]) hbGrid(P, s < 0 ? [0, 1.34, L] : [0, L], TOP, (d, y) => hbSide(L, s, d, y), PT);
  for (const f of [F, R]) hbGrid(P, U, TOP.filter((y) => y >= (turbo ? 2.86 : 2.92) || lv === 2), f, PT);
  if (!turbo && lv < 2) hbGrid(P, U, [2.86, 2.92], R, PT), hbGrid(P, U, [2.86, 2.92], F, PT);
  { const X = n3([-0.98, 0, 0.98], [-0.98, 0, 0.98], [-0.98, -0.5, 0, 0.5, 0.98]), top = (x, d) => [[x, 3.1 + 0.014 * (1 - (x / 0.98) ** 2), d - L / 2], hbN(0.03 * x, 1, 0)];
    hbGrid(P, X, [1.05, L - 0.9], top, ROOF);
    for (const [e, f, d] of [[-1, F, 1.05], [1, R, L - 0.9]]) { const UU = [...CORN.map((u) => -u).reverse(), ...U.slice(1, -1), ...CORN]; hbGrid(P, UU, [0, 1], (u, v) => { const p = f(u, 3.1)[0]; return v ? top(p[0], d) : [p, [0, 1, e * 0.12]]; }, ROOF); } }
  // ---- הצד ----
  const AX = [S.dA, S.dB], ra = 0.555, r = 0.5, sg = n3(4, 6, 12), arcS = AX.flatMap((c) => [c - ra - 1e-3, ...Array.from({ length: sg + 1 }, (_, i) => c - ra * Math.cos((i / sg) * Math.PI)), c + ra + 1e-3]);
  const yb = (d) => { for (const c of AX) { const q = Math.abs(d - c); if (q <= ra + 1e-6) return r + Math.sqrt(Math.max(0, ra * ra - q * q)); } return 0.3; };
  const bump = (d) => { let k = 0; for (const c of AX) k = Math.max(k, Math.min(1, Math.max(0, (0.86 - Math.abs(d - c)) / 0.2))); return 1.02 + 0.17 * (lv ? k : k * k * (3 - 2 * k)); }; // הזכוכית יורדת בין הגלגלים ועולה מעליהם
  const bumpS = AX.flatMap((c) => (lv ? [0.66, 0.86] : [0.66, 0.7, 0.74, 0.78, 0.82, 0.86]).flatMap((q) => [c - q, c + q])), D0 = 0.36, D1 = 11.56;
  const sort = (a) => [...new Set(a.map((x) => Math.round(x * 1e4) / 1e4))].sort((p, q) => p - q);
  const doors = [[0.36, 1.45], [5.2, 6.4], [9.2, 10.4]], DT = 2.5, WY = 2.64;
  for (const s of [-1, 1]) {
    const f = (d, y) => hbSide(L, s, d, y), holes = s > 0 ? doors : [], win = info.ds.win[s > 0 ? 'r' : 'l'], inH = (d) => holes.some(([a, b]) => d > a && d < b), inW = (d) => win.find(([a, b]) => d > a && d < b), n = [s, 0, 0];
    const st = sort([0, D0, ...(s < 0 ? [1.34] : []), D1, L, ...arcS, ...bumpS, ...holes.flat()]);
    // הדופן מתחת לחלונות: שורה תחתונה כהה, ומעליה צבע עד קו החלונות
    for (let i = 0; i + 1 < st.length; i++) {
      const a = st[i], b = st[i + 1], m = (a + b) / 2, V = [0, 1, 2, 3], end = m < D0 || m > D1;
      const Y = (d, k) => { const e = Math.max(0.3, d === a ? yb(a + 1e-5) : yb(b - 1e-5)), t = inH(m) ? 0.38 : end ? 2.86 : bump(d); return k === 3 ? Math.max(e, t) : Math.min(Math.max(e, [0.3, 0.36, 0.46][k]), Math.max(e, t)); };
      const g = (d, k) => f(d, Y(d, k));
      if (lv === 2) hbGrid(P, [a, b], [0, 3], g, PT); else { hbGrid(P, [a, b], [0, 1], g, LOW); hbGrid(P, [a, b], [1, 2, 3], g, PT); }
    }
    // רצועת החלונות: זכוכית שטוחה עם הפח — שחור מבריק, ובתוכו השמשות
    const sb = sort([D0, D1, ...bumpS, ...win.flatMap((q) => [q[0], q[1]]), ...holes.flat()]).filter((d) => d >= D0 && d <= D1);
    if (lv === 2) { for (let i = 0; i + 1 < sb.length; i++) { const m = (sb[i] + sb[i + 1]) / 2, w = inW(m) || inH(m); hbGrid(P, [sb[i], sb[i + 1]], [0, 1], (d, v) => f(d, v ? 2.86 : inH(m) ? 0.38 : bump(d)), w ? DARKG : INK); } } else {
      for (let i = 0; i + 1 < sb.length; i++) {
        const a = sb[i], b = sb[i + 1], m = (a + b) / 2, w = inW(m);
        if (inH(m)) { hbGrid(P, [a, b], [DT, 2.86], f, INK); continue; }
        if (!w) { hbGrid(P, [a, b], [0, 1], (d, v) => f(d, v ? 2.86 : bump(d)), INK); continue; }
        const y0 = w[2], y1 = w[3] || WY; hbGrid(P, [a, b], [0, 1], (d, v) => f(d, v ? y0 : bump(d)), INK); hbGrid(P, [a, b], [y1, 2.86], f, INK);
      }
      for (const [a, b, y0, y1 = WY, top = 0] of win) {
        hbGrid(lv ? P : B.glass, [a, b], [y0, y1], f, lv ? DARKG : { t: 1, g: s < 0 && a < 1 ? 8 : 0 });
        if (lv) continue;
        const R0 = 0.07, cs = [[a, y0, 1, 1], [b, y0, -1, 1], [a, y1, 1, -1], [b, y1, -1, -1]]; // פינות מעוגלות
        for (const [d, y, p, q] of cs) { const C = (t) => f(d + p * R0 * (1 - Math.sin(t)), y + q * R0 * (1 - Math.cos(t))); for (let k = 0; k < 3; k++) { const Q = [f(d, y), C((k * Math.PI) / 6), C(((k + 1) * Math.PI) / 6)]; hbGrid(P, [0, 1], [0, 1], (u, v) => (u ? Q[1 + v] : Q[0]), INK, 0.002); } }
        if (top) { // כנף עליונה נפתחת: מסגרת דקה בולטת, קו חלוקה וידית
          const yv = y1 - 0.42, bar = (d0, d1, u0, u1) => { const p = f((d0 + d1) / 2, (u0 + u1) / 2)[0]; B.detail.box(p[0] + s * 0.002, p[1], p[2], 0.014, u1 - u0, d1 - d0, M('#2c3034', [0.2, 0.4])); };
          bar(a + 0.03, b - 0.03, yv - 0.02, yv + 0.02); bar(a + 0.03, b - 0.03, y1 - 0.03, y1 - 0.008); for (const d of [a + 0.03, b - 0.052]) bar(d, d + 0.022, yv, y1 - 0.02);
          const p = f((a + b) / 2, yv + 0.06)[0]; B.detail.box(p[0] - s * 0.014, p[1], p[2], 0.02, 0.05, 0.16, SAT);
        }
      }
      // סוף הרצועה מאחור: פינה מעוגלת
      if (!lv) for (const [y, q] of [[1.02, 1], [2.86, -1]]) { const R0 = 0.16, C = (t) => f(D1 - R0 * (1 - Math.sin(t)), y + q * R0 * (1 - Math.cos(t))); for (let k = 0; k < 4; k++) { const Q = [f(D1, y), C((k * Math.PI) / 8), C(((k + 1) * Math.PI) / 8)]; hbGrid(P, [0, 1], [0, 1], (u, v) => (u ? Q[1 + v] : Q[0]), PT, 0.002); } }
    }
    // גב כהה מאחורי התפרים — בלי נקודות אור בין לוחות סמוכים
    for (const q of [[0.27, D0], [D1, L - 0.18]]) hbGrid(P, q, [0.4, 2.84], (d, y) => [[s * (hbAt(y, 1) - n3(0.04, 0.03, 0.018)), y, d - L / 2], n], INK);
    if (lv) hbGrid(P, [D0, D1], [1.0, 2.9], f, INK, -0.02); else for (let i = 0, b = sort([D0, D1, ...bumpS, ...holes.flat()]); i + 1 < b.length; i++) if (!inH((b[i] + b[i + 1]) / 2) && b[i] >= D0) hbGrid(P, [b[i], b[i + 1]], [-0.03, 0.03], (d, v) => f(d, bump(d) + v), INK, -0.006);
    // הדלתות: שקועות, שתי כנפיים עם מסגרת כהה, אטם באמצע ומוט אחיזה צהוב מאחורי הזכוכית
    for (const [a, b] of holes) {
      const y0 = 0.38, dep = 0.035, c = (a + b) / 2, X = (y, k) => s * (hbAt(y, 1) - k), z = (d) => d - L / 2;
      if (lv) { hbGrid(P, [a, c - 0.03], [y0, DT], f, DARKG); hbGrid(P, [c + 0.03, b], [y0, DT], f, DARKG); hbGrid(P, [c - 0.03, c + 0.03], [y0, DT], f, INK); continue; }
      for (const [d, k] of [[a, 1], [b, -1]]) hbGrid(P, [0, 1], [y0, 1.05, DT], (u, y) => [[X(y, u * 0.07), y, z(d)], [0, 0, k]], INK);
      hbGrid(P, [a, b], [0, 1], (d, u) => [[X(DT, u * 0.07), DT, z(d)], [0, -1, 0]], INK); hbGrid(D, [a, b], [0, 1], (d, u) => [[X(y0, u * 0.16 - 0.006), y0, z(d)], [0, 1, 0]], SAT); hbGrid(D, [a, b], [y0 - 0.03, y0], (d, y) => [[X(y, -0.007), y, z(d)], [s, 0, 0]], YEL);
      for (const k of [-1, 1]) {
        const d0 = k < 0 ? a + 0.006 : c + 0.007, d1 = k < 0 ? c - 0.007 : b - 0.006, x = (y) => X(y, dep), w = 0.052, bar = (u0, u1, v0, v1) => D.box(x((v0 + v1) / 2), (v0 + v1) / 2, z((u0 + u1) / 2), 0.03, v1 - v0, u1 - u0, SAT, 0, 0, s * 0.007);
        bar(d0, d0 + w, y0 + 0.01, DT - 0.01); bar(d1 - w, d1, y0 + 0.01, DT - 0.01); bar(d0 + w, d1 - w, y0 + 0.01, y0 + 0.11); bar(d0 + w, d1 - w, DT - 0.09, DT - 0.01);
        hbGrid(B.glass, [d0 + w, d1 - w], [y0 + 0.11, DT - 0.09], (d, y) => [[x(y) + s * 0.004, y, z(d)], [s, 0.007, 0]], { t: 1 });
        const g = c + k * 0.13; D.box(X(1.45, 0.075), 1.45, z(g), 0.022, 1.3, 0.024, YEL); D.box(X(0.98, 0.075), 0.98, z((d0 + d1) / 2), 0.02, 0.03, d1 - d0 - 0.08, SIL);
      }
      D.box(X(1.44, dep - 0.012), 1.44, z(c), 0.02, 2.08, 0.022, RUBB);
      hbGrid(D, [b + 0.05, b + 0.1], [1.24, 1.32], f, YEL, 0.004); // לחצן פתיחה
    }
    if (lv === 2) continue;
    // קשתות הגלגלים: שפה בולטת, ובתוכן בית גלגל כהה
    for (const c of AX) {
      const N = n3(4, 6, 14), arc = (u) => { const t = u * (N + 2); return t < 1 ? [-1, 0.31 + 0.19 * t] : t > N + 1 ? [1, 0.5 - 0.19 * (t - N - 1)] : (() => { const a = ((t - 1) / N) * Math.PI; return [-Math.cos(a), Math.sin(a), 1]; })(); };
      const at = (rr, x) => (u) => { const q = arc(u), y = q[2] ? r + q[1] * rr : q[1]; return [s * (hbAt(Math.max(0.46, y), 1) + x), y, c - L / 2 + q[0] * rr]; }, K = [at(ra - 0.012, -0.1), at(ra - 0.012, 0.014), at(ra + 0.034, 0.014), at(ra + 0.042, 0)];
      if (!lv) g2p(P, (u, v) => K[Math.round(v * 3)](u), N + 2, 3, 0, LOW, n);
      hbGrid(P, lin2(0, 1, lv ? 5 : 10), [1.2, 0.72], (u, x) => { const a = u * (Math.PI + 0.7) - 0.35; return [[s * x, r + Math.sin(a) * (ra + 0.006), c - L / 2 - Math.cos(a) * (ra + 0.006)], [0, -Math.sin(a), Math.cos(a)]]; }, flat('#08090a', { ao: 0.5 }));
      hbGrid(P, [c - ra, c + ra], [0.32, 1.06], (d, y) => [[s * 0.72, y, d - L / 2], n], flat('#08090a', { ao: 0.5 }));
    }
    if (lv) continue;
    for (const d of [1.62, 4.6, 6.85, 11.1]) hbGrid(D, [d, d + 0.1], [0.5, 0.535], f, M('#e08a1a', [0.1, 0.25]), 0.005); // מחזירי אור
    // רשת אוורור מאחור
    if (s < 0) { hbGrid(D, [9.75, 11.2], [0.56, 0.92], f, HOLE, 0.003); for (let k = 0; k < 6; k++) { const y = 0.585 + k * 0.058; hbGrid(D, [9.77, 11.18], [0, 1], (d, v) => { const p = f(d, y + v * 0.036)[0]; return [[p[0] + s * (0.018 - v * 0.013), p[1], p[2]], hbN(s, 0.35, 0)]; }, SAT); } }
  }
  // ---- הכיתוב: פס כהה עם מספר הקו והיעד. at(x, y) — x מימין לשמאל הצופה ----
  const sign = (f, x0, x1, y0, y1, dir, big = 1) => { // dir: הכיוון של "ימינה" בעיני הצופה
    const hh = (y1 - y0) * 0.74, ym = (y0 + y1) / 2, wT = hh * 2.75 * big, cx = (x0 + x1) / 2, t0 = cx - wT / 2 - hh * 0.7;
    const q = (T, a, b, c, d, m, uvf, off = 0.006) => hbGrid(T, uvf ? lin2(a, b, 4) : [a, b], [c, d], (x, y) => f(cx + dir * (x - cx), y), m, off, null, uvf);
    hbGrid(D, lin2(x0, x1, big > 1.2 ? 8 : 4), [y0, y1], f, M('#111317', [0, 0.5]), 0.003);
    q(B.lights, t0, t0 + wT, ym - hh / 2, ym + hh / 2, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, (x, y) => decalUV('turboBus', 0.345 + ((x - t0) / wT) * 0.46, 0.035 + ((y - ym + hh / 2) / hh) * 0.235));
{ const a = t0 + wT + hh * 0.28, w = hh * 1.15; q(B.lights, a, a + w, ym - hh * 0.44, ym + hh * 0.44, { c: g2lin('#a8752a'), mr: [0, 0.4], g: 13 }, (x, y) => [(x - a) / w, (y - ym) / (hh * 0.88) + 0.5]); } // מספר הקו — משתנה מרכב לרכב (materials.js · tcLineNo)
  };
  // ---- החזית: פגוש, מסכה שחורה, פנסים שקועים, שמשה קמורה ושלט קו מאחורי הזכוכית ----
  const yM = turbo ? 1.02 : 0.62, FW = [0, 0, -1], fr = (x0, x1, ys, m, off = 0, T = P, nx = 1) => hbGrid(T, lin2(x0, x1, nx), ys, Fx, m, off);
  const lamp = o.lamp;
  const cutF = lv ? [] : [[-0.31, 0.31, 0.395, 0.55, 0.022], ...[-1, 1].map((s) => [Math.min(s * lamp[0], s * lamp[1]), Math.max(s * lamp[0], s * lamp[1]), lamp[2], lamp[3], 0.05])];
  const faceGrid = (ys, m, off) => { // לוח חזית עם שקעים
    const cs = cutF.filter((c) => c[2] >= ys[0] - 1e-6 && c[3] <= ys[ys.length - 1] + 1e-6), y = sort([...ys, ...cs.flatMap((c) => [c[2], c[3]])]), xc = 1.12, X = sort([-xc, xc, ...lin2(-0.9, 0.9, n3(1, 3, 6)), ...cs.flatMap((c) => [c[0], c[1]])]);
    hbGrid(P, X, y, (x, yy) => F(Math.abs(x) > 1.1199 ? Math.sign(x) : xu(-1, x, yy), yy), m, off, (x, yy) => cs.some((c) => x > c[0] && x < c[1] && yy > c[2] && yy < c[3]));
    for (const [a, b, c, d, dep] of cs) { // דפנות השקע
      const q = (x, yy, k) => { const p = Fx(x, yy)[0]; return [p[0], p[1], p[2] - off + k * dep]; };
      for (const [e, g, nn] of [[[a, c], [a, d], [1, 0, 0]], [[b, c], [b, d], [-1, 0, 0]], [[a, c], [b, c], [0, 1, 0]], [[a, d], [b, d], [0, -1, 0]]]) hbGrid(P, [0, 1], [0, 1], (u, v) => [q(...(u ? g : e), v), nn], INK);
    }
  };
  if (turbo) { faceGrid([0.3, 0.36, 0.46, 0.56], LOW, 0); faceGrid([0.56, 1.02], PT, 0); } else { hbGrid(P, U, [0.3, 0.36], F, LOW); faceGrid([0.36, 0.46, 0.62], PT, 0); faceGrid([0.62, 1.08], INK, -rimH); }
  const WS = [1.14, 2.5];
  hbGrid(P, U, [Math.max(yM, turbo ? 1.02 : 1.08), WS[0]], F, INK, -rimH); hbGrid(P, U, [WS[1], 2.86], F, INK, -rimH);
  for (const s of [-1, 1]) hbGrid(P, [s * 0.965, s], lin2(WS[0], WS[1], 1), F, INK, -rimH);
  if (lv) hbGrid(P, U.map((u) => u * 0.965), WS, F, DARKG, -rimH);
  hbGrid(B.glass, U.map((u) => u * 0.965), lv ? WS : [WS[0], 1.8, WS[1]], F, { t: lv ? 2 : 1 }, -rimH + (lv ? 0.006 : 0));
  if (!lv) hbGrid(D, U.map((u) => u * 0.97), [1.1, 1.3, 1.6], F, { c: g2lin('#565c63'), mr: [0, 0.8], g: 1 }, -0.05); // חזית לוח השעונים, מאחורי הזכוכית
  if (lv === 1 && !turbo) for (const s of [-1, 1]) fr(s * 0.14, s * 1.06, [0.87, 0.9], flat('#aeb4ba'), 0.004);
  if (lv < 2) sign(Fx, -0.95, 0.95, 2.55, 2.83, -1, 1.45);
  if (!lv) {
    for (const s of [-1, 1]) hbGrid(P, [0, 1], [yM, 1.08, 2.86], (u, y) => { const [p, n] = F(s, y); return [[p[0] - n[0] * rimH * u, p[1], p[2] - n[2] * rimH * u], [-s, 0, -0.2]]; }, INK); // עובי המסכה
    for (const [y, k] of [[yM, 1], [2.86, -1]]) hbGrid(P, U, [0, 1], (u, v) => { const [p, n] = F(u, y); return [[p[0] - n[0] * rimH * v, p[1], p[2] - n[2] * rimH * v], [0, k, 0]]; }, INK);
    // תפר הפגוש סביב הפינות, מגבים, ופס בין השמשה למסכה
    for (const s of [-1, 1]) { hbGrid(D, CORN.map((u) => u * s), [yM - (turbo ? 0.466 : 0.006), yM - (turbo ? 0.454 : -0.006)], F, RUBB, 0.0015); hbGrid(D, [s * 0.06, s * 1.0], [0, 1], (x, v) => { const p = Fx(x, 1.115 + v * 0.03)[0]; return [[p[0], p[1], p[2] - 0.012 + v * 0.02], [0, 0.6, -1]]; }, SAT); }
    for (const [x0, x1, x2] of [[-0.62, -0.1, 0.42], [0.5, 1.0, 0.1]]) { // זרוע ולהב נחים על תחתית השמשה
      const p0 = Fx(x0, 1.12)[0], p1 = Fx((x1 + x2) / 2, 1.27)[0], e0 = Fx(x1, 1.22)[0], e1 = Fx(x2, 1.3)[0], up = (p, k) => [p[0], p[1], p[2] - k];
      B.detail.sweep([up(p0, 0.02), up(p1, 0.045)], [0.014, 0.008], RUBB, { seg: 4 }); B.detail.sweep([up(e0, 0.02), up(e1, 0.02)], [0.011, 0.011], RUBB, { seg: 4 }); B.detail.cyl(p0[0], p0[1], p0[2] - 0.02, 0.028, 0.024, 0.04, 'z', SAT, 8);
    }
    for (const s of [-1, 1]) { // פנס ערפל שקוע בפינת הפגוש
      const p = Fx(s * 0.93, 0.47)[0]; B.detail.cyl(p[0], p[1], p[2] - 0.002, 0.052, 0.046, 0.016, 'z', SAT, 12); B.detail.cyl(p[0], p[1], p[2] - 0.006, 0.034, 0.034, 0.018, 'z', M('#aeb6bd', [0.8, 0.12]), 12);
    }
  }
  // הפנסים: בית שקוע, עדשה עם קערות ופס יום, איתות בקצה החיצוני, וכיסוי מבריק
  for (const s of [-1, 1]) {
    const [a, b, c, d] = lamp, dep = lv ? 0.02 : -0.038, at = (x, y) => { const [p, n] = Fx(s * x, y); return [p, n]; }, g = (T, x0, x1, y0, y1, off, m, uvf) => hbGrid(T, lin2(x0, x1, lv === 2 ? 1 : 3), [y0, y1], at, m, off - (turbo ? 0 : rimH), null, uvf);
    g(B.lights, a, b, c, d, dep, { c: g2lin('#7d8894'), mr: [0.4, 0.06], g: g2LG.head }, (x, y) => [(x - a) / (b - a), (y - c) / (d - c)]);
    if (lv) continue;
    g(B.lights, b - 0.05, b - 0.01, c + 0.012, d - 0.012, dep + 0.012, { c: g2lin('#e08a1a'), mr: [0.1, 0.2], g: s < 0 ? g2LG.indL : g2LG.indR });
    g(B.glass, a, b, c, d, 0.002, { t: 0 });
    const p = at((a + b) / 2, (c + d) / 2)[0]; glows.push({ p: [p[0], p[1], p[2] - 0.03], n: FW, size: 0.6, g: g2LG.head, col: LIGHT_COLORS[0] });
    const [i0, i1, j0, j1] = turbo ? [0.1, a - 0.03, d - 0.022, d - 0.002] : [0.14, b, d + 0.04, d + 0.056]; // פס האור / פסי הקישוט
    const DR = { c: g2lin('#ffffff'), mr: [0, 0.25], g: g2LG.head };
    if (turbo) { g(P, 0, a, d - 0.04, d + 0.012, 0.003, INK); g(B.lights, 0, i1, j0, j1, 0.007, DR); } else for (const k of [0, 1]) hbGrid(D, lin2(i0, i1, 4), [0, 1, 2], (x, v) => { const y = j0 + k * 0.07 + 0.012 * x, p2 = at(x, y + (v ? (v > 1 ? 0.02 : 0.016) : 0))[0]; return [[p2[0], p2[1], p2[2] + rimH - (v === 1 ? 0.012 : v ? 0 : 0.009)], hbN(0, v ? 0.5 : -0.2, -1)]; }, SIL);
  }
  if (turbo && lv < 2) hbGrid(B.lights, lin2(-0.3, 0.3, 4), [0.6, 0.71], Fx, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, 0.006, null, (x, y) => decalUV('turboRear', (0.3 - x) / 0.6, 0.27 + ((y - 0.6) / 0.11) * 0.7));
  if (lv < 2) { const y0 = 0.418, y1 = 0.528, k = lv ? -0.02 : 0.012; hbGrid(B.lights, lin2(-0.26, 0.26, 2), [y0, y1], (x, y) => { const p = Fx(x, y)[0], q = Fx(0.2, y)[0]; return [[p[0], p[1], q[2] + k], FW]; }, { c: [1, 1, 1], mr: [0, 0.38], g: g2LG.plateF }, 0, null, (x, y) => [(0.26 - x) / 0.52, (y - y0) / (y1 - y0)]); if (!lv) hbGrid(P, [-0.31, 0.31], [0.395, 0.55], (x, y) => { const q = Fx(0.31, y)[0]; return [[x, y, q[2] + 0.02], FW]; }, INK); }
  // ---- הגב: פגוש, מכסה מנוע עם רשת, פנסים אנכיים, חלון במסכה ושלט ----
  const pan = (x0, x1, y0, y1, off, m, T = P, nx = 1, uvf = null, ny = 1) => hbGrid(T, lin2(x0, x1, nx), lin2(y0, y1, ny), Rx, m, off, null, uvf), k = n3(0.02, 0.01, 0.004);
  if (lv) { const yl = turbo ? 0.46 : 0.36; hbGrid(P, U, [0.3, yl], R, LOW); hbGrid(P, U, [yl, 0.46, 1.02].slice(turbo ? 1 : 0), R, PT); hbGrid(P, U, [1.02, 1.08, 1.46], R, PT); } else {
    // פגוש נפרד ובולט, עם מדף למעלה; מעליו מכסה המנוע, ובו שקע ללוחית
    const yl = turbo ? 0.46 : 0.36, W = [...CORN.map((u) => -u).reverse(), ...U.slice(1, -1), ...CORN], bo = 0.028, dep = 0.024, hx = [-0.31, 0.31, 0.695, 0.85];
    hbGrid(P, W, [0.3, yl], R, LOW, bo); hbGrid(P, W, [yl, 0.46, 0.6].slice(turbo ? 1 : 0), R, turbo ? LOW : PT, bo);
    hbGrid(P, W, [0, 1], (u, v) => { const [p, n] = R(u, 0.6 + v * 0.012); return [[p[0] + n[0] * bo * (1 - v), p[1], p[2] + n[2] * bo * (1 - v)], [0, 1, 0.3]]; }, turbo ? LOW : PT);
    for (const s of [-1, 1]) hbGrid(P, [0, 1], [0.3, 0.46, 0.6], (v, y) => { const [p, n] = R(s * 2, y); return [[p[0] + s * bo * (1 - v), p[1], p[2] - v * 0.02], [s * 0.4, 0, -1]]; }, turbo ? LOW : PT);
    const XX = sort([-1.12, 1.12, hx[0], hx[1], ...lin2(-0.9, 0.9, 6)]);
    hbGrid(P, XX, [0.6, hx[2], hx[3], 1.02, 1.08, 1.46], (x, y) => R(Math.abs(x) > 1.1199 ? Math.sign(x) : xu(1, x, y), y), PT, 0, (x, y) => x > hx[0] && x < hx[1] && y > hx[2] && y < hx[3]);
    const q = (x, y, k) => { const p = Rx(x, y)[0]; return [p[0], p[1], p[2] - k * dep]; };
    for (const [e, g, nn] of [[[hx[0], hx[2]], [hx[0], hx[3]], [1, 0, 0]], [[hx[1], hx[2]], [hx[1], hx[3]], [-1, 0, 0]], [[hx[0], hx[2]], [hx[1], hx[2]], [0, 1, 0]], [[hx[0], hx[3]], [hx[1], hx[3]], [0, -1, 0]]]) hbGrid(P, [0, 1], [0, 1], (u, v) => [q(...(u ? g : e), v), nn], INK);
    hbGrid(P, [hx[0], hx[1]], [hx[2], hx[3]], (x, y) => [q(x, y, 1), [0, 0, 1]], INK);
    for (const x of [-0.52, 0.52]) { const p = Rx(x, 1.405)[0]; B.detail.box(x, 1.405, p[2] + 0.008, 0.11, 0.035, 0.022, SAT); } // צירים
  } hbGrid(P, U, [1.46, 2.86], R, INK);
  if (lv < 2) {
    if (turbo) pan(-0.86, 0.86, 1.5, 2.85, k + 0.004, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, B.lights, lv ? 2 : 6, (x, y) => decalUV('turboBusRear', (x + 0.86) / 1.72, (y - 1.5) / 1.35));
    else { if (!lv) pan(-0.98, 0.98, 1.56, 2.5, k, { t: 2 }, B.glass, 6); sign((x, y) => Rx(x, y), -0.6, 0.6, 2.56, 2.78, 1, 1); }
    pan(-0.7, 0.7, 0.98, 1.3, k, INK, P, 4);
  }
  if (!lv) {
    for (let i = 0; i < 7; i++) { const y = 0.995 + i * 0.043; hbGrid(D, lin2(-0.67, 0.67, 4), [0, 1], (x, v) => { const p = Rx(x, y + v * 0.026)[0]; return [[p[0], p[1], p[2] + 0.02 - v * 0.012], hbN(0, 0.4, 1)]; }, M('#5a6066', [0.5, 0.42])); }
    for (const y of [0.63, 1.4]) pan(-0.86, 0.86, y - 0.004, y + 0.004, 0.003, RUBB, D, 6); for (const s of [-1, 1]) { hbGrid(D, [s * 0.86 - 0.004, s * 0.86 + 0.004], [0.63, 1.02, 1.08, 1.4], Rx, RUBB, 0.004); }
    { const p = Rx(0, 1.36)[0]; B.detail.box(0, 0.93, p[2] + 0.012, 0.22, 0.035, 0.03, SAT); }
    for (const s of [-1, 1]) { pan(s * 0.86 - 0.11, s * 0.86 + 0.11, 2.79, 2.835, turbo ? 0.02 : 0.006, { c: g2lin('#b3141c'), mr: [0.02, 0.26], g: g2LG.tail }, B.lights, 2); pan(s * 0.94 - 0.06, s * 0.94 + 0.06, 0.5, 0.54, 0.034, M('#9b1015', [0.2, 0.25]), D); }
  }
  for (const s of [-1, 1]) {
    const x0 = 0.95, x1 = 1.125, y0 = 0.72, y1 = 1.36, X = (x) => s * x, q = (a, b, c, d, off, m, T, uvf) => hbGrid(T, lin2(a, b, lv === 2 ? 1 : 2), lin2(c, d, 1), (x, y) => Rx(X(x), y), m, off, null, uvf);
    if (!lv) q(x0 - 0.016, x1 + 0.01, y0 - 0.016, y1 + 0.016, 0.006, INK, P);
    q(x0, x1, y0, y1, lv ? k + 0.004 : 0.016, { c: g2lin('#b3141c'), mr: [0.02, 0.26], g: g2LG.tail }, B.lights, (x, y) => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)]);
    if (lv) continue;
    q(x0 + 0.025, x1 - 0.025, y0 + 0.05, y0 + 0.14, 0.021, { c: g2lin('#ecebea'), mr: [0.2, 0.15], g: g2LG.rev }, B.lights); q(x0 + 0.025, x1 - 0.025, y0 + 0.17, y0 + 0.29, 0.021, { c: g2lin('#e08a1a'), mr: [0.1, 0.2], g: s < 0 ? g2LG.indL : g2LG.indR }, B.lights);
    const p = Rx(X(1.04), 1.1)[0]; glows.push({ p: [p[0], p[1], p[2] + 0.04], n: [0, 0, 1], size: 0.3, g: g2LG.tail, col: LIGHT_COLORS[1] });
  }
  if (lv < 2) { hbGrid(B.lights, lin2(-0.26, 0.26, 2), [0.717, 0.827], (x, y) => { const p = Rx(0.05, y)[0]; return [[x, y, p[2] + (lv ? 0.014 : -0.014)], [0, 0, 1]]; }, { c: [1, 1, 1], mr: [0, 0.38], g: g2LG.plateR }, 0, null, (x, y) => [(x + 0.26) / 0.52, (y - 0.717) / 0.11]); }
  // ---- שלט הקו בצד הדלתות ----
  if (!lv) { hbGrid(P, [1.56, 2.56], [2.44, 2.78], (d, y) => hbSide(L, 1, d, y), INK, 0.004); sign((d, y) => hbSide(L, 1, d, y), 1.6, 2.52, 2.48, 2.74, -1, 1.05); }
  if (turbo) for (const [s, d0, d1, y0] of o.logo) { const w = d1 - d0, hh = (w * 256) / 704; hbGrid(B.lights, [d0, d1], [y0, y0 + hh], (d, y) => hbSide(L, s, d, y), { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, lv ? 0.02 : 0.01, null, (d, y) => decalUV('turboBus', s > 0 ? (d1 - d) / w : (d - d0) / w, (y - y0) / hh)); }
  // ---- הגג: יחידת מיזוג וארגז שני, עם רשתות ומאווררים ----
  for (const [a, b, w, hh] of o.pods) {
    const c = turbo ? flat('#1b1d21') : flat('#e2e5e4'), zc = (a + b) / 2 - L / 2;
    if (lv) { P.box(0, 3.1 + hh / 2, zc, w * 0.96, hh, b - a - 0.08, c); continue; }
    P.cbox(0, 3.09 + hh / 2, zc, w, hh, b - a, 0.05, c, { top: [0.92, 0.96] });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = zc + (i - 1) * (b - a) * 0.3, x = s * (w / 2 - 0.01), l = (b - a) * 0.12; D.quad(...[[x + s * 0.004, 3.13, z - l], [x + s * 0.004, 3.13, z + l], [x - s * 0.045, 3.13 + hh * 0.62, z + l], [x - s * 0.045, 3.13 + hh * 0.62, z - l]][s > 0 ? 'reverse' : 'slice'](), SAT); }
    for (const i of [-1, 1]) B.detail.cyl(0, 3.092 + hh, zc + i * (b - a) * 0.22, 0.27, 0.27, 0.02, 'y', SAT, 14);
  }
  // ---- מראות "אוזניים": זרוע מפינת הגג, ובית שתלוי קדימה ----
  for (const s of [-1, 1]) {
    const T = lv ? B.shell : B.detail, z = -L / 2 - 0.1, x = s * 1.36, y = s < 0 ? 2.3 : 2.36;
    if (lv) { if (lv === 1) B.glass.box(x, y, z, 0.2, 0.44, 0.1, { t: 2 }); continue; }
    T.sweep([[s * 1.2, 2.8, -L / 2 + 0.2], [s * 1.3, 2.83, -L / 2 + 0.02], [s * 1.36, 2.78, z], [s * 1.37, y + 0.2, z]], [0.034, 0.032, 0.03, 0.028], SAT, { seg: 6 });
    T.cbox(x, y, z, 0.23, 0.46, 0.13, 0.045, SAT); T.quad([x - 0.09, y - 0.03, z + 0.067], [x + 0.09, y - 0.03, z + 0.067], [x + 0.09, y + 0.2, z + 0.067], [x - 0.09, y + 0.2, z + 0.067], M('#a9b8c4', [0.55, 0.06])); T.quad([x - 0.09, y - 0.2, z + 0.067], [x + 0.09, y - 0.2, z + 0.067], [x + 0.09, y - 0.05, z + 0.067], [x - 0.09, y - 0.05, z + 0.067], M('#a9b8c4', [0.55, 0.06]));
    hbGrid(B.lights, [x - 0.08, x + 0.08], [y - 0.19, y - 0.175], (a, b) => [[a, b, z - 0.069], FW], { c: g2lin('#e08a1a'), mr: [0.1, 0.2], g: s < 0 ? g2LG.indL : g2LG.indR });
  }
  // ---- מתחת לרכב, ומבפנים: הפס שמעל החלונות ----
  P.quad([-1.2, 0.33, -L / 2 + 0.25], [1.2, 0.33, -L / 2 + 0.25], [1.2, 0.33, L / 2 - 0.2], [-1.2, 0.33, L / 2 - 0.2], flat('#0b0c0d'));
  if (!lv) for (const s of [-1, 1]) hbGrid(B.detail, [0.45, L - 0.35], [2.6, 2.98], (d, y) => [[s * (hbAt(y, 1) - 0.06), y, d - L / 2], [-s, -0.2, 0]], { c: g2lin('#b9bcb8'), mr: [0, 0.9], g: 1 });
}
const X2 = {
  g2bus: { hull: g2busHull },
  g2svc: { car(h) {
    const { B, S, z, level: lv } = h, d = S.k1 + 0.25, y = S.ytop(d) + 0.01;
    // גשר אור כתום
    if (lv) { g8svc(h); B.lights.box(0, y + 0.07, z(d), 1.28, 0.13, 0.2, { c: g2lin('#ff9a10'), mr: [0, 0.1], g: g2LG.aux }); return; }
    B.detail.box(0, y + 0.02, z(d), 1.34, 0.05, 0.24, G2A.black);
    for (const s of [-1, 1]) {
      const a = { c: g2lin('#ff9a10'), mr: [0, 0.1], g: g2LG.aux };
      B.lights.cbox(s * 0.33, y + 0.09, z(d), 0.6, 0.1, 0.2, 0.03, a); h.glows.push({ p: [s * 0.33, y + 0.1, z(d)], n: [0, 1, 0], size: 0.55, g: g2LG.aux, col: '#ffa020', omni: true });
    }
    g8svc(h);
  } },
  g2custom: { car(h) { g8tvan(h); } },
  g2atak: { car(h) {
    const { B, S, sf, level: lv, z, W } = h, FW = [0, 0, -1], bl = lv ? g2f('#0b0c0e') : null, far = lv ? 0.014 : 0;
    h.n0 = B.shell.n; g2tint(h, (d, y, x, y0, nx, d0) => ((lv === 2 ? d0 < 0.7 : d < 0.72) && y > (d < 0.3 ? 1.07 : S.ySh(d) - 0.004) ? g2lin('#0a0b0d') : null)); // מסכה שחורה סביב השמשה
    g2priv(h, lv ? -1 : 1.24);
    if (!lv) for (const sx of [-1, 1]) g2p(B.lights, (u, v) => sf.F(sx * (0.66 + 0.22 * u), 0.72 + 0.14 * v), 5, 2, 0.02, { c: g2lin('#dfe5ea'), mr: [0, 0.2], g: g2LG.head }, FW, (u, v) => [u, v]); // העדשה מעל הבית
    // פגוש: שפה תחתונה כהה, מדף בצבע מעל פתח האוויר, להבים, פנסי ערפל, לוחית בשקע; מגבים ומראות על זרוע
    if (lv < 2) g4band(lv ? B.shell : B.detail, g4line(h, 0.3, lv ? [0, 0.7, 1.0] : [0, 0.4, 0.75, 0.95, 1.03]), 0.25, 0.325, [0.035, 0.055], G4C.plast, { ends: 1 });
    if (!lv) {
      g4band(B.shell, g4line(h, 0.52, [0, 0.4, 0.72]), 0.5, 0.532, [0.045, 0.03], g2paint, { ends: 1, bot: G4C.void });
      for (const y of [0.36, 0.41, 0.46]) g4band(B.detail, g4line(h, y, [0, 0.4, 0.66]), y - 0.007, y + 0.009, [0.03, 0.018], G4C.iron, { ends: 1 });
      g4fog(h, 0.76, 0.9, 0.37, 0.47); g4plate(h, 0.525, 0.045);
      g3wipers(h, (x, k) => sf.F(x, 1.36 + k * 0.22), [[-0.76, -0.1, 0.5], [0.02, 0.7, 0.5]]);
    }
    if (lv === 1) g2p(B.shell, (u, v) => sf.F((u - 0.5) * 1.26, 0.66 + 0.24 * v), 2, 1, 0.03, g2paint, FW); // מרחוק: שפה ישרה למסכה
    g4mirrors(h, 0.26, [[1.74, 0.36, 0.17, 0.1]], [1.87], { door: 1, r: 0.03, x: 0.12, arm: 0.016 });
    // בית שחור לפנסי הבומרנג, מתחת לפנס
    for (const sx of [-1, 1]) g2p(lv ? B.shell : B.detail, (u, v) => { const y = 0.6 + 0.43 * v; return sf.F(sx * W * ((0.265 + 0.043 * v) * (1 - u) + (0.452 + 0.024 * v) * u), y); }, lv ? 2 : 5, lv ? 1 : 3, lv ? 0.006 : 0.0035, lv ? bl : G2A.gloss, FW);
    if (lv) g2far(h, [[-0.88, 0.88, 1.32, 2.48]]);
    else for (const sx of [-1, 1]) for (const d of [2.44, 3.72, 5.0]) g2p(B.detail, (u, v) => sf.S(d + (u - 0.5) * 0.07, 1.26 + 1.02 * v, sx), 1, 2, 0.004, G2A.gloss, [sx, 0, 0]); // עמודים שחורים דקים
    // בסיס השמשה: לוח אחד חלק מהמסכה אל הזכוכית, מעל הקפלים
    {
      const b = 1.34, X = 1.0, A = () => 1.0, rule = (x, v) => { const p = sf.F(x, A(x)), q = sf.F(x, b); return p && q ? p[2] + (q[2] - p[2]) * v : 0; };
      let bulge = 0; for (let x = 0; x <= X; x += X / 6) for (const v of [0.25, 0.5, 0.75]) { const m = sf.F(x, A(x) + (b - A(x)) * v); if (m) bulge = Math.max(bulge, Math.min(0.06, (rule(x, v) - m[2]) / Math.sin(Math.PI * v))); }
      g2p(lv ? B.shell : B.detail, (u, v) => { const x = (u - 0.5) * 2 * X; return [x, A(x) + (b - A(x)) * v, rule(x, v) - bulge * Math.sin(Math.PI * v)]; }, lv ? 4 : 14, lv ? 1 : 3, 0.01 + far, lv ? bl : G2A.gloss, FW);
    }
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
    h.n0 = B.shell.n; g2tint(h, (d, y, x, y0, nx) => (d < S.k0 + 0.3 && (y0 > 0.95 || (y0 > 0.885 && (d < 0.24 || nx < 0.45)) || (d < 0.3 && y > 0.8 && x < 0.5)) ? tone.c : null)); // החזית מעל הפנסים בגוון העליון
    for (let i = 0, P = B.shell._pos; i + 2 < h.n0; i += 3) { // הדלת האחורית מתחת לחלון — בצבע הרכב
      const y = [1, 4, 7].map((k) => P[i * 3 + k]), z0 = Math.min(P[i * 3 + 2], P[i * 3 + 5], P[i * 3 + 8]);
      if (!B.shell._msk[i] && z0 > h.L / 2 - 0.3 && Math.min(...y) < 0.95 && Math.min(...y) > 0.4) for (let j = i; j < i + 3; j++) { B.shell._msk[j] = 1; B.shell._col.set([1, 1, 1], j * 3); }
    }
    g2priv(h, lv ? -1 : 2.33);
    // קו חלוקה ישר בגובה הפנסים: מעליו הגוון העליון, מתחתיו צבע הרכב, וביניהם לוח כהה דק עם פס האור
    g2p(B.shell, (u, v) => sf.F((u - 0.5) * 1.1, 0.88 + 0.09 * v), lv ? 2 : 6, 1, 0.003 + far * 0.6, tone, FW);
    g2p(B.shell, (u, v) => sf.F((u - 0.5) * 1.14, 0.74 + 0.11 * v), lv ? 2 : 6, 1, 0.004 + far * 0.6, g2paint, FW);
    if (lv < 2) { const l = g4line(h, 0.84, lv ? [0, 0.57] : [0, 0.2, 0.4, 0.57]), o = lv ? 0.022 : 0.014; g4band(lv ? B.shell : B.detail, l, 0.842, 0.906, o, lv ? g2f('#0b0c0e') : G2A.gloss, { lip: lv ? 0 : 1 }); g4band(B.lights, l, 0.87, 0.884, o + 0.005 + far, G4DRL, { lip: 0 }); }
    if (lv === 1) g2p(B.shell, (u, v) => { const x = [-0.77, -0.3, 0.3, 0.77][Math.round(u * 3)], y = 0.29 + 0.25 * v, p = sf.F(Math.max(0.3, Math.abs(x)), y); return [x, y, p[2]]; }, 3, 1, 0.022, g2f('#0b0c0e'), FW); // ישר מאחורי הלוחית
    if (!lv) { // פתח האוויר: להבים, שפת כסף תחתונה, פנסי ערפל ולוחית בשקע
      for (const y of [0.33, 0.385, 0.5]) g4band(B.detail, g4line(h, y, [0, 0.4, 0.74]), y - 0.007, y + 0.01, [0.03, 0.018], G4C.iron, { ends: 1 });
      g4band(B.detail, g4line(h, 0.27, [0, 0.4, 0.7]), 0.245, 0.285, [0.02, 0.035], G4C.steel, { ends: 1 });
      g4band(B.shell, g4line(h, 0.575, [0, 0.4, 0.78]), 0.556, 0.59, [0.03, 0.018], g2paint, { ends: 1, bot: G4C.void });
      g4fog(h, 0.6, 0.74, 0.405, 0.485, 0.02); g4plate(h, 0.428, 0.04);
    }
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
const g3l = (a, b, t) => a + (b - a) * t;
const g3m = (c, m = 0, r = 0.5) => ({ c: lin(c), mr: [m, r] }), g3f = (c) => ({ c: lin(c), m: 0 });
const G3P = { c: [1, 1, 1], m: 1 }, G3D = { c: [1, 1, 1], m: 1, ao: 0.55 }, g3FW = [0, 0, -1], g3UP = [0, 1, 0];
const G3M = {
  gloss: g3m('#0b0c0e', 0.05, 0.12), satin: g3m('#17191c', 0.1, 0.36), plast: g3m('#1d1f22', 0, 0.7), void: g3m('#050607', 0, 0.85), chrome: g3m('#dfe4e8', 1, 0.1), mirror: g3m('#a9b8c4', 0.55, 0.06),
  step: g3m('#8d9499', 0.75, 0.42), steel: g3m('#8b9298', 0.75, 0.42), steelD: g3m('#50565c', 0.65, 0.5), hydro: g3m('#d5dade', 0.95, 0.16), navy: g3m('#24303d', 0.2, 0.5), mesh: g3m('#3a3f45', 0.6, 0.45), deck: g3m('#7f868c', 0.35, 0.66), deckL: g3m('#a9afb5', 0.35, 0.62), deckD: g3m('#5b6167', 0.35, 0.68), // רצפות: מתכת עמומה, בלי בוהק בשמש
 
};
const G3L = {
  drl: { c: [1, 1, 1], mr: [0, 0.3], g: LG.head }, head: { c: lin('#7d8894'), mr: [0.4, 0.06], g: LG.head }, tail: { c: lin('#b3141c'), mr: [0.02, 0.26], g: LG.tail }, rev: { c: lin('#ecebea'), mr: [0.2, 0.15], g: LG.rev },
  aux: { c: lin('#e08a1a'), mr: [0, 0.12], g: LG.aux }, work: { c: lin('#e9eef2'), mr: [0, 0.2], g: LG.aux }, plate: { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR }, sign: { c: [1, 1, 1], mr: [0, 0.4], g: 10 },
};
const g3ind = (sx) => ({ c: lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? LG.indL : LG.indR });
// מרובע חופשי על החזית: פינות [x (מ'), y] — תחתון פנימי, תחתון חיצוני, עליון פנימי, עליון חיצוני
const g3F = (h) => h.fr || (h.fr = edgeOf(h.sf.F, -h.S.L / 2));
const g3q = (h, B, sx, c, off, a, nu = 4, nv = 1, uv = null) => patch(B, (u, v) => g3F(h)(sx * g3l(g3l(c[0][0], c[1][0], u), g3l(c[2][0], c[3][0], u), v), g3l(g3l(c[0][1], c[1][1], u), g3l(c[2][1], c[3][1], u), v)), nu, nv, off, a, g3FW, uv);
// פס על כל רוחב החזית, עוטף את הפינות
const g3band = (h, y0, y1, xk, off, a, nu = 16) => patch(h.level ? h.B.shell : h.B.detail, (u, v) => g3F(h)((u - 0.5) * 2 * h.W * xk, g3l(y0, y1, v)), h.level ? 4 / h.level : nu, h.level ? 1 : 2, h.level ? 0.012 : off, a, g3FW);
// מרחוק הפח גס: הפס הכהה בתחתית הפגוש הוא מעטפת משלו, מעט לפני הפח
function g3lip(h, y0, y1, c) {
  const w = h.W / 2, P = [[-1.004, 0.3], [-0.9, 0.08], [-0.7, -0.02], [0.7, -0.02], [0.9, 0.08], [1.004, 0.3]].map(([x, d]) => [x * w, h.z(d)]);
  for (let i = 0; i < 5; i++) { const [a, za] = P[i], [b, zb] = P[i + 1]; h.B.shell.quad([b, y0, zb], [a, y0, za], [a, y1, za], [b, y1, zb], g3f(c)); }
}
// מראות של משאית: זרועות, ראש מלבני, זכוכית, ומראה רחבת זווית מתחתיו. נעות עם הדלת
function g3mirror(h, o) {
  const { S, B, sf, level, dm, z } = h, D = B.detail, d = S.k0 + 0.13, y0 = dm.belt + (o.y || 0.12), mh = o.h || 0.36, mw = o.w || 0.19, w2 = o.low || 0;
  if (level < 2) for (const sx of SIDES) {
    const xb = Math.max(sf.sideX(d + 0.08, y0), 0.5), xm = sx * (xb + (o.arm || 0.16)), zm = z(d) - 0.03, yc = y0 + w2 + mh / 2;
    if (level) { B.shell.box(xm, yc, zm, mw, mh + (w2 ? 0.1 : 0), 0.1, o.paint ? G3P : g3f('#141618')); backQuad(B.shell, zm + 0.04, Math.min(xm, sx * xb), Math.max(xm, sx * xb), yc, yc + 0.05, g3f('#141618')); continue; }
    const from = nowAt(B), arm = o.chrome ? G3M.chrome : G3M.plast, r = o.chrome ? 0.013 : 0.02;
    for (const y of [y0 + 0.02, yc + mh / 2 - 0.05]) D.sweep([[sx * (xb - 0.05), y, zm + 0.15], [sx * (xb + 0.05), y, zm + 0.05], [xm, y, zm + 0.01]], [r, r, r], arm, { seg: 5 });
    (o.paint ? B.shell : D).cbox(xm, yc, zm, mw, mh, 0.1, 0.03, o.paint ? G3P : G3M.gloss);
    const q = (x, y, w, k) => D.quad([xm - w, y - k, zm + 0.054], [xm + w, y - k, zm + 0.054], [xm + w, y + k, zm + 0.054], [xm - w, y + k, zm + 0.054], G3M.mirror);
    q(0, yc, mw / 2 - 0.02, mh / 2 - 0.02);
    if (w2) { D.cbox(xm, y0 + w2 / 2 - 0.015, zm, mw, w2 - 0.03, 0.09, 0.025, G3M.gloss); q(0, y0 + w2 / 2 - 0.015, mw / 2 - 0.02, w2 / 2 - 0.035); }
    B.lights.box(xm + sx * 0.02, yc - mh * 0.28, zm - 0.052, mw * 0.6, 0.025, 0.01, g3ind(sx));
    markDoor(B, from, sx < 0 ? 1 : 2);
  }
}
// הצד התחתון של הקבינה: מדרגה שקועה לפני הגלגל ושפת קשת כהה
function g3sill(h, o = {}) {
  const { S, B, sf, level, z } = h, D = B.detail, a = o.a || 0.3, b = S.dA - S.ra - 0.05, y0 = S.gc + 0.1, y1 = o.y1 || S.r * 2 - 0.1;
  for (const sx of SIDES) {
    if (b - a > 0.16 && level < 2) {
      patch(level ? B.shell : D, (u, v) => sf.S(g3l(a, b, u), g3l(y0, y1, v), sx), level ? 1 : 4, level ? 1 : 3, level ? 0.012 : 0.005, level ? g3f('#08090a') : G3M.void, [sx, 0, 0]);
      if (!level) for (const y of o.steps || [y0 + 0.05, y0 + 0.3]) D.cbox(sx * (sf.sideX((a + b) / 2, y) - 0.02), y, z((a + b) / 2), 0.09, 0.04, b - a - 0.03, 0.01, G3M.step);
    }
    if (level) continue;
    const w = o.lip || 0.05;
    patch(D, (u, v) => { const t = g3l(-0.08, Math.PI + 0.08, u), R = S.ra - 0.035 + v * w, d = S.dA - Math.cos(t) * R, y = Math.max(S.gc + 0.05, S.r + Math.sin(t) * R), x = sf.sideX(Math.max(0.05, Math.min(S.L - 0.03, S.dA - Math.cos(t) * (S.ra + 0.05))), Math.max(S.gc + 0.1, S.r + Math.sin(t) * (S.ra + 0.05))); return [sx * (x + (v < 0.5 ? 0.016 : 0.008)), y, z(d)]; }, 14, 1, 0, o.lipA || G3M.plast, [sx, 0, 0]);
  }
}
// סמל טורבו מהאטלס על מלבן ישר (u0..u1 — חלק ממנו: כל דלת נושאת את החצי שלה)
const g3sign = (B, name, at, n, u0 = 0, u1 = 1, flip = false) => patch(B.lights, (u, v) => at(g3l(u0, u1, u), v), 1, 1, 0.003, G3L.sign, n, (u, v) => { const k = g3l(u0, u1, u); return decalUV(name, flip ? 1 - k : k, v); });
// סמל על דלת הקבינה, נחתך וזז איתה — [d, y, רוחב]
function g3door(h, [d, y, w]) { const { B, sf, level } = h; if (level > 1) return; for (const sx of SIDES) patch(B.lights, (u, v) => sf.S(d + (u - 0.5) * w, y + v * w * 0.5, sx), level ? 1 : 5, level ? 1 : 2, level ? 0.014 : 0.005, G3L.sign, [sx, 0, 0], (u, v) => decalUV('turbo', sx > 0 ? 1 - u : u, v)); }
// פנסים אחוריים + לוחית. kind: 'strip' — פס אופקי ארוך · 'round' — עגולים · 'stack' — ערימה אנכית
function g3tail(h, kind, y, ze, o = {}) {
  const { B, glows, W, level } = h, D = B.detail;
  for (const sx of SIDES) {
    const x = sx * (o.x || W * 0.39);
    glows.push({ p: [x, y, ze + 0.06], n: [0, 0, 1], size: 0.5, g: LG.tail, col: LIGHT_COLORS[1] });
    if (level > 1) { const a = kind === 'stack' ? 0.06 : 0.15, b = kind === 'stack' ? 0.16 : 0.05; backQuad(B.lights, ze + 0.02, x - a, x + a, y - b, y + b, G3L.tail); continue; }
    if (level) { B.lights.box(x, y, ze + 0.02, kind === 'stack' ? 0.12 : 0.3, kind === 'stack' ? 0.32 : 0.1, 0.03, G3L.tail); continue; }
    if (kind === 'round') {
      D.cbox(x, y, ze, 0.42, 0.17, 0.05, 0.02, G3M.plast);
      for (const [k, a] of [[0.13, G3L.tail], [0, g3ind(sx)], [-0.13, G3L.rev]]) { D.cyl(x + sx * k, y, ze + 0.028, 0.062, 0.062, 0.02, 'z', G3M.chrome, 10); B.lights.cyl(x + sx * k, y, ze + 0.036, 0.052, 0.046, 0.022, 'z', a, 10); }
    } else if (kind === 'stack') {
      D.cbox(x, y, ze, 0.15, 0.42, 0.05, 0.02, G3M.gloss);
      for (const [k, q, a] of [[0.11, 0.17, G3L.tail], [-0.03, 0.08, g3ind(sx)], [-0.13, 0.08, G3L.rev]]) B.lights.box(x, y + k, ze + 0.028, 0.115, q, 0.02, a);
    } else {
      D.cbox(x, y, ze, 0.44, 0.12, 0.05, 0.015, G3M.gloss);
      for (const [k, q, a] of [[0.1, 0.2, G3L.tail], [-0.055, 0.09, g3ind(sx)], [-0.155, 0.09, G3L.rev]]) B.lights.box(x + sx * k, y, ze + 0.028, q - 0.01, 0.075, 0.02, a);
    }
  }
  if (level > 1) return;
  const [py, pz] = o.plate || [y - 0.01, ze]; if (!level) D.cbox(0, py, pz, 0.57, 0.16, 0.03, 0.008, G3M.satin);
  B.lights.box(0, py, pz + 0.016, 0.52, 0.11, 0.01, G3L.plate);
}
// גשר אורות כתום
function g3beam(h, y, zc, w, o = {}) {
  const { B, glows, level } = h, a = G3L.aux, D = B.detail, hh = o.h || 0.085;
  for (const sx of SIDES) glows.push({ p: [sx * w * 0.36, y + 0.02, zc], n: [0, 1, 0], size: 0.55, g: LG.aux, col: '#ffa020', omni: true });
  if (level) { for (const sx of SIDES) B.lights.box(sx * w * 0.36, y, zc, w * 0.26, hh, o.d || 0.2, a); if (level === 1) B.shell.box(0, y - hh * 0.3, zc, w, hh * 0.5, 0.16, g3f('#15171a')); return; }
  D.cbox(0, y - hh * 0.35, zc, w, hh * 0.55, o.d || 0.22, 0.02, G3M.gloss);
  if (o.dome) for (const sx of SIDES) { D.cyl(sx * w * 0.42, y - 0.01, zc, 0.085, 0.08, 0.03, 'y', G3M.chrome, 12); B.lights.cyl(sx * w * 0.42, y + hh * 0.75, zc, 0.075, 0.05, hh * 1.4, 'y', a, 12); }
  const n = o.n || 6, k0 = o.dome ? 0.66 : 0.98; for (let k = 0; k < n; k++) B.lights.cbox(((k + 0.5) / n - 0.5) * w * k0, y + hh * 0.18, zc, (w * k0) / n - 0.015, hh * 0.62, (o.d || 0.22) - 0.01, 0.018, a);
}
const g3tube = (D, P, r, a, seg = 7) => D.sweep(P, P.map(() => r), a, { seg });
// ארגז כלים מתחת למשטח: גוף, דלת נפרדת, ידית וציר
function g3chest(h, sx, y, z0, z1, ht, a, o = {}) {
  const { B, W, level } = h, x = sx * (W / 2 - 0.2), zc = (z0 + z1) / 2, l = z1 - z0;
  if (level) { if (level === 1) B.shell.box(x, y, zc, 0.38, ht, l, a); return; }
  B.shell.cbox(x, y, zc, 0.38, ht, l, 0.02, a, { bot: a === G3P ? G3D : a });
  B.shell.box(x + sx * 0.194, y, zc, 0.016, ht - 0.06, l - 0.06, o.door || a);
  B.detail.box(x + sx * 0.205, y + ht * 0.12, zc - l * 0.42, 0.014, 0.13, 0.05, G3M.chrome);
  B.detail.cyl(x + sx * 0.2, y - ht / 2 + 0.03, zc, 0.012, 0.012, l - 0.1, 'z', G3M.steelD, 6);
}
// המשטח של הגרר. הגובה (gc + 1.02), הכננת והקצה האחורי — כמו שהיו: עליהם בנויה ההעמסה (index.js · stepTow)
const g3flat = (D, x0, x1, za, zb, y, a) => D.quad([x0, y, za], [x0, y, zb], [x1, y, zb], [x1, y, za], a); // פס שטוח על רצפה: שני משולשים
function g3deck(h, o) {
  const { info, B, W, dm, level } = h, D = B.detail, P = B.shell, p = truckPlan(info), { z0, z1, zr, r } = p, fy = dm.gc + 0.95, zc = (z0 + z1) / 2 + 0.2, len = z1 - z0 - 0.3, za = zc - len / 2, zb = zc + len / 2, zh = z0 + 0.14;
  p.lid = fy - 0.1; Object.assign(h, { p, fy, zh, za, zb });
  if (level) {
    P.box(0, fy, zc, W, 0.12, len, o.beam); P.box(0, fy + 0.065, zc, W * 0.9, 0.012, len - 0.1, g3f(o.deckC));
    P.box(0, dm.gc + 0.45, (z0 + z1) / 2, W * 0.5, 0.24, z1 - z0, g3f('#0d0f11'));
    if (level === 1) for (const sx of SIDES) { P.box(sx * (W / 2 - info.tw / 2 - 0.03), r * 2 + 0.05, zr, info.tw + 0.06, 0.03, r * 1.5, g3f('#0d0f11')); P.box(sx * W * 0.27, fy, z1 + 0.14, W * 0.22, 0.05, 0.3, g3f('#7c8389')); }
    return;
  }
  truckChassis(p, info, B, { guards: false, tanks: o.tanks });
  P.cbox(0, fy - 0.015, zc, W * 0.99, 0.15, len, 0.03, o.beam, { bot: o.beam === G3P ? G3D : o.beam });
  D.box(0, fy + 0.065, zc, W * 0.92, 0.012, len - 0.06, o.deck);
  if (o.planks) for (let k = 0; k < 13; k++) { const x = (k / 12 - 0.5) * W * 0.85; g3flat(D, x - 0.055, x + 0.055, za + 0.05, zb - 0.05, fy + 0.077, k % 2 ? G3M.deckD : G3M.deckL); } // אלומיניום לאורך
  else for (let k = 0, n = Math.floor((len - 0.3) / o.pitch); k <= n; k++) { const zz = za + 0.15 + k * o.pitch; g3flat(D, -W * 0.44, W * 0.44, zz - 0.03, zz + 0.03, fy + 0.077, o.strip || G3M.deckD); }
  for (const sx of SIDES) {
    const x = sx * W * 0.478;
    if (o.rail === 'tube') { g3tube(D, [[x, fy + 0.14, za + 0.05], [x, fy + 0.14, zb - 0.05]], 0.026, o.railA, 6); for (let k = 0; k <= 6; k++) D.box(x, fy + 0.095, g3l(za + 0.08, zb - 0.08, k / 6), 0.035, 0.07, 0.05, G3M.steelD); }
    else D.cbox(x, fy + 0.095, zc, 0.05, 0.08, len - 0.02, 0.015, o.railA);
    const m = o.marks || 6; for (let k = 0; k < m; k++) { const zz = g3l(za + 0.12, zb - 0.5, k / (m - 1)); B.lights.box(sx * (W * 0.495 + 0.004), fy - 0.02, zz, 0.012, 0.035, 0.1, G3L.aux); sideQuad(D, sx * (W * 0.495 + 0.003), zz + 0.14, zz + 0.44, fy - 0.045, fy + 0.0, k % 2 ? TK.redR : TK.whiteR); }
  }
  // הכננת, הכבל והוו
  const wy = fy + 0.22, wz = zh + 0.2;
  D.cyl(0, wy, wz, 0.1, 0.1, 0.42, 'x', TK.aluD, 14); for (const sx of SIDES) D.cyl(sx * 0.22, wy, wz, 0.16, 0.16, 0.03, 'x', TK.frame, 14);
  D.cbox(0.38, wy - 0.02, wz, 0.24, 0.2, 0.22, 0.03, o.winch || TK.yellow);
  D.sweep([[0, fy + 0.3, zh + 0.24], [0, fy + 0.13, zh + 1.1], [0, fy + 0.11, zh + 1.4]], [0.01, 0.01, 0.01], TK.frameD, { seg: 5 }); D.cbox(0, fy + 0.11, zh + 1.45, 0.08, 0.05, 0.14, 0.015, TK.yellow);
  // רמפות מקופלות בקצה, וו גרירה וזרוע הרמה
  for (const sx of SIDES) { D.cbox(sx * W * 0.27, fy + 0.02, z1 + 0.16, W * 0.22, 0.05, 0.34, 0.012, TK.slatD, { rx: 0.28 }); for (let k = 0; k < 3; k++) D.box(sx * W * 0.27, fy + 0.078 - k * 0.028, z1 + 0.07 + k * 0.095, W * 0.2, 0.014, 0.025, TK.slat, 0, 0.28); }
  D.cbox(0, dm.gc + 0.47, z1 + 0.12, 0.16, 0.16, 0.4, 0.02, TK.frame);
  D.cbox(0, dm.gc + 0.42, z1 + 0.33, 1.2, 0.09, 0.11, 0.02, o.bar || TK.yellow);
}
// רשת של מגן ראש בין שני גבהים
function g3grid(D, W, y0, y1, zz, nx, ny, a) {
  const bar = (xa, xb, ya, yb) => { backQuad(D, zz + 0.006, xa, xb, ya, yb, a); D.quad([xb, ya, zz - 0.006], [xa, ya, zz - 0.006], [xa, yb, zz - 0.006], [xb, yb, zz - 0.006], a); };
  for (let k = 1; k < nx; k++) { const x = (k / nx - 0.5) * W; bar(x - 0.009, x + 0.009, y0, y1); } for (let k = 1; k < ny; k++) { const y = g3l(y0, y1, k / ny); bar(-W / 2, W / 2, y - 0.009, y + 0.009); }
}
// הקבינה החשמלית: פס שחור לכל הרוחב ובתוכו פנס דק, ופסי אור יום בצורת סוגריים
function g3elecCab(h) {
  const { B, W, level, info } = h, LP = info.ds.lamp, yb = LP.ht - LP.hh, t = 0.022, L = B.lights, o = level ? 0.03 : 0.012, x1 = W * 0.466, x0 = LP.hx0 - 0.02;
  if (level < 2) g3band(h, yb - 0.075, LP.ht + 0.065, 0.474, 0.0035, level ? g3f('#0b0c0e') : G3M.gloss);
  if (level) g3lip(h, h.S.gc + 0.05, info.ds.bands[0][1], '#1a1c1f'); else g3band(h, h.S.gc + 0.075, info.ds.bands[0][1], 0.474, 0.003, G3M.plast, 14); // תחתית הפגוש כהה, המשך של הצד
  for (const sx of SIDES) {
    g3q(h, L, sx, [[x0, LP.ht + 0.022], [x1, LP.ht + 0.022], [x0, LP.ht + 0.022 + t], [x1, LP.ht + 0.022 + t]], o, G3L.drl, level ? 1 : 4);
    if (level < 2) g3q(h, L, sx, [[x0 + 0.2, yb - 0.05], [x1, yb - 0.05], [x0 + 0.2, yb - 0.05 + t], [x1, yb - 0.05 + t]], o, G3L.drl, level ? 1 : 4);
  }
}
// חזית "חיוך": שתי קומות של פסי אור אלכסוניים, ופתחי אוויר זקופים בפינות
function g3smile(h, one = 0, noCor = 0) { // one — הגרסה הפשוטה: פגוש שחור ומסכה שטוחה
  const { B, W, level, info, S } = h, LP = info.ds.lamp, yt = LP.ht, yb = yt - LP.hh, x0 = LP.hx0, x1 = W * 0.465, L = B.lights, o = level ? 0.03 : 0.0125, t = 0.022;
  if (one) { if (level) g3lip(h, S.gc + 0.05, S.gc + 0.32, '#1b1d20'); else g3band(h, S.gc + 0.075, yb - 0.075, 0.474, 0.003, G3M.plast, 14); }
  for (const sx of SIDES) {
    if (!one) g3q(h, L, sx, [[x0 - 0.02, yt - 0.1], [x1, yt + 0.045], [x0 - 0.02, yt - 0.1 + t], [x1, yt + 0.045 + t]], o, G3L.drl, level ? 1 : 5);
    if (one && !level) { const p = g3F(h)(sx * W * 0.37, S.gc + 0.2); L.cyl(p[0], p[1], p[2] - 0.02, 0.05, 0.05, 0.02, 'z', G3L.head, 12); B.detail.cyl(p[0], p[1], p[2] - 0.012, 0.066, 0.066, 0.02, 'z', G3M.gloss, 12); }
    if (level || one || noCor) continue;
    g3q(h, B.detail, sx, [[W * 0.405, S.gc + 0.13], [W * 0.468, S.gc + 0.13], [W * 0.405, yb - 0.09], [W * 0.468, yb - 0.02]], 0.004, G3M.gloss, 3, 3); g3q(h, L, sx, [[W * 0.42, S.gc + 0.3], [W * 0.456, S.gc + 0.31], [W * 0.42, S.gc + 0.36], [W * 0.456, S.gc + 0.37]], 0.01, G3L.head, 1, 1);
  }
}
const g3guard = (h, p, ba, bb, a) => { for (const sx of SIDES) h.B.detail.cbox(sx * h.W * 0.33, h.dm.gc + 0.36, (ba + bb) / 2, 0.52, 0.42, bb - ba, 0.05, a); }; // בתי הסוללה שבין הגלגלים
// ---- עזרים של tow (גרר על שלדת ואן) ----
const G3T = { bump: g3m('#4b5056', 0, 0.62), bumpD: g3m('#2b2e32', 0, 0.68), clad: g3m('#25282c', 0, 0.7), alu: g3m('#aeb5bb', 0.6, 0.4), aluD: g3m('#7a8188', 0.6, 0.48), skirt: g3m('#343b44', 0.15, 0.5) };
// גוף לרוחב: מצולע קמור [z, y] (בכיוון קבוע) שנמשך מ-x0 ל-x1. skip — צלעות שלא נבנות
function g3prism(P, x0, x1, V, a, o = {}) {
  const n = V.length, cz = V.reduce((s, q) => s + q[0], 0) / n, cy = V.reduce((s, q) => s + q[1], 0) / n;
  const tri = (p, q, r, m, k) => { const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], d = (u[1] * v[2] - u[2] * v[1]) * k[0] + (u[2] * v[0] - u[0] * v[2]) * k[1] + (u[0] * v[1] - u[1] * v[0]) * k[2]; if (d > 0) P.tri(p, q, r, m); else P.tri(p, r, q, m); };
  for (const [x, s] of [[x0, -1], [x1, 1]]) for (let i = 1; i < n - 1; i++) tri([x, V[0][1], V[0][0]], [x, V[i][1], V[i][0]], [x, V[i + 1][1], V[i + 1][0]], a, [s, 0, 0]);
  for (let i = 0; i < n; i++) {
    if ((o.skip || []).includes(i)) continue;
    const p = V[i], q = V[(i + 1) % n]; let k = [0, q[0] - p[0], p[1] - q[1]]; if (k[1] * ((p[1] + q[1]) / 2 - cy) + k[2] * ((p[0] + q[0]) / 2 - cz) < 0) k = k.map((e) => -e);
    const m = k[1] < -0.5 * Math.abs(k[2]) ? o.bot || a : a; tri([x0, p[1], p[0]], [x1, p[1], p[0]], [x1, q[1], q[0]], m, k); tri([x0, p[1], p[0]], [x1, q[1], q[0]], [x0, q[1], q[0]], m, k);
  }
}
// פנס ראשי של tow: שפה כהה שבולטת מהפח, מדרון פנימה אל העדשה (שמציירת את העומק לפי ה-UV), ומעליה כיסוי שקוף
function g3lamp(h, HP = g3plan(h.S, h.info, h.sf).head, ind = [0.6, 0.93, 0.07, 0.17], up = 0.026, q = 6) { // ind — מקום האיתות בתוך הפנס (חלקים); up — כמה השפה בולטת
  const { B, glows, level } = h, F = g3F(h);
  for (const sx of SIDES) {
    const at = (e) => (u, v) => F(sx * g3l(HP.x0 - e, HP.x1 + e, u), g3shape(HP, u, v) + (v - 0.5) * 2 * e);
    if (level) { patch(B.lights, at(0), level === 1 ? 3 : 1, 1, level === 1 ? 0.03 : 0.05, HP.amber ? g3ind(sx) : G3L.head, g3FW, (u, v) => [u, v]); continue; }
    patch(B.lights, at(0), q > 3 ? 10 : 4, q > 3 ? 3 : 2, 0.007, G3L.head, g3FW, (u, v) => [u, v]); patch(B.glass, at(0.004), q > 3 ? 5 : 3, q > 3 ? 2 : 1, 0.021, { t: 0 }, g3FW);
    patch(B.lights, (u, v) => at(0)(g3l(ind[0], ind[1], u), g3l(ind[2], ind[3], v)), 4, 1, 0.012, g3ind(sx), g3FW);
    const O = [...Array.from({ length: q }, (_, i) => [i / q, 0]), [1, 0], [1, 0.5], ...Array.from({ length: q }, (_, i) => [1 - i / q, 1]), [0, 1], [0, 0.5]], R = [[0.024, 0.001], [0.013, up], [0.002, up], [-0.007, 0.007]].map(([e, o]) => O.map(([u, v]) => { const p = at(e)(u, v); return [p[0], p[1], p[2] - o]; })), n = O.length;
    for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, q = [R[k][i], R[k][j], R[k + 1][j], R[k + 1][i]]; B.detail.quad(...(sx < 0 ? q : q.reverse()), k === 2 ? G3M.void : G3M.gloss); }
    if (HP.amber) continue; const p = at(0)(0.5, 0.45); glows.push({ p: [p[0], p[1], p[2] - 0.05], n: g3FW, size: 0.6, g: LG.head, col: LIGHT_COLORS[0] });
  }
}
// שפת הקשת של tow: פלסטיק כהה סביב כל הקשת, רגליים ישרות עד התחתית, ודופן פנימית שמסתירה את קצה הפח
function g3arch(h, w, out, a) {
  const { S, sf, z, level, B } = h, T = level ? B.shell : B.detail, yb = S.gc + 0.03, st = S.r - yb, arc = Math.PI * S.ra, len = arc + 2 * st, m = level ? { c: a.c, m: 0 } : a, K = level ? [0, 1] : [-1, 0, 0.55, 1];
  for (const s of SIDES) {
    const at = (u, R) => { const q = u * len; const Q = R < S.ra ? R - 0.012 : R; if (q < st) return [S.dA - Q, yb + q]; if (q > len - st) return [S.dA + Q, yb + len - q]; const t = ((q - st) / arc) * Math.PI; return [S.dA - Math.cos(t) * R, S.r + Math.sin(t) * R]; };
    const X = (u) => { const [d, y] = at(u, S.ra + w + 0.01); return Math.max(level ? h.W / 2 - 0.02 : 0, sf.sideX(d, Math.max(S.gc + 0.12, y))); };
    for (let k = 0; k < K.length - 1; k++) patch(T, (u, v) => { const e = K[k + v], [d, y] = at(u, e < 0 ? S.ra - 0.022 : e === 0 ? S.ra - 0.012 : S.ra + w * e), x = X(u); return [s * (e < 0 ? x - 0.13 : e === 0 ? x + out - 0.008 : e < 1 ? x + out : x + (level ? 0.025 : 0.002)), y, z(d)]; }, level ? 8 : 18, 1, 0, m, [s, 0, 0]);
  }
}
// פינת חלון מעוגלת: מילוי שחור בין הפינה [d, y] לרבע עיגול ברדיוס r. kd, ky — לאן החלון נמשך מהפינה
const g3fillet = (h, sx, d, y, r, kd, ky) => patch(h.B.shell, (u, v) => { const t = u * Math.PI / 2, q = 0.03 + v * 0.97; return h.sf.S(d + kd * r * (1 - Math.sin(t)) * q, y + ky * r * (1 - Math.cos(t)) * q, sx); }, 3, 1, 0.003, g3f('#0a0b0d'), [sx, 0, 0]);
// מכסה המנוע של tow: לוח אחד חלק משפת הפנסים והגריל עד אדן השמשה (עקומה לכל עמודה, נורמלים רציפים), מעט מעל הלופט; בצדדים תפר כהה
function g3hood(h) {
  const { S, sf, z, level, B } = h, X = 0.925, nu = level ? 8 : 14, nv = level ? 3 : 6, F = g3F(h), yE = (x) => 1.034 + 0.094 * Math.pow(Math.max(0, (Math.abs(x) - 0.58) / (X - 0.58)), 1.25);
  const under = (x, zz) => { let d = zz - z(0), q = null; for (let i = 0; i < 4; i++) { q = sf.T(Math.max(0.02, d), x); d -= q[2] - zz; } return q[1]; };
  const col = (t) => { const x0 = X * Math.sign(t) * Math.pow(Math.abs(t), 0.85), x1 = x0 * 0.985, A = F(x0, yE(x0)), b = sf.T(0.655, x1), c = sf.T(0.55, x1), k = (b[1] - c[1]) / (b[2] - c[2]), zc = A[2] + 0.055; return { A: [x0, A[1], A[2] - 0.006], C: [(x0 + x1) / 2, Math.max(A[1] + 0.03, b[1] - k * (b[2] - zc)), zc], B: [x1, b[1] + 0.004, b[2]] }; };
  const at = (c, v) => { const a = (1 - v) * (1 - v), b = 2 * v * (1 - v), e = v * v; return [0, 1, 2].map((i) => a * c.A[i] + b * c.C[i] + e * c.B[i]); };
  const cols = Array.from({ length: nu + 1 }, (_, i) => col((i / nu) * 2 - 1));
  // כמה הלופט בולט מעל העקומה — ההרמה אחידה לכל עמודה ומוחלקת בין השכנות, כדי שהמשטח יישאר חלק
  const lift = cols.map((c) => { let m = 0; for (let k = 1; k < 12; k++) { const v = k / 12, p = at(c, v); m = Math.max(m, (under(p[0], p[2]) + 0.005 - p[1]) / (2 * v * (1 - v))); } return m; });
  const L2 = lift.map((e, i) => Math.max(e, (lift[Math.max(0, i - 1)] + e + lift[Math.min(nu, i + 1)]) / 3)); cols.forEach((c, i) => { c.C[1] += L2[i]; });
  const f = (u, v) => { const i = Math.min(nu - 1, Math.floor(u * nu + 1e-6)), t = u * nu - i, p = at(cols[i], v), q = at(cols[i + 1], v); return p.map((e, k) => g3l(e, q[k], t)); };
  patch(B.shell, f, nu, nv, 0, G3P, [0, 1, -0.5]);
  if (!level) for (const u0 of [0.045, 0.955]) patch(B.shell, (u, v) => f(u0 + (v - 0.5) * 0.007, 0.06 + u * 0.94), nv, 1, 0.003, g3f('#101113'), [0, 1, -0.5]);
}
// כננת: תוף עם כבל, מנוע, והוו
function g3winch(h) {
  const { top, zh } = h, D = h.B.detail;
  const wy = top + 0.17, wz = zh + 0.2; D.cbox(0, top + 0.03, wz, 0.72, 0.04, 0.3, 0.01, TK.frame);
  D.cyl(0, wy, wz, 0.085, 0.085, 0.38, 'x', G3M.steel, 10); for (let k = 0; k < 3; k++) D.cyl((k - 1) * 0.1, wy, wz, 0.1, 0.1, 0.05, 'x', G3M.steelD, 10); for (const sx of SIDES) D.cyl(sx * 0.2, wy, wz, 0.14, 0.14, 0.025, 'x', TK.frame, 11);
  D.cbox(0.34, wy, wz, 0.22, 0.19, 0.2, 0.03, TK.frame); D.cyl(-0.3, wy, wz, 0.07, 0.07, 0.16, 'x', G3M.steelD, 10);
  D.sweep([[0, wy + 0.09, wz], [0, top + 0.05, zh + 1.0], [0, top + 0.035, zh + 1.36]], [0.011, 0.011, 0.011], G3M.steelD, { seg: 5 }); D.cbox(0, top + 0.05, zh + 1.42, 0.08, 0.05, 0.14, 0.015, TK.yellow);
}
// רמפות מקופלות בקצה המשטח: שתי קורות ושלבים
function g3ramps(h, a = G3T.alu, b = G3T.aluD) {
  const { top, bw: W } = h, z1 = h.p.z1, D = h.B.detail;
  for (const sx of SIDES) { const cx = sx * W * 0.29, zq = z1 + 0.2, yq = top - 0.03; for (const e of SIDES) D.cbox(cx + e * 0.21, yq, zq, 0.035, 0.07, 0.46, 0.01, a, { rx: 0.2 }); for (let k = 0; k < 5; k++) { const t = (k / 4 - 0.5) * 0.4; D.box(cx, yq + 0.012 - t * 0.2, zq + t, 0.4, 0.022, 0.034, k % 2 ? a : b, 0, 0.2); } D.cyl(cx, top - 0.01, z1 + 0.0, 0.022, 0.022, 0.5, 'x', TK.frame, 8); }
}
// משטח חילוץ נמוך שמתחדד אל הזנב. own(h) — במקום החצאית, מגן הראש והזנב של tow; gap — כמה הוא מתחיל אחרי הקבינה
function g3bed(h, o = {}) {
  const { info, B, dm, level } = h, X = o.own, W = h.W + 0.08, D = B.detail, P = B.shell, p = truckPlan(info), { z0, z1, zr, r } = p, fy = dm.gc + 0.95, za = z0 + (o.gap || 0.05), zb = z1 - 0.02, zh = z0 + 0.14, x1 = W / 2, zk = zb - (o.taper || 1.5), top = fy + 0.055, prof = [[za, top], [zb, top], [zb, top - 0.085], [zk, fy - 0.13], [za, fy - 0.13]];
  p.lid = fy - 0.14;
  g3prism(P, -x1, x1, prof, G3P, { bot: G3D, skip: level ? [0] : [] });
  Object.assign(h, { p, fy, za, zb, zh, x1, top, bw: W });
  const sa = z0 + 0.08, sb = zr - r - 0.17, ya = 0.5, yb = fy - 0.15, zm = (sa + sb) / 2;
  if (level) {
    const K = g3f('#15171a'), al = g3f('#9aa1a7'), dull = (c, ao) => ({ ...g3f(c), ao });
    P.quad([-x1, top + 0.012, za], [-x1, top + 0.012, zb], [x1, top + 0.012, zb], [x1, top + 0.012, za], dull(o.far || '#a4aab0', o.far ? 0.1 : 0.22)); // ao נמוך: הצבע מרחוק נושא את הלכה של הרכב, והרצפה לא אמורה להבריק
    if (level === 1) { for (const sx of SIDES) g3flat(P, sx * 0.72 - 0.18, sx * 0.72 + 0.18, za + 0.75, zb - 0.06, top + 0.022, dull('#5d636a', 0.22)); for (let k = 0; k < 8; k++) { const zz = g3l(za + 0.3, zb - 0.2, k / 7); g3flat(P, -0.52, 0.52, zz - 0.03, zz + 0.03, top + 0.022, dull(o.farR || '#8b9197', 0.22)); } }
    P.box(0, dm.gc + 0.45, (z0 + z1) / 2, W * 0.5, 0.24, z1 - z0, dull('#0d0f11', 0.15)); if (X) { if (level === 1) for (const sx of SIDES) P.box(sx * (x1 - 0.02), top + 0.04, (za + zb) / 2, 0.05, 0.07, zb - za, K); X(h); return true; }
    P.box(0, fy + 0.3, zh, W * 0.92, 0.46, 0.06, G3P);
    for (const sx of SIDES) { P.box(sx * (x1 - 0.06), (ya + yb) / 2, zm, 0.08, yb - ya, sb - sa, g3f('#343b44')); if (level === 1) { P.box(sx * (x1 - 0.02), top + 0.04, (za + zb) / 2, 0.05, 0.07, zb - za, al); P.box(sx * (x1 - 0.02), (ya + yb) / 2, zm + 0.1, 0.03, yb - ya - 0.1, 0.7, al); P.box(sx * (x1 - 0.26), r * 2 + 0.06, zr, 0.5, 0.04, r * 1.7, K); P.box(sx * W * 0.44, fy + 0.5, zh, 0.06, 0.9, 0.06, K); P.box(sx * W * 0.27, fy, z1 + 0.16, 0.44, 0.05, 0.36, al); } }
    if (level === 1) { P.box(0, fy + 0.93, zh, W * 0.9, 0.06, 0.06, K); P.box(0, 0.42, z1 + 0.2, W * 0.8, 0.09, 0.05, g3f('#7a8188')); backQuad(P, z1 + 0.012, -W * 0.44, W * 0.44, 0.45, 0.54, g3f('#c9423a')); }
    g3tail(h, 'round', dm.gc + 0.62, z1); return true;
  }
  truckChassis(p, info, B, { guards: false, tanks: !!X });
  // רצפה: לוח מצולע, שני נתיבי גלגלים, ופרופיל אלומיניום לאורך השפה
  const len = zb - za, zc = (za + zb) / 2;
  D.box(0, top + 0.004, zc, W - 0.13, 0.012, len - 0.03, o.floor || G3M.deck);
  for (let k = 0, n = 15; k < n; k++) { const zz = g3l(za + 0.12, zb - 0.1, k / (n - 1)); g3flat(D, -W * 0.46, W * 0.46, zz - 0.022, zz + 0.022, top + 0.0135, o.rib || G3M.deckL); g3flat(D, -W * 0.46, W * 0.46, zz + 0.022, zz + 0.04, top + 0.0135, G3M.deckD); }
  for (const sx of SIDES) {
    const xo = sx * (x1 + 0.004);
    g3flat(D, sx * 0.72 - 0.18, sx * 0.72 + 0.18, za + 0.75, zb - 0.06, top + 0.017, G3M.deckD);
    D.cbox(sx * (x1 - 0.03), top + 0.03, zc, 0.07, 0.09, len, 0.014, o.rail || G3T.alu); D.box(sx * (x1 + 0.002), top - 0.03, zc, 0.01, 0.022, len - 0.02, o.rail || G3T.aluD);
    for (let k = 0; k < (X ? 0 : 6); k++) { const zz = g3l(za + 0.3, zk + 0.1, k / 5); D.cbox(xo, fy - 0.045, zz, 0.018, 0.09, 0.1, 0.006, G3T.alu); sideQuad(D, sx * (x1 + 0.0145), zz - 0.03, zz + 0.03, fy - 0.075, fy - 0.015, G3M.void); if (k < 5) sideQuad(D, xo, zz + 0.2, zz + 0.46, fy - 0.075, fy - 0.03, k % 2 ? TK.whiteR : TK.redR); }
    for (const u of [0.03, 0.36, 0.62, 0.9]) B.lights.box(xo, u > 0.8 ? fy + 0.005 : fy - 0.095, g3l(za, zb, u), 0.02, 0.03, 0.09, G3L.aux);
    if (X) continue;
    // חצאית צד: שלושה פרופילים על עמודים, ארגז כלים באמצע
    const hh = (yb - ya) / 3; for (let k = 0; k < 3; k++) D.cbox(sx * (x1 - 0.05), ya + hh * (k + 0.5), zm, 0.05, hh - 0.012, sb - sa, 0.016, G3T.skirt);
    const bz = zm + 0.12, bw = 0.84, by = (ya + yb) / 2, bh = yb - ya - 0.02;
    D.cbox(sx * (x1 - 0.2), by, bz, 0.39, bh, bw, 0.018, G3T.aluD); D.cbox(sx * (x1 - 0.004), by, bz, 0.02, bh - 0.06, bw - 0.06, 0.007, G3T.alu); D.cbox(sx * (x1 + 0.006), by + bh * 0.18, bz, 0.016, 0.07, 0.14, 0.006, G3M.satin); D.box(sx * (x1 + 0.012), by + bh * 0.18, bz, 0.016, 0.022, 0.1, G3M.chrome);
    for (const q of [-0.3, 0.3]) D.box(sx * (x1 + 0.006), by - bh / 2 + 0.045, bz + q, 0.016, 0.05, 0.09, G3M.steelD);
    // בוכנות: הטיה (מאחורי הגלגל) והזזה
    const xc = sx * 0.62; g3tube(D, [[xc, 0.66, zr + 0.6], [xc, 0.84, zr + 0.98]], 0.055, G3M.gloss, 7); g3tube(D, [[xc, 0.84, zr + 0.98], [xc, 1.03, zr + 1.38]], 0.03, G3M.hydro, 6); D.cbox(xc, 1.03, zr + 1.4, 0.13, 0.12, 0.14, 0.015, G3M.steelD); D.cbox(xc, 0.65, zr + 0.58, 0.13, 0.12, 0.12, 0.015, G3M.steelD);
  }
  g3winch(h);
  if (X) { X(h); return true; }
  // מגן ראש: לוח נמוך, מעליו מסגרת צינורות ופנסי עבודה
  const y1 = fy + 0.92, x = W * 0.45; P.cbox(0, top + 0.24, zh, W * 0.94, 0.46, 0.05, 0.016, G3P, { bot: G3D }); for (let k = 0; k < 8; k++) backQuad(D, zh + 0.0275, (k / 8 - 0.5) * W * 0.84, ((k + 1) / 8 - 0.5) * W * 0.84, top + 0.37, top + 0.43, k % 2 ? TK.whiteR : TK.redR);
  g3tube(D, [[-x, top, zh], [-x, y1 - 0.12, zh], [-x + 0.035, y1 - 0.035, zh], [-x + 0.12, y1, zh], [x - 0.12, y1, zh], [x - 0.035, y1 - 0.035, zh], [x, y1 - 0.12, zh], [x, top, zh]], 0.032, TK.frame, 6);
  g3tube(D, [[-x, top + 0.62, zh], [x, top + 0.62, zh]], 0.018, TK.frame, 6);
  for (const sx of SIDES) { g3tube(D, [[sx * x, top + 0.5, zh], [sx * x, top + 0.03, zh + 0.36]], 0.024, TK.frame, 6); D.box(sx * 0.5, y1 - 0.09, zh + 0.02, 0.03, 0.15, 0.03, TK.frame); D.cbox(sx * 0.5, y1 - 0.11, zh + 0.06, 0.17, 0.11, 0.07, 0.014, G3M.gloss); B.lights.box(sx * 0.5, y1 - 0.11, zh + 0.0975, 0.14, 0.08, 0.008, G3L.work); }
  // רמפות מקופלות בקצה: שתי קורות ושלבים
  g3ramps(h);
  // המייצב האחורי: שתי קורות מחוררות ומדרכים ביניהן, תלוי מהשלדה
  for (const sx of SIDES) { D.cbox(sx * 0.4, 0.55, z1 + 0.02, 0.07, 0.34, 0.08, 0.012, TK.frame, { rx: -0.3 }); D.cbox(sx * 0.72, 0.4, z1 + 0.18, 0.09, 0.06, 0.36, 0.01, G3T.aluD); }
  D.cbox(0, 0.4, z1 + 0.36, W * 0.84, 0.1, 0.05, 0.012, G3T.aluD); for (let k = 0; k < 11; k++) backQuad(D, z1 + 0.3865, (k - 5) * 0.16 - 0.03, (k - 5) * 0.16 + 0.03, 0.38, 0.42, G3M.void);
  D.cbox(0, dm.gc + 0.62, z1 - 0.05, W * 0.92, 0.1, 0.06, 0.014, TK.frame);
  g3tail(h, 'round', dm.gc + 0.62, z1, { plate: [dm.gc + 0.44, z1 + 0.02] });
  return true;
}
// אדן השמשה ומגבים: at(x, k) — נקודה על המשטח, k 0 בשורש השמשה ו-1 גבוה יותר עליה. L — [[ציר x, קצה x, k], …]
function g3wipers(h, at, L) {
  for (const [x0, x1, k] of L) {
    const D = h.B.detail, off = (p, e) => [p[0], p[1] + e * 0.5, p[2] - e], a = off(at(x0, 0), 0.012), m = off(at(g3l(x0, x1, 0.52), k * 0.62), 0.03), b0 = off(at(g3l(x0, x1, 0.12), k * 0.62), 0.016), b1 = off(at(x1, k), 0.016), bm = off(at(g3l(x0, x1, 0.56), k * 0.8), 0.018);
    D.cyl(a[0], a[1], a[2], 0.024, 0.02, 0.03, 'z', G3M.satin, 8); g3tube(D, [a, m], 0.009, G3M.satin, 5); g3tube(D, [b0, bm, b1], 0.007, G3M.gloss, 4);
  }
}
// המרכב של turbo_tow על g3bed: שער אורות, ארגזים עומדים, מעקה צינור, מיכל וסנורקל ברווח שמאחורי הקבינה, וארגזי הלוגו
function g3ttowBed(h) {
  const { B, level, p, fy, zh, za, zb, x1, top, bw: W, dm } = h, D = B.detail, P = B.shell, { z0, z1, zr, r } = p, H = dm.H, x = W * 0.44, zg = zh + 0.02, K = g3f('#15171a');
  const w = Math.min(0.72, z1 - 0.6 - zr - r), zl = (zr + r + 0.3 + z1 - 0.2) / 2;
  for (const sx of SIDES) {
    if (level) { P.box(sx * (x1 - 0.24), top + 0.3, zg + 0.11, 0.46, 0.56, 0.28, G3P); if (level === 1) P.box(sx * x, (top + H) / 2, zg, 0.07, H - top - 0.1, 0.07, K); continue; }
    // ארגז עומד ליד הכננת, עם דלת וידית
    P.cbox(sx * (x1 - 0.24), top + 0.3, zg + 0.11, 0.46, 0.56, 0.28, 0.025, G3P, { bot: G3D }); P.box(sx * (x1 - 0.006), top + 0.3, zg + 0.11, 0.014, 0.47, 0.2, G3P); D.box(sx * (x1 + 0.004), top + 0.36, zg + 0.17, 0.014, 0.11, 0.035, G3M.chrome);
    // השער
    D.cbox(sx * x, (top + H) / 2 - 0.02, zg - 0.03, 0.08, H - top - 0.1, 0.07, 0.018, TK.frame);
    g3tube(D, [[sx * x, H - 0.26, zg], [sx * x, top + 0.58, zg + 0.34]], 0.022, TK.frame, 6);
    const u = sx * 0.6; D.cbox(u, H - 0.27, zg + 0.04, 0.2, 0.12, 0.09, 0.015, G3M.gloss); B.lights.box(u, H - 0.27, zg + 0.087, 0.17, 0.09, 0.008, G3L.work);
  }
  if (level) { P.box(0, H - 0.14, zg, W * 0.92, 0.07, 0.08, K); if (level === 2) for (const sx of SIDES) P.box(sx * x, (top + H) / 2, zg, 0.08, H - top - 0.1, 0.08, K); if (level === 1) P.box(0, top + 0.72, zg, W * 0.86, 0.05, 0.05, K); } else {
    D.cbox(0, H - 0.14, zg - 0.03, W * 0.92, 0.07, 0.07, 0.018, TK.frame); D.cbox(0, top + 0.66, zg - 0.03, W * 0.86, 0.05, 0.05, 0.012, TK.frame); g3grid(D, W * 0.86, top + 0.68, H - 0.18, zg - 0.03, 6, 2, G3M.mesh);
  }
  g3beam(h, H - 0.05, zg - 0.03, W * 0.9, { h: 0.1, d: 0.2, n: 5 });
  const ga = z0 + 0.1, gb = zr - r - 0.2, xs = x1 - 0.06;
  for (const sx of SIDES) { // ארגז לוגו מאחורי הגלגל, ופס שחור לאורך הקורה
    g3chest(h, sx, dm.gc + 0.56, zr + r + 0.3, z1 - 0.2, 0.42, G3P);
    if (level < 2) g3sign(B, 'turbo', (u, v) => [sx * (h.W / 2 + 0.003 + (level ? 0.012 : 0.0015)), dm.gc + 0.545 + (v - 0.5) * w * 0.5, zl + (u - 0.5) * w], [sx, 0, 0], 0, 1, sx > 0);
    if (level) { if (level === 1) { P.box(sx * xs, 0.62, (ga + gb) / 2, 0.05, 0.05, gb - ga, g3f('#c9ced3')); P.box(sx * (x1 - 0.3), 0.62, (ga + gb) / 2 - 0.15, 0.4, 0.42, 1.0, g3f(sx < 0 ? '#8b9298' : '#1c1f22')); P.box(sx * (x1 - 0.26), r * 2 + 0.06, zr, 0.5, 0.04, r * 1.7, K); P.box(sx * W * 0.27, fy, z1 + 0.16, 0.44, 0.05, 0.36, g3f('#d9a514')); } continue; }
    sideQuad(D, sx * (x1 + 0.002), za + 0.03, zb - 0.6, fy - 0.125, fy - 0.085, TK.frame);
    // מעקה צד מצינור בהיר, על שני עמודים
    g3tube(D, [[sx * (xs - 0.1), 0.98, ga], [sx * xs, 0.9, ga + 0.02], [sx * xs, 0.64, ga + 0.04], [sx * xs, 0.56, ga + 0.12], [sx * xs, 0.56, gb - 0.12], [sx * xs, 0.64, gb - 0.04], [sx * xs, 0.9, gb - 0.02], [sx * (xs - 0.1), 0.98, gb]], 0.021, G3T.alu, 5); g3tube(D, [[sx * xs, 0.76, ga + 0.03], [sx * xs, 0.76, gb - 0.03]], 0.017, G3T.alu, 5);
    for (let k = 0; k < 7; k++) { const zz = g3l(za + 0.35, zb - 0.75, k / 6); if (k % 2) { sideQuad(D, sx * (x1 + 0.004), zz - 0.14, zz + 0.14, fy - 0.07, fy - 0.02, k % 4 === 1 ? TK.redR : TK.whiteR); } else D.cyl(sx * (x1 + 0.012), fy - 0.045, zz, 0.034, 0.03, 0.022, 'x', G3M.steelD, 8); } // טבעות קשירה וסימון
    // דופן אחורית: פסים אלכסוניים שחורים על הקורה
    for (let k = 0; k < 4; k++) backQuad(D, zb + 0.004, sx * (0.16 + k * 0.23) - 0.04, sx * (0.16 + k * 0.23) + 0.04, top - 0.078, top - 0.008, TK.frame, 0.06);
  }
  if (level) { if (level === 1) backQuad(P, z1 + 0.012, -W * 0.44, W * 0.44, 0.45, 0.54, g3f('#c9423a')); g3tail(h, 'stack', dm.gc + 0.62, z1, { x: W * 0.42 }); return; }
  // ברווח שמאחורי הקבינה: כונס אוויר גבוה משמאל, צינור פליטה מימין
  const zc = z0 + 0.015; g3tube(D, [[-0.86, 0.8, zc], [-0.86, 1.72, zc], [-0.86, 1.8, zc - 0.005]], 0.055, G3M.satin, 8); D.cbox(-0.86, 1.86, zc, 0.17, 0.16, 0.11, 0.03, G3M.plast); for (const y of [0.95, 1.5]) D.cyl(-0.86, y, zc, 0.062, 0.062, 0.03, 'y', G3M.steelD, 8);
  g3tube(D, [[0.55, 0.55, z0 + 0.5], [0.8, 0.5, z0 + 0.62], [1.0, 0.45, z0 + 0.7]], 0.04, G3M.steelD, 7);
  // זרוע הרמה מקופלת: קורה מרכזית, צלב עם שתי כפות
  D.cbox(0, dm.gc + 0.36, z1 + 0.14, 0.15, 0.15, 0.44, 0.02, TK.frame); D.cbox(0, dm.gc + 0.36, z1 + 0.36, 1.1, 0.1, 0.11, 0.02, TK.yellow); for (const sx of SIDES) D.cbox(sx * 0.5, dm.gc + 0.36, z1 + 0.42, 0.14, 0.12, 0.16, 0.02, TK.frame);
  D.cbox(0, dm.gc + 0.62, z1 - 0.05, W * 0.92, 0.1, 0.06, 0.014, TK.frame);
  g3ramps(h, TK.yellow, G3T.aluD);
  g3tail(h, 'stack', dm.gc + 0.62, z1, { x: W * 0.42, plate: [dm.gc + 0.62, z1 + 0.02] });
}
const X3 = {
  // ---- lighttruck: קבינה חשמלית, ארגז עם דפנות נפתחות ----
  g3elec: {
    cab(h) { g3elecCab(h); g3mirror(h, { h: 0.4, w: 0.17, arm: 0.13, y: 0.08 }); g3sill(h); g8light(h); },
    back(h) {
      const { info, B, W, dm, level } = h, D = B.detail, P = B.shell, p = truckPlan(info), { z0, z1 } = p, len = z1 - z0, zm = (z0 + z1) / 2, fy = dm.gc + 0.98, sh = 0.42, zg = z0 + 0.03;
      const crates = [[-0.5, 0.62, 0.72, 0.5, 0.8, '#8a6a45'], [0.42, 0.7, 0.8, 0.62, 0.95, '#a98758'], [0.4, 1.85, 0.7, 0.4, 0.7, '#3f6fa8']];
      if (level) {
        P.box(0, dm.gc + 0.45, zm, W * 0.5, 0.24, len, g3f('#0d0f11'));
        if (level > 1) { P.box(0, fy + sh / 2 - 0.05, zm, W, sh + 0.1, len, g3f('#c9cfd4')); const y = fy + sh + 0.02, k = W / 2 - 0.05; P.quad([-k, y, z0 + 0.05], [-k, y, z1 - 0.06], [k, y, z1 - 0.06], [k, y, z0 + 0.05], g3f('#54595e')); P.box(0, fy + 0.8, zg, W * 0.96, 0.96, 0.05, g3f('#4a4f54')); g3tail(h, 'strip', dm.gc + 0.72, z1); return true; }
        P.box(0, fy - 0.05, zm, W, 0.12, len, g3f('#6d747a')); for (const sx of SIDES) P.box(sx * (W / 2 - 0.015), fy + sh / 2, zm, 0.04, sh, len, g3f('#c9cfd4'));
        P.box(0, fy + sh / 2, z1 - 0.015, W, sh, 0.04, g3f('#c9cfd4')); P.box(0, fy + 0.5, zg, W * 0.96, 1.0, 0.05, g3f('#b9c0c6'));
        if (level === 1) { P.box(0, fy + 1.29, zg, W * 0.96, 0.05, 0.05, g3f('#15171a')); for (const sx of SIDES) { P.box(sx * W * 0.47, fy + 1.15, zg, 0.05, 0.32, 0.05, g3f('#15171a')); for (const k of [0, 0.5, 1]) P.box(sx * (W / 2 + 0.006), fy + 0.2, g3l(z0 + 0.05, z1 - 0.05, k), 0.05, sh + 0.06, 0.08, g3f('#22252a')); P.box(sx * (W / 2 - info.tw / 2 - 0.03), p.r * 2 + 0.05, info.zR, info.tw + 0.06, 0.03, p.r * 1.5, g3f('#0d0f11')); P.box(sx * (W / 2 - 0.05), dm.gc + 0.33, z0 + 1.2, 0.03, 0.26, 1.9, g3f('#9aa1a7')); } for (const [x, dd, a, b, c, col] of crates) P.box(x, fy + b / 2, z0 + dd, a, b, c, g3f(col)); }
        g3tail(h, 'strip', dm.gc + 0.72, z1); return true;
      }
      p.lid = fy - 0.13 - 0.05; truckChassis(p, info, B, { guards: false, tanks: false });
      const ba = z0 + 0.2, bb = p.zr - p.r - 0.3; g3guard(h, p, ba, bb, G3M.satin);
      for (const sx of SIDES) for (const y of [0.24, 0.42]) D.cbox(sx * (W / 2 - 0.03), dm.gc + y, (ba + bb) / 2, 0.028, 0.08, bb - ba + 0.1, 0.01, TK.alu);
      D.cbox(0, fy - 0.07, zm, W * 0.99, 0.13, len, 0.02, TK.aluD, { bot: TK.frame });
      for (let k = 0; k < 9; k++) D.box(((k + 0.5) / 9 - 0.5) * W * 0.95, fy, zm, (W * 0.95) / 9 - 0.012, 0.026, len - 0.08, k % 2 ? G3M.deckL : G3M.deck);
      for (const sx of SIDES) { // כל דופן — שני לוחות נפתחים, עם צירים למטה וסגרים למעלה
        const x = sx * (W / 2 - 0.012), mid = zm;
        for (const [a, b] of [[z0 + 0.07, mid - 0.045], [mid + 0.045, z1 - 0.07]]) {
          D.cbox(x, fy + sh / 2, (a + b) / 2, 0.034, sh, b - a, 0.012, TK.alu, { bot: TK.aluD });
          for (const y of [0.1, 0.21, 0.32]) D.box(sx * (W / 2 + 0.0055), fy + y, (a + b) / 2, 0.006, 0.014, b - a - 0.05, TK.aluD);
          for (const t of [0.15, 0.5, 0.85]) D.cyl(sx * (W / 2 + 0.008), fy, g3l(a, b, t), 0.022, 0.022, 0.13, 'z', TK.frame, 7);
          for (const zz of [a + 0.06, b - 0.06]) D.cbox(sx * (W / 2 + 0.014), fy + sh - 0.07, zz, 0.022, 0.09, 0.05, 0.006, TK.frame);
        }
        for (const zz of [z0 + 0.035, mid, z1 - 0.035]) D.cbox(sx * (W / 2), fy + sh / 2 - 0.02, zz, 0.06, sh + 0.1, 0.075, 0.012, TK.frame);
        for (let k = 0; k < 4; k++) B.lights.box(sx * (W / 2 + 0.002), fy - 0.075, g3l(z0 + 0.3, z1 - 0.3, k / 3), 0.012, 0.035, 0.1, G3L.aux);
      }
      // הדלת האחורית: לוח נפרד, ציר תחתון ושני סגרים
      const nG = { shell: P.n, detail: D.n, lights: B.lights.n };
      D.cbox(0, fy + sh / 2, z1 - 0.012, W - 0.15, sh, 0.034, 0.012, TK.alu, { bot: TK.aluD });
      for (const y of [0.1, 0.21, 0.32]) D.box(0, fy + y, z1 + 0.0055, W - 0.24, 0.014, 0.006, TK.aluD);
      for (const x of [-0.78, -0.26, 0.26, 0.78]) D.cyl(x, fy, z1 + 0.01, 0.022, 0.022, 0.14, 'x', TK.frame, 7);
      for (const sx of SIDES) D.cbox(sx * (W / 2 - 0.13), fy + sh - 0.07, z1 + 0.014, 0.05, 0.09, 0.022, 0.006, TK.frame);
      onTrunk(B, nG, h.S, info); // הדופן האחורית יורדת
      // מגן ראש: לוח נמוך, רשת בגובה החלון ומעמיד סולמות
      D.cbox(0, fy + 0.3, zg, W * 0.97, 0.62, 0.045, 0.015, TK.alu); g3grid(D, W * 0.92, fy + 0.62, fy + 1.25, zg, 9, 3, G3M.mesh);
      for (const sx of SIDES) D.cbox(sx * W * 0.47, fy + 0.94, zg, 0.055, 0.72, 0.055, 0.015, TK.frame);
      D.cbox(0, fy + 1.285, zg, W * 0.97, 0.055, 0.075, 0.015, TK.frame);
      crates.forEach(([x, dd, a, b, c, col], i) => { const m = g3m(col, 0, 0.8), lo = { ...m, c: m.c.map((q) => q * 0.45) }; D.cbox(x, fy + 0.015 + b / 2, z0 + dd, a, b, c, 0.015, m, { bot: lo }); for (const k of [0.3, 0.72]) D.box(x, fy + 0.015 + b * k, z0 + dd, a + 0.012, 0.04, c + 0.012, { ...m, c: m.c.map((q) => q * 0.6) }); if (i < 2) D.box(x, fy + 0.02 + b / 2, z0 + dd, a + 0.02, b + 0.012, 0.04, TK.yellow); });
      g3tail(h, 'strip', dm.gc + 0.72, z1);
      return true;
    },
  },
  // ---- turbo_light: אותה קבינה עם מסיט רוח, קופסה עם פינות מעוגלות ושתי דלתות אמיתיות ----
  g3box: {
    cab(h) {
      g3elecCab(h); g3mirror(h, { h: 0.4, w: 0.17, arm: 0.13, y: 0.08 }); g3sill(h); g8light(h);
      const { S, B, W, z, level } = h, n = level ? (level === 1 ? 4 : 2) : 7, hw = W * 0.45, a = 0.66, b = S.L - 0.04, y0 = S.H - 0.03, y1 = h.dm.box - 0.05; // מסיט הרוח
      const top = (u) => y0 + (y1 - y0) * (0.04 + 0.96 * Math.sin((u * Math.PI) / 2) ** 0.9), wd = (u) => hw * (0.84 + 0.16 * u);
      patch(B.shell, (u, v) => { const q = (v - 0.5) * 2, k = Math.abs(q), t = Math.max(0, (k - 0.7) / 0.3); return [Math.sign(q) * wd(u) * (k < 0.7 ? (k / 0.7) * 0.9 : 0.9 + 0.1 * Math.sin((t * Math.PI) / 2)), g3l(top(u), y0 - 0.02, t ** 2.2), z(g3l(a, b, u))]; }, n, level ? 6 : 12, 0, G3P, g3UP);
    },
    back(h) {
      const { info, B, W, dm, level } = h, D = B.detail, P = B.shell, p = truckPlan(info), { z0, z1, fb, top } = p, len = z1 - z0, zm = (z0 + z1) / 2, hh = top - fb, yc = (fb + top) / 2, X = W / 2 + 0.02;
      const side = (e) => { const w = Math.min(2.7, len * 0.6), sH = w / 2, zc = zm + 0.15, y0 = yc - sH / 2 + 0.05; for (const sx of SIDES) g3sign(B, 'turbo', (u, v) => [sx * (X + e), y0 + v * sH, zc + (u - 0.5) * w], [sx, 0, 0], 0, 1, sx > 0); };
      const zd = z1 + 0.022, dw = X - 0.07, dy0 = fb + 0.12, dy1 = top - 0.09;
      const rear = (e) => { const w = 1.36, sH = 0.68, y0 = dy1 - 0.2 - sH; for (const sx of SIDES) g3sign(B, 'turboRear', (u, v) => [(u - 0.5) * w, y0 + v * sH, zd + e], [0, 0, 1], sx < 0 ? 0 : 0.508, sx < 0 ? 0.492 : 1); };
      if (level) {
        P.box(0, yc, zm - 0.02, X * 2, hh, len - 0.03, TK.box); P.box(0, dm.gc + 0.45, zm, W * 0.5, 0.24, len, g3f('#0d0f11')); side(0.012); if (level === 1) rear(0.02);
        for (const sx of SIDES) { sideQuad(P, sx * (X + 0.01), z0 + 0.05, z1 - 0.08, fb + 0.03, fb + 0.16, G3P); if (level === 1) { backQuad(P, z1 + 0.012, sx > 0 ? 0.012 : -dw, sx > 0 ? dw : -0.012, dy0, dy1, g3f('#e6e9eb')); P.box(sx * (W / 2 - info.tw / 2 - 0.03), Math.min(p.r * 2 + 0.05, fb - 0.03), info.zR, info.tw + 0.06, 0.03, p.r * 1.5, g3f('#0d0f11')); P.box(sx * (W / 2 - 0.05), dm.gc + 0.36, z0 + 1.25, 0.03, 0.44, 2.0, g3f('#1a1d21')); } }
        g3tail(h, 'strip', fb - 0.1, z1); return true;
      }
      truckChassis(p, info, B, { guards: false, tanks: false });
      const ba = z0 + 0.2, bb = p.zr - p.r - 0.3; g3guard(h, p, ba, bb, G3M.satin); // סוללה, ומגן צד מלא וחלק
      for (const sx of SIDES) { P.cbox(sx * (W / 2 - 0.03), dm.gc + 0.36, (ba + bb) / 2, 0.04, 0.44, bb - ba + 0.3, 0.018, g3f('#1a1d21')); sideQuad(P, sx * (W / 2 - 0.0065), ba - 0.1, bb + 0.1, dm.gc + 0.47, dm.gc + 0.51, G3P); }
      P.cbox(0, yc, zm - 0.03, X * 2, hh, len - 0.06, 0.11, TK.box, { bot: TK.boxLo }); // הגוף: פינות מעוגלות ברדיוס 11 ס"מ
      for (const sx of SIDES) { // פס בצבע הרכב בתחתית, מסילה, ופנסי צד
        sideQuad(P, sx * (X + 0.0035), z0 + 0.12, z1 - 0.2, fb + 0.14, fb + 0.24, G3P); D.cbox(sx * (X - 0.02), fb + 0.045, zm - 0.03, 0.06, 0.09, len - 0.14, 0.012, TK.alu, { bot: TK.aluD });
        for (let k = 0; k < 4; k++) { const zz = g3l(z0 + 0.35, z1 - 0.35, k / 3); B.lights.box(sx * (X + 0.014), fb + 0.045, zz, 0.018, 0.04, 0.1, G3L.aux); h.glows.push({ p: [sx * (X + 0.04), fb + 0.045, zz], n: [sx, 0, 0], size: 0.2, g: LG.aux, col: '#ffa020' }); }
      }
      // המסגרת האחורית השחורה, ובתוכה שתי דלתות: כל אחת קופסה משלה, עם צירים, מוט נעילה וידית
      for (const sx of SIDES) D.cbox(sx * (X - 0.032), yc, z1 - 0.045, 0.076, hh + 0.012, 0.07, 0.02, TK.frame); // מסגרת מארבעה קורות: מאחורי הדלתות — חלל הקופסה
      for (const [a, b] of [[fb - 0.006, dy0 + 0.004], [dy1 - 0.004, top + 0.006]]) D.cbox(0, (a + b) / 2, z1 - 0.045, X * 2 - 0.1, b - a, 0.07, 0.02, TK.frame);
      for (const sx of SIDES) {
        P.cbox(sx * (dw / 2 + 0.004), (dy0 + dy1) / 2, z1 + 0.006, dw - 0.014, dy1 - dy0, 0.032, 0.012, TK.box);
        const xr = sx * 0.77; D.cyl(xr, (dy0 + dy1) / 2, zd + 0.024, 0.014, 0.014, dy1 - dy0 - 0.04, 'y', TK.alu, 7);
        for (const t of [0.04, 0.4, 0.96]) D.cbox(xr, g3l(dy0, dy1, t), zd + 0.016, 0.07, 0.05, 0.035, 0.008, TK.aluD);
        D.cbox(xr - sx * 0.1, g3l(dy0, dy1, 0.3), zd + 0.034, 0.24, 0.034, 0.02, 0.006, TK.frame);
        for (const t of [0.07, 0.36, 0.64, 0.93]) { D.cyl(sx * (dw + 0.012), g3l(dy0, dy1, t), zd + 0.01, 0.02, 0.02, 0.12, 'y', TK.aluD, 7); D.cbox(sx * (dw - 0.07), g3l(dy0, dy1, t), zd + 0.004, 0.16, 0.045, 0.012, 0.004, TK.aluD); }
        B.lights.cbox(sx * (X - 0.13), top - 0.045, z1 - 0.004, 0.14, 0.035, 0.02, 0.006, G3L.tail);
      }
      for (let k = 0; k < 8; k++) backQuad(P, zd + 0.004, g3l(-dw + 0.03, dw - 0.03, k / 8) + 0.005, g3l(-dw + 0.03, dw - 0.03, (k + 1) / 8) - 0.005, dy0 + 0.04, dy0 + 0.11, k % 2 ? g3f('#f2f2ee') : g3f('#d5201f'));
      rear(0.0015); side(0.001);
      g3tail(h, 'strip', fb - 0.1, z1);
      return true;
    },
  },
  // ---- turbo_flatbed: חזית "חיוך" עם פנסים בשתי קומות, משטח אלומיניום ארוך ----
  g3long: {
    cab(h) {
      const { S, B, W, z, level } = h; g3smile(h, 0, 1); if (!level) g8slats(h, [0.79, 0.87, 0.95], (y) => 0.6 + Math.min(0.1, (y - 0.79) * 1.1), 0.018, 0.034, G4C.plast, { edge: G4C.steel }); g3mirror(h, { h: 0.36, w: 0.2, arm: 0.17, y: 0.04, low: 0.17 }); g3sill(h, { lip: 0.06 }); g8light(h, { band: 0, panel: [1.16, 1.455, W * 0.4, 0.06, 3], wipe: 1.55 });
      g3beam(h, S.H + 0.075, z(0.95), W * 0.78, { h: 0.1, d: 0.26, n: 8 }); if (!level) for (const sx of SIDES) B.detail.box(sx * W * 0.3, S.H + 0.015, z(0.95), 0.06, 0.07, 0.12, G3M.satin);
      g3door(h, [0.88, 1.03, 0.82]);
    },
    back(h) {
      g3deck(h, { beam: g3f('#1b1e22'), deck: G3M.deck, deckC: '#9aa1a7', planks: true, rail: 'flat', railA: TK.alu, marks: 9, tanks: false, winch: TK.redR });
      const { B, W, level, p, fy, zh, za, zb, dm } = h, D = B.detail, P = B.shell, { z0, z1, zr, r } = p;
      for (const sx of SIDES) sideQuad(P, sx * (level ? W / 2 + 0.01 : W * 0.495 + 0.0035), za + 0.05, zb - 0.05, fy + 0.012, fy + 0.05, G3P); // פס צהוב לאורך המשטח
      if (level) { P.box(0, fy + 0.33, zh, W * 0.94, 0.5, 0.07, G3P); if (level === 1) { P.box(0, fy + 0.9, zh, W * 0.94, 0.07, 0.07, g3f('#15171a')); for (const sx of SIDES) P.box(sx * W * 0.44, fy + 0.7, zh, 0.07, 0.4, 0.07, g3f('#15171a')); } } else {
        // מגן ראש נמוך עם לוח צהוב ופנסי עבודה
        for (const sx of SIDES) { D.cbox(sx * W * 0.45, fy + 0.48, zh, 0.09, 0.88, 0.1, 0.02, TK.frame); g3tube(D, [[sx * W * 0.45, fy + 0.8, zh], [sx * W * 0.45, fy + 0.06, zh + 0.44]], 0.028, TK.frame); }
        D.cbox(0, fy + 0.92, zh, W * 0.97, 0.08, 0.1, 0.02, TK.frame); P.cbox(0, fy + 0.36, zh, W * 0.84, 0.44, 0.05, 0.015, G3P); g3grid(D, W * 0.86, fy + 0.58, fy + 0.88, zh, 13, 2, G3M.mesh);
        for (const x of [-0.62, 0.62]) { D.cbox(x, fy + 1.0, zh + 0.03, 0.17, 0.11, 0.08, 0.015, G3M.gloss); B.lights.box(x, fy + 1.0, zh + 0.072, 0.14, 0.08, 0.008, G3L.work); }
        // מתחת למשטח: מיכל הידראולי, בוכנות הטיה ומסגרת ההחלקה
        D.cyl(-W * 0.33, dm.gc + 0.4, z0 + 0.85, 0.2, 0.2, 0.95, 'z', G3M.steel, 14); for (const k of [0.5, 1.2]) D.cyl(-W * 0.33, dm.gc + 0.4, z0 + k, 0.206, 0.206, 0.05, 'z', TK.frameD, 14);
        D.cbox(W * 0.34, dm.gc + 0.42, z0 + 0.8, 0.44, 0.4, 0.8, 0.03, TK.frame);
        for (const sx of SIDES) { D.cbox(sx * W * 0.2, fy - 0.17, (z0 + z1) / 2 + 0.3, 0.1, 0.12, z1 - z0 - 0.9, 0.012, G3M.steelD); g3tube(D, [[sx * 0.24, dm.gc + 0.45, zr - r - 0.9], [sx * 0.24, fy - 0.2, zr + 0.2]], 0.05, TK.frame, 8); g3tube(D, [[sx * 0.24, dm.gc + 0.72, zr - r - 0.05], [sx * 0.24, fy - 0.14, zr + 0.5]], 0.03, G3M.hydro, 8); }
      }
      for (const sx of SIDES) {
        g3chest(h, sx, dm.gc + 0.58, zr - r - 1.75, zr - r - 0.25, 0.44, G3P); g3chest(h, sx, dm.gc + 0.62, zr + r + 0.3, zr + r + 1.35, 0.36, g3f('#1b1e22'));
        if (level < 2) { const w = 0.84, zc = zr - r - 1.0; g3sign(B, 'turbo', (u, v) => [sx * (W / 2 - 0.01 + (level ? 0.012 : 0.0145)), dm.gc + 0.385 + v * 0.39, zc + (u - 0.5) * w * 0.93], [sx, 0, 0], 0, 1, sx > 0); }
      }
      g3tail(h, 'strip', dm.gc + 0.72, z1);
      return true;
    },
  },
  // ---- tow: גרר קל על שלדת ואן — מכסה מנוע קצר, פגוש פלסטיק אפור עם פתחים, מראות כפולות; משטח חילוץ שמתחדד אל הזנב ----
  g3tow: {
    cab(h) {
      const { S, B, W, z, level, sf, info } = h, D = B.detail, L = B.lights, P = B.shell;
      g3lamp(h);
      // הפגוש: קורה עליונה שנמשכת עד הקשת, קורה תחתונה, ובאמצע שני שקעים — ללוחית ולכונס
      const T = level ? P : D, C = (a) => (level ? { c: a.c, m: 0 } : a), fo = level ? 0.03 : 0, // מרחוק הלופט גס, והפגוש מעט יותר החוצה
        xs = level ? [0, 0.58, 0.87] : [0, 0.21, 0.44, 0.61, 0.735, 0.84], ds = level ? [0.45] : [0.22, 0.34, 0.45], ln = (y, x0) => g4line(h, y, [x0, ...xs.filter((x) => x > x0 + 0.04)], ds);
      if (level < 2) {
        g4band(T, ln(0.63, 0), 0.575, 0.705, [0.05 + fo, 0.034 + fo], C(G3T.bump), { bot: C(G3M.void), ends: 1 });
        g4band(T, ln(0.5, 0.33), 0.43, 0.575, [0.046 + fo, 0.05 + fo], C(G3T.bump), { ends: 1, lip: level ? 0 : 1 });
        g4band(T, ln(0.36, 0.5), 0.29, 0.43, [0.03 + fo, 0.046 + fo], C(G3T.bump), { ends: 1, lip: level ? 0 : 1 });
        g4band(T, ln(0.27, 0), 0.232, 0.3, [0.02, 0.034], C(G3T.bumpD), { ends: 1 });
      } else g4band(P, ln(0.5, 0), 0.27, 0.7, 0.075, { c: G3T.bump.c, m: 0 }, { lip: 0 });
      if (level) {
        if (level === 1) { g3hood(h); g4front(h, P, -0.5, 0.5, 0.3, 0.42, 0.02, g3f('#08090a'), 2, 1); g3arch(h, 0.06, 0.06, G3T.clad); }
        if (level === 1) for (const sx of SIDES) P.box(sx * (W / 2 + 0.17), 1.62, z(1.42), 0.2, 0.42, 0.13, g3f('#17191c'));
        backQuad(P, z(S.L) + 0.02, -0.62, 0.62, 1.48, 1.96, g3f('#0b0c0e'));
        g3beam(h, S.H + 0.09, z(1.72), 1.62, { h: 0.1, d: 0.26 });
        return;
      }
      g4front(h, D, -0.34, 0.34, 0.42, 0.585, 0.006, G3T.bumpD, 4, 1); g4front(h, D, -0.535, 0.535, 0.29, 0.435, 0.006, G3M.void, 6, 1);
      g4band(D, ln(0.43, 0).slice(0, 3), 0.415, 0.44, 0.04, G3T.bump);
      for (const y of [0.33, 0.365, 0.4]) g4front(h, D, -0.47, 0.47, y - 0.007, y + 0.007, 0.02, G3T.bumpD, 6, 1);
      g4band(D, g4line(h, 0.5, [0.61, 0.735, 0.84]), [0.385, 0.365, 0.385], [0.55, 0.555, 0.53], 0.056, G3M.void, { ends: 1 }); // פאנל כהה סביב פנס הערפל
      for (const sx of SIDES) { // פנס ערפל בשקע עגול
        const p = sf.F(0.725, 0.46), q = sf.F(0.775, 0.46), a = Math.atan2(q[2] - p[2], q[0] - p[0]), n = [sx * Math.sin(a), 0, -Math.cos(a)], at = (o) => [sx * p[0] + n[0] * o, 0.46, p[2] + n[2] * o];
        const ring = (r0, r1, o0, o1, T2, m, k = 10) => { for (let i = 0; i < k; i++) { const A = [i, i + 1].map((e) => (e / k) * Math.PI * 2), v = (t, r, o) => { const c = at(o); return [c[0] + Math.cos(t) * r * -n[2], c[1] + Math.sin(t) * r, c[2] + Math.cos(t) * r * n[0]]; }; const V = [v(A[0], r0, o0), v(A[0], r1, o1), v(A[1], r1, o1), v(A[1], r0, o0)]; T2.quad(V[0], V[3], V[2], V[1], m); } };
        ring(0.06, 0.07, 0.076, 0.066, D, G3M.steelD); ring(0.05, 0.06, 0.066, 0.076, D, G3M.void); ring(0, 0.052, 0.072, 0.066, L, G3L.head);
      }
      for (const sx of SIDES) patch(P, (u, v) => { const d = g3l(S.k0 - 0.085, S.k1 - 0.01, u), q = S.section(d).pts[18][0]; return sf.T(d, sx * q * g3l(1, 0.92, v)); }, 7, 1, 0.004, G3P, [0, 1, -0.6]); // העמוד הקדמי בצבע הרכב
      { // הגריל: ארבע צלעות בולטות בתוך שקע שחור, והעליונה כסופה
        const G = info.ds.face.g, Y = (f) => S.gc + (S.nose - S.gc) * f, a = Y(G.y[0]), b = Y(G.y[1]);
        for (let k = 0; k < 5; k++) { const y = g3l(a + 0.025, b - 0.022, k / 4), w = W * G.w * g3l(0.84, 1, (y - a) / (b - a)) - 0.012; g4band(D, g4line(h, y, [0, w * 0.4, w * 0.75, w]), y - 0.011, y + 0.011, [0.054, 0.046], k === 4 ? G3M.chrome : G3M.satin, { bot: G3M.void, ends: 1 }); }
      }
      g4handle(h, 2.0);
      g3hood(h);
      { // אדן שחור מקומר בין המכסה לשמשה, ועליו המגבים
        const xc = 0.8, q = [[0.645, 0.007], [0.7, 0.012], [0.745, 0.022], [0.79, 0.014], [0.825, 0.004]], at = (x, d, e) => { const p = sf.T(d, x); return [p[0], p[1] + e * 0.8, p[2] - e * 0.6]; };
        patch(D, (u, v) => { const [d, e] = q[Math.round(v * 4)]; return at((u - 0.5) * 2 * xc, d, e); }, 10, 4, 0, G3M.plast, [0, 1, -0.7]);
        g3wipers(h, (x, k) => at(x, 0.775 + k * 0.2, 0.012), [[-0.62, -0.06, 0.55], [0.02, 0.62, 0.55]]);
      }
      g3arch(h, 0.052, 0.036, G3T.clad);
      for (const sx of SIDES) {
        const S1 = (d, y) => sf.S(d, y, sx), n = [sx, 0, 0];
        g1emb(D, S1, n, 1.45, 2.13, 0.66, 0.77, 0.02, 0.016, 2, 1, G3T.clad); g1emb(D, S1, n, 2.17, 2.25, 0.66, 0.77, 0.02, 0.012, 1, 1, G3T.clad); // מגן צד
        g3fillet(h, sx, 2.09, 2.02, 0.07, -1, -1);
        D.box(sx * (sf.sideX(1.78, 0.36) + 0.01), 0.36, z(1.78), 0.12, 0.035, 0.66, G3M.step); // מדרך
        const p = S1(1.16, 1.03); L.cbox(p[0] + sx * 0.006, p[1], p[2], 0.02, 0.035, 0.09, 0.008, g3ind(sx)); // איתות צד
      }
      // קו הפיצול בין הפגוש לכנף, חריץ לאורכו, ומחזיר אור בצד בתוך שקע
      g4band(D, ln(0.715, 0.6), 0.703, 0.72, 0.012, G3M.void, { lip: 0 }); g4band(D, ln(0.6, 0.6), 0.572, 0.58, 0.0525, G3M.void, { lip: 0 });
      for (const sx of SIDES) { const q = [0.29, 0.41].map((d) => [sf.sideX(d, 0.5) + 0.056, z(d)]), f = (B2, u0, u1, y0, y1, o, a) => patch(B2, (u, v) => { const t = g3l(u0, u1, u); return [sx * (g3l(q[0][0], q[1][0], t) + o), g3l(y0, y1, v), g3l(q[0][1], q[1][1], t)]; }, 1, 1, 0, a, [sx, 0, 0]); f(D, -0.1, 1.1, 0.465, 0.535, 0.001, G3M.void); f(D, 0.05, 0.95, 0.482, 0.518, 0.005, TK.amberR); }
      // מאחורי הדלת: פתח אוורור עם שלבים (ימין) ופתח דלק (שמאל); ותפר הדלת אל מרזב הגג
      for (const sx of SIDES) {
        const S1 = (d, y) => sf.S(d, y, sx), n = [sx, 0, 0]; patch(P, (u, v) => S1(g3l(1.44, 2.3, u), 2.047 + v * 0.012), 8, 1, 0.009, g3f('#0b0c0e'), n);
        if (sx < 0) { patch(P, (u, v) => S1(g3l(2.172, 2.272, u), g3l(0.95, 1.11, v)), 4, 1, 0.004, g3f('#0b0c0e'), n); patch(P, (u, v) => S1(g3l(2.179, 2.265, u), g3l(0.957, 1.103, v)), 4, 1, 0.009, G3P, n); patch(D, (u, v) => S1(g3l(2.185, 2.197, u), g3l(1.0, 1.06, v)), 1, 1, 0.013, G3M.void, n); }
        else { patch(D, (u, v) => S1(g3l(2.172, 2.272, u), g3l(0.94, 1.14, v)), 4, 1, 0.004, G3M.void, n); for (let k = 0; k < 4; k++) patch(D, (u, v) => { const p = S1(g3l(2.179, 2.265, u), 0.958 + k * 0.047 + v * 0.028); return [p[0] + sx * (0.016 - v * 0.01), p[1], p[2]]; }, 4, 1, 0.003, G3M.satin, n); }
      }
      g1mirror(h, { w: 0.21, hh: 0.4, dep: 0.15, gap: 0.09, up: 0.06, two: 1, mat: G3M.satin, arms: [0.12, 0.78] });
      // החלון האחורי של הקבינה
      const zb = z(S.L) + 0.006; D.cbox(0, 1.72, zb, 1.3, 0.56, 0.016, 0.006, G3M.gloss); backQuad(B.glass, zb + 0.012, -0.61, 0.61, 1.48, 1.96, { t: 2 });
      // גשר האורות: בסיס נמוך, שתי כיפות ענבר ולוח ביניהן
      g3beam(h, S.H + 0.1, z(1.72), 1.62, { h: 0.085, d: 0.24, dome: true, n: 4 }); for (const sx of SIDES) D.box(sx * 0.55, S.H + 0.02, z(1.72), 0.08, 0.1, 0.16, G3M.satin);
    },
    back(h) { return g3bed(h); },
  },
  // ---- turbo_tow: קבינה מעל המנוע — פנסי פינה בשתי קומות, גריל מחורץ, פגוש בצבע הקבינה, מראות על זרועות; מאחור שלדה גלויה, מיכל, סנורקל ושער אורות ----
  g3ttow: {
    cab(h) {
      const { S, B, W, z, level, sf, info } = h, D = B.detail, L = B.lights, P = B.shell, LP = info.ds.lamp, T = level ? P : D, C = (a) => (level ? { c: a.c, m: 0 } : a), F = g3F(h);
      // הפנסים: למטה הראשי, למעלה האיתות ואור היום, ביניהם גשר דק
      const Q = [[0, 0], [1, 0]], U = [[0, 1], [1, 1]], low = { x0: LP.hx0, x1: LP.hx1, yb: LP.ht - LP.hh, yt: LP.ht, T: U, B: Q }, hi = { ...low, yb: LP.ht + 0.035, yt: LP.ht + 0.215, T: [[0, 1], [1, 1.12]] };
      g3lamp(h, low, [0.7, 0.95, 0.06, 0.16], 0.03, 3);
      if (level) { for (const sx of SIDES) g3q(h, L, sx, [[hi.x0, hi.yb], [hi.x1, hi.yb], [hi.x0, hi.yt], [hi.x1, hi.yt]], 0.03, g3ind(sx), 1, 1); }
      else g3lamp(h, hi, [0.42, 0.95, 0.12, 0.62], 0.03, 3);
      const xk = 0.84, // לוח החזית: משטח חלק אחד מעל הלופט (בלי הקפל שבאמצע), בכל הרמות
        zk = (x, y) => { const t = (y - 0.94) / 0.47, a = F(x, 0.97)[2], b = Math.min(F(x, 1.27)[2], F(x * 0.9, 1.27)[2] + 0.02); return a + ((b - a) * (y - 0.97)) / 0.3 - (level ? 0.03 : 0.012) + 0.03 * Math.pow(Math.max(0, t - 0.75) / 0.25, 2); };
      { const R = [[0.938, 0.7], [0.955, 0.7], [1.105, 0.7], [1.122, xk], [1.3, xk], [1.36, xk], [1.41, xk]]; patch(P, (u, v) => { const k = level ? [1, 3, 4, 6][Math.round(v * 3)] : Math.round(v * 6), [y, w] = R[k], x = (u - 0.5) * 2 * w; return [x, y, zk(x, y) + (k ? 0 : 0.02)]; }, level ? 4 : 10, level ? 3 : 6, 0, G3P, g3FW); }
      if (level < 2) patch(L, (u, v) => { const x = (u - 0.5) * 0.4, y = 1.045 + v * 0.2; return [x, y, zk(x, y) - (level ? 0.012 : 0.004)]; }, level ? 1 : 2, 1, 0, G3L.sign, g3FW, (u, v) => decalUV('turbo', 1 - u, v)); // סמל טורבו במרכז החזית
      // הפגוש: צבע הקבינה, שקע ללוחית, פתחים לצדו ופנסי ערפל; שפה תחתונה שחורה
      const fo = level ? 0.03 : 0, xs = level ? [0, 0.6, 0.9] : [0, 0.22, 0.4, 0.58, 0.76, 0.9], ds = level ? [0.3] : [0.14, 0.22, 0.31], ln = (y, x0) => g4line(h, y, [x0, ...xs.filter((x) => x > x0 + 0.04)], ds);
      if (level < 2) {
        g4band(P, ln(0.53, 0), 0.5, 0.575, [0.07 + fo, 0.055 + fo], G3P, { bot: C(G3M.void), ends: 1 });
        g4band(P, ln(0.43, 0.32), 0.36, 0.5, [0.062 + fo, 0.07 + fo], G3P, { ends: 1, lip: level ? 0 : 1 });
        g4band(T, ln(0.33, 0), 0.27, 0.362, [0.03 + fo, 0.055 + fo], C(G3T.bumpD), { ends: 1 });
      } else { g4band(P, ln(0.46, 0), 0.36, 0.575, 0.08, G3P, { lip: 0 }); g4band(P, ln(0.33, 0), 0.27, 0.36, 0.08, g3f('#22252a'), { lip: 0 }); }
      if (level) {
        if (level === 1) {
          for (const y of [0.735, 0.825]) g4band(P, g4line(h, y, [0, 0.5, 0.69]), y - 0.02, y + 0.02, 0.055, G3P, { lip: 0 });
          g3arch(h, 0.05, 0.05, G3T.clad); for (const sx of SIDES) { P.box(sx * (W / 2 + 0.13), 1.82, z(0.2), 0.19, 0.52, 0.11, g3f('#141618')); for (const y of [1.66, 1.98]) P.box(sx * (W / 2 - 0.01), y, z(0.26), 0.16, 0.03, 0.04, g3f('#141618')); }
          g3door(h, [0.76, 0.995, 0.57]);
        }
        backQuad(P, z(S.L) + 0.02, -0.66, 0.66, 1.58, 2.02, g3f('#0b0c0e'));
        return;
      }
      g4front(h, D, -0.335, 0.335, 0.355, 0.51, 0.004, G3T.bumpD, 4, 1);
      for (const sx of SIDES) {
        const on = (x0, x1, y0, y1, o, a, T2 = D, uv = null) => { const l = [x0, (x0 + x1) / 2, x1].map((x) => g4line(h, 0.43, [x])[0]); patch(T2, (u, v) => { const i = u * 2, k = Math.min(1, Math.floor(i)), t = i - k; return [sx * g3l(l[k][0], l[k + 1][0], t), g3l(y0, y1, v), g3l(l[k][1], l[k + 1][1], t) - o]; }, 2, 1, 0, a, g3FW, uv); };
        on(0.38, 0.54, 0.392, 0.472, 0.072, G3M.void); on(0.39, 0.53, 0.426, 0.438, 0.076, G3T.bumpD); // פתח אוויר
        on(0.7, 0.865, 0.385, 0.478, 0.074, G3M.gloss); on(0.713, 0.852, 0.397, 0.466, 0.08, G3L.head, L, (u, v) => [u, v]); // פנס ערפל מלבני
      }
      // הגריל: שלושה פסים בצבע הקבינה מעל שקע שחור, מחולקים לשלושה חריצים בכל שורה
      const ga = 0.625, gb = 0.9; for (const [y0, y1] of [[ga - 0.012, ga + 0.012], [0.705, 0.733], [0.796, 0.824], [gb - 0.008, gb + 0.03]]) g4band(P, g4line(h, (y0 + y1) / 2, [0, 0.25, 0.5, 0.695]), y0, y1, [0.05, 0.038], G3P, { ends: 1, bot: G3D });
      for (const sx of SIDES) { g4band(P, g4line(h, 0.76, [0.3, 0.35]), ga, gb, [0.044, 0.036], G3P, { ends: 1, one: sx, lip: 0 }); g4band(P, g4line(h, 0.76, [0.665, 0.7]), ga, gb, [0.044, 0.036], G3P, { ends: 1, one: sx, lip: 0 }); }
      for (const y of [0.671, 0.765, 0.858]) g4front(h, D, -0.66, 0.66, y - 0.004, y + 0.004, 0.02, G3M.mesh, 5, 1);
      // לוח השירות מעל הגריל: תפר, ושתי ידיות אחיזה קטנות מתחת לשמשה
      const line = (x0, y0, x1, y1) => { const up = Math.abs(y1 - y0) > Math.abs(x1 - x0); patch(P, (u, v) => { const x = g3l(x0, x1, u) + (up ? (v - 0.5) * 0.009 : 0), y = g3l(y0, y1, u) + (up ? 0 : (v - 0.5) * 0.009); return [x, y, zk(x, y)]; }, up ? 3 : 8, 1, 0.004, g3f('#101113'), g3FW); };
      line(-0.69, 0.965, 0.69, 0.965); line(-0.79, 1.325, 0.79, 1.325); for (const sx of SIDES) line(sx * 0.69, 0.965, sx * 0.79, 1.325);
      for (const sx of SIDES) { D.cbox(sx * 0.59, 1.285, zk(0.59, 1.285) - 0.014, 0.2, 0.026, 0.035, 0.01, G3M.satin); }
      // סמן השמשה: אדן שחור עם מגבים, ומגן שמש מעל
      patch(D, (u, v) => { const x = (u - 0.5) * 2 * 0.86, k = Math.round(v * 3), p = F(x, 1.4 + k * 0.035); return [p[0], p[1], p[2] - [0.034, 0.05, 0.034, 0.004][k]]; }, 10, 3, 0, G3M.plast, g3FW);
      g3wipers(h, (x, k) => F(x, 1.45 + k * 0.2), [[-0.66, 0.0, 0.42], [0.04, 0.7, 0.42]]);
      const vis = (u, v) => { const x = (u - 0.5) * 2 * 0.82, p = F(x, S.H - 0.13); return [p[0], p[1] - 0.075 * v * v, p[2] + 0.02 - v * 0.17]; }; for (const n of [1, -1]) patch(D, vis, 8, 2, 0, G3M.satin, [0, n, n * 0.01]);
      // צד: כנפוני אוויר בפינה, ידית, מדרגות, קשת, סמל, איתות ופינת חלון
      g4steps(h, 0.34, 0.56, 0.36, 0.76, 2, G3M.step); for (const sx of SIDES) patch(P, (u, v) => { const d = g3l(S.k0 + 0.02, S.k1, u), q = S.section(d).pts[18][0]; return sf.T(d, sx * q * g3l(1, 0.93, v)); }, 5, 1, 0.004, G3P, [0, 0.3, -1]); g3arch(h, 0.05, 0.03, G3T.clad); g4handle(h, 1.07); g3door(h, [0.76, 0.995, 0.57]); g3mirror(h, { h: 0.4, w: 0.19, arm: 0.17, y: 0.09, low: 0.17 });
      for (const sx of SIDES) {
        const S1 = (d, y) => sf.S(d, y, sx), n = [sx, 0, 0];
        g1emb(D, S1, n, 0.185, 0.265, 1.0, 1.36, 0.026, 0.014, 1, 2, G3M.satin); g3fillet(h, sx, 1.15, 2.05, 0.07, -1, -1); g3fillet(h, sx, 1.15, 1.6, 0.05, -1, 1);
        const p = S1(0.24, 0.92); L.cbox(p[0] + sx * 0.008, p[1], p[2], 0.022, 0.05, 0.11, 0.008, g3ind(sx));
        patch(P, (u, v) => S1(g3l(0.5, 1.55, u), 2.082 + v * 0.012), 5, 1, 0.006, g3f('#0b0c0e'), n);
        for (let k = 0; k < 3; k++) patch(D, (u, v) => { const q = S1(g3l(1.3, 1.5, u), 1.2 + k * 0.055 + v * 0.03); return [q[0] + sx * (0.018 - v * 0.012), q[1], q[2]]; }, 2, 1, 0.003, G3M.satin, n); // פתחי אוורור מאחורי הדלת
      }
      const zb = z(S.L) + 0.006; D.cbox(0, 1.8, zb, 1.4, 0.52, 0.016, 0.006, G3M.gloss); backQuad(B.glass, zb + 0.012, -0.66, 0.66, 1.58, 2.02, { t: 2 }); // החלון האחורי
    },
    back(h) {
      return g3bed(h, { gap: 0.13, taper: 0.55, floor: G3M.deckD, rib: G3M.deck, rail: TK.frame, far: '#9298a0', farR: '#a4aab0', own: g3ttowBed });
    },
  },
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
    const from = o.door && !level ? nowAt(B) : null;
    if (level) { const y0 = Math.min(...H.map((q) => q[0] - q[1] / 2)), y1 = Math.max(...H.map((q) => q[0] + q[1] / 2)); P.box(s * xm, (y0 + y1) / 2, zm, H[0][2], y1 - y0, 0.12, a); continue; }
    for (const y of arms) { let q = d + 0.1; while (q < d + 0.6 && sf.sideX(q, y) < W * 0.43) q += 0.03; const xb = sf.sideX(q, y); D.sweep([[s * (xb - 0.04), y, z(q)], [s * (xb + 0.06), y, z(q) - 0.06], [s * xm, y, zm]], o.arm || 0.018, G4C.blk, { seg: 5 }); }
    for (const [y, hh, w, dp] of H) {
      (a.m ? P : D).cbox(s * xm, y, zm, w, hh, dp, o.r || 0.035, a, { ry: s * 0.1 });
      const c = Math.cos(0.1), q0 = Math.sin(s * 0.1), k = dp / 2 + 0.0015, q = (x, yy) => [s * xm + x * c + k * q0, yy, zm - x * q0 + k * c], e = 0.022;
      D.quad(q(-w / 2 + e, y - hh / 2 + e), q(w / 2 - e, y - hh / 2 + e), q(w / 2 - e, y + hh / 2 - e), q(-w / 2 + e, y + hh / 2 - e), G4C.mirror);
    }
    const [y, hh, w, dp] = H[0]; B.lights.box(s * (xm + 0.02), y + hh * 0.3, zm - dp / 2 - 0.004, w * 0.55, 0.03, 0.016, g4ind(s));
    if (from) markDoor(B, from, s < 0 ? 1 : 2); // door — על הדלת, וזזה איתה
  }
}
// לוחית על החזית: מלבן [x0, x1] × [y0, y1] שצמוד לפח
const g4front = (h, P, x0, x1, y0, y1, off, a, nu = 4, nv = 1) => g4patch(P, (u, v) => h.sf.F(g4mix(x0, x1, u), g4mix(y0, y1, v)), nu, nv, off, a, [0, 0, -1]);
// אדן השמשה: פס נקי בין החזית לתחתית השמשה, מכסה את הקפל שביניהן. dy — כמה לרדת על החזית, up — כמה לעלות על השמשה
function g4cowl(h, w, a, dy = 0.07, up = 0.07, rise = 0.05) {
  const { S, sf, level } = h, T = level ? h.B.shell : a.m ? h.B.shell : h.B.detail, y0 = S.nose - dy, y2 = S.nose + up;
  if (level) return;
  g4patch(T, (u, v) => { const x = (u - 0.5) * 2 * w, p = sf.F(x, y0), q = sf.F(x, y2 + rise * Math.pow(Math.abs(x) / w, 2)), k = Math.round(v * 2); return k === 0 ? [x, y0, p[2] - 0.006] : k === 1 ? [x, S.nose - 0.004, p[2] - 0.004] : [x, q[1], q[2] - 0.012]; }, level ? 4 : 10, 2, 0, a, [0, 0.3, -1]);
}
// השמשה: פינות תחתונות ישרות עם עיגול קטן, ועמוד בצבע ברוחב אחיד מהגג ועד האדן. yb — תחתית השמשה, yt — ראש העמוד
function g4shield(h, yb, yt, dx = 0) {
  const { B, sf, level } = h, P = B.shell, full = !level;
  if (level > 1) return;
  for (const s of [-1, 1]) {
    const Y = full ? [yb - 0.12, yb - 0.015, yb - 0.005, yb + 0.01, yb + 0.04, yb + 0.08, yb + 0.35, yb + 0.6, yt] : [yb - 0.05, yb, yb + 0.4, yt], xi = (y) => 0.985 + dx + Math.max(0, y - yb - 0.5) * 0.05 - (y < yb + 0.08 ? 0.09 * (1 - Math.sqrt(1 - Math.min(1, (yb + 0.08 - y) / 0.095) ** 2)) : 0);
    g4patch(P, (u, v) => { const y = g4mix(full ? yb - 0.007 : yb, yt - 0.02, v); return sf.F(s * g4mix(g4mix(full ? 0.62 : 0.3, 0.95, Math.min(1, v * 2)), xi(y) + (y > yb + 0.08 ? 0.004 : 0), u), y); }, full ? 2 : 1, full ? 5 : 3, full ? 0.017 : 0.045, G4C.glassy, [0, 0.2, -1]);
    g4patch(P, (u, v) => { const y = Y[Math.round(v * (Y.length - 1))]; return sf.F(s * g4mix(xi(y), 1.125 + dx - Math.max(0, y - yb - 0.6) * 0.15, u), y); }, full ? 3 : 2, Y.length - 1, full ? 0.024 : 0.05, g4paint, [s * 0.4, 0, -1]);
  }
}
// לוחית בשקע: מסגרת כהה בולטת סביב [‎-0.28, 0.28] × [y, y + 0.12]
function g4plate(h, y, o = 0.035) {
  if (h.level) return;
  for (const [a, b] of [[y - 0.018, y - 0.004], [y + 0.124, y + 0.138]]) g4band(h.B.detail, g4line(h, y, [0, 0.29]), a, b, o, G4C.plast, { ends: 1 });
  for (const s of [-1, 1]) g4band(h.B.detail, g4line(h, y, [0.276, 0.29]), y - 0.004, y + 0.124, o, G4C.plast, { ends: 1, one: s, lip: 0 });
}
// פנס ערפל מלבני בכיס כהה
function g4fog(h, x0, x1, y0, y1, o = 0.012) {
  if (h.level) return;
  for (const s of [-1, 1]) { const f = (e, k) => (u, v) => { const p = h.sf.F(g4mix(x0 - e, x1 + e, u), (y0 + y1) / 2); return [s * p[0], g4mix(y0 - e, y1 + e, v), p[2] - k]; }; g4patch(h.B.detail, f(0.014, o), 2, 1, 0, G4C.void, [0, 0, -1]); g4patch(h.B.lights, f(0, o + 0.007), 2, 1, 0, G4LAMP, [0, 0, -1], (u, v) => [u, v]); }
}
const g4flare = (h, x, y, z, size, g, col, n = [0, 0, -1], omni) => h.glows.push({ p: [x, y, z], n, size, g, col, omni });

// ---- שלוש צלעות עמוקות עם "שיני" כף, פגוש פלדה בשלושה חלקים, מגן שמש, מראות גדולות, מדרגות פתוחות ----
function g4arocs(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, P = B.shell, full = !level, xs = full ? [0, 0.3, 0.6, 0.82] : [0, 0.82];
  // הגריל: שלוש צלעות שבולטות מהשקע, יורדות אל המרכז
  if (level < 2) for (const [y, w] of [[1.12, 0.78], [1.28, 0.85], [1.44, 0.89]]) {
    const X = xs.map((x) => (x / 0.82) * w), l = g4line(h, y, X), dy = X.map((x) => -0.05 + 0.05 * Math.min(1, x / 0.42));
    g4band(P, l, dy.map((q) => y - 0.035 + q), dy.map((q) => y + 0.05 + q), [0.03, 0.075], g4paint, { bot: G4C.void, ends: 1 });
  }
  g4cowl(h, 1.02, g4paint, 0.07, 0.07, 0);
  // פגוש: מדף בצבע הקבינה, תחתיו פתח אוויר עם להבים, לוחית בשקע, צינור פלדה תחתון, ופינות שעוטפות את הפנסים
  const cx = full ? [0, 0.35, 0.69] : [0, 0.69];
  g4band(P, g4line(h, 0.88, cx), 0.845, 0.915, [0.1, 0.075], g4paint, { ends: 1, bot: G4C.void });
  g4band(P, g4line(h, 0.6, cx), 0.565, 0.635, [0.085, 0.1], g4paint, { ends: 1, bot: G4C.void });
  g4front(h, T, -0.7, 0.7, 0.33, 0.86, full ? 0.004 : 0.02, G4C.void, 4);
  if (full) {
    for (const y of [0.69, 0.745, 0.8]) g4band(T, g4line(h, y, cx), y - 0.012, y + 0.014, [0.06, 0.035], G4C.iron, { ends: 1 });
    for (const x of [-0.5, 0.5]) { const p = sf.F(x, 0.45); T.sweep([[x, 0.4, p[2] - 0.01], [x, 0.4, p[2] - 0.1], [x, 0.47, p[2] - 0.115], [x, 0.5, p[2] - 0.05]], 0.018, G4C.steel, { seg: 6 }); }
    for (const [x0, x1, y0, y1] of [[-0.31, 0.31, 0.548, 0.562], [-0.31, 0.31, 0.398, 0.412]]) g4band(T, g4line(h, y0, [0, x1]), y0, y1, 0.04, G4C.plast, { ends: 1 });
    B.detail.sweep([-1.02, -0.8, -0.35, 0.35, 0.8, 1.02].map((x) => { const p = sf.F(x, 0.33); return [x, 0.3, p[2] - (Math.abs(x) > 1 ? 0.05 : 0.1)]; }), 0.034, G4C.chrome, { seg: 8, ref: [0, 1, 0], cap0: true, cap1: true });
  } else g4band(T, g4line(h, 0.33, cx), 0.28, 0.34, 0.09, G4C.steel, { ends: 1 });
  const cs = full ? [0.12, 0.16, 0.22, 0.32] : [0.16, 0.32], q = (y) => g4line(h, y, full ? [0.73, 0.95, 1.08] : [0.73, 1.08], cs);
  g4band(P, q(0.46), 0.33, 0.585, [0.075, 0.095], g4paint, { ends: 1, bot: G4C.blk });
  if (level < 2) { g4band(P, q(0.92), 0.88, 0.955, [0.09, 0.07], g4paint, { ends: 1, bot: G4C.void }); for (const s of [-1, 1]) g4band(P, g4line(h, 0.74, [0.7, 0.77]), 0.56, 0.9, 0.08, g4paint, { ends: 1, one: s }); }
  if (full) for (const s of [-1, 1]) { // גבה ומסגרת כהה סביב הפנס, ופנס ערפל בפינה
    g4band(T, g4line(h, 0.872, [0.78, 0.95, 1.1]), 0.862, 0.882, [0.06, 0.075], G4C.blk, { ends: 1, one: s }); g4band(T, g4line(h, 0.6, [0.78, 0.95, 1.1]), 0.588, 0.612, [0.07, 0.045], G4C.blk, { ends: 1, one: s });
    const on = (x0, x1, y0, y1, o, a, B2, uv) => g4patch(B2, (u, v) => { const x = g4mix(x0, x1, u), p = sf.F(x, 0.46); return [s * x, g4mix(y0, y1, v), p[2] - o]; }, 2, 1, 0, a, [0, 0, -1], uv);
    on(0.8, 0.97, 0.39, 0.51, 0.1, G4C.void, T); on(0.815, 0.955, 0.402, 0.498, 0.106, { ...G4LAMP }, B.lights, (u, v) => [u, v]);
  }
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
// ---- גג גבוה, להבי כרום, מגן צינורות עם פנסי עזר, פנסי עבודה על המנוף ----
function g4arocsT(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, full = !level;
  if (level < 2) for (const [y, w] of full ? [[0.84, 0.62], [1.0, 0.7], [1.16, 0.72], [1.32, 0.71]] : [[0.9, 0.64], [1.2, 0.7]]) {
    const X = (full ? [0, 0.3, 0.6, 1] : [0, 1]).map((k) => k * w), dy = X.map((x) => 0.05 * Math.min(1, x / 0.6)); // הלהבים עולים לצדדים
    g4band(T, g4line(h, y, X), dy.map((q) => y - 0.02 + q), dy.map((q) => y + 0.02 + q), [0.02, 0.045], G4C.chrome, { ends: full ? 1 : 0, lip: full ? 1 : 0 });
  }
  g4cowl(h, 0.98, g4paint);
  // פתח אוויר כהה מאחורי מגן הצינורות, עם להבים ומסגרת בצבע
  if (level < 2) g4front(h, T, -0.86, 0.86, 0.34, 0.7, full ? 0.006 : 0.02, G4C.void, 4);
  if (full) { for (const y of [0.4, 0.62, 0.67]) g4band(T, g4line(h, y, [0, 0.45, 0.84]), y - 0.01, y + 0.01, [0.035, 0.02], G4C.iron, { ends: 1 }); g4band(B.shell, g4line(h, 0.725, [0, 0.45, 0.9]), 0.7, 0.75, [0.05, 0.04], g4paint, { ends: 1, bot: G4C.void }); }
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
// מנוף מפרקי מקופל מאחורי הקבינה (ds.crane, במקום הזרוע הארוכה של trim.js · boom): כל כולו לפני הרכב הטעון, ולכן גם רכב גבוה עובר.
// עמוד מימין, זרוע ראשית לרוחב, זרוע משנה שיורדת לצד שמאל ווו; רגלי ייצוב וזרוע הרמה לגלגלים. work — פנסי עבודה על מגן הראש
const g4crane = (work) => (h) => {
  const { B, level, info, W } = h, full = !level, P = B.shell, D = full ? B.detail : P, dm = info.d, z0 = dm.hood + dm.ws + dm.roof + 0.18 - dm.L / 2, z1 = dm.L / 2 - 0.02, fy = dm.gc + 0.95, zc = z0 + 0.45;
  const A = [0.62, 2.6], K = [-0.98, 3.18], E = [-0.42, 1.66], on = (p, q, t) => [g4mix(p[0], q[0], t), g4mix(p[1], q[1], t)];
  const beam = (T, p, q, t0, t1, hh, w, a, zz = zc) => { const u = on(p, q, t0), v = on(p, q, t1), l = Math.hypot(v[0] - u[0], v[1] - u[1]), r = Math.atan2(v[1] - u[1], v[0] - u[0]); if (full) T.cbox((u[0] + v[0]) / 2, (u[1] + v[1]) / 2, zz, l, hh, w, 0.02, a, { rz: r }); else T.box((u[0] + v[0]) / 2, (u[1] + v[1]) / 2, zz, l, hh, w, a, 0, 0, r); };
  if (level) { P.box(A[0], (fy + 2.7) / 2, zc, 0.32, 2.7 - fy, 0.34, g4paint); beam(P, A, K, -0.05, 1.05, 0.26, 0.26, g4paint); beam(P, K, E, -0.05, 1, 0.22, 0.24, g4paint); }
  else {
    D.cyl(A[0], fy + 0.14, zc, 0.3, 0.26, 0.2, 'y', G4C.blk, 14); D.box(0, fy + 0.13, zc, 1.9, 0.1, 0.3, G4C.blk);
    P.cbox(A[0], (fy + 0.2 + 2.72) / 2, zc, 0.3, 2.52 - fy, 0.32, 0.03, g4paint, { bot: g4paintD });
    beam(P, A, K, -0.06, 1.0, 0.25, 0.24, g4paint); beam(P, K, E, 0.0, 0.55, 0.21, 0.22, g4paint); beam(D, K, E, 0.5, 0.82, 0.16, 0.17, G4C.steel); beam(P, K, E, 0.8, 1, 0.13, 0.14, g4paint);
    for (const [p, r] of [[A, 0.17], [K, 0.16]]) { D.cyl(p[0], p[1], zc, r, r, 0.34, 'z', G4C.blk, 14); D.cyl(p[0], p[1], zc, r * 0.45, r * 0.45, 0.37, 'z', G4C.steel, 8); }
    const pis = (p, q) => { const m = on(p, q, 0.55); for (const [a, b, r, c] of [[p, m, 0.055, G4C.blk], [m, q, 0.03, G4C.chrome]]) D.sweep([[a[0], a[1], zc], [b[0], b[1], zc]], [r, r], c, { seg: 8, cap0: 'flat', cap1: 'flat', ref: [0, 0, 1] }); };
    pis([0.4, 1.75], [on(A, K, 0.5)[0], on(A, K, 0.5)[1] - 0.12]); pis([on(A, K, 0.55)[0], on(A, K, 0.55)[1] - 0.14], [on(K, E, 0.5)[0] + 0.1, on(K, E, 0.5)[1]]);
    for (const e of [-1, 1]) for (let k = 0; k < 6; k++) { // פסי אזהרה על הזרוע הראשית
      const q = (t, o) => { const p = on(A, K, 0.2 + t * 0.6); return [p[0], p[1] + o, zc + e * 0.1215]; }, a = k / 6, b = (k + 0.5) / 6, V = [q(a, -0.07), q(b, -0.07), q(b + 0.06, 0.07), q(a + 0.06, 0.07)]; if (e > 0) D.quad(V[1], V[0], V[3], V[2], G4C.blk); else D.quad(V[0], V[1], V[2], V[3], G4C.blk);
    }
    D.cbox(E[0], E[1] - 0.07, zc, 0.11, 0.15, 0.1, 0.025, G4C.yellow); D.sweep([[E[0], E[1] - 0.13, zc], [E[0], E[1] - 0.2, zc], [E[0] + 0.05, E[1] - 0.25, zc], [E[0] + 0.11, E[1] - 0.22, zc], [E[0] + 0.11, E[1] - 0.17, zc]], [0.02, 0.022, 0.024, 0.018, 0.008], G4C.iron, { seg: 6, cap1: true });
    D.cbox(0.86, 1.72, zc, 0.12, 0.34, 0.24, 0.02, G4C.blk); for (let k = 0; k < 4; k++) D.cyl(0.86, 1.95, zc - 0.075 + k * 0.05, 0.008, 0.008, 0.14, 'y', G4C.steel, 5); // ידיות הפיקוד
    for (const s of [-1, 1]) { // רגלי ייצוב
      D.box(s * (W / 2 - 0.06), dm.gc + 0.45, zc, 0.32, 0.14, 0.18, G4C.yellow); D.box(s * (W / 2 + 0.02), dm.gc + 0.3, zc, 0.12, 0.42, 0.12, G4C.blk);
      D.cyl(s * (W / 2 + 0.02), dm.gc + 0.06, zc, 0.035, 0.035, 0.2, 'y', G4C.chrome, 9); D.box(s * (W / 2 + 0.02), dm.gc - 0.03, zc, 0.26, 0.03, 0.26, G4C.blk);
      D.box(s * 0.62, dm.gc + 0.33, z1 + 0.52, 0.09, 0.13, 0.36, G4C.yellow);
    }
    D.box(0, dm.gc + 0.3, z1 + 0.24, 0.24, 0.16, 0.56, G4C.yellow); D.box(0, dm.gc + 0.27, z1 + 0.52, 1.5, 0.1, 0.14, G4C.blk); // זרוע ההרמה
  }
  if (work && level < 2) for (const s of [-1, 1]) { // פנסי עבודה על מגן הראש
    const x = s * 0.98, y = fy + 1.25, zb = z0 + 0.14; D.box(x, y, zb, 0.2, 0.14, 0.1, G4C.blk); B.lights.box(x, y, zb + 0.056, 0.17, 0.11, 0.012, { c: g4lin('#eef2f5'), mr: [0, 0.2], g: G4LG.aux }); if (full) g4flare(h, x, y, zb + 0.1, 0.5, G4LG.aux, '#fff2d8', [0, 0, 1]);
  }
};

// ---- פס אלכסוני, פנסי V, מראות דקות בצבע, מסיטי רוח בפינות, חצאית צד ----
function g4fm(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, P = B.shell, full = !level;
  // הגריל: שלבים עמוקים בגובה משתנה, ומסגרת בצבע שבולטת מעליו ומצדיו
  if (level < 2) {
    for (const [y, w] of full ? [[0.735, 0.69], [0.835, 0.74], [0.935, 0.78], [1.035, 0.77], [1.135, 0.76]] : [[0.78, 0.72], [1.06, 0.76]]) g4band(T, g4line(h, y, full ? [0, w * 0.55, w] : [0, w]), y - 0.026, y + 0.026, full ? [0.022, 0.05] : 0.05, G4C.plast, { top: G4C.steel, bot: G4C.void, ends: full ? 1 : 0 });
    if (full) g4band(P, g4line(h, 1.24, [0, 0.45, 0.8]), 1.215, 1.262, [0.05, 0.03], g4paint, { ends: 1, bot: G4C.void });
  }
  g4cowl(h, 1.0, g4paint, 0.06, 0.09, 0);
  g4shield(h, 1.54, 2.24, 0.015);
  // פס מתחת לשמשה: חריץ כהה
  if (full) g4front(h, T, -0.86, 0.86, 1.305, 1.345, 0.006, G4C.blk, 8);
  // "V" של אור: שני פסים שנפגשים בקצה החיצוני
  if (level < 2) for (const s of [-1, 1]) for (const [xa, ya, xb, yb] of [[0.83, 1.02, 1.12, 1.165], [0.95, 0.74, 1.13, 0.98]]) g4patch(B.lights, (u, v) => sf.F(s * g4mix(xa, xb, u), g4mix(ya, yb, u) + (v - 0.5) * 0.034), full ? 3 : 1, 1, full ? 0.012 : 0.026, G4DRL, [0, 0, -1]);
  // פגוש: מדף בולט בצבע ושפה כהה
  const cs = full ? [0.1, 0.18, 0.3, 0.46, 0.62] : [0.6];
  g4band(P, g4line(h, 0.5, full ? [0, 0.35, 0.7, 0.95] : [0, 0.9], cs), 0.5, 0.63, [0.05, 0.03], g4paint, { bot: G4C.blk, ends: 1 });
  if (level < 2) g4band(T, g4line(h, 0.3, full ? [0, 0.5, 0.85] : [0, 0.9], full ? [0.12, 0.3, 0.62] : cs), 0.2, 0.31, [0.02, 0.05], G4C.plast, { ends: 1 });
  if (full) for (const s of [-1, 1]) { const p = sf.F(s * 0.86, 0.4); B.detail.cyl(p[0], 0.4, p[2] - 0.01, 0.06, 0.05, 0.03, 'z', G4C.blk, 8); B.lights.cyl(p[0], 0.4, p[2] - 0.028, 0.045, 0.045, 0.01, 'z', { ...G4LAMP, c: g4lin('#cfd6dc') }, 8); }
  if (full) for (const y of [0.4, 0.46]) g4band(T, g4line(h, y, [0.31, 0.58]), y - 0.009, y + 0.009, [0.03, 0.02], G4C.iron, { ends: 1 });
  g4plate(h, 0.408);
  g4mirrors(h, S.k0 + 0.16, [[1.94, 0.44, 0.2, 0.15]], [2.1], { a: g4paint, r: 0.06, arm: 0.024 });
  g4steps(h, 0.36, S.dA - S.ra - 0.05, 0.32, 0.9, 2, G4C.iron);
  g4arch(h, 0.05, 0.022);
  g4handle(h, 1.18, G4C.blk);
  g4rail(h, 1.45, 1.1, 2.1, G4C.blk);
  // עמוד שחור מאחורי חלון הדלת — החלון נראה ארוך, כמו במקור
  if (level < 2) for (const s of [-1, 1]) g4patch(T, (u, v) => sf.S(g4mix(1.52, 1.78, u), g4mix(1.68, 2.16, v), s), 1, 1, full ? 0.006 : 0.014, G4C.glassy, [s, 0, 0]);
}

// ---- גריל אנכי במסגרת, פנסים אופקיים, פגוש ישר רחב, מגן שמש שטוח, מראות מרובעות ----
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
    if (full) { // להבים אנכיים בולטים במסגרת, גבה מעל הפנסים ופנסי ערפל
      for (let k = 0; k < 9; k++) { const x = -0.52 + k * 0.13, p = sf.F(x, 0.92); T.box(x, 0.925, p[2] - 0.026, 0.024, 0.52, 0.036, G4C.steel); }
      for (const [y0, y1] of [[0.628, 0.655], [1.19, 1.218]]) g4band(T, g4line(h, y0, [0, 0.35, 0.65]), y0, y1, [0.055, 0.055], G4C.glassy, { ends: 1 });
      for (const s of [-1, 1]) { g4band(T, g4line(h, 0.92, [0.622, 0.65]), 0.655, 1.19, 0.055, G4C.glassy, { ends: 1, one: s, lip: 0 }); g4band(T, g4line(h, 0.85, [0.68, 0.95, 1.15]), 0.845, 0.868, [0.055, 0.04], G4C.blk, { ends: 1, one: s }); g4band(T, g4line(h, 0.66, [0.68, 0.95, 1.15]), 0.644, 0.664, [0.035, 0.05], G4C.blk, { ends: 1, one: s }); }
      g4fog(h, 0.93, 1.08, 0.535, 0.625); g4plate(h, 0.518, 0.04);
    }
    // לוח כהה בין הפנס לפגוש
    for (const s of [-1, 1]) g4patch(T, (u, v) => sf.F(s * g4mix(0.7, 1.12, u), g4mix(0.52, 0.64, v)), full ? 2 : 1, 1, full ? 0.006 : 0.014, G4C.blk, [0, 0, -1]);
  }
  g4mirrors(h, S.k0 + 0.2, [[1.98, 0.36, 0.24, 0.1], [1.62, 0.22, 0.24, 0.1]], [2.14, 1.6], { r: 0.012, x: 0.15 });
  g4steps(h, 0.3, S.dA - S.ra - 0.04, 0.32, 0.92, 3, G4C.steel);
  g4arch(h, 0.045, 0.02);
  g4handle(h, 1.2, G4C.blk);
  g4rail(h, 1.47, 1.1, 2.2);
}
// ---- "חיוך" כסוף בתחתית הגריל, פגוש פלסטיק מלבני עם פנסים אופקיים, מראות על זרועות צינור ----
function g4tgl(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, full = !level;
  g8panel(h, 1.425, 1.555, 1.0, 0.062, 1.5, { strip: 0, off: 0.02 });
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
// ---- לוח חזית סגור, פס אור בין פנסי ה-V, מסיט רוח מעוגל על הגג וכנפיים לצדו ----
const G4DEF = [[0.72, 2.58, 2.66, 0.8], [0.9, 2.6, 2.88, 0.94], [1.15, 2.6, 3.1, 1.04], [1.45, 2.6, 3.26, 1.1], [1.75, 2.6, 3.34, 1.13], [1.96, 2.6, 3.36, 1.14]];
function g4fe(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, P = B.shell, full = !level;
  g4roof(P, full ? G4DEF : G4DEF.filter((_, i) => i % 2 || !i), z, full ? 16 : level === 1 ? 8 : 6, 0.62);
  g4cowl(h, 1.0, g4paint, 0.06, 0.09, 0);
  g4shield(h, 1.6, 2.42);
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
// ---- עומק לחזיתות (truck, lighttruck, turbo_light, turbo_flatbed): שלבי גריל בולטים, גבה מעל הפנס, פגוש מלא ----
// שלבים: Y — הגבהים, w(y) — חצי הרוחב בגובה הזה, hh — חצי עובי, out — כמה השלב בולט
function g8slats(h, Y, w, hh, out, a, o = {}) {
  if (h.level > 1) return; const full = !h.level, T = a.m || h.level ? h.B.shell : h.B.detail;
  for (const y of Y) { const X = (full ? [0, 0.34, 0.68, 1] : [0, 1]).map((k) => k * w(y)); g4band(T, g4line(h, y, X), y - hh, y + hh, [out, out * 0.45], a, { bot: G4C.void, ends: 1, back: 0 }); if (full && o.edge) g4band(T, g4line(h, y, X), y + hh * 0.72, y + hh, [out * 0.6 + 0.004, out * 0.45 + 0.004], o.edge, { lip: 0 }); }
}
// מסגרת סביב הפנס: גבה למעלה, שפה למטה ודופן פנימית — הפנס יושב בתוכה. q = [x0, x1, y0, y1]
function g8brow(h, [x0, x1, y0, y1], out, a = G4C.glassy, cs = []) {
  if (h.level) return; const D = h.B.detail, X = [0, 0.33, 0.66, 1].map((k) => g4mix(x0, x1, k));
  g4band(D, g4line(h, y1, X, cs), y1 + 0.004, y1 + 0.026, [out, out * 0.7], a, { ends: 1, bot: G4C.void }); g4band(D, g4line(h, y0, X, cs), y0 - 0.022, y0 - 0.002, [out * 0.7, out * 0.8], a, { ends: 1 });
  for (const s of [-1, 1]) { const f = (x, y, k) => { const p = h.sf.F(s * x, y); return [p[0], p[1], p[2] - k]; }; for (const [u, v] of [[x0 - 0.02, x0]]) { D.quad(...[f(u, y0 - 0.02, out * 0.8), f(v, y0 - 0.02, out * 0.8), f(v, y1 + 0.02, out * 0.8), f(u, y1 + 0.02, out * 0.8)][s > 0 ? 'reverse' : 'slice'](), a); D.quad(...[f(v, y0, 0), f(v, y1, 0), f(v, y1, out * 0.8), f(v, y0, out * 0.8)][s > 0 ? 'slice' : 'reverse'](), G4C.void); } g4patch(h.B.glass, (u, v) => { const p = h.sf.F(s * g4mix(x0, x1, u), g4mix(y0, y1, v)); return p; }, 4, 1, out * 0.55, { t: 0 }, [0, 0, -1]); }
}
// לוח שירות חלק מתחת לשמשה: משטח אחד רציף במקום קפל המתכת, תפר מסביב, ורצועת מגבים כהה בראשו. dz, e — כמה הלוח נסוג למעלה ובאיזו עקומה
function g8panel(h, y0, y1, w, dz, e, o = {}) {
  const { sf, B, level } = h; if (level > 1) return; const nu = level ? 4 : 12, nv = level ? 3 : 6, off = level ? 0.03 : o.off || 0.013, at = (x, v, k = 0) => { const p = sf.F(x, y0); return [x, g4mix(y0, y1, v), p[2] + dz * Math.pow(v, e) - off - k]; }, X = (u) => (u - 0.5) * 2 * w;
  g4patch(B.shell, (u, v) => at(X(u), v), nu, nv, 0, g4paint, [0, 0.3, -1]);
  if (o.strip !== 0) g4patch(B.shell, (u, v) => at(X(u) * 0.985, g4mix(1 - (o.strip || 0.05) / (y1 - y0), 1, v), 0.006), nu, 1, 0, G4C.blk, [0, 0.3, -1]);
  if (level) return;
  const D = B.detail, n = [0, 0.3, -1]; g4patch(D, (u, v) => { const p = at(X(u), 0); return [p[0], p[1] - (1 - v) * 0.012, p[2] + (1 - v) * 0.014]; }, nu, 1, 0, G4C.void, [0, -0.5, -1]);
  g4patch(D, (u, v) => { const p = at(X(u), 1, 0.006); return [p[0], p[1] + v * 0.004, p[2] + v * 0.05]; }, nu, 1, 0, G4C.blk, [0, 1, 0]);
  for (const s of [-1, 1]) g4patch(D, (u, v) => { const p = at(s * w, u); return [p[0] + s * v * 0.012, p[1], p[2] + v * 0.03]; }, nv, 1, 0, G4C.void, [s, 0, -0.5]);
  if (o.wipe) for (const x0 of [-0.86, 0.06]) { g4patch(D, (u, v) => sf.F(x0 + u * 0.78, o.wipe + 0.03 + u * 0.05 + v * 0.018), 6, 1, 0.012, G4C.blk, n); g4patch(D, (u, v) => sf.F(x0 + 0.1 + u * 0.36, o.wipe - 0.01 + u * 0.055 + v * 0.022), 4, 1, 0.016, G4C.blk, n); }
}
function g8truck(h) {
  const { S, B, sf, level, z, W } = h, T = level ? B.shell : B.detail, full = !level, k = 0.42 * W, wAt = (y) => k * Math.min(0.985, Math.pow(Math.max(0, (y - 0.93) / 0.24), 1 / 3.2)) - 0.015;
  g8slats(h, [1.03, 1.12, 1.21, 1.3], wAt, 0.024, 0.045, G4C.plast, { edge: G4C.steel });
  g8brow(h, [0.68, 1.1, 0.66, 0.86], 0.034);
  // הפגוש התחתון: גוש פלסטיק אחד שעוטף את הפינות, עם שני פתחים, ופנסי הערפל בתוכו
  if (level < 2) {
    const cs = full ? [0.07, 0.13, 0.3] : [0.12, 0.3], X = full ? [0, 0.35, 0.62, 0.95, 1.08] : [0, 1.05];
    g4band(T, g4line(h, 0.4, X, cs), 0.27, 0.5, [0.012, 0.045], G4C.plast, { ends: 1, bot: G4C.void });
    if (full) { const f = (x, y, o) => { const p = sf.F(x, y); return [x, y, p[2] - o]; }; g4patch(T, (u, v) => f(g4mix(-0.6, 0.6, u), g4mix(0.33, 0.44, v), g4mix(0.026, 0.044, v)), 4, 1, 0, G4C.void, [0, 0, -1]); T.box(0, 0.385, f(0, 0.385, 0.045)[2], 1.18, 0.016, 0.02, G4C.iron); for (const s of [-1, 1]) { const p = f(s * 0.82, 0.39, 0.04); T.cyl(p[0], p[1], p[2], 0.058, 0.052, 0.03, 'z', G4C.blk, 12); B.lights.cyl(p[0], p[1], p[2] - 0.01, 0.042, 0.042, 0.022, 'z', { ...G4LAMP, c: g4lin('#cfd6dc') }, 10); } }
  }
  if (level === 2) g4band(T, g4line(h, 0.42, [0, 0.6, 1.08], [0.3]), 0.24, 0.52, 0.07, G4C.plast, { lip: 0 });
  // מסיט רוח נמוך: סוגר את הפער עד ראש הארגז
  const R = [[0.7, 2.68, 2.76, 0.86], [0.86, 2.68, 2.88, 0.95], [1.15, 2.68, 3.02, 1.02], [1.5, 2.68, 3.1, 1.06], [S.L - 0.02, 2.68, 3.13, 1.07]];
  g4roof(B.shell, level === 2 ? [R[0], R[2], R[4]] : R, z, full ? 16 : level === 1 ? 8 : 6, 0);
}
function g8box(h) { // הארגז: מרזב מעל הדלת, פסי מגן בתחתית, פינות מחוזקות ופנסי סימון למעלה
  const { B, level, info } = h; if (level) return; const p = truckPlan(info), D = B.detail, { z0, z1, W, fb, top } = p, zm = (z0 + z1) / 2;
  D.cbox(0, top + 0.012, z1 + 0.03, W + 0.03, 0.03, 0.09, 0.01, TK.aluD); for (const s of SIDES) {
    D.cbox(s * (W / 2 + 0.012), fb + 0.2, zm, 0.02, 0.05, z1 - z0 - 0.16, 0.007, TK.aluD);
    for (const y of [fb + 0.08, top - 0.08]) D.cbox(s * (W / 2 - 0.03), y, z0 + 0.03, 0.1, 0.16, 0.1, 0.015, TK.aluD);
    D.cbox(s * (W / 2 - 0.05), fb - 0.02, z1 + 0.03, 0.1, 0.16, 0.08, 0.02, TK.rubber); // פגושוני גומי
    B.lights.box(s * (W / 2 - 0.12), top - 0.07, z0 - 0.012, 0.11, 0.035, 0.02, { c: g4lin('#eef2f5'), mr: [0, 0.2], g: G4LG.aux }); B.lights.box(s * (W / 2 - 0.14), top + 0.012, z1 + 0.078, 0.12, 0.018, 0.01, { c: g4lin('#b3141c'), mr: [0.02, 0.26], g: G4LG.tail });
  }
}
function g8light(h, o = {}) { // הקבינה החשמלית: אדן שמשה, מסגרת לפס השחור, פגוש עם עומק, שפת קשת וידית
  const { S, B, sf, level, z, W, info } = h, T = level ? B.shell : B.detail, full = !level, LP = info.ds.lamp, x1 = W * 0.466, yb = LP.ht - LP.hh, cs = full ? [0.1, 0.18, 0.3] : [0.3];
  g8panel(h, ...(o.panel || [LP.ht + 0.1, 1.465, W * 0.42, 0.058, 2.5]), { strip: 0.04, wipe: o.wipe || 1.53 });
  if (level < 2) {
    const X = full ? [0, 0.35, 0.7, x1 - 0.12, x1] : [0, 0.7, x1];
    if (o.band !== 0) { g4band(T, g4line(h, LP.ht + 0.08, X), LP.ht + 0.062, LP.ht + 0.086, [0.032, 0.02], G4C.glassy, { ends: 1, bot: G4C.void }); g4band(T, g4line(h, yb - 0.09, X), yb - 0.1, yb - 0.074, [0.018, 0.026], G4C.glassy, { ends: 1 }); }
    // פגוש: מדף בצבע הרכב שבולט מתחת ללוחית, ומתחתיו גוש כהה עם שלבים
    const y0 = S.gc + 0.07, y1 = S.gc + 0.3; g4band(T, g4line(h, y1 - 0.04, X, cs), y0, y1, [0.022, 0.05], G4C.plast, { ends: 1, bot: G4C.void });
    if (full) { const f = (x, y, k) => { const p = sf.F(x, y); return [x, y, p[2] - k]; }; g4patch(T, (u, v) => f(g4mix(-0.64, 0.64, u), g4mix(y0 + 0.05, y1 - 0.05, v), g4mix(0.034, 0.047, v)), 6, 1, 0, G4C.void, [0, 0, -1]); for (const t of [0.35, 0.68]) g4patch(T, (u, v) => f(g4mix(-0.62, 0.62, u), g4mix(y0 + 0.05, y1 - 0.05, t) + (v - 0.5) * 0.022, 0.054 - v * 0.012), 6, 1, 0, G4C.iron, [0, 0, -1]);
      for (const s of [-1, 1]) { const p = f(s * W * 0.37, (y0 + y1) / 2 + 0.01, 0.042); T.cbox(p[0], p[1], p[2], 0.2, 0.09, 0.03, 0.02, G4C.blk); B.lights.cbox(p[0], p[1], p[2] - 0.012, 0.15, 0.045, 0.02, 0.008, { ...G4LAMP, c: g4lin('#dfe5ea') }); } }
  }
  if (level === 2) g4band(T, g4line(h, S.gc + 0.2, [0, W * 0.27, W * 0.46], [0.3]), S.gc, S.gc + 0.3, 0.07, G4C.plast, { lip: 0 });
  if (level < 2) { const yb0 = S.belt + 0.08, zb = z(S.L) + (full ? 0.006 : 0.02); B.shell.cbox(0, (S.H + yb0) / 2 - 0.06, zb, W * 0.8, S.H - yb0 - 0.16, 0.05, 0.02, G4C.glassy); }
  if (full) { g4arch(h, 0.05, 0.024); const d = o.c1 || info.ds.door.c1; g4rail(h, d + 0.09, 1.1, S.H - 0.32, G4C.blk); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g4patch(T, (u, v) => sf.S(g4mix(d + 0.17, S.L - 0.1, u), 1.72 + i * 0.075 + v * 0.036, s), 1, 1, 0.005, G4C.blk, [s, 0, 0]); }
}
const X4 = {
  tgl: { cab(h) { g4tgl(h); g8truck(h); }, body: g8box },
  fe: { cab: g4fe, body: g4skirts },
  arocs: { cab: g4arocs, body: g4crane(0) },
  arocsT: { cab: g4arocsT, body: g4crane(1) },
  fm: { cab: g4fm },
  xg: { cab: g4xg },
};


// ==================================================================================================================
// ---- קבוצה 5 ----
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
    else { const [a, b] = U(w0, w1); g5round(P, at, a - 0.03, b + 0.03, wy0 - 0.03, wy1 + 0.03, 0.1, s > 0 ? 0.0265 : 0.005, g5C.ink); g5round(B.glass, at, a, b, wy0, wy1, 0.075, s > 0 ? 0.031 : 0.0095, { t: 2 }); }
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
      g5round(P, at, s > 0 ? 0.13 : -0.82, s > 0 ? 0.82 : -0.13, 1.82, 2.44, 0.1, 0.034, g5C.ink); g5round(B.glass, at, s > 0 ? 0.16 : -0.79, s > 0 ? 0.79 : -0.16, 1.85, 2.41, 0.075, 0.038, { t: 2 });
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
  for (const s of G5S) {
    // כנף: יוצאת מהפח בקשת רחבה, שפה עבה, וחזרה פנימה
    const n = far ? 5 : 12, prof = far ? [[0.24, 0], [0.0, 1]] : [[0.27, 0], [0.17, 0.6], [0.05, 0.96], [0.0, 1], [-0.02, 0.5]];
    const pt = (u, k) => { const t = Math.PI * (1.06 - 1.12 * u), q = R + prof[k][0], d = S.dA + Math.cos(t) * q, y = Math.max(S.gc + 0.14, S.r + Math.sin(t) * q), x0 = sf.sideX(Math.max(0.12, Math.min(S.L - 0.06, d)), Math.min(y, 1.3)) - 0.006; return [s * g5mix(x0, X, prof[k][1]), y, z(d)]; };
    for (let k = 0; k + 1 < prof.length; k++) g5patch(P, (u, v) => { const a = pt(u, k), b = pt(u, k + 1); return [0, 1, 2].map((i) => g5mix(a[i], b[i], v)); }, n, 1, 0, paint, k === 3 ? [0, -1, 0] : [s, 0.4, 0]);
  }
  g5face(h);
  if (far) return;
  g5grille(h, 0.3, 1.0);
  // פנסי סימון על הגג (חמישה, כמו בטנדר כבד)
  for (const x of [-0.6, -0.2, 0.2, 0.6]) { const q = sf.T(S.k1 + 0.12, x); if (!q) continue; B.lights.box(x, q[1] + 0.014, q[2], 0.12, 0.035, 0.07, { c: g5lin('#e8931c'), mr: [0.05, 0.2], g: g5LG.aux }); }
  glows.push({ p: [0, S.H + 0.05, z(S.k1 + 0.12)], n: [0, 0.3, -1], size: 0.2, g: g5LG.aux, col: '#ffa020' });
}
// ==== כלים משותפים לאמבולנסים ולוואנים הבינוניים (על ערכת הוואנים g1): חזית אחת עם פגוש, בית פנסים וגב שחור — הצורה מגיעה מ-o ====
// o { tY(d) — שפת מכסה המנוע, lc(d), lmin — תחתית הפנס, bY(d) — ראש הפגוש בצד, bot — תחתית, Us, Yv — רשת הפגוש, yT(s) — ראשו, hole(i, j), out(i, j), mat,
//     lamp: [s פנימי, s…], ld — עד איזה d נחתך הפח מעל lc }
function g8nose(h, F, o) {
  const { S, B, glows } = h, DT = B.detail, top = g1top(F, o.tY), D = (s, y = 0.95) => F.dS(s, y), lY = (d) => Math.max(o.lmin, o.lc(d)), ld = o.ld || 0.7;
  g1clip(h, [[(x, y, d) => 0.95 - d, (x, y) => y - o.bot - 0.05, (x, y, d) => o.bY(d) - 0.014 - y, (x, y, d) => o.tY(d) - y], [(x, y, d) => ld - d, (x, y, d) => o.tY(d) - y, (x, y, d) => y - o.lc(d)], [(x, y) => o.sill - y]]);
  g1under(h); g1sill(h, F, { y: o.sill + 0.006, b0: o.b0 || 0.215, b1: o.b1 || 0.25, yf: o.bot + 0.02, in: -0.05, X: [0, 0.6, 0.95, 1.15, 1.26] });
  const W0 = [-1.2, -1.0, -0.8, -0.45, 0, 0.45, 0.8, 1.0, 1.2]; g1lid(h, F, o.tY, W0, o.bot + 0.03, 0.68);
  g1clip(h, [[(x) => x - 0.6, (x, y, d) => 0.85 - d, (x, y) => o.bot + 0.03 - y]], DT);
  g1sheet(DT, F, 8, 3, (i, j) => [W0[i], g1lerp(o.bot + 0.03, top(Math.abs(W0[i])) + 0.004, j / 3), -0.065], G1X);
  const Us = o.Us, NU = Us.length, Yv = o.Yv, M = Yv.length, yT = (s) => (s < o.lamp[0] ? o.yT(s) : Math.min(lY(D(s)), o.bY(D(s))));
  for (const sx of [-1, 1]) {
    g1sheet(o.T || DT, F, NU, M, (i, j) => {
      if (i === NU) { const y = g1lerp(o.bot + 0.03, o.ya || 0.7, j / M); return [sx * F.arch(y, 0.016), y, 0.012]; }
      const s = Us[i], t = yT(s), y = j === M ? t : i > (o.k || 5) ? g1lerp(o.bot + 0.03 * (i - (o.k || 5)) / 4, t, (Yv[j] - o.bot) / (Math.max(...Yv) - o.bot + 0.12)) : Yv[j];
      return [sx * s, y, o.out ? o.out(i, j) : i > 6 ? 0.012 : j ? 0.012 : 0.004];
    }, o.mat || G1PL, { th: 0.06, wall: o.wall || G1PD, open: 'l', hole: o.hole });
    // הפנס
    const sE = F.sD(o.sd[0], o.sd[1]), S1 = [...o.lamp, sE - 0.09, sE], lo = (s) => lY(D(s)) + 0.004, hi = (s) => Math.max(lo(s) + 0.006, top(s) - 0.006), L1 = g1lampBox(h, F, sx, S1, lo, hi, 0.055), E = S1.slice(0, -1), n = E.length - 1;
    g1sheet(DT, L1, n, 1, (i, j) => [E[i], g1lerp(lo(E[i]), hi(E[i]), j ? 0.22 : 0.02), j ? -0.032 : -0.004], G1S);
    const [a, b, p, q] = o.lens, len = (s, v) => g1lerp(lo(s), hi(s), g1lerp(p, q, v));
    patch(B.lights, (u, v) => { const s = g1lerp(a, b, u); return L1(s, len(s, v), -0.034).slice(0, 3); }, 4, 1, 0.001, G1LF, FW1, (u, v) => [u * 0.88, v * 0.75]);
    if (o.drl) o.drl(L1, sx, lo, hi, S1, sE);
    const g = F(sx * (a + b) / 2, len((a + b) / 2, 0.5), 0.02); glows.push({ p: g.slice(0, 3), n: FW1, size: 0.55, g: LG.head, col: LIGHT_COLORS[0] });
  }
  return { top, lY, D };
}
// חלון צד עם פינות מעוגלות: מסגרת שחורה והזכוכית מעליה (T, mat — הרשת והחומר של הזכוכית)
function g8pane(h, sx, d0, d1, y0, y1, r, T, mat, fw = 0.022) {
  const M = g1flank(h, sx), box = (a, b, c, e, q, off, t, m) => { const Y = [c, c + q * 0.3, c + q, (c + e) / 2, e - q, e - q * 0.3, e], I = [q, q * 0.3, 0, 0, 0, q * 0.3, q]; g1sheet(t, M, 2, 6, (i, j) => [g1lerp(a + I[j], b - I[j], i / 2), Y[j], off], m); };
  box(d0 - fw, d1 + fw, y0 - fw, y1 + fw, r + fw, 0.005, h.B.shell, G1K); box(d0, d1, y0, y1, r, 0.0095, T, mat);
}
// פנס אחורי בפינה: שכבות [y0, y1, חומר] בתוך בית שחור. s — [פנימי, חיצוני] לאורך ההיקף
function g8tail(h, R, s, y0, y1, rows, led) {
  const { B, glows } = h, Y = [y0, y0 + 0.02, (y0 * 2 + y1) / 3, (y0 + y1 * 2) / 3, y1 - 0.02, y1];
  for (const sx of [-1, 1]) {
    const G = (u, y, o) => R(sx * g1lerp(s[0], s[1], u), y, o);
    g1sheet(B.shell, G, 4, 5, (i, j) => [[0, 0.1, 0.5, 0.9, 1][i], Y[j], i % 4 && j % 5 ? 0.022 : -0.002], G1K);
    for (const [a, b, m] of rows) g1sheet(B.lights, G, 2, b - a > 0.2 ? 2 : 1, (i, j) => [g1lerp(0.14, 0.86, i / 2), g1lerp(a, b, b - a > 0.2 ? j / 2 : j), 0.0265], m === 'amb' ? g1amb(sx) : m, { th: 0.006 });
    if (led) g1ribbon(B.lights, G, led, led.w || 0.14, 0.0315, G1LED);
    const p = G(0.5, rows[0][1] - 0.1, 0.06); glows.push({ p: p.slice(0, 3), n: RW1, size: 0.3, g: LG.tail, col: LIGHT_COLORS[1] });
  }
}
// ---- האמבולנס: פנסים שנמתחים אל הכנף, סבכה שחורה עם שני פסים בהירים, פגוש אפור גבוה עם כיסי ערפל, חלונות חלביים מעוגלים, דלת הזזה, מדרגה אחורית ----
const G8FR = { c: lin('#b4c2c7'), m: 0 }, G8FD = { c: lin('#7f9198'), m: 0 }; // זכוכית חלבית, וגוון כהה יותר לרמות הרחוקות
function g8amb(h) {
  const { B, S, L, level, glows } = h, P = B.shell, DT = B.detail, sides = [-1, 1];
  if (level) { g8ambFar(h); return; }
  const F = g1wrap(h, -1), R = g1wrap(h, 1), arc = g1arcX(S);
  const { top } = g8nose(h, F, { tY: (d) => 1.075 + 0.16 * d, lc: (d) => 0.66 + 0.75 * d, lmin: 0.835, bY: (d) => 0.95 - 0.62 * (d - 0.38), bot: 0.27, sill: 0.36, sd: [0.69, 1.16], ya: 0.7,
    Us: [0, 0.24, 0.44, 0.56, 0.66, 0.95, 1.04, 1.14, 1.25, 1.38], Yv: [0.27, 0.34, 0.46, 0.61], yT: (s) => (s <= 0.44 ? 0.665 : g1lerp(0.665, 0.835, (s - 0.44) / 0.12)), hole: (i, j) => (j === 1 && i < 3) || (i === 4 && (j === 1 || j === 2)),
    lamp: [0.57, 0.7, 0.84, 0.96, 1.05, 1.14], lens: [0.6, 0.93, 0.2, 0.74],
    drl: (M, sx, lo, hi, S1, sE) => {
      g1ribbon(B.lights, M, [[0.59, lo(0.59) + 0.03], [0.59, hi(0.59) - 0.03], [0.62, hi(0.62) - 0.018], [0.84, hi(0.84) - 0.018], [1.05, hi(1.05) - 0.018], [sE - 0.1, hi(sE - 0.1) - 0.018]], 0.02, -0.01, G1W, { th: 0.02 });
      g1ribbon(B.lights, M, [[0.98, lo(0.98) + 0.03], [1.1, lo(1.1) + 0.026], [sE - 0.12, lo(sE - 0.12) + 0.022]], 0.022, -0.012, g1amb(sx));
    } });
  // ---------- הסבכה ----------
  const ed = (y) => g1lerp(0.39, 0.53, (y - 0.68) / 0.38);
  for (let k = 0; k < 6; k++) { const y = 0.7 + k * 0.062, w = ed(y); if (k !== 1 && k !== 4) g1sheet(DT, F, 4, 1, (i, j) => [g1lerp(-w, w, i / 4), y - 0.022 + j * 0.034, j ? -0.02 : -0.05], G1R); }
  for (const y of [0.785, 0.945]) { const w = ed(y); g1sheet(DT, F, 6, 1, (i, j) => [g1lerp(-w, w, i / 6), y - 0.015 + j * 0.03, 0.002], G1S, { th: 0.035, open: 'lr' }); }
  for (const sx of sides) { const Y = [0.838, 0.92, 1.0, 1.075]; g1sheet(P, F, 1, 3, (i, j) => { const s = i ? 0.56 : ed(Y[j]) + 0.014; return [sx * s, j === 3 ? top(s) - 0.004 : Y[j], 0.003]; }, G1P, { th: 0.05 }); }
  { const U = [[0.545, 1.06], [0.52, 0.98], [0.47, 0.83], [0.41, 0.69], [0.36, 0.672], [0.18, 0.668]]; g1ribbon(P, F, [...U, [0, 0.668], ...U.slice().reverse().map(([s, y]) => [-s, y])], 0.022, 0.012, G1K, { th: 0.06, open: 'lr' }); }
  for (const y of [0.375, 0.425]) g1sheet(DT, F, 4, 1, (i, j) => [g1lerp(-0.55, 0.55, i / 4), y - 0.009 + j * 0.018, -0.02], G1R, { th: 0.02, open: 'lr' });
  for (const sx of sides) { // כיס הערפל
    g1ribbon(DT, F, [[sx * 0.67, 0.5], [sx * 0.94, 0.53]], 0.03, -0.004, G1PL, { th: 0.04, wall: G1PD });
    const f = F(sx * 0.8, 0.42, -0.03), n = f.slice(3); g1disc(DT, f, n, 0.045, G1PL, 10, 0.03); g1disc(B.lights, f.map((v, k) => (k < 3 ? v - n[k] * 0.004 : v)), n, 0.031, { c: lin('#c8d0d6'), mr: [0.4, 0.06], g: LG.head }, 10);
  }
  g5grille(h, 0.29, 0.865); g5grille(h, 0.4, 0.4);
  // ---------- הצד ----------
  for (const sx of sides) {
    const M = g1flank(h, sx), y0 = 0.6, y1 = 0.7;
    g1strip(h, sx, [[y0, arc(y0, 2), 2.44], [y1, arc(y1, 2), 2.44]], 1, { off: 0.014 }); g1strip(h, sx, [[y0, 2.455, arc(y0, -1)], [y1, 2.455, arc(y1, -1)]], 2, { off: 0.014 }); g1strip(h, sx, [[y0, arc(y0, 1), 6.05], [y1, arc(y1, 1), 6.05]], 2, { off: 0.014 });
    g8pane(h, sx, 2.8, 3.62, 1.6, 2.12, 0.07, P, G8FR);
    g1ribbon(P, M, [[2.81, 1.985], [3.61, 1.985]], 0.012, 0.0125, G1K); // קו חלון האוורור
    g1handleS(h, sx, 2.27, 1.07, 0.22);
    g1window(h, sx, [[1.452, 1.86], [1.47, 2.0], [1.52, 2.12], [1.6, 2.195], [1.72, 2.23], [1.95, 2.235], [2.03, 2.215], [2.075, 2.165], [2.095, 2.09]], 2.42);
    g1sheet(P, M, 2, 2, (i, j) => [[[1.2, 1.27, 1.34], [1.13, 1.3, 1.46], [1.08, 1.3, 1.5]][j][i], [1.33, 1.385, 1.44][j], 0.004], G1K);
    if (sx > 0) g1slide(h, sx, { d0: 2.62, d1: 3.84, y0: 0.5, yb: 0.5, y1: 2.32, ys: [0.75, 1.0, 1.3, 1.44, 1.55, 1.8, 2.1], sill: 1, rail: [3.87, 5.9, 1.4], handle: [2.78, 1.07] });
    if (sx > 0) g1seam(h, sx, [[2.62, 2.32], [3.2, 2.32], [3.84, 2.32]], 0.008);
    g5sideLamp(h, sx, 3.0, 2.64, 0.34, g5sir(sx)); g5sideLamp(h, sx, 4.3, 2.64, 0.26, g5scene); g5sideLamp(h, sx, 5.9, 2.64, 0.34, g5sir(sx));
    const p = h.sf.S(3.0, 2.64, sx); g5glow(glows, [p[0] + sx * 0.07, 2.64, p[2]], [sx, 0, 0], sx, 0.45);
  }
  g1mirrorV(h, { d: 1.56, y: 1.5, w: 0.2, hh: 0.34, dep: 0.15, gap: 0.09, sail: [[1.45, 1.42, 1.7], [1.6, 1.46, 1.63], [1.76, 1.5, 1.57]] });
  // ---------- האחור ----------
  const pl = (y) => L / 2 - h.sf.R(0.3, y)[2], y0 = 0.56, y1 = 2.5, x1 = 0.79;
  const at = g1doors(h, { x: 0, x1, y0, y1, pl: [0.56, 0.7, 0.8, 0.95, 1.4, 1.44, 1.8, 2.1, 2.6].map((y) => [y, pl(y) - 0.005]), sn: 12, hinges: [] }), M = (a, b, o) => [...at(o)(a, b), 0, 0.03, 1];
  for (const s of sides) {
    const G = (a, b, q, o, T, m, r) => { const Y = [a[1], a[1] + r * 0.3, a[1] + r, b[1] - r, b[1] - r * 0.3, b[1]], I = [r, r * 0.3, 0, 0, r * 0.3, r]; g1sheet(T, M, 1, 5, (i, j) => [s * (i ? b[0] - I[j] : a[0] + I[j]), Y[j], o], m); };
    G([0.09, 1.55], [0.7, 2.19], 0, 0.0045, P, G1K, 0.07); G([0.115, 1.575], [0.675, 2.165], 0, 0.009, P, G8FR, 0.05);
    g1sheet(P, M, 3, 1, (i, j) => [s * g1lerp(0.02, 0.765, i / 3), 1.17 + j * 0.13, 0.009], g5C.red);
    const p = h.sf.R(s * 0.66, 2.68); DT.cbox(p[0], 2.68, p[2] + 0.004, 0.3, 0.115, 0.05, 0.02, g5C.trim); B.lights.box(p[0], 2.68, p[2] + 0.026, 0.25, 0.072, 0.03, g5sir(s)); g5glow(glows, [p[0], 2.68, p[2] + 0.07], [0, 0, 1], s, 0.5);
  }
  g5decal(B.lights, 'ambulance', (u, v, o) => at(o)(u, v), -0.4, 0.4, 2.25, 2.45, 0.009);
  g1hinges(h, at, x1, [0.78, 2.3], G1D);
  g1plateBox(h, at, -0.4, h.info.ds.lamp.pr); { const p = at(0)(0.15, 1.08); DT.cbox(0.15, 1.08, p[2] + 0.018, 0.2, 0.045, 0.034, 0.012, G1D); }
  g8tail(h, R, [0.875, 1.0], 0.98, 1.56, [[1.27, 1.54, G1T], [1.14, 1.255, 'amb'], [1.0, 1.125, G1REV]], [[0.5, 1.29], [0.5, 1.4], [0.5, 1.52]]);
  g1rearBumper(h, R, [0, 0.45, 0.8, 0.86, 0.97, 1.08, 1.2, 1.33], (s) => (s < 0.82 ? 0.53 : 0.74), (s) => (s < 1.12 ? 0.3 : 0.5), (s) => (s < 0.82 ? 0.13 : s < 0.9 ? 0.08 : 0.034), [0.52, 0.72]);
  { const p = R(0, 0.53, 0); for (let k = -4; k < 4; k++) g1q4(DT, [[k, 0], [k, 1], [k + 0.62, 1], [k + 0.62, 0]].map(([a, b]) => [(a + 0.19) * 0.18, 0.536, p[2] + 0.02 + b * 0.09]), [0, 1, 0], g5C.tread); }
  for (const s of sides) g1sheet(DT, R, 1, 1, (i, j) => [s * (i ? 0.76 : 0.56), 0.4 + j * 0.035, 0.135], G1REF);
}
// רמה 2: פנס אחורי משני מרובעים — אחור וצד
function g8farTail(h, x0, y0, y1) {
  const { sf, L } = h, c = L / 2 - 0.17, X = (d, y, s) => Math.abs(sf.S(d, y, s)[0]);
  for (const s of [-1, 1]) { const a = sf.R(s * x0, y0)[2] + 0.045, b = sf.R(s * x0, y1)[2] + 0.045, q = X(L - 0.17, y0, s) - 0.012, r = X(L - 0.17, y1, s) - 0.012, Q = X(L - 0.17, y0, s) + 0.032, W = X(L - 0.17, y1, s) + 0.032; g1q4(h.B.lights, [[s * x0, y0, a], [s * q, y0, a - 0.02], [s * r, y1, b - 0.02], [s * x0, y1, b]], RW1, G1T); g1q4(h.B.lights, [[s * Q, y0, c], [s * q, y0, a - 0.02], [s * r, y1, b - 0.02], [s * W, y1, c]], [s, 0, 0], G1T); }
}
// סבכה, פסים ופתחים מרחוק: לוח רציף אחד לרוחב כל החזית (בלי תפר באמצע). Q: [חומר, [חצי רוחב, y] למטה, [חצי רוחב, y] למעלה, 1 / 2 — רק ברמה הזאת]
function g8farFace(h, Q) {
  const H = h.level === 1, FQ = (x, y, o) => { const p = h.sf.F(x, y); return [p[0], p[1], p[2] - o]; };
  Q.forEach(([m, [a, y0], [b, y1], only], k) => { if (H ? only !== 2 : only !== 1) patch(m.g != null ? h.B.lights : h.B.shell, (u, v) => FQ((u * 2 - 1) * g1lerp(a, b, v), g1lerp(y0, y1, v), (H ? 0.034 : 0.058) + k * 0.006), H ? 6 : 4, y1 - y0 > 0.2 ? (H ? 4 : 2) : 1, 0, { m: 0, ...m }, FW1); });
}
function g8ambFar(h) {
  const { B, L, level, sf } = h, { RR, quad, side, plate, paint, cut, arch } = g1farKit(h), H = level === 1, P = { c: G1PL.c, m: 0 }, K = { c: lin('#0b0c0e'), m: 0 }, top = (x, y, d) => 1.085 + 0.16 * d - y, F5 = (x, y, d) => 0.7 - d, lc = (x, y, d) => y - 0.66 - 0.75 * d;
  cut(0.3, [0.45, 0.835], [L - 0.14, 0.53]); paint([
    ...(H ? [[G1W, [F5, (x) => x - 0.56, top, (x, y, d) => y - 1.05 - 0.16 * d, lc]]] : []),
    [G1FL, [F5, (x) => x - 0.56, top, (x, y) => y - 0.835, lc]],
    ...(H ? [[G1T, [(x, y, d) => d - L + 0.3, (x) => x - 0.87, (x, y) => y - 1.0, (x, y) => 1.56 - y]]] : []),
  ]);
  if (!H) g8farTail(h, 0.87, 1.0, 1.56);
  g8farFace(h, [[G1FK, [0.4, 0.68], [0.53, 1.06]], [G1FS, [0.44, 0.77], [0.445, 0.8], 1], [G1FS, [0.49, 0.93], [0.5, 0.96], 1]]); arch();
  for (const s of [-1, 1]) {
    const p = sf.S(1.56, 1.55, s); g1farMir(h, s, p[0] + s * 0.18, 1.67, p[2] + 0.02, 0.19, 0.33, 0.14, P);
    if (H) quad(B.shell, side(s), [[2.12, 1.47], [2.42, 1.47], [2.42, 2.1], [2.27, 2.1]], 0.012, G1P, 1, [s, 0, 0]);
    quad(B.shell, side(s), [[2.8, 1.6], [3.62, 1.6], [3.62, 2.12], [2.8, 2.12]], 0.016, G8FD, 1, [s, 0, 0]);
    quad(B.shell, RR, [[s * 0.115, 1.575], [s * 0.675, 1.575], [s * 0.675, 2.165], [s * 0.115, 2.165]], H ? 0.03 : 0.06, G8FD, 1, RW1);
    if (H) { const q = sf.R(s * 0.66, 2.68); B.lights.box(q[0], 2.68, q[2] + 0.02, 0.24, 0.08, 0.05, g5sir(s)); }
  }
  if (H) { plate(); for (const x of [0, -0.79, 0.79]) quad(B.shell, RR, [[x - 0.006, 0.56], [x + 0.006, 0.56], [x + 0.006, 2.5], [x - 0.006, 2.5]], 0.024, K, 1, RW1); g1plateR(h, -0.4, 0.01); }
}
// דלתות אחוריות של ואן: חלונות מעוגלים (win: [x0, x1, y0, y1, r]), צירים, לוחית בשקע (pc) וידית. מחזירה at של מישור הדלת
function g8back(h, o) {
  const P = h.B.shell, pl = (y) => h.L / 2 - h.sf.R(0.3, y)[2], at = g1doors(h, { x: 0, x1: o.x1, y0: o.y0, y1: o.y1, pl: o.pl.map((y) => [y, pl(y) - 0.005]), sn: 12, hinges: [] }), M = (a, b, q) => [...at(q)(a, b), 0, 0.03, 1], [x0, x1, y0, y1, r] = o.win;
  const G = (s, e, q, T, m) => { const k = r + e, a = y0 - e, b = y1 + e, Y = [a, a + k * 0.3, a + k, b - k, b - k * 0.3, b], I = [k, k * 0.3, 0, 0, k * 0.3, k]; g1sheet(T, M, 1, 5, (i, j) => [s * (i ? x1 + e - I[j] : x0 - e + I[j]), Y[j], q], m); };
  for (const s of [-1, 1]) { G(s, 0.022, 0.0045, P, G1K); G(s, 0, 0.0095, o.glass ? h.B.glass : P, o.glass || G8FR); }
  g1hinges(h, at, o.x1, o.hy, G1D); g1plateBox(h, at, o.pc, h.info.ds.lamp.pr);
  const p = at(0)(0.14, o.hd); h.B.detail.cbox(0.14, o.hd, p[2] + 0.018, 0.19, 0.045, 0.034, 0.012, G1D);
  return at;
}
// רמות 1–2 לכל המשפחה. o { tY, lc, lmin, x0, ld, cut: [y, קדמי, אחורי], front: אזורים נוספים, tail: [x, y0, y1], mir: [d, y, w, hh], win: [d0, d1, y0, y1], rw: [x0, x1, y0, y1, חומר], x1, y0, y1, pc }
function g8far(h, o) {
  const { B, L, level, sf } = h, { RR, quad, side, plate, paint, cut, arch } = g1farKit(h), H = level === 1, P = { c: G1PL.c, m: 0 }, K = { c: lin('#0b0c0e'), m: 0 };
  const F5 = (x, y, d) => (o.ld || 0.7) - d, top = (x, y, d) => o.tY(d) + 0.012 - y, lc = (x, y, d) => y - o.lc(d), out = (x) => x - o.x0;
  cut(...o.cut); paint([...(o.drl && H ? [[G1W, [F5, out, ...o.drl, top, lc]]] : []), [G1FL, [F5, out, top, (x, y) => y - o.lmin, lc]], ...(o.front || []).filter((q) => H || !q[2]).map((q) => [q[0], [F5, ...q[1]]]), ...(H ? [[G1T, [(x, y, d) => d - L + 0.3, (x) => x - o.tail[0], (x, y) => y - o.tail[1], (x, y) => o.tail[2] - y]]] : [])]);
  if (!H) g8farTail(h, ...o.tail);
  g8farFace(h, o.quads); arch();
  for (const s of [-1, 1]) {
    const [d, y, w, hh] = o.mir, p = sf.S(d, y, s); g1farMir(h, s, p[0] + s * (w / 2 + 0.08), y + hh / 2, p[2] + 0.02, w, hh, 0.14, P);
    if (H) quad(B.shell, side(s), o.dw, 0.012, G1P, 1, [s, 0, 0]);
    if (o.win) { const [a, b, c, e] = o.win; quad(B.shell, side(s), [[a, c], [b, c], [b, e], [a, e]], 0.016, G8FD, 1, [s, 0, 0]); }
    const [a, b, c, e, m] = o.rw; quad(B.shell, RR, [[s * a, c], [s * b, c], [s * b, e], [s * a, e]], H ? 0.03 : 0.06, m || K, 1, RW1);
  }
  if (H) { plate(); for (const x of [0, -o.x1, o.x1]) quad(B.shell, RR, [[x - 0.006, o.y0], [x + 0.006, o.y0], [x + 0.006, o.y1], [x - 0.006, o.y1]], 0.024, K, 1, RW1); g1plateR(h, o.pc, 0.01); }
}
const G8PW = { c: G1PD.c, m: 0 };
// ---- ואן השירות: אף סגור, פס אור מפנס לפנס, פתח אוויר נמוך ורחב, פגוש בצבע הרכב ----
const G8S = { tY: (d) => 0.985 + 0.14 * d, lc: (d) => 0.70 + 0.6 * d, lmin: 0.845 };
function g8svc(h) {
  const { B, S, level } = h, P = B.shell, DT = B.detail, sides = [-1, 1];
  if (level) {
    g8far(h, { ...G8S, x0: 0.5, ld: 0.62, cut: [0.3, [0.2, 0.3], [h.L - 0.16, 0.5]], drl: [(x, y) => 0.885 - y], quads: [[G1FK, [0.52, 0.845], [0.52, 0.92]], [G1W, [0.54, 0.855], [0.54, 0.885]], [G1FK, [0.69, 0.33], [0.69, 0.5]], [G1P, [0.07, 0.5], [0.07, 0.845], 2]],
      tail: [0.84, 0.92, 1.6], mir: [1.5, 1.22, 0.19, 0.2], dw: [[2.08, 1.18], [2.4, 1.18], [2.4, 1.7], [2.2, 1.7]], rw: [0.05, 0.66, 1.22, 1.7], x1: 0.75, y0: 0.52, y1: 1.86, pc: -0.36 });
    return;
  }
  const F = g1wrap(h, -1, 0.09), R = g1wrap(h, 1), arc = g1arcX(S);
  const { top } = g8nose(h, F, { ...G8S, ld: 0.62, bY: (d) => 0.88 - 0.55 * (d - 0.4), bot: 0.27, sill: 0.36, sd: [0.61, 1.07], ya: 0.66, T: P, mat: G1P, wall: G8PW, k: 5,
    Us: [0, 0.25, 0.5, 0.7, 0.8, 0.94, 1.04, 1.13, 1.22, 1.32], Yv: [0.27, 0.33, 0.5, 0.545], yT: () => 0.845, hole: (i, j) => j === 1 && (i < 3 || i === 4), out: (i, j) => (j ? 0.008 : 0.002),
    lamp: [0.51, 0.62, 0.76, 0.88, 0.98, 1.07], lens: [0.55, 0.83, 0.22, 0.86],
    drl: (M, sx, lo, hi, S1, sE) => { g1ribbon(B.lights, M, [0.51, 0.7, 0.9, 1.05, sE - 0.1].map((s) => [s, lo(s) + 0.02]), 0.022, -0.006, G1W, { th: 0.02 }); g1ribbon(B.lights, M, [0.9, 1.02, sE - 0.12].map((s) => [s, hi(s) - 0.02]), 0.02, -0.012, g1amb(sx)); } });
  // פס שחור ובתוכו פס אור בין הפנסים, ומעליו שפת מכסה המנוע
  g1sheet(P, F, 6, 1, (i, j) => [g1lerp(-0.51, 0.51, i / 6), j ? 0.915 : 0.838, -0.012], G1K); g1ribbon(B.lights, F, [-0.51, -0.26, 0, 0.26, 0.51].map((s) => [s, 0.869]), 0.022, -0.006, G1W, { th: 0.01 });
  { const X = [-0.505, -0.3, 0, 0.3, 0.505]; g1sheet(P, F, 4, 1, (i, j) => [X[i], j ? top(Math.abs(X[i])) - 0.003 : 0.905, 0.003], G1P, { th: 0.05 }); }
  for (const y of [0.372, 0.415, 0.458]) g1sheet(DT, F, 6, 1, (i, j) => [g1lerp(-0.69, 0.69, i / 6), y - 0.01 + j * 0.02, j ? -0.012 : -0.03], G1R, { th: 0.02, open: 'lr' });
  { const X = [-1.13, -1.0, -0.7, -0.35, 0, 0.35, 0.7, 1.0, 1.13]; g1sheet(DT, F, 8, 1, (i, j) => [X[i], 0.258 + j * 0.055, 0.018], G1PL, { th: 0.04 }); } // שפה תחתונה
  for (const sx of sides) { const f = F(sx * 0.87, 0.415, -0.03), n = f.slice(3); g1disc(DT, f, n, 0.045, G1PL, 10, 0.03); g1disc(B.lights, f.map((v, k) => (k < 3 ? v - n[k] * 0.004 : v)), n, 0.031, { c: lin('#c8d0d6'), mr: [0.4, 0.06], g: LG.head }, 10); }
  // ---------- הצד ----------
  for (const sx of sides) {
    const M = g1flank(h, sx), y0 = 0.44, y1 = 0.55, st = (a, b, n) => g1strip(h, sx, [[y0, ...[a, b].map((f) => (typeof f === 'number' ? f : f[0]))], [y1, ...[a, b].map((f) => (typeof f === 'number' ? f : f[1]))]], n, { off: 0.014, mat: G1D }), A = (k) => [arc(y0, k), arc(y1, k)];
    st(A(2), 2.44, 1); st(2.455, 3.6, 1); st(3.615, A(-1), 1); st(A(1), 4.82, 1);
    g1dent(P, M, g1round([[3.585, 1.78], [2.55, 1.78, 0.08], [2.55, 1.22, 0.08], [3.585, 1.22]], 3, 0.36, 1), 0.04, { off: 0.0055 });
    g1dent(P, M, g1round([[3.625, 1.22], [4.78, 1.22, 0.1], [4.7, 1.76, 0.12], [3.625, 1.78]], 3, 0.36, 1), 0.04, { off: 0.0055 });
    g1slide(h, sx, { d0: 2.447, d1: 3.605, y0: 0.42, yb: 1.16, y1: 1.84, ys: [0.55, 0.75, 0.95, 1.12, 1.3, 1.5, 1.7], sill: 1, ...(sx > 0 && { rail: [3.63, 4.72, 1.14] }), handle: [2.68, 0.98] });
    g1seam(h, sx, [[2.447, 1.84], [3.0, 1.845], [3.605, 1.845]], 0.008); g1handleS(h, sx, 2.24, 0.98, 0.22);
    g1window(h, sx, [[1.175, 1.9], [1.19, 2.03], [1.22, 2.12], [1.285, 2.17], [1.4, 2.185], [1.55, 2.18], [1.635, 2.165], [1.685, 2.12], [1.702, 2.04]], 2.39);
    g1sheet(P, M, 1, 1, (i, j) => [4.86 + i * 0.08, 0.86 + j * 0.03, 0.006], { c: lin('#8a1015'), m: 0 });
  }
  g1mirrorV(h, { d: 1.52, y: 1.21, w: 0.2, hh: 0.2, dep: 0.13, gap: 0.06, one: 1, sail: [[1.172, 1.39, 1.62], [1.27, 1.42, 1.58], [1.37, 1.47, 1.52]] });
  // ---------- האחור ----------
  const at = g8back(h, { x1: 0.75, y0: 0.52, y1: 1.86, pl: [0.52, 0.66, 0.8, 1.1, 1.16, 1.25, 1.6, 1.9], win: [0.05, 0.66, 1.22, 1.7, 0.05], glass: { t: 2 }, hy: [0.72, 1.1, 1.72], pc: -0.36, hd: 1.0 });
  g5decal(B.lights, 'svc', (u, v, o) => at(o)(u, v), 0.13, 0.69, 0.68, 0.815, 0.009);
  g8tail(h, R, [0.84, 0.965], 0.92, 1.6, [[1.2, 1.58, G1T], [1.07, 1.185, 'amb'], [0.94, 1.055, G1REV]], [[0.5, 1.22], [0.5, 1.4], [0.5, 1.56]]);
  g1rearBumper(h, R, [0, 0.4, 0.76, 0.83, 0.94, 1.04, 1.16, 1.28], (s) => (s < 0.78 ? 0.5 : 0.72), (s) => (s < 1.1 ? 0.27 : 0.4), (s) => (s < 0.78 ? 0.07 : s < 0.87 ? 0.05 : 0.042), [0.42, 0.7]);
  for (const s of sides) g1sheet(DT, R, 1, 1, (i, j) => [s * (i ? 0.72 : 0.54), 0.355 + j * 0.033, 0.075], G1REF);
}
// ---- ואן טורבו: פנסים דקים שנמשכים על הכנף, סבכה טרפז שחורה מתחת לפס בהיר, חריצי אור אנכיים בפגוש, פתח תחתון רחב ----
const G8V = { tY: (d) => 0.99 + 0.14 * d, lc: (d) => 0.715 + 0.55 * d, lmin: 0.875 };
function g8tvan(h) {
  const { B, S, level, L } = h, P = B.shell, DT = B.detail, sides = [-1, 1];
  if (level) {
    g8far(h, { ...G8V, x0: 0.5, ld: 0.67, drl: [(x, y, d) => y - 0.965 - 0.14 * d], cut: [0.3, [0.2, 0.3], [L - 0.16, 0.5]], front: [[G1W, [(x) => x - 0.775, (x) => 0.815 - x, (x, y) => y - 0.36, (x, y) => 0.55 - y]]], quads: [[G1FK, [0.42, 0.59], [0.515, 0.97]], [G1FK, [0.62, 0.33], [0.62, 0.43]], [G1FS, [0.51, 0.95], [0.51, 0.975], 1]],
      tail: [0.85, 0.96, 1.76], mir: [1.52, 1.29, 0.2, 0.21], dw: [[2.12, 1.25], [2.43, 1.25], [2.43, 1.78], [2.24, 1.78]], rw: [0.05, 0.68, 1.3, 1.84], x1: 0.77, y0: 0.54, y1: 1.98, pc: -0.36 });
    return;
  }
  const F = g1wrap(h, -1, 0.09), R = g1wrap(h, 1), arc = g1arcX(S);
  const { top } = g8nose(h, F, { ...G8V, ld: 0.67, bY: (d) => 0.9 - 0.55 * (d - 0.4), bot: 0.28, sill: 0.37, sd: [0.65, 1.08], ya: 0.68, T: P, mat: G1P, wall: G8PW, k: 6,
    Us: [0, 0.22, 0.42, 0.5, 0.63, 0.79, 0.9, 1.0, 1.1, 1.22, 1.34], Yv: [0.28, 0.335, 0.44, 0.572], yT: (s) => (s <= 0.42 ? 0.585 : g1lerp(0.585, 0.875, (s - 0.42) / 0.08)), hole: (i, j) => (j === 1 && i < 4) || (i === 5 && (j === 1 || j === 2)), out: (i, j) => (j ? 0.008 : 0.002),
    lamp: [0.51, 0.62, 0.76, 0.9, 1.0, 1.1], lens: [0.6, 0.86, 0.08, 0.76],
    drl: (M, sx, lo, hi, S1, sE) => { g1ribbon(B.lights, M, [[0.525, lo(0.525) + 0.02], ...[0.54, 0.7, 0.88, 1.05, sE - 0.1].map((s) => [s, hi(s) - 0.016])], 0.022, -0.006, G1W, { th: 0.02 }); g1ribbon(B.lights, M, [0.94, 1.06, sE - 0.12].map((s) => [s, lo(s) + 0.02]), 0.018, -0.012, g1amb(sx)); } });
  // ---------- הסבכה: לוחיות מדורגות, מסגרת שחורה, פס בהיר למעלה ----------
  const ed = (y) => 0.415 + 0.27 * (y - 0.6);
  for (let k = 0; k < 7; k++) { const y = 0.615 + k * 0.052, w = ed(y), n = 6; for (let i = 0; i < n; i++) { const a = -w + (2 * w * (i + (k % 2) * 0.5)) / n, b = Math.min(w, a + (2 * w) / n - 0.016); if (b - a > 0.02) g1sheet(DT, F, 1, 1, (p, j) => [p ? b : a, y - 0.004 + j * 0.034, j ? -0.012 : -0.034], G1R); } }
  { const U = [[0.505, 0.97], [0.495, 0.86], [0.455, 0.7], [0.42, 0.6], [0.2, 0.592]]; g1ribbon(P, F, [...U, [0, 0.592], ...U.slice().reverse().map(([s, y]) => [-s, y])], 0.024, 0.011, G1K, { th: 0.05, open: 'lr' }); }
  g1sheet(DT, F, 8, 1, (i, j) => [g1lerp(-0.51, 0.51, i / 8), 0.95 + j * 0.02, 0.008], G1S, { th: 0.03 });
  { const X = [-0.51, -0.3, 0, 0.3, 0.51]; g1sheet(P, F, 4, 1, (i, j) => [X[i], j ? top(Math.abs(X[i])) - 0.003 : 0.972, 0.003], G1P, { th: 0.05 }); }
  for (const y of [0.37, 0.405]) g1sheet(DT, F, 6, 1, (i, j) => [g1lerp(-0.62, 0.62, i / 6), y - 0.008 + j * 0.016, -0.015], G1R, { th: 0.02, open: 'lr' });
  { const X = [-1.1, -1.0, -0.7, -0.35, 0, 0.35, 0.7, 1.0, 1.1]; g1sheet(DT, F, 8, 1, (i, j) => [X[i], 0.268 + j * 0.05, 0.02], G1D, { th: 0.04 }); }
  for (const sx of sides) g1ribbon(B.lights, F, [[sx * 0.83, 0.36], [sx * 0.835, 0.46], [sx * 0.86, 0.55]], 0.03, -0.01, G1W, { th: 0.02 });
  // ---------- הצד: קו כתף רציף, חיפוי שחור נמוך ----------
  for (const sx of sides) {
    const M = g1flank(h, sx), y0 = 0.4, y1 = 0.47, st = (a, b, n) => g1strip(h, sx, [[y0, ...[a, b].map((f) => (typeof f === 'number' ? f : f[0]))], [y1, ...[a, b].map((f) => (typeof f === 'number' ? f : f[1]))]], n, { off: 0.016, mat: G1D }), A = (k) => [arc(y0, k), arc(y1, k)];
    st(A(2), A(-1), 3); st(A(1), 4.86, 1);
    const yc = (d) => 0.99 + 0.02 * (d - 1.4); for (const [a, b, f] of [[1.42, 2.44, [0, 1]], [2.49, 3.6, [1, 1]], [3.64, 4.9, [1, 0]]]) g1dent(P, M, [0, 1, 2, 3].map((k) => { const d = g1lerp(a, b, k / 3); return [d, yc(d)]; }), 0.05, { k: -0.3, fade: f, off: 0.0055 });
    g1dent(P, M, g1round([[3.6, 1.92], [2.6, 1.92, 0.08], [2.6, 1.3, 0.08], [3.6, 1.3]], 3, 0.36, 1), 0.04, { off: 0.0055 });
    g1dent(P, M, g1round([[3.64, 1.3], [4.9, 1.3, 0.1], [4.84, 1.92, 0.12], [3.64, 1.92]], 3, 0.36, 1), 0.04, { off: 0.0055 });
    g1slide(h, sx, { d0: 2.477, d1: 3.62, y0: 0.466, yb: 1.22, y1: 1.98, ys: [0.6, 0.75, 0.9, 1.0, 1.12, 1.24, 1.4, 1.6, 1.8], sill: 1, ...(sx > 0 && { rail: [3.65, 4.78, 1.2] }), handle: [2.7, 1.1] });
    g1seam(h, sx, [[2.477, 1.98], [3.0, 1.985], [3.62, 1.985]], 0.008); g1handleS(h, sx, 2.27, 1.1, 0.22);
    g1window(h, sx, [[1.245, 1.92], [1.26, 2.05], [1.295, 2.14], [1.36, 2.19], [1.48, 2.205], [1.63, 2.2], [1.715, 2.185], [1.762, 2.14], [1.782, 2.06]], 2.42);
  }
  g1mirrorV(h, { d: 1.55, y: 1.28, w: 0.21, hh: 0.21, dep: 0.13, gap: 0.06, one: 1, sail: [[1.245, 1.42, 1.66], [1.34, 1.46, 1.62], [1.45, 1.52, 1.57]] });
  // ---------- האחור ----------
  const at = g8back(h, { x1: 0.77, y0: 0.54, y1: 1.98, pl: [0.54, 0.68, 0.8, 1.1, 1.2, 1.26, 1.7, 2.02], win: [0.05, 0.68, 1.3, 1.84, 0.05], glass: { t: 2 }, hy: [0.76, 1.18, 1.86], pc: 0.36, hd: 1.08 });
  g5decal(B.lights, 'turboRear', (u, v, o) => at(o)(u, v), -0.7, -0.08, 0.72, 1.03, 0.009);
  g8tail(h, R, [0.86, 0.985], 0.96, 1.78, [[1.2, 1.76, G1T], [1.09, 1.185, 'amb'], [0.98, 1.075, G1REV]], [[0.5, 1.22], [0.5, 1.48], [0.5, 1.735]]);
  g1rearBumper(h, R, [0, 0.4, 0.78, 0.85, 0.96, 1.06, 1.18, 1.3], (s) => (s < 0.8 ? 0.52 : 0.66), (s) => (s < 1.1 ? 0.28 : 0.42), (s) => (s < 0.8 ? 0.06 : s < 0.9 ? 0.05 : 0.042), [0.44, 0.64], G1D);
  for (const s of sides) g1sheet(DT, R, 1, 1, (i, j) => [s * (i ? 0.74 : 0.56), 0.36 + j * 0.033, 0.066], G1REF);
}
// ---- אמבולנס טורבו: סבכת משושה גבוהה עם שלושה פסים בהירים, פנסים גבוהים שמטפסים על הכנף, פגוש אפור, יחידת מיזוג ופסי אורות על הגג ----
const G8TA = { tY: (d) => 1.0 + 0.36 * d, lc: (d) => 0.5 + 1.3 * d, lmin: 0.795 };
function g8tamb(h) {
  const { B, S, level, L, glows } = h, P = B.shell, DT = B.detail, sides = [-1, 1];
  if (level) {
    g8far(h, { ...G8TA, x0: 0.53, ld: 0.54, drl: [(x, y, d) => y - 0.975 - 0.36 * d], cut: [0.3, [0.42, 0.795], [L - 0.16, 0.53]], quads: [[G1FK, [0.36, 0.585], [0.45, 0.8]], [G1FK, [0.45, 0.8], [0.4, 1.0]], [G1FS, [0.4, 0.68], [0.41, 0.71], 1], [G1FS, [0.43, 0.85], [0.42, 0.88], 1]],
      tail: [0.87, 0.95, 1.7], mir: [1.52, 1.45, 0.2, 0.34], dw: [[2.06, 1.44], [2.38, 1.44], [2.38, 2.04], [2.2, 2.04]], win: [2.78, 3.6, 1.56, 2.04], rw: [0.1, 0.69, 1.5, 2.06, G8FD], x1: 0.8, y0: 0.56, y1: 2.3, pc: -0.4 });
    if (level === 1) for (const s of sides) { const q = h.sf.R(s * 0.66, 2.38); B.lights.box(q[0], 2.38, q[2] + 0.02, 0.24, 0.08, 0.05, g5sir(s)); }
    return;
  }
  const F = g1wrap(h, -1), R = g1wrap(h, 1), arc = g1arcX(S);
  const { top } = g8nose(h, F, { ...G8TA, ld: 0.54, bY: (d) => 0.9 - 0.55 * (d - 0.36), bot: 0.27, sill: 0.36, sd: [0.525, 1.18], ya: 0.7,
    Us: [0, 0.2, 0.37, 0.47, 0.62, 0.86, 0.97, 1.08, 1.2, 1.34], Yv: [0.27, 0.33, 0.42, 0.552], yT: (s) => (s <= 0.37 ? 0.565 : g1lerp(0.565, 0.795, Math.min(1, (s - 0.37) / 0.11))), hole: (i, j) => (j === 1 && i < 4) || (i === 4 && j === 2),
    lamp: [0.54, 0.64, 0.76, 0.88, 0.97, 1.05], lens: [0.57, 0.83, 0.3, 0.72],
    drl: (M, sx, lo, hi, S1, sE) => { g1ribbon(B.lights, M, [[0.56, lo(0.56) + 0.02], [0.72, lo(0.72) + 0.02], [0.88, lo(0.88) + 0.022], [0.99, lo(0.99) + 0.026], [1.08, lo(1.08) + 0.03]], 0.024, -0.006, G1W, { th: 0.02 }); g1ribbon(B.lights, M, [0.93, 1.03, sE - 0.1].map((s) => [s, hi(s) - 0.03]), 0.026, -0.012, g1amb(sx)); } });
  // ---------- הסבכה ----------
  const ed = (y) => (y < 0.8 ? g1lerp(0.36, 0.455, (y - 0.58) / 0.22) : g1lerp(0.455, 0.4, (y - 0.8) / 0.2));
  for (const y of [0.615, 0.7, 0.785, 0.87, 0.955]) { const w = ed(y); g1sheet(DT, F, 4, 1, (i, j) => [g1lerp(-w, w, i / 4), y - 0.02 + j * 0.032, j ? -0.022 : -0.05], G1R); }
  for (const y of [0.66, 0.77, 0.88]) { const w = ed(y); g1sheet(DT, F, 6, 1, (i, j) => [g1lerp(-w, w, i / 6), y - 0.016 + j * 0.032, 0.001], G1S, { th: 0.035, open: 'lr' }); }
  { const U = [[0.4, 0.99], [0.462, 0.8], [0.365, 0.578]], V = [...U, [0, 0.572], ...U.slice().reverse().map(([s, y]) => [-s, y]), [0, 1.0]]; g1ribbon(DT, F, V, 0.026, 0.012, G1S, { closed: 1, th: 0.055 }); }
  { const Y = [0.76, 0.8, 0.9, 0.985]; for (const sx of sides) g1sheet(P, F, 1, 3, (i, j) => { const s = i ? 0.535 : ed(Y[j]) + 0.02; return [sx * s, j === 3 ? top(s) - 0.003 : Y[j], 0.002]; }, G1P, { th: 0.05 }); }
  { const X = [-0.535, -0.3, 0, 0.3, 0.535]; g1sheet(P, F, 4, 1, (i, j) => [X[i], j ? top(Math.abs(X[i])) - 0.003 : 1.005, 0.003], G1P, { th: 0.05 }); }
  for (const y of [0.36, 0.395]) g1sheet(DT, F, 4, 1, (i, j) => [g1lerp(-0.6, 0.6, i / 4), y - 0.007 + j * 0.014, -0.02], G1R, { th: 0.02, open: 'lr' });
  for (const sx of sides) { const f = F(sx * 0.74, 0.485, -0.025), n = f.slice(3); g1disc(DT, f, n, 0.044, G1PL, 10, 0.03); g1disc(B.lights, f.map((v, k) => (k < 3 ? v - n[k] * 0.004 : v)), n, 0.031, { c: lin('#c8d0d6'), mr: [0.4, 0.06], g: LG.head }, 10); }
  g5grille(h, 0.24, 0.825);
  // ---------- הצד ----------
  for (const sx of sides) {
    const M = g1flank(h, sx), y0 = 0.58, y1 = 0.68, A = (k) => [arc(y0, k), arc(y1, k)], a2 = A(2), a1 = A(-1), a3 = A(1);
    g1strip(h, sx, [[y0, a2[0], 2.38], [y1, a2[1], 2.38]], 1, { off: 0.014, mat: G1D }); g1strip(h, sx, [[y0, 2.395, a1[0]], [y1, 2.395, a1[1]]], 2, { off: 0.014, mat: G1D }); g1strip(h, sx, [[y0, a3[0], 5.72], [y1, a3[1], 5.72]], 1, { off: 0.014, mat: G1D });
    g8pane(h, sx, 2.78, 3.6, 1.56, 2.04, 0.07, P, G8FR); g1ribbon(P, M, [[2.79, 1.91], [3.59, 1.91]], 0.012, 0.0125, G1K);
    g1handleS(h, sx, 2.2, 1.3, 0.22);
    g1window(h, sx, [[1.432, 1.82], [1.448, 1.95], [1.49, 2.06], [1.56, 2.13], [1.68, 2.165], [1.86, 2.17], [1.95, 2.15], [2.0, 2.1], [2.025, 2.02]], 2.36);
    if (sx > 0) { g1slide(h, sx, { d0: 2.58, d1: 3.76, y0: 0.52, y1: 2.2, ys: [0.75, 1.0, 1.3, 1.44, 1.55, 1.8, 2.05], sill: 1, rail: [3.79, 5.6, 1.36], handle: [2.74, 1.3] }); g1seam(h, sx, [[2.58, 2.2], [3.2, 2.205], [3.76, 2.205]], 0.008); }
    g5sideLamp(h, sx, 4.75, 2.28, 0.3, g5sir(sx)); g5sideLamp(h, sx, 5.5, 2.28, 0.24, g5scene);
  }
  g1mirrorV(h, { d: 1.5, y: 1.46, w: 0.2, hh: 0.34, dep: 0.15, gap: 0.09, sail: [[1.42, 1.4, 1.62], [1.55, 1.42, 1.56], [1.7, 1.45, 1.5]] });
  // ---------- האחור ----------
  const at = g8back(h, { x1: 0.8, y0: 0.56, y1: 2.28, pl: [0.56, 0.7, 0.8, 0.95, 1.3, 1.46, 1.8, 2.1, 2.3], win: [0.1, 0.69, 1.5, 2.06, 0.06], hy: [0.78, 2.12], pc: -0.4, hd: 1.3 });
  g5decal(B.lights, 'turboRear', (u, v, o) => at(o)(u, v), 0.1, 0.68, 0.84, 1.13, 0.009);
  g8tail(h, R, [0.89, 1.01], 0.95, 1.7, [[1.24, 1.68, G1T], [1.11, 1.225, 'amb'], [0.97, 1.095, G1REV]], [[0.5, 1.26], [0.5, 1.46], [0.5, 1.66]]);
  for (const s of sides) { const p = h.sf.R(s * 0.66, 2.385); DT.cbox(p[0], 2.385, p[2] + 0.004, 0.3, 0.1, 0.05, 0.02, g5C.trim); B.lights.box(p[0], 2.385, p[2] + 0.026, 0.25, 0.062, 0.03, g5sir(s)); g5glow(glows, [p[0], 2.385, p[2] + 0.07], [0, 0, 1], s, 0.5); }
  g1rearBumper(h, R, [0, 0.45, 0.81, 0.87, 0.98, 1.09, 1.21, 1.33], (s) => (s < 0.83 ? 0.53 : 0.72), (s) => (s < 1.12 ? 0.3 : 0.5), (s) => (s < 0.83 ? 0.12 : s < 0.92 ? 0.08 : 0.04), [0.52, 0.7]);
  { const p = R(0, 0.53, 0); for (let k = -4; k < 4; k++) g1q4(DT, [[k, 0], [k, 1], [k + 0.62, 1], [k + 0.62, 0]].map(([a, b]) => [(a + 0.19) * 0.18, 0.536, p[2] + 0.015 + b * 0.085]), [0, 1, 0], g5C.tread); }
  for (const s of sides) g1sheet(DT, R, 1, 1, (i, j) => [s * (i ? 0.76 : 0.56), 0.4 + j * 0.035, 0.125], G1REF);
}
// חזית הקבינה: פנסים בשקע עם שני מקרנים זה מעל זה, פגוש כרום אחד שעוטף את הפינות עם שקע ללוחית וכיסי ערפל, שפה תחתונה, מראות גדולות וחלון דלת מעוגל
function g5face(h) {
  const { S, B, level, glows } = h, P = B.shell, D = B.detail, L = B.lights, F = g1wrap(h, -1, 0.05), y0 = 1.0, y1 = 1.41;
  if (level) {
    const H = level === 1, Q = (T, s, a, b, c, d, o, m) => g5patch(T, (u, v) => h.sf.F(s * g5mix(a, b, u), g5mix(c, d, v)), H ? 2 : 1, 1, o, m, [0, 0, -1]);
    for (const s of G5S) {
      Q(P, s, 0.72, 1.0, y0, y1, 0.02, G1FK); Q(L, s, 0.745, 0.9, 1.06, 1.34, 0.032, { m: 0, ...G1FL }); if (H) { Q(L, s, 0.74, 0.98, 1.36, 1.395, 0.032, { m: 0, ...G1W }); Q(L, s, 0.945, 0.98, 1.05, 1.36, 0.032, { m: 0, ...G1W }); }
      const p = h.sf.S(1.66, 1.6, s); g1farMir(h, s, p[0] + s * 0.22, 1.7, p[2] + 0.02, 0.19, 0.36, 0.13, { c: G1PL.c, m: 0 });
      P.box(s * 0.68, 0.6, -S.L / 2 - 0.03, 0.86, 0.3, 0.2, g5C.alu);
    }
    if (H) for (const y of [0.93, 1.1, 1.27]) g5patch(P, (u, v) => h.sf.F((u - 0.5) * 1.22, y - 0.02 + v * 0.04), 4, 1, 0.06, { m: 0, ...G1FS }, [0, 0, -1]);
    return;
  }
  const s0 = F.sX(0.72, 1.2), s1 = F.sD(0.25, 1.2), S1 = [0, 0.35, 0.65, 0.85, 1].map((t) => g5mix(s0, s1, t));
  g1clip(h, [[(x) => x - 0.72, (x, y, d) => 0.25 - d, (x, y) => y1 - y, (x, y) => y - y0]]);
  for (const s of G5S) {
    const M = g1lampBox(h, F, s, S1, () => y0, () => y1, 0.075);
    g5patch(L, (u, v) => M(s0 + 0.035 + u * 0.15, 1.065 + v * 0.28, -0.05).slice(0, 3), 1, 1, 0.001, G1LF, [0, 0, -1], (u, v) => [v * 0.88, u * 0.75]);
    g1ribbon(D, M, [[s0 + 0.018, 1.045], [s0 + 0.205, 1.045], [s0 + 0.205, 1.365], [s0 + 0.018, 1.365]], 0.014, -0.03, G1S, { closed: 1, th: 0.03 });
    g1ribbon(L, M, [[s0 + 0.02, 1.388], [s1 - 0.07, 1.388], [s1 - 0.045, 1.36], [s1 - 0.045, 1.08]], 0.026, -0.012, G1W, { th: 0.025 });
    g1ribbon(L, M, [[s0 + 0.24, 1.03], [s1 - 0.05, 1.03]], 0.028, -0.02, g1amb(s), { th: 0.02 });
    const p = F(s * (s0 + 0.11), 1.2, 0.02); glows.push({ p: p.slice(0, 3), n: [0, 0, -1], size: 0.6, g: LG.head, col: LIGHT_COLORS[0] });
    // הפגוש
    const e = F.sD(0.4, 0.6), Us = [0, 0.36, 0.4, 0.56, 0.84, 0.95, 1.06, g5mix(1.06, e, 0.5), e], Yv = [0.43, 0.49, 0.65, 0.72, 0.755], K = [0.11, 0.14, 0.14, 0.135, 0.1], N = Us.length - 1;
    g1sheet(D, F, N, 4, (i, j) => [s * Us[i], Yv[j], K[j] * (i < N - 1 ? 1 : i < N ? 0.9 : 0.55)], g5C.chrome, { th: 0.13, open: 'l', wall: g5C.trim, hole: (i, j) => (i === 0 && (j === 1 || j === 2)) || (i === 3 && j === 1) });
    const f = F(s * 0.7, 0.57, 0.09), n = f.slice(3); g1sheet(D, F, 1, 1, (i, j) => [s * (i ? 0.85 : 0.55), 0.48 + j * 0.18, 0.07], G1X); g1disc(D, f, n, 0.052, G1S, 12, 0.042); g1disc(L, f.map((v, k) => (k < 3 ? v - n[k] * 0.004 : v)), n, 0.043, { c: lin('#c8d0d6'), mr: [0.4, 0.06], g: LG.head }, 12);
    g1sheet(D, F, 4, 1, (i, j) => [s * [0, 0.4, 0.8, 1.02, 1.16][i], 0.29 + j * 0.15, j ? 0.09 : 0.05], G1PL, { th: 0.05, open: 'l' });
    D.cbox(s * (h.W / 2 + 0.03), 0.36, h.z(2.16), 0.2, 0.05, 1.24, 0.015, g5C.tread); D.box(s * (h.W / 2 - 0.02), 0.42, h.z(2.16), 0.06, 0.1, 1.2, g5C.trim); // מדרגת צד
    g1window(h, s, [[1.46, 2.42], [1.475, 2.56], [1.52, 2.66], [1.6, 2.715], [1.72, 2.74], [1.85, 2.74], [1.92, 2.72], [1.965, 2.66], [1.985, 2.57]], 2.83);
  }
  g1mirrorV(h, { d: 1.66, y: 1.52, w: 0.2, hh: 0.36, dep: 0.13, gap: 0.12, sail: [[1.45, 1.56, 1.78], [1.58, 1.58, 1.71], [1.7, 1.61, 1.64]] });
}
// מלבן עם פינות מעוגלות על מישור
const g5round = (T, at, u0, u1, v0, v1, r, o, a) => { const Y = [v0, v0 + r * 0.3, v0 + r, v1 - r, v1 - r * 0.3, v1], I = [r, r * 0.3, 0, 0, r * 0.3, r]; for (let k = 1; k < 6; k++) T.quad(at(u0 + I[k - 1], Y[k - 1], o), at(u1 - I[k - 1], Y[k - 1], o), at(u1 - I[k], Y[k], o), at(u0 + I[k], Y[k], o), a); };
const X5 = {
  g5sprint: {
    car(h) {
      const { level } = h;
      g5pod(h, level === 2 ? [[1.98, 2.44], [1.9, 2.5], [1.96, 2.67], [2.5, 2.85]] : [[1.98, 2.44], [1.9, 2.49], [1.96, 2.67], [2.5, 2.85]], 0.82, level === 2 ? 0.1 : 0.3, level === 2 ? 2 : level ? 4 : 14, g5C.white);
      g8amb(h);
    },
  },
  g5transit: {
    car(h) {
      const { B, level, glows, sf, z } = h, P = B.shell, D = B.detail;
      const y0 = sf.T(3.3, 0)[1];
      if (level) { P.box(0, y0 + 0.09, z(3.35), 1.1, 0.2, 1.1, g5C.dark); for (const s of G5S) { const x = s * 0.62, y = sf.T(2.2, 0.62)[1]; if (level === 1) B.lights.box(x, y + 0.07, z(2.2), 0.42, 0.12, 0.2, g5sir(s)); else for (const w of [-1, 1]) { const a = [x - w * 0.21, y - 0.02, z(2.2 + w * 0.1)], b = [x + w * 0.21, y - 0.02, z(2.2 + w * 0.1)]; B.lights.quad(a, b, [b[0], y + 0.13, z(2.2)], [a[0], y + 0.13, z(2.2)], g5sir(s)); } } }
      g8tamb(h);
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
    },
  },
  g5box: { cab: g5cab, back(h) { g5boxBody(h); return true; } },
};
void g5TK;


// ==================================================================================================================
// ---- קבוצה 6 ----
import * as g6T from './trim.js';
const g6mix = (a, b, t) => a + (b - a) * t, G6S = [-1, 1];
const g6m = (c, m, r) => ({ c: g6lin(c), mr: [m, r] }), g6f = (c) => ({ c: g6lin(c), m: 0 }), G6P = { c: [1, 1, 1], m: 1 }, G6PD = { c: [1, 1, 1], m: 1, ao: 0.62 };
const G6M = {
  black: g6m('#111316', 0.05, 0.4), gloss: g6m('#0a0b0d', 0.05, 0.12), void: g6m('#060708', 0, 0.85), alu: g6m('#c6ccd2', 0.85, 0.3), aluD: g6m('#7f868d', 0.8, 0.42), chrome: g6m('#e6eaee', 1, 0.09), plate: g6m('#aab1b7', 0.85, 0.36),
  slat: g6m('#d9dee2', 0.6, 0.34), slatD: g6m('#6d747a', 0.6, 0.45), rub: g6m('#17181a', 0, 0.86), red: g6m('#c8241c', 0, 0.45), white: g6m('#f1f1ee', 0, 0.45), yel: g6m('#e6d92c', 0, 0.45), hose: g6m('#e2d9bd', 0, 0.85), brass: g6m('#c9a24a', 0.9, 0.25), blue: g6m('#2a5fae', 0, 0.45),
};
const G6L = { tail: { c: g6lin('#b3141c'), mr: [0.02, 0.26], g: g6LG.tail }, rev: { c: g6lin('#ecebea'), mr: [0.2, 0.15], g: g6LG.rev }, head: { c: g6lin('#7d8894'), mr: [0.4, 0.06], g: g6LG.head }, drl: { c: [1, 1, 1], mr: [0, 0.3], g: g6LG.head }, plateR: { c: [1, 1, 1], mr: [0, 0.38], g: g6LG.plateR }, aux: { c: g6lin('#e9eef2'), mr: [0, 0.2], g: g6LG.aux }, amb: { c: g6lin('#ef8f1c'), mr: [0, 0.2], g: g6LG.aux } };
const g6ind = (sx) => ({ c: g6lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? g6LG.indL : g6LG.indR }), g6sir = (sx) => ({ c: g6lin(sx < 0 ? '#b01212' : '#1236b8'), mr: [0, 0.1], g: sx < 0 ? g6LG.sirA : g6LG.sirB });
// מרובע שפונה ל-n
const g6q = (B, a, b, c, d, n, at) => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const f = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  if (f < 0) B.quad(a, d, c, b, at); else B.quad(a, b, c, d, at);
};
const g6tri = (B, [a, b, c], n, at) => { const u = b.map((q, i) => q - a[i]), v = c.map((q, i) => q - a[i]), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...w) < 1e-5) return; for (const p of w[0] * n[0] + w[1] * n[1] + w[2] * n[2] < 0 ? [a, c, b] : [a, b, c]) B.vert(p[0], p[1], p[2], n[0], n[1], n[2], at); };
// קופסה עם חמש פאות או פחות: skip — אותיות של פאות מיותרות (l r t b f n: שמאל ימין למעלה למטה חזית אחור)
const g6box = (B, x0, x1, y0, y1, z0, z1, at, skip = '') => {
  const q = (k, a, b, c, d, n) => { if (!skip.includes(k)) g6q(B, a, b, c, d, n, at); };
  q('l', [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0]); q('r', [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
  q('t', [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]); q('b', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  q('f', [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]); q('n', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
};
// דופן עם פתחים: ys — שורות (שם הדופן נשברת), bays — [za, zb, ya, yb]. at3(z, y, dep) → נקודה (dep פנימה)
function g6wall(B, at3, n, z0, z1, ys, bays, at, atLo) {
  const cut = [...new Set([z0, z1, ...bays.flatMap((b) => [b[0], b[1]])])].filter((z) => z >= z0 && z <= z1).sort((a, b) => a - b);
  for (let i = 1; i < cut.length; i++) {
    const za = cut[i - 1], zb = cut[i], zm = (za + zb) / 2; if (zb - za < 1e-4) continue;
    const hole = bays.filter((b) => zm > b[0] && zm < b[1]).map((b) => [b[2], b[3]]).sort((a, b) => a[0] - b[0]);
    let p = ys[0]; const span = [];
    for (const [a, b] of hole) { if (a > p + 1e-4) span.push([p, a]); p = Math.max(p, b); }
    if (p < ys[ys.length - 1] - 1e-4) span.push([p, ys[ys.length - 1]]);
    for (const [a, b] of span) { const yy = [a, ...ys.filter((y) => y > a + 1e-4 && y < b - 1e-4), b]; for (let k = 1; k < yy.length; k++) g6q(B, at3(za, yy[k - 1], 0), at3(zb, yy[k - 1], 0), at3(zb, yy[k], 0), at3(za, yy[k], 0), n, k === 1 && a === ys[0] && atLo ? atLo : at); }
  }
}
// דפנות השקע של פתח
const g6reveal = (B, at3, [a, b, c, d], dep, at, nz) => {
  g6q(B, at3(a, c, 0), at3(b, c, 0), at3(b, c, dep), at3(a, c, dep), [0, 1, 0], at); g6q(B, at3(a, d, 0), at3(b, d, 0), at3(b, d, dep), at3(a, d, dep), [0, -1, 0], at);
  g6q(B, at3(a, c, 0), at3(a, d, 0), at3(a, d, dep), at3(a, c, dep), nz, at); g6q(B, at3(b, c, 0), at3(b, d, 0), at3(b, d, dep), at3(b, c, dep), nz.map((q) => -q), at);
};
// תריס: k שלבים; sh — כמה מהשלב הוא החריץ הכהה שביניהם
function g6shut(B, at3, [a, b, c, d], dep, n, k, sh, A1 = G6M.slat, A2 = G6M.slatD) {
  const h = (d - c) / k;
  for (let i = 0; i < k; i++) { const y = c + i * h, m = y + h * sh; g6q(B, at3(a, y, dep + 0.006), at3(b, y, dep + 0.006), at3(b, m, dep), at3(a, m, dep), n, A2); g6q(B, at3(a, m, dep), at3(b, m, dep), at3(b, y + h, dep), at3(a, y + h, dep), n, A1); }
}
// תריס עמוק: כל שלב הוא צלע קמורה (פאה שפונה מעט למטה, שיפוע עליון) וחריץ כהה תחתיה; מסילות צד ותיבת גלילה בולטות, מוט ידית וסף
function g6shutD(D, at3, [a, b, c, d], n, ez, k) {
  const g = 0.035, y0 = c + 0.075, y1 = d - 0.05, hh = (y1 - y0) / k, q = (za, zb, ya, da, yb, db, at, m = n) => g6q(D, at3(za, ya, da), at3(zb, ya, da), at3(zb, yb, db), at3(za, yb, db), m, at);
  for (let i = 0; i < k; i++) { const y = y0 + i * hh; q(a + g, b - g, y, 0.07, y + hh * 0.16, 0.052, G6M.slatD); q(a + g, b - g, y + hh * 0.16, 0.052, y + hh * 0.68, 0.046, G6M.slat); q(a + g, b - g, y + hh * 0.68, 0.046, y + hh, 0.066, G6M.slat); }
  for (const [za, zb, zi] of [[a, a + g, a + g], [b - g, b, b - g]]) { q(za, zb, c, -0.012, d, -0.012, G6M.aluD); for (const zz of [za, zb]) { const o = zz === zi ? 0.075 : 0; g6q(D, at3(zz, c, -0.012), at3(zz, d, -0.012), at3(zz, d, o), at3(zz, c, o), ez.map((v) => v * (zz === za ? -1 : 1)), zz === zi ? G6M.black : G6M.aluD); } }
  q(a, b, d - 0.05, 0.004, d, 0.004, G6M.black); g6q(D, at3(a, d - 0.05, 0.004), at3(b, d - 0.05, 0.004), at3(b, d - 0.05, 0.07), at3(a, d - 0.05, 0.07), [0, -1, 0], G6M.void);
  q(a + g, b - g, c + 0.012, 0.03, c + 0.075, 0.03, G6M.alu); g6q(D, at3(a + g, c + 0.075, 0.03), at3(b - g, c + 0.075, 0.03), at3(b - g, c + 0.075, 0.07), at3(a + g, c + 0.075, 0.07), [0, 1, 0], G6M.alu);
  const m = (a + b) / 2, w = Math.min(0.3, (b - a) * 0.32), p = (z, y, o) => at3(z, y, o); // מוט הידית על שתי רגליים
  D.sweep([p(m - w, c + 0.045, 0.03), p(m - w, c + 0.045, -0.014), p(m + w, c + 0.045, -0.014), p(m + w, c + 0.045, 0.03)], 0.011, G6M.black, { seg: 5, ref: [0, 1, 0] });
}
// קשת הגלגל: הדופן שבין הקשת לבין y1, והטבעת המודגשת סביבה
function g6arch(B, x, sx, zc, cy, R, y0, y1, at, seg) {
  const n = [sx, 0, 0], P = (t) => [x, Math.max(y0, cy + Math.sin(t) * R), zc - Math.cos(t) * R];
  for (let i = 0; i < seg; i++) { const a = P((i / seg) * Math.PI), b = P(((i + 1) / seg) * Math.PI); g6q(B, a, b, [x, y1, b[2]], [x, y1, a[2]], n, at); }
}
function g6ring(B, X, sx, zc, cy, R0, R1, yLo, out, at, seg, lip) {
  const pt = (t, R, o, k) => { const c = Math.cos(t), q = Math.sin(t), y = Math.max(yLo, cy + q * R), z = zc - c * R; return [sx * (X(zc - c * (R1 + 0.02), Math.max(cy + q * (R1 + 0.02), yLo)) + o - k), y, z]; }; // הרוחב נדגם מחוץ לקשת
  const S0 = -0.2, S1 = Math.PI + 0.2;
  for (let i = 0; i < seg; i++) {
    const a = g6mix(S0, S1, i / seg), b = g6mix(S0, S1, (i + 1) / seg), m = (a + b) / 2;
    g6q(B, pt(a, R0, out, 0), pt(b, R0, out, 0), pt(b, R1, out * 0.7, 0), pt(a, R1, out * 0.7, 0), [sx, 0, 0], at);
    if (lip) { g6q(B, pt(a, R1, out * 0.7, 0), pt(b, R1, out * 0.7, 0), pt(b, R1 + 0.004, 0, 0.004), pt(a, R1 + 0.004, 0, 0.004), [0.3 * sx, Math.sin(m), -Math.cos(m)], at); g6q(B, pt(a, R0, out, 0), pt(b, R0, out, 0), pt(b, R0, 0, 0.12), pt(a, R0, 0, 0.12), [0, -Math.sin(m), Math.cos(m)], at); }
  }
}
// שפת הגג: רצועה לאורך z בין נקודות [x, y] עם נורמל משותף (עיגול)
function g6roof(B, P, za, zb, at, back = 0) {
  const nr = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  nr[0] = [1, 0]; nr[P.length - 1] = [0, 1];
  for (const s of G6S) for (let i = 1; i < P.length; i++) {
    const [a, b, na, nb] = [P[i - 1], P[i], nr[i - 1], nr[i]], v = (p, n, z) => B.vert(s * p[0], p[1], z, s * n[0], n[1], 0, at);
    const T = [[a, na, za], [b, nb, za], [b, nb, zb], [a, na, za], [b, nb, zb], [a, na, zb]];
    for (let t = 0; t < 6; t += 3) { const q = T.slice(t, t + 3); if (s < 0) q.reverse(); for (const [p, n, z] of q) v(p, n, z); }
  }
  void back;
}
const g6glow = (glows, p, n, g, size, omni) => glows.push({ p, n, size, g, col: g === g6LG.aux ? '#fff0d8' : g6LC[g], omni });
// גלגלי הגומי הפנימיים, השלדה והכנפיים — truckChassis של trim.js

// ---- כבאית הסולם: מרכב באותו חתך של הקבינה ----
const G6RT = { ys: [0.46, 1.66, 2.72], prof: [[1.2065, 2.72], [1.168, 2.78], [1.087, 2.806], [0.6, 2.828], [0, 2.838]] };
const g6rtX = (y) => (y <= 1.66 ? 1.238 : 1.238 - (y - 1.66) * 0.0297);
function g6rtBack(h) {
  const { S, info, B, glows, level } = h, p = g6T.truckPlan(info), z0 = p.z0 - 0.13, z1 = p.z1, zr = p.zr, r = p.r, full = level === 0, P = B.shell, D = full ? B.detail : P, ch = 0.07, zc = z1 - (level === 2 ? 0 : ch), L2 = S.L / 2;
  const M = full ? G6M : { ...G6M, black: g6f('#111316'), gloss: g6f('#0b0c0e'), slat: g6f('#cfd5da'), slatD: g6f('#6d747a'), void: g6f('#060708'), alu: g6f('#b9c0c6'), white: g6f('#f1f1ee'), yel: g6f('#e6d92c'), red: g6f('#c8241c') };
  const yA = 1.14, R = r + 0.07, lo = G6RT.ys[0], y1 = 2.3, dep = 0.075;
  const bays = [[z0 + 0.14, z0 + 1.06, 0.56, y1], [z0 + 1.13, zr - R - 0.1, 0.56, y1], [zr - R - 0.02, zr + R + 0.02, yA + 0.09, y1], [zr + R + 0.1, zc - 0.07, 0.56, y1]];
  if (full) { p.lid = 1.1; g6T.truckChassis(p, info, B, { tanks: false }); } else if (level === 1) P.box(0, 0.62, (z0 + z1) / 2, 1.5, 0.4, z1 - z0 - 0.1, M.black);
  for (const s of G6S) {
    const at3 = (z, y, d) => [s * (g6rtX(y) - d), y, z], n = [s, 0, 0], hole = [zr - R, zr + R, lo, yA];
    if (level < 2) {
      g6wall(P, at3, n, z0, zc, G6RT.ys, full ? [...bays, hole] : [hole], G6P, G6PD);
      g6arch(P, s * g6rtX(1), s, zr, r, R, lo, yA, G6P, full ? 10 : 4);
      if (full) for (const b of bays) { g6reveal(D, at3, b, dep, M.black, [0, 0, 1]); g6shutD(D, at3, b, n, [0, 0, 1], Math.round((b[3] - b[2]) / 0.125)); }
      else for (const b of bays) g6q(P, at3(b[0], b[2], -0.026), at3(b[1], b[2], -0.026), at3(b[1], b[3], -0.026), at3(b[0], b[3], -0.026), n, M.slat);
    } else {
      g6q(P, at3(z0, yA, 0), at3(zc, yA, 0), at3(zc, 2.72, 0), at3(z0, 2.72, 0), n, G6P);
      for (const [a, b] of [[z0, zr - R], [zr + R, zc]]) g6q(P, at3(a, lo, 0), at3(b, lo, 0), at3(b, yA, 0), at3(a, yA, 0), n, G6PD);
      for (const b of [[bays[0][0], bays[1][1], 0.56, y1], bays[2], bays[3]]) g6q(P, at3(b[0], b[2], -0.026), at3(b[1], b[2], -0.026), at3(b[1], b[3], -0.026), at3(b[0], b[3], -0.026), n, M.slat);
    }
    if (level < 2) g6ring(D, () => g6rtX(1), s, zr, r, R - 0.012, R + 0.1, lo - 0.03, 0.028, M.black, full ? 12 : 5, full);
    // הפינה האחורית המשופעת, ופס אור הזירה בשפת הגג
    if (level < 2) for (const [a, b] of [[lo, 1.66], [1.66, 2.72]]) g6q(P, at3(zc, a, 0), at3(zc, b, 0), [s * (g6rtX(b) - ch), b, z1], [s * (g6rtX(a) - ch), a, z1], [s, 0, 1], G6P);
    if (level < 2) {
      g6box(D, s > 0 ? 1.19 : -1.222, s > 0 ? 1.222 : -1.19, 2.655, 2.725, z0 + 0.1, zc - 0.05, M.gloss, s > 0 ? 'l' : 'r');
      for (const [a, b] of full ? [[z0 + 0.2, z0 + 1.0], [zr - 0.4, zr + 0.4], [zc - 0.95, zc - 0.15]] : [[z0 + 0.2, zc - 0.15]]) g6q(B.lights, [s * 1.226, 2.67, a], [s * 1.226, 2.67, b], [s * 1.226, 2.71, b], [s * 1.226, 2.71, a], n, G6L.aux);
      if (full) for (const [z, c] of [[z0 + 1.2, s], [zc - 1.15, -s]]) { g6q(B.lights, [s * 1.227, 2.668, z - 0.11], [s * 1.227, 2.668, z + 0.11], [s * 1.227, 2.713, z + 0.11], [s * 1.227, 2.713, z - 0.11], n, g6sir(c)); g6glow(glows, [s * 1.26, 2.69, z], n, c < 0 ? g6LG.sirA : g6LG.sirB, 0.4); }
    }
  }
  // הגג והקצה האחורי שלו
  const Pf = level === 2 ? [G6RT.prof[0], G6RT.prof[2], G6RT.prof[4]] : G6RT.prof, Pb = level === 2 ? Pf : Pf.map(([x, y], i) => [Math.max(0, x - ch), i ? y - 0.05 : y]);
  g6roof(P, Pf, z0, zc, G6P);
  if (level < 2) for (const s of G6S) for (let i = 1; i < Pf.length; i++) g6q(P, [s * Pf[i - 1][0], Pf[i - 1][1], zc], [s * Pf[i][0], Pf[i][1], zc], [s * Pb[i][0], Pb[i][1], z1], [s * Pb[i - 1][0], Pb[i - 1][1], z1], [0, 0.7, 0.7], G6P);
  // הגב: תריס המשאבה, שני עמודי פנסים, שברון, לוחית
  const bx = 0.66, b0 = 0.98, b1 = 2.3, Bk = (x, y, d) => [x, y, z1 - d], nb = [0, 0, 1], X1 = (y) => g6rtX(y) - (level === 2 ? 0 : ch);
  const back = (xa, xb, ya, yb, at, o = 0, T = P) => g6q(T, Bk(xa, ya, -o), Bk(xb, ya, -o), Bk(xb, yb, -o), Bk(xa, yb, -o), nb, at);
  for (const s of G6S) for (const [a, b] of [[lo, 1.66], [1.66, 2.72]]) g6q(P, Bk(s * bx, a, 0), Bk(s * X1(a), a, 0), Bk(s * X1(b), b, 0), Bk(s * bx, b, 0), nb, G6P);
  back(-bx, bx, lo, b0, G6P); back(-bx, bx, b1, 2.72, G6P);
  for (const s of G6S) for (let i = 1; i < Pb.length; i++) g6q(P, Bk(s * Pb[i - 1][0], 2.72, 0), Bk(s * Pb[i - 1][0], Pb[i - 1][1], 0), Bk(s * Pb[i][0], Pb[i][1], 0), Bk(s * Pb[i][0], 2.72, 0), nb, G6P);
  if (full) {
    const bb = [-bx, bx, b0, b1]; g6reveal(D, Bk, bb, 0.075, M.black, [1, 0, 0]); g6shutD(D, Bk, bb, nb, [1, 0, 0], 10);
    // מאחזים אנכיים, ומדרך עם פס זוהר בכל צד
    for (const s of G6S) D.sweep([[s * 0.73, 1.05, z1], [s * 0.73, 1.08, z1 + 0.06], [s * 0.73, 1.87, z1 + 0.06], [s * 0.73, 1.9, z1]], 0.014, G6M.chrome, { seg: 6, ref: [1, 0, 0] });
  } else back(-bx + 0.03, bx - 0.03, b0 + 0.03, b1 - 0.02, M.slat, 0.012);
  for (const s of G6S) {
    // עמוד: מסגרת שחורה, זנב גבוה, איתות, רוורס, ומעליהם מהבהב
    const xa = s * 0.8, xb = s * 1.09, o = full ? 0.006 : 0.012;
    if (full) { const [x0, x1] = s > 0 ? [0.79, 1.1] : [-1.1, -0.79]; g6box(D, x0, x1, 0.96, 2.32, z1, z1 + 0.035, M.gloss, 'fn'); g6box(D, x0, x1, 1.505, 1.525, z1, z1 + 0.05, M.black, 'f'); g6box(D, x0, x1, 1.83, 1.99, z1, z1 + 0.045, M.black, 'f'); } if (level < 2) back(xa, xb, 0.98, 2.3, M.gloss, o, D);
    g6T.patch(B.lights, (u, v) => [s * g6mix(0.83, 1.06, u), g6mix(1.02, 1.5, v), z1], 1, 1, level === 2 ? 0.014 : 0.018, G6L.tail, nb, (u, v) => [u, v]);
    if (level < 2) { back(s * 0.83, s * 1.06, 1.53, 1.67, g6ind(s), 0.018, B.lights); back(s * 0.83, s * 1.06, 1.7, 1.8, G6L.rev, 0.018, B.lights); back(s * 0.83, s * 1.06, 2.02, 2.27, g6sir(-s), 0.018, B.lights); }
    g6glow(glows, [s * 0.95, 1.26, z1 + 0.05], nb, g6LG.tail, 0.5); g6glow(glows, [s * 0.95, 2.14, z1 + 0.05], nb, s > 0 ? g6LG.sirA : g6LG.sirB, 0.5);
    if (level < 2) for (let k = 0; k < (full ? 5 : 3); k++) { const w = 1.1 / (full ? 5 : 3), a = k * w + 0.02; g6q(P, [s * a, 0.92, z1 + 0.004], [s * (a + w * 0.5), 0.92, z1 + 0.004], [s * Math.min(1.14, a + w * 0.5 + 0.2), 0.5, z1 + 0.004], [s * Math.min(1.14, a + 0.2), 0.5, z1 + 0.004], nb, M.yel); }
  }
  back(-0.29, 0.29, 0.69, 0.84, M.black, 0.012, D); g6T.patch(B.lights, (u, v) => [g6mix(-0.26, 0.26, u), 0.71 + v * 0.11, z1], 1, 1, 0.018, G6L.plateR, nb, (u, v) => [u, v]);
  if (level < 2) g6box(D, -1.14, 1.14, 0.33, 0.45, z1 - 0.12, z1 + 0.1, M.black, 'f');
  if (full) { // מדרך מחוספס, קצות פגוש עם מחזירי אור, ושקע סביב הלוחית
    g6box(D, -1.1, 1.1, 0.45, 0.462, z1 + 0.012, z1 + 0.09, M.plate, 'bf'); for (const s of G6S) { D.cbox(s * 1.05, 0.39, z1 + 0.07, 0.2, 0.15, 0.09, 0.02, G6M.black); g6q(B.lights, [s * 0.98, 0.36, z1 + 0.117], [s * 1.12, 0.36, z1 + 0.117], [s * 1.12, 0.41, z1 + 0.117], [s * 0.98, 0.41, z1 + 0.117], nb, G6L.tail); }
    g6box(D, -0.31, 0.31, 0.84, 0.865, z1, z1 + 0.045, M.black, 'f'); g6box(D, -0.31, 0.31, 0.668, 0.69, z1, z1 + 0.035, M.black, 'f'); for (const s of G6S) g6box(D, s * 0.3 - 0.012, s * 0.3 + 0.012, 0.69, 0.84, z1, z1 + 0.035, M.black, 'ftb');
  }
  // הסולם: שני חלקים נמוכים על עריסה, בין שתי מסילות של הגג
  const za = -L2 + 1.5, zb = z1 - 0.12, y0 = 2.9;
  if (!full) { P.box(0, y0 + 0.06, (za + zb) / 2, 0.76, 0.12, zb - za, M.alu); return true; }
  for (const [w, y, a, b, q] of [[0.36, y0, za + 0.55, zb, 17], [0.26, y0 + 0.1, za, zb - 0.9, 16]]) {
    for (const s of G6S) { D.cbox(s * w, y, (a + b) / 2, 0.04, 0.085, b - a, 0.01, G6M.alu, { bot: G6M.aluD }); }
    for (let k = 0; k <= q; k++) g6box(D, -w, w, y - 0.014, y + 0.014, g6mix(a + 0.06, b - 0.06, k / q) - 0.014, g6mix(a + 0.06, b - 0.06, k / q) + 0.014, G6M.aluD, 'lrb');
  }
  D.cyl(0, 2.86, zb - 0.85, 0.42, 0.38, 0.07, 'y', G6M.black, 16); D.cbox(0, 2.89, za + 0.8, 1.0, 0.05, 0.16, 0.012, G6M.black);
  for (const s of G6S) D.cbox(s * 0.62, 2.87, (z0 + zc) / 2, 0.06, 0.07, zc - z0 - 0.2, 0.02, G6M.black);
  void L2;
  return true;
}
function g6rtCab(h) {
  const { S, info, B, glows, sf, level, z } = h, full = level === 0, D = full ? B.detail : B.shell, bl = full ? G6M.gloss : g6f('#0b0c0e'), FW = [0, 0, -1];
  // המהבהבים בשפת הגג: פס שחור שעוטף את החזית, ובו אדום וכחול
  const y = 2.715, F = (x) => { const d = sf.frontD(Math.abs(x), y); return [x, y, z(d == null ? 0.4 : d)]; };
  const f = (o, a, b) => (u, v) => { const x = g6mix(a, b, u), q = F(x); return [x, y - 0.045 + v * 0.09, q[2] - o]; };
  g6T.patch(D, f(0.02, -1.0, 1.0), full ? 12 : 2, 1, 0, bl, FW);
  if (full) { g6T.patch(D, (u, v) => { const q = f(0.02, -1.0, 1.0)(u, 1); return [q[0], q[1], q[2] + v * 0.16]; }, 12, 1, 0, bl, [0, 1, 0]); g6T.patch(D, (u, v) => { const q = f(0.02, -1.0, 1.0)(u, 0); return [q[0], q[1], q[2] + v * 0.05]; }, 12, 1, 0, bl, [0, -1, 0]); }
  for (const s of G6S) { const g = s < 0 ? g6LG.sirA : g6LG.sirB; g6T.patch(B.lights, (u, v) => { const q = f(0.026, s * 0.34, s * 0.97)(u, 0.18 + v * 0.64); return q; }, full ? 5 : 1, 1, 0, g6sir(s), FW); g6glow(glows, [s * 0.66, y, F(0.66)[2] - 0.08], [0, 0.3, -1], g, 0.6, true); }
  if (level < 2) for (const s of G6S) g6ring(D, (zz, yy) => sf.sideX(Math.max(0.05, Math.min(S.L - 0.05, zz + S.L / 2)), Math.max(yy, S.gc + 0.12)), s, z(S.dA), S.r, S.ra - 0.012, S.ra + 0.1, S.gc + 0.02, 0.028, full ? G6M.black : g6f('#111316'), full ? 12 : 5, full);
  // המסכה: העמודים הקדמיים שחורים — השמשה וחלון הדלת נראים כזכוכית אחת; ופס כהה שממשיך את פס האור של המרכב
  const row = (d, k, o) => { const q = S.section(d).pts, i = Math.min(24, Math.floor(k)), t = k - i, x = g6mix(q[i][0], q[i + 1][0], t), yy = g6mix(q[i][1], q[i + 1][1], t); return [x + o, yy + o * 0.4, z(d) - o]; };
  for (const s of G6S) {
    const pil = (u, v) => { const q = row(g6mix(S.k0 - 0.03, S.k1 + 0.02, u), 11 + v * 7.4, full ? 0.004 : 0.012); return [s * q[0], q[1], q[2]]; };
    if (full) g6T.patch(B.shell, pil, 5, 7, 0, g6f('#0a0b0d'), [s, 0, -1]);
    else if (level === 1) for (const [u, v] of [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) { const q = [pil(u, v), pil(u + 0.5, v), pil(u + 0.5, v + 0.5), pil(u, v + 0.5)]; for (const t of [[0, 1, 2], [0, 2, 3]]) g6tri(D, t.map((k) => q[k]), [s * 0.8, 0, -0.6], g6f('#0a0b0d')); } // נורמל אחיד: בקצה התחתון הרשת מתכווצת לנקודה
    if (level < 2) g6T.patch(D, (u, v) => { const q = sf.S(g6mix(0.5, S.L - 0.03, u), 2.655 + v * 0.07, s); return [q[0] + s * 0.008, q[1], q[2]]; }, full ? 6 : 2, 1, 0, bl, [s, 0, 0]);
    if (level < 2) for (const [a, b] of [[0.62, 1.3], [2.1, 3.2]]) g6T.patch(B.lights, (u, v) => { const q = sf.S(g6mix(a, b, u), 2.67 + v * 0.04, s); return [q[0] + s * 0.013, q[1], q[2]]; }, 1, 1, 0, G6L.aux, [s, 0, 0]);
    // מראות של אוטובוס: זרוע מראש העמוד, תלויה לפני הפינה
    const m = [s * 1.33, 1.98, z(-0.02)], from = g6T.nowAt(B), e = sf.S(0.4, 2.42, s);
    if (full) { // על מסגרת הדלת, וזזות איתה
      D.sweep([[e[0] - s * 0.02, 2.42, e[2]], [s * 1.27, 2.52, z(0.2)], [s * 1.33, 2.5, z(0.02)], [m[0], 2.3, m[2]]], [0.03, 0.03, 0.028, 0.026], G6M.black, { seg: 7 });
      D.cbox(m[0], m[1] + 0.1, m[2], 0.2, 0.42, 0.11, 0.04, G6M.black); D.cbox(m[0], m[1] - 0.22, m[2], 0.19, 0.17, 0.1, 0.035, G6M.black);
      for (const [a, b] of [[-0.09, 0.28], [-0.29, -0.15]]) g6q(D, [m[0] - 0.08, m[1] + a, m[2] + 0.0565], [m[0] + 0.08, m[1] + a, m[2] + 0.0565], [m[0] + 0.08, m[1] + b, m[2] + 0.0565], [m[0] - 0.08, m[1] + b, m[2] + 0.0565], [0, 0, 1], g6m('#a9b8c4', 0.55, 0.06));
      g6q(B.lights, [m[0] - 0.05, m[1] + 0.24, m[2] - 0.058], [m[0] + 0.05, m[1] + 0.24, m[2] - 0.058], [m[0] + 0.05, m[1] + 0.27, m[2] - 0.058], [m[0] - 0.05, m[1] + 0.27, m[2] - 0.058], FW, g6ind(s)); g6T.markDoor(B, from, s < 0 ? 1 : 2);
    } else if (level === 1) { D.box(m[0], m[1], m[2], 0.2, 0.62, 0.1, g6f('#111316')); D.box(s * 1.2, 2.5, z(0.14), 0.1, 0.05, 0.36, g6f('#111316')); }
  }
  const zf6 = (x) => Math.min(...[1.06, 1.12, 1.17, 1.21, 1.25].map((y) => sf.F(x, y)[2])); // הנקודה הכי קדמית של החרטום בגובה המסכה
  if (level < 2) { // המסכה: לוח אחד שעולה ישר אל השמשה, ומדף כהה מעליו
    const at = (u) => { const x = (u - 0.5) * 2.32; return [x, zf6(x) - (full ? 0.012 : 0.05)]; }, nu = full ? 14 : 5;
    g6T.patch(D, (u, v) => { const [x, zz] = at(u); return [x, g6mix(full ? 1.06 : 1.045, 1.36, v), zz + v * 0.012]; }, nu, 1, 0, bl, FW);
    g6T.patch(D, (u, v) => { const [x, zz] = at(u); return [x, 1.36 + v * 0.015, zz + 0.012 + v * 0.17]; }, nu, 1, 0, bl, [0, 1, 0]);
  }
  if (level < 2) for (const s of G6S) { // המסכה עוטפת את הפינה, ולא נגמרת כלוח
    const xe = 1.16, z0 = zf6(xe) - (full ? 0.012 : 0.05), ds = full ? [0.27, 0.3] : [0.3], Z = [[xe, z0], ...ds.map((d) => [sf.sideX(d, 1.2) + 0.006, z(d)])];
    for (let i = 1; i < Z.length; i++) g6q(D, [s * Z[i - 1][0], full ? 1.06 : 1.045, Z[i - 1][1]], [s * Z[i][0], full ? 1.06 : 1.045, Z[i][1]], [s * Z[i][0], 1.375, Z[i][1]], [s * Z[i - 1][0], 1.375, Z[i - 1][1] + 0.012], [s, 0, -0.5], bl);
  }
  // הפגוש: שפה צבועה בולטת, גריל בשקע עם להבים, פנסי ערפל בכיסים וחצאית שחורה
  const T4 = full ? D : B.shell, blk = full ? G6M.black : g6f('#17191c'), X = full ? [0, 0.45, 0.8, 1.0, 1.12] : [0, 0.8, 1.1], end = [0.3];
  if (level < 2) {
    g4band(B.shell, g4line(h, 0.6, X, end), 0.555, 0.6, full ? [0.075, 0.06] : 0.09, G6P, { ends: 1, bot: g6f('#0a0b0d') });
    g4band(T4, g4line(h, 0.4, X, end), 0.27, 0.39, full ? [0.045, 0.08] : [0.06, 0.09], blk, { ends: 1 });
  }
  if (!full) return;
  for (const y of [0.425, 0.465, 0.505]) g4band(D, g4line(h, y, [0, 0.45, 0.78]), y - 0.007, y + 0.012, [0.055, 0.03], G6M.aluD, { ends: 1 });
  for (const s of G6S) {
    g4band(B.shell, g4line(h, 0.47, [0.78, 0.86]), 0.385, 0.56, [0.078, 0.074], G6P, { ends: 1, one: s });
    g4band(B.shell, g4line(h, 0.47, [1.1, 1.15], end), 0.385, 0.56, [0.078, 0.074], G6P, { ends: 1, one: s });
    g6T.patch(D, (u, v) => { const q = sf.F(s * g6mix(0.85, 1.11, u), g6mix(0.385, 0.56, v)); return [q[0], q[1], q[2] - 0.012]; }, 3, 1, 0, G6M.void, FW);
    g6T.patch(B.lights, (u, v) => { const q = sf.F(s * g6mix(0.88, 1.08, u), g6mix(0.41, 0.53, v)); return [q[0], q[1], q[2] - 0.03]; }, 2, 1, 0, G6L.head, FW, (u, v) => [u, v]);
    // הפנס: גבה שחורה בולטת מעליו ומסגרת תחתיו
    g4band(D, g4line(h, 1.05, [0.58, 0.8, 1.0, 1.13]), 1.035, 1.062, [0.05, 0.04], G6M.gloss, { ends: 1, one: s });
    g4band(D, g4line(h, 0.83, [0.58, 0.8, 1.0, 1.13]), 0.815, 0.838, [0.022, 0.03], G6M.gloss, { ends: 1, one: s });
    g4band(D, g4line(h, 0.94, [0.575, 0.6]), 0.815, 1.05, 0.03, G6M.gloss, { ends: 1, one: s });
  }
  // מסגרת הלוחית
  { const q = (x, y) => sf.F(x, y)[2]; for (const [x0, x1, y0, y1] of [[-0.3, 0.3, 0.788, 0.806], [-0.3, 0.3, 0.638, 0.654], [-0.3, -0.28, 0.654, 0.788], [0.28, 0.3, 0.654, 0.788]]) g6box(D, x0, x1, y0, y1, q((x0 + x1) / 2, 0.66) - 0.04, q(0.3, 0.66) + 0.02, G6M.black, 'n'); }
  g3wipers(h, (x, k) => sf.F(x, 1.4 + k * 0.22), [[-0.95, -0.12, 0.45], [0.02, 0.86, 0.45]]);
  // השלט על המסכה, ושני הבזקים קטנים מתחת לפנסים
  g6T.patch(B.lights, (u, v) => { const x = (u - 0.5) * 1.0; return [x, 1.09 + v * 0.23, zf6(x) - 0.022 + v * 0.01]; }, 8, 1, 0, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, FW, (u, v) => g6D('fire', 1 - u, v));
  // סף ומדרגה תחתונה מוארת בצבע צהוב מתחת לכל דלת
  for (const s of G6S) for (const [a, b] of [[0.42, 1.26], [2.62, 3.38]]) { const x = sf.sideX((a + b) / 2, 0.42); g6box(D, s > 0 ? x - 0.1 : -x - 0.03, s > 0 ? x + 0.03 : -x + 0.1, 0.36, 0.42, z(a), z(b), G6M.plate, s > 0 ? 'l' : 'r'); }
}
// ---- כבאית המים: פגוש ארוך, גשר אורות, פאנל משאבה, תותח, מרכב נמוך וארגז צינורות פתוח ----
function g6usCab(h) {
  const { S, info, B, glows, sf, level, z } = h, full = level === 0, D = full ? B.detail : B.shell, FW = [0, 0, -1], pad = info.d.pad || 0.5, zb = -S.L / 2 - pad;
  const chrome = full ? G6M.chrome : g6f('#c3c9cf'), black = full ? G6M.black : g6f('#111316'), plate = full ? G6M.plate : g6f('#9aa1a7');
  // הפגוש: קורת פלדה מעוגלת, מדרך מחוספס מעליה, ומגרעת לצינור
  if (full) {
    D.cbox(0, 0.62, zb + 0.13, 2.5, 0.36, 0.26, 0.06, chrome, { bot: G6M.aluD }); for (const s of G6S) D.cbox(s * 1.2, 0.62, zb + 0.34, 0.1, 0.34, 0.42, 0.04, chrome, { bot: G6M.aluD });
    D.cbox(0, 0.805, zb + 0.29, 2.42, 0.03, 0.5, 0.01, plate); D.cbox(0, 0.5, zb + 0.34, 2.2, 0.26, 0.34, 0.03, black);
    for (let k = 0; k < 6; k++) g6box(D, -0.42, 0.42, 0.823, 0.838 + (k % 2) * 0.006, zb + 0.08 + k * 0.07, zb + 0.13 + k * 0.07, k % 2 ? G6M.hose : G6M.yel, 'b'); // צינור מקופל במגש
    for (const s of G6S) { D.sweep([[s * 0.46, 0.82, zb + 0.06], [s * 0.46, 0.9, zb + 0.06], [s * 0.46, 0.9, zb + 0.44], [s * 0.46, 0.82, zb + 0.44]], 0.014, G6M.chrome, { seg: 5 }); }
    // סירנה מכנית מימין, ושני צופרי אוויר משמאל
    D.sweep([[-0.62, 0.96, zb + 0.4], [-0.62, 0.96, zb + 0.3], [-0.62, 0.96, zb + 0.14], [-0.62, 0.96, zb + 0.05]], [0.07, 0.115, 0.125, 0.105], G6M.chrome, { seg: 9, cap0: 'flat' }); D.cyl(-0.62, 0.96, zb + 0.056, 0.09, 0.09, 0.02, 'z', G6M.void, 9); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, c = Math.cos(a) * 0.09, q = Math.sin(a) * 0.09, e = 0.07; g6q(D, [-0.62 - c - q * e, 0.96 - q + c * e, zb + 0.044], [-0.62 - c + q * e, 0.96 - q - c * e, zb + 0.044], [-0.62 + c + q * e, 0.96 + q - c * e, zb + 0.044], [-0.62 + c - q * e, 0.96 + q + c * e, zb + 0.044], FW, G6M.chrome); } D.cbox(-0.62, 0.83, zb + 0.22, 0.12, 0.05, 0.2, 0.01, G6M.chrome);
    for (const x of [0.76, 0.96]) D.sweep([[x, 0.9, zb + 0.44], [x, 0.9, zb + 0.16], [x, 0.9, zb + 0.07], [x, 0.9, zb + 0.03]], [0.018, 0.026, 0.05, 0.07], G6M.chrome, { seg: 8, cap1: 'flat' });
  } else { g6box(D, -1.25, 1.25, 0.44, 0.8, zb, zb + 0.52, chrome, 'nb'); }
  if (level < 2) { g6T.patch(B.lights, (u, v) => [(u - 0.5) * 0.52, 0.6 + v * 0.11, zb], 1, 1, full ? 0.012 : 0.018, { c: [1, 1, 1], mr: [0, 0.38], g: g6LG.plateF }, FW, (u, v) => [1 - u, v]); if (full) g6box(D, -0.28, 0.28, 0.58, 0.73, zb - 0.008, zb, black, 'n'); }
  for (const s of G6S) if (level < 2) { g6q(B.lights, [s * 0.62, 0.58, zb - 0.014], [s * 0.86, 0.58, zb - 0.014], [s * 0.86, 0.68, zb - 0.014], [s * 0.62, 0.68, zb - 0.014], FW, g6sir(s)); g6glow(glows, [s * 0.74, 0.63, zb - 0.05], FW, s < 0 ? g6LG.sirA : g6LG.sirB, 0.45); }
  // בתי הפנסים מכרום: שני עגולים למטה, ומעליהם איתות והבזק
  const Fq = (x0, x1, y0, y1) => (u, v) => sf.F(g6mix(x0, x1, u), g6mix(y0, y1, v));
  for (const s of G6S) {
    if (level < 2) g6T.patch(D, Fq(s * 0.7, s * 1.15, 0.9, 1.38), full ? 6 : 1, full ? 2 : 1, 0.012, chrome, FW);
    if (level < 2) { g6T.patch(B.lights, Fq(s * 0.74, s * 0.92, 1.17, 1.33), full ? 2 : 1, 1, full ? 0.022 : 0.03, g6sir(s), FW); g6T.patch(B.lights, Fq(s * 0.95, s * 1.11, 1.17, 1.33), full ? 2 : 1, 1, full ? 0.022 : 0.03, g6ind(s), FW); }
    g6glow(glows, [s * 0.83, 1.25, zb + pad - 0.06], FW, s < 0 ? g6LG.sirA : g6LG.sirB, 0.4);
  }
  // גשר אורות גדול על החלק הנמוך של הגג, לפני ההגבהה
  const yL = 2.73, zl = z(0.92);
  if (full) { D.cbox(0, yL + 0.03, zl, 1.96, 0.05, 0.3, 0.015, black); for (const s of G6S) D.cbox(s * 0.7, yL - 0.01, zl, 0.1, 0.06, 0.2, 0.01, G6M.alu); } else if (level === 1) g6box(D, -0.98, 0.98, yL - 0.02, yL + 0.055, zl - 0.15, zl + 0.15, black, 'tbnlr');
  for (const s of G6S) {
    if (full) { for (const [a, b, w] of [[0.13, 0.52, 0], [0.54, 0.93, 0.0]]) B.lights.cbox(s * (a + b) / 2, yL + 0.125, zl + w, b - a, 0.14, 0.27, 0.035, g6sir(s)); B.lights.cbox(s * 0.955, yL + 0.125, zl, 0.05, 0.13, 0.25, 0.02, g6ind(s)); }
    else g6box(B.lights, s > 0 ? 0 : -0.96, s > 0 ? 0.96 : 0, yL + 0.05, yL + 0.19, zl - 0.13, zl + 0.13, g6sir(s), s > 0 ? 'bl' : 'br');
    g6glow(glows, [s * 0.55, yL + 0.13, zl], [0, 1, 0], s < 0 ? g6LG.sirA : g6LG.sirB, 0.7, true);
  }
  if (full) B.lights.cbox(0, yL + 0.115, zl, 0.24, 0.11, 0.25, 0.03, G6L.aux);
  { // הקיר האחורי של הקבינה — בולט מעל בית המשאבה
    const d = info.ds.cut - 0.03, q = S.section(d).pts, I = level ? [10, 15, 18] : [10, 15, 16, 17, 18, 25];
    for (let i = 1; i < I.length; i++) { const a = q[I[i - 1]], b = q[I[i]], w = b[1] > 2.9 && a[1] > 2.6; g6q(B.shell, [-a[0], a[1], z(d)], [a[0], a[1], z(d)], [b[0], b[1], z(d)], [-b[0], b[1], z(d)], [0, 0, 1], w ? g6f('#f1efe6') : G6P); }
    if (full) { g6box(D, -0.5, 0.5, 2.5, 2.8, z(d), z(d) + 0.02, G6M.gloss, 'f'); }
  }
  const X = (zz, yy) => sf.sideX(Math.max(0.05, Math.min(S.L - 0.05, zz + S.L / 2)), Math.max(yy, S.gc + 0.12));
  for (const s of G6S) {
    if (level < 2) g6ring(D, X, s, z(S.dA), S.r, S.ra - 0.012, S.ra + 0.06, S.gc + 0.02, 0.026, chrome, full ? 14 : 4, full);
    // מראות כרום גדולות על זרועות
    const mx = s * 1.4, mz = z(0.22), my = 2.02, from = g6T.nowAt(B);
    if (full) {
      for (const y of [my + 0.3, my - 0.26]) D.sweep([[s * 1.2, y, z(0.5)], [s * 1.28, y, mz + 0.06], [mx, y, mz]], 0.016, G6M.chrome, { seg: 6 });
      D.cbox(mx, my + 0.08, mz, 0.2, 0.42, 0.1, 0.03, G6M.chrome); D.cbox(mx, my - 0.24, mz, 0.18, 0.16, 0.09, 0.03, G6M.chrome);
      for (const [a, b] of [[-0.1, 0.26], [-0.3, -0.18]]) g6q(D, [mx - 0.08, my + a, mz + 0.0515], [mx + 0.08, my + a, mz + 0.0515], [mx + 0.08, my + b, mz + 0.0515], [mx - 0.08, my + b, mz + 0.0515], [0, 0, 1], g6m('#a9b8c4', 0.55, 0.06)); g6T.markDoor(B, from, s < 0 ? 1 : 2);
    } else if (level === 1) { g6box(D, mx - 0.1, mx + 0.1, my - 0.3, my + 0.36, mz - 0.05, mz + 0.05, chrome, 'tb'); }
    if (!full) continue;
    // ידיות אחיזה, מדרגה תלויה מתחת לדלתות, ופנס זירה בשפת הגג
    for (const d of [1.2, 2.31]) { const q = (y, o) => { const e = sf.S(d, y, s); return [e[0] + s * o, y, e[2]]; }; D.sweep([q(1.52, 0), q(1.54, 0.05), q(2.3, 0.05), q(2.32, 0)], 0.014, G6M.chrome, { seg: 6, ref: [0, 0, 1] }); }
    for (const [a, b] of [[0.24, 1.08], [2.42, 3.16]]) { g6box(D, s > 0 ? 1.05 : -1.29, s > 0 ? 1.29 : -1.05, 0.405, 0.455, z(a), z(b), G6M.plate, s > 0 ? 'l' : 'r'); g6q(D, [s * 1.293, 0.415, z(a + 0.02)], [s * 1.293, 0.415, z(b - 0.02)], [s * 1.293, 0.445, z(b - 0.02)], [s * 1.293, 0.445, z(a + 0.02)], [s, 0, 0], G6M.yel); }
    g6box(D, s > 0 ? 1.12 : -1.23, s > 0 ? 1.23 : -1.12, 2.655, 2.785, z(2.33), z(2.67), G6M.black, s > 0 ? 'l' : 'r'); g6q(B.lights, [s * 1.234, 2.675, z(2.35)], [s * 1.234, 2.675, z(2.65)], [s * 1.234, 2.765, z(2.65)], [s * 1.234, 2.765, z(2.35)], [s, 0, 0], G6L.aux);
  }
  if (full) g6T.patch(B.lights, (u, v) => { const x = (u - 0.5) * 0.92, q = sf.F(x, 1.36); return [x, 1.435 + v * 0.23, q[2] - 0.024 + v * 0.014]; }, 6, 1, 0, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, FW, (u, v) => g6D('fire', 1 - u, v));
}
function g6usBack(h) {
  const { S, info, B, glows, level } = h, p = g6T.truckPlan(info), z1 = S.L / 2 - 0.02, r = p.r, zr = p.zr, full = level === 0, P = B.shell, D = full ? B.detail : P;
  const F = (c) => g6f(c), M = full ? G6M : { ...G6M, black: F('#111316'), slat: F('#cfd5da'), slatD: F('#6d747a'), void: F('#0a0b0d'), alu: F('#b9c0c6'), plate: F('#9aa1a7'), yel: F('#e6d92c'), hose: F('#cfc6aa'), chrome: F('#c3c9cf'), red: F('#c8241c'), aluD: F('#7f868d') };
  const zp = p.z0 - 0.13, za = zp + 1.0, X = 1.24, lo = 0.54, top = 2.5, R = r + 0.075, yA = 1.2, ys = 2.03, dep = 0.045;
  if (full) { p.lid = 1.12; g6T.truckChassis(p, info, B, { tanks: false }); } else if (level === 1) g6box(P, -0.8, 0.8, 0.44, 0.7, zp, z1 - 0.1, M.black, 'tfnb');
  // ---- בית המשאבה: פאנל פלדה, מעליו צינורות מקופלים לרוחב, ועל הגג תותח ----
  const px = 1.17, zm = (zp + za) / 2;
  g6box(P, -px, px, 0.62, 2.0, zp, za, full ? G6PD : M.aluD, level ? 'fn' : 'fnlr');
  for (const s of G6S) {
    const n = [s, 0, 0], Q = (T, a, b, c, d, o, at) => g6q(T, [s * (px + o), c, zp + a], [s * (px + o), c, zp + b], [s * (px + o), d, zp + b], [s * (px + o), d, zp + a], n, at);
    if (full) {
      Q(D, 0, 1.0, 0.62, 2.0, 0, G6M.aluD); Q(D, 0.05, 0.95, 0.68, 1.95, 0.006, g6m('#b4bbc1', 0.8, 0.34));
      const fan = (a, y, rr, o, at, m = 10) => { const q = (k) => [s * (px + o), y + Math.sin(k / m * 2 * Math.PI) * rr, zp + a + Math.cos(k / m * 2 * Math.PI) * rr]; for (let k = 1; k < m - 1; k++) { if (s < 0) D.tri(q(0), q(k), q(k + 1), at); else D.tri(q(0), q(k + 1), q(k), at); } };
      const dial = (a, y, rr) => { D.cyl(s * (px + 0.018), y, zp + a, rr * 1.18, rr * 1.18, 0.03, 'x', G6M.chrome, 10, true); fan(a, y, rr * 1.18, 0.033, G6M.chrome); fan(a, y, rr * 0.93, 0.038, G6M.white); g6q(D, [s * (px + 0.042), y - rr * 0.1, zp + a - 0.004], [s * (px + 0.042), y - rr * 0.1, zp + a + 0.008], [s * (px + 0.042), y + rr * 0.6, zp + a + rr * 0.42], [s * (px + 0.042), y + rr * 0.6, zp + a + rr * 0.42 - 0.012], n, G6M.red); };
      dial(0.24, 1.76, 0.085); dial(0.48, 1.76, 0.085); for (const [a, y] of [[0.68, 1.81], [0.82, 1.81], [0.68, 1.68], [0.82, 1.68]]) dial(a, y, 0.045);
      const cap = (a, y, rr, l) => { D.cyl(s * (px + l * 0.4), y, zp + a, rr * 0.8, rr * 0.8, l * 0.8, 'x', G6M.brass, 9, true); D.cyl(s * (px + l), y, zp + a, rr, rr, 0.05, 'x', G6M.chrome, 10, true); fan(a, y, rr, l + 0.025, G6M.chrome); fan(a, y, rr * 0.35, l + 0.03, G6M.aluD, 6); const x = s * (px + l); g6box(D, x - 0.02, x + 0.02, y - 0.02, y + 0.02, zp + a - rr - 0.03, zp + a + rr + 0.03, G6M.chrome, s > 0 ? 'l' : 'r'); };
      cap(0.3, 0.93, 0.13, 0.12); cap(0.62, 0.84, 0.07, 0.1); cap(0.8, 0.84, 0.07, 0.1); cap(0.62, 1.1, 0.07, 0.1); cap(0.8, 1.1, 0.07, 0.1);
      for (let k = 0; k < 6; k++) { const a = 0.16 + k * 0.136; const x0 = s * px, x1 = s * (px + 0.055), x2 = s * (px + 0.08), lo2 = (a, b) => [Math.min(a, b), Math.max(a, b)]; g6box(D, ...lo2(x0, x1), 1.453, 1.467, zp + a - 0.007, zp + a + 0.007, G6M.alu, 'lr'); g6box(D, ...lo2(x1, x2), 1.44, 1.48, zp + a - 0.042, zp + a + 0.042, [G6M.red, G6M.yel, G6M.blue, G6M.white, G6M.red, G6M.yel][k], s > 0 ? 'l' : 'r'); Q(D, a - 0.04, a + 0.04, 1.36, 1.4, 0.009, G6M.black); }
    } else { Q(P, 0.05, 0.95, 0.68, 1.95, 0.012, F('#a9b0b6')); if (level === 1) { Q(P, 0.17, 0.43, 0.8, 1.06, 0.03, M.chrome); } }
    // מדרך מחוספס לאורך המשאבה
    if (full) g6box(D, s > 0 ? 1.0 : -1.27, s > 0 ? 1.27 : -1.0, 0.47, 0.54, zp + 0.04, za - 0.02, M.plate, s > 0 ? 'l' : 'r');
  }
  // צינורות רוחביים (crosslay): שני תאים פתוחים לצדדים, שכבות מקופלות
  if (full) { g6box(P, -px, px, 2.0, 2.08, zp, za, G6P, 'b'); for (const a of [0, 0.475, 0.95]) g6box(P, -px, px, 2.08, 2.42, zp + a, zp + a + 0.05, G6P, 'b'); }
  if (full) for (const [a, c] of [[0.07, G6M.yel], [0.545, G6M.hose]]) for (let k = 0; k < 6; k++) g6box(D, -px + 0.02 + (k % 2) * 0.03, px - 0.02 - (k % 2) * 0.03, 2.085 + k * 0.05, 2.128 + k * 0.05, zp + a, zp + a + 0.38, c, 'fnb'); else g6box(P, -px + 0.03, px - 0.03, 2.0, 2.36, zp, za, M.yel, 'fnb');
  // תותח המים
  const yT = 2.42, zc0 = zm;
  if (full) {
    D.cbox(0, yT + 0.02, zc0, 0.62, 0.05, 1.0, 0.012, G6M.plate); D.cyl(0, yT + 0.14, zc0, 0.15, 0.11, 0.2, 'y', G6M.black, 14); D.cyl(0, yT + 0.27, zc0, 0.16, 0.16, 0.05, 'y', G6M.chrome, 14);
    D.sweep([[0, yT + 0.3, zc0], [0, yT + 0.42, zc0 + 0.1], [0, yT + 0.55, zc0 + 0.02], [0, yT + 0.6, zc0 - 0.2], [0, yT + 0.68, zc0 - 0.62], [0, yT + 0.71, zc0 - 0.78]], [0.085, 0.085, 0.085, 0.07, 0.052, 0.075], [G6M.red, G6M.red, G6M.red, G6M.red, G6M.chrome, G6M.black], { seg: 10, cap1: 'flat' });
    D.sweep([[-0.2, yT + 0.52, zc0 + 0.32], [0, yT + 0.52, zc0 + 0.1], [0.2, yT + 0.52, zc0 + 0.32]], 0.014, G6M.black, { seg: 5, ref: [0, 1, 0] }); D.cyl(0.13, yT + 0.45, zc0 + 0.04, 0.09, 0.09, 0.02, 'x', G6M.black, 12);
  } else { if (level === 1) g6box(P, -0.13, 0.13, yT - 0.06, yT + 0.45, zc0 - 0.13, zc0 + 0.13, M.black, 'bt'); P.box(0, yT + 0.6, zc0 - 0.3, 0.15, 0.15, 0.95, M.red, 0, -0.16); }
  // ---- המרכב: נמוך מהקבינה, תריסי גלילה במסגרות, ארגז צינורות פתוח ----
  const zf = za + 0.015, bays = [[zf + 0.1, zr - R - 0.1, 0.66, ys], [zr - R, zr + R, yA + 0.1, ys], [zr + R + 0.1, z1 - 0.12, 0.66, ys]], hole = [zr - R, zr + R, lo, yA];
  const hx = 0.74, hy = 1.96, wall = 0.05; // hx — חצי הרוחב של ארגז הצינורות, hy — הרצפה שלו
  for (const s of G6S) {
    const at3 = (z, y, d) => [s * (X - d), y, z], n = [s, 0, 0];
    if (level < 2) { g6wall(P, at3, n, zf, z1, full ? [lo, 1.42, top] : [lo, top], full ? [...bays, hole] : [hole], G6P, G6PD); g6arch(P, s * X, s, zr, r, R, lo, yA, G6P, full ? 10 : 4); g6ring(D, () => X, s, zr, r, R - 0.012, R + 0.06, lo - 0.02, 0.026, M.chrome, full ? 14 : 4, full); }
    else { g6q(P, at3(zf, yA, 0), at3(z1, yA, 0), at3(z1, top, 0), at3(zf, top, 0), n, G6P); for (const [a, b] of [[zf, zr - R], [zr + R, z1]]) g6q(P, at3(a, lo, 0), at3(b, lo, 0), at3(b, yA, 0), at3(a, yA, 0), n, G6PD); }
    for (const b of bays) {
      if (!full) { g6q(P, at3(b[0], b[2], -0.012), at3(b[1], b[2], -0.012), at3(b[1], b[3], -0.012), at3(b[0], b[3], -0.012), n, M.slat); continue; }
      g6reveal(D, at3, b, dep, G6M.aluD, [0, 0, 1]); g6shut(D, at3, [b[0], b[1], b[2] + 0.06, b[3]], dep - 0.012, n, Math.round((b[3] - b[2]) / 0.085), 0.34);
      const fr = (y0, y1, a, c, x, at, k) => g6box(D, s > 0 ? X - 0.02 : -x, s > 0 ? x : -X + 0.02, y0, y1, a, c, at, (s > 0 ? 'l' : 'r') + k);
      for (const e of [[b[0] - 0.045, b[0]], [b[1], b[1] + 0.045]]) fr(b[2] - 0.045, b[3] + 0.045, e[0], e[1], X + 0.018, G6M.alu, 'b'); // מסגרת בולטת
      for (const y of [b[2] - 0.045, b[3]]) fr(y, y + 0.045, b[0], b[1], X + 0.018, G6M.alu, 'fn'); fr(b[2] + 0.005, b[2] + 0.06, b[0], b[1], X + 0.006, G6M.alu, 'fnb'); fr(b[2] + 0.028, b[2] + 0.046, b[0] + 0.1, b[1] - 0.1, X + 0.034, G6M.chrome, 'b');
    }
    // שפת הארגז, הדופן הפנימית, ופח מחוספס למטה
    g6q(P, [s * X, top, zf], [s * X, top, z1], [s * hx, top, z1], [s * hx, top, zf], [0, 1, 0], full ? G6P : M.plate); if (level < 2) g6q(P, [s * hx, hy, zf], [s * hx, hy, z1], [s * hx, top, z1], [s * hx, top, zf], [-s, 0, 0], G6PD);
    if (full) {
      g6box(D, s > 0 ? hx + 0.04 : -X + 0.04, s > 0 ? X - 0.04 : -hx - 0.04, top, top + 0.012, zf + 0.04, z1 - 0.06, G6M.plate, 'bfnlr');
      for (const [a, b] of [[zf + 0.03, zr - R - 0.07], [zr + R + 0.07, z1 - 0.03]]) g6q(D, at3(a, lo, -0.006), at3(b, lo, -0.006), at3(b, lo + 0.07, -0.006), at3(a, lo + 0.07, -0.006), n, G6M.plate);
      // צינורות יניקה קשיחים על הגג (שמאל), וסולם מתקפל על המדף (ימין)
      if (s < 0) for (const x of [-1.1, -0.9]) { D.cyl(x, top + 0.1, (zf + z1) / 2, 0.075, 0.075, z1 - zf - 0.5, 'z', G6M.black, 9, true); for (const e of G6S) D.cyl(x, top + 0.1, (zf + z1) / 2 + e * (z1 - zf - 0.42) / 2, 0.088, 0.088, 0.1, 'z', G6M.chrome, 9); }
      else { for (const y of [0.06, 0.4]) D.cbox(0.99, top + y, (zf + z1) / 2, 0.05, 0.06, z1 - zf - 0.2, 0.01, G6M.alu, { bot: G6M.aluD }); for (let k = 0; k <= 11; k++) g6box(D, 0.975, 1.005, top + 0.08, top + 0.38, g6mix(zf + 0.3, z1 - 0.3, k / 11) - 0.014, g6mix(zf + 0.3, z1 - 0.3, k / 11) + 0.014, G6M.aluD, 'tb'); for (const k of [0.15, 0.85]) D.cbox(0.99, top + 0.23, g6mix(zf, z1, k), 0.09, 0.46, 0.05, 0.012, G6M.black); }
      for (const [z, c] of [[zf + 0.35, s], [z1 - 0.35, -s]]) { g6box(D, s > 0 ? X - 0.02 : -X - 0.02, s > 0 ? X + 0.02 : -X + 0.02, 2.3, 2.42, z - 0.15, z + 0.15, G6M.chrome, s > 0 ? 'l' : 'r'); g6q(B.lights, [s * (X + 0.023), 2.32, z - 0.13], [s * (X + 0.023), 2.32, z + 0.13], [s * (X + 0.023), 2.4, z + 0.13], [s * (X + 0.023), 2.4, z - 0.13], n, g6sir(c)); g6glow(glows, [s * 1.29, 2.36, z], n, c < 0 ? g6LG.sirA : g6LG.sirB, 0.45); }
    } else if (level === 1) { if (s < 0) g6box(P, -1.18, -0.82, top, top + 0.18, zf + 0.25, z1 - 0.25, M.black, 'bfr'); else g6box(P, 0.965, 1.015, top + 0.04, top + 0.43, zf + 0.1, z1 - 0.1, M.alu, 'bfn'); }
  }
  g6q(P, [-X, 2.0, zf], [X, 2.0, zf], [X, top, zf], [-X, top, zf], [0, 0, -1], G6P); for (const s of full ? G6S : []) g6q(P, [s * 1.1, lo, zf], [s * X, lo, zf], [s * X, 2.0, zf], [s * 1.1, 2.0, zf], [0, 0, -1], G6PD);
  // הצינור המקופל בארגז: שורות לאורך, גלויות מלמעלה ומאחור
  const nh = full ? 9 : 1, w = (hx * 2 - 0.06) / nh;
  for (let k = 0; k < nh; k++) { const a = -hx + 0.03 + k * w; g6box(full ? D : P, a, a + w - (full ? 0.02 : 0), hy, full ? 2.3 + (k % 3) * 0.035 : 2.32, zf + 0.06, z1 - 0.1 - (full ? (k % 2) * 0.05 : 0), full ? (k < 3 ? G6M.yel : k < 6 ? G6M.hose : G6M.red) : M.hose, full ? 'bf' : 'bflr'); }
  if (full) for (let k = 0; k < nh; k++) for (let j = 1; j < 4; j++) { const a = -hx + 0.03 + k * w; g6box(D, a - 0.002, a + w - 0.018, hy + j * 0.085, hy + j * 0.085 + 0.012, z1 - 0.12, z1 - 0.094, G6M.void, 'fblr'); }
  // ---- הגב: דופן שברון, תריס, פנסים בערימה, מדרך ומאחזים ----
  const nb = [0, 0, 1], back = (T, x0, x1, y0, y1, o, at) => g6q(T, [x0, y0, z1 + o], [x1, y0, z1 + o], [x1, y1, z1 + o], [x0, y1, z1 + o], nb, at);
  const rx = 0.5, r0 = 1.0, r1 = 1.78;
  if (level < 2) { for (const s of G6S) { back(P, s * rx, s * X, lo, hy, 0, G6P); back(P, s * hx, s * X, hy, top, 0, G6P); } back(P, -rx, rx, lo, r0, 0, G6P); back(P, -rx, rx, r1, hy, 0, G6P); } else { back(P, -X, X, lo, hy, 0, G6P); for (const s of G6S) back(P, s * hx, s * X, hy, top, 0, G6P); }
  if (full) {
    const at = (x, y, d) => [x, y, z1 - d], bb = [-rx, rx, r0, r1]; g6reveal(D, at, bb, 0.05, G6M.aluD, [1, 0, 0]); g6shut(D, at, [-rx, rx, r0 + 0.05, r1], 0.034, nb, 10, 0.34);
    for (const [a, b, c, d, o, k] of [[-rx - 0.045, -rx, r0 - 0.045, r1 + 0.045, 0.018, 'f'], [rx, rx + 0.045, r0 - 0.045, r1 + 0.045, 0.018, 'f'], [-rx, rx, r0 - 0.045, r0, 0.018, 'flr'], [-rx, rx, r1, r1 + 0.045, 0.018, 'flr'], [-rx, rx, r0, r0 + 0.055, 0.006, 'flrb'], [-0.3, 0.3, r0 + 0.02, r0 + 0.04, 0.03, 'f']]) g6box(D, a, b, c, d, z1 - 0.02, z1 + o, G6M.alu, k);
  } else back(P, -rx, rx, r0, r1, 0.012, M.slat);
  for (const s of G6S) {
    // שברון אלכסוני צהוב על כל הדופן שמשני צדי התריס
    if (level < 2) for (let k = 0, m = full ? 6 : 2, H0 = 0.58, dy = (1.9 - H0) / m; k < m; k++) { const y = H0 + k * dy, sk = full ? 0.2 : 0.2; g6q(P, [s * (rx + 0.08), y + sk, z1 + 0.004], [s * (rx + 0.08), Math.min(1.94, y + sk + dy * 0.5), z1 + 0.004], [s * 0.94, y + dy * 0.5, z1 + 0.004], [s * 0.94, y, z1 + 0.004], nb, M.yel); }
    const xa = s * 0.97, xb = s * 1.2;
    if (level < 2) back(D, xa, xb, 0.98, 2.36, full ? 0.006 : 0.012, M.chrome);
    const L = (y0, y1, at, uv) => g6T.patch(B.lights, (u, v) => [g6mix(s * 0.995, s * 1.175, u), g6mix(y0, y1, v), z1], 1, 1, 0.02, at, nb, uv ? (u, v) => [u, v] : null);
    L(1.02, 1.32, G6L.tail, true); if (level < 2) { L(1.36, 1.54, g6ind(s)); L(1.58, 1.72, G6L.rev); L(2.06, 2.32, g6sir(-s)); }
    g6glow(glows, [s * 1.085, 1.17, z1 + 0.05], nb, g6LG.tail, 0.5); g6glow(glows, [s * 1.085, 2.19, z1 + 0.05], nb, s > 0 ? g6LG.sirA : g6LG.sirB, 0.55);
    if (full) { D.sweep([[s * 0.86, 1.98, z1], [s * 0.86, 2.0, z1 + 0.06], [s * 0.86, 2.42, z1 + 0.06], [s * 0.86, 2.44, z1]], 0.015, G6M.chrome, { seg: 6 }); }
  }
  if (full) { D.cyl(0, 1.9, z1 + 0.05, 0.016, 0.016, 1.3, 'x', G6M.chrome, 8); for (const s of G6S) D.box(s * 0.62, 1.9, z1 + 0.025, 0.03, 0.03, 0.05, G6M.chrome); }
  if (full) back(D, -0.29, 0.29, 0.72, 0.87, 0.006, M.black); g6T.patch(B.lights, (u, v) => [g6mix(-0.26, 0.26, u), 0.74 + v * 0.11, z1], 1, 1, 0.018, G6L.plateR, nb, (u, v) => [u, v]);
  if (full) { D.cbox(0, 0.5, z1 - 0.02, 2.44, 0.07, 0.26, 0.015, G6M.plate); D.box(0, 0.5, z1 + 0.112, 2.36, 0.035, 0.004, G6M.red); } else g6box(P, -1.2, 1.2, 0.46, 0.54, z1 - 0.1, z1 + 0.1, M.plate, 'fblr');
  return true;
}
// ---- טנדר התחזוקה: פגוש כהה עם הפנסים בתוכו, לוח ציוד קדמי, שנורקל, ומשטח נפרד על שלדה ----
function g6uniCar(h) {
  const { S, info, B, glows, sf, level, z, dm, W } = h, full = level === 0, P = B.shell, D = full ? B.detail : P, L2 = S.L / 2, r = S.r, FW = [0, 0, -1];
  const F = (c) => g6f(c), M = full ? { ...G6M, grey: g6m('#2a2d31', 0.1, 0.62), org: g6m('#ff6a14', 0, 0.55) } : { black: F('#111316'), grey: F('#2a2d31'), alu: F('#b9c0c6'), aluD: F('#7f868d'), plate: F('#9aa1a7'), void: F('#0a0b0d'), chrome: F('#c3c9cf'), org: F('#ff6a14'), white: F('#f1f1ee') };
  const lr = (s) => (s > 0 ? 'l' : 'r'), side = (T, s, x0, x1, y0, y1, z0, z1, at, k = '') => g6box(T, s > 0 ? x0 : -x1, s > 0 ? x1 : -x0, y0, y1, z0, z1, at, lr(s) + k);
  // ---- הפגוש: קורה תחתונה, קצוות וגשר מעל הפנסים — הפנסים יושבים בשקע ----
  const zf = -L2 - 0.05, e = sf.F(0, 0.8), zb = (e ? e[2] : -L2) + 0.12;
  if (full) {
    D.cbox(0, 0.56, (zf + zb) / 2, 1.96, 0.18, zb - zf, 0.035, M.grey); D.cbox(0, 0.905, (zf + zb) / 2 + 0.02, 1.98, 0.045, zb - zf, 0.015, M.grey);
    for (const s of G6S) { D.cbox(s * 0.965, 0.75, (zf + zb) / 2 + 0.05, 0.055, 0.32, zb - zf, 0.018, M.grey); D.cbox(s * 0.49, 0.76, (zf + zb) / 2 + 0.01, 0.17, 0.26, zb - zf - 0.02, 0.02, M.grey); }
    // רשת כהה סביב הלוחית, מסגרת עמוקה לכל פנס, איתות רחב מעל הפגוש
    g4front(h, D, -0.41, 0.41, 0.645, 0.89, 0.005, M.void, 4); for (const y of [0.665, 0.875]) g4band(D, g4line(h, y, [0, 0.41]), y - 0.007, y + 0.007, [0.03, 0.022], M.grey);
    for (const s of G6S) {
      for (const [y0, y1, o] of [[0.866, 0.885, [0.05, 0.05]], [0.638, 0.662, [0.05, 0.035]]]) g4band(D, g4line(h, (y0 + y1) / 2, [0.57, 0.75, 0.945]), y0, y1, o, M.black, { ends: 1, one: s });
      for (const [x0, x1] of [[0.572, 0.598], [0.932, 0.955]]) g4band(D, g4line(h, 0.76, [x0, x1]), 0.66, 0.868, 0.045, M.black, { ends: 1, one: s });
      g4band(D, g4line(h, 0.99, [0.775, 0.85, 0.945]), 0.945, 1.04, [0.014, 0.012], M.black, { ends: 1, one: s });
      g6T.patch(B.lights, (u, v) => { const q = sf.F(s * g6mix(0.787, 0.933, u), 0.955 + v * 0.075); return [q[0], q[1], q[2] - 0.022]; }, 2, 1, 0, g6ind(s), FW);
      g6box(D, s * 0.7 - 0.13, s * 0.7 + 0.13, 0.53, 0.6, zf - 0.004, zf + 0.01, M.void, 'nlrtb'); // פתח בקורה התחתונה
      D.sweep([[s * 0.44, 0.5, zf + 0.02], [s * 0.44, 0.5, zf - 0.06], [s * 0.44, 0.56, zf - 0.075], [s * 0.44, 0.585, zf - 0.03]], 0.016, M.red, { seg: 6 }); // וו גרירה
    }
    // שפת פלדה תחתונה עם קצוות מורמים, ולוח חיבור כהה במרכז
    D.cbox(0, 0.455, zf + 0.05, 1.5, 0.05, 0.16, 0.012, M.alu); for (const s of G6S) D.cbox(s * 0.855, 0.49, zf + 0.065, 0.25, 0.05, 0.15, 0.012, M.alu, { rz: s * 0.32 });
    D.cbox(0, 0.565, zf - 0.012, 0.56, 0.13, 0.04, 0.012, M.black); for (const x of [-0.2, 0.2]) D.cyl(x, 0.565, zf - 0.042, 0.026, 0.026, 0.03, 'z', M.chrome, 8);
  } else { g6box(D, -0.98, 0.98, 0.47, 0.655, zf, zb, M.grey, 'n'); if (level === 1) { g6box(D, -0.98, 0.98, 0.88, 0.925, zf + 0.02, zb, M.grey, 'n'); g6box(D, -0.96, 0.96, 0.43, 0.48, zf - 0.03, zf + 0.1, M.alu, 'n'); for (const s of G6S) side(D, s, 0.94, 0.98, 0.65, 0.88, zf + 0.02, zb, M.grey, 'tbn'); } }
  // ---- הקו שבין מכסה המנוע לשמשה: תעלת מגבים כהה, ושפה מורמת בקצה המכסה ----
  if (level < 2) {
    const X = 0.8, at = (d, x, o) => { const p = sf.T(d, x); return [p[0], p[1] + o, p[2]]; }, a = S.k0 - 0.085, b = S.k0 + 0.045, nu = full ? 10 : 4;
    g6T.patch(D, (u, v) => at(g6mix(a, b, v), (u - 0.5) * 2 * X, full ? 0.006 : 0.016), nu, 1, 0, M.black, [0, 1, -0.3]);
    if (full) for (const [y0, y1, n] of [[0.004, 0.026, [0, 0.2, -1]], [0.026, 0.024, [0, 1, 0]], [0.024, 0.006, [0, 0, 1]]]) g6T.patch(P, (u, v) => at(a - 0.014 + (n[1] === 1 ? v * 0.02 : n[2] > 0 ? 0.02 : 0), (u - 0.5) * 2 * X, g6mix(y0, y1, v)), nu, 1, 0, G6P, n);
  }
  // ---- גשר האורות הכתום ----
  const yR = sf.topY(S.k1 + 0.3, 0.4) + 0.005, zl = z(S.k1 + 0.32);
  if (full) { D.cbox(0, yR + 0.035, zl, 1.42, 0.04, 0.2, 0.012, M.black); for (const s of G6S) D.cbox(s * 0.5, yR + 0.008, zl, 0.08, 0.04, 0.16, 0.01, M.black); D.cbox(0, yR + 0.09, zl, 0.3, 0.075, 0.17, 0.015, M.black); }
  for (const s of G6S) { const x = s * 0.435; if (full) { B.lights.cbox(x, yR + 0.1, zl, 0.54, 0.095, 0.19, 0.03, G6L.amb); } else g6box(B.lights, x - 0.27, x + 0.27, yR, yR + 0.14, zl - 0.09, zl + 0.09, G6L.amb, 'b'); glows.push({ p: [x, yR + 0.11, zl], n: [0, 1, 0], size: 0.55, g: g6LG.aux, col: '#ffa020', omni: true }); }
  // ---- מראות שחורות גדולות על הדלת, ומדרגות ----
  for (const s of G6S) {
    const p = sf.S(1.34, 1.5, s), mx = s * (W / 2 + 0.13), mz = p[2] - 0.04, from = g6T.nowAt(B);
    if (full) {
      for (const y of [1.52, 1.86]) D.sweep([[p[0] - s * 0.02, y - 0.02, p[2] + 0.02], [mx, y, mz]], 0.015, M.black, { seg: 6 });
      D.cbox(mx, 1.72, mz, 0.17, 0.34, 0.09, 0.03, M.black); g6q(D, [mx - 0.065, 1.58, mz + 0.047], [mx + 0.065, 1.58, mz + 0.047], [mx + 0.065, 1.86, mz + 0.047], [mx - 0.065, 1.86, mz + 0.047], [0, 0, 1], g6m('#a9b8c4', 0.55, 0.06));
      g6q(B.lights, [mx - 0.04, 1.8, mz - 0.048], [mx + 0.04, 1.8, mz - 0.048], [mx + 0.04, 1.83, mz - 0.048], [mx - 0.04, 1.83, mz - 0.048], FW, g6ind(s)); g6T.markDoor(B, from, s < 0 ? 1 : 2);
    } else if (level === 1) g6box(D, mx - 0.09, mx + 0.09, 1.55, 1.89, mz - 0.045, mz + 0.045, M.black);
    if (level < 2) for (const [a, b] of [[1.46, 2.1], [2.2, 2.86]]) { side(D, s, 0.82, 1.03, 0.4, 0.44, z(a), z(b), M.black); if (full) g6box(D, s > 0 ? 0.84 : -1.015, s > 0 ? 1.015 : -0.84, 0.44, 0.448, z(b) + 0.03, z(a) - 0.03, M.aluD, 'b'); if (full) for (const d of [a + 0.03, b - 0.06]) g6box(D, s * 0.9 - 0.02, s * 0.9 + 0.02, 0.44, 0.56, z(d), z(d + 0.03), M.black, 'tb'); }
  }
  // ---- הקיר האחורי של הקבינה (מתחת לחלון) ----
  const zc = z(info.ds.cut) - 0.012, q = S.section(S.k3).pts, I = level === 2 ? [4, 10, 18] : [4, 7, 10, 18];
  for (let i = 1; i < I.length; i++) { const a = q[I[i - 1]], b = q[I[i]]; g6q(P, [-a[0], a[1], zc], [a[0], a[1], zc], [b[0], b[1], zc], [-b[0], b[1], zc], [0, 0, 1], G6PD); }
  // ---- השנורקל והמסנן, מאחורי הקבינה מימין; ארובת הפליטה משמאל ----
  const z0 = z(3.16), z1 = L2 - 0.03, sx = 0.86, sz = zc + 0.075;
  if (full) {
    D.sweep([[sx, 1.02, sz], [sx, 1.9, sz], [sx, 2.0, sz]], [0.052, 0.052, 0.052], M.black, { seg: 10 }); D.sweep([[sx, 1.98, sz], [sx, 2.03, sz], [sx, 2.13, sz], [sx, 2.17, sz]], [0.06, 0.1, 0.1, 0.05], M.black, { seg: 12, cap1: 'flat', cap0: 'flat' });
    D.cyl(sx, 1.3, sz, 0.085, 0.085, 0.34, 'y', M.grey, 12); for (const y of [1.6, 1.85]) g6box(D, sx - 0.07, sx + 0.07, y, y + 0.03, sz - 0.075, sz + 0.055, M.alu, 'f');
    D.sweep([[-sx, 0.9, sz], [-sx, 1.75, sz], [-sx, 1.88, sz + 0.05]], [0.045, 0.045, 0.045], M.chrome, { seg: 9 }); D.cyl(-sx, 1.35, sz, 0.07, 0.07, 0.6, 'y', M.aluD, 11);
  } else { D.box(sx, 1.6, sz, 0.1, 1.05, 0.1, M.black); if (level === 1) { D.box(sx, 2.1, sz, 0.19, 0.12, 0.15, M.black); D.box(-sx, 1.4, sz, 0.1, 0.9, 0.1, M.aluD); } }
  // ---- השלדה: קורות, תיבות צד וכנפיים ----
  const zr = z(S.dB), fy = dm.floor, R = r + 0.09;
  for (const s of G6S) {
    if (level < 2) side(D, s, 0.3, 0.42, 0.72, 0.98, z(1.4), z1 - 0.1, M.black, 'f'); else if (s > 0) g6box(D, -0.42, 0.42, 0.72, 1.0, zc, z1 - 0.1, M.black, 'fb');
    // כנף עגולה מעל הגלגל האחורי
    if (level < 2) { const n = full ? 8 : 4, pt = (k, o, x) => { const t = g6mix(0.12, Math.PI - 0.12, k / n); return [x, Math.min(fy - 0.08, r + Math.sin(t) * (R + o)), zr - Math.cos(t) * (R + o)]; }; for (let k = 0; k < n; k++) { const m = Math.PI * (k + 0.5) / n, a = s * 0.62, b = s * 1.02; g6q(D, pt(k, 0, a), pt(k + 1, 0, a), pt(k + 1, 0, b), pt(k, 0, b), [0, Math.sin(m), -Math.cos(m)], M.black); if (full) g6q(D, pt(k, -0.01, a), pt(k + 1, -0.01, a), pt(k + 1, -0.01, b), pt(k, -0.01, b), [0, -Math.sin(m), Math.cos(m)], M.void); } }
    if (full) { side(D, s, 0.6, 0.98, 0.3, 0.72, zr + R + 0.02, zr + R + 0.035, M.black); D.cbox(s * 0.42, 0.5, zr - 0.1, 0.06, 0.05, 0.9, 0.01, M.aluD); }
    // קצה מאחורי הגלגל: תיבת כלים קטנה
    if (level < 2) { side(P, s, 0.62, 0.97, 0.66, 1.02, zr + R + 0.05, z1 - 0.14, G6P, 't'); if (full) g6q(D, [s * 0.974, 0.86, zr + R + 0.1], [s * 0.974, 0.86, zr + R + 0.22], [s * 0.974, 0.89, zr + R + 0.22], [s * 0.974, 0.89, zr + R + 0.1], [s, 0, 0], M.black); }
  }
  if (full) { D.cyl(0, r, zr, 0.07, 0.07, W - 0.6, 'x', M.black, 10); D.sweep([[0, r, zr - 0.2], [0, r, zr - 0.06], [0, r, zr + 0.08], [0, r, zr + 0.18]], [0.08, 0.17, 0.17, 0.07], M.black, { seg: 10, cap1: true }); }
  // קורת הפנסים והלוחית, ומתחתיה וו גרירה
  g6box(D, -0.97, 0.97, 0.83, 1.02, L2 - 0.14, L2 - 0.014, M.grey, 'f'); if (level < 2) g6box(D, -0.88, 0.88, 0.5, 0.64, L2 - 0.1, L2 - 0.02, M.grey, 'f');
  if (full) { D.cyl(0, 0.76, L2 + 0.02, 0.05, 0.06, 0.12, 'z', M.black, 10); for (const s of G6S) g6box(D, s * 0.6 - 0.03, s * 0.6 + 0.03, 0.62, 0.84, L2 - 0.1, L2 - 0.04, M.black, 'tb'); }
  // ---- המשטח: מסגרת, רצפה, דפנות נפתחות עם עמודים, וקיר ראש עם רשת ----
  const X = 1.0, yT = fy + 0.4, w = 0.035, lip = (T, s, a, b, c, d, z2, z3, at, k) => side(T, s, a, b, c, d, z2, z3, at, k);
  g6box(D, -X, X, fy - 0.09, fy, z0, z1, M.aluD, level === 2 ? 'tb' : 'b');
  g6q(D, [-X, fy + 0.002, z0], [X, fy + 0.002, z0], [X, fy + 0.002, z1], [-X, fy + 0.002, z1], [0, 1, 0], full ? g6m('#6f767c', 0.6, 0.5) : M.aluD);
  if (full) for (let k = 1; k < 12; k++) { const zz = g6mix(z0, z1, k / 12); g6box(D, -X + 0.05, X - 0.05, fy, fy + 0.008, zz - 0.012, zz + 0.012, M.plate, 'blr'); }
  const zm = (z0 + z1) / 2;
  for (const s of G6S) {
    side(P, s, X - w, X, fy + 0.012, yT, z0 + 0.05, z1 - 0.05, G6P, 'bfn'); g6q(P, [s * (X - w), fy, z0 + 0.05], [s * (X - w), fy, z1 - 0.05], [s * (X - w), yT, z1 - 0.05], [s * (X - w), yT, z0 + 0.05], [-s, 0, 0], G6PD);
    if (level < 2) for (const zz of full ? [z0 + 0.025, zm, z1 - 0.025] : [z0 + 0.025, z1 - 0.025]) side(D, s, X - 0.045, X + 0.018, fy - 0.09, yT + 0.025, zz - 0.032, zz + 0.032, M.grey, 'b');
    if (full) for (const [a, b] of [[z0 + 0.08, zm - 0.055], [zm + 0.055, z1 - 0.08]]) { for (const y of [fy + 0.1, fy + 0.22, fy + 0.34]) side(P, s, X, X + 0.012, y - 0.022, y + 0.022, a, b, G6P); for (const u of [0.2, 0.8]) { const zz = g6mix(a, b, u); side(D, s, X, X + 0.018, fy - 0.05, fy + 0.05, zz - 0.02, zz + 0.02, M.black); } side(D, s, X + 0.012, X + 0.03, yT - 0.07, yT - 0.02, (a + b) / 2 - 0.05, (a + b) / 2 + 0.05, M.alu); }
  }
  // הדלת האחורית — קופסה נפרדת עם צירים וסגרים
  g6box(P, -X + 0.05, X - 0.05, fy + 0.012, yT, z1 - w, z1, G6P, 'lr');
  if (full) { for (const y of [fy + 0.1, fy + 0.22, fy + 0.34]) g6box(P, -X + 0.12, X - 0.12, y - 0.022, y + 0.022, z1, z1 + 0.012, G6P, 'f'); for (const x of [-0.7, 0, 0.7]) g6box(D, x - 0.03, x + 0.03, fy - 0.05, fy + 0.05, z1, z1 + 0.02, M.black, 'f'); for (const s of G6S) { g6box(D, s * 0.9 - 0.03, s * 0.9 + 0.03, yT - 0.09, yT - 0.02, z1 + 0.012, z1 + 0.032, M.alu, 'f'); for (let k = 0; k < 3; k++) { const x = s * (0.14 + k * 0.24); g6q(P, [x, fy + 0.13, z1 + 0.005], [x + s * 0.12, fy + 0.13, z1 + 0.005], [x + s * 0.18, fy + 0.19, z1 + 0.005], [x + s * 0.06, fy + 0.19, z1 + 0.005], [0, 0, 1], F('#f4f6f8')); } } }
  // קיר הראש ומתלה הסולם
  if (full) { for (const s of G6S) g6box(D, s * 0.93 - 0.03, s * 0.93 + 0.03, fy, 1.98, z0 - 0.02, z0 + 0.04, M.grey, 'b'); for (const y of [1.62, 1.95]) g6box(D, -0.9, 0.9, y, y + 0.05, z0 - 0.015, z0 + 0.035, M.grey, 'lr'); for (let k = 1; k < 10; k++) g6box(D, -0.9 + k * 0.18 - 0.008, -0.9 + k * 0.18 + 0.008, 1.67, 1.95, z0, z0 + 0.016, M.aluD, 'tb'); g6box(P, -0.9, 0.9, fy, 1.62, z0 - 0.01, z0 + 0.03, G6P, 'blr'); }
  else { g6box(P, -0.95, 0.95, fy, 1.62, z0 - 0.01, z0 + 0.03, G6P, 'blr'); if (level === 1) { g6box(D, -0.96, 0.96, 1.92, 1.98, z0 - 0.02, z0 + 0.04, M.grey, 'lr'); for (const s of G6S) g6box(D, s * 0.93 - 0.03, s * 0.93 + 0.03, 1.62, 1.92, z0 - 0.02, z0 + 0.04, M.grey, 'tb'); } }
  // ---- המטען: ארגז כלים, קונוסים ותמרור מקופל ----
  g6box(D, -0.86, 0.86, fy, fy + 0.46, z0 + 0.06, z0 + 0.52, M.alu, 'b');
  if (full) { g6box(D, -0.88, 0.88, fy + 0.46, fy + 0.5, z0 + 0.04, z0 + 0.54, M.aluD, 'b'); for (const x of [-0.5, 0.5]) g6box(D, x - 0.05, x + 0.05, fy + 0.38, fy + 0.48, z0 + 0.52, z0 + 0.55, M.black, 'f'); }
  if (level < 2) for (const [x, d] of full ? [[-0.6, 0.86], [-0.2, 0.95], [0.25, 0.84]] : [[-0.6, 0.86], [0.25, 0.84]]) {
    if (full) { g6box(D, x - 0.16, x + 0.16, fy + 0.008, fy + 0.035, z0 + d - 0.16, z0 + d + 0.16, M.org, 'b'); D.cyl(x, fy + 0.27, z0 + d, 0.13, 0.025, 0.46, 'y', M.org, 10, true); D.cyl(x, fy + 0.29, z0 + d, 0.086, 0.063, 0.09, 'y', M.white, 10, true); } else D.cyl(x, fy + 0.25, z0 + d, 0.13, 0.02, 0.5, 'y', M.org, 5, true);
  }
  if (full) for (let k = 0; k < 3; k++) g6box(D, 0.62 + k * 0.07, 0.65 + k * 0.07, fy + 0.01, fy + 0.5, z0 + 0.62, z0 + 1.5, k % 2 ? M.white : M.red, 'b'); // מחסומים מקופלים
}
const X6 = {
  g6rt: { back: g6rtBack, cab: g6rtCab },
  g6us: { back: g6usBack, cab: g6usCab },
  g6uni: { car: g6uniCar },
};


// ==================================================================================================================
// ---- קבוצה 7: משאית המכולות — conttruck, conttruck_turbo ----
// קבינה שלמה משלה (ds.hull, כמו האוטובוס: hbEnd / hbSide / hbGrid) ושלדת מכולות. T — [y, חצי רוחב, נסיגת החזית, נסיגת הגב]
const G7T = [[0.3, 1.2, 0.07, 0], [0.37, 1.238, 0.015, 0], [0.5, 1.25, 0, 0], [0.66, 1.25, 0, 0], [1.08, 1.25, 0.02, 0], [1.5, 1.25, 0.045, 0], [1.72, 1.248, 0.06, 0], [2.48, 1.216, 0.17, 0.01], [2.58, 1.2, 0.2, 0.015], [2.64, 1.165, 0.26, 0.05], [2.67, 1.08, 0.4, 0.12]];
const G7E = { '-1': { bow: 0.085, cx: 0.2, cy: 0.22 }, 1: { bow: 0, cx: 0.05, cy: 0.05 } };
const g7lin = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), g7sym = (a) => [...new Set([...a.map((x) => -x), ...a])].sort((p, q) => p - q);
// תאים בכמה חומרים על אותה רשת: pick(u, v) → חומר (null — חור)
function g7cells(T, U, V, f, pick, off = 0) {
  const M = new Set(); for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j + 1 < V.length; j++) M.add(pick((U[i] + U[i + 1]) / 2, (V[j] + V[j + 1]) / 2));
  for (const m of M) if (m) hbGrid(m.t != null ? T.glass : T.shell, U, V, f, m, off, (u, v) => pick(u, v) !== m);
}
// kit — מה שמבדיל בין הקבינות (ds.g7; ברירת המחדל: משאית המכולות). GU/GY — הגריל, taper — התכנסות למטה, NS — מספר השלבים, LU/LY — הפנס,
// slant — שיפוע הדופן הפנימית, mask — הקצה התחתון של המסכה השחורה, RF — הגג, drl — פסי היום בתוך הפנס
const G7K = { GU: 0.63, GY: [0.68, 1.46], taper: 0.08, NS: 4, LU: [0.67, 1.42], LY: [0.68, 1.06], slant: 0.13, mask: 1.53, visor: 1, fin: 1, back: 1, RF: [[0.5, 2.62, 2.7, 1.0], [0.6, 2.62, 2.79, 1.05], [0.86, 2.62, 2.965, 1.09], [1.12, 2.62, 3.08, 1.11], [1.42, 2.62, 3.15, 1.12], [0, 2.62, 3.17, 1.12]] };
function g7cab(h) {
  const K7 = { ...G7K, ...(h.info.ds.g7 || {}) }, own7 = !!h.info.ds.g7, mk7 = K7.mask, TP = K7.taper;
  const { B, level: lv, info, glows, L } = h, P = B.shell, D = lv ? B.shell : B.detail, turbo = info.livery === 'turbo', z = (d) => d - L / 2, FW = [0, 0, -1];
  const flat = (c, x) => ({ c: lin(c), m: 0, ...x }), M = (c, mr) => (lv ? flat(c) : { c: lin(c), mr }), PT = { c: [1, 1, 1], m: 1 }, INK = flat('#0a0b0d'), LOW = flat('#1c1e21'), DG = flat('#151d25');
  const SAT = M('#1a1c1f', [0.1, 0.4]), RUB = M('#101113', [0, 0.75]), SIL = M('#c9ced3', [0.85, 0.28]), HOLE = M('#050607', [0, 0.85]), GRA = M('#2b2f34', [0.35, 0.36]), GLS = lv ? DG : { t: 1 };
  const F = (u, y) => hbEnd(L, -1, u, y, G7T, G7E), R = (u, y) => hbEnd(L, 1, u, y, G7T, G7E), Sd = (s) => (d, y) => hbSide(L, s, d, y, G7T, G7E), at = (y) => hbAt(y, 1, G7T);
  const Fx = (x, y) => F(x / (at(y) - 0.2), y), bump = turbo ? LOW : K7.bump ? M(...K7.bump) : PT, bo = 0.035, n3 = (a, b, c) => (lv === 2 ? a : lv ? b : c), CO = n3([1, 2], [1, 1.4, 2], [1, 1.2, 1.42, 1.6, 1.8, 2]);
  // שקע: גב כהה בעומק dep, וארבע דפנות. f — החזית (u, y), base — ההיסט של הלוח שבו הוא חתוך
  const pit = (u0, u1, y0, y1, dep, back, base = 0, n = 2) => {
    const X = g7lin(u0, u1, n); hbGrid(P, X, [y0, y1], F, back, base - dep);
    const wall = (A, V, g, nn) => hbGrid(P, A, V, (a, v) => { const [u, y] = g(a), [p, q] = F(u, y), o = base - dep * v; return [[p[0] + q[0] * o, p[1] + q[1] * o, p[2] + q[2] * o], nn]; }, INK);
    wall(X, [0, 1], (a) => [a, y0], [0, 1, 0]); wall(X, [0, 1], (a) => [a, y1], [0, -1, 0]); wall([y0, y1], [0, 1], (a) => [u0, a], [1, 0, 0]); wall([y0, y1], [0, 1], (a) => [u1, a], [-1, 0, 0]);
  };
  // ---- החזית מעל הפגוש ----
  const { GU, GY, LU, LY } = K7, full = !lv;
  const U = g7sym([...n3([0, GU], [0, GU, LU[0]], [0, 0.3, GU, LU[0], 0.8, 0.95]), ...CO, ...(own7 && lv < 2 ? [LU[1]] : [])]), V = own7 ? [...new Set([0.66, ...GY, ...(lv === 2 ? [] : [...LY, mk7, 1.78, 2.42]), ...(full ? [1.3, 2.1, 2.58] : []), 1.72, 2.48, 2.64, 2.67])].sort((a, b) => a - b) : n3([0.66, 1.08, 1.72, 2.48, 2.64, 2.67], [0.66, 0.68, 1.06, 1.46, 1.53, 1.72, 1.78, 2.42, 2.48, 2.6, 2.67], [0.66, 0.68, 0.87, 1.06, 1.46, 1.53, 1.72, 1.78, 2.1, 2.42, 2.48, 2.58, 2.64, 2.67]);
  g7cells(B, U, V, F, (u, y) => {
    const m = Math.abs(u); if (lv === 2) return y > 1.72 && y < 2.48 && m < 1 ? DG : m < GU && y < (own7 ? GY[1] : 1.08) && (!own7 || y > GY[0]) ? INK : PT;
    if (m < GU && y > GY[0] && y < GY[1]) return full ? null : INK;
    if (full && m > LU[0] && m < LU[1] && y > LY[0] && y < LY[1]) return null;
    if (own7 && !K7.visor && y > 2.48 && y < 2.58) return m < 1.2 ? INK : PT;
    if (y > mk7 && y < 1.72) return m < 1 ? INK : PT; // המסכה השחורה: מהגריל ועד השמשה
    if (y > 1.72 && y < 2.48) return m < (full ? 0.95 : 1) && y > 1.78 && y < 2.42 ? GLS : m < 1.2 ? INK : PT;
    return PT;
  });
  if (lv === 2 && !own7) hbGrid(P, [-GU, 0, GU], [1.06, 1.42], F, INK, 0.012);
  // ---- הגריל: שקע עמוק, ובו שלבים רחבים; הצדדים מתכנסים כלפי מטה ----
  if (full) {
    pit(-GU, GU, GY[0], GY[1], 0.1, flat('#060708'), 0, 6);
    if (TP) for (const s of [-1, 1]) for (const [T, off, w] of [[P, 0.001, null], [D, 0.006, 0.02]]) { const e = (v) => GU - TP * (1 - v); hbGrid(T, [0, 1], [0, 0.35, 0.7, 1], (a, v) => F(s * (w ? e(v) - w * (1 - a) : lerp7(e(v), GU, a)), lerp7(GY[0], GY[1], v)), w ? SAT : PT, off); }
    const NS7 = K7.NS, sh = (GY[1] - GY[0]) / NS7;
    for (let i = 0; i < NS7; i++) {
      const yc = GY[0] + sh * (i + 0.5), hh = sh * 0.27, e = GU - TP * (1 - (yc - GY[0]) / (GY[1] - GY[0])) - 0.012, X = g7lin(-e, e, 6), T = turbo ? P : D, m = turbo ? PT : GRA;
      hbGrid(T, X, [0, 1, 2], (u, k) => { const [p, n] = F(u, yc + (k - 1) * hh), o = k === 1 ? 0.012 : k ? -0.012 : -0.03; return [[p[0], p[1], p[2] - o], hbN(n[0], k - 1 ? (k - 1) * 0.55 : 0.05, n[2])]; }, m); // השלב מעוגל
      hbGrid(P, X, [0, 1], (u, k) => { const p = F(u, yc + hh)[0]; return [[p[0], p[1], p[2] + 0.012 + k * 0.08], [0, 1, 0]]; }, INK); hbGrid(P, X, [0, 1], (u, k) => { const p = F(u, yc - hh)[0]; return [[p[0], p[1], p[2] + 0.03 + k * 0.06], [0, -1, 0]]; }, INK);
      hbGrid(D, X, [yc + hh * 0.86, yc + hh * 1.02], (u, y) => { const [p, n] = F(u, y); return [[p[0], p[1], p[2] + 0.004], hbN(n[0], 0.5, n[2])]; }, SIL); // קו כסוף דק
    }
    for (const y of [GY[0], GY[1]]) hbGrid(D, g7lin(-GU, GU, 6), [y - 0.012, y + 0.012], F, SAT, 0.006);
  } else if (lv === 1) for (let i = 0, n = Math.min(4, K7.NS), q = (GY[1] - GY[0]) / n; i < n; i++) { const y = own7 ? GY[0] + q * (i + 0.5) : 0.775 + i * 0.19, e = own7 ? GU * 0.94 : 0.52, w = own7 ? q * 0.26 : 0.05; hbGrid(P, [-e, 0, e], [y - w, y + w], F, turbo ? PT : flat('#3a3f45'), 0.012); }
  // ---- פנסים גבוהים בשקע: דופן פנימית נטויה, קערות, פס יום, איתות וכיסוי ----
  for (const s of [-1, 1]) {
    const e = (y) => LU[0] + K7.slant * (1 - (y - LY[0]) / (LY[1] - LY[0])), f = (t, v) => { const y = lerp7(LY[0], LY[1], v); return F(s * lerp7(e(y), LU[1], t), y); }, X = n3([0, 0.55, 1], [0, 0.3, 0.6, 1], g7lin(0, 1, 6));
    if (full) { pit(s * LU[0], s * LU[1], LY[0], LY[1], 0.06, INK, 0, 5); hbGrid(P, [0, 1], [0, 0.5, 1], (t, v) => { const y = lerp7(LY[0], LY[1], v); return F(s * lerp7(LU[0], e(y), t), y); }, PT, 0.0015); hbGrid(P, [0, 1], [0, 1], (k, v) => { const y = lerp7(LY[0], LY[1], v), [p, n] = F(s * e(y), y), o = -0.05 * k; return [[p[0] + n[0] * o, p[1], p[2] + n[2] * o], [s, 0, -0.2]]; }, INK); }
    hbGrid(B.lights, X, full ? [0.03, 0.97] : [0.05, 0.95], f, { c: lin('#7d8894'), mr: [0.4, 0.06], g: LG.head }, full ? -0.036 : 0.014, null, (t, v) => (full ? [0.15 + t * 0.7, v] : [t, v]));
    if (!full) continue;
    const DR = { c: lin('#ffffff'), mr: [0, 0.25], g: LG.head }, AM = { c: lin('#e08a1a'), mr: [0.1, 0.2], g: s < 0 ? LG.indL : LG.indR };
    if (K7.drl) for (const [a, b, c, d] of K7.drl) hbGrid(B.lights, g7lin(a, b, b - a > 0.3 ? 4 : 1), g7lin(c, d, 2), f, DR, -0.022);
    else if (turbo) for (const v of [0.12, 0.24]) hbGrid(B.lights, g7lin(0.06, 0.7, 4), [v - 0.03, v + 0.03], f, DR, -0.022); // שני פסים שוכבים
    else hbGrid(B.lights, [0.02, 0.07], [0.45, 0.7, 0.95], f, DR, -0.022); // קצה קצר לאורך הדופן הנטויה, בהמשך לפס העליון
    hbGrid(B.lights, [0.86, 0.95], [0.12, 0.5, 0.88], f, AM, -0.02);
    hbGrid(B.glass, X, [0, 1], f, { t: 0 }, 0.001);
    const p = f(0.4, 0.45)[0]; glows.push({ p: [p[0], p[1], p[2] - 0.05], n: FW, size: 0.6, g: LG.head, col: LIGHT_COLORS[0] });
  }
  // פס אור דק לכל רוחב החזית (הקבינה הארוכה) · מסגרת מתכת ולוח כתום (המכלית)
  if (K7.bar && lv < 2) { const o = lv ? 0.014 : 0.004, X = g7lin(-LU[1], LU[1], lv ? 6 : 14); hbGrid(P, X, [K7.bar - 0.035, K7.bar + 0.035], F, flat('#0b0c0e'), o); hbGrid(B.lights, X, [K7.bar - 0.011, K7.bar + 0.011], F, { c: lin('#ffffff'), mr: [0, 0.25], g: LG.head }, o + 0.005); }
  if (K7.crease && full) for (const y of K7.crease) hbGrid(P, g7lin(-1, 1, 10), [y - 0.005, y + 0.005], F, INK, 0.002); // תפרי הלוח הסגור
  if (K7.adr && lv < 2) { const [cx, cy] = K7.adr, q = (w, hh, k, m) => { const p = Fx(cx, cy)[0]; P.box(cx, cy, p[2] - 0.03 - k, w, hh, 0.014, m); }; q(0.38, 0.19, -0.02, INK); q(0.36, 0.17, -0.014, flat('#f07a12')); q(0.36, 0.012, -0.01, INK); }
  // ---- פגוש מדורג: בולט, עם פתחי אוויר, פנסי ערפל, מדרך ולוחית בשקע ----
  { const BU = g7sym([...n3([0], [0, 0.6], [0, 0.31, 0.39, 0.7, 0.9]), ...CO]), CU = [[-0.31, 0.31, 0.43, 0.59], [-0.7, -0.39, 0.43, 0.59], [0.39, 0.7, 0.43, 0.59]];
    hbGrid(P, BU, [0.3, 0.37], F, LOW, bo); g7cells(B, BU, n3([0.37, 0.64], [0.37, 0.64], [0.37, 0.43, 0.59, 0.64]), F, (u, y) => (full && CU.some((c) => u > c[0] && u < c[1] && y > c[2] && y < c[3]) ? null : bump), bo);
    hbGrid(P, BU, [0, 1], (u, v) => { const [p, n] = F(u, 0.64 + v * 0.02), o = bo * (1 - v); return [[p[0] + n[0] * o, p[1], p[2] + n[2] * o], [0, 1, -0.2]]; }, turbo ? LOW : flat('#26292d'));
    for (const s of [-1, 1]) hbGrid(P, [0, 1], [0.3, 0.37, 0.64], (k, y) => { const [p, n] = F(s * 2, y); return [[p[0] + n[0] * bo * (1 - k), p[1], p[2]], [0, 0, 1]]; }, bump);
    if (full) {
      for (const c of CU) pit(...c, 0.05, flat('#08090a'), bo, 3);
      for (const c of CU.slice(1)) for (const y of [0.483, 0.537]) hbGrid(D, g7lin(c[0] + 0.01, c[1] - 0.01, 2), [y - 0.012, y + 0.012], F, GRA, bo - 0.014);
      for (const s of [-1, 1]) { const p = F(s * 0.81, 0.51)[0]; D.cyl(p[0], p[1], p[2] - bo - 0.004, 0.062, 0.056, 0.02, 'z', SAT, 14); B.lights.cyl(p[0], p[1], p[2] - bo - 0.01, 0.044, 0.044, 0.018, 'z', { c: lin('#d9e0e6'), mr: [0.1, 0.12], g: LG.head }, 12); }
      { const p = F(0, 0.395)[0]; D.cbox(0, 0.4, p[2] - bo - 0.012, 0.7, 0.035, 0.05, 0.01, GRA); } // מדרך
    }
    if (lv < 2) hbGrid(B.lights, [-0.26, 0.26], [0.455, 0.565], (x, y) => { const p = Fx(0.05, y)[0]; return [[x, y, p[2] - bo + (full ? 0.022 : -0.012)], FW]; }, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateF }, 0, null, (x, y) => [(0.26 - x) / 0.52, (y - 0.455) / 0.11]);
  }
  if (turbo && lv < 2) hbGrid(B.lights, g7lin(-0.26, 0.26, 4), [1.475, 1.695], F, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, lv ? 0.022 : 0.012, null, (u, y) => decalUV('turbo', 0.1 + ((0.26 - u) / 0.52) * 0.8, 0.1 + ((y - 1.475) / 0.22) * 0.8));
  if (full) {
    if (!turbo) hbGrid(D, g7lin(-1, 1, 8), [1.524, 1.536], F, SIL, 0.004);
    for (const s of [-1, 1]) { const q = (x, y, o) => { const p = Fx(x, y)[0]; return [p[0], p[1], p[2] - o]; }; D.sweep([q(s * 0.52, 1.59, 0), q(s * 0.53, 1.59, 0.045), q(s * 0.8, 1.59, 0.045), q(s * 0.81, 1.59, 0)], [0.012, 0.012, 0.012, 0.012], SIL, { seg: 5, ref: [0, 1, 0] }); } // ידיות לניקוי השמשה
    // כנפוני הפינה: לוח מורם עם חריץ כהה מאחוריו
    for (const s of [-1, 1]) {
      const UV = [1.12, 1.3, 1.5, 1.72], y0 = 1.13, y1 = 1.69, o = 0.04; hbGrid(P, UV.map((u) => u * s), [y0, y1], F, PT, o); hbGrid(P, [1.06, 1.78].map((u) => u * s), [y0 - 0.03, y1 + 0.02], F, INK, 0.004); hbGrid(P, [1.06, 1.3, 1.5, 1.78].map((u) => u * s), [y0 - 0.03, y1 + 0.02], F, INK, 0.003);
      for (const u of [UV[0], UV[3]]) hbGrid(P, [0, 1], [y0, y1], (k, y) => { const [p, n] = F(s * u, y); return [[p[0] + n[0] * o * k, p[1], p[2] + n[2] * o * k], u < 1.2 ? [-s, 0, -0.3] : [s * 0.2, 0, 1]]; }, PT);
      for (const [y, k] of [[y0, -1], [y1, 1]]) hbGrid(P, UV.map((u) => u * s), [0, 1], (u, v) => { const [p, n] = F(u, y); return [[p[0] + n[0] * o * v, p[1], p[2] + n[2] * o * v], [0, k, 0]]; }, PT);
    }
    // מגבים
    for (const [x0, x1, x2] of [[-0.7, -0.2, 0.3], [0.42, 0.92, 0.42]]) {
      const p0 = Fx(x0, 1.745)[0], p1 = Fx((x1 + x2) / 2, 1.89)[0], e0 = Fx(x1, 1.84)[0], e1 = Fx(x2, 1.93)[0], up = (p, k) => [p[0], p[1], p[2] - k];
      D.sweep([up(p0, 0.02), up(p1, 0.045)], [0.013, 0.008], RUB, { seg: 4 }); D.sweep([up(e0, 0.02), up(e1, 0.02)], [0.011, 0.011], RUB, { seg: 4 }); D.cyl(p0[0], p0[1], p0[2] - 0.02, 0.028, 0.024, 0.04, 'z', SAT, 8);
    }
  }
  // ---- מגן שמש מעושן ----
  if (lv < 2 && K7.visor) { const X = n3(null, g7lin(-1.06, 1.06, 3), g7lin(-1.06, 1.06, 10)), f = (o) => (u, v) => { const p = F(u, 2.56)[0]; return [[p[0], p[1] - 0.13 * v + o, p[2] - 0.015 - 0.17 * v], [0, 0.75, -0.65]]; }, VZ = M('#14171b', [0.1, 0.14]);
    hbGrid(D, X, [0, 1], f(0), VZ); if (full) { hbGrid(D, X, [0, 1], (u, v) => [f(-0.014)(u, v)[0], [0, -0.75, 0.65]], VZ); hbGrid(D, X, [0, 1], (u, v) => { const p = f(-0.014 * v)(u, 1)[0]; return [p, FW]; }, VZ); } }
  // ---- גג ומסיט רוח ----
  { const UU = g7sym([...n3([0], [0], [0, 0.5]), ...CO]); hbGrid(P, UU, [0, 1], (u, v) => { const p = F(u, 2.67)[0]; return [v ? [p[0], 2.672, z(0.95)] : p, [0, 1, 0]]; }, PT);
    P.quad([-1.08, 2.672, z(0.95)], [-1.08, 2.672, z(L - 0.1)], [1.08, 2.672, z(L - 0.1)], [1.08, 2.672, z(0.95)], PT);
    const RF = K7.RF.map((q, i, a) => (i === a.length - 1 ? [L + 0.04, ...q.slice(1)] : q));
    const R7 = lv === 2 ? [RF[0], RF[2], RF[5]] : lv ? [RF[0], RF[1], RF[3], RF[5]] : RF, sg = n3(6, 10, 18), q = (i, j) => { const [d, y0, y1, w] = R7[i], t = (j / sg) * Math.PI, c = Math.cos(t); return [Math.sign(c) * Math.abs(c) ** 0.3 * w, y0 + (y1 - y0) * Math.max(0, Math.sin(t)) ** 0.38, z(d)]; };
    hbGrid(P, R7.map((_, i) => i), g7lin(0, sg, sg), (i, j) => { const a = q(Math.max(0, i - 1), j), b = q(Math.min(R7.length - 1, i + 1), j), c = q(i, Math.max(0, j - 1)), d = q(i, Math.min(sg, j + 1)), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], k = m[1] + m[0] * Math.sign(Math.cos((j / sg) * Math.PI)) * 0.5 < 0 ? -1 : 1; return [q(i, j), hbN(m[0] * k, m[1] * k, m[2] * k)]; }, PT);
    for (const [i, e] of [[0, -1], [R7.length - 1, 1]]) for (let j = 0; j < sg; j++) { const a = q(i, j), b = q(i, j + 1), o = [0, R7[i][1], a[2]]; if (e > 0) P.tri(o, a, b, PT); else P.tri(o, b, a, PT); }
    if (full) for (const x of [-0.8, 0, 0.8]) { const y = (K7.lampY || 2.79) - 0.02 * x * x, zz = z(K7.lampD || 0.6); B.lights.cbox(x, y, zz, 0.12, 0.04, 0.07, 0.012, { c: lin('#e8931c'), mr: [0.05, 0.2], g: LG.aux }, { rx: 0.7 }); glows.push({ p: [x, y + 0.03, zz - 0.05], n: FW, size: 0.22, g: LG.aux, col: '#ffa020' }); } }
  // ---- הצד ----
  const dA = h.S.dA, r = h.S.r, ra = r + 0.055, NA = n3(4, 6, 12), yb = (d) => { const q = Math.abs(d - dA); return q <= ra + 1e-6 ? r + Math.sqrt(Math.max(0, ra * ra - q * q)) : 0.3; };
  const wy = (d) => 1.7 + 0.08 * Math.max(0, Math.min(1, (d - 0.8) / 0.1)); // קו החלון יורד לפנים
  for (const s of [-1, 1]) {
    const f = Sd(s), n = [s, 0, 0], K = lv === 2 ? [1.08, 0, 2.38, 2.48, 2.64, 2.67] : [1.08, -1, 0, 2.34, 2.38, 2.48, 2.58, 2.64, 2.67], Y = (d, k) => (K[k] < 0 ? wy(d) - 0.04 : K[k] === 0 ? wy(d) : K[k]);
    const DN = lv === 2 ? [0, 0.52, 0.8, 0.9, 1.34, L] : [0, 0.46, 0.5, 0.54, 0.8, 0.9, 1.31, 1.35, 1.42, L], G8 = lv ? DG : { t: 1, g: 8 };
    g7cells(B, DN, K.map((_, k) => k), (d, k) => f(d, Y(d, k)), (d, k) => {
      if (lv === 2) return k > 1 && k < 2 && d > 0.52 && d < 1.34 ? DG : PT;
      return k > 2 && k < 3 && d > 0.54 && d < 1.31 ? G8 : k > 1 && k < 4 && d > 0.5 && d < 1.35 ? INK : PT;
    });
    // מתחת לדלת: פח עם שקע המדרגות לפני הגלגל
    const st = [0, 0.35, 0.645, dA - ra - 1e-3, ...g7lin(0, 1, NA).map((t) => dA - ra * Math.cos(t * Math.PI)), dA + ra + 1e-3, L], RW = lv === 2 ? [0.3, 1.08] : [0.3, 0.37, 0.45, 0.64, 1.0, 1.08];
    for (let i = 0; i + 1 < st.length; i++) { const a = st[i], b = st[i + 1], YY = (d, k) => Math.min(1.08, Math.max(d === a ? yb(a + 1e-5) : yb(b - 1e-5), RW[k]));
      g7cells(B, [a, b], RW.map((_, k) => k), (d, k) => f(d, YY(d, k)), (d, k) => (full && i === 1 && k > 2 && k < 4 ? null : lv < 2 && (k < 1 || (turbo && k < 3)) ? LOW : i === 1 && lv === 1 && k > 2 && k < 4 ? INK : PT)); }
    if (full) {
      const a = 0.35, b = 0.645, x = s * 1.25, dp = 0.2; // שקע המדרגות
      hbGrid(P, [a, b], [0.45, 1.0], (d, y) => [[x - s * dp, y, z(d)], n], flat('#0a0b0c')); for (const [d, k] of [[a, 1], [b, -1]]) hbGrid(P, [0, dp], [0.45, 1.0], (o, y) => [[x - s * o, y, z(d)], [0, 0, k]], INK); hbGrid(P, [a, b], [0, dp], (d, o) => [[x - s * o, 1.0, z(d)], [0, -1, 0]], INK);
      for (const y of [0.45, 0.72]) { D.cbox(x - s * 0.1, y, z((a + b) / 2), 0.2, 0.04, b - a - 0.01, 0.008, M('#787f85', [0.7, 0.42])); D.box(x + s * 0.002, y, z((a + b) / 2), 0.006, 0.022, b - a - 0.06, M('#e8b51e', [0.1, 0.45])); }
      // ידית הדלת, מאחז אנכי מאחורי הדלת, ומחזיר אור
      { const p = f(1.24, 1.52)[0]; D.cbox(p[0] + s * 0.003, 1.52, p[2], 0.012, 0.075, 0.24, 0.005, HOLE); D.cbox(p[0] + s * 0.022, 1.53, p[2], 0.022, 0.028, 0.2, 0.007, SAT); }
      { const g = (y, o) => { const p = f(1.53, y)[0]; return [p[0] + s * o, y, p[2]]; }; D.sweep([g(1.16, -0.01), g(1.19, 0.05), g(2.2, 0.05), g(2.23, -0.01)], [0.014, 0.014, 0.014, 0.014], SIL, { seg: 6, ref: [0, 0, 1] }); }
      // קשת הגלגל: חיפוי כהה בולט
      const N = 14, arc = (u) => { const t = u * (N + 2); return t < 1 ? [-1, 0.31 + (r - 0.31) * t] : t > N + 1 ? [1, r - (r - 0.31) * (t - N - 1)] : (() => { const q = ((t - 1) / N) * Math.PI; return [-Math.cos(q), Math.sin(q), 1]; })(); };
      const aq = (rr, x0) => (u) => { const q = arc(u), y = q[2] ? r + q[1] * rr : q[1]; return [s * (at(Math.max(0.5, y)) + x0), y, z(dA) + q[0] * rr]; }, KA = [aq(ra - 0.012, -0.1), aq(ra - 0.012, 0.022), aq(ra + 0.05, 0.022), aq(ra + 0.062, 0)];
      patch(D, (u, v) => KA[Math.round(v * 3)](u), N + 2, 3, 0, M('#1b1d20', [0, 0.62]), n);
      // כנף הצד של מסיט הרוח, מאחורי הקבינה
      if (K7.fin) P.cbox(s * 1.195, 1.82, z(L + 0.075), 0.04, 1.5, 0.24, 0.014, PT, { rz: s * 0.03, top: [1, 0.8] });
    } else if (K7.fin) P.box(s * 1.195, 1.82, z(L + 0.06), 0.04, 1.5, 0.2, PT);
    if (lv < 2) { hbGrid(P, g7lin(0, 1, lv ? 5 : 10), [1.2, 0.74], (u, x) => { const a = u * (Math.PI + 0.7) - 0.35; return [[s * x, r + Math.sin(a) * (ra + 0.006), z(dA) - Math.cos(a) * (ra + 0.006)], [0, -Math.sin(a), Math.cos(a)]]; }, flat('#08090a', { ao: 0.5 })); hbGrid(P, [dA - ra, dA + ra], [0.36, 1.0], (d, y) => [[s * 0.74, y, z(d)], n], flat('#08090a', { ao: 0.5 })); }
    // מראות: שתי זרועות, בית גבוה ומתחתיו מראה רחבת זווית, בכיסוי בצבע
    const xm = s * 1.43, zm = z(0.3), cap = turbo ? PT : null;
    if (!full) { P.box(xm, 2.1, zm, 0.2, 0.62, 0.11, INK); if (lv === 1) P.box(s * 1.3, 2.36, zm + 0.08, 0.16, 0.035, 0.035, INK); continue; }
    for (const y of [2.38, 1.8]) { const p = f(0.47, y)[0]; D.sweep([[p[0] - s * 0.03, y, p[2]], [p[0] + s * 0.05, y, p[2] - 0.06], [xm, y, zm]], [0.017, 0.017, 0.017], SAT, { seg: 6 }); }
    for (const [y, hh] of [[2.2, 0.4], [1.88, 0.2]]) {
      D.cbox(xm, y, zm, 0.23, hh, 0.12, 0.04, SAT, { ry: s * 0.1 }); if (cap) P.cbox(xm, y, zm - 0.025, 0.236, hh * 0.9, 0.085, 0.035, cap, { ry: s * 0.1 });
      const c = Math.cos(0.1), sn = Math.sin(s * 0.1), q = (x, yy) => [xm + x * c + 0.0615 * sn, yy, zm - x * sn + 0.0615 * c]; D.quad(q(-0.09, y - hh / 2 + 0.025), q(0.09, y - hh / 2 + 0.025), q(0.09, y + hh / 2 - 0.025), q(-0.09, y + hh / 2 - 0.025), M('#a9b8c4', [0.55, 0.06]));
    }
    B.lights.cbox(xm + s * 0.02, 2.28, zm - (cap ? 0.07 : 0.062), 0.13, 0.025, 0.02, 0.006, { c: lin('#e08a1a'), mr: [0.1, 0.2], g: s < 0 ? LG.indL : LG.indR });
  }
  if (turbo) for (const s of [-1, 1]) hbGrid(B.lights, [0.55, 1.15], [1.16, 1.46], Sd(s), { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, lv ? 0.014 : 0.005, null, (d, y) => decalUV('turbo', s > 0 ? (1.15 - d) / 0.6 : (d - 0.55) / 0.6, (y - 1.16) / 0.3));
  // תא השינה: חלון כהה צר ופתחי אוויר מאחורי הדלת
  if (K7.sleeper && lv < 2) for (const s of [-1, 1]) {
    const f = Sd(s), [a, b] = K7.sleeper, o = lv ? 0.012 : 0.003; hbGrid(P, [a, b], [1.9, 2.36], f, INK, o); if (!full) continue;
    for (let i = 0; i < 4; i++) hbGrid(P, [L - 0.26, L - 0.07], [0.72 + i * 0.06, 0.75 + i * 0.06], f, INK, o);
    hbGrid(D, [a - 0.02, b + 0.02], [1.868, 1.882], f, SIL, 0.006);
  }
  // ---- הגב והתחתית ----
  hbGrid(P, n3([-2, -1, 1, 2], [-2, -1, 1, 2], [-2, -1, 0, 1, 2]), n3([0.6, 2.58, 2.67], [0.6, 2.58, 2.67], [0.6, 1.5, 2.48, 2.58, 2.64, 2.67]), R, PT);
  if (full) for (const y of [1.0, 1.5, 2.0]) hbGrid(P, [-0.9, 0.9], [y, y + 0.05], R, flat('#1d2024'), 0.012);
  P.quad([-1.18, 0.36, z(0.25)], [1.18, 0.36, z(0.25)], [1.18, 0.36, z(dA - ra)], [-1.18, 0.36, z(dA - ra)], flat('#0b0c0d')); P.quad([-0.74, 0.6, z(dA - ra)], [0.74, 0.6, z(dA - ra)], [0.74, 0.6, z(L)], [-0.74, 0.6, z(L)], flat('#0b0c0d'));
}
const lerp7 = (a, b, t) => a + (b - a) * t;
// השלדה: מיכל דלק, מצברים, מיכלי אוויר, מעקי צד, נועלי מכולה ופס פנסים. המכולה יושבת ב-CONT_DECK (systems/port/mesh.js): y ‏1.16, מרכז z ‏1.02, אורך 6.06
function g7far(h) { // רמות 1–2: קורות פתוחות, מיכלים, כנפי בוץ ופנסים
  const { B, info, level: lv } = h, { z0, z1, W, r } = truckPlan(info), P = B.shell, turbo = info.livery === 'turbo', near = lv === 1, f = (c) => ({ c: lin(c), m: 0 }), FR = f(turbo ? '#1d2024' : '#3b424a'), DK = f('#0f1113'), BM = turbo ? { c: [1, 1, 1], m: 1 } : f('#7d858c'), ALU = f('#aab1b7'), t = (info.tandem || 0) / 2;
  for (const s of SIDES) {
    P.box(s * W * 0.2, 0.88, (z0 + z1) / 2, 0.12, 0.3, z1 - z0 - 0.06, FR); P.box(s * (W / 2 - 0.34), 0.69, z0 + (s < 0 ? 1.25 : 1.0), 0.5, 0.48, s < 0 ? 2.3 : 1.75, s < 0 ? ALU : near ? f('#54595e') : DK);
    if (near) { P.box(s * (W / 2 - 0.05), 0.55, z0 + 1.7, 0.03, 0.22, 3.1, ALU); for (const z of [info.zR - t, info.zR + t]) { P.box(s * (W / 2 - 0.3), Math.min(1.03, r * 2 + 0.06), z, 0.6, 0.04, r * 1.4, DK); P.box(s * (W / 2 - 0.3), r + 0.05, z + r + 0.1, 0.55, 0.55, 0.03, DK); } }
    B.lights.quad([s * 0.98 - 0.14, 0.675, z1 + 0.055], [s * 0.98 + 0.14, 0.675, z1 + 0.055], [s * 0.98 + 0.14, 0.785, z1 + 0.055], [s * 0.98 - 0.14, 0.785, z1 + 0.055], { c: lin('#b3141c'), mr: [0.02, 0.26], g: LG.tail });
    if (near) B.lights.quad([s * 0.74 - 0.08, 0.68, z1 + 0.055], [s * 0.74 + 0.08, 0.68, z1 + 0.055], [s * 0.74 + 0.08, 0.78, z1 + 0.055], [s * 0.74 - 0.08, 0.78, z1 + 0.055], { c: lin('#e08a1a'), mr: [0.1, 0.2], g: s < 0 ? LG.indL : LG.indR });
  }
  for (const z of [1.02 - 2.93, 1.02 + 2.93]) P.box(0, 1.075, z, 2.42, 0.15, 0.2, BM); if (near) for (const z of [0.02, 2.02]) P.box(0, 1.075, z, 1.5, 0.15, 0.12, FR);
  P.box(0, 0.75, z1 - 0.01, 2.36, 0.22, 0.1, DK); backQuad(P, z1 + 0.045, -1.1, 1.1, 0.9, 0.97, f('#c9443e')); if (near) { P.box(0, 0.5, z1 - 0.06, 2.3, 0.13, 0.1, DK); backQuad(P, z1 - 0.005, -1.1, 1.1, 0.455, 0.545, f('#c9443e')); P.box(0, 1.54, z0 + 0.09, 2.1, 0.1, 0.05, f('#e8b51e')); P.box(-0.86, 1.72, z0 - 0.02, 0.3, 1.2, 0.12, DK);
    hbGrid(B.lights, [-0.26, 0.26], [0.675, 0.785], (a, b) => [[a, b, z1 + 0.055], [0, 0, 1]], { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR }, 0, null, (a, b) => [(a + 0.26) / 0.52, (b - 0.675) / 0.11]); }
}
function g7frame(h) {
  if (h.level) { g7far(h); return true; }
  const { B, info, glows } = h, p = truckPlan(info), { z0, z1, W } = p, D = B.detail, P = B.shell, turbo = info.livery === 'turbo', zm = (z0 + z1) / 2, len = z1 - z0, Y = 1.16, f1 = (c) => ({ c: lin(c), m: 0 }), M = (c, mr) => ({ c: lin(c), mr });
  const FR = f1(turbo ? '#1d2024' : '#3b424a'), FD = f1('#16191c'), BEAM = turbo ? { c: [1, 1, 1], m: 1 } : f1('#7d858c'), DK = M('#1b1d20', [0, 0.62]), HOLE = M('#050607', [0, 0.85]);
  p.lid = Y - 0.13; truckChassis({ ...p, fb: 0.78 }, info, B, { guards: true, tanks: false });
  for (const sx of SIDES) P.cbox(sx * W * 0.2, 0.925, zm, 0.1, 0.2, len - 0.06, 0.015, FR, { bot: FD });
  // שמאל: מיכל דלק עם רצועות ומדרך · ימין: ארגז מצברים ושני מיכלי אוויר · ארגז כלים
  g7tank(D, -(W / 2 - 0.36), 0.69, z0 + 0.12, z0 + 1.42, 0.26, 0.28); D.cbox(-(W / 2 - 0.34), 0.975, z0 + 0.77, 0.44, 0.025, 1.2, 0.008, M('#787f85', [0.7, 0.42]));
  const xb = W / 2 - 0.34; D.cbox(xb, 0.7, z0 + 0.44, 0.46, 0.46, 0.62, 0.03, DK); D.cbox(xb, 0.94, z0 + 0.44, 0.48, 0.05, 0.64, 0.012, M('#2b2f34', [0.35, 0.4])); for (const k of [-0.16, 0.16]) D.cbox(W / 2 - 0.105, 0.86, z0 + 0.44 + k, 0.02, 0.1, 0.04, 0.005, M('#8d9499', [0.75, 0.4]));
  for (const [x, y] of [[W / 2 - 0.26, 0.6], [W / 2 - 0.5, 0.78]]) { D.cyl(x, y, z0 + 1.36, 0.115, 0.115, 0.82, 'z', TK.alu, 14); for (const k of [-0.26, 0.26]) D.cyl(x, y, z0 + 1.36 + k, 0.12, 0.12, 0.03, 'z', TK.frameD, 14, true); }
  D.cbox(-(W / 2 - 0.34), 0.7, z0 + 2.0, 0.44, 0.42, 0.8, 0.02, TK.alu, { bot: TK.aluD }); D.cbox(-(W / 2 - 0.115), 0.78, z0 + 2.0, 0.015, 0.05, 0.12, 0.004, DK);
  D.cyl(-(W / 2 - 0.3), 0.98, z0 + 1.52, 0.035, 0.035, 0.05, 'y', M('#2461b8', [0, 0.45]), 8);
  // הרווח שמאחורי הקבינה: קנה יניקה, לוח מחברים וכבלי אוויר
  D.cbox(-0.86, 1.72, z0 - 0.02, 0.3, 1.2, 0.13, 0.03, DK); for (let k = 0; k < 6; k++) D.box(-0.86, 1.92 + k * 0.065, z0 + 0.048, 0.25, 0.03, 0.008, HOLE);
  D.cbox(0.35, 1.42, z0 - 0.02, 0.7, 0.22, 0.1, 0.02, TK.frame); for (const [x, c] of [[0.15, '#c8281e'], [0.35, '#22262b'], [0.55, '#e8b51e']]) { const pts = []; for (let i = 0; i <= 7; i++) pts.push([x + (i % 2 ? 0.03 : -0.03), 1.4 - i * 0.07, z0 + 0.05 + Math.sin((i / 7) * Math.PI) * 0.06]); D.sweep(pts, 0.015, M(c, [0, 0.5]), { seg: 5 }); }
  D.cbox(0, 1.02, z0 + 0.06, 0.95, 0.03, 0.36, 0.008, M('#787f85', [0.7, 0.42])); // משטח דריכה
  // קורות רוחב ונועלי פינה
  const e0 = 1.02 - 3.03 + 0.1, e1 = 1.02 + 3.03 - 0.1;
  for (const z of [e0, 0.02, 2.02, e1]) {
    const end = z === e0 || z === e1; P.cbox(0, Y - 0.085, z, end ? 2.42 : 1.5, 0.15, end ? 0.2 : 0.12, 0.015, end ? BEAM : FR, { bot: end ? undefined : FD });
    if (end) for (const sx of SIDES) { const x = sx * 1.12; D.cbox(x, Y - 0.02, z, 0.19, 0.035, 0.19, 0.008, TK.aluD); D.cbox(x, Y + 0.012, z, 0.07, 0.03, 0.11, 0.01, TK.yellow); D.cyl(x + sx * 0.03, Y - 0.17, z, 0.018, 0.018, 0.16, 'x', TK.yellow, 6); D.cbox(sx * 1.215, Y - 0.085, z, 0.012, 0.06, 0.12, 0.003, TK.amberR); }
  }
  for (const sx of SIDES) { D.cbox(sx * 1.0, Y + 0.16, z0 + 0.09, 0.09, 0.56, 0.06, 0.012, TK.frame); D.cbox(sx * 1.0, Y + 0.02, z0 + 0.18, 0.07, 0.07, 0.24, 0.01, TK.frame, { rx: 0.5 }); }
  D.cbox(0, Y + 0.38, z0 + 0.09, 2.1, 0.1, 0.05, 0.012, TK.yellow);
  // קורת הקצה, פס מחזיר אור, ופס פנסים עם לוחית בשקע
  P.cbox(0, 0.93, z1 - 0.05, W * 0.92, 0.18, 0.08, 0.015, FR); for (let k = 0; k < 8; k++) backQuad(D, z1 - 0.0085, -W * 0.44 + (k * W * 0.88) / 8, -W * 0.44 + ((k + 1) * W * 0.88) / 8, 0.9, 0.97, k % 2 ? TK.redR : TK.whiteR);
  const y = 0.73, zl = z1 + 0.02;
  D.cbox(0, y, zl, 2.36, 0.19, 0.06, 0.015, DK); D.box(0, y, zl + 0.0305, 0.6, 0.15, 0.002, HOLE);
  for (const sx of SIDES) { // שלושה תאים בכל צד, בתוך מסגרת
    D.cbox(sx * 0.86, y, zl + 0.012, 0.56, 0.155, 0.05, 0.012, M('#0d0f11', [0.1, 0.3]));
    const T = { c: lin('#b3141c'), mr: [0.02, 0.26], g: LG.tail }, Q = (x, w, m, uv) => hbGrid(B.lights, [x - w / 2, x + w / 2], [y - 0.055, y + 0.055], (a, b) => [[a, b, zl + 0.04], [0, 0, 1]], m, 0, null, uv);
    Q(sx * 0.98, 0.26, T, (a, b) => [(a - sx * 0.98) / 0.26 + 0.5, (b - y + 0.055) / 0.11]); Q(sx * 0.785, 0.11, { c: lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? LG.indL : LG.indR }); Q(sx * 0.67, 0.1, { c: lin('#ecebea'), mr: [0.2, 0.15], g: LG.rev });
    glows.push({ p: [sx * 0.98, y, zl + 0.08], n: [0, 0, 1], size: 0.5, g: LG.tail, col: LIGHT_COLORS[1] });
  }
  for (const [a, b, c, d] of [[-0.3, 0.3, 0.075, 0.085], [-0.3, 0.3, -0.085, -0.075]]) D.box((a + b) / 2, y + (c + d) / 2, zl + 0.04, b - a, d - c, 0.03, DK); for (const s of SIDES) D.box(s * 0.3, y, zl + 0.04, 0.012, 0.17, 0.03, DK);
  hbGrid(B.lights, [-0.26, 0.26], [y - 0.055, y + 0.055], (a, b) => [[a, b, zl + 0.033], [0, 0, 1]], { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR }, 0, null, (a, b) => [(a + 0.26) / 0.52, (b - y + 0.055) / 0.11]);
  g7marks(B, glows, W / 2 - 0.02, 0.83, [z0 + 0.3, zm - 0.3, z1 - 0.12]);
  return true;
}
// מרחוק: קורת הפנסים האחורית — שהפנסים לא ירחפו
const g7beam = (h) => { if (!h.level) return; const p = truckPlan(h.info); h.B.shell.box(0, 0.73, p.z1 - 0.045, 2.36, 0.16, 0.06, { c: lin('#14161a'), m: 0 }); };
const X7 = {
  g7semi: { hull: g7cab, body: g7beam }, g7tank: { hull: g7cab, body: g7beam }, g7cont: { hull: g7cab, back: g7frame } };


// ==================================================================================================================
const EXTRA = { ...X1, ...X2, ...X3, ...X4, ...X5, ...X6, ...X7 };
const call = (part, S, info, B, glows, level) => {
  const x = info.ds && info.ds.xb && EXTRA[info.ds.xb], f = x && x[part];
  return f ? f({ S, info, B, glows, sf: surf(S), level, z: (d) => d - S.L / 2, dm: info.d, W: S.W, L: S.L }) : false;
};
export const extraB = (part, S, info, B, glows, level) => { call(part, S, info, B, glows, level); };
export const backB = (S, info, B, glows, level) => call('back', S, info, B, glows, level) === true;
/** ds.hull — הדגם בונה את כל הגוף בעצמו (במקום הלופט ו-carTrim / lodTrim) */
export const hullB = (S, info, B, glows, level) => !!(info.ds && info.ds.hull) && call('hull', S, info, B, glows, level) !== false;
