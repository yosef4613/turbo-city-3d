// המבצר מקרוב — הגאומטריה (r4-fortress): חומה ומגדלים, שער, מחסנים, מגדל תצפית, בית המפקד, סככת צל, הארמון המדורג, ובור המים.
// הכול מהפריסה המשותפת (shared/fortress.js), בחומר החזיתות של העיר ובאור אפוי (mesher.js). מחולל: כל yield — מקום לעצור בו (עבודה דחויה).
import { Geo, col, hash1 } from '../geo.js';
import { K } from '../materials.js';
import { Mesher, OUT, IN } from '../mesher.js';
import { supports } from './index_rock.js';
import { FORT, fortFrame, WALL, TOWERS, HT, PALACE, KEEP, GATE, STORES, CISTERN, HOUSE, SHADE, PATH, legH } from '../../../shared/fortress.js';

const Y = FORT.top, R = (i, k = 0) => hash1(i * 6151 + k * 9176 + 5);
export const C = {
  wall: col('#E8B878'), wallL: col('#F5D8A4'), wallD: col('#BE8E58'), pave: col('#DFBB86'), plaster: col('#F3DEB4'), plasterD: col('#D8C6A0'), red: col('#A8452F'), ochre: col('#CF9A45'), black: col('#332A24'), green: col('#4F6B52'),
  wood: col('#7B5434'), woodD: col('#533720'), jar: col('#B9683F'), jarL: col('#CF8A58'), iron: col('#2B2F31'), lamp: col('#FFD592'), cloth: col('#E9DDC2'), cave: col('#D8BC92'), white: col('#F4EFE2'), blue: col('#3C6E8F'), steel: col('#9AA3A6'), rope: col('#C7A874'), dark: col('#241C16'),
  dirt: col('#A98457'), bush: col('#8B8A4E'), bushD: col('#6E7545'), water: col('#2C6A70'),
};
const FINE = { kind: K.FINE };
export const LAMPS = [[10, -27], [18, -20], [6, -8], [-6, 2], [-39, 12], [-39, 24], [-46, -8], [-33, -10], [10, 6], [31, 8], [31, -10], [12, 26], [-12, 36], [-60, -12], [24, -14]]; // פנסים נמוכים לאורך השבילים
const glow = (a, y, b) => { let s = 0.1; for (const [la, lb] of LAMPS) { const d2 = (a - la) ** 2 + (b - lb) ** 2; if (d2 < 120) s += 0.85 / (1 + d2 * 0.16); } return Math.min(1.1, s); };

// גרם מדרגות: מ-(a0,b0,h0) ל-(a1,b1,h1), חצי רוחב w
export function stairs(m, a0, b0, h0, a1, b1, h1, w, n, c, o = {}) {
  const da = (a1 - a0) / n, db = (b1 - b0) / n, l = Math.hypot(da, db), na = (-db / l) * w, nb = (da / l) * w, s = Math.sign(h1 - h0);
  for (let i = 0; i < n; i++) {
    const p = [a0 + da * i, b0 + db * i], q = [p[0] + da, p[1] + db], y0 = h0 + ((h1 - h0) * i) / n, y1 = h0 + ((h1 - h0) * (i + 1)) / n, y = Math.max(y0, y1);
    m.quad([p[0] - na, y, p[1] - nb], [q[0] - na, y, q[1] - nb], [q[0] + na, y, q[1] + nb], [p[0] + na, y, p[1] + nb], c, { ...FINE, out: [0, 1, 0], ...o });
    const e = s > 0 ? p : q, lo = Math.min(y0, y1);
    m.quad([e[0] - na, lo, e[1] - nb], [e[0] + na, lo, e[1] + nb], [e[0] + na, y, e[1] + nb], [e[0] - na, y, e[1] - nb], o.riser || c, { ...FINE, out: [-da * s, 0, -db * s], ...o });
  }
}
function column(m, a, y, b, r, h, o = {}) {
  m.box(a - r * 1.35, y, b - r * 1.35, a + r * 1.35, y + 0.22, b + r * 1.35, C.wallL, { ...FINE, ...o });
  m.cyl(a, y + 0.22, b, r, r * 0.86, h - (o.broken ? 0.22 : 0.62), 10, o.col || C.plaster, { ...FINE, light: 0.6, cap: !!o.broken, ...o });
  if (!o.broken) { m.cyl(a, y + h - 0.4, b, r * 0.9, r * 1.3, 0.2, 10, C.wallL, { ...FINE, ...o }); m.box(a - r * 1.4, y + h - 0.2, b - r * 1.4, a + r * 1.4, y + h, b + r * 1.4, C.wallL, { ...FINE, ...o }); }
}
// קיר הרוס: אבן שדה, ראש משונן
function ruin(m, a0, b0, a1, b1, t, h, seed, o = {}) {
  const L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.round(L / (o.step || 2.6))), v = o.v ?? 0.5;
  const hh = (i) => Math.max(0.5, h - R(seed, i) * v * (h > 2 ? 1.6 : 0.6));
  for (let i = 0; i < n; i++) { const p = i / n, q = (i + 1) / n; m.slab(a0 + (a1 - a0) * p, b0 + (b1 - b0) * p, a0 + (a1 - a0) * q, b0 + (b1 - b0) * q, t, Y - 0.4, Y + hh(i), o.col || C.wall, { pat: o.pat ?? 3, tc: C.wallL, light: o.light ?? 0.5, y1b: Y + (R(seed, i + 50) < 0.5 ? hh(i) : hh(i + 1)), shade: 0, tess: 0 }); }
}
// לוחות צבועים על קיר מטויח (פס תחתון, מסגרות) — לאורך ציר, בצד dir
function fresco(m, ax, c, s0, s1, y0, h, dir, o = {}) {
  const w = (u0, u1, y, y1, cl, k) => { const d = c + dir * k, q = { ...FINE, light: 0.5, ...o }; if (ax === 'b') m.wall(d, u0, d, u1, y, y1, cl, { ...q, out: [dir, 0, 0] }); else m.wall(u0, d, u1, d, y, y1, cl, { ...q, out: [0, 0, dir] }); };
  w(s0, s1, y0, y0 + h, C.plaster, 0.01); w(s0, s1, y0, y0 + 0.5, C.black, 0.02);
  const n = Math.max(1, Math.round((s1 - s0) / 1.7)), d = (s1 - s0) / n, pal = [C.red, C.ochre, C.green];
  for (let i = 0; i < n; i++) { const a = s0 + i * d + 0.14, b = s0 + (i + 1) * d - 0.14; w(a, b, y0 + 0.62, y0 + h * 0.72, C.black, 0.02); w(a + 0.07, b - 0.07, y0 + 0.69, y0 + h * 0.72 - 0.07, pal[i % 3], 0.03); }
  w(s0, s1, y0 + h * 0.76, y0 + h * 0.79, C.red, 0.02);
}

// מחזיר רשימת חלקים [שם, Geo]: השער והחומה, מה שעל הרמה, הארמון — שלוש רשתות, כדי שמה שמאחורי הגב לא יצויר
export function* buildOutside() {
  const parts = [], part = (name) => { m.g = new Geo(16384); parts.push([name, m.g]); };
  const m = new Mesher(fortFrame, null); part('site');
  m.set({ mode: OUT, kind: K.MASON, pat: 0, light: 0.5 });
  const bx = (a0, y0, b0, a1, y1, b1, c, o) => m.box(a0, y0, b0, a1, y1, b1, c, o);
  // ---- שבילי מרצפות ----
  const strip = (pts, w = 1.3) => { for (let i = 0; i + 1 < pts.length; i++) { const [p, q] = [pts[i], pts[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), na = (-(q[1] - p[1]) / l) * w, nb = ((q[0] - p[0]) / l) * w; m.quad([p[0] - na, Y + 0.02 + i * 0.002, p[1] - nb], [q[0] - na, Y + 0.02 + i * 0.002, q[1] - nb], [q[0] + na, Y + 0.02 + i * 0.002, q[1] + nb], [p[0] + na, Y + 0.02 + i * 0.002, p[1] + nb], C.pave, { pat: 2, out: [0, 1, 0], light: glow, tess: 3.4 }); } };
  strip([[14, -33], [12, -20], [4, -6], [-4, 0]], 1.7); strip([[2, -4], [18, -2], [33.5, 0]], 1.9); strip([[-2, 0], [-38, 1], [-40, 18]], 1.4); strip([[-36, 1], [-45, -6], [-46.4, -13.9]], 1.3); strip([[-40, 18], [STORES.a1 + 6, 18], [8, 4], [2, -2]], 1.4); strip([[8, 6], [31, 7], [31, 19]], 1.2); strip([[-44, -4], [-50, -4.5]], 1.2);
  m.cyl(0, Y + 0.03, -3, 4.6, 4.6, 0.001, 20, C.pave, { cap: true, pat: 2, light: glow });
  for (const [a, b] of LAMPS) { bx(a - 0.09, Y, b - 0.09, a + 0.09, Y + 0.75, b + 0.09, C.iron, FINE); bx(a - 0.13, Y + 0.75, b - 0.13, a + 0.13, Y + 0.98, b + 0.13, C.lamp, { kind: K.LAMP, light: 0, skip: 'Y' }); bx(a - 0.17, Y + 0.98, b - 0.17, a + 0.17, Y + 1.04, b + 0.17, C.iron, FINE); }
  yield;
  // ---- החומה ומגדליה ----
  part('walls');
  for (const s of WALL) { ruin(m, s.p[0], s.p[1], s.q[0], s.q[1], 0.5, s.h, s.i * 31, { step: 3.1, pat: s.h > 2 ? 1 : 3, light: s.h > 2 ? 0.75 : 0.45 }); yield; }
  { const p = WALL[3].q, q = WALL[4].p; ruin(m, p[0], p[1], GATE.a - 5.6, p[1], 0.5, 2.8, 7, { pat: 1 }); ruin(m, GATE.a + 5.6, q[1], q[0], q[1], 0.5, 2.6, 8, { pat: 1 }); }
  const merlons = (a0, b0, a1, b1, y, c = C.wallL) => { for (const [ax, k, s0, s1] of [['a', b0, a0, a1], ['a', b1, a0, a1], ['b', a0, b0, b1], ['b', a1, b0, b1]]) { const n = Math.max(2, Math.round((s1 - s0) / 1.5)), d = (s1 - s0) / n; for (let i = 0; i < n; i++) { const u = s0 + i * d + d * 0.2, v = s0 + (i + 1) * d - d * 0.2; if (ax === 'a') bx(u, y, k - 0.16, v, y + 0.65, k + 0.16, c, FINE); else bx(k - 0.16, y, u, k + 0.16, y + 0.65, v, c, FINE); } } };
  for (let i = 0; i < TOWERS.length; i++) { const [a, b] = TOWERS[i];
    const h = 5.2 + R(i, 3) * 1.6; bx(a - HT, Y - 1, b - HT, a + HT, Y + h, b + HT, C.wall, { tc: C.wallL, light: (q, y) => 0.8 * Math.exp(-(y - Y) / 6) + 0.1, tess: 3.2, pat: 0 });
    bx(a - HT - 0.12, Y + h - 0.5, b - HT - 0.12, a + HT + 0.12, Y + h - 0.25, b + HT + 0.12, C.wallL, FINE); if (i !== 2) merlons(a - HT + 0.16, b - HT + 0.16, a + HT - 0.16, b + HT - 0.16, Y + h);
    const s = b > 0 ? -1 : 1, d = b + s * (HT + 0.01); if (i) { m.wall(a - 0.6, d, a + 0.6, d, Y, Y + 2.2, C.dark, { ...FINE, light: 0, out: [0, 0, s] }); bx(a - 0.8, Y + 2.2, Math.min(d, d + s * 0.12), a + 0.8, Y + 2.5, Math.max(d, d + s * 0.12), C.wallL, FINE); } else { m.wall(a + HT + 0.01, b - 0.6, a + HT + 0.01, b + 0.6, Y, Y + 2.2, C.dark, { ...FINE, light: 0, out: [1, 0, 0] }); }
    yield;
  }
  // ---- השער ----
  const G = GATE, gw = G.w / 2;
  for (const s of [-1, 1]) { const c = G.a + s * (gw + 2.2); bx(c - 2.2, Y - 3, G.b, c + 2.2, Y + 6.2, G.b + 6.4, C.wall, { light: (a, y) => 0.95 * Math.exp(-(y - Y + 1) / 6) + 0.1, tess: 3, tc: C.wallL }); merlons(c - 2.04, G.b + 0.16, c + 2.04, G.b + 6.24, Y + 6.2); bx(c - 2.32, Y + 5.6, G.b - 0.12, c + 2.32, Y + 5.85, G.b + 6.52, C.wallL, FINE); m.wall(c - 0.12, G.b - 0.01, c + 0.12, G.b - 0.01, Y + 2.6, Y + 4, C.dark, { ...FINE, light: 0, out: [0, 0, -1] }); }
  for (const [b, d] of [[G.b, -1], [G.b + 6.4, 1]]) m.arch('a', b, G.a - gw, G.a + gw, Y, Y + 5.2, G.a, G.w - 0.4, Y + 2.1, d, C.wallL, { depth: 1, jamb: C.wall, light: 0.8, seg: 10 });
  m.top(G.a - gw, G.b, G.a + gw, G.b + 6.4, Y + 5.2, C.wallL, { pat: 2 }); m.bottom(G.a - gw, G.b, G.a + gw, G.b + 6.4, Y + 3.9, C.wallD, { ...FINE, light: 0.7 }); m.top(G.a - gw, G.b - 1.6, G.a + gw, G.b + 6.5, Y + 0.025, C.pave, { pat: 2, light: 0.9 });
  for (const s of [-1, 1]) { bx(G.a + s * (gw - 0.45) - 0.25, Y, G.b + 1.3, G.a + s * (gw - 0.45) + 0.25, Y + 0.45, G.b + 5.1, C.wallL, FINE); bx(G.a + s * (gw - 0.08) - 0.05, Y + 0.05, G.b + 6.4, G.a + s * (gw - 0.08) + 0.05, Y + 2.9, G.b + 7.9, C.woodD, FINE); }
  { const l = PATH.legs[PATH.legs.length - 1]; m.box(l.a1 - PATH.turn, Y - 4, l.b - PATH.w, l.a1 + 3.2, Y + 0.015, G.b, C.pave, { topO: { pat: 2, light: 0.6 } }); bx(G.a + gw + 0.2, Y - 0.5, l.b + PATH.w - 0.4, G.a + 6, Y + 2.4, l.b + PATH.w, C.wall, { pat: 3 }); bx(l.a1 - PATH.turn - 0.3, Y - 1, l.b - PATH.w - 0.3, l.a1 - PATH.turn, Y + 1, G.b, C.wall, { pat: 3 }); }
  yield;
  // ---- שביל הנחש: מעקה אבן נמוך בצד החיצוני, מדרגות אבן מפעם לפעם ----
  for (let k = 0; k < PATH.legs.length; k++) { const l = PATH.legs[k];
    const w = PATH.w, s = Math.sign(l.a1 - l.a0), tn = PATH.turn, h = l.h1;
    if (k) for (let i = 0; i < 9; i++) { const p = l.a0 + ((l.a1 - l.a0) * i) / 9, q = l.a0 + ((l.a1 - l.a0) * (i + 1)) / 9, y0 = legH(k, p), y1 = legH(k, q); if (R(k, i) < 0.12) continue; m.slab(p, l.b - w, q, l.b - w, 0.18, y0 - 0.7, y0 + 0.5 + R(k, i + 9) * 0.25, C.wall, { pat: 3, tc: C.wallL, y0b: y1 - 0.7, y1b: y1 + 0.5 + R(k, i + 10) * 0.25, light: 0.45 }); }
    if (k < PATH.legs.length - 1) { const e = l.a1 + s * tn, b2 = PATH.legs[k + 1].b + w; m.slab(e, l.b - w, e, b2, 0.18, h - 0.7, h + 0.7, C.wall, { pat: 3, tc: C.wallL }); m.slab(l.a1, l.b - w, e, l.b - w, 0.18, h - 0.7, h + 0.65, C.wall, { pat: 3, tc: C.wallL }); m.slab(l.a1, b2, e, b2, 0.18, h - 0.7, h + 0.9, C.wall, { pat: 3, tc: C.wallL });
      bx(e - s * 0.9 - 0.25, h, l.b + 1.2, e - s * 0.9 + 0.25, h + 0.42, l.b + 4.2, C.wallL, FINE); } // ספסל אבן ברחבת הפנייה
    for (let i = 1; i < 8; i++) { const p = l.a0 + ((l.a1 - l.a0) * i) / 8, y = legH(k, p); bx(p - 0.14, y - 0.12, l.b - w + 0.15, p + 0.14, y + 0.045, l.b + w - 0.05, C.wallD, { ...FINE, light: 0.3 }); }
    yield;
  }
  m.g = parts[0][1];
  // ---- המחסנים ----
  const S = STORES, dw = (S.a1 - S.a0) / S.n, t = S.wall / 2;
  for (const [b0, b1, bd, row] of [[S.b0, S.bm0, S.bm0, 0], [S.bm1, S.b1, S.bm1, 1]]) {
    const back = bd === b0 ? b1 : b0, roofed = (i) => row === 1 && i >= 3 && i <= 5;
    for (let i = 0; i <= S.n; i++) { const a = S.a0 + i * dw, full = roofed(i) || roofed(i - 1); ruin(m, a, b0, a, b1, t, full ? 3.1 : 1.6 + R(i, row) * 1.2, i + row * 20 + 200, { v: full ? 0 : 0.5, pat: 3, light: 0.45 }); }
    yield;
    ruin(m, S.a0, back, S.a1, back, t, 2.7, 300 + row, { pat: 3, light: 0.6 });
    for (let i = 0; i < S.n; i++) {
      const c = S.a0 + (i + 0.5) * dw, h = roofed(i) ? 3.1 : 1.8 + R(i, row + 5) * 0.9;
      m.slab(S.a0 + i * dw, bd, c - S.door / 2, bd, t, Y - 0.3, Y + h, C.wall, { pat: 3, tc: C.wallL }); m.slab(c + S.door / 2, bd, S.a0 + (i + 1) * dw, bd, t, Y - 0.3, Y + h, C.wall, { pat: 3, tc: C.wallL });
      if (roofed(i)) bx(c - S.door / 2, Y + 2.3, bd - t, c + S.door / 2, Y + 3.1, bd + t, C.wallL, { pat: 3, skip: '+y' });
      const dir = back > bd ? 1 : -1; m.top(S.a0 + i * dw + t, Math.min(bd, back), S.a0 + (i + 1) * dw - t, Math.max(bd, back), Y + 0.015, C.dirt, { ...FINE, light: roofed(i) ? 0.7 : 0.2 });
      const full = roofed(i) || i % 3 === 0; // כדים בשורות
      if (full) for (const sd of [-1, 1]) for (let j = 0; j < 5; j++) { if (R(i * 9 + j, sd + 3 + row) < 0.15) continue; jar(m, c + sd * (dw / 2 - t - 0.42), Y, bd + dir * (2.2 + j * 1.55), 0.8 + R(j, i) * 0.35, R(i, j) < 0.5 ? C.jar : C.jarL); }
      yield;
    }
    if (row === 1) { const a0 = S.a0 + 3 * dw - t, a1 = S.a0 + 6 * dw + t; for (let i = 0; i <= 12; i++) { const a = a0 + ((a1 - a0) * i) / 12; bx(a - 0.09, Y + 3.0, bd - 0.8, a + 0.09, Y + 3.18, back + 0.6, C.woodD, { ...FINE, light: 0.6, skip: '+y' }); } bx(a0 - 0.2, Y + 3.18, bd - 0.6, a1 + 0.2, Y + 3.46, back + 0.5, C.plasterD, { ...FINE, tc: C.pave, skip: '+y', light: 0.5 }); }
  }
  yield;
  // ---- מגדל התצפית ----
  const KP = KEEP, k = KP.h, kt = Y + KP.top;
  bx(KP.a - k, Y - 0.5, KP.b - k, KP.a + k, kt, KP.b + k, C.wall, { light: (a, y) => 0.9 * Math.exp(-(y - Y) / 6) + 0.12, tess: 2.8, topO: { pat: 2, light: 0.6 }, tc: C.wallL });
  bx(KP.a - k - 0.12, kt - 0.35, KP.b - k - 0.12, KP.a + k + 0.12, kt - 0.05, KP.b + k + 0.12, C.wallL, { ...FINE, skip: 'Y' });
  { const w2 = 0.9, b1 = KP.b - k - w2, a1 = KP.a - k - w2, h1 = Y + 4.6, a9 = KP.a + k + 3;
    stairs(m, a9, b1, Y, KP.a - k, b1, h1, w2, 24, C.wallL, { light: 0.6 }); m.quad([a9, Y, b1 - w2], [KP.a - k, Y, b1 - w2], [KP.a - k, h1, b1 - w2], [a9, Y + 0.05, b1 - w2], C.wall, { out: [0, 0, -1], light: 0.7 });
    bx(KP.a - k - 2 * w2, Y, b1 - w2, KP.a - k, h1, b1 + w2, C.wall, { tc: C.wallL }); stairs(m, a1, KP.b - k, h1, a1, KP.b + k - 1.8, kt, w2, 14, C.wallL, { light: 0.6 }); m.quad([a1 - w2, Y, KP.b - k], [a1 - w2, Y, KP.b + k], [a1 - w2, kt, KP.b + k], [a1 - w2, h1, KP.b - k], C.wall, { out: [-1, 0, 0], light: 0.7 }); bx(a1 - w2, Y, KP.b + k - 1.8, KP.a - k, kt, KP.b + k, C.wall, { tc: C.wallL, skip: 'A' });
    const rail = (p, q) => m.slab(p[0], p[2], q[0], q[2], 0.08, p[1] - 0.05, p[1] + 1, C.wallL, { ...FINE, y0b: q[1] - 0.05, y1b: q[1] + 1 });
    rail([a9, Y, b1 - w2], [KP.a - k, h1, b1 - w2]); rail([KP.a - k, h1, b1 - w2], [a1 - w2, h1, b1 - w2]); rail([a1 - w2, h1, b1 - w2], [a1 - w2, h1, KP.b - k]); rail([a1 - w2, h1, KP.b - k], [a1 - w2, kt, KP.b + k - 1.8]); rail([a1 - w2, kt, KP.b + k - 1.8], [a1 - w2, kt, KP.b + k]);
    for (const [p, q] of [[[a1 - w2, KP.b + k], [KP.a + k, KP.b + k]], [[KP.a + k, KP.b + k], [KP.a + k, KP.b - k]], [[KP.a + k, KP.b - k], [KP.a - k, KP.b - k]], [[KP.a - k, KP.b - k], [KP.a - k, KP.b + k - 1.9]]]) m.slab(p[0], p[1], q[0], q[1], 0.16, kt, kt + 0.95, C.wall, { pat: 1, tc: C.wallL, light: 0.6 }); }
  m.wall(KP.a + k + 0.01, KP.b - 0.7, KP.a + k + 0.01, KP.b + 0.7, Y, Y + 2.3, C.woodD, { ...FINE, out: [1, 0, 0], light: 0.5 }); for (const b of [-2.4, 2.4]) m.wall(KP.a + k + 0.01, KP.b + b - 0.15, KP.a + k + 0.01, KP.b + b + 0.15, Y + 3.6, Y + 5, C.dark, { ...FINE, out: [1, 0, 0], light: 0 });
  yield;
  // ---- בית המפקד: רצפת פסיפס, חפירה פתוחה ----
  const H = HOUSE, hc = (H.b0 + H.b1) / 2, ha = (H.a0 + H.a1) / 2;
  ruin(m, H.a0, H.b0, H.a1, H.b0, 0.35, 1.9, 401, { pat: 3 }); ruin(m, H.a0, H.b1, H.a1, H.b1, 0.35, 2.5, 402, { pat: 3 }); ruin(m, H.a0, H.b0, H.a0, H.b1, 0.35, 2.2, 403, { pat: 3 }); ruin(m, H.a1, H.b0, H.a1, hc - 1.2, 0.35, 1.7, 404, { pat: 3 }); ruin(m, H.a1, hc + 1.2, H.a1, H.b1, 0.35, 2, 405, { pat: 3 });
  yield; mosaic(m, ha, hc, 5.2); yield;
  for (const [a, b] of [[H.a0 + 1.4, H.b0 + 1.4], [H.a0 + 4.6, H.b0 + 1.4], [H.a0 + 4.6, H.b0 + 3.6], [H.a0 + 1.4, H.b0 + 3.6]]) bx(a - 0.03, Y, b - 0.03, a + 0.03, Y + 0.45, b + 0.03, C.wood, FINE);
  m.beam([H.a0 + 1.4, Y + 0.4, H.b0 + 1.4], [H.a0 + 4.6, Y + 0.4, H.b0 + 1.4], 0.025, C.white); m.beam([H.a0 + 4.6, Y + 0.4, H.b0 + 1.4], [H.a0 + 4.6, Y + 0.4, H.b0 + 3.6], 0.025, C.white); m.beam([H.a0 + 4.6, Y + 0.4, H.b0 + 3.6], [H.a0 + 1.4, Y + 0.4, H.b0 + 3.6], 0.025, C.white);
  { const ta = H.a1 - 2.6, tb = H.b1 - 1.6; bx(ta - 1.1, Y + 0.78, tb - 0.45, ta + 1.1, Y + 0.84, tb + 0.45, C.wood, FINE); for (const s of [-1, 1]) for (const q of [-1, 1]) bx(ta + s * 1 - 0.03, Y, tb + q * 0.36 - 0.03, ta + s * 1 + 0.03, Y + 0.78, tb + q * 0.36 + 0.03, C.woodD, FINE); jar(m, ta - 0.7, Y + 0.84, tb, 0.3, C.jar); bx(ta + 0.2, Y + 0.84, tb - 0.2, ta + 0.6, Y + 0.98, tb + 0.15, C.cloth, FINE); bx(ta - 2.4, Y, tb - 0.3, ta - 1.7, Y + 0.45, tb + 0.3, C.wood, FINE);
    m.cyl(ta, Y, tb + 0.9, 0.03, 0.03, 2.5, 6, C.steel, FINE); m.cyl(ta, Y + 2.1, tb + 0.9, 1.9, 0.05, 0.6, 10, C.white, { ...FINE, light: 0.3 }); m.cyl(ta, Y + 2.1, tb + 0.9, 1.9, 0.05, 0.58, 10, C.cloth, { ...FINE, light: 0.3, inside: true }); }
  yield;
  // ---- סככת הצל, ספסלים וברז מים ----
  { const q = SHADE; for (const s of [-1, 1]) for (const u of [-1, 1]) bx(q.a + s * q.w - 0.1, Y, q.b + u * q.d - 0.1, q.a + s * q.w + 0.1, Y + 2.7, q.b + u * q.d + 0.1, C.woodD, FINE);
    for (const u of [-1, 1]) bx(q.a - q.w - 0.4, Y + 2.7, q.b + u * q.d - 0.09, q.a + q.w + 0.4, Y + 2.9, q.b + u * q.d + 0.09, C.wood, { ...FINE, skip: '+y' }); for (let i = 0; i <= 26; i++) { const a = q.a - q.w - 0.3 + (i * (2 * q.w + 0.6)) / 26; bx(a - 0.09, Y + 2.9, q.b - q.d - 0.5, a + 0.09, Y + 2.98, q.b + q.d + 0.5, i % 2 ? C.wood : C.woodD, { ...FINE, skip: '+y' }); }
    for (const u of [-1.5, 1.2]) { bx(q.a - 3.6, Y + 0.4, q.b + u - 0.24, q.a + 3.6, Y + 0.48, q.b + u + 0.24, C.wood, FINE); for (const a of [-3, 0, 3]) bx(q.a + a - 0.1, Y, q.b + u - 0.18, q.a + a + 0.1, Y + 0.4, q.b + u + 0.18, C.wallL, FINE); }
    bx(q.a - 7.2, Y, q.b - 0.45, q.a - 6.3, Y + 0.95, q.b + 0.45, C.wallL, { pat: 1 }); bx(q.a - 7.05, Y + 0.95, q.b - 0.06, q.a - 6.9, Y + 1.25, q.b + 0.06, C.steel, FINE); bx(q.a - 6.95, Y + 1.19, q.b - 0.03, q.a - 6.6, Y + 1.25, q.b + 0.03, C.steel, FINE); }
  yield;
  // פתחי האור של הבור: שפת אבן ורשת ברזל; הפתח של המדרגות: מעקה
  const Q = CISTERN, st = Q.stair;
  for (const [a, b] of Q.shafts) { const r = Q.shaftR; for (const s of [-1, 1]) { bx(a - r - 0.3, Y - 0.2, b + s * (r + 0.15) - 0.15, a + r + 0.3, Y + 0.7, b + s * (r + 0.15) + 0.15, C.wallL, { pat: 1 }); bx(a + s * (r + 0.15) - 0.15, Y - 0.2, b - r, a + s * (r + 0.15) + 0.15, Y + 0.7, b + r, C.wallL, { pat: 1 }); } for (let i = 1; i < 6; i++) { const u = -r + (2 * r * i) / 6; bx(a + u - 0.025, Y + 0.6, b - r, a + u + 0.025, Y + 0.65, b + r, C.iron, FINE); bx(a - r, Y + 0.6, b + u - 0.025, a + r, Y + 0.65, b + u + 0.025, C.iron, FINE); } }
  { const [a, b] = Q.shafts[1]; for (const s of [-1, 1]) bx(a - 0.08, Y, b + s * 1.55 - 0.08, a + 0.08, Y + 2.3, b + s * 1.55 + 0.08, C.woodD, FINE); bx(a - 0.1, Y + 2.3, b - 1.8, a + 0.1, Y + 2.45, b + 1.8, C.wood, FINE); m.beam([a, Y + 2.3, b], [a, Y + 1.1, b], 0.04, C.rope); m.cyl(a, Y + 0.75, b, 0.16, 0.2, 0.36, 9, C.wood, FINE); }
  for (const s of [-1, 1]) m.slab(Q.open[0], st.b + s * (st.w + 0.18), Q.open[1] + 0.3, st.b + s * (st.w + 0.18), 0.16, Y - 0.2, Y + 0.95, C.wall, { pat: 3, tc: C.wallL }); m.slab(Q.open[1] + 0.18, st.b - st.w, Q.open[1] + 0.18, st.b + st.w, 0.16, Y - 0.2, Y + 0.95, C.wall, { pat: 3, tc: C.wallL });
  yield;
  scatter(m); yield;
  part('palace'); supports(m, true); yield;
  yield* palace(m);
  return parts;
}
// אבנים ושיחים יבשים על הרמה, רק במקומות פנויים
function scatter(m) {
  const busy = [[-10, 18, 24], [-56, 2, 10], [21, 19, 12], [24, -22, 8], [14, -34, 9], [48, 0, 17], [-42, -14, 6], [0, -3, 7], [-20, -24, 3], [-5, -23, 3]];
  for (let i = 0; i < 230; i++) {
    const a = -72 + R(i, 1) * 124, b = -34 + R(i, 2) * 70, e = a < -44 ? 26 + (a + 72) * 0.2 : 33;
    if (b > e || b < -e + 2 || (a < -60 && Math.abs(b) > 14) || busy.some(([x, z, r]) => Math.hypot(a - x, b - z) < r) || (Math.abs(b) < 3.5 && a < 34)) continue;
    const s = 0.12 + R(i, 3) * 0.32;
    if (i % 5 < 2) { m.cyl(a, Y - 0.05, b, s * 1.5, s * 0.5, s * 1.7, 6, R(i, 4) < 0.5 ? C.bush : C.bushD, { ...FINE, cap: true, light: 0.25 }); m.cyl(a + s, Y - 0.05, b + s * 0.6, s, s * 0.3, s * 1.2, 5, C.bush, { ...FINE, cap: true, light: 0.25 }); }
    else m.slab(a - s, b - s * 0.4 * (R(i, 5) - 0.5), a + s, b + s * 0.8 * (R(i, 6) - 0.5), s * 0.7, Y - 0.05, Y + s * 0.8, i % 3 ? C.wallD : C.wall, { ...FINE, y1b: Y + s * 0.45, light: 0.25 });
  }
}
function jar(m, a, y, b, h, c) { const r = h * 0.3; m.cyl(a, y, b, r * 0.45, r, h * 0.45, 8, c, FINE); m.cyl(a, y + h * 0.45, b, r, r * 0.42, h * 0.38, 8, c, FINE); m.cyl(a, y + h * 0.83, b, r * 0.42, r * 0.6, h * 0.17, 8, c, FINE); }
function mosaic(m, a, b, r) {
  const o = { ...FINE, out: [0, 1, 0], light: 0.45 }, q = (a0, b0, a1, b1, c, k) => m.top(a0, b0, a1, b1, Y + 0.03 + k * 0.006, c, o);
  q(a - r - 1, b - r - 0.6, a + r + 1, b + r + 0.6, C.plasterD, 0); q(a - r, b - r + 0.4, a + r, b + r - 0.4, C.black, 1); q(a - r + 0.2, b - r + 0.6, a + r - 0.2, b + r - 0.6, C.white, 2);
  const r2 = r - 1; for (let i = 0; i < 18; i++) { const u = -r + 0.35 + (i * (2 * r - 0.7)) / 18, w = (2 * r - 0.7) / 36; for (const s of [-1, 1]) { q(a + u, b + s * (r - 0.85) - 0.12, a + u + w, b + s * (r - 0.85) + 0.12, C.red, 3); q(a + s * (r - 0.45) - 0.12, b + u * 0.9, a + s * (r - 0.45) + 0.12, b + (u + w) * 0.9, C.blue, 3); } }
  const ring = (r0, r1, n, f, k) => { for (let i = 0; i < n; i++) { const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2, P = (rr, t) => [a + Math.cos(t) * rr, Y + 0.03 + k * 0.006, b + Math.sin(t) * rr]; m.quad(P(r0, t0), P(r0, t1), P(r1, t1), P(r1, t0), f(i), o); } };
  ring(r2 - 0.75, r2 - 0.55, 32, () => C.black, 4); ring(r2 - 1.15, r2 - 0.75, 32, (i) => (i % 2 ? C.ochre : C.red), 4); ring(r2 - 1.3, r2 - 1.15, 32, () => C.black, 4);
  for (let i = 0; i < 8; i++) for (const [rr, w, c, k] of [[r2 - 1.4, 0.36, C.blue, 5], [r2 - 1.8, 0.22, C.white, 6]]) { const t = (i * Math.PI) / 4, P = (x, s) => [a + Math.cos(t) * x - Math.sin(t) * s, Y + 0.03 + k * 0.006, b + Math.sin(t) * x + Math.cos(t) * s]; m.quad(P(0.1, 0), P(rr * 0.6, -w), P(rr, 0), P(rr * 0.6, w), c, o); }
  ring(0, 0.3, 10, () => C.ochre, 7);
}

function* palace(m) {
  const P = PALACE, u = P.upper, mi = P.mid, lo = P.low, s1 = P.st1, s2 = P.st2, bx = (a0, y0, b0, a1, y1, b1, c, o) => m.box(a0, y0, b0, a1, y1, b1, c, o);
  const W = { light: 0.7, pat: 0, tc: C.wallL };
  // האולם העליון
  m.top(34, -12, 50, 12, Y + 0.03, C.pave, { pat: 2, light: 0.8 });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) m.top(36 + i * 2.2, -7.7 + j * 2.2, 38.2 + i * 2.2, -5.5 + j * 2.2, Y + 0.04, C.black, { ...FINE, light: 0.6 });
  const doors = (a, gaps, h) => { let p = -12; for (const [x0, x1] of [...gaps, [12, 12]]) { if (x0 > p) bx(a - 0.35, Y - 0.3, p, a + 0.35, Y + h, x0, C.wall, W); if (x1 > x0) bx(a - 0.35, Y + 2.7, x0, a + 0.35, Y + h, x1, C.wallL, { ...W, skip: '+y' }); p = x1; } };
  doors(34, [[-7.2, -5.4], [-1.2, 1.2], [5.4, 7.2]], 3.9); doors(48, [[-6, -3.5], [3.5, 6]], 3.9);
  for (const s of [-1, 1]) { bx(34.3, Y - 0.3, s * 12 - 0.35, 47.7, Y + 3.9, s * 12 + 0.35, C.wall, W); fresco(m, 'a', s * 11.65, 34.4, 47.6, Y, 3.5, -s); }
  for (const [x0, x1] of [[-11.6, -6.1], [-3.4, 3.4], [6.1, 11.6]]) fresco(m, 'b', 47.65, x0, x1, Y, 3.5, -1); for (const [x0, x1] of [[-11.6, -7.3], [-5.3, -1.3], [1.3, 5.3], [7.3, 11.6]]) fresco(m, 'b', 34.35, x0, x1, Y, 3.5, 1);
  yield;
  for (const a of [38.5, 43.5]) for (const b of [-5, 5]) column(m, a, Y, b, 0.34, 3.9, { col: C.red }); // ארבעה עמודים נושאים את הקורות
  for (const b of [-5, 5]) bx(34, Y + 3.9, b - 0.2, 48, Y + 4.2, b + 0.2, C.wood, { ...FINE, skip: '+y' }); for (let i = 0; i <= 16; i++) { const a = 34.2 + i * 0.85; bx(a - 0.08, Y + 4.2, -12.2, a + 0.08, Y + 4.36, 12.2, C.woodD, { ...FINE, skip: '+y' }); }
  bx(33.5, Y + 4.36, -12.6, 39.9, Y + 4.66, 12.6, C.plasterD, { ...FINE, tc: C.plaster, light: 0.4 }); // חצי הגג שוחזר, חצי פתוח
  yield;
  // המרפסת העגולה: רצפה, עמודים, מעקה
  const N = 14, pt = (r, i) => { const t = -Math.PI / 2 + (Math.PI * i) / N; return [u.ca + Math.cos(t) * r, Math.sin(t) * r]; };
  for (let i = 0; i < N; i++) { const p = pt(u.r, i), q = pt(u.r, i + 1); m.tri([u.ca, Y + 0.035, 0], [p[0], Y + 0.035, p[1]], [q[0], Y + 0.035, q[1]], C.pave, { pat: 2, out: [0, 1, 0], light: 0.75 });
    if (i === N - 4 || i === N - 5) continue; m.slab(p[0], p[1], q[0], q[1], 0.14, Y + 0.85, Y + 1.02, C.wallL, { ...FINE, light: 0.6, noEnds: true }); for (let j = 0; j < 5; j++) { const s = (j + 0.5) / 5, a = p[0] + (q[0] - p[0]) * s, b = p[1] + (q[1] - p[1]) * s; bx(a - 0.08, Y, b - 0.08, a + 0.08, Y + 0.85, b + 0.08, C.wallL, { ...FINE, light: 0.6, skip: 'Y' }); } }
  yield;
  for (let i = 2; i < N; i += 2) { const p = pt(9.6, i); column(m, p[0], Y, p[1], 0.3, i === 12 ? 2.0 : 4.1, { broken: i === 12 }); } // האמצע פתוח אל העיר
  for (let i = 2; i < N - 4; i++) { const p = pt(9.6, i), q = pt(9.6, i + 1); m.slab(p[0], p[1], q[0], q[1], 0.3, Y + 4.1, Y + 4.55, C.wallL, { ...FINE, light: 0.5 }); m.quad([p[0], Y + 4.1, p[1]], [q[0], Y + 4.1, q[1]], [q[0] - 0.01, Y + 4.1, q[1]], [p[0] - 0.01, Y + 4.1, p[1]], C.wallL, { ...FINE, out: [0, -1, 0] }); }
  for (const s of [-1, 1]) m.slab(48.3, s * 12.4, 50.2, s * 12.5, 0.14, Y, Y + 1.02, C.wallL, { ...FINE });
  const par = (p, q) => m.slab(p[0], p[2], q[0], q[2], 0.13, p[1] - 0.05, p[1] + 1.02, C.wall, { pat: 1, tc: C.wallL, y0b: q[1] - 0.05, y1b: q[1] + 1.02, light: 0.65 });
  // ראש גרם 1 והגרם
  const w = s1.w, Mi = mi.y, Lo = lo.y;
  m.top(56, s1.b0 - 5, s1.a + w, s1.b0 + 3, Y + 0.012, C.pave, { pat: 2, light: 0.6 });
  par([56, Y, s1.b0 + 3], [s1.a + w, Y, s1.b0 + 3]); par([s1.a + w, Y, s1.b0 + 3], [s1.a + w, Y, s1.b0]); par([56, Y, s1.b0 + 3], [54.5, Y, 11.6]); par([s1.a - w, Y, s1.b0], [61.3, Y, 5.4]);
  stairs(m, s1.a, s1.b0, Y, s1.a, s1.b1, Mi, w, 62, C.wallL, { light: 0.55 });
  par([s1.a + w, Y, s1.b0], [s1.a + w, Mi, s1.b1]); m.quad([s1.a + w, Mi - 0.5, s1.b0], [s1.a + w, Mi - 0.5, s1.b1], [s1.a + w, Mi, s1.b1], [s1.a + w, Y, s1.b0], C.wall, { out: [1, 0, 0], light: 0.8 });
  m.quad([s1.a - w, Mi, s1.b0], [s1.a - w, Mi, s1.b1], [s1.a - w, Mi + 3.4, s1.b1], [s1.a - w, Y + 1.1, s1.b0], C.wall, { out: [1, 0, 0], pat: 1, light: 0.5 });
  yield;
  // המפלס האמצעי: אולם עמודים עגול
  m.top(s1.a - w, s1.b1 - 3.4, s2.a + s2.w, s1.b1 + 0.02, Mi + 0.02, C.pave, { pat: 2, light: 0.6 }); m.top(s1.a - w, s1.b1, s2.a - s2.w, mi.b1, Mi + 0.02, C.pave, { pat: 2, light: 0.7 });
  for (const [r0, r1, c] of [[0, 1.2, C.red], [1.2, 1.5, C.black], [4.4, 4.7, C.black], [4.7, 5.1, C.ochre], [5.1, 5.3, C.black]]) for (let i = 0; i < 28; i++) { const t0 = (i / 28) * Math.PI * 2, t1 = ((i + 1) / 28) * Math.PI * 2, f = (r, t) => [mi.ca + Math.cos(t) * r, Mi + 0.035, Math.sin(t) * r]; m.quad(f(r0, t0), f(r0, t1), f(r1, t1), f(r1, t0), c, { ...FINE, out: [0, 1, 0], light: 0.6 }); }
  for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2 + 0.26, br = i === 1 || i === 10; column(m, mi.ca + Math.cos(t) * mi.r, Mi, Math.sin(t) * mi.r, 0.33, br ? 1.4 + i * 0.1 : 4.2, { broken: br }); if (br || i === 0 || i === 9) continue; const t1 = ((i + 1) / 12) * Math.PI * 2 + 0.26; m.slab(mi.ca + Math.cos(t) * mi.r, Math.sin(t) * mi.r, mi.ca + Math.cos(t1) * mi.r, Math.sin(t1) * mi.r, 0.32, Mi + 4.2, Mi + 4.75, C.wallL, { ...FINE, light: 0.5 }); }
  yield;
  fresco(m, 'b', s1.a + w + 0.02, -9.4, mi.b1, Mi, 2.6, 1);
  par([s1.a - w, Mi, s1.b1 - 3.4], [s2.a + s2.w, Mi, s1.b1 - 3.4]); par([s2.a + s2.w, Mi, s1.b1 - 3.4], [s2.a + s2.w, Mi, s2.b0]); par([mi.a1, Mi, mi.b0 - 1.5], [mi.a1, Mi, mi.b1]); par([mi.a0, Mi, mi.b1], [mi.a1, Mi, mi.b1]);
  m.quad([s1.a - w, Mi, s1.b1 - 3.4], [s1.a - w, Mi, s1.b1], [s1.a - w, Mi + 3.4, s1.b1], [s1.a - w, Mi + 3.4, s1.b1 - 3.4], C.wall, { out: [1, 0, 0], pat: 1 });
  // גרם 2 והמפלס התחתון: חצר עמודים
  stairs(m, s2.a, s2.b0, Mi, s2.a, s2.b1, Lo, s2.w, 54, C.wallL, { light: 0.55 }); par([s2.a + s2.w, Mi, s2.b0], [s2.a + s2.w, Lo, s2.b1]);
  m.quad([s2.a + s2.w, Lo, s2.b0], [s2.a + s2.w, Lo, s2.b1], [s2.a + s2.w, Lo + 0.1, s2.b1], [s2.a + s2.w, Mi, s2.b0], C.wall, { out: [1, 0, 0], light: 0.7 }); m.quad([s2.a - s2.w, Lo, s2.b0], [s2.a - s2.w, Lo, s2.b1 + 4], [s2.a - s2.w, Mi, s2.b1 + 4], [s2.a - s2.w, Mi, s2.b0], C.wall, { out: [1, 0, 0], pat: 1, light: 0.5 });
  m.top(s2.a - s2.w, s2.b1 - 0.3, lo.a0, lo.b1, Lo + 0.02, C.pave, { pat: 2, light: 0.6 }); m.top(lo.a0, lo.b0, lo.a1, lo.b1, Lo + 0.02, C.pave, { pat: 2, light: 0.75 }); m.top(92, -5.5, 99, 8.5, Lo + 0.03, C.plaster, { ...FINE, light: 0.6 }); m.top(92.5, -5, 98.5, 8, Lo + 0.035, C.red, { ...FINE, light: 0.6 }); m.top(93.1, -4.4, 97.9, 7.4, Lo + 0.04, C.plasterD, { ...FINE, light: 0.6 });
  yield;
  for (const b of [-6, -1, 4, 9]) for (const a of [90.5, 100.5]) column(m, a, Lo, b, 0.36, a > 95 && b === 4 ? 1.7 : 4, { broken: a > 95 && b === 4 });
  bx(90.1, Lo + 4, -6.6, 90.9, Lo + 4.5, 9.6, C.wallL, { ...FINE, skip: '' }); bx(100.1, Lo + 4, -6.6, 100.9, Lo + 4.5, -0.6, C.wallL, FINE); for (const b of [-6, -1, 9]) if (b !== 9) bx(90.9, Lo + 4.05, b - 0.2, 100.1, Lo + 4.35, b + 0.2, C.wood, FINE);
  fresco(m, 'b', lo.a0 + 0.02, lo.b0 + 0.2, 4.4, Lo, 3.0, 1);
  par([lo.a0, Lo, lo.b0], [lo.a1, Lo, lo.b0]); par([lo.a1, Lo, lo.b0], [lo.a1, Lo, lo.b1]); par([s2.a - s2.w, Lo, lo.b1], [lo.a1, Lo, lo.b1]);
  for (const b of [-7.8, 11.2]) bx(93, Lo, b - 0.25, 98, Lo + 0.45, b + 0.25, C.wallL, FINE);
  // משקפות: במרפסת העליונה ובמפלס התחתון
  for (const [a, y, b] of [[60.6, Y, -3.6], [60.9, Y, 1.4], [102.8, Lo, -4], [102.8, Lo, 6.5]]) { m.cyl(a, y, b, 0.09, 0.07, 1.25, 8, C.iron, FINE); bx(a - 0.28, y + 1.25, b - 0.16, a + 0.28, y + 1.5, b + 0.16, C.blue, FINE); }
  yield;
}

// ---------- בור המים (כל האור אפוי: שני פתחי שמש ומנורות) ----------
class Mirror extends Mesher { // אותה גאומטריה, הפוכה מתחת לפני המים: ההשתקפות במים השקטים
  constructor(f, g, wy) { super(f, g); this.wy = wy; }
  quad(a, b, c, d, cl, o = {}) {
    const f = (p) => [p[0], Math.min(CISTERN.y - 0.05, 2 * this.wy - p[1]), p[2]], un = (fn) => (typeof fn === 'function' ? (x, y, z, i, j, k) => fn(x, 2 * this.wy - y, z, i, -j, k) : fn);
    if (Math.min(a[1], b[1], c[1], d[1]) < this.wy - 0.6) return;
    const lt = un(o.light !== undefined ? o.light : this.light), sh = un(o.shade !== undefined ? o.shade : this.shade), T = [0.30, 0.52, 0.52];
    const out = o.out ? [o.out[0], -o.out[1], o.out[2]] : null;
    super.quad(f(a), f(b), f(c), f(d), [cl[0] * T[0], cl[1] * T[1], cl[2] * T[2]], { ...o, out, light: lt, shade: sh });
  }
}
export function* buildCistern() {
  const g = new Geo(16384), Q = CISTERN, st = Q.stair, F = Q.y, top = Q.ceil, wy = F + 0.42, drop = (Y - F) / (st.a1 - st.a0), sh = (a) => Y - (a - st.a0) * drop;
  const lamps = [[-29.4, F + 3.4, -26], [-15, F + 3.2, -12.5], [3.5, F + 3.2, -15], [3.5, F + 3.2, -28], [-13, F + 3.4, -30.5], [-34, sh(-34) + 2.3, st.b + 1.4], [-24, sh(-24) + 2.3, st.b + 1.4]];
  const light = (a, y, b, na, ny, nb) => {
    let s = 0.075;
    for (const [la, ly, lb] of lamps) { const x = la - a, v = ly - y, z = lb - b, d2 = x * x + v * v + z * z, d = Math.sqrt(d2) || 1; s += (1.05 * Math.max(0.16, (x * na + v * ny + z * nb) / d)) / (1 + d2 * 0.16); }
    for (const [sa, sb] of Q.shafts) { const d2 = (a - sa) ** 2 + (b - sb) ** 2, dn = Math.max(0.1, ny); s += 1.35 * Math.exp(-d2 / 7) * dn; const v = top - y, d = Math.sqrt(d2 + v * v) || 1; s += (0.9 * Math.max(0.05, ((sa - a) * na + v * ny + (sb - b) * nb) / d)) / (1 + d2 * 0.05); }
    if (a < -36) s += 0.9 * Math.exp(-(a + 44) / 3.2) + (a < Q.open[1] ? 0.5 : 0); // אור יום מהפתח
    return Math.min(1.35, s);
  };
  const tint = (a, y, b) => { let d = 0; for (const [sa, sb] of Q.shafts) d += Math.exp(-((a - sa) ** 2 + (b - sb) ** 2) / 12); d = Math.min(1, d + (a < -37 ? 1 : 0)); return [1.0 - 0.02 * d, 0.90 + 0.10 * d, 0.76 + 0.26 * d]; };
  const m = new Mesher(fortFrame, g), mm = new Mirror(fortFrame, g, wy), I = { mode: IN, kind: K.MASON, pat: 3, light, shade: tint, tess: 1.9 };
  m.set(I); mm.set({ ...I, tess: 2.6 });
  const cave = function* (q) { // קירות עם גלי חציבה, שני פסי טיח, תקרה, עמודי סלע
    const wob = (s, y) => Math.sin(s * 0.7) * 0.28 + Math.sin(s * 1.9 + y) * 0.12;
    const wall = function* (ax, c, s0, s1, dir) { s0 -= 0.8; if (ax === 'a' || c !== Q.a0) s1 += 0.8; const n = Math.round((s1 - s0) / 2.4), ys = [F, F + 2.6, F + 5.2, F + 8.4, F + 11.2, top + 0.2], P = (s, y) => (ax === 'a' ? [s, y, c + dir * (wob(s, y) - 0.2)] : [c + dir * (wob(s, y) - 0.2), y, s]); for (let i = 0; i < n; i++) { if (i % 3 === 2) yield; for (let k = 0; k + 1 < ys.length; k++) { const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n; q.quad(P(a, ys[k]), P(b, ys[k]), P(b, ys[k + 1]), P(a, ys[k + 1]), k < 2 ? C.plasterD : C.cave, { out: ax === 'a' ? [0, 0, dir] : [dir, 0, 0], u0: a, kind: k < 2 ? K.FINE : K.ROCK, pat: 0 }); } } };
    yield* wall('a', Q.b0, Q.a0, Q.a1, 1); yield; yield* wall('b', Q.a1, Q.b0, Q.b1, -1); yield* wall('b', Q.a0, Q.b0, st.b - st.w, 1); yield; yield* wall('a', Q.b1, Q.a0, Q.a1, -1); yield;
    for (const [a, b] of Q.pillars) for (let k = 0; k < 4; k++) { const y0 = F + (k * (top - F)) / 4, y1 = F + ((k + 1) * (top - F)) / 4, r0 = [1.0, 0.85, 0.9, 1.15][k], r1 = [0.85, 0.9, 1.15, 1.7][k]; q.cyl(a, y0, b, r0, r1, y1 - y0, 9, C.cave, { kind: K.ROCK, pat: 0 }); }
    yield;
    // התקרה עם שני הפירים
    const as = [Q.a0, ...Q.shafts.flatMap(([a]) => [a - Q.shaftR, a + Q.shaftR]), Q.a1];
    as[0] -= 1.1; as[as.length - 1] += 1.1; const cb0 = Q.b0 - 1.1, cb1 = Q.b1 + 1.1; // מעבר לקו הקירות: הקיר גלי, ובלי זה נשארו סדקים של שמיים בינו לבין התקרה
    for (let i = 0; i + 1 < as.length; i++) { const s = i % 2 ? Q.shafts[(i - 1) / 2] : null; if (!s) q.bottom(as[i], cb0, as[i + 1], cb1, top, C.cave, { kind: K.ROCK, pat: 1 }); else { q.bottom(as[i], cb0, as[i + 1], s[1] - Q.shaftR, top, C.cave, { kind: K.ROCK, pat: 1 }); q.bottom(as[i], s[1] + Q.shaftR, as[i + 1], cb1, top, C.cave, { kind: K.ROCK, pat: 1 }); } }
    for (const [a, b] of Q.shafts) { const r = Q.shaftR, o = { light: (x, y) => 0.55 + 0.75 * ((y - top) / (Y - top)), tess: 0, shade: 0 }; q.wall(a - r, b - r, a + r, b - r, top, Y, C.wallL, { ...o, out: [0, 0, 1] }); q.wall(a - r, b + r, a + r, b + r, top, Y, C.wallL, { ...o, out: [0, 0, -1] }); q.wall(a - r, b - r, a - r, b + r, top, Y, C.wallL, { ...o, out: [1, 0, 0] }); q.wall(a + r, b - r, a + r, b + r, top, Y, C.wallL, { ...o, out: [-1, 0, 0] }); }
    for (const [a, y, b] of lamps.slice(0, 5)) { q.box(a - 0.13, y - 0.2, b - 0.13, a + 0.13, y + 0.16, b + 0.13, C.lamp, { kind: K.FINE, light: 2, tess: 0, shade: 0, skip: '+y' }); }
    q.quad([-30, sh(-30) - 0.3, st.b - st.w], [st.a1, F, st.b - st.w], [st.a1, F, st.b - st.w], [-30, F, st.b - st.w], C.cave, { out: [0, 0, -1] });
  };
  yield* cave(m); yield; yield* cave(mm); yield;
  // רצפה סביב הבריכה, שפה
  const p = Q.pool, fl = (a0, b0, a1, b1) => m.top(a0, b0, a1, b1, F, C.plasterD, { pat: 2, kind: K.MASON });
  fl(Q.a0 - 0.5, p.b1, Q.a1 + 0.5, Q.b1 + 0.5); fl(Q.a0 - 0.5, Q.b0 - 0.5, Q.a1 + 0.5, p.b0); fl(Q.a0 - 0.5, p.b0, p.a0, p.b1); fl(p.a1, p.b0, Q.a1 + 0.5, p.b1);
  for (const [a0, b0, a1, b1] of [[p.a0, p.b0, p.a1, p.b0], [p.a0, p.b1, p.a1, p.b1], [p.a0, p.b0, p.a0, p.b1], [p.a1, p.b0, p.a1, p.b1]]) { m.slab(a0, b0, a1, b1, 0.22, F, F + 0.62, C.plaster, { kind: K.FINE, tess: 1.6 }); }
  // בלי משטח מים אטום: ההשתקפות היא המים; קו מים בהיר בשוליים
  const e = 0.22; for (const [a0, b0, a1, b1] of [[p.a0 + e, p.b0 + e, p.a1 - e, p.b0 + e + 0.1], [p.a0 + e, p.b1 - e - 0.1, p.a1 - e, p.b1 - e], [p.a0 + e, p.b0 + e, p.a0 + e + 0.1, p.b1 - e], [p.a1 - e - 0.1, p.b0 + e, p.a1 - e, p.b1 - e]]) m.top(a0, b0, a1, b1, wy + 0.004, C.water, { kind: K.FINE, tess: 1.6, light: (a, y, b) => light(a, y, b, 0, 1, 0) * 1.6 });
  yield;
  yield;
  // המדרגות: המנהרה והגרם שבתוך הבור
  const sb = st.b - st.w, sB = st.b + st.w, n = 90;
  stairs(m, st.a0, st.b, Y, st.a1, st.b, F, st.w, n, C.wallL, { mode: IN, tess: 0, light, shade: tint, riser: C.wall });
  yield;
  const xs = [st.a0 - 0.6, -42.5, -41, Q.open[1], -37, -34.5, -32, Q.a0];
  for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1], y0 = sh(Math.max(st.a0, a)) - 0.4, y1 = sh(b) - 0.4, tp = (x) => (x <= Q.open[1] + 0.01 ? Y : sh(x) + 3.0);
    const t0 = i >= 3 ? tp(Math.max(a, Q.open[1] + 0.02)) : Y, t1 = i >= 3 ? tp(b) : Y;
    for (const [bb, d] of [[sb, 1], [sB, -1]]) m.quad([a, y0, bb], [b, y1, bb], [b, t1, bb], [a, t0, bb], C.wall, { out: [0, 0, d], kind: K.ROCK, pat: 0, tess: 1.6 });
    if (i >= 3) m.quad([a, t0, sb], [b, t1, sb], [b, t1, sB], [a, t0, sB], C.wallD, { out: [0, -1, 0], kind: K.ROCK, pat: 1 }); }
  m.quad([Q.open[1], Y, sb], [Q.open[1], Y, sB], [Q.open[1], sh(Q.open[1]) + 3.0, sB], [Q.open[1], sh(Q.open[1]) + 3.0, sb], C.wallL, { out: [-1, 0, 0] });
  m.quad([Q.a0, sh(Q.a0) + 3.0, sb], [Q.a0, sh(Q.a0) + 3.0, sB], [Q.a0, top + 0.2, sB], [Q.a0, top + 0.2, sb], C.wall, { out: [1, 0, 0], kind: K.ROCK });
  m.quad([st.a0 - 0.6, Y - 1, sb], [st.a0 - 0.6, Y - 1, sB], [st.a0 - 0.6, Y, sB], [st.a0 - 0.6, Y, sb], C.wall, { out: [1, 0, 0] }); m.top(st.a0 - 0.6, sb, st.a0, sB, Y, C.wallL, { kind: K.FINE });
  // מעקה הגרם ומסד
  for (let i = 0; i <= 8; i++) { const a = Q.a0 + ((st.a1 - Q.a0) * i) / 8; m.beam([a, sh(a), sb + 0.06], [a, sh(a) + 1.05, sb + 0.06], 0.05, C.iron, { tess: 0 }); } m.beam([Q.a0, sh(Q.a0) + 1.05, sb + 0.06], [st.a1, F + 1.05, sb + 0.06], 0.08, C.woodD, { tess: 0 });
  // קו המים העתיק על הקיר, מנורות
  for (const [a, y, b] of lamps.slice(5)) m.box(a - 0.13, y - 0.2, b - 0.13, a + 0.13, y + 0.16, b + 0.13, C.lamp, { kind: K.FINE, light: 2, tess: 0, shade: 0, skip: '+y' });
  m.quad([Q.a0, F + 7.3, Q.b0 + 0.62], [Q.a1, F + 7.3, Q.b0 + 0.62], [Q.a1, F + 7.42, Q.b0 + 0.62], [Q.a0, F + 7.42, Q.b0 + 0.62], C.white, { kind: K.FINE, out: [0, 0, 1], tess: 3 });
  return g;
}
