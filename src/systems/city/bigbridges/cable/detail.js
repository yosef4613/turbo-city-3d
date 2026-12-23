// גשר המיתרים — הפירוט הקרוב (נטען ב-import דינמי ב-600 מ', נבנה בשלבים ב-ctx.defer, ומשתחרר רחוק). אותם שני חומרים של kit.js:
// מעקות זכוכית ועמודוני פלדה, שרוולי העיגון של המיתרים וחיבוריהם לעמוד, צלעות מתחת למעבר, תפרי הלוחות והטבעת בשבר,
// דלת שירות, זרקורים, ספסלים, עמודי תאורה, אדניות, שלבי המדרגות ובולרדים.
import { Body, Lines, PAL as C, mix3 } from './kit.js';
import { frames, mastRing, mastGlow } from './base.js';
import { heightAt } from '../../../../shared/terrain.js';

const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const Z = [0, 0, 0];

export function buildDetail(P) {
  const G = new Body(24000), L = new Lines();
  return { body: G, lines: L, steps: () => steps(P, G, L) };
}

function* steps(P, G, L) {
  const at = P.at, K = P.C, w = P.walk, fr = frames(w), T = P.stair, HW = K.walkHW + 0.08;
  const rel = (x, z) => { const n = P.P.nearest(x, z), q = P.P.at(n.s, {}); return { s: n.s, o: (x - q.x) * -q.tz + (z - q.z) * q.tx }; };
  const open = (x, z) => { const r = rel(x, z); return r.o > 8.4 && r.s > T.s1 - 0.1 && r.s < T.s0 + 0.1; };
  // ---------- מעקות הזכוכית ----------
  const glass = [0.62, 0.80, 0.86], gLo = mul(C.warm, 0.55), gHi = mul(C.warm, 0.06);
  const post = (x, y, z, tx, tz, h) => {
    const a = 0.028, b = 0.055, P4 = (u, v, yy) => [x + tx * u - tz * v, yy, z + tz * u + tx * v];
    for (const [u0, v0, u1, v1, d] of [[-a, -b, a, -b, [tz, 0, -tx]], [a, -b, a, b, [tx, 0, tz]], [a, b, -a, b, [-tz, 0, tx]], [-a, b, -a, -b, [-tx, 0, -tz]]]) G.quad(P4(u0, v0, y), P4(u1, v1, y), P4(u1, v1, y + h), P4(u0, v0, y + h), C.steel, d, { g: [mul(C.warm, 0.3), mul(C.warm, 0.3), mul(C.warm, 0.06), mul(C.warm, 0.06)] });
  };
  for (const sg of [-1, 1]) {
    for (let i = 0; i + 1 < fr.length; i++) {
      const a = fr[i], b = fr[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(len / 2.1)), tall = a.deck && b.deck && sg < 0, h = tall ? 1.42 : 1.05;
      const pt = (t) => ({ x: a.x + a.nx * HW * sg + (b.x + b.nx * HW * sg - a.x - a.nx * HW * sg) * t, y: a.y + (b.y - a.y) * t + 0.16, z: a.z + a.nz * HW * sg + (b.z + b.nz * HW * sg - a.z - a.nz * HW * sg) * t });
      for (let k = 0; k < n; k++) {
        const p = pt(k / n), q = pt((k + 1) / n), mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
        post(p.x, p.y, p.z, a.tx, a.tz, h - 0.16);
        if (sg > 0 && open(mx, mz)) continue;
        const e = 0.05, A = mix3([p.x, p.y, p.z], [q.x, q.y, q.z], e), B = mix3([p.x, p.y, p.z], [q.x, q.y, q.z], 1 - e), up = h - 0.24;
        L.panel([A[0], A[1] + 0.05, A[2]], [B[0], B[1] + 0.05, B[2]], [B[0], B[1] + up, B[2]], [A[0], A[1] + up, A[2]], glass, 0.17, gLo, gHi);
      }
      if (i % 5 === 4) yield;
    }
  }
  yield;
  // ---------- שפת הסיפון המערבית: עמודונים דקים ושני כבלים (הרכבת נשארת גלויה) ----------
  {
    let pr = null;
    for (let s = K.s0 + 1.5; s < K.s1; s += 3.8) {
      const f = at(s), x = f.x - f.nx * 4.66, z = f.z - f.nz * 4.66, y = f.y + 0.34;
      G.rod([x, y, z], [x - f.nx * 0.14, y + 0.86, z - f.nz * 0.14], 0.04, 0.03, 4, C.steel);
      const t = [x - f.nx * 0.14, y + 0.86, z - f.nz * 0.14], m = [x - f.nx * 0.07, y + 0.44, z - f.nz * 0.07];
      if (pr) { L.line(pr[0], t, 0.024, C.steel, mul(C.cool, 0.16)); L.line(pr[1], m, 0.012, C.steel, mul(C.cool, 0.1)); }
      pr = [t, m];
    }
  }
  yield;
  // ---------- עיגון המיתרים: אוזן פלדה, שרוול לבן משופע וטבעת; ובעמוד — שרוול קצר ----------
  let c0 = 0;
  for (const c of P.stays) {
    const d = [c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]], l = Math.hypot(...d), u = mul(d, 1 / l), q = (t) => [c.a[0] + u[0] * t, c.a[1] + u[1] * t, c.a[2] + u[2] * t];
    const f = at(c.s, K.anchor), ang = Math.atan2(f.tz, f.tx), g = mul(C.ice, 0.9);
    G.box(c.a[0], f.y + 0.4, c.a[2], 0.62, 0.34, 0.16, ang, C.steelD, { noBot: true, g: mul(C.ice, 0.35) });
    G.rod(q(-0.1), q(1.7), 0.17, 0.12, 6, C.white, { g, g1: mul(C.ice, 0.5), cap: true });
    G.rod(q(1.7), q(2.05), 0.135, 0.135, 6, C.steelD, {});
    G.rod(q(l - 1.5), q(l + 0.25), 0.13, 0.2, 6, C.white2, { g: mul(C.ice, 0.35) });
    if (++c0 % 6 === 0) yield;
  }
  yield;
  // ---------- צלעות מתחת למעבר (קונזולות) ומתחת לסיפון ----------
  for (let s = K.wA - 2, i = 0; s < K.wB + 2; s += 6.8, i++) {
    const f = at(s), W = (o, dy, t) => [f.x + f.nx * o + f.tx * t, f.y + dy, f.z + f.nz * o + f.tz * t], g = mul(C.warm, 0.14);
    for (const t of [-0.09, 0.09]) G.quad(W(2.9, -1.18, t), W(9.05, -0.22, t), W(9.05, -0.5, t), W(3.2, -1.72, t), C.white2, [f.tx * Math.sign(t), 0, f.tz * Math.sign(t)], { g: [Z, g, g, Z] });
    G.quad(W(9.05, -0.5, -0.09), W(9.05, -0.5, 0.09), W(3.2, -1.72, 0.09), W(3.2, -1.72, -0.09), C.white, [0, -1, 0]);
    if (i % 6 === 5) yield;
  }
  yield;
  // ---------- העמוד: תפרי לוחות, טבעת השבר, מסגרות העיגון, דלת שירות ולוחית ----------
  {
    const seam = (h, th, out, colr, gk = 0) => {
      const m = P.mast(h), A = mastRing(P, h), B = mastRing(P, h + th), S = (p) => [m.x + (p[0] - m.x) * out, p[1], m.z + (p[2] - m.z) * out];
      for (let k = 0; k < 6; k++) { const j = (k + 1) % 6, d = [(A[k][0] + A[j][0]) / 2 - m.x, 0, (A[k][2] + A[j][2]) / 2 - m.z], g = mul(mastGlow(P, h, 0.8), gk); G.quad(S(A[k]), S(A[j]), S(B[j]), S(B[k]), colr, d, { g }); }
    };
    for (let h = 7; h < P.top - 3; h += 4.4) if (Math.abs(h - P.spine[1][2]) > 1.6) seam(h, 0.07, 1.004, C.shade, 0.4);
    const kn = P.spine[1][2];
    seam(kn - 0.75, 0.24, 1.035, C.white, 1.1); seam(kn + 0.5, 0.24, 1.035, C.white, 1.1); seam(kn - 0.06, 0.12, 1.012, C.steelD, 0.3);
    // רצועת העיגון בחזית ובגב של החלק העליון: פס שקוע כהה שממנו יוצאים המיתרים
    const [ux, uz] = P.u, [ex, ez] = P.e;
    for (const [side, h0, h1] of [[1, 31, 94], [-1, 47, 94]]) for (let h = h0; h < h1; h += 4.2) {
      const e = Math.min(h1, h + 4.2); if (h < kn && e > kn + 0.01) { /* חוצה את השבר — שני חלקים */ }
      const cut = h < kn && e > kn ? [[h, kn], [kn, e]] : [[h, e]];
      for (const [p, q] of cut) {
        const A = P.mast(p), B = P.mast(q), S = (m, v) => [m.x + ux * side * (m.hl + 0.03) + ex * v * m.hw, m.y, m.z + uz * side * (m.hl + 0.03) + ez * v * m.hw], hw2 = side > 0 ? 0.2 : 0.14;
        G.quad(S(A, -hw2), S(A, hw2), S(B, hw2), S(B, -hw2), C.shade, [ux * side, 0, uz * side], { g: mul(mastGlow(P, p, 0.7), 0.8) });
      }
    }
    yield;
    // דלת שירות בפאה המערבית של הרגל (אל המעבר)
    const y0 = P.base.y + 1.15, m = P.mast(y0 + 1.1);
    const D = (al, y, o = 0) => { const q = P.mast(y); return [q.x + ux * al - ex * (q.hw * 1.0 + o), y, q.z + uz * al - ez * (q.hw * 1.0 + o)]; };
    void m;
    G.quad(D(-0.75, y0, 0.02), D(0.45, y0, 0.02), D(0.45, y0 + 2.3, 0.02), D(-0.75, y0 + 2.3, 0.02), C.steelD, [-ex, 0, -ez], { g: mul(C.warm, 0.2) });
    G.quad(D(-0.62, y0 + 0.05, 0.05), D(0.32, y0 + 0.05, 0.05), D(0.32, y0 + 2.18, 0.05), D(-0.62, y0 + 2.18, 0.05), C.white2, [-ex, 0, -ez], { g: mul(C.warm, 0.6) });
  }
  yield;
  // ---------- הרחבה: זרקורים שקועים, ספסלים מעוגלים, אדניות ועמודי תאורה ----------
  const b = P.base;
  for (let i = 0; i < 8; i++) {
    const h = (i / 8) * Math.PI * 2 + 0.2, x = b.x + Math.cos(h) * 5.9, z = b.z + Math.sin(h) * 5.9, y = heightAt(x, z) + 0.06;
    G.box(x, y, z, 0.62, 0.5, 0.26, h, C.dark, { noBot: true, top: C.lampOff, gt: mul(C.warm, 3.4) });
  }
  const bench = (x, y, z, ang, len = 2.0) => { // ang — כיוון הציר הארוך
    const c = Math.cos(ang), s = Math.sin(ang);
    for (let k = 0; k < 4; k++) G.box(x - s * (k * 0.12 - 0.18), y + 0.42, z + c * (k * 0.12 - 0.18), len, 0.095, 0.05, ang, C.wood, { noBot: true, g: mul(C.warm, 0.12) });
    for (const e of [-1, 1]) G.box(x + c * e * (len / 2 - 0.25), y, z + s * e * (len / 2 - 0.25), 0.07, 0.42, 0.42, ang, C.steel, { noBot: true });
    G.box(x, y + 0.36, z, len - 0.3, 0.05, 0.035, ang, C.white, { noTop: true, g: mul(C.warm, 1.9) });
  };
  const lamp = (x, y, z, dx, dz, h = 3.7) => { // נר דק עם ראש מכופף אל המעבר
    const t = [x + dx * 0.1, y + h, z + dz * 0.1], e = [x + dx * 0.95, y + h + 0.16, z + dz * 0.95];
    G.rod([x, y, z], t, 0.06, 0.04, 5, C.white, { g: mul(C.warm, 0.16) });
    G.rod(t, e, 0.045, 0.03, 4, C.white);
    G.box((t[0] + e[0]) / 2 + dx * 0.18, (t[1] + e[1]) / 2 - 0.07, (t[2] + e[2]) / 2 + dz * 0.18, 0.62, 0.13, 0.05, Math.atan2(dz, dx), C.lampOff, { g: mul(C.warm, 3.6) });
  };
  for (let i = 0; i < 6; i++) {
    const h = 0.35 + i * 0.98, x = b.x + Math.cos(h) * 9.2, z = b.z + Math.sin(h) * 9.2;
    if (Math.hypot(x - T.end.x, z - T.end.z) < 4.6 || rel(x, z).o < 10.6) continue; // לא בדרך מהמדרגות, ולא מתחת למעבר
    if (i % 2) bench(x, heightAt(x, z) + 0.07, z, h + Math.PI / 2, 2.4);
    else {
      const y = heightAt(x, z) - 0.05;
      G.box(x, y, z, 2.6, 1.0, 0.58, h + Math.PI / 2, C.stone, { noBot: true, top: hexSoil, g: mul(C.warm, 0.14) });
      for (let k = 0; k < 7; k++) { const o = -1.05 + k * 0.35, px = x + Math.cos(h + Math.PI / 2) * o, pz = z + Math.sin(h + Math.PI / 2) * o, r = 0.26 + ((k * 7) % 3) * 0.05; G.rod([px, y + 0.5, pz], [px, y + 0.82 + ((k * 5) % 4) * 0.09, pz], r, r * 0.45, 6, mix3(C.green, [0.12, 0.2, 0.07], ((k * 3) % 4) / 5), { cap: true, ph: k }); }
    }
    const lx = b.x + Math.cos(h + 0.45) * 10.2, lz = b.z + Math.sin(h + 0.45) * 10.2;
    if (rel(lx, lz).o > 10.6) lamp(lx, heightAt(lx, lz), lz, -Math.cos(h + 0.45), -Math.sin(h + 0.45), 4.4);
  }
  yield;
  // ---------- לאורך המעבר: נרות תאורה בשפה החיצונית, ושלושה ספסלים מול הנהר ----------
  {
    let acc = 10, bi = 0;
    for (let i = 1; i < fr.length - 1; i++) {
      const f = fr[i]; acc += Math.hypot(f.x - fr[i - 1].x, f.z - fr[i - 1].z);
      if (acc >= 15.5) { acc = 0; const x = f.x + f.nx * (HW + 0.02), z = f.z + f.nz * (HW + 0.02); if (!open(x, z)) lamp(x, f.y + 0.1, z, -f.nx, -f.nz); }
      if (f.deck && (i === 18 || i === 21 || i === 24)) { bench(f.x + f.nx * 1.5, f.y, f.z + f.nz * 1.5, Math.atan2(f.tz, f.tx), 2.2); bi++; }
    }
    void bi;
  }
  yield;
  // ---------- שלבי המדרגות ----------
  {
    const n = 29, o0 = T.o - T.hw + 0.06, o1 = T.o + T.hw - 0.12;
    for (let i = 0; i < n; i++) {
      const s0 = T.s1 + ((T.sE - T.s1) * i) / n, s1 = T.s1 + ((T.sE - T.s1) * (i + 1)) / n, y = T.top.y + ((T.end.y - T.top.y) * i) / n + 0.012, yb = T.top.y + ((T.end.y - T.top.y) * (i + 1)) / n + 0.012;
      const a = at(s0), c = at(s1), Q = (f, o, yy) => [f.x + f.nx * o, yy, f.z + f.nz * o];
      G.quad(Q(a, o0, y), Q(a, o1, y), Q(c, o1, y), Q(c, o0, y), C.stone, [0, 1, 0], { g: mul(C.warm, 0.2) });
      G.quad(Q(c, o0, y), Q(c, o1, y), Q(c, o1, yb), Q(c, o0, yb), C.stoneD, [-c.tx, 0, -c.tz], { g: mul(C.warm, 0.75) });
    }
    for (const o of [T.o - T.hw - 0.06, T.o + T.hw - 0.06]) for (let i = 0; i <= 6; i++) { const t = i / 6, f = at(T.s1 + (T.sE - T.s1) * t), y = T.top.y + (T.end.y - T.top.y) * t; post(f.x + f.nx * o, y + 0.1, f.z + f.nz * o, f.tx, f.tz, 0.95); if (i < 6) { const f2 = at(T.s1 + (T.sE - T.s1) * (i + 1) / 6), y2 = T.top.y + (T.end.y - T.top.y) * (i + 1) / 6; L.panel([f.x + f.nx * o, y + 0.2, f.z + f.nz * o], [f2.x + f2.nx * o, y2 + 0.2, f2.z + f2.nz * o], [f2.x + f2.nx * o, y2 + 0.98, f2.z + f2.nz * o], [f.x + f.nx * o, y + 0.98, f.z + f.nz * o], glass, 0.17, gLo, gHi); } }
    { const o = T.o + T.hw - 0.06, a = at(T.s0), c = at(T.s1); L.panel([a.x + a.nx * o, T.top.y + 0.2, a.z + a.nz * o], [c.x + c.nx * o, T.top.y + 0.2, c.z + c.nz * o], [c.x + c.nx * o, T.top.y + 0.98, c.z + c.nz * o], [a.x + a.nx * o, T.top.y + 0.98, a.z + a.nz * o], glass, 0.17, gLo, gHi); }
  }
  // ---------- בולרדים בכניסות (עם טבעת אור) ----------
  for (const i of [0, fr.length - 1]) for (const o of [-1.1, 0, 1.1]) {
    const f = fr[i], sg = i ? 1 : -1, x = f.x + f.nx * o + f.tx * 0.5 * sg, z = f.z + f.nz * o + f.tz * 0.5 * sg, y = heightAt(x, z);
    G.rod([x, y, z], [x, y + 0.78, z], 0.085, 0.085, 8, C.steel, {});
    G.rod([x, y + 0.78, z], [x, y + 0.84, z], 0.08, 0.08, 8, C.lampOff, { g: mul(C.warm, 3) });
    G.rod([x, y + 0.84, z], [x, y + 0.92, z], 0.085, 0.07, 8, C.steel, { cap: true });
  }
  yield;
  // ---------- הרשתות ----------
  const it = G.steps(); let r = it.next();
  while (!r.done) { yield; r = it.next(); }
  yield;
  return { body: r.value, lines: L.build(0.5), tris: Math.round(G.n / 3 + L.tris) };
}
const hexSoil = [0.09, 0.065, 0.045];
