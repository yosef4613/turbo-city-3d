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
