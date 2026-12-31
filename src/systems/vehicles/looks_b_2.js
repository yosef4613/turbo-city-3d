// r9-cars-b — הגאומטריה המיוחדת של הדגמים ב-looks_b.js. ds.xb — השם כאן. בלי חומר, טקסטורה או קריאת ציור נוספת: אותן ארבע רשתות.
//   EXTRA[xb].car(h)  — ואן / טנדר (kind 'car'), אחרי carTrim (L0) או lodTrim (L1, L2)
//   EXTRA[xb].cab(h)  — קבינה של משאית, במערכת של הקבינה (z = d − S.L/2)
//   EXTRA[xb].back(h) — מרכב המשאית במקום truckBack; מחזירה true אם בנתה (אחרת נבנה הרגיל)
//   EXTRA[xb].body(h) — תוספת למרכב הרגיל, במערכת של הרכב השלם
// h = { S, info, B, glows, sf, level, z, dm, W, L }. level 0 — קרוב, 1 — ביניים, 2 — רחוק. ברמות 1–2 הכול ב-B.shell / B.lights / B.glass (לא ב-B.detail).
import { surf } from './body.js';
import { lin as g4lin, LG as G4LG } from './geo.js'; // קבוצה 4
import { patch as g4patch } from './trim.js'; // קבוצה 4
import { roofCap as g4roof } from './trim_trucks.js'; // קבוצה 4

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
