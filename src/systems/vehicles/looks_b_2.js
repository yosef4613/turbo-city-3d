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
const X5 = {
};


// ==================================================================================================================
// ---- קבוצה 6 ----
import * as g6T from './trim.js';
import { lin as g6lin, LG as g6LG, LIGHT_COLORS as g6LC } from './geo.js';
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
// קשת הגלגל: הדופן שבין הקשת לבין y1, והטבעת המודגשת סביבה
function g6arch(B, x, sx, zc, cy, R, y0, y1, at, seg) {
  const n = [sx, 0, 0], P = (t) => [x, Math.max(y0, cy + Math.sin(t) * R), zc - Math.cos(t) * R];
  for (let i = 0; i < seg; i++) { const a = P((i / seg) * Math.PI), b = P(((i + 1) / seg) * Math.PI); g6q(B, a, b, [x, y1, b[2]], [x, y1, a[2]], n, at); }
}
function g6ring(B, X, sx, zc, cy, R0, R1, yLo, out, at, seg, lip) {
  const pt = (t, R, o, k) => { const c = Math.cos(t), y = Math.max(yLo, cy + Math.sin(t) * R), z = zc - c * R; return [sx * (X(z, Math.max(y, yLo)) + o - k), y, z]; };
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
    for (let t = 0; t < 6; t += 3) { const q = T.slice(t, t + 3); if (s > 0) q.reverse(); for (const [p, n, z] of q) v(p, n, z); }
  }
  void back;
}
const g6glow = (glows, p, n, g, size, omni) => glows.push({ p, n, size, g, col: g === g6LG.aux ? '#fff0d8' : g6LC[g], omni });
// גלגלי הגומי הפנימיים, השלדה והכנפיים — truckChassis של trim.js

// ---- כבאית הסולם: מרכב באותו חתך של הקבינה ----
const G6RT = { ys: [0.46, 1.66, 2.72], prof: [[1.2065, 2.72], [1.168, 2.78], [1.087, 2.806], [0.6, 2.828], [0, 2.838]] };
const g6rtX = (y) => (y <= 1.66 ? 1.238 : 1.238 - (y - 1.66) * 0.0297);
function g6rtBack(h) {
  const { S, info, B, glows, level } = h, p = g6T.truckPlan(info), z0 = p.z0 - 0.06, z1 = p.z1, zr = p.zr, r = p.r, full = level === 0, P = B.shell, D = full ? B.detail : P, ch = 0.07, zc = z1 - ch, L2 = S.L / 2;
  const M = full ? G6M : { ...G6M, black: g6f('#111316'), gloss: g6f('#0b0c0e'), slat: g6f('#cfd5da'), slatD: g6f('#6d747a'), void: g6f('#060708'), alu: g6f('#b9c0c6'), white: g6f('#f1f1ee'), yel: g6f('#e6d92c'), red: g6f('#c8241c') };
  const yA = 1.14, R = r + 0.07, lo = G6RT.ys[0], y1 = 2.3, dep = 0.034;
  const bays = [[z0 + 0.14, z0 + 1.06, 0.56, y1], [z0 + 1.13, zr - R - 0.1, 0.56, y1], [zr - R - 0.02, zr + R + 0.02, yA + 0.09, y1], [zr + R + 0.1, zc - 0.07, 0.56, y1]];
  if (full) { p.lid = 1.1; g6T.truckChassis(p, info, B, { tanks: false }); } else P.box(0, 0.62, (z0 + z1) / 2, 1.5, 0.4, z1 - z0 - 0.1, M.black);
  for (const s of G6S) {
    const at3 = (z, y, d) => [s * (g6rtX(y) - d), y, z], n = [s, 0, 0], hole = [zr - R, zr + R, lo, yA];
    if (level < 2) {
      g6wall(P, at3, n, z0, zc, G6RT.ys, full ? [...bays, hole] : [hole], G6P, G6PD);
      g6arch(P, s * g6rtX(1), s, zr, r, R, lo, yA, G6P, full ? 10 : 4);
      if (full) for (const b of bays) { g6reveal(D, at3, b, dep, M.black, [0, 0, 1]); g6shut(D, at3, [b[0] + 0.03, b[1] - 0.03, b[2] + 0.05, b[3] - 0.02], dep - 0.012, n, Math.round((b[3] - b[2]) / 0.125), 0.13); for (const e of [[b[0], b[0] + 0.03, b[2], b[3]], [b[1] - 0.03, b[1], b[2], b[3]], [b[0], b[1], b[2], b[2] + 0.05]]) g6q(D, at3(e[0], e[2], 0.012), at3(e[1], e[2], 0.012), at3(e[1], e[3], 0.012), at3(e[0], e[3], 0.012), n, M.black); D.cbox(s * (g6rtX(b[2]) - 0.004), b[2] + 0.028, (b[0] + b[1]) / 2, 0.02, 0.022, Math.min(0.42, (b[1] - b[0]) * 0.5), 0.006, G6M.alu); }
      else for (const b of bays) g6q(P, at3(b[0], b[2], -0.012), at3(b[1], b[2], -0.012), at3(b[1], b[3], -0.012), at3(b[0], b[3], -0.012), n, M.slat);
    } else {
      g6q(P, at3(z0, yA, 0), at3(zc, yA, 0), at3(zc, 2.72, 0), at3(z0, 2.72, 0), n, G6P);
      for (const [a, b] of [[z0, zr - R], [zr + R, zc]]) g6q(P, at3(a, lo, 0), at3(b, lo, 0), at3(b, yA, 0), at3(a, yA, 0), n, G6PD);
      for (const b of [[bays[0][0], bays[1][1], 0.56, y1], bays[2], bays[3]]) g6q(P, at3(b[0], b[2], -0.012), at3(b[1], b[2], -0.012), at3(b[1], b[3], -0.012), at3(b[0], b[3], -0.012), n, M.slat);
    }
    if (level < 2) g6ring(D, () => g6rtX(1), s, zr, r, R - 0.012, R + 0.075, lo - 0.03, 0.02, M.black, full ? 12 : 5, full);
    // הפינה האחורית המשופעת, ופס אור הזירה בשפת הגג
    for (const [a, b] of [[lo, 1.66], [1.66, 2.72]]) g6q(P, at3(zc, a, 0), at3(zc, b, 0), [s * (g6rtX(b) - ch), b, z1], [s * (g6rtX(a) - ch), a, z1], [s, 0, 1], G6P);
    if (level < 2) {
      g6box(D, s > 0 ? 1.19 : -1.222, s > 0 ? 1.222 : -1.19, 2.655, 2.725, z0 + 0.1, zc - 0.05, M.gloss, s > 0 ? 'l' : 'r');
      for (const [a, b] of full ? [[z0 + 0.2, z0 + 1.0], [zr - 0.4, zr + 0.4], [zc - 0.95, zc - 0.15]] : [[z0 + 0.2, zc - 0.15]]) g6q(B.lights, [s * 1.226, 2.67, a], [s * 1.226, 2.67, b], [s * 1.226, 2.71, b], [s * 1.226, 2.71, a], n, G6L.aux);
      if (full) for (const [z, c] of [[z0 + 1.2, s], [zc - 1.15, -s]]) { g6q(B.lights, [s * 1.227, 2.668, z - 0.11], [s * 1.227, 2.668, z + 0.11], [s * 1.227, 2.713, z + 0.11], [s * 1.227, 2.713, z - 0.11], n, g6sir(c)); g6glow(glows, [s * 1.26, 2.69, z], n, c < 0 ? g6LG.sirA : g6LG.sirB, 0.4); }
    }
  }
  // הגג והקצה האחורי שלו
  const Pf = level === 2 ? [G6RT.prof[0], G6RT.prof[2], G6RT.prof[4]] : G6RT.prof, Pb = Pf.map(([x, y], i) => [Math.max(0, x - ch), i ? y - 0.05 : y]);
  g6roof(P, Pf, z0, zc, G6P);
  for (const s of G6S) for (let i = 1; i < Pf.length; i++) g6q(P, [s * Pf[i - 1][0], Pf[i - 1][1], zc], [s * Pf[i][0], Pf[i][1], zc], [s * Pb[i][0], Pb[i][1], z1], [s * Pb[i - 1][0], Pb[i - 1][1], z1], [0, 0.7, 0.7], G6P);
  // הגב: תריס המשאבה, שני עמודי פנסים, שברון, לוחית
  const bx = 0.66, b0 = 0.98, b1 = 2.3, Bk = (x, y, d) => [x, y, z1 - d], nb = [0, 0, 1], X1 = (y) => g6rtX(y) - ch;
  const back = (xa, xb, ya, yb, at, o = 0, T = P) => g6q(T, Bk(xa, ya, -o), Bk(xb, ya, -o), Bk(xb, yb, -o), Bk(xa, yb, -o), nb, at);
  for (const s of G6S) for (const [a, b] of [[lo, 1.66], [1.66, 2.72]]) g6q(P, Bk(s * bx, a, 0), Bk(s * X1(a), a, 0), Bk(s * X1(b), b, 0), Bk(s * bx, b, 0), nb, G6P);
  back(-bx, bx, lo, b0, G6P); back(-bx, bx, b1, 2.72, G6P);
  for (const s of G6S) for (let i = 1; i < Pb.length; i++) g6q(P, Bk(s * Pb[i - 1][0], 2.72, 0), Bk(s * Pb[i - 1][0], Pb[i - 1][1], 0), Bk(s * Pb[i][0], Pb[i][1], 0), Bk(s * Pb[i][0], 2.72, 0), nb, G6P);
  if (full) {
    const bb = [-bx, bx, b0, b1]; g6reveal(D, Bk, bb, 0.05, M.black, [1, 0, 0]); g6shut(D, Bk, [-bx + 0.03, bx - 0.03, b0 + 0.05, b1], 0.03, nb, 11, 0.13);
    for (const e of [[-bx, -bx + 0.03, b0, b1], [bx - 0.03, bx, b0, b1], [-bx, bx, b0, b0 + 0.05]]) back(e[0], e[1], e[2], e[3], M.black, -0.02, D);
    D.cbox(0, b0 + 0.075, z1 - 0.012, 0.6, 0.026, 0.03, 0.008, G6M.alu);
  } else back(-bx + 0.03, bx - 0.03, b0 + 0.03, b1 - 0.02, M.slat, 0.012);
  for (const s of G6S) {
    // עמוד: מסגרת שחורה, זנב גבוה, איתות, רוורס, ומעליהם מהבהב
    const xa = s * 0.8, xb = s * 1.09, o = full ? 0.006 : 0.012;
    if (level < 2) back(xa, xb, 0.98, 2.3, M.gloss, o, D);
    g6T.patch(B.lights, (u, v) => [s * g6mix(0.83, 1.06, u), g6mix(1.02, 1.5, v), z1], 1, 1, level === 2 ? 0.014 : 0.018, G6L.tail, nb, (u, v) => [u, v]);
    if (level < 2) { back(s * 0.83, s * 1.06, 1.53, 1.67, g6ind(s), 0.018, B.lights); back(s * 0.83, s * 1.06, 1.7, 1.8, G6L.rev, 0.018, B.lights); back(s * 0.83, s * 1.06, 2.02, 2.27, g6sir(-s), 0.018, B.lights); }
    g6glow(glows, [s * 0.95, 1.26, z1 + 0.05], nb, g6LG.tail, 0.5); g6glow(glows, [s * 0.95, 2.14, z1 + 0.05], nb, s > 0 ? g6LG.sirA : g6LG.sirB, 0.5);
    if (level < 2) for (let k = 0; k < (full ? 5 : 3); k++) { const w = 1.1 / (full ? 5 : 3), a = k * w + 0.02; g6q(P, [s * a, 0.5, z1 + 0.004], [s * (a + w * 0.5), 0.5, z1 + 0.004], [s * (a + w * 0.5 + (full ? 0.0 : 0)), 0.92, z1 + 0.004], [s * a, 0.92, z1 + 0.004], nb, k % 2 ? M.yel : M.yel); }
  }
  back(-0.29, 0.29, 0.69, 0.84, M.black, 0.012, D); g6T.patch(B.lights, (u, v) => [g6mix(-0.26, 0.26, u), 0.71 + v * 0.11, z1], 1, 1, 0.018, G6L.plateR, nb, (u, v) => [u, v]);
  if (level < 2) g6box(D, -1.12, 1.12, 0.36, 0.46, z1 - 0.12, z1 + 0.05, M.black, 'f');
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
  g6T.patch(D, f(0.02, -1.0, 1.0), full ? 12 : 4, 1, 0, bl, FW);
  if (full) { g6T.patch(D, (u, v) => { const q = f(0.02, -1.0, 1.0)(u, 1); return [q[0], q[1], q[2] + v * 0.16]; }, 12, 1, 0, bl, [0, 1, 0]); g6T.patch(D, (u, v) => { const q = f(0.02, -1.0, 1.0)(u, 0); return [q[0], q[1], q[2] + v * 0.05]; }, 12, 1, 0, bl, [0, -1, 0]); }
  for (const s of G6S) { const g = s < 0 ? g6LG.sirA : g6LG.sirB; g6T.patch(B.lights, (u, v) => { const q = f(0.026, s * 0.34, s * 0.97)(u, 0.18 + v * 0.64); return q; }, full ? 5 : 1, 1, 0, g6sir(s), FW); g6glow(glows, [s * 0.66, y, F(0.66)[2] - 0.08], [0, 0.3, -1], g, 0.6, true); }
  if (level < 2) for (const s of G6S) g6ring(D, (zz, yy) => sf.sideX(Math.max(0.05, Math.min(S.L - 0.05, zz + S.L / 2)), Math.max(yy, S.gc + 0.12)), s, z(S.dA), S.r, S.ra - 0.012, S.ra + 0.075, S.gc + 0.02, 0.02, full ? G6M.black : g6f('#111316'), full ? 12 : 5, full);
  if (!full) return;
  // השלט על המסכה, ושני הבזקים קטנים מתחת לפנסים
  g6T.patch(B.lights, (u, v) => sf.F((u - 0.5) * 0.92, 1.085 + v * 0.15), 5, 1, 0.016, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, FW, (u, v) => g6D('fire', 1 - u, v));
  // סף ומדרגה תחתונה מוארת בצבע צהוב מתחת לכל דלת
  for (const s of G6S) for (const [a, b] of [[0.42, 1.26], [2.62, 3.38]]) { const x = sf.sideX((a + b) / 2, 0.42); g6box(D, s > 0 ? x - 0.1 : -x - 0.03, s > 0 ? x + 0.03 : -x + 0.1, 0.36, 0.42, z(a), z(b), G6M.plate, s > 0 ? 'l' : 'r'); }
}
import { decalUV as g6D } from './plates.js';
const X6 = {
  g6rt: { back: g6rtBack, cab: g6rtCab },
};


// ==================================================================================================================
const EXTRA = { ...X1, ...X2, ...X3, ...X4, ...X5, ...X6 };
const call = (part, S, info, B, glows, level) => {
  const x = info.ds && info.ds.xb && EXTRA[info.ds.xb], f = x && x[part];
  return f ? f({ S, info, B, glows, sf: surf(S), level, z: (d) => d - S.L / 2, dm: info.d, W: S.W, L: S.L }) : false;
};
export const extraB = (part, S, info, B, glows, level) => { call(part, S, info, B, glows, level); };
export const backB = (S, info, B, glows, level) => call('back', S, info, B, glows, level) === true;
