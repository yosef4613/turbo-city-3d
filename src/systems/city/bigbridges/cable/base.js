// גשר המיתרים — הגרסה הפשוטה התמידית: שתי רשתות (body: סיפון, מעבר, עמוד, מדרגות, עמודי רמפה וקטנרי · lines: מיתרים,
// מאחזי יד ופסי לד). זה מה שרואים מכל מקום בעיר, ולכן כאן כל הצללית וכל האור; detail.js מוסיף פרטים מקרוב.
import { Body, Lines, PAL as C, mix3 } from './kit.js';
import { heightAt, isWater } from '../../../../shared/terrain.js';

const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// חתך העמוד בגובה h: שישה קודקודים (חזית צרה אל הנהר, צלעות רחבות, גב צר) — פאות חדות שתופסות אור שונה
export function mastRing(P, h, lift = 0) {
  const m = P.mast(h), [ux, uz] = P.u, [ex, ez] = P.e, { hl, hw } = m;
  const q = [[1, -0.46], [1, 0.46], [0.05, 1], [-1, 0.3], [-1, -0.3], [0.05, -1]];
  return q.map(([a, b]) => [m.x + ux * a * hl + ex * b * hw, h + lift * (a * 0.5 + 0.5), m.z + uz * a * hl + ez * b * hw]);
}
// שטיפת האור על העמוד: זרקורים מהרחבה (חם), זרקורים שניים בשבר, והפנס בראש
export function mastGlow(P, y, facing) {
  const h = y - P.base.y, k = P.spine[1][2] - P.base.y;
  let v = 0.15 + 0.95 * Math.exp(-h / 15) + (h > k - 1 ? 0.72 * Math.exp(-(h - k + 1) / 17) : 0.10 * Math.exp((h - k) / 5)) + 0.35 * Math.max(0, (h - 78) / 16);
  v *= facing;
  return mul(mix3(C.warm, [1, 0.93, 0.82], Math.min(1, h / 90)), v);
}

export function buildBody(P) {
  const G = new Body(6000), K = P.C, at = P.at;
  // ---------- הסיפון: תיבה דקה עם בטן משופעת, שמתרחבת מתחת למעבר ----------
  const S = [];
  for (let s = K.s0 - 0.4; s < K.s1 + 0.3; s += (K.s1 - K.s0 + 0.7) / 32) S.push(s);
  S.push(K.s1 + 0.35);
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const wide = (s) => 5.3 + 3.4 * sm(K.wA - 12, K.wA + 12, s) * (1 - sm(K.wB - 8, K.wB + 14, s));
  const rows = S.map((s) => {
    const f = at(s), W = (o, dy) => [f.x + f.nx * o, f.y + dy, f.z + f.nz * o], e = wide(s);
    // קרוב לעמוד וקרוב לקצוות — אותה בטן; צל אפוי: כהה באמצע התחתית
    return { s, f, pts: [W(-4.45, -0.2), W(-4.45, 0.34), W(-4.8, 0.34), W(-4.8, -0.34), W(-2.7, -1.12), W(2.9, -1.2), W(e, -0.5), W(5.3, -0.42), W(5.3, 0.46), W(4.5, 0.46), W(4.5, -0.2)], e };
  });
  const led = mul(C.cool, 0.35);
  const skin = [
    [0, 1, C.white2, [1, 0, 0], null], [1, 2, C.white, [0, 1, 0], null], [2, 3, C.white, [-1, 0, 0], [mul(C.cool, 0.10), mul(C.cool, 0.36)]],
    [3, 4, C.white2, [-0.6, -1, 0], [mul(C.cool, 0.24), mul(C.cool, 0.03)]], [4, 5, C.white2, [0, -1, 0], [mul(C.cool, 0.03), mul(C.cool, 0.02)]],
    [5, 6, C.white2, [0.5, -1, 0], [mul(C.cool, 0.05), mul(C.warm, 0.10)]], [7, 8, C.white, [1, 0, 0], [mul(C.warm, 0.12), mul(C.warm, 0.3)]],
    [8, 9, C.white, [0, 1, 0], [led, led]], [9, 10, C.white2, [-1, 0, 0], [led, mul(C.cool, 0.05)]], [10, 0, C.slab, [0, 1, 0], null],
  ];
  for (let i = 0; i + 1 < rows.length; i++) {
    const a = rows[i], b = rows[i + 1], n = a.f;
    for (const [p, q, c, d, g] of skin) {
      const dir = [n.nx * d[0], d[1], n.nz * d[0]];
      G.quad(a.pts[p], a.pts[q], b.pts[q], b.pts[p], c, dir, g ? { g: [g[0], g[1], g[1], g[0]] } : undefined);
    }
    // פסי המסילה (שקועים בפלטה) ורצועה כהה מתחת לכל מסילה
    for (const tr of [-2, 2]) {
      const Q = (r, o, dy) => [r.f.x + r.f.nx * o, r.f.y + dy, r.f.z + r.f.nz * o];
      G.quad(Q(a, tr - 1.15, -0.17), Q(a, tr + 1.15, -0.17), Q(b, tr + 1.15, -0.17), Q(b, tr - 1.15, -0.17), C.slabD, [0, 1, 0]);
      for (const r of [-0.72, 0.72]) G.quad(Q(a, tr + r - 0.05, -0.02), Q(a, tr + r + 0.05, -0.02), Q(b, tr + r + 0.05, -0.02), Q(b, tr + r - 0.05, -0.02), C.rail, [0, 1, 0]);
    }
  }
  for (const [r, d] of [[rows[0], -1], [rows[rows.length - 1], 1]]) for (const [i, j, k, l] of [[3, 4, 5, 6], [2, 3, 6, 7], [2, 7, 9, 10]]) G.quad(r.pts[i], r.pts[j], r.pts[k], r.pts[l], C.white2, [r.f.tx * d, 0, r.f.tz * d]);

  // ---------- המעבר: דק עץ, שפות לבנות, בטן דקה; בסוף הרמפה — קיר עד הקרקע ----------
  const w = P.walk, n = w.length;
  let U = 0.01;
  const fr = w.map((p, i) => { const a = w[Math.max(0, i - 1)], b = w[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: p[0], y: p[2], z: p[1], nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l, deck: p[3], g: isWater(p[0], p[1]) ? -2 : heightAt(p[0], p[1]) }; });
  const HW = K.walkHW, warmE = [0.40, 0.34, 0.27], warmM = [0.15, 0.125, 0.10];
  for (let i = 0; i + 1 < n; i++) {
    const a = fr[i], b = fr[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), Q = (r, o, dy) => [r.x + r.nx * o, r.y + dy, r.z + r.nz * o];
    const low = lowAt(a, b);
    if (i && low !== lowAt(fr[i - 1], a)) { // סוף הקטע האטום: קיר חזית מתחת לרמפה
      const d = low ? -1 : 1, e = HW + 0.16;
      G.quad(Q(a, -e, 0), Q(a, e, 0), [a.x + a.nx * e, a.g - 0.6, a.z + a.nz * e], [a.x - a.nx * e, a.g - 0.6, a.z - a.nz * e], C.white2, [(b.x - a.x) * d, 0, (b.z - a.z) * d], { g: [mul(C.warm, 0.2), mul(C.warm, 0.2), Z, Z] });
    }
    for (const sg of [-1, 1]) {
      const dir = [a.nx * sg, 0, a.nz * sg];
      const woodG = (o) => mul(C.wood, 1).map((v, k) => v * (o ? warmE : warmM)[k] * 1.7);
      G.quad(Q(a, 0, 0), Q(a, HW * sg, 0), Q(b, HW * sg, 0), Q(b, 0, 0), C.wood, [0, 1, 0], { g: [woodG(0), woodG(1), woodG(1), woodG(0)], u: [U, U, U + L, U + L] });
      G.quad(Q(a, HW * sg, 0), Q(a, HW * sg, 0.16), Q(b, HW * sg, 0.16), Q(b, HW * sg, 0), C.white2, [-dir[0], 0, -dir[2]], { g: mul(C.warm, 0.42) });
      G.quad(Q(a, HW * sg, 0.16), Q(a, (HW + 0.16) * sg, 0.16), Q(b, (HW + 0.16) * sg, 0.16), Q(b, HW * sg, 0.16), C.white, [0, 1, 0]);
      const g2 = mul(sg > 0 ? C.warm : C.cool, 0.22);
      if (low) G.quad(Q(a, (HW + 0.16) * sg, 0.16), [a.x + a.nx * (HW + 0.16) * sg, a.g - 0.6, a.z + a.nz * (HW + 0.16) * sg], [b.x + b.nx * (HW + 0.16) * sg, b.g - 0.6, b.z + b.nz * (HW + 0.16) * sg], Q(b, (HW + 0.16) * sg, 0.16), C.white2, dir, { g: [g2, Z, Z, g2] });
      else {
        G.quad(Q(a, (HW + 0.16) * sg, 0.16), Q(a, (HW + 0.16) * sg, -0.26), Q(b, (HW + 0.16) * sg, -0.26), Q(b, (HW + 0.16) * sg, 0.16), C.white, dir, { g: [g2, g2, g2, g2] });
        G.quad(Q(a, (HW + 0.16) * sg, -0.26), Q(a, 0, -0.56), Q(b, 0, -0.56), Q(b, (HW + 0.16) * sg, -0.26), C.shade, [dir[0] * 0.3, -1, dir[2] * 0.3], { g: [mul(C.warm, 0.1), Z, Z, mul(C.warm, 0.1)] });
      }
    }
    U += L;
  }
  // עמודי הרמפות: V דק ולבן כל ~13 מ' (רק היכן שהסיפון גבוה דיו, ולא מתחת לקטע שצמוד לסיפון)
  let acc = 7;
  for (let i = 1; i + 1 < n; i++) {
    const a = fr[i]; acc += Math.hypot(a.x - fr[i - 1].x, a.z - fr[i - 1].z);
    if (a.deck || a.y - a.g < 2.9 || acc < 12) continue;
    acc = 0;
    const foot = [a.x, a.g - 0.5, a.z];
    for (const sg of [-1, 1]) G.rod(foot, [a.x + a.nx * 1.25 * sg, a.y - 0.42, a.z + a.nz * 1.25 * sg], 0.2, 0.12, 6, C.white, { g: mul(C.warm, 0.22), g1: mul(C.warm, 0.05) });
  }

  // ---------- העמוד ----------
  const top = P.top, kn = P.spine[1][2], hs = [P.base.y - 0.5];
  for (let h = 5; h < kn - 2; h += 5) hs.push(h);
  hs.push(kn); for (let h = kn + 5; h < top - 2; h += 5.5) hs.push(h); hs.push(top);
  const facing = [1.0, 0.72, 0.42, 0.5, 0.75, 1.1];
  const faceC = [1, 0.985, 0.95, 0.93, 0.955, 0.99];
  for (let i = 0; i + 1 < hs.length; i++) {
    const A = mastRing(P, hs[i]), B = mastRing(P, hs[i + 1], i + 2 === hs.length ? 2.2 : 0), m = P.mast((hs[i] + hs[i + 1]) / 2);
    const ao = (h) => 0.72 + 0.28 * Math.min(1, Math.max(0, (h - P.base.y) / 9));
    for (let k = 0; k < 6; k++) {
      const j = (k + 1) % 6, mx = (A[k][0] + A[j][0]) / 2 - m.x, mz = (A[k][2] + A[j][2]) / 2 - m.z;
      const c0 = mul(C.white, ao(hs[i]) * faceC[k]), c1 = mul(C.white, ao(hs[i + 1]) * faceC[k]);
      const g0 = mastGlow(P, hs[i], facing[k]), g1 = mastGlow(P, hs[i + 1], facing[k]);
      G.quad(A[k], A[j], B[j], B[k], c0, [mx, 0, mz], { cs: [c0, c0, c1, c1], g: [g0, g0, g1, g1] });
    }
  }
  { // ראש העמוד: גג משופע ופנס דק
    const R = mastRing(P, top, 2.2), cen = R.reduce((a, p) => add3(a, mul(p, 1 / 6)), [0, 0, 0]);
    for (let k = 0; k < 6; k++) G.tri(cen, R[k], R[(k + 1) % 6], C.white, [0, 1, 0], mul(C.ice, 1.6));
  }
  // בסיס: יסוד משופע מאבן בהירה (יושב ברחבה)
  {
    const b = P.base, [ux, uz] = P.u, [ex, ez] = P.e;
    const ring = (f, y) => [[1, -0.5], [1, 0.5], [0.1, 1], [-1, 0.6], [-1, -0.6], [0.1, -1]].map(([a, c]) => [b.x + ux * a * 4.5 * f + ex * c * 3.7 * f, y, b.z + uz * a * 4.5 * f + ez * c * 3.7 * f]);
    const lo = ring(1, b.y - 0.7), mi = ring(1, b.y + 0.75), hi = ring(0.8, b.y + 1.15);
    for (let k = 0; k < 6; k++) {
      const j = (k + 1) % 6, d = [(lo[k][0] + lo[j][0]) / 2 - b.x, 0.3, (lo[k][2] + lo[j][2]) / 2 - b.z];
      G.quad(lo[k], lo[j], mi[j], mi[k], C.stone, d, { g: mul(C.warm, 0.45) });
      G.quad(mi[k], mi[j], hi[j], hi[k], C.stone, [d[0], 6, d[2]], { g: mul(C.warm, 0.75) });
      G.tri([b.x, b.y + 1.15, b.z], hi[k], hi[j], C.stoneD, [0, 1, 0], mul(C.warm, 0.8));
    }
  }
  // זרוע מהעמוד אל מתחת לסיפון (הסיפון נשען עליה) — כנף דקה שהולכת ונעשית צרה
  {
    const s = 1326.2, f = at(s), W = (o, y, t) => [f.x + f.nx * o + f.tx * t, y, f.z + f.nz * o + f.tz * t];
    const sec = [[14.6, f.y - 3.1, f.y - 0.62, 1.15], [9.2, f.y - 2.1, f.y - 0.62, 0.9], [3, f.y - 1.75, f.y - 1.1, 0.7], [-3.4, f.y - 1.45, f.y - 1.05, 0.5]];
    for (let i = 0; i + 1 < sec.length; i++) {
      const [o0, l0, h0, t0] = sec[i], [o1, l1, h1, t1] = sec[i + 1], g = mul(C.warm, 0.5 - i * 0.12), g1 = mul(C.warm, 0.38 - i * 0.12);
      for (const sg of [-1, 1]) G.quad(W(o0, l0, t0 * sg), W(o0, h0, t0 * sg), W(o1, h1, t1 * sg), W(o1, l1, t1 * sg), C.white, [f.tx * sg, 0, f.tz * sg], { g: [g, mul(g, 0.5), mul(g1, 0.5), g1] });
      G.quad(W(o0, l0, -t0), W(o0, l0, t0), W(o1, l1, t1), W(o1, l1, -t1), C.white2, [0, -1, 0], { g: [g, g, g1, g1] });
      G.quad(W(o0, h0, -t0), W(o0, h0, t0), W(o1, h1, t1), W(o1, h1, -t1), C.white2, [0, 1, 0]);
    }
  }
  // ---------- מדרגות אל הרחבה: פודסט ליד המעבר ומהלך אחד משופע ----------
  {
    const T = P.stair, A = (s, o, y) => { const f = at(s); return [f.x + f.nx * o, y, f.z + f.nz * o]; }, yT = T.top.y, yE = T.end.y;
    const o0 = T.o - T.hw - 0.12, o1 = T.o + T.hw;
    const g = mul(C.warm, 0.25);
    const slab = (sa, sb, ya, yb) => {
      const d = at((sa + sb) / 2);
      G.quad(A(sa, o0, ya), A(sa, o1, ya), A(sb, o1, yb), A(sb, o0, yb), C.stone, [0, 1, 0], { g });
      G.quad(A(sa, o0, ya - 0.34), A(sa, o1, ya - 0.34), A(sb, o1, yb - 0.34), A(sb, o0, yb - 0.34), C.shade, [0, -1, 0]);
      for (const [o, q] of [[o0, -1], [o1, 1]]) G.quad(A(sa, o, ya - 0.34), A(sa, o, ya + 0.14), A(sb, o, yb + 0.14), A(sb, o, yb - 0.34), C.white, [d.nx * q, 0, d.nz * q], { g: mul(C.warm, 0.18) });
    };
    slab(T.s0, T.s1, yT, yT); slab(T.s1, T.sE, yT, yE);
    { // החלק הנמוך — אטום
      const sm2 = stairSolid(T), ym = yE + 2.7, gl = yE - 0.6, d = at(sm2);
      for (const [o, q] of [[o0, -1], [o1, 1]]) G.quad(A(sm2, o, ym - 0.3), A(T.sE, o, yE - 0.3), A(T.sE, o, gl), A(sm2, o, gl), C.white2, [d.nx * q, 0, d.nz * q], { g: mul(C.warm, 0.12) });
      G.quad(A(sm2, o0, ym - 0.3), A(sm2, o1, ym - 0.3), A(sm2, o1, gl), A(sm2, o0, gl), C.white2, [d.tx, 0, d.tz], { g: mul(C.warm, 0.12) });
    }
    const f = at(T.s0); G.quad(A(T.s0, o0, yT - 0.34), A(T.s0, o1, yT - 0.34), A(T.s0, o1, yT + 0.14), A(T.s0, o0, yT + 0.14), C.white, [f.tx, 0, f.tz]);
    const c = at(T.s1 + 1.2, T.o), gy = heightAt(c.x, c.z);
    G.rod([c.x, gy - 0.4, c.z], [c.x, yT - 0.3, c.z], 0.2, 0.15, 6, C.white, { g: mul(C.warm, 0.3) });
  }
  // ---------- עמודי הקטנרי של הגשר: לבנים ודקים, בשפה המערבית (באותן נקודות כמו בקו כולו) ----------
  for (let s = 10; s < K.s1; s += 48) {
    if (s < K.s0 + 1) continue;
    const f = at(s), b = [f.x - f.nx * 4.62, f.y + 0.3, f.z - f.nz * 4.62], t = [f.x - f.nx * 4.4, f.y + 7.1, f.z - f.nz * 4.4], e = [f.x + f.nx * 2.7, f.y + 6.62, f.z + f.nz * 2.7];
    G.rod(b, t, 0.15, 0.085, 5, C.white, { g: mul(C.cool, 0.2) });
    G.rod([t[0], t[1] - 0.35, t[2]], e, 0.075, 0.045, 4, C.white);
  }
  return G;
}
const Z = [0, 0, 0];
// קטע רמפה נמוך (פחות מ-2.6 מ' מעל הקרקע) — אטום עד הקרקע: לא עוברים מתחתיו, ולא "קופצים" ממנו אל הסיפון
export const lowAt = (a, b) => a.y - a.g < 2.6 || b.y - b.g < 2.6;
// המדרגות: ה-s שממנו ולמטה הן אטומות
export const stairSolid = (T) => T.s1 + (T.sE - T.s1) * Math.max(0, Math.min(1, (T.top.y - T.end.y - 2.7) / (T.top.y - T.end.y)));

export function buildLines(P) {
  const L = new Lines(), at = P.at, w = P.walk, K = P.C, HW = K.walkHW + 0.08;
  // המיתרים: לבן-קרח; בלילה — חזקים ליד הסיפון (זרקור מלמטה) וליד העמוד
  const col = [0.93, 0.95, 0.97];
  for (const c of P.stays) {
    const m = mix3(c.a, c.b, 0.42), gA = mul(C.ice, 1.25), gM = mul(C.cool, 0.62), gB = mul(C.ice, 0.95);
    L.line(c.a, m, 0.075, col, gA, gM, 2);
    L.line(m, c.b, 0.075, col, gM, gB, 2);
  }
  // מאחזי יד לאורך המעבר (שני הצדדים), עם לד חם מתחתיהם
  const fr = frames(w), st = P.stair;
  for (let i = 0; i + 1 < w.length; i++) {
    const a = fr[i], b = fr[i + 1];
    for (const sg of [-1, 1]) {
      const h = a.deck && b.deck && sg < 0 ? 1.45 : 1.08;
      const A = [a.x + a.nx * HW * sg, a.y + h, a.z + a.nz * HW * sg], B = [b.x + b.nx * HW * sg, b.y + h, b.z + b.nz * HW * sg];
      L.line(A, B, 0.032, C.steel, mul(C.warm, 0.95));
    }
  }
  // פס לד קר לאורך השפה המערבית של הסיפון — הקו שרואים מכביש הטבעת ובהשתקפות
  for (let s = K.s0; s < K.s1 - 0.1; s += (K.s1 - K.s0) / 26) {
    const a = at(s), b = at(s + (K.s1 - K.s0) / 26), o = -4.84;
    L.line([a.x + a.nx * o, a.y - 0.02, a.z + a.nz * o], [b.x + b.nx * o, b.y - 0.02, b.z + b.nz * o], 0.05, C.white, mul(C.cool, 1.9));
  }
  // מאחזי המדרגות
  for (const o of [st.o - st.hw - 0.06, st.o + st.hw - 0.06]) {
    const p = (s, y) => { const f = at(s); return [f.x + f.nx * o, y, f.z + f.nz * o]; };
    L.line(p(st.s1, st.top.y + 1.05), p(st.sE, st.end.y + 1.05), 0.032, C.steel, mul(C.warm, 0.8));
    if (o > st.o) L.line(p(st.s0, st.top.y + 1.05), p(st.s1, st.top.y + 1.05), 0.032, C.steel, mul(C.warm, 0.8));
  }
  return L;
}
export function frames(w) {
  const n = w.length;
  return w.map((p, i) => { const a = w[Math.max(0, i - 1)], b = w[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: p[0], y: p[2], z: p[1], nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l, deck: p[3] }; });
}
