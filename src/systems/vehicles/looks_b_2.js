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
  const yA = 1.14, R = r + 0.07, lo = G6RT.ys[0], y1 = 2.3, dep = 0.034;
  const bays = [[z0 + 0.14, z0 + 1.06, 0.56, y1], [z0 + 1.13, zr - R - 0.1, 0.56, y1], [zr - R - 0.02, zr + R + 0.02, yA + 0.09, y1], [zr + R + 0.1, zc - 0.07, 0.56, y1]];
  if (full) { p.lid = 1.1; g6T.truckChassis(p, info, B, { tanks: false }); } else if (level === 1) P.box(0, 0.62, (z0 + z1) / 2, 1.5, 0.4, z1 - z0 - 0.1, M.black);
  for (const s of G6S) {
    const at3 = (z, y, d) => [s * (g6rtX(y) - d), y, z], n = [s, 0, 0], hole = [zr - R, zr + R, lo, yA];
    if (level < 2) {
      g6wall(P, at3, n, z0, zc, G6RT.ys, full ? [...bays, hole] : [hole], G6P, G6PD);
      g6arch(P, s * g6rtX(1), s, zr, r, R, lo, yA, G6P, full ? 10 : 4);
      if (full) for (const b of bays) { g6reveal(D, at3, b, dep, M.black, [0, 0, 1]); g6shut(D, at3, [b[0] + 0.03, b[1] - 0.03, b[2] + 0.05, b[3] - 0.02], dep - 0.012, n, Math.round((b[3] - b[2]) / 0.125), 0.13); for (const e of [[b[0], b[0] + 0.03, b[2], b[3]], [b[1] - 0.03, b[1], b[2], b[3]], [b[0], b[1], b[2], b[2] + 0.05]]) g6q(D, at3(e[0], e[2], 0.012), at3(e[1], e[2], 0.012), at3(e[1], e[3], 0.012), at3(e[0], e[3], 0.012), n, M.black); D.cbox(s * (g6rtX(b[2]) - 0.004), b[2] + 0.028, (b[0] + b[1]) / 2, 0.02, 0.022, Math.min(0.42, (b[1] - b[0]) * 0.5), 0.006, G6M.alu); }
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
    if (level < 2) for (let k = 0; k < (full ? 5 : 3); k++) { const w = 1.1 / (full ? 5 : 3), a = k * w + 0.02; g6q(P, [s * a, 0.92, z1 + 0.004], [s * (a + w * 0.5), 0.92, z1 + 0.004], [s * Math.min(1.14, a + w * 0.5 + 0.2), 0.5, z1 + 0.004], [s * Math.min(1.14, a + 0.2), 0.5, z1 + 0.004], nb, M.yel); }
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
  g6T.patch(D, f(0.02, -1.0, 1.0), full ? 12 : 2, 1, 0, bl, FW);
  if (full) { g6T.patch(D, (u, v) => { const q = f(0.02, -1.0, 1.0)(u, 1); return [q[0], q[1], q[2] + v * 0.16]; }, 12, 1, 0, bl, [0, 1, 0]); g6T.patch(D, (u, v) => { const q = f(0.02, -1.0, 1.0)(u, 0); return [q[0], q[1], q[2] + v * 0.05]; }, 12, 1, 0, bl, [0, -1, 0]); }
  for (const s of G6S) { const g = s < 0 ? g6LG.sirA : g6LG.sirB; g6T.patch(B.lights, (u, v) => { const q = f(0.026, s * 0.34, s * 0.97)(u, 0.18 + v * 0.64); return q; }, full ? 5 : 1, 1, 0, g6sir(s), FW); g6glow(glows, [s * 0.66, y, F(0.66)[2] - 0.08], [0, 0.3, -1], g, 0.6, true); }
  if (level < 2) for (const s of G6S) g6ring(D, (zz, yy) => sf.sideX(Math.max(0.05, Math.min(S.L - 0.05, zz + S.L / 2)), Math.max(yy, S.gc + 0.12)), s, z(S.dA), S.r, S.ra - 0.012, S.ra + 0.1, S.gc + 0.02, 0.028, full ? G6M.black : g6f('#111316'), full ? 12 : 5, full);
  // המסכה: העמודים הקדמיים שחורים — השמשה וחלון הדלת נראים כזכוכית אחת; ופס כהה שממשיך את פס האור של המרכב
  const row = (d, k, o) => { const q = S.section(d).pts, i = Math.min(24, Math.floor(k)), t = k - i, x = g6mix(q[i][0], q[i + 1][0], t), yy = g6mix(q[i][1], q[i + 1][1], t); return [x + o, yy + o * 0.4, z(d) - o]; };
  for (const s of G6S) {
    if (level < 2) g6T.patch(full ? B.shell : D, (u, v) => { const q = row(g6mix(S.k0 - 0.03, S.k1 + 0.02, u), 11 + v * 7.4, 0.004); return [s * q[0], q[1], q[2]]; }, full ? 5 : 2, full ? 7 : 2, 0, g6f('#0a0b0d'), [s, 0, -1]);
    if (level < 2) g6T.patch(D, (u, v) => { const q = sf.S(g6mix(0.5, S.L - 0.03, u), 2.655 + v * 0.07, s); return [q[0] + s * 0.008, q[1], q[2]]; }, full ? 6 : 2, 1, 0, bl, [s, 0, 0]);
    if (level < 2) for (const [a, b] of [[0.62, 1.3], [2.1, 3.2]]) g6T.patch(B.lights, (u, v) => { const q = sf.S(g6mix(a, b, u), 2.67 + v * 0.04, s); return [q[0] + s * 0.013, q[1], q[2]]; }, 1, 1, 0, G6L.aux, [s, 0, 0]);
    // מראות של אוטובוס: זרוע מראש העמוד, תלויה לפני הפינה
    const m = [s * 1.33, 1.98, z(-0.02)];
    if (full) {
      D.sweep([[s * 1.0, 2.6, z(0.42)], [s * 1.2, 2.62, z(0.16)], [s * 1.32, 2.56, z(0.0)], [m[0], 2.3, m[2]]], [0.03, 0.03, 0.028, 0.026], G6M.black, { seg: 7 });
      D.cbox(m[0], m[1] + 0.1, m[2], 0.2, 0.42, 0.11, 0.04, G6M.black); D.cbox(m[0], m[1] - 0.22, m[2], 0.19, 0.17, 0.1, 0.035, G6M.black);
      for (const [a, b] of [[-0.09, 0.28], [-0.29, -0.15]]) g6q(D, [m[0] - 0.08, m[1] + a, m[2] + 0.0565], [m[0] + 0.08, m[1] + a, m[2] + 0.0565], [m[0] + 0.08, m[1] + b, m[2] + 0.0565], [m[0] - 0.08, m[1] + b, m[2] + 0.0565], [0, 0, 1], g6m('#a9b8c4', 0.55, 0.06));
      g6q(B.lights, [m[0] - 0.05, m[1] + 0.24, m[2] - 0.058], [m[0] + 0.05, m[1] + 0.24, m[2] - 0.058], [m[0] + 0.05, m[1] + 0.27, m[2] - 0.058], [m[0] - 0.05, m[1] + 0.27, m[2] - 0.058], FW, g6ind(s));
    } else if (level === 1) { D.box(m[0], m[1], m[2], 0.2, 0.62, 0.1, g6f('#111316')); D.box(s * 1.2, 2.5, z(0.14), 0.1, 0.05, 0.36, g6f('#111316')); }
  }
  if (level < 2) { // המסכה: לוח אחד שעולה ישר אל השמשה, ומדף כהה מעליו
    const at = (u) => { const x = (u - 0.5) * 2.32, q = sf.F(x, 1.06); return [x, q[2] - (full ? 0.016 : 0.03)]; }, nu = full ? 14 : 5;
    g6T.patch(D, (u, v) => { const [x, zz] = at(u); return [x, g6mix(full ? 1.06 : 1.0, 1.36, v), zz + v * 0.012]; }, nu, 1, 0, bl, FW);
    g6T.patch(D, (u, v) => { const [x, zz] = at(u); return [x, 1.36 + v * 0.015, zz + 0.012 + v * 0.17]; }, nu, 1, 0, bl, [0, 1, 0]);
  }
  if (!full) return;
  // השלט על המסכה, ושני הבזקים קטנים מתחת לפנסים
  g6T.patch(B.lights, (u, v) => { const x = (u - 0.5) * 1.0, q = sf.F(x, 1.06); return [x, 1.09 + v * 0.23, q[2] - 0.036 + v * 0.01]; }, 8, 1, 0, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, FW, (u, v) => g6D('fire', 1 - u, v));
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
    D.sweep([[-0.62, 0.96, zb + 0.4], [-0.62, 0.96, zb + 0.3], [-0.62, 0.96, zb + 0.14], [-0.62, 0.96, zb + 0.05]], [0.07, 0.115, 0.125, 0.105], G6M.chrome, { seg: 11, cap0: 'flat' }); D.cyl(-0.62, 0.96, zb + 0.056, 0.09, 0.09, 0.02, 'z', G6M.void, 11); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, c = Math.cos(a) * 0.09, q = Math.sin(a) * 0.09, e = 0.07; g6q(D, [-0.62 - c - q * e, 0.96 - q + c * e, zb + 0.044], [-0.62 - c + q * e, 0.96 - q - c * e, zb + 0.044], [-0.62 + c + q * e, 0.96 + q - c * e, zb + 0.044], [-0.62 + c - q * e, 0.96 + q + c * e, zb + 0.044], FW, G6M.chrome); } D.cbox(-0.62, 0.83, zb + 0.22, 0.12, 0.05, 0.2, 0.01, G6M.chrome);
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
    const mx = s * 1.4, mz = z(0.22), my = 2.02;
    if (full) {
      for (const y of [my + 0.3, my - 0.26]) D.sweep([[s * 1.2, y, z(0.5)], [s * 1.28, y, mz + 0.06], [mx, y, mz]], 0.016, G6M.chrome, { seg: 6 });
      D.cbox(mx, my + 0.08, mz, 0.2, 0.42, 0.1, 0.03, G6M.chrome); D.cbox(mx, my - 0.24, mz, 0.18, 0.16, 0.09, 0.03, G6M.chrome);
      for (const [a, b] of [[-0.1, 0.26], [-0.3, -0.18]]) g6q(D, [mx - 0.08, my + a, mz + 0.0515], [mx + 0.08, my + a, mz + 0.0515], [mx + 0.08, my + b, mz + 0.0515], [mx - 0.08, my + b, mz + 0.0515], [0, 0, 1], g6m('#a9b8c4', 0.55, 0.06));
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
    // מתקן קדמי: מסגרת פלדה עם שתי אוזניים ופינים
    g6box(D, -0.4, 0.4, 0.42, 0.47, zf - 0.07, zf + 0.06, M.alu, 'n'); g6box(D, -0.4, 0.4, 0.6, 0.65, zf - 0.07, zf + 0.06, M.alu, 'n');
    for (const s of G6S) { side(D, s, 0.33, 0.4, 0.47, 0.6, zf - 0.07, zf + 0.06, M.alu, 'n'); side(D, -s, -0.4, -0.33, 0.47, 0.6, zf - 0.07, zf + 0.06, M.alu, 'fntb'); D.cyl(s * 0.365, 0.53, zf - 0.08, 0.03, 0.03, 0.03, 'z', M.red, 10); D.cyl(s * 0.2, 0.53, zf - 0.03, 0.025, 0.025, 0.05, 'z', M.chrome, 8); }
    g6q(D, [-0.33, 0.47, zf - 0.002], [0.33, 0.47, zf - 0.002], [0.33, 0.6, zf - 0.002], [-0.33, 0.6, zf - 0.002], FW, M.void);
  } else { g6box(D, -0.98, 0.98, 0.47, 0.655, zf, zb, M.grey, 'n'); if (level === 1) { g6box(D, -0.98, 0.98, 0.88, 0.925, zf + 0.02, zb, M.grey, 'n'); g6box(D, -0.4, 0.4, 0.42, 0.62, zf - 0.07, zf, M.alu, 'n'); for (const s of G6S) side(D, s, 0.94, 0.98, 0.65, 0.88, zf + 0.02, zb, M.grey, 'tbn'); } }
  // ---- גשר האורות הכתום ----
  const yR = sf.topY(S.k1 + 0.3, 0.4) + 0.005, zl = z(S.k1 + 0.32);
  if (full) { D.cbox(0, yR + 0.035, zl, 1.42, 0.04, 0.2, 0.012, M.black); for (const s of G6S) D.cbox(s * 0.5, yR + 0.008, zl, 0.08, 0.04, 0.16, 0.01, M.black); D.cbox(0, yR + 0.09, zl, 0.3, 0.075, 0.17, 0.015, M.black); }
  for (const s of G6S) { const x = s * 0.435; if (full) { B.lights.cbox(x, yR + 0.1, zl, 0.54, 0.095, 0.19, 0.03, G6L.amb); } else g6box(B.lights, x - 0.27, x + 0.27, yR, yR + 0.14, zl - 0.09, zl + 0.09, G6L.amb, 'b'); glows.push({ p: [x, yR + 0.11, zl], n: [0, 1, 0], size: 0.55, g: g6LG.aux, col: '#ffa020', omni: true }); }
  // ---- מראות שחורות גדולות על הדלת, ומדרגות ----
  for (const s of G6S) {
    const p = sf.S(1.42, 1.5, s), mx = s * (W / 2 + 0.13), mz = p[2] - 0.04, from = g6T.nowAt(B);
    if (full) {
      for (const y of [1.52, 1.86]) D.sweep([[p[0] - s * 0.02, y - 0.02, p[2] + 0.02], [mx, y, mz]], 0.015, M.black, { seg: 6 });
      D.cbox(mx, 1.72, mz, 0.17, 0.34, 0.09, 0.03, M.black); g6q(D, [mx - 0.065, 1.58, mz + 0.047], [mx + 0.065, 1.58, mz + 0.047], [mx + 0.065, 1.86, mz + 0.047], [mx - 0.065, 1.86, mz + 0.047], [0, 0, 1], g6m('#a9b8c4', 0.55, 0.06));
      g6q(B.lights, [mx - 0.04, 1.8, mz - 0.048], [mx + 0.04, 1.8, mz - 0.048], [mx + 0.04, 1.83, mz - 0.048], [mx - 0.04, 1.83, mz - 0.048], FW, g6ind(s)); g6T.markDoor(B, from, s < 0 ? 1 : 2);
    } else if (level === 1) g6box(D, mx - 0.09, mx + 0.09, 1.55, 1.89, mz - 0.045, mz + 0.045, M.black);
    if (level < 2) for (const [a, b] of [[1.46, 2.1], [2.2, 2.86]]) { side(D, s, 0.82, 1.03, 0.4, 0.44, z(a), z(b), M.plate); if (full) for (const d of [a + 0.03, b - 0.06]) g6box(D, s * 0.9 - 0.02, s * 0.9 + 0.02, 0.44, 0.56, z(d), z(d + 0.03), M.black, 'tb'); }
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
import { decalUV as g6D } from './plates.js';
const X6 = {
  g6rt: { back: g6rtBack, cab: g6rtCab },
  g6us: { back: g6usBack, cab: g6usCab },
  g6uni: { car: g6uniCar },
};


// ==================================================================================================================
const EXTRA = { ...X1, ...X2, ...X3, ...X4, ...X5, ...X6 };
const call = (part, S, info, B, glows, level) => {
  const x = info.ds && info.ds.xb && EXTRA[info.ds.xb], f = x && x[part];
  return f ? f({ S, info, B, glows, sf: surf(S), level, z: (d) => d - S.L / 2, dm: info.d, W: S.W, L: S.L }) : false;
};
export const extraB = (part, S, info, B, glows, level) => { call(part, S, info, B, glows, level); };
export const backB = (S, info, B, glows, level) => call('back', S, info, B, glows, level) === true;
