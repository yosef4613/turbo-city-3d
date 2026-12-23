// המבצר מרחוק (r4-fortress): הצוק, המדרון עם שביל הנחש ופני הרמה — רשת אחת; וצללית פשוטה של המבנים — רשת שנייה, שמוחלפת
// במבנים המלאים (near.js) כשמתקרבים. שתי קריאות ציור לכל המבצר מרחוק. הצוק עצמו זהה מרחוק ומקרוב (אין "קפיצה").
import * as THREE from 'three';
import { Geo, col, hash1 } from '../geo.js';
import { K } from '../materials.js';
import { Mesher, OUT } from '../mesher.js';
import { FORT, fortFrame, RIM, PATH, legH, groundAt, WALL, TOWERS, HT, PALACE, KEEP, GATE, STORES, CISTERN } from '../../../shared/fortress.js';

export const RC = {
  r1: col('#D9AE78'), r2: col('#C08F5C'), r3: col('#E6C697'), r4: col('#A97B50'), top: col('#D9AE74'), path: col('#D6B07A'), wall: col('#E8B878'), wallL: col('#F5D8A4'), wallD: col('#BE8E58'),
};
const Y0 = FORT.top, H = (i, k = 0) => hash1(i * 7919 + k * 104729 + 13);
const FLOOD = 0.62;

// גוון הסלע: משתנה לאט לאורך הצוק ולגובה (בלי קפיצות בין פאות)
export const tone = (a, y, b) => { const s = Math.sin(a * 0.11 + b * 0.07) + Math.sin(b * 0.13 - a * 0.05 + y * 0.09) * 0.8, t = Math.sin(a * 0.05 - b * 0.09 + y * 0.21); return [0.95 + s * 0.045, 0.93 + s * 0.06, 0.90 + s * 0.075 - t * 0.05]; };
// נקודות השפה בצפיפות אחידה, עם נורמל החוצה
function rimPoints(step) {
  const out = [], n = RIM.length;
  for (let i = 0; i < n; i++) {
    const p = RIM[i], q = RIM[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.max(1, Math.round(l / step));
    for (let j = 0; j < k; j++) { const t = j / k; out.push({ a: p[0] + (q[0] - p[0]) * t, b: p[1] + (q[1] - p[1]) * t, na: (q[1] - p[1]) / l, nb: -(q[0] - p[0]) / l }); }
  }
  const N = out.length; // נורמל חלק
  return out.map((o, i) => { const u = out[(i + N - 1) % N], v = out[(i + 1) % N], a = u.na + o.na * 2 + v.na, b = u.nb + o.nb * 2 + v.nb, l = Math.hypot(a, b) || 1; return { ...o, na: a / l, nb: b / l }; });
}

export function buildRock() {
  const g = new Geo(16384), m = new Mesher(fortFrame, g);
  m.set({ mode: OUT, kind: K.ROCK, pat: 0 });
  // ---- הצוק: טבעות עומק עם מדפים, בליטות וחריצים אנכיים ----
  const P = rimPoints(4.4), N = P.length;
  const D = [0, 2.2, 6.5, 12.2, 13.4, 19, 25.5, 27, 34, 43, 56], O = [0.35, 1.0, 1.4, 2.1, 4.9, 5.0, 6.0, 9.4, 10.4, 13.2, 19];
  const ribs = P.map((_, i) => (H(i >> 1, 5) - 0.5) * 2.4 + (H(i, 6) - 0.5) * 1.5);
  const V = P.map((p, i) => D.map((d, k) => {
    const j = k ? (H(i, k) - 0.5) * 1.5 : 0, pal = p.a > 52 && Math.abs(p.b) < 19 && d < 17, o = pal ? 0.3 : O[k] + (k > 0 ? ribs[i] * Math.min(1, d / 6) * 0.8 : 0) + j; // (מאחורי מדרגות הארמון — קיר ישר)
    const a = p.a + p.na * o, b = p.b + p.nb * o, gr = groundAt(a, b) - 1.2;
    return { p: [a, Math.max(gr, Y0 + (k === 0 ? 0.02 : -d + (H(i, k + 40) - 0.5) * 1.1)), b], gr };
  }));
  for (let i = 0; i < N; i++) for (let k = 0; k + 1 < D.length; k++) {
    const A = V[i][k], B = V[(i + 1) % N][k], C = V[(i + 1) % N][k + 1], E = V[i][k + 1];
    if (A.p[1] <= A.gr + 0.01 && B.p[1] <= B.gr + 0.01) continue;
    const ledge = k === 3 || k === 6, c = ledge ? RC.r3 : RC.r1;
    const lit = (a, y) => FLOOD * Math.exp(-Math.max(0, y - (Y0 - 46)) / 17) + 0.06;
    m.quad(A.p, B.p, C.p, E.p, c, { out: [P[i].na, ledge ? 1 : 0.15, P[i].nb], light: lit, u0: i * 4.4, shade: tone });
  }
  // ---- המדרון של שביל הנחש: רצועות לפי הקטעים; השביל בהיר, ביניהן קיר תומך סלעי ----
  const T = PATH, w = T.w, tn = T.turn, n = T.legs.length;
  const as = [T.a1 - tn]; for (let a = T.a1; a <= T.a0 + 0.01; a += (T.a0 - T.a1) / 9) as.push(a); as.push(T.a0 + tn);
  const hh = (k, a) => legH(k, a);
  const bend = (k, a) => (H(Math.round(a), k) - 0.5) * 0.7, midH = (k, a) => { const u = hh(k, a) + 0.02, v = hh(k + 1, a) - 0.02; return u + (v - u) * 0.55; };
  for (let k = 0; k < n; k++) {
    const b = T.legs[k].b, f = (a) => hh(k, a) + 0.02;
    // השביל עצמו (ברחבת הפנייה — עד הקטע הבא)
    for (let i = 0; i + 1 < as.length; i++) { const a0 = as[i], a1 = as[i + 1]; m.quad([a0, f(a0), b - w], [a1, f(a1), b - w], [a1, f(a1), b + w], [a0, f(a0), b + w], RC.path, { out: [0, 1, 0], pat: 1, light: 0.32 }); }
    if (k + 1 < n) {
      const f2 = (a) => hh(k + 1, a) - 0.02, b2 = b + T.step;
      const s = Math.sign(T.legs[k].a1 - T.legs[k].a0), e = T.legs[k].a1;
      m.quad([e, f(e), b + w], [e + s * tn, f(e), b + w], [e + s * tn, f(e), b2 - w], [e, f(e), b2 - w], RC.path, { out: [0, 1, 0], pat: 1, light: 0.32 });
      const mid = (a) => midH(k, a), wob = (a) => bend(k, a);
      const inTurn = (i) => (s > 0 ? i === as.length - 2 : i === 0);
      for (let i = 0; i + 1 < as.length; i++) {
        if (inTurn(i)) continue;
        const a0 = as[i], a1 = as[i + 1], bm0 = b + w + 1.5 + wob(a0), bm1 = b + w + 1.5 + wob(a1), c = RC.r1;
        m.quad([a0, f(a0), b + w], [a1, f(a1), b + w], [a1, mid(a1), bm1], [a0, mid(a0), bm0], c, { out: [0, 0.4, -1], light: 0.3, u0: a0, shade: tone });
        m.quad([a0, mid(a0), bm0], [a1, mid(a1), bm1], [a1, f2(a1), b2 - w], [a0, f2(a0), b2 - w], RC.r1, { out: [0, 0.4, -1], light: 0.36, u0: a0, shade: tone });
      }
    }
  }
  // צדי המדרון: יורדים בתלילות אל הקרקע
  const side = (sg) => {
    const e = sg > 0 ? T.a0 + tn : T.a1 - tn, bs = []; for (let k = 0; k < n; k++) { bs.push([T.legs[k].b - w, hh(k, e)], [T.legs[k].b + w, hh(k, e)]); if (k + 1 < n && Math.abs(hh(k, e) - hh(k + 1, e)) > 0.3) bs.push([T.legs[k].b + w + 1.5 + bend(k, e), midH(k, e)]); }
    bs.push([sg > 0 ? -20 : -36, Y0 - (sg > 0 ? 6 : 1)]);
    const lv = [0, 0.3, 0.65, 1], ov = [0, 0.32, 0.55, 1];
    const pt = (j, q) => { const [b, y] = bs[j], a1 = e + sg * (2 + (y - groundAt(e, b)) * 0.52), gy = groundAt(a1, b) - 1.5, jt = q && q < 3 ? (H(j, q + (sg > 0 ? 20 : 30)) - 0.5) * 2.2 : 0; return [e + (a1 - e) * ov[q] + jt * sg, y + 0.02 + (gy - y) * lv[q], b]; };
    for (let j = 0; j + 1 < bs.length; j++) for (let q = 0; q < 3; q++) m.quad(pt(j, q), pt(j + 1, q), pt(j + 1, q + 1), pt(j, q + 1), RC.r1, { shade: tone, out: [sg, 0.5, 0], light: (a, y) => FLOOD * Math.exp(-Math.max(0, y - 165) / 16) + 0.05, u0: j * 4 });
  };
  side(1); side(-1);
  for (const sg of [1, -1]) { const e = sg > 0 ? T.a0 + tn : T.a1 - tn, b = T.legs[0].b - w, y = hh(0, e) + 0.02, a1 = e + sg * (2 + (y - groundAt(e, b)) * 0.52); m.tri([e, y, b], [a1, groundAt(a1, b) - 1.5, b], [e, groundAt(e, b) - 1.5, b], RC.r1, { out: [0, 0, -1], shade: tone }); }
  // פני המדרון מתחת לקטע הראשון ומילוי בין הקטע האחרון לצוק
  { const l = T.legs[0]; for (let i = 0; i + 1 < as.length; i++) { const a0 = as[i], a1 = as[i + 1], e = (a) => [a, groundAt(a, l.b - w - 3) - 0.6, l.b - w - 3]; m.quad([a0, hh(0, a0) + 0.02, l.b - w], [a1, hh(0, a1) + 0.02, l.b - w], e(a1), e(a0), RC.r1, { out: [0, 1, -1], light: 0.2, u0: a0 }); } }
  { const l = T.legs[n - 1]; for (let i = 0; i + 1 < as.length; i++) { const a0 = as[i], a1 = as[i + 1], y = (a) => hh(n - 1, a), r = (a) => (a < 20 ? -38.4 : -38.4 + (a - 20) * 0.42); m.quad([a0, y(a0), l.b + w], [a1, y(a1), l.b + w], [a1, y(a1) + (a1 > 22 ? 1.5 : 0), r(a1)], [a0, y(a0) + (a0 > 22 ? 1.5 : 0), r(a0)], RC.r1, { out: [0, 1, 0], pat: 1, light: 0.2 }); } }
  // ---- פני הרמה, עם פתחי הבור ----
  const C = CISTERN, st = C.stair, hole = (a0, b0, a1, b1) => [[a0, b0], [a0, b1], [a1, b1], [a1, b0]].map((p) => new THREE.Vector2(p[0], p[1]));
  const holes = [hole(C.open[0], st.b - st.w, C.open[1], st.b + st.w), ...C.shafts.map(([a, b]) => hole(a - C.shaftR, b - C.shaftR, a + C.shaftR, b + C.shaftR))];
  const cont = P.map((p) => new THREE.Vector2(p.a + p.na * 0.35, p.b + p.nb * 0.35)), all = [cont, ...holes].flat();
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(cont, holes)) m.tri([all[i].x, Y0, all[i].y], [all[j].x, Y0, all[j].y], [all[k].x, Y0, all[k].y], RC.top, { out: [0, 1, 0], pat: 1, light: 0.1 });
  return g;
}

// צללית המבנים: החומה, המגדלים, מדרגות הארמון ותמיכותיו
export function buildSimple() {
  const g = new Geo(4096), m = new Mesher(fortFrame, g), Y = Y0;
  m.set({ mode: OUT, kind: K.ASHLAR, pat: 0, light: 0.55 });
  const bx = (a0, b0, a1, b1, y0, y1, c = RC.wall, o) => m.box(a0, y0, b0, a1, y1, b1, c, { tc: RC.wallL, ...o });
  for (const s of WALL) m.slab(s.p[0], s.p[1], s.q[0], s.q[1], 0.5, Y - 0.5, Y + s.h, RC.wall, { tc: RC.wallL, noEnds: true });
  for (const [a, b] of TOWERS) bx(a - HT, b - HT, a + HT, b + HT, Y - 1, Y + 6);
  for (const s of [-1, 1]) { const c = GATE.a + s * (GATE.w / 2 + 2.2); bx(c - 2.2, GATE.b, c + 2.2, GATE.b + 6.4, Y - 2, Y + 6.2); }
  bx(GATE.a - GATE.w / 2, GATE.b, GATE.a + GATE.w / 2, GATE.b + 6.4, Y + 3.5, Y + 5.2);
  bx(KEEP.a - KEEP.h, KEEP.b - KEEP.h, KEEP.a + KEEP.h, KEEP.b + KEEP.h, Y, Y + KEEP.top + 0.9);
  const S = STORES; for (const [b0, b1] of [[S.b0, S.bm0], [S.bm1, S.b1]]) for (let i = 0; i <= S.n; i += 1) { const a = S.a0 + (i * (S.a1 - S.a0)) / S.n; m.slab(a, b0, a, b1, 0.45, Y, Y + 2.4, RC.wall, { tc: RC.wallL }); }
  const q = PALACE; bx(34, -12, 48, 12, Y, Y + 4.4, RC.wallL);
  supports(m, false);
  void q;
  return g;
}
// גופי התמיכה של מדרגות הארמון (משותף לשתי הרמות): קירות גבוהים שיורדים אל הסלע, עם אומנות
export function supports(m, fine) {
  const q = PALACE, lo = q.low, mi = q.mid, o = { light: (a, y) => 0.75 * Math.exp(-Math.max(0, y - 164) / 20) + 0.1, tess: fine ? 5 : 9, skip: 'aY', pat: 0 };
  m.box(56, Y0 - 22, 11.4, 66.2, Y0, 15.1, RC.wall, { ...o, tess: 7 });
  m.box(61, mi.y - 34, -14.5, 87.2, mi.y, 9.6, RC.wall, o);
  m.box(84, lo.y - 30, -10.1, 104.1, lo.y, 13.1, RC.wall, o);
  const bt = (a0, b0, a1, b1, y, d) => m.box(a0, y - d, b0, a1, y - 1.4, b1, RC.wallL, { light: o.light, tess: 9, tc: RC.wallL });
  for (const b of [-9.6, -2.2, 5.2, 12.2]) bt(104, b - 0.8, 105.3, b + 0.8, lo.y, 28);
  for (const a of [89, 96, 103]) { bt(a - 0.8, 13, a + 0.8, 14.2, lo.y, 28); bt(a - 0.8, -11.2, a + 0.8, -10, lo.y, 28); }
  for (const a of [69, 76, 83]) { bt(a - 0.8, 9.5, a + 0.8, 10.7, mi.y, 32); bt(a - 0.8, -15.6, a + 0.8, -14.4, mi.y, 32); }
  if (fine) { // קשתות עיוורות בפני התמיכות
    const ar = (a, m0, w, y, h) => { m.arch('b', a, m0 - w / 2 - 0.4, m0 + w / 2 + 0.4, y - h - 3, y, m0, w, y - w / 2 - 0.6, 1, RC.wallL, { depth: 0.7, jamb: RC.wallD, sill: y - h, light: 0.6, seg: 8 }); m.wall(a - 0.68, m0 - w / 2, a - 0.68, m0 + w / 2, y - h, y - 0.6, RC.wallD, { out: [1, 0, 0], light: 0.35, pat: 1 }); };
    for (const b of [-5.9, 1.5, 8.7]) ar(104.85, b, 4.6, lo.y - 1.6, 13); for (const b of [-10.5, -2.6, 5.4]) ar(87.95, b, 5, mi.y - 1.4, 9.2);
  }
  m.box(103.9, lo.y - 1.4, -10.4, 104.6, lo.y, 13.4, RC.wallL, { light: 0.4 }); m.box(86.9, mi.y - 1.2, -14.8, 87.5, mi.y, 9.9, RC.wallL, { light: 0.4 });
}
