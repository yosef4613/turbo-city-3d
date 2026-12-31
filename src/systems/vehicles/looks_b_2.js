// r9-cars-b — הגאומטריה המיוחדת של הדגמים ב-looks_b.js. ds.xb — השם כאן. בלי חומר, טקסטורה או קריאת ציור נוספת: אותן ארבע רשתות.
//   EXTRA[xb].car(h)  — ואן / טנדר (kind 'car'), אחרי carTrim (L0) או lodTrim (L1, L2)
//   EXTRA[xb].cab(h)  — קבינה של משאית, במערכת של הקבינה (z = d − S.L/2)
//   EXTRA[xb].back(h) — מרכב המשאית במקום truckBack; מחזירה true אם בנתה (אחרת נבנה הרגיל)
//   EXTRA[xb].body(h) — תוספת למרכב הרגיל, במערכת של הרכב השלם
// h = { S, info, B, glows, sf, level, z, dm, W, L }. level 0 — קרוב, 1 — ביניים, 2 — רחוק. ברמות 1–2 הכול ב-B.shell / B.lights / B.glass (לא ב-B.detail).
import { surf } from './body.js';
import { lin, LG, LIGHT_COLORS } from './geo.js';
import { decalUV } from './plates.js';
import { patch, truckPlan, truckChassis, sideQuad, backQuad, TK, SIDES, nowAt, markDoor, edgeOf } from './trim.js';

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
    if (level === 1) for (const sx of SIDES) { P.box(sx * (W / 2 - info.tw / 2 - 0.03), r * 2 + 0.05, zr, info.tw + 0.06, 0.03, r * 1.5, g3f('#0d0f11')); P.box(sx * W * 0.27, fy, z1 + 0.16, W * 0.22, 0.05, 0.34, g3f('#7c8389')); }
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
  const wy = fy + 0.22, wz = zh + 0.3;
  D.cyl(0, wy, wz, 0.1, 0.1, 0.42, 'x', TK.aluD, 14); for (const sx of SIDES) D.cyl(sx * 0.22, wy, wz, 0.16, 0.16, 0.03, 'x', TK.frame, 14);
  D.cbox(0.38, wy - 0.02, wz, 0.24, 0.2, 0.22, 0.03, o.winch || TK.yellow);
  D.sweep([[0, fy + 0.3, zh + 0.34], [0, fy + 0.13, zh + 1.1], [0, fy + 0.11, zh + 1.4]], [0.01, 0.01, 0.01], TK.frameD, { seg: 5 }); D.cbox(0, fy + 0.11, zh + 1.45, 0.08, 0.05, 0.14, 0.015, TK.yellow);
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
function g3smile(h, one = 0) { // one — הגרסה הפשוטה: פגוש שחור ומסכה שטוחה
  const { B, W, level, info, S } = h, LP = info.ds.lamp, yt = LP.ht, yb = yt - LP.hh, x0 = LP.hx0, x1 = W * 0.465, L = B.lights, o = level ? 0.03 : 0.0125, t = 0.022;
  if (one) { if (level) g3lip(h, S.gc + 0.05, S.gc + 0.32, '#1b1d20'); else g3band(h, S.gc + 0.075, yb - 0.075, 0.474, 0.003, G3M.plast, 14); }
  for (const sx of SIDES) {
    if (!one) g3q(h, L, sx, [[x0 - 0.02, yt - 0.1], [x1, yt + 0.045], [x0 - 0.02, yt - 0.1 + t], [x1, yt + 0.045 + t]], o, G3L.drl, level ? 1 : 5);
    if (one && !level) { const p = g3F(h)(sx * W * 0.37, S.gc + 0.2); L.cyl(p[0], p[1], p[2] - 0.02, 0.05, 0.05, 0.02, 'z', G3L.head, 12); B.detail.cyl(p[0], p[1], p[2] - 0.012, 0.066, 0.066, 0.02, 'z', G3M.gloss, 12); }
    if (level || one) continue;
    g3q(h, B.detail, sx, [[W * 0.405, S.gc + 0.13], [W * 0.468, S.gc + 0.13], [W * 0.405, yb - 0.09], [W * 0.468, yb - 0.02]], 0.004, G3M.gloss, 3, 3); g3q(h, L, sx, [[W * 0.42, S.gc + 0.3], [W * 0.456, S.gc + 0.31], [W * 0.42, S.gc + 0.36], [W * 0.456, S.gc + 0.37]], 0.01, G3L.head, 1, 1);
  }
}
const g3guard = (h, p, ba, bb, a) => { for (const sx of SIDES) h.B.detail.cbox(sx * h.W * 0.33, h.dm.gc + 0.36, (ba + bb) / 2, 0.52, 0.42, bb - ba, 0.05, a); }; // בתי הסוללה שבין הגלגלים
const X3 = {
  // ---- lighttruck: קבינה חשמלית, ארגז עם דפנות נפתחות ----
  g3elec: {
    cab(h) { g3elecCab(h); g3mirror(h, { h: 0.4, w: 0.17, arm: 0.13, y: 0.08 }); g3sill(h); },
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
      D.cbox(0, fy + sh / 2, z1 - 0.012, W - 0.15, sh, 0.034, 0.012, TK.alu, { bot: TK.aluD });
      for (const y of [0.1, 0.21, 0.32]) D.box(0, fy + y, z1 + 0.0055, W - 0.24, 0.014, 0.006, TK.aluD);
      for (const x of [-0.78, -0.26, 0.26, 0.78]) D.cyl(x, fy, z1 + 0.01, 0.022, 0.022, 0.14, 'x', TK.frame, 7);
      for (const sx of SIDES) D.cbox(sx * (W / 2 - 0.13), fy + sh - 0.07, z1 + 0.014, 0.05, 0.09, 0.022, 0.006, TK.frame);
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
      g3elecCab(h); g3mirror(h, { h: 0.4, w: 0.17, arm: 0.13, y: 0.08 }); g3sill(h);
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
      D.cbox(0, yc, z1 - 0.045, X * 2 + 0.012, hh + 0.012, 0.07, 0.03, TK.frame);
      D.box(0, (dy0 + dy1) / 2, z1 - 0.007, dw * 2 + 0.02, dy1 - dy0 + 0.02, 0.01, G3M.void);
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
      const { S, B, W, z, level } = h; g3smile(h); g3mirror(h, { h: 0.36, w: 0.2, arm: 0.17, y: 0.04, low: 0.17 }); g3sill(h, { lip: 0.06 });
      g3beam(h, S.H + 0.075, z(0.95), W * 0.78, { h: 0.1, d: 0.26, n: 8 }); if (!level) for (const sx of SIDES) B.detail.box(sx * W * 0.3, S.H + 0.015, z(0.95), 0.06, 0.07, 0.12, G3M.satin);
      g3door(h, [0.88, 1.03, 0.82]);
    },
    back(h) {
      g3deck(h, { beam: g3f('#1b1e22'), deck: G3M.deck, deckC: '#9aa1a7', planks: true, rail: 'flat', railA: TK.alu, marks: 9, tanks: false, winch: TK.redR });
      const { B, W, level, p, fy, zh, za, zb, dm } = h, D = B.detail, P = B.shell, { z0, z1, zr, r } = p;
      for (const sx of SIDES) sideQuad(P, sx * (level ? W / 2 + 0.01 : W * 0.495 + 0.0035), za + 0.05, zb - 0.05, fy + 0.012, fy + 0.05, G3P); // פס צהוב לאורך המשטח
      if (level) { P.box(0, fy + 0.33, zh, W * 0.94, 0.5, 0.07, G3P); if (level === 1) { P.box(0, fy + 0.9, zh, W * 0.94, 0.07, 0.07, g3f('#15171a')); for (const sx of SIDES) P.box(sx * W * 0.44, fy + 0.7, zh, 0.07, 0.4, 0.07, g3f('#15171a')); } } else {
        // מגן ראש נמוך עם לוח צהוב ופנסי עבודה
        for (const sx of SIDES) { D.cbox(sx * W * 0.45, fy + 0.48, zh, 0.09, 0.88, 0.1, 0.02, TK.frame); g3tube(D, [[sx * W * 0.45, fy + 0.8, zh], [sx * W * 0.45, fy + 0.06, zh + 0.55]], 0.028, TK.frame); }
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
  // ---- tow: קבינה מהדור הקודם — פנסי מחזיר מרובעים זקופים, פס כרום, משטח פלדה, קשת צינורות ----
  g3tow: {
    cab(h) {
      const { S, B, W, z, level, info } = h, LP = info.ds.lamp, x0 = LP.hx0, x1 = W * 0.466, yt = LP.ht, yb = yt - LP.hh, D = B.detail, L = B.lights;
      if (level < 2) for (const sx of SIDES) { // פנס מרובע: מסגרת כרום, מחזיר, ואיתות זקוף בקצה
        const e = 0.022; if (!level) g3q(h, D, sx, [[x0 - e, yb - e], [x1 + 0.006, yb - e], [x0 - e, yt + e], [x1 + 0.006, yt + e]], 0.011, G3M.chrome, 6, 2);
        g3q(h, L, sx, [[x0, yb], [x1 - 0.09, yb], [x0, yt], [x1 - 0.09, yt]], level ? 0.02 : 0.0145, G3L.head, level ? 1 : 4, level ? 1 : 2);
        g3q(h, L, sx, [[x1 - 0.076, yb], [x1, yb], [x1 - 0.076, yt], [x1, yt]], level ? 0.02 : 0.0145, g3ind(sx), level ? 1 : 3, 1);
      }
      if (!level) { // פגוש שחור נפרד ובולט, עוטף את הפינות
        const y = S.gc + 0.18, zf = z(0) - 0.045;
        D.cbox(0, y, zf + 0.125, W + 0.014, 0.33, 0.25, 0.05, G3M.plast); D.box(0, y + 0.02, zf - 0.002, W * 0.44, 0.1, 0.012, G3M.void);
        for (const sx of SIDES) { D.cyl(sx * W * 0.35, y, zf - 0.006, 0.062, 0.062, 0.03, 'z', G3M.chrome, 12); L.cyl(sx * W * 0.35, y, zf - 0.02, 0.05, 0.05, 0.02, 'z', G3L.head, 12); }
      } else B.shell.box(0, S.gc + 0.18, z(0) + 0.08, W + 0.02, 0.33, 0.25, g3f('#1d1f22'));
      g3mirror(h, { h: 0.38, w: 0.18, arm: 0.2, y: 0.06, low: 0.15, chrome: true }); g3sill(h, { a: 0.27, lip: 0.04 });
      g3beam(h, S.H + 0.13, z(0.72), W * 0.82, { h: 0.075, d: 0.16, dome: true, n: 4 }); if (!level) for (const sx of SIDES) D.box(sx * W * 0.32, S.H + 0.05, z(0.72), 0.05, 0.13, 0.08, G3M.satin);
    },
    back(h) {
      g3deck(h, { beam: G3P, deck: G3M.deck, deckC: '#6f767c', pitch: 0.24, rail: 'tube', railA: G3M.steel, marks: 5, winch: G3M.navy });
      const { B, W, level, p, fy, zh, dm } = h, D = B.detail, P = B.shell, { z1, zr, r } = p, y1 = fy + 1.05;
      if (level) { P.box(0, y1, zh, W * 0.86, 0.07, 0.07, g3f('#15171a')); for (const sx of SIDES) P.box(sx * W * 0.43, fy + 0.55, zh, 0.07, 1.0, 0.07, g3f('#15171a')); if (level === 1) P.box(0, fy + 0.5, zh, W * 0.84, 0.06, 0.05, g3f('#15171a')); } else {
        // קשת צינורות אחת עם פינות עגולות, ורשת צפופה בתוכה
        const x = W * 0.43; g3tube(D, [[-x, fy + 0.02, zh], [-x, y1 - 0.2, zh], [-x + 0.06, y1 - 0.06, zh], [-x + 0.2, y1, zh], [x - 0.2, y1, zh], [x - 0.06, y1 - 0.06, zh], [x, y1 - 0.2, zh], [x, fy + 0.02, zh]], 0.04, TK.frame, 8);
        g3tube(D, [[-x, fy + 0.45, zh], [x, fy + 0.45, zh]], 0.026, TK.frame); g3grid(D, x * 2 - 0.06, fy + 0.45, y1 - 0.04, zh, 11, 4, G3M.mesh);
        for (const sx of SIDES) g3tube(D, [[sx * x, fy + 0.72, zh], [sx * x, fy + 0.06, zh + 0.42]], 0.024, TK.frame);
      }
      for (const sx of SIDES) g3chest(h, sx, dm.gc + 0.62, zr + r + 0.28, z1 - 0.2, 0.42, G3P);
      if (!level) for (const sx of SIDES) { // מטף על מדף בכל צד
        D.cyl(sx * W * 0.39, dm.gc + 0.64, zr - r - 0.42, 0.075, 0.075, 0.44, 'y', TK.redR, 10); D.cyl(sx * W * 0.39, dm.gc + 0.88, zr - r - 0.42, 0.03, 0.03, 0.06, 'y', TK.frameD, 8); D.box(sx * W * 0.39, dm.gc + 0.62, zr - r - 0.42, 0.165, 0.03, 0.165, TK.frameD); D.box(sx * W * 0.34, dm.gc + 0.42, zr - r - 0.42, 0.3, 0.04, 0.24, TK.frame);
      }
      g3tail(h, 'round', dm.gc + 0.71, z1);
      return true;
    },
  },
  // ---- turbo_tow: קבינה צרה, שער אורות גבוה, ארגזי כלים עומדים משני צדי הכננת ----
  g3ttow: {
    cab(h) { g3smile(h, 1); g3mirror(h, { h: 0.34, w: 0.18, arm: 0.15, y: 0.06, paint: true }); g3sill(h, { a: 0.29 }); g3door(h, [0.78, 1.03, 0.7]); },
    back(h) {
      g3deck(h, { beam: G3P, deck: G3M.deckD, deckC: '#4d5358', pitch: 0.3, strip: G3M.deck, rail: 'tube', railA: TK.frame, marks: 5, tanks: false, winch: TK.yellow, bar: TK.frame });
      const { B, W, level, p, fy, zh, dm } = h, D = B.detail, P = B.shell, { z0, z1, zr, r } = p, H = dm.H, x = W * 0.44;
      for (const sx of SIDES) { // ארגזים עומדים, ועמודי השער
        if (level) { P.box(sx * (W / 2 - 0.27), fy + 0.42, zh + 0.12, 0.5, 0.72, 0.42, G3P); P.box(sx * x, (fy + H) / 2, zh, 0.08, H - fy - 0.12, 0.08, g3f('#15171a')); continue; }
        P.cbox(sx * (W / 2 - 0.27), fy + 0.42, zh + 0.12, 0.5, 0.72, 0.42, 0.025, G3P, { bot: G3D });
        P.box(sx * (W / 2 - 0.016), fy + 0.42, zh + 0.12, 0.016, 0.62, 0.34, G3P); D.box(sx * (W / 2 - 0.006), fy + 0.5, zh + 0.22, 0.014, 0.12, 0.04, G3M.chrome); for (const y of [0.2, 0.64]) D.box(sx * (W / 2 - 0.006), fy + y, zh - 0.03, 0.012, 0.07, 0.035, TK.frame);
        D.cbox(sx * x, (fy + H) / 2 - 0.02, zh - 0.12, 0.075, H - fy - 0.12, 0.06, 0.018, TK.frame); g3tube(D, [[sx * x, H - 0.25, zh - 0.1], [sx * x, fy + 0.78, zh + 0.3]], 0.022, TK.frame, 6);
      }
      if (level) P.box(0, H - 0.15, zh, W * 0.92, 0.07, 0.1, g3f('#15171a')); else {
        D.cbox(0, H - 0.15, zh - 0.12, W * 0.92, 0.07, 0.06, 0.018, TK.frame); D.cbox(0, fy + 0.82, zh - 0.12, W * 0.86, 0.05, 0.05, 0.012, TK.frame);
        g3grid(D, W * 0.86, fy + 0.84, H - 0.2, zh - 0.12, 6, 2, G3M.mesh);
        for (const u of [-0.3, 0.3]) { D.cbox(u * W, H - 0.28, zh - 0.05, 0.2, 0.12, 0.09, 0.015, G3M.gloss); B.lights.box(u * W, H - 0.28, zh - 0.003, 0.17, 0.09, 0.008, G3L.work); }
      }
      g3beam(h, H - 0.06, zh - 0.12, W * 0.9, { h: 0.1, d: 0.2, n: 5 });
      for (const sx of SIDES) {
        g3chest(h, sx, dm.gc + 0.56, z0 + 0.3, zr - r - 0.25, 0.5, G3P, { door: g3f('#1b1e22') }); g3chest(h, sx, dm.gc + 0.62, zr + r + 0.28, z1 - 0.2, 0.42, G3P);
        if (level < 2) { const w = Math.min(0.72, z1 - 0.6 - zr - r), zc = (zr + r + 0.28 + z1 - 0.2) / 2; g3sign(B, 'turbo', (u, v) => [sx * (W / 2 + 0.003 + (level ? 0.001 : 0.0015)), dm.gc + 0.605 + (v - 0.5) * w * 0.5, zc + (u - 0.5) * w], [sx, 0, 0], 0, 1, sx > 0); }
      }
      g3tail(h, 'stack', dm.gc + 0.74, z1, { x: W * 0.43 });
      return true;
    },
  },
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
