// אי הדקל — "מלון הדקל" (באמצע הטבעת), "מרינת הדקל" (בצד המזרחי של הגזע) ושער הכניסה (r4-island).
// לכל מקום: הגרסה הקרובה (resortJobs → near.js, מחוללים עם yield), צללית קצרה (…Far → far.js) והתנגשויות (resortColliders → index.js).
// הסירות והיאכטות כאן קשורות למזחים (סטטיות). העצים והפנסים של המקומות — בעולם עצמו (shared/palm.js, palmPlaces), עם שלוליות האור הרגילות.
import * as THREE from 'three';
import { col, mixCol, rngOf, Geo } from '../geo.js';
import { K } from '../materials.js';
import { T as SHOP } from '../street/types.js';
import { PALM, PALM_DISCS } from '../../../shared/palm.js';
import { addMooring, addPier } from '../../../shared/moorings.js'; // r6-moored
import { frame, face, face3, fbox, fbeam, lathe, flat, rect, lit, LAMPP, UP, DOWN, colAt, colLine, bench, signCell } from './light.js';

const Y = PALM.Y;
const ROSE = col('#FAC7A4'), ROSE2 = col('#E0A07C'), CREAM = col('#FCE6C8'), TURQ = col('#1FA39B'), TURQ_D = col('#137A78'), GOLD = col('#D9A441'), WARM = col('#FFD9A0'), GLASSC = col('#BFE4E2');
const POOL = col('#27BFD0'), POOL2 = col('#7BE3E6'), WHITE = col('#F7F8F6'), NAVY = col('#1D3E66'), WOOD = col('#B98A58'), WOOD2 = col('#8F6538'), IRON = col('#2C4650'), BRONZE = col('#5E4322');
const PV = [K.PAVERS, 0, 3, 0], GLOWW = lit(5), DARKG = col('#2F2A24');
const RAD = Math.PI / 180;

// =====================================================================  המלון
// u — החוצה אל הים הפתוח, v — מזרחה. סהר שפתוח אל הכביש והלגונה: שני אגפים מדורגים, וביניהם הקשת הגדולה
const H0 = PALM_DISCS[2];
export const HF = frame(H0.s, H0.l, 1, 0);
const RI = 21.5, RO = 33.5, FL = 3.4;
const TIERS = [[20, 36, 12], [36, 52, 9], [52, 68, 6], [68, 83, 4]]; // [זווית, זווית, קומות]
const topOf = (n) => Y + 0.5 + n * FL;
const AR = { u0: 19.8, u1: 32.2, hw: 10.8, w: 6.7, spring: 16, rise: 15, top: 44 }; // הקשת
const LOB = { u0: 23.4, u1: 31.6, h: 5.4 }; // אולם הכניסה, בין רגלי הקשת
/** הכניסות (הפנים: city/rooms/palmhotel*.js): הראשית בין רגלי הקשת, והבריכה — בקצה האגף שמול הבריכה. נקודת הקיר (wx, wz), הכיוון החוצה, ואיפה עומדים מולה */
const doorAt = (u, v, du, dv) => { const w = HF.P(u, v), q = HF.P(u + du, v + dv), L = Math.hypot(q[0] - w[0], q[1] - w[1]), nx = (q[0] - w[0]) / L, nz = (q[1] - w[1]) / L; return { wx: w[0], wz: w[1], nx, nz, x: w[0] + nx * 2, z: w[1] + nz * 2, heading: (Math.atan2(-nx, nz) + Math.PI * 2) % (Math.PI * 2) }; };
const END = 83 * RAD, PDR = 28.95 / Math.sin(END);
export const HOTEL_DOORS = { main: doorAt(LOB.u0, 0, -1, 0), pool: doorAt(PDR * Math.cos(END), PDR * Math.sin(END), -Math.sin(END), Math.cos(END)) };
/** הסף של הדלת הראשית בפורמט של walkDoor (at, out, halfW, y) */
export const HOTEL_DOOR = (() => { const d = HOTEL_DOORS.main; return { id: 'palm-hotel', name: 'מלון הדקל', at: [d.wx + d.nx * 0.8, d.wz + d.nz * 0.8], out: [d.nx, d.nz], halfW: 1.5, y: Y + 0.05 }; })();
const q3 = (p, y) => [p[0], y, p[1]];
const dirOf = (F, u, v) => { const o = F.P(0, 0), p = F.P(u, v); return [p[0] - o[0], 0, p[1] - o[1]]; };
const pol = (r, deg) => [r * Math.cos(deg * RAD), r * Math.sin(deg * RAD)];
// פינות של פרוסה: פנים-התחלה, פנים-סוף, חוץ-סוף, חוץ-התחלה (מקומי [u,v])
const wedge = (sd, a, b, ri = RI, ro = RO) => [pol(ri, a * sd), pol(ri, b * sd), pol(ro, b * sd), pol(ro, a * sd)];
const scaleP = (P, k) => { const cu = P.reduce((s, p) => s + p[0], 0) / P.length, cv = P.reduce((s, p) => s + p[1], 0) / P.length; return P.map((p) => [cu + (p[0] - cu) * k, cv + (p[1] - cv) * k]); };
/** מנסרה ממצולע מקומי קמור: קירות (sides — אילו), ומכסה; P1 — המצולע העליון (גג משופע) */
function prism(g, F, P, y0, y1, cl, par, { top = true, topCol = null, topPar = null, bay = 0, sides = null, P1 = P, v0 = 0 } = {}) {
  const n = P.length, cu = P.reduce((s, p) => s + p[0], 0) / n, cv = P.reduce((s, p) => s + p[1], 0) / n;
  for (let i = 0; i < n; i++) {
    if (sides && !sides.includes(i)) continue;
    const a = P[i], b = P[(i + 1) % n], c = P1[(i + 1) % n], d = P1[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = bay ? Math.max(1, Math.round(L / bay)) : L;
    const h = dirOf(F, (a[0] + b[0]) / 2 - cu, (a[1] + b[1]) / 2 - cv); h[1] = P1 === P ? 0 : 0.3;
    face(g, q3(F.P(...a), y0), q3(F.P(...b), y0), q3(F.P(...c), y1), q3(F.P(...d), y1), h, cl, par, [[0, v0], [m, v0], [m, v0 + y1 - y0], [0, v0 + y1 - y0]]);
  }
  if (top) flat(g, P1.map((p) => F.P(...p)), y1, topCol || cl, topPar || par);
}
// זרע לחזיתות זכוכית שדולקות בלילה: אותו גיבוב כמו בשיידר (h31 ב-materials.js) — ok(הערך) לכל המפרצים 0..n-1
const h31 = (x, y, z) => { const f = (v) => v - Math.floor(v); let a = f(x * 0.1031), b = f(y * 0.103), c = f(z * 0.0973); const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return f((a + b) * c); };
const litSeed = (from, n, off, ok) => { for (let s = from; s < from + 4000; s++) { let k = 0; while (k < n && ok(h31(s, k + off, 0))) k++; if (k === n) return s; } return from; };
const SHOPLIT = (from, n) => litSeed(from, n, 0, (r) => r > 0.52 && r < 0.95), WALLLIT = litSeed(80, 3, 19, (r) => r > 0.02 && r < 0.09);
const archPts = (n = 9) => { const A = 62 * RAD, o = []; for (let i = 0; i <= n; i++) { const a = (i / n) * A; o.push([AR.w * (Math.cos(a) - Math.cos(A)) / (1 - Math.cos(A)), Y + AR.spring + (AR.rise * Math.sin(a)) / Math.sin(A)]); } return o; };

function* buildHotel(g) {
  const F = HF;
  for (const sd of [1, -1]) {
    for (let k = 0; k < TIERS.length; k++) {
      const [a, b, n] = TIERS[k], P = wedge(sd, a, b), t = topOf(n), nx = k + 1 < TIERS.length ? TIERS[k + 1][2] : 0;
      const seed = 60 + k * 7 + (sd > 0 ? 0 : 3), VL = [K.VILLA, seed, FL, 0];
      prism(g, F, P, Y - 0.4, Y + 0.5, ROSE2, lit(0.35), { top: false });
      prism(g, F, P, Y + 0.5, t, ROSE, VL, { top: false, bay: 3.6, sides: [0, 2] });
      // הצד שנחשף מעל הפרוסה הנמוכה שלידה — גם בו חלונות
      prism(g, F, P, Y + 0.5 + nx * FL, t, ROSE, VL, { top: false, bay: 3.9, sides: [1], v0: nx * FL });
      const C = scaleP(P, 1.07);
      prism(g, F, C, t - 0.05, t + 0.55, CREAM, lit(0.6));
      prism(g, F, scaleP(P, 1.045), t - 0.3, t - 0.05, WARM, LAMPP, { top: false });
      prism(g, F, scaleP(P, 0.97), t + 0.55, t + 3.2, TURQ, lit(0.75), { P1: scaleP(P, 0.6), topCol: TURQ_D });
      { const c = scaleP(P, 0)[0]; lathe(g, F, c[0], c[1], [{ r: 0.35, y: t + 3.2, c: GOLD, p: lit(0.8) }, { r: 0.5, y: t + 3.8 }, { r: 0.05, y: t + 5.6 }], { n: 5 }); }
      yield;
      // מרפסות בשתי החזיתות, וצלעות אנכיות ביניהן
      for (const [i, j, r] of [[0, 1, -1], [3, 2, 1]]) {
        const A = P[i], B = P[j], mx = (A[0] + B[0]) / 2, mv = (A[1] + B[1]) / 2, ml = Math.hypot(mx, mv), nu = (mx / ml) * r, nv = (mv / ml) * r, dep = 1.55;
        const at = (t0, d) => [A[0] + (B[0] - A[0]) * t0 + nu * d, A[1] + (B[1] - A[1]) * t0 + nv * d], hint = dirOf(F, nu, nv);
        for (let f = 1; f < n; f++) {
          const y = Y + 0.5 + f * FL, S = [at(0.03, 0), at(0.97, 0), at(0.97, dep), at(0.03, dep)].map((p) => F.P(...p));
          flat(g, S, y + 0.02, CREAM, lit(0.3));
          face(g, q3(S[0], y - 0.22), q3(S[1], y - 0.22), q3(S[2], y - 0.22), q3(S[3], y - 0.22), DOWN, CREAM, lit(0.75));
          face(g, q3(S[3], y - 0.22), q3(S[2], y - 0.22), q3(S[2], y + 0.02), q3(S[3], y + 0.02), hint, CREAM, lit(0.55));
          const [r0, r1] = [at(0.03, dep - 0.05), at(0.97, dep - 0.05)].map((p) => F.P(...p));
          for (const z of [1, -1]) face(g, q3(r0, y), q3(r1, y), q3(r1, y + 0.95), q3(r0, y + 0.95), [hint[0] * z, 0, hint[2] * z], GLASSC, lit(0.3));
        }
        const m = 3;
        for (let e = 0; e <= m; e++) {
          const c = at(0.015 + (0.97 * e) / m, dep * 0.5), big = e === 0 || e === m, p = F.P(...c), y0 = Y + (r < 0 ? 4.4 : 0);
          g.box(p[0], y0, p[1], dep + 0.25, big ? 0.55 : 0.2, t - y0 - 0.3, Math.atan2(hint[2], hint[0]), big ? ROSE : ROSE2, lit(big ? 0.45 : 0.35), { noTop: true });
        }
        yield;
      }
      // (סוג החלון: מלון; שבר הזרע = רוחב המפרץ/16, כמו בחנויות — street/shader.js)
      // קומת הקרקע: ויטרינה מוארת לכל אורך החזית הפנימית, וסככה עם עמודים
      { const Q = wedge(sd, a, b, RI - 0.12, RO), aa = F.P(...Q[0]), bb = F.P(...Q[1]), h = dirOf(F, -Math.cos((a + b) * 0.5 * RAD), -Math.sin((a + b) * 0.5 * RAD) * sd);
        face(g, q3(aa, Y + 0.3), q3(bb, Y + 0.3), q3(bb, Y + 3.7), q3(aa, Y + 3.7), h, col('#D8C9A8'), [K.STORE, SHOPLIT(seed * 40, 2) + Math.min(7.5, Math.hypot(bb[0] - aa[0], bb[1] - aa[1]) / 2) / 16, 3.7, 2 * SHOP.HOTEL], [[0, 0.3], [2, 0.3], [2, 3.7], [0, 3.7]]);
        const cp = wedge(sd, a, b, RI - 3.4, RI);
        prism(g, F, cp, Y + 4.0, Y + 4.4, TURQ, lit(0.6), { topCol: TURQ });
        face(g, ...cp.map((p) => q3(F.P(...p), Y + 4.0)), DOWN, col('#FFE9C4'), lit(1.5));
        for (const e of [a + 1.5, (a + b) / 2]) { const c = pol(RI - 3.1, e * sd); lathe(g, F, c[0], c[1], [{ r: 0.34, y: Y, c: CREAM, p: lit(0.6) }, { r: 0.24, y: Y + 0.5 }, { r: 0.24, y: Y + 4.0 }], { n: 6 }); } }
      yield;
    }
  }
  yield* arch(g, F);
  yield* lobby(g, F);
}
function* arch(g, F) {
  const pts = archPts(), yT = Y + AR.top, NP = lit(0.42);
  // חזית ועורף: שני עמודים, וכל השטח שמעל עקומת הקשת
  for (const [u, sg] of [[AR.u0, -1], [AR.u1, 1]]) {
    const h = dirOf(F, sg, 0), Q = (v, y) => q3(F.P(u, v), y);
    for (const e of [-1, 1]) {
      face(g, Q(e * AR.w, Y - 0.4), Q(e * AR.hw, Y - 0.4), Q(e * AR.hw, yT), Q(e * AR.w, yT), h, ROSE, NP);
      for (let i = 0; i + 1 < pts.length; i++) { const [v0, y0] = pts[i], [v1, y1] = pts[i + 1]; if (v1 < 1e-3) face3(g, Q(e * v0, y0), Q(0, y1), Q(e * v0, yT), h, ROSE, NP); if (v1 < 1e-3) face3(g, Q(0, y1), Q(0, yT), Q(e * v0, yT), h, ROSE, NP); else face(g, Q(e * v0, y0), Q(e * v1, y1), Q(e * v1, yT), Q(e * v0, yT), h, ROSE, NP); }
      // רצועת חלונות בכל עמוד
      const W = (v, y) => q3(F.P(u + sg * 0.06, v), y);
      face(g, W(e * (AR.w + 1.1), Y + 5), W(e * (AR.hw - 0.9), Y + 5), W(e * (AR.hw - 0.9), Y + 5 + FL * 10), W(e * (AR.w + 1.1), Y + 5 + FL * 10), h, CREAM, [K.VILLA, 91 + e, FL, 0], [[0, 0], [1, 0], [1, FL * 10], [0, FL * 10]]);
      // כרכוב הקשת: זהב־קרם בולט עם נורות
      let q = [e * (AR.w + 0.1), Y];
      [[AR.w + 0.1, Y + AR.spring], ...pts.slice(1).map(([v, y]) => [v + 0.1, y + 0.1])].forEach(([v, y], i) => { const p = [e * v, y]; fbeam(g, F, [u + sg * 0.25, q[0], q[1]], [u + sg * 0.25, p[0], p[1]], 0.9, CREAM, lit(0.9)); if (i && i % 2 === 0) fbox(g, F, u + sg * 0.8, p[0] * 1.02, 0.4, 0.5, p[1] - 0.1, 0.5, WARM, LAMPP, { bottom: true }); q = p; });
    }
    // הקומות שמעל הקשת
    const W = (v, y) => q3(F.P(u + sg * 0.08, v), y), yb = Y + AR.spring + AR.rise + 1.6;
    face(g, W(-6.6, yb), W(6.6, yb), W(6.6, yb + FL * 3), W(-6.6, yb + FL * 3), h, CREAM, [K.VILLA, 97, FL, 0], [[0, 0], [4, 0], [4, FL * 3], [0, FL * 3]]);
    for (let f = 0; f <= 3; f++) fbox(g, F, u + sg * 0.4, 0, 0.8, 14, yb + f * FL - 0.2, 0.3, CREAM, lit(0.7), { bottom: true });
    yield;
  }
  // פנים הקשת — זהוב, מואר; והצדדים מעל האגפים
  for (const e of [-1, 1]) {
    const S = [[AR.w, Y - 0.2], [AR.w, Y + AR.spring], ...pts.slice(1)];
    for (let i = 0; i + 1 < S.length; i++) { const [v0, y0] = S[i], [v1, y1] = S[i + 1], h = dirOf(F, 0, -e); h[1] = i ? -0.9 : 0; face(g, q3(F.P(AR.u0, e * v0), y0), q3(F.P(AR.u1, e * v0), y0), q3(F.P(AR.u1, e * v1), y1), q3(F.P(AR.u0, e * v1), y1), h, col('#EFC98E'), lit(0.85)); }
    const h = dirOf(F, 0, e), yb = topOf(12) + 0.5; face(g, q3(F.P(AR.u0, e * AR.hw), yb - 6), q3(F.P(AR.u1, e * AR.hw), yb - 6), q3(F.P(AR.u1, e * AR.hw), yT), q3(F.P(AR.u0, e * AR.hw), yT), h, ROSE, NP);
  }
  yield;
  // הכתר: כרכוב, גג טורקיז וארבעה צריחים
  const mid = (AR.u0 + AR.u1) / 2, base = (k) => [[AR.u0 - k, -AR.hw - k], [AR.u1 + k, -AR.hw - k], [AR.u1 + k, AR.hw + k], [AR.u0 - k, AR.hw + k]];
  prism(g, F, base(0.35), yT - 0.35, yT, WARM, LAMPP, { top: false });
  prism(g, F, base(0.6), yT, yT + 0.7, CREAM, lit(0.7));
  prism(g, F, base(-0.6), yT + 0.7, yT + 4.8, TURQ, lit(0.8), { P1: [[mid - 0.8, -AR.hw + 5], [mid + 0.8, -AR.hw + 5], [mid + 0.8, AR.hw - 5], [mid - 0.8, AR.hw - 5]], topCol: GOLD });
  for (const e of [-1, 1]) for (const u of [AR.u0 + 0.9, AR.u1 - 0.9]) {
    lathe(g, F, u, e * (AR.hw - 0.6), [{ r: 2.1, y: yT - 9, c: ROSE, p: lit(0.5) }, { r: 2.1, y: yT + 3.0, c: WARM, p: LAMPP }, { r: 2.1, y: yT + 3.3, c: CREAM, p: lit(0.7) }, { r: 2.5, y: yT + 3.4 }, { r: 2.5, y: yT + 3.8, c: TURQ, p: lit(0.8) }, { r: 1.5, y: yT + 6.0 }, { r: 0.25, y: yT + 8.6, c: GOLD }, { r: 0.45, y: yT + 9.0 }, { r: 0.03, y: yT + 10.8 }], { n: 8 });
    yield;
  }
}
// אולם הכניסה: ביתן זכוכית בין רגלי הקשת (מעליו רואים את הים), דלתות זכוכית כפולות וחופה על עמודי זהב
function* lobby(g, F) {
  const L = LOB, w = AR.w, yt = Y + L.h, G = [K.CURTAIN, WALLLIT, L.h, 1];
  const wall = (u, sg) => { const h = dirOf(F, sg, 0), Q = (v, y) => q3(F.P(u, v), y); for (const [a, b] of sg < 0 ? [[-w, -1.9], [1.9, w]] : [[-w, w]]) face(g, Q(a, Y), Q(b, Y), Q(b, yt), Q(a, yt), h, col('#8FC6CC'), G, [[0, 0], [Math.round((b - a) / 1.6), 0], [Math.round((b - a) / 1.6), L.h], [0, L.h]]); };
  wall(L.u0, -1); wall(L.u1, 1);
  prism(g, F, [[L.u0 - 0.7, -w], [L.u1 + 0.7, -w], [L.u1 + 0.7, w], [L.u0 - 0.7, w]], yt, yt + 0.6, CREAM, lit(0.7), { topCol: TURQ });
  yield;
  // הפתח: מסגרת זהב, חלון עליון, ומאחוריו תמונת הלובי. הכנפיים נעות — hotelLeaves
  { const u = L.u0 + 0.12, h = dirOf(F, -1, 0), Q = (v, y, d = 0) => q3(F.P(u - d, v), y), glow = col('#C99B5E');
    face(g, Q(-1.9, Y), Q(1.9, Y), Q(1.9, yt), Q(-1.9, yt), h, col('#EAD2A8'), lit(1)); // מה שרואים בפנים — lobbyView (לוח השלטים)
    for (const e of [-1, 1]) { fbox(g, F, u - 0.12, e * 1.6, 0.16, 0.1, Y, 3.0, GOLD, lit(0.6), { noTop: true }); fbox(g, F, u - 0.14, e * 1.9, 0.5, 0.34, Y, L.h, CREAM, lit(0.7), { noTop: true }); }
    fbox(g, F, u - 0.14, 0, 0.24, 3.5, Y + 2.95, 0.22, GOLD, lit(0.6), { bottom: true });
    face(g, Q(-1.6, Y + 3.25, 0.05), Q(1.6, Y + 3.25, 0.05), Q(1.6, yt - 0.2, 0.05), Q(-1.6, yt - 0.2, 0.05), h, glow, lit(1.6)); }
  // החופה, ומתחתיה שטיח ונורות
  const c0 = L.u0 - 6.4, B = [[c0, -4.9], [L.u0 - 0.2, -4.9], [L.u0 - 0.2, 4.9], [c0, 4.9]];
  prism(g, F, B, Y + 4.1, Y + 4.55, TURQ, lit(0.8), { topCol: TURQ_D }); prism(g, F, scaleP(B, 1.03), Y + 4.0, Y + 4.12, GOLD, lit(0.8), { top: false });
  face(g, ...B.map((p) => q3(F.P(...p), Y + 4.05)), DOWN, col('#FFE9C4'), lit(1.5));
  for (const e of [-1, 1]) for (const u of [c0 + 0.5, c0 + 3.4]) lathe(g, F, u, e * 4.4, [{ r: 0.42, y: Y, c: CREAM, p: lit(0.6) }, { r: 0.42, y: Y + 0.35, c: GOLD }, { r: 0.2, y: Y + 0.5 }, { r: 0.2, y: Y + 4.0 }], { n: 6 });
  flat(g, rect(F, c0 - 1.4, -1.35, L.u0 - 0.05, 1.35), Y + 0.085, col('#A8324A'), lit(0.35)); for (const e of [-1, 1]) flat(g, rect(F, c0 - 1.4, e * 1.35 - 0.08, L.u0 - 0.05, e * 1.35 + 0.08), Y + 0.09, GOLD, lit(0.5));
  yield;
}

/** שתי כנפי הזכוכית של הדלת הראשית: רשתות קטנות בחומר של העיר, מחליקות הצידה לפי open() (0..1) — רק כשקרובים */
export function hotelLeaves(mats, open) {
  const F = HF, u = LOB.u0 + 0.05, h = dirOf(F, -1, 0), o = F.P(0, 0), q = F.P(0, 1), dv = [q[0] - o[0], q[1] - o[1]], c = F.P(u, 0);
  const meshes = [-1, 1].map((e) => {
    const g = new Geo(256), Q = (v, y, d = 0) => q3(F.P(u - d, v), y);
    for (const z of [1, -1]) face(g, Q(e * 0.06, Y + 0.12), Q(e * 1.52, Y + 0.12), Q(e * 1.52, Y + 0.42), Q(e * 0.06, Y + 0.42), h.map((k) => k * z), TURQ, lit(0.7));
    for (const [a, b, y0, y1] of [[0.02, 0.1, 0.05, 2.92], [1.46, 1.54, 0.05, 2.92], [0.1, 1.46, 0.05, 0.16], [0.1, 1.46, 2.82, 2.92], [0.1, 1.46, 0.42, 0.48], [0.1, 1.46, 1.98, 2.03], [0.76, 0.8, 0.48, 1.98]]) fbox(g, F, u, e * (a + b) / 2, 0.07, b - a, Y + y0, y1 - y0, GOLD, lit(0.6), { bottom: true });
    fbox(g, F, u - 0.1, e * 0.22, 0.05, 0.05, Y + 0.85, 1.0, WHITE, lit(0.7), { bottom: true });
    const m = new THREE.Mesh(g.build(), mats.facade); m.name = 'city-island-hotel-door'; m.castShadow = m.receiveShadow = false; m.userData.tcShadowSet = true; m.visible = false; m.userData.e = e; return m;
  });
  return { meshes, frame(cp, near) { const v = near && Math.hypot(cp.x - c[0], cp.z - c[1]) < 160; for (const m of meshes) { m.visible = v; if (v) { const k = open(), s = k * k * (3 - 2 * k) * 1.5 * m.userData.e; m.position.set(dv[0] * s, 0, dv[1] * s); } } } };
}

const FOUNT = 7.4; // המזרקה (u)
const POOLB = { u0: -41.5, u1: -25, v0: 15.5, v1: 40.5, pool: [-41.35, 18.2, -30.6, 37.8] };
function* buildHotelYard(g) {
  const F = HF;
  // המזרקה: שלוש קערות וסילונים
  const wc = col('#3FC3D6'), jet = col('#EAF8FC');
  lathe(g, F, FOUNT, 0, [{ r: 5.2, y: Y, c: CREAM, p: lit(0.35) }, { r: 5.2, y: Y + 0.65 }, { r: 4.75, y: Y + 0.65 }, { r: 4.75, y: Y + 0.45, c: wc, p: lit(1.1) }, { r: 0.7, y: Y + 0.45 }], { n: 18 });
  lathe(g, F, FOUNT, 0, [{ r: 0.8, y: Y + 0.4, c: CREAM, p: lit(0.6) }, { r: 0.45, y: Y + 1.6 }, { r: 2.3, y: Y + 2.0 }, { r: 2.3, y: Y + 2.2 }, { r: 2.05, y: Y + 2.15, c: wc, p: lit(1.1) }, { r: 0.4, y: Y + 2.15, c: CREAM, p: lit(0.6) }, { r: 0.3, y: Y + 3.0 }, { r: 1.1, y: Y + 3.3 }, { r: 1.1, y: Y + 3.45, c: wc, p: lit(1.1) }, { r: 0.2, y: Y + 3.45, c: jet }, { r: 0.1, y: Y + 4.0 }, { r: 0, y: Y + 4.4 }], { n: 10 });
  for (let k = 0; k < 10; k++) { // סילונים בקשת פנימה
    const a = (k / 10) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); let q = null;
    for (let j = 0; j <= 3; j++) { const t = j / 3, r = 4.4 - 2.6 * t, p = [FOUNT + c * r, s * r, Y + 0.5 + 6.4 * t * (1 - t) + 1.6 * t]; if (q) fbeam(g, F, q, p, 0.1 + 0.05 * t, jet, lit(0.9)); q = p; }
  }
  yield;
  // ערוגות, גדרות חיות וספסלים בצדי הרחבה
  const hedge = col('#4F8B3E'), flower = [col('#E8567A'), col('#F2B23A'), col('#F7F2EE')];
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const c = pol(15.6, sd * (40 + i * 14)); lathe(g, F, c[0], c[1], [{ r: 1.35, y: Y, c: CREAM, p: lit(0.25) }, { r: 1.35, y: Y + 0.45, c: hedge, p: lit(0.12) }, { r: 1.15, y: Y + 0.45 }, { r: 1.0, y: Y + 0.95, c: flower[i % 3], p: lit(0.25) }, { r: 0.4, y: Y + 1.25 }, { r: 0, y: Y + 1.3 }], { n: 7 }); }
    fbox(g, F, 0.6, sd * 21, 1.1, 11, Y, 0.85, hedge, lit(0.12));
    bench(g, F, 2.6, sd * 18.5, 0, Y, WOOD); bench(g, F, 2.6, sd * 23.5, 0, Y, WOOD);
  }
  yield;
  // הבריכה: משטח מוגבה מעל החוף, בצד הלגונה
  const T = POOLB, yt = Y + 0.3;
  for (const [a, b, n] of [[[T.u0, T.v0], [T.u0, T.v1], [-1, 0]], [[T.u0, T.v0], [T.u1, T.v0], [0, -1]], [[T.u0, T.v1], [T.u1, T.v1], [0, 1]], [[T.u1, T.v0], [T.u1, T.v1], [1, 0]]]) face(g, q3(F.P(...a), -1.6), q3(F.P(...b), -1.6), q3(F.P(...b), yt), q3(F.P(...a), yt), dirOf(F, ...n), n[0] < 0 ? col('#5CC9D2') : ROSE2, lit(n[0] < 0 ? 0.55 : 0.2));
  const W = T.pool, yw = yt - 0.1;
  flat(g, rect(F, W[0], W[1], W[2], W[3]), yw, POOL2, lit(0.9));
  flat(g, rect(F, W[0] + 0.9, W[1] + 0.9, W[2] - 0.9, W[3] - 0.9), yw + 0.02, POOL, lit(0.95));
  for (let i = 1; i < 6; i++) { const v = W[1] + ((W[3] - W[1]) * i) / 6; flat(g, rect(F, W[0] + 1.4, v - 0.09, W[2] - 1.4, v + 0.09), yw + 0.04, col('#1C98B8'), lit(0.8)); }
  const cope = (u, v, w, d) => fbox(g, F, u, v, w, d, yt - 0.2, 0.32, CREAM, lit(0.35));
  cope((W[0] + W[2]) / 2, W[1] - 0.25, W[2] - W[0] + 1, 0.5); cope((W[0] + W[2]) / 2, W[3] + 0.25, W[2] - W[0] + 1, 0.5); cope(W[2] + 0.25, (W[1] + W[3]) / 2, 0.5, W[3] - W[1]);
  // המעקה: בשני הצדדים, ובפינות שמעל המים
  const rl = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.6)); fbeam(g, F, [...a, yt + 1.05], [...b, yt + 1.05], 0.09, GOLD, lit(0.3)); fbeam(g, F, [...a, yt + 0.55], [...b, yt + 0.55], 0.05, WHITE, lit(0.2)); for (let i = 0; i <= n; i++) fbox(g, F, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, 0.07, 0.07, yt, 1.05, IRON, lit(0.1), { noTop: true }); };
  for (const r of POOLRAIL) rl(...r);
  yield;
  // מיטות שיזוף ושמשיות
  const ub = [TURQ, CREAM, col('#F08A5D')];
  for (let i = 0; i < 6; i++) {
    const v = W[1] + 1.4 + i * 3.05, u = W[2] + 1.75;
    for (const e of [-0.65, 0.65]) { fbox(g, F, u, v + e, 1.35, 0.62, yt + 0.22, 0.12, WHITE, lit(0.2), { bottom: true }); fbeam(g, F, [u + 0.62, v + e, yt + 0.3], [u + 1.2, v + e, yt + 0.7], 0.14, WHITE, lit(0.2)); fbox(g, F, u + 0.3, v + e, 0.9, 0.4, yt, 0.22, WOOD, lit(0.1), { noTop: true }); }
    umbrella(g, F, u + 0.9, v, yt, ub[i % 3], 1.6, 2.35, 7);
  }
  yield;
  // ביתן הבריכה
  const pv = POOLBAR; fbox(g, F, pv[0], pv[1], 2.2, 2.4, yt, 1.1, ROSE, lit(0.4), { topCol: CREAM });
  const B = [[-1.7, -1.9], [1.7, -1.9], [1.7, 1.9], [-1.7, 1.9]].map(([a, b]) => [pv[0] + a, pv[1] + b]);
  for (const p of scaleP(B, 0.86)) fbox(g, F, p[0], p[1], 0.15, 0.15, yt, 2.7, CREAM, lit(0.3), { noTop: true });
  prism(g, F, B, yt + 2.7, yt + 4.1, TURQ, lit(0.6), { P1: scaleP(B, 0.08) }); face(g, ...B.map((p) => q3(F.P(...p), yt + 2.69)), DOWN, WARM, lit(1.5));
}
const POOLBAR = [-26.7, 38.4];
const POOLRAIL = (() => { const T = POOLB, k = 0.15, W = T.pool; return [[[T.u0 + k, T.v0 + k], [T.u1 - 1, T.v0 + k]], [[T.u0 + k, T.v1 - k], [T.u1, T.v1 - k]], [[T.u0 + k, T.v0 + k], [T.u0 + k, W[1] - 0.3]], [[T.u0 + k, W[3] + 0.3], [T.u0 + k, T.v1 - k]]]; })();
function* buildHotelGround(g) {
  const F = HF, y = Y + 0.05;
  // הרחבה: מהמדרכה של דרך הטבעת ועד הטיילת שמאחורי המלון
  const e0 = (v) => Math.sqrt(300.4 * 300.4 - v * v) - H0.s, e1 = (v) => Math.sqrt(36.6 * 36.6 - v * v), n = 20, c = col('#EAD9BF');
  for (let i = 0; i < n; i++) { const a = -33 + (66 * i) / n, b = -33 + (66 * (i + 1)) / n; face(g, q3(F.P(e0(a), a), y), q3(F.P(e1(a), a), y), q3(F.P(e1(b), b), y), q3(F.P(e0(b), b), y), UP, c, PV); }
  yield;
  // מסלול הכניסה סביב המזרקה, בגוון כהה, ופסי טורקיז
  const ring = (r0, r1, yy, cl, p, m = 26) => { for (let i = 0; i < m; i++) { const a = (i / m) * 2 * Math.PI, b = ((i + 1) / m) * 2 * Math.PI, Q = (t, r) => q3(F.P(FOUNT + Math.cos(t) * r, Math.sin(t) * r), yy); face(g, Q(a, r0), Q(b, r0), Q(b, r1), Q(a, r1), UP, cl, p); } };
  ring(5.6, 9.2, y + 0.015, col('#C99E82'), PV); ring(9.2, 9.5, y + 0.02, TURQ, [K.MARK, 0, 3, 0]); ring(5.25, 5.6, y + 0.02, TURQ, [K.MARK, 0, 3, 0]);
  const T = POOLB, W = T.pool, yt = Y + 0.3, tc = col('#F0E2CB');
  for (const r of [[W[2], T.v0, T.u1, T.v1], [T.u0, T.v0, W[2], W[1]], [T.u0, W[3], W[2], T.v1]]) flat(g, rect(F, ...r), yt, tc, PV);
  flat(g, rect(F, T.u1, T.v0 + 1, -20.6, T.v0 + 5), y, c, PV); // מהמדרכה אל הבריכה
}

function umbrella(g, F, u, v, y, c, r = 1.7, h = 2.4, n = 8) {
  const p = F.P(u, v); g.box(p[0], y, p[1], 0.07, 0.07, h + 0.3, 0, IRON, lit(0.1), { noTop: true });
  const Q = (i) => { const a = (i / n) * 2 * Math.PI, q = F.P(u + Math.cos(a) * r, v + Math.sin(a) * r); return [q[0], y + h - 0.35, q[1]]; }, t = [p[0], y + h + 0.3, p[1]];
  for (let i = 0; i < n; i++) { const cl = i % 2 ? WHITE : c; face3(g, Q(i), Q(i + 1), t, UP, cl, lit(0.35)); face3(g, Q(i), Q(i + 1), t, DOWN, mixCol(cl, [0, 0, 0], 0.25), lit(0.35)); }
}

export function hotelFar(g) {
  const F = HF, ROSE = col('#FBDCC6'); // בהיר יותר: מרחוק הצבע הוא ממוצע של הקירות והמרפסות הלבנות
  for (const sd of [1, -1]) for (const [a, b, n] of TIERS) {
    const P = wedge(sd, a + 0.3, b - 0.3, RI + 0.6, RO - 0.6), t = topOf(n) - 0.4;
    prism(g, F, P, Y - 0.4, t, ROSE, lit(0.36), { top: false }); prism(g, F, scaleP(P, 0.92), t, t + 2.9, TURQ, lit(0.7), { P1: scaleP(P, 0.5) });
  }
  const pts = archPts(3), yT = Y + AR.top - 0.4, u0 = AR.u0 + 0.6, u1 = AR.u1 - 0.6, hw = AR.hw - 0.4, w = AR.w + 0.4;
  for (const e of [-1, 1]) {
    for (const [u, sg] of [[u0, -1], [u1, 1]]) { const h = dirOf(F, sg, 0), Q = (v, y) => q3(F.P(u, e * v), y); face(g, Q(w, Y), Q(hw, Y), Q(hw, yT), Q(w, yT), h, ROSE, lit(0.42)); for (let i = 0; i + 1 < pts.length; i++) { const v0 = i ? pts[i][0] : w, v1 = pts[i + 1][0], a = Q(v0, pts[i][1] + 0.5), b = Q(v1, pts[i + 1][1] + 0.5); if (v1 < 1e-3) { face3(g, a, b, Q(v0, yT), h, ROSE, lit(0.42)); face3(g, b, Q(0, yT), Q(v0, yT), h, ROSE, lit(0.42)); } else face(g, a, b, Q(v1, yT), Q(v0, yT), h, ROSE, lit(0.42)); } }
    face(g, q3(F.P(u0, e * w), Y), q3(F.P(u1, e * w), Y), q3(F.P(u1, e * w), Y + AR.spring), q3(F.P(u0, e * w), Y + AR.spring), dirOf(F, 0, -e), col('#EFC98E'), lit(0.8));
    face(g, q3(F.P(u0, e * hw), Y + 36), q3(F.P(u1, e * hw), Y + 36), q3(F.P(u1, e * hw), yT), q3(F.P(u0, e * hw), yT), dirOf(F, 0, e), ROSE, lit(0.42));
    lathe(g, F, u0 + 0.5, e * (AR.hw - 0.6), [{ r: 1.9, y: yT, c: CREAM, p: lit(0.6) }, { r: 1.9, y: yT + 3.9, c: TURQ, p: lit(0.8) }, { r: 0, y: yT + 8.4 }], { n: 4 });
  }
  const m = (AR.u0 + AR.u1) / 2; prism(g, F, [[u0, -hw], [u1, -hw], [u1, hw], [u0, hw]], yT, yT + 4.9, TURQ, lit(0.8), { P1: [[m - 0.5, -5], [m + 0.5, -5], [m + 0.5, 5], [m - 0.5, 5]] });
  prism(g, F, [[LOB.u0 + 0.7, -w], [LOB.u1 - 0.7, -w], [LOB.u1 - 0.7, w], [LOB.u0 + 0.7, w]], Y, Y + 5, col('#7FB4BA'), lit(0.7), { sides: [1, 3], topCol: TURQ });
  flat(g, rect(F, ...POOLB.pool.map((v, i) => v + (i < 2 ? 0.5 : -0.5))), Y + 0.05, POOL, lit(0.9));
}

// =====================================================================  המרינה
// u — לאורך הגזע (צפון, פנימה לאי), v — מזרחה אל המים. קו החוף ב-v=34
const M0 = -237;
export const MF = frame(M0, 0, 1, 0);
const QUAY = { u0: -46, u1: 50, v0: 25.6, v1: 32 }, DOCK = 0.78, PIERS = [-38, 0, 38], PEND = 84, WL = 0.25;
const ARMS = [50, 62, 74];
/** לבדיקות: הדרך ההליכה במרינה (קצה הרציף היבש → כל מזח עד הסוף) וסביב הבריכה, בעולם */
export const WALKS = {
  piers: PIERS.map((u) => [MF.P(u, 28), MF.P(u, 35), MF.P(u, 41), MF.P(u, PEND + 1)]),
  arm: [MF.P(0, 62), MF.P(11, 62)], quay: [MF.P(QUAY.u0 + 2, 29), MF.P(QUAY.u1 - 2, 29)],
  pool: [HF.P(-22, 18.4), HF.P(-26.2, 17), HF.P(-40.2, 16.8)], pool2: [HF.P(-26, 17), HF.P(-26, 34)],
};

// גוף סירה: חתכים לאורך, דופן מעוגלת שמצטמצמת לחרטום. B — מסגרת הסירה (u קדימה)
function hull(g, B, L, bm, fb, c, { stripe = null, deck = WOOD, keel = NAVY, stern = 0.86, off = 0 } = {}) {
  const T = [-1, -0.6, -0.1, 0.35, 0.68, 0.88, 1], W = (t) => (t < 0 ? 1 - (1 - stern) * t * t : 1 - Math.pow(t, 2.3)) * (bm / 2);
  const S = T.map((t) => { const w = Math.max(0.03, W(t)), y = WL + fb * (1 + 0.4 * Math.max(0, t) ** 2), k = t > 0 ? 1 - 0.1 * t : 1, u = (t * L) / 2; return { a: [u, w, y], s: [u * (1 - 0.02 * Math.max(0, t)), w * 0.99, y - fb * 0.24], b: [u * k, w * 0.84, WL + 0.12], c: [u * (k - 0.06 * Math.max(0, t)), w * 0.45, WL - 0.4] }; });
  const P = (q, e) => { const p = B.P(q[0], q[1] * e + off); return [p[0], q[2], p[1]]; };
  for (let i = 0; i + 1 < S.length; i++) {
    const A = S[i], D = S[i + 1];
    for (const e of [-1, 1]) {
      const h = dirOf(B, i > 2 ? 0.25 : 0, e); h[1] = -0.2;
      if (stripe) { face(g, P(A.b, e), P(D.b, e), P(D.s, e), P(A.s, e), h, c, lit(0.16)); face(g, P(A.s, e), P(D.s, e), P(D.a, e), P(A.a, e), h, stripe, lit(0.2)); } else face(g, P(A.b, e), P(D.b, e), P(D.a, e), P(A.a, e), h, c, lit(0.16));
      face(g, P(A.c, e), P(D.c, e), P(D.b, e), P(A.b, e), h, keel, lit(0.05));
    }
    face(g, P(A.a, -1), P(D.a, -1), P(D.a, 1), P(A.a, 1), UP, deck, lit(0.12));
  }
  const A = S[0]; face(g, P(A.b, -1), P(A.b, 1), P(A.a, 1), P(A.a, -1), dirOf(B, -1, 0), stripe || c, lit(0.16));
}
// מבנה סיפון משופע: בסיס [u0,u1]×±w בגובה y, מתכנס כלפי מעלה
function house(g, B, u0, u1, w, y, h, c, par, { fr = 0.5, bk = 0.1, si = 0.86 } = {}) {
  prism(g, B, [[u0, -w], [u1, -w * 0.86], [u1, w * 0.86], [u0, w]], y, y + h, c, par, { P1: [[u0 + bk * h, -w * si], [u1 - fr * h, -w * si * 0.86], [u1 - fr * h, w * si * 0.86], [u0 + bk * h, w * si]] });
}
const BOATS = {
  sail(g, B, r) {
    const L = 9.5 + r() * 3.2, c = [WHITE, NAVY, col('#8E2F2B'), WHITE][Math.floor(r() * 4)], fb = 0.95, y = WL + fb;
    hull(g, B, L, L * 0.29, fb, c, { stripe: c === WHITE ? NAVY : WHITE, stern: 0.7 });
    house(g, B, -L * 0.2, L * 0.2, L * 0.085, y, 0.5, WHITE, lit(0.2), { fr: 0.8 });
    house(g, B, -L * 0.17, L * 0.13, L * 0.088, y + 0.14, 0.2, BRONZE, GLOWW, { fr: 0.3, bk: 0, si: 0.98 });
    const m = L * 0.07, mh = L * 1.22, s = [NAVY, col('#1F93A6'), col('#C8452F')][Math.floor(r() * 3)];
    fbeam(g, B, [m, 0, y], [m, 0, y + mh], 0.13, WHITE, lit(0.25)); fbeam(g, B, [m, 0, y + 1.35], [-L * 0.36, 0, y + 1.45], 0.1, WHITE, lit(0.2)); fbeam(g, B, [m - 0.2, 0, y + 1.6], [-L * 0.34, 0, y + 1.62], 0.34, s, lit(0.2));
    fbeam(g, B, [L * 0.48, 0, y + 0.3], [m, 0, y + mh * 0.95], 0.13, s, lit(0.2)); fbeam(g, B, [-L * 0.49, 0, y], [m, 0, y + mh], 0.04, IRON, lit(0)); for (const e of [-1, 1]) fbeam(g, B, [m, e * L * 0.13, y], [m, 0, y + mh * 0.86], 0.04, IRON, lit(0));
    fbox(g, B, m, 0, 0.18, 0.18, y + mh, 0.22, WARM, LAMPP);
  },
  yacht(g, B, r) {
    const L = 12.5 + r() * 2.2, w = L * 0.31, fb = 1.35, y = WL + fb, s = [TURQ, NAVY, GOLD][Math.floor(r() * 3)];
    hull(g, B, L, w, fb, WHITE, { stripe: s, stern: 0.95 });
    house(g, B, -L * 0.3, L * 0.22, w * 0.4, y, 1.5, WHITE, lit(0.25), { fr: 0.95 }); house(g, B, -L * 0.27, L * 0.185, w * 0.405, y + 0.55, 0.62, BRONZE, GLOWW, { fr: 0.95, bk: 0.05, si: 0.945 });
    house(g, B, -L * 0.34, L * 0.02, w * 0.38, y + 1.5, 0.14, WHITE, lit(0.3), { fr: 0, bk: 0, si: 1 }); house(g, B, -L * 0.2, 0, w * 0.32, y + 1.64, 0.62, WHITE, lit(0.25), { fr: 0.7 }); house(g, B, -L * 0.03, L * 0.012, w * 0.3, y + 2.2, 0.35, DARKG, lit(1), { fr: 0.6, bk: 0.6 });
    for (const e of [-1, 1]) fbeam(g, B, [-L * 0.24, e * w * 0.3, y + 1.6], [-L * 0.29, e * w * 0.27, y + 3.3], 0.16, WHITE, lit(0.25)); fbox(g, B, -L * 0.29, 0, 0.6, w * 0.58, y + 3.25, 0.12, WHITE, lit(0.3), { bottom: true }); fbox(g, B, -L * 0.29, 0, 0.24, 0.24, y + 3.37, 0.24, WARM, LAMPP);
    for (const e of [-1, 1]) fbeam(g, B, [L * 0.18, e * w * 0.4, y + 0.75], [L * 0.49, 0, y + 1.0], 0.05, col('#C9D0D4'), lit(0.1));
  },
  speed(g, B, r) {
    const L = 7 + r() * 1.2, w = L * 0.33, fb = 0.75, y = WL + fb, c = [col('#C8362C'), col('#F2B23A'), TURQ, NAVY][Math.floor(r() * 4)];
    hull(g, B, L, w, fb, WHITE, { stripe: c, deck: c, stern: 0.94 });
    house(g, B, -L * 0.42, L * 0.08, w * 0.36, y + 0.01, 0.06, WOOD, lit(0.15), { fr: 0, bk: 0, si: 1 }); house(g, B, L * 0.05, L * 0.17, w * 0.38, y, 0.6, GLASSC, lit(0.25), { fr: 1.1, bk: -0.6 });
    for (const u of [-0.05, -0.3]) for (const e of [-1, 1]) { fbox(g, B, L * u, e * w * 0.18, 0.55, 0.6, y, 0.36, CREAM, lit(0.15)); fbox(g, B, L * u - 0.32, e * w * 0.18, 0.12, 0.6, y, 0.75, CREAM, lit(0.15)); }
    for (const e of [-0.4, 0.4]) fbox(g, B, -L * 0.5 - 0.22, e, 0.42, 0.36, WL - 0.2, 1.25, IRON, lit(0.05));
  },
  fisher(g, B, r) {
    const L = 8.8 + r() * 1.4, w = L * 0.34, fb = 1.05, y = WL + fb, c = r() < 0.5 ? col('#2F78A8') : col('#2E7D62');
    hull(g, B, L, w, fb, c, { stripe: WHITE, stern: 0.88, keel: col('#7A2B22') });
    house(g, B, -L * 0.04, L * 0.2, w * 0.3, y, 1.9, WHITE, lit(0.25), { fr: 0.12, bk: 0, si: 0.94 }); house(g, B, -L * 0.03, L * 0.19, w * 0.305, y + 1.0, 0.6, BRONZE, GLOWW, { fr: 0.12, bk: 0, si: 0.98 }); fbox(g, B, L * 0.075, 0, L * 0.28, w * 0.72, y + 1.9, 0.14, c, lit(0.25), { bottom: true });
    fbeam(g, B, [L * 0.02, 0, y + 2], [L * 0.02, 0, y + 4.4], 0.1, WOOD2, lit(0.2)); fbeam(g, B, [L * 0.02, 0, y + 3.6], [-L * 0.36, 0, y + 2.6], 0.09, WOOD2, lit(0.2)); fbox(g, B, L * 0.02, 0, 0.18, 0.18, y + 4.4, 0.22, WARM, LAMPP);
    fbox(g, B, -L * 0.28, 0, 1.2, w * 0.5, y, 0.5, WOOD, lit(0.1)); for (const e of [-1, 1]) for (const u of [-0.3, 0.05]) fbox(g, B, L * u, e * (w * 0.5), 0.55, 0.26, WL + 0.3, 0.55, col('#F08A2C'), lit(0.15));
  },
  cat(g, B, r) {
    const L = 10.6 + r(), fb = 1.15, y = WL + fb;
    for (const e of [-1, 1]) hull(g, B, L, 1.5, fb, WHITE, { stripe: TURQ, deck: WHITE, off: e * 2.05, stern: 0.8 });
    fbox(g, B, -L * 0.1, 0, L * 0.6, 4.1, y - 0.35, 0.36, WHITE, lit(0.2), { bottom: true, topCol: WOOD });
    house(g, B, -L * 0.2, L * 0.17, 1.9, y, 1.15, WHITE, lit(0.25), { fr: 0.9 }); house(g, B, -L * 0.17, L * 0.15, 1.93, y + 0.45, 0.45, BRONZE, GLOWW, { fr: 0.9, bk: 0, si: 0.95 });
    const m = L * 0.05, mh = L * 1.15; fbeam(g, B, [m, 0, y + 1.1], [m, 0, y + mh], 0.14, WHITE, lit(0.25)); fbeam(g, B, [m, 0, y + 2.2], [-L * 0.38, 0, y + 2.3], 0.34, TURQ, lit(0.25)); fbeam(g, B, [L * 0.44, 0, y + 0.2], [m, 0, y + mh * 0.95], 0.1, WHITE, lit(0.1)); fbeam(g, B, [L * 0.44, -2, y], [L * 0.44, 2, y], 0.12, IRON, lit(0.1)); fbox(g, B, m, 0, 0.18, 0.18, y + mh, 0.22, WARM, LAMPP);
  },
};
function flagship(g, B) { // יאכטה גדולה בקצה הרציף האמצעי
  const L = 25, w = 6.2, fb = 2.1, y = WL + fb;
  hull(g, B, L, w, fb, NAVY, { stripe: WHITE, stern: 0.94 });
  let yy = y;
  for (const [a, b, s, h] of [[-0.4, 0.24, 0.42, 2.0], [-0.32, 0.12, 0.36, 1.9], [-0.2, 0.02, 0.27, 1.5]]) { house(g, B, L * a, L * b, w * s, yy, h, WHITE, lit(0.35), { fr: 0.8, bk: 0.25, si: 0.92 }); house(g, B, L * a + 0.7, L * b - 0.4, w * s * 1.01, yy + 0.6, h * 0.42, BRONZE, GLOWW, { fr: 0.8, bk: 0.1, si: 0.965 }); house(g, B, L * a - 1.6, L * b - 0.6, w * s * 0.98, yy + h, 0.16, WHITE, lit(0.5), { fr: 0, bk: 0, si: 1 }); for (const e of [-1, 1]) for (let i = 1; i < 6; i++) { const t = i / 6, uu = L * a + 0.7 + (L * (b - a) - 2.4) * t, vv = e * w * s * (1.012 - 0.145 * t); fbeam(g, B, [uu, vv, yy + 0.55], [uu, vv - e * h * 0.42 * 0.04 * 4, yy + 0.65 + h * 0.42], 0.16, WHITE, lit(0.35)); } yy += h + 0.16; }
  // קשת מכ"ם עם כיפות לבנות, וסיפון שמשייה פתוח
  for (const e of [-1, 1]) fbeam(g, B, [-L * 0.07, e * 1.5, yy], [-L * 0.12, e * 1.2, yy + 1.7], 0.3, WHITE, lit(0.4)); fbox(g, B, -L * 0.12, 0, 1.1, 2.9, yy + 1.65, 0.2, WHITE, lit(0.5), { bottom: true });
  for (const e of [-0.85, 0.85]) lathe(g, B, -L * 0.12, e, [{ r: 0.42, y: yy + 1.85, c: WHITE, p: lit(0.5) }, { r: 0.46, y: yy + 2.2 }, { r: 0.28, y: yy + 2.55 }, { r: 0, y: yy + 2.65 }], { n: 7 }); fbox(g, B, -L * 0.12, 0, 0.3, 0.3, yy + 1.85, 0.4, WARM, LAMPP);
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) fbox(g, B, L * (-0.36 + i * 0.09), e * w * 0.478, 0.5, 0.12, WL + 0.95, 0.4, BRONZE, GLOWW, { bottom: true });
}
// r6-moored: כל סירה צמודה לזרוע שלה (0.55 מ' — עולים עליה ממנה); חצי הרוחב לפי האורך שיוצא בהגרלה של הציור (BOATS)
function halfBeam(t, i) { const r = rngOf(900 + i * 13)(); return ({ sail: (9.5 + r * 3.2) * 0.29, yacht: (12.5 + r * 2.2) * 0.31, speed: (7 + r * 1.2) * 0.33, fisher: (8.8 + r * 1.4) * 0.34 })[t] / 2; }
// מי עוגן איפה: בין הזרועות, משני צדי כל רציף — החרטום החוצה
const BERTHS = (() => { const k = ['yacht', 'sail', 'speed', 'sail', 'fisher', 'sail', 'sail', 'speed', 'speed', 'fisher', 'sail', 'sail', 'sail', 'speed', 'sail', 'yacht', 'fisher', 'yacht'] /* r6-moored: היאכטות בצדדים החיצוניים — ביניהן אי אפשר היה לצאת */, o = []; let i = 0; for (let p = 0; p < 3; p++) for (let r = 0; r < 3; r++) for (const sd of [-1, 1]) o.push({ u: PIERS[p] + sd * 8.9, v: 50 + r * 12 - 1.2 - halfBeam(k[i], i), sd, t: k[i], i: i++ }); return o.filter((b) => b.i !== 13); })(); // 13: כיס סגור בין הזרוע, הרציף היבש והחוף — סירה שם לא יכלה לצאת
const FLAG = { u: 4, v: PEND + 6.2 };

// r6-moored: אילו קודקודים שייכים לאיזו סירה — { list: [[id, מ, עד]…] }; near.js ו-far.js רושמים אותם אחרי שהרשת נבנתה
export const NEAR_PARTS = [], FAR_PARTS = [];
function* buildBoats(g) {
  NEAR_PARTS.length = 0;
  let n = g.count;
  for (const b of BERTHS) { BOATS[b.t](g, MF.turn(b.u, b.v, b.sd > 0 ? 0 : Math.PI), rngOf(900 + b.i * 13)); NEAR_PARTS.push(['palm' + b.i, n, g.count]); n = g.count; yield; }
  flagship(g, MF.turn(FLAG.u, FLAG.v, Math.PI)); NEAR_PARTS.push(['palmF', n, g.count]); yield;
}
// הסירות עצמן: המידות והצבעים — אותה הגרלה כמו בציור (BOATS); והרציפים הצפים כמכשולים לשיט
function registerBoats() {
  const pick = (r, l) => l[Math.floor(r() * l.length)];
  const SPEC = {
    sail(r) { const L = 9.5 + r() * 3.2, c = pick(r, ['#F7F8F6', '#1D3E66', '#8E2F2B', '#F7F8F6']); return { type: 'boat_s720', L, B: L * 0.29, color: c, stripe: c === '#F7F8F6' ? '#1D3E66' : '#F7F8F6' }; },
    yacht(r) { const L = 12.5 + r() * 2.2; return { type: 'boat_y46', L, B: L * 0.31, color: '#F7F8F6', stripe: pick(r, ['#1FA39B', '#1D3E66', '#D9A441']) }; },
    speed(r) { const L = 7 + r() * 1.2; return { type: 'boat_m650', L, B: L * 0.33, color: pick(r, ['#C8362C', '#F2B23A', '#1FA39B', '#1D3E66']), stripe: '#F7F8F6' }; },
    fisher(r) { const L = 8.8 + r() * 1.4; return { type: 'boat_f1100', L, B: L * 0.34, color: r() < 0.5 ? '#2F78A8' : '#2E7D62', stripe: '#F7F8F6' }; },
  };
  const reg = (id, u, v, rot, o) => { const T = MF.turn(u, v, rot), p = T.P(0, 0); addMooring({ id, x: p[0], z: p[1], h: T.heading(1, 0), ...o }); };
  for (const b of BERTHS) reg('palm' + b.i, b.u, b.v, b.sd > 0 ? 0 : Math.PI, SPEC[b.t](rngOf(900 + b.i * 13)));
  reg('palmF', FLAG.u, FLAG.v, Math.PI, { type: 'boat_y60', L: 25, B: 6.2, color: '#1D3E66', stripe: '#F7F8F6' });
  const pier = (id, ...r) => addPier('palm-' + id, rect(MF, ...r), 1.05);
  PIERS.forEach((u, i) => {
    pier('p' + i, u - 1.5, 31, u + 1.5, PEND); pier('e' + i, u - 6, PEND, u + 6, PEND + 2.6);
    ARMS.forEach((v, k) => { pier('a' + i + k, u + 1.5, v - 0.65, u + 12, v + 0.65); pier('b' + i + k, u - 12, v - 0.65, u - 1.5, v + 0.65); });
  });
  pier('quay', QUAY.u0, QUAY.v0, QUAY.u1, QUAY.v1);
}
function* buildDocks(g) {
  const F = MF, PL = [K.LOUVER, 3, 3, 0];
  const plank = (u0, v0, u1, v1, along) => { // קרשים: פסי רוחב לאורך הרציף (LOUVER), ודופן לבנה של מצופים
    const p = rect(F, u0, v0, u1, v1).map((q) => q3(q, DOCK)), L = along ? v1 - v0 : u1 - u0;
    face(g, p[0], p[1], p[2], p[3], UP, WOOD, PL, along ? [[0, 0], [1, 0], [1, L], [0, L]] : [[0, 0], [0, L], [1, L], [1, 0]]);
    prism(g, F, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], WL - 0.3, DOCK, WHITE, lit(0.3), { top: false });
  };
  for (const u of PIERS) {
    // גשרון מהרציף היבש אל הרציף הצף
    const A = [[-1, 31.8, Y + 0.02], [1, 31.8, Y + 0.02], [1, 39, DOCK + 0.02], [-1, 39, DOCK + 0.02]].map(([a, v, y]) => q3(F.P(u + a, v), y));
    face(g, ...A, UP, WOOD, PL, [[0, 0], [1, 0], [1, 7.5], [0, 7.5]]); face(g, ...A.map((p) => [p[0], p[1] - 0.2, p[2]]), DOWN, IRON, lit(0.05));
    for (const e of [-1, 1]) { fbeam(g, F, [u + e, 31.8, Y - 0.05], [u + e, 39, DOCK - 0.05], 0.2, WHITE, lit(0.2)); fbeam(g, F, [u + e, 31.8, Y + 1], [u + e, 39, DOCK + 1], 0.08, WHITE, lit(0.2)); for (const t of [0, 0.5, 1]) fbox(g, F, u + e, 31.8 + 7.2 * t, 0.08, 0.08, Y + (DOCK - Y) * t, 1, WHITE, lit(0.2), { noTop: true }); }
    plank(u - 1.5, 38.6, u + 1.5, PEND, true);
    for (const v of ARMS) for (const e of [-1, 1]) plank(e > 0 ? u + 1.5 : u - 12, v - 0.65, e > 0 ? u + 12 : u - 1.5, v + 0.65, false);
    plank(u - 6, PEND, u + 6, PEND + 2.6, false);
    yield;
    // עמודי עיגון ופנסי רציף
    const pile = (a, v, h) => { const p = F.P(a, v); g.cyl(p[0], -2.5, p[1], 0.2, 0.2, h, 6, WOOD2, lit(0.1), { topCol: WHITE }); };
    for (const v of [38.9, ...ARMS, PEND + 1.3]) for (const e of [-1, 1]) {
      pile(u + e * (v > PEND ? 6.2 : 1.72), v + 0.9, 4.9);
      const q = F.P(u + e * 1.36, v); g.box(q[0], DOCK, q[1], 0.16, 0.16, 0.75, 0, WHITE, lit(0.2), { noTop: true }); g.box(q[0], DOCK + 0.75, q[1], 0.24, 0.24, 0.22, 0, WARM, LAMPP);
    }
    for (const v of ARMS) for (const e of [-1, 1]) pile(u + e * 12.2, v, 4.7);
    yield;
  }
}
const OFF = [-30, 21.3], ICE = [16, 20.8];
const TABLES = [[8.5, 18.6], [8.5, 23.4], [24, 18.6], [24, 23.4], [30, 21], [2.5, 21], [36, 18.6], [36, 23.4]];
function* buildQuay(g) {
  const F = MF, Q = QUAY, yq = Y + 0.05;
  const w = (a, b, n) => face(g, q3(F.P(...a), -2), q3(F.P(...b), -2), q3(F.P(...b), yq), q3(F.P(...a), yq), dirOf(F, ...n), col('#CDBB98'), lit(0.12));
  w([Q.u0, Q.v1], [Q.u1, Q.v1], [0, 1]); w([Q.u0, Q.v0], [Q.u0, Q.v1], [-1, 0]); w([Q.u1, Q.v0], [Q.u1, Q.v1], [1, 0]);
  // מעקה לאורך המים ובשני הקצוות, פתוח מול הגשרונים
  for (const [a, b] of quayRails()) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3));
    for (const [h, t, c] of [[1.02, 0.1, WOOD2], [0.62, 0.05, WHITE], [0.3, 0.05, WHITE]]) fbeam(g, F, [...a, yq + h], [...b, yq + h], t, c, lit(0.15));
    for (let i = 0; i <= n; i++) fbox(g, F, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, 0.09, 0.09, yq, 1, WHITE, lit(0.2), { noTop: true });
  }
  yield;
  // משרד הנמל: בית לבן עם פס טורקיז, גג משופע, מגדלון ותורן דגל
  const O = OFF, rel = (P) => P.map(([a, b]) => [O[0] + a, O[1] + b]);
  fbox(g, F, O[0], O[1], 9, 5.4, Y - 0.1, 3.5, WHITE, lit(0.3)); fbox(g, F, O[0], O[1], 9.12, 5.52, Y - 0.1, 0.7, TURQ, lit(0.5));
  { const B = rel([[-5.2, -3.4], [5.2, -3.4], [5.2, 3.4], [-5.2, 3.4]]); prism(g, F, B, Y + 3.4, Y + 5.2, TURQ, lit(0.5), { P1: rel([[-2.4, -0.2], [2.4, -0.2], [2.4, 0.2], [-2.4, 0.2]]) }); face(g, ...B.map((p) => q3(F.P(...p), Y + 3.39)), DOWN, WHITE, lit(0.5)); }
  for (const e of [-1, 1]) for (const du of [-2.9, 0, 2.9]) { const dr = du === 0 && e < 0; fbox(g, F, O[0] + du, O[1] + e * 2.72, dr ? 1.2 : 1.9, 0.12, Y + (dr ? 0 : 1.1), dr ? 2.3 : 1.35, dr ? TURQ_D : BRONZE, lit(dr ? 0.6 : 5)); }
  for (const e of [-1, 1]) fbox(g, F, O[0] + e * 4.52, O[1], 0.12, 2.6, Y + 1.1, 1.35, BRONZE, GLOWW);
  fbox(g, F, O[0], O[1], 2.6, 2.6, Y + 4.3, 2.6, WHITE, lit(0.35)); fbox(g, F, O[0], O[1], 2.7, 2.7, Y + 5.6, 0.85, BRONZE, GLOWW, { noTop: true }); { const B = rel([[-1.8, -1.8], [1.8, -1.8], [1.8, 1.8], [-1.8, 1.8]]); prism(g, F, B, Y + 6.9, Y + 8.4, TURQ, lit(0.6), { P1: scaleP(B, 0.05) }); }
  fbox(g, F, O[0] - 7, O[1] + 1, 0.12, 0.12, Y, 8.5, WHITE, lit(0.3)); fbox(g, F, O[0] - 6.1, O[1] + 1, 1.7, 0.05, Y + 7.2, 1.1, TURQ, lit(0.6), { bottom: true });
  yield;
  // ביתן הגלידה והקפה: מתומן עם סוכך פסים, ועליו גביע גלידה
  const C = ICE, pink = col('#F0708A');
  lathe(g, F, C[0], C[1], [{ r: 2.6, y: Y, c: TURQ, p: lit(0.5) }, { r: 2.6, y: Y + 1.05, c: WHITE, p: lit(0.5) }, { r: 2.95, y: Y + 1.05 }, { r: 2.95, y: Y + 1.18 }, { r: 2.2, y: Y + 1.18, c: col('#FFE2B0'), p: LAMPP }, { r: 2.2, y: Y + 2.6 }], { n: 8 });
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) * Math.PI) / 4; fbox(g, F, C[0] + Math.cos(a) * 2.55, C[1] + Math.sin(a) * 2.55, 0.14, 0.14, Y + 1.1, 1.6, WHITE, lit(0.4), { noTop: true }); }
  for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, b = ((k + 1) * Math.PI) / 8, R = (t, r, y) => q3(F.P(C[0] + Math.cos(t) * r, C[1] + Math.sin(t) * r), y), c = k % 2 ? WHITE : pink, h = dirOf(F, Math.cos(a + 0.2), Math.sin(a + 0.2)); h[1] = 1; face(g, R(a, 3.7, Y + 2.45), R(b, 3.7, Y + 2.45), R(b, 1.0, Y + 3.7), R(a, 1.0, Y + 3.7), h, c, lit(0.45)); face(g, R(a, 3.7, Y + 2.2), R(b, 3.7, Y + 2.2), R(b, 3.7, Y + 2.45), R(a, 3.7, Y + 2.45), [h[0], 0, h[2]], c, lit(0.45)); face(g, R(a, 3.7, Y + 2.44), R(b, 3.7, Y + 2.44), R(b, 1.0, Y + 3.6), R(a, 1.0, Y + 3.6), DOWN, WHITE, lit(0.7)); }
  lathe(g, F, C[0], C[1], [{ r: 0.12, y: Y + 3.6, c: col('#D99A52'), p: lit(0.5) }, { r: 0.75, y: Y + 5.4, c: col('#FFF1D8') }, { r: 0.95, y: Y + 5.7 }, { r: 0.8, y: Y + 6.3, c: col('#F08CA6') }, { r: 0.72, y: Y + 6.5 }, { r: 0.55, y: Y + 7.0 }, { r: 0, y: Y + 7.3 }], { n: 9 });
  yield;
  // שולחנות ושמשיות
  const uc = [TURQ, pink, col('#F2B23A')];
  for (const [i, [u, v]] of TABLES.entries()) {
    umbrella(g, F, u, v, Y, uc[i % 3], 1.7, 2.45, 8); fbox(g, F, u, v, 0.95, 0.95, Y + 0.7, 0.07, WHITE, lit(0.2), { bottom: true });
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { fbox(g, F, u + a, v + b, 0.42, 0.42, Y, 0.45, WOOD, lit(0.1)); fbox(g, F, u + a * 1.2, v + b * 1.2, a ? 0.06 : 0.42, b ? 0.06 : 0.42, Y + 0.45, 0.42, WOOD, lit(0.1)); }
    if (i % 3 === 2) yield;
  }
  for (const u of [-20, -12, 44]) bench(g, F, u, 27.5, Math.PI / 2, Y, WOOD);
  yield;
  yield* gate(g);
}
function quayRails() {
  const Q = QUAY, v = Q.v1 - 0.25, o = []; let u0 = Q.u0 + 0.2;
  for (const p of PIERS) { o.push([[u0, v], [p - 1.3, v]]); u0 = p + 1.3; }
  o.push([[u0, v], [Q.u1 - 0.2, v]]); for (const u of [Q.u0 + 0.2, Q.u1 - 0.2]) o.push([[u, Q.v0 + 2], [u, v]]);
  return o;
}
function* buildQuayGround(g) {
  const F = MF, Q = QUAY, y = Y + 0.05, c = col('#E9DBC0');
  for (let i = 0; i < 8; i++) { const a = Q.u0 + ((Q.u1 - Q.u0) * i) / 8, b = Q.u0 + ((Q.u1 - Q.u0) * (i + 1)) / 8; flat(g, rect(F, a, 15.4, b, Q.v0), y, i % 2 ? c : col('#E3D2B2'), PV); flat(g, rect(F, a, Q.v0, b, Q.v1), y, col('#D6C4A0'), [K.STONE, 0, 3, 0]); }
  for (const v of [15.4, Q.v0 - 0.35]) flat(g, rect(F, Q.u0, v, Q.u1, v + 0.35), y + 0.02, TURQ, [K.MARK, 0, 3, 0]);
  yield;
  for (const u of [-22, -2, 40]) flat(g, rect(F, u, 11.6, u + 3, 15.4), y - 0.01, c, PV); // שבילים מהמדרכה
}

// ---------- שער הכניסה (אחרי הכיכר) ----------
const GATE = { s: -268, hw: 15.2, y: 8.2, rise: 4.4 }, SIGNY = 9.6;
export const GF = frame(GATE.s, 0, 1, 0);
function* gate(g) {
  const F = GF, { hw, y, rise } = GATE;
  for (const e of [-1, 1]) {
    // עמוד: בסיס אבן, גזע בטבעות כמו גזע דקל, וכתר עלי זהב
    fbox(g, F, 0, e * hw, 2.6, 2.6, Y - 0.2, 1.3, col('#E0CDA4'), lit(0.4)); fbox(g, F, 0, e * hw, 2.9, 2.9, Y + 1.1, 0.25, CREAM, lit(0.6));
    const pr = []; for (let i = 0; i < 6; i++) { const r = 0.95 - i * 0.07, yy = Y + 1.35 + i * 1.3; pr.push({ r, y: yy, c: i % 2 ? TURQ_D : TURQ, p: lit(0.9) }, { r: r + 0.12, y: yy + 1.15, c: GOLD, p: lit(0.8) }, { r: r + 0.12, y: yy + 1.3 }); }
    lathe(g, F, 0, e * hw, pr, { n: 8, cap: true });
    const yt = Y + 1.35 + 6 * 1.3, wd = (j) => 0.42 * (1 - (j / 3) * 0.75) + 0.05;
    for (let k = 0; k < 9; k++) { const a = (k / 9) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), L = (m, ww, z) => q3(F.P(m[0] - s * ww * z, m[1] + c * ww * z), m[2]); let q = [0, e * hw, yt - 0.1]; for (let j = 1; j <= 3; j++) { const t = j / 3, p = [c * 2.9 * t, e * hw + s * 2.9 * t, yt + 1.87 * Math.sin(t * 2.5) - 0.4 * t]; for (const h of [UP, DOWN]) face(g, L(q, wd(j - 1), -1), L(p, wd(j), -1), L(p, wd(j), 1), L(q, wd(j - 1), 1), h, h === UP ? GOLD : TURQ, lit(0.8)); q = p; } }
    yield;
  }
  // שתי קשתות מקבילות עם חוליות, והשלט תלוי תחתיהן
  const n = 14, yA = (t) => y + rise * 4 * t * (1 - t), A = (i) => [-hw + (2 * hw * i) / n, yA(i / n)];
  for (let i = 0; i < n; i++) { const a = A(i), b = A(i + 1); for (const u of [-0.7, 0.7]) fbeam(g, F, [u, ...a], [u, ...b], 0.38, TURQ, lit(1)); if (i) { fbeam(g, F, [-0.7, ...a], [0.7, ...a], 0.16, GOLD, lit(0.7)); if (i % 2 === 0) fbox(g, F, 0, a[0], 0.34, 0.34, a[1] + 0.25, 0.34, WARM, LAMPP); } }
  // הכיכר שלפני השער: ערוגה עגולה בשלושה צבעים
  lathe(g, F, PALM.base - GATE.s, 0, [{ r: 6.2, y: Y, c: CREAM, p: lit(0.25) }, { r: 6.2, y: Y + 0.5 }, { r: 5.8, y: Y + 0.5, c: col('#4F8B3E'), p: lit(0.15) }, { r: 5, y: Y + 0.75, c: col('#F2B23A') }, { r: 3.6, y: Y + 1.05, c: col('#E8567A') }, { r: 2.2, y: Y + 1.3, c: WHITE }, { r: 0.8, y: Y + 1.45, c: col('#4F8B3E') }, { r: 0, y: Y + 1.5 }], { n: 16 });
  fbox(g, F, 0, 0, 0.5, 13.4, SIGNY - 1.5, 3.0, TURQ_D, lit(0.5), { bottom: true });
  for (const v of [-5.6, -2.2, 2.2, 5.6]) fbeam(g, F, [0, v, SIGNY + 1.4], [0, v, yA((v + hw) / (2 * hw))], 0.14, GOLD, lit(0.6));
}

/** השלטים — באטלס השלטים של העיר (env.signBoard), בעליית המשחק: בלי חומר וטקסטורה חדשים */
// הלובי כפי שרואים אותו מבעד לדלת: שדרת קשתות, דקלים, נברשת והאקווריום בקצה (אותה תוכנית כמו city/rooms/palmhotel.js)
function lobbyView(g, w, h) {
  const cx = w / 2, hy = h * 0.56, F = 1.02 * w, X = (x, d) => cx + (x * F) / d, Yp = (y, d) => hy - ((y - 1.6) * F) / d * 0.8, poly = (P, c) => { g.fillStyle = c; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const q = (x0, y0, d0, x1, y1, d1, c) => poly([[X(x0, d0), Yp(y0, d0)], [X(x1, d1), Yp(y0, d1)], [X(x1, d1), Yp(y1, d1)], [X(x0, d0), Yp(y1, d0)]], c), fl = (x0, x1, d0, d1, c, y = 0) => poly([[X(x0, d0), Yp(y, d0)], [X(x1, d0), Yp(y, d0)], [X(x1, d1), Yp(y, d1)], [X(x0, d1), Yp(y, d1)]], c);
  g.fillStyle = '#e6d6b8'; g.fillRect(0, 0, w, h); fl(-14, 14, 1.2, 26, '#efe3cc'); fl(-14, 14, 1.2, 26, '#f4ead6', 6.6);
  for (const s of [-1, 1]) { fl(s * 5.3, s * 4.9, 1.5, 24, '#3f8f88'); q(s * 11, 0, 2, s * 11, 6.6, 26, '#d8c6a4'); } for (let d = 6; d < 25; d += 4.5) fl(-6, 6, d, d + 0.35, '#caa35c', 6.2);
  q(-11, 0, 26, 11, 6.6, 26, '#dccbaa'); q(-4.9, 0, 25, 4.9, 0.8, 25, '#2f7f79'); let l = g.createLinearGradient(0, Yp(3.95, 25), 0, Yp(0.8, 25)); l.addColorStop(0, '#9be8f0'); l.addColorStop(1, '#1a7fa8'); q(-4.4, 0.8, 25, 4.4, 3.95, 25, l); for (const [x, y, c] of [[-3, 1.2, '#ff7f8a'], [-2, 1, '#ffc04a'], [2.6, 1.3, '#d088e6'], [3.5, 1.1, '#ff9a5a'], [-1, 2.6, '#ffd24a'], [1.2, 2.2, '#ff8a3a'], [0.3, 3.1, '#ffffff']]) { g.fillStyle = c; g.beginPath(); g.ellipse(X(x, 25), Yp(y, 25), w * 0.012, w * 0.008, 0, 0, 6.3); g.fill(); }
  poly([...Array.from({ length: 13 }, (_, i) => [X(-4.9 + (i * 9.8) / 12, 25), Yp(4.1 + 1.8 * Math.sin((i / 12) * Math.PI), 25)])], '#2c7a74');
  for (const s of [-1, 1]) for (let i = 4; i >= 0; i--) { const d = 5.4 + i * 4.5, d2 = d + 4.5; if (i < 4) { g.strokeStyle = '#c79a4c'; g.lineWidth = Math.max(1.5, (0.09 * F) / d); g.beginPath(); for (let k = 0; k <= 12; k++) { const t = k / 12, D = d + (d2 - d) * t, y = 3.35 + 1.75 * Math.sin(t * Math.PI); k ? g.lineTo(X(s * 6.2, D), Yp(y, D)) : g.moveTo(X(s * 6.2, D), Yp(y, D)); } g.stroke(); } const a = X(s * 6.2 - 0.31, d), b = X(s * 6.2 + 0.31, d); g.fillStyle = '#f6eddc'; g.fillRect(a, Yp(3.35, d), b - a, Yp(0, d) - Yp(3.35, d)); g.fillStyle = '#c79a4c'; g.fillRect(a - 2, Yp(3.45, d), b - a + 4, Math.max(2, Yp(3.3, d) - Yp(3.45, d))); }
  fl(-1.3, 1.3, 1.2, 7, '#c4a673'); fl(-1.15, 1.15, 1.2, 6.8, '#356f6c'); g.fillStyle = '#caa35c'; g.beginPath(); g.ellipse(cx, Yp(0, 14), (3 * F) / 14, (3 * F) / 14 * 0.13, 0, 0, 6.3); g.fill(); g.fillStyle = '#4c9790'; g.beginPath(); g.ellipse(cx, Yp(0, 14), (2.6 * F) / 14, (2.6 * F) / 14 * 0.12, 0, 0, 6.3); g.fill();
  for (const [x, d] of [[-4.1, 14.5], [4.1, 14.5], [-3.7, 8], [3.7, 8]]) { const px = X(x, d), z = F / d; g.fillStyle = '#e8dcc4'; g.fillRect(px - z * 0.42, Yp(0.6, d), z * 0.84, Yp(0, d) - Yp(0.6, d)); g.strokeStyle = '#8f7354'; g.lineWidth = z * 0.2; g.beginPath(); g.moveTo(px, Yp(0.6, d)); g.lineTo(px + z * 0.12, Yp(3.8, d)); g.stroke(); g.lineWidth = z * 0.13; for (let i = 0; i < 11; i++) { const a = Math.PI * (1.08 - (i / 10) * 1.16), dx = Math.cos(a), dy = Math.sin(a); g.strokeStyle = i % 2 ? '#4e8a4a' : '#3a6f3c'; g.beginPath(); g.moveTo(px + z * 0.12, Yp(3.8, d)); g.quadraticCurveTo(px + dx * z * 0.9, Yp(4.1 + dy * 0.7, d), px + dx * z * 1.5, Yp(3.2 + dy * 0.9, d)); g.stroke(); } }
  for (const d of [18, 10]) { const z = F / d, y = Yp(4.75, d); g.strokeStyle = '#c79a4c'; g.lineWidth = Math.max(1, z * 0.05); g.beginPath(); g.moveTo(cx, Yp(6.6, d)); g.lineTo(cx, y); g.stroke(); g.beginPath(); g.ellipse(cx, y, z * 1.35, z * 0.24, 0, 0, 6.3); g.stroke(); l = g.createRadialGradient(cx, y, 0, cx, y, z * 2.2); l.addColorStop(0, 'rgba(255,240,200,.6)'); l.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = l; g.fillRect(cx - z * 2.2, y - z * 2.2, z * 4.4, z * 4.4); g.fillStyle = '#fffbe8'; for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.beginPath(); g.arc(cx + Math.cos(a) * z * 1.35, y + Math.sin(a) * z * 0.24 - z * 0.12, z * 0.11, 0, 6.3); g.fill(); } }
}
export function resortSigns(env) {
  const b = env.signBoard; if (!b) return;
  { const p = HF.P(LOB.u0 + 0.105, 0); b.add(b.cell(512, 472, lobbyView, 512), new THREE.PlaneGeometry(3.2, 2.95), p[0], Y + 0.02 + 1.475, p[1], Math.PI - HF.heading(-1, 0), [0.62, 0.95]); }
  const put = (F, cell, u, v, y, w, h, du, dv, em = [0.12, 0.95]) => { const p = F.P(u, v); b.add(cell, new THREE.PlaneGeometry(w, h), p[0], y, p[1], Math.PI - F.heading(du, dv), em); };
  const isle = signCell(b, 1024, 220, 'אי הדקל', { bg: '#0F6B70', fg: '#FFF3D2' });
  put(GF, isle, -0.27, 0, SIGNY, 13, 2.8, -1, 0); put(GF, isle, 0.27, 0, SIGNY, 13, 2.8, 1, 0);
  const hot = signCell(b, 768, 150, 'מלון הדקל', { bg: '#137A78', fg: '#FFF3D2' });
  put(HF, hot, AR.u0 - 1.0, 0, Y + AR.top - 0.9, 13.2, 2.5, -1, 0); put(HF, hot, LOB.u0 - 6.62, 0, Y + 4.95, 5.4, 1.05, -1, 0);
  const mar = signCell(b, 768, 130, 'מרינת הדקל', { bg: '#1D3E66' });
  put(MF, mar, OFF[0], OFF[1] + 3.45, Y + 3.0, 5.4, 0.9, 0, 1); put(MF, mar, OFF[0], OFF[1] - 3.45, Y + 3.0, 5.4, 0.9, 0, -1);
  const ice = signCell(b, 640, 150, 'גלידה · קפה', { bg: '#C94A68', fg: '#FFFFFF', border: '#FFFFFF', sub: 'כשר למהדרין' });
  put(MF, ice, ICE[0], ICE[1] - 3.75, Y + 2.95, 3.1, 0.75, 0, -1); put(MF, ice, ICE[0], ICE[1] + 3.75, Y + 2.95, 3.1, 0.75, 0, 1);
}

export function marinaFar(g) {
  const F = MF; FAR_PARTS.length = 0;
  for (const u of PIERS) flat(g, rect(F, u - 1.2, 39, u + 1.2, PEND), DOCK - 0.12, WOOD, lit(0.2));
  flat(g, rect(F, QUAY.u0 + 0.5, 27, QUAY.u1 - 0.5, QUAY.v1 - 0.4), Y - 0.2, col('#CDBB98'), lit(0.12));
  for (const b of BERTHS) {
    const n = g.count;
    const p = rect(F, b.u - 3.4, b.v - 0.8, b.u + 3.4, b.v + 0.8); flat(g, p, WL + 0.45, WHITE, lit(0.35));
    face(g, q3(p[3], WL - 0.1), q3(p[2], WL - 0.1), q3(p[2], WL + 0.45), q3(p[3], WL + 0.45), dirOf(F, 0, 1), WHITE, lit(0.35));
    if (b.t === 'sail') for (const [du, dv] of [[0.12, 0], [0, 0.12]]) { const q = [F.P(b.u + b.sd * 0.7 - du, b.v - dv), F.P(b.u + b.sd * 0.7 + du, b.v + dv)], h = dirOf(F, dv ? -1 : 0, du ? 1 : 0); face3(g, q3(q[0], WL + 0.6), q3(q[1], WL + 0.6), q3(F.P(b.u + b.sd * 0.7, b.v), WL + 11), h, WHITE, lit(0.35)); }
    FAR_PARTS.push(['palm' + b.i, n, g.count]);
  }
  fbox(g, F, ...OFF, 8.4, 4.8, Y, 3.2, WHITE, lit(0.3), { topCol: TURQ });
  for (const e of [-1, 1]) fbox(g, GF, 0, e * GATE.hw, 0.8, 0.8, Y, 8.4, TURQ, lit(0.9), { topCol: GOLD });
}

/** העבודות של הגרסה הקרובה */
export function resortJobs(mats) {
  const h = HF.P(6, 0), m = MF.P(0, 24), b = MF.P(0, 62);
  return [
    { name: 'marina', x: m[0], z: m[1], r: 50, mat: mats.facade, shadow: true, vis: 480, fn: buildQuay },
    { name: 'marina-docks', x: b[0], z: b[1], r: 50, mat: mats.facade, vis: 480, fn: buildDocks },
    { name: 'marina-boats', x: b[0], z: b[1], r: 50, mat: mats.facade, shadow: true, vis: 480, fn: buildBoats, parts: NEAR_PARTS },
    { name: 'marina-pave', x: m[0], z: m[1], r: 50, mat: mats.ground, vis: 420, fn: buildQuayGround },
    { name: 'hotel', x: h[0], z: h[1], r: 40, mat: mats.facade, shadow: true, vis: 620, fn: buildHotel },
    { name: 'hotel-yard', x: h[0], z: h[1], r: 48, mat: mats.facade, shadow: true, vis: 420, fn: buildHotelYard },
    { name: 'hotel-pave', x: h[0], z: h[1], r: 48, mat: mats.ground, vis: 420, fn: buildHotelGround },
  ];
}

/** ההתנגשויות והמשטחים שהולכים עליהם (בעליית המשחק) */
export function resortColliders(env) {
  const deck = (F, a, b, w, ya, yb = ya) => { const p = F.P(...a), q = F.P(...b); env.addDeck({ ei: -1, ax: p[0], az: p[1], bx: q[0], bz: q[1], ya, yb, w, ext: false }); };
  const ringBox = (F, P, y0, y1, id) => { const R = P.map((p) => F.P(...p)), x = R.map((p) => p[0]), z = R.map((p) => p[1]); env.addCollider({ minX: Math.min(...x), maxX: Math.max(...x), minZ: Math.min(...z), maxZ: Math.max(...z), h: y1 - y0, y0, y1, id }, R); };
  // המלון: האגפים, רגלי הקשת, אולם הכניסה, עמודי החופה והמזרקה
  for (const sd of [1, -1]) TIERS.forEach(([a, b, n], k) => {
    const id = 'palm:hotel' + (sd > 0 ? 'e' : 'w') + k, t = topOf(n);
    ringBox(HF, wedge(sd, a, b), Y, t, id);
    for (const f of [0.25, 0.75]) colLine(env, HF, pol(RI + 1.2, (a + (b - a) * f) * sd), pol(RO - 1.2, (a + (b - a) * f) * sd), 1.7, 0, t, id + f);
  });
  for (const e of [-1, 1]) colLine(env, HF, [AR.u0 + 1.3, e * 8.8], [AR.u1 - 1.3, e * 8.8], 1.75, 0, Y + AR.top, 'palm:arch' + e);
  ringBox(HF, [[LOB.u0, -AR.w], [LOB.u1, -AR.w], [LOB.u1, AR.w], [LOB.u0, AR.w]], Y, Y + LOB.h, 'palm:lobby'); for (const u of [LOB.u0 + 1.2, LOB.u1 - 1.2]) colLine(env, HF, [u, -AR.w], [u, AR.w], 1.1, 0, Y + LOB.h, 'palm:lobby' + Math.round(u));
  for (const e of [-1, 1]) for (const u of [LOB.u0 - 5.9, LOB.u0 - 3]) { const p = HF.P(u, e * 4.4); colAt(env, p[0], p[1], 0.3, 0.3, 0, Y + 4, 'palm:canopy' + e + Math.round(u)); }
  { const c = HF.P(FOUNT, 0); for (const [a, b] of [[4.9, 2.0], [3.6, 3.6], [2.0, 4.9]]) colAt(env, c[0], c[1], a, b, 0, 4, 'palm:fountain' + a); }
  const T = POOLB, W = T.pool, yt = Y + 0.3, um = (W[2] + T.u1) / 2, hw = (T.u1 - W[2]) / 2;
  deck(HF, [um, T.v0 + hw], [um, T.v1 - hw], hw, yt);
  for (const v of [T.v0 + 1.35, T.v1 - 1.35]) deck(HF, [T.u0 + 1.35, v], [T.u1 - 1.35, v], 1.35, yt);
  for (let u = W[0] + 1.6; u < W[2] - 0.5; u += 2.6) colLine(env, HF, [u, W[1] + 1.4], [u, W[3] - 1.4], 1.4, 0, yt + 1.2, 'palm:pool' + Math.round(u));
  POOLRAIL.forEach(([a, b], i) => colLine(env, HF, a, b, 0.3, 0, yt + 1.2, 'palm:poolrail' + i));
  { const p = HF.P(...POOLBAR); colAt(env, p[0], p[1], 1.1, 1.2, 0, yt + 3, 'palm:poolbar'); }
  // המרינה: הרציף היבש, הגשרונים, הרציפים הצפים והזרועות
  const Q = QUAY, yq = Y + 0.05; deck(MF, [Q.u0 + 3.2, Q.v1 - 3.2], [Q.u1 - 3.2, Q.v1 - 3.2], 3.2, yq); for (const u of [Q.u0 + 1, Q.u1 - 1]) for (const v of [Q.v0 + 1, Q.v1 - 1]) deck(MF, [u, v], [u, v], 1.4, yq);
  for (const u of PIERS) {
    deck(MF, [u, 31.9], [u, 38.9], 1.0, Y, DOCK); deck(MF, [u, 40], [u, PEND + 1], 1.5, DOCK); deck(MF, [u - 4.7, PEND + 1.3], [u + 4.7, PEND + 1.3], 1.3, DOCK);
    for (const v of ARMS) deck(MF, [u - 11.3, v], [u + 11.3, v], 0.7, DOCK);
    for (const e of [-1, 1]) colLine(env, MF, [u + e * 1.35, 32.4], [u + e * 1.35, 38.2], 0.3, -1, Y + 1.1, 'palm:gang' + u + e);
  }
  quayRails().forEach(([a, b], i) => colLine(env, MF, a, b, 0.35, 0, Y + 1.2, 'palm:quay' + i));
  registerBoats(); // r6-moored: הסירות עצמן עוצרות סירות דרך boats/moored.js — רק מי שעוד קשורה במקום
  colLine(env, MF, [OFF[0] - 2.6, OFF[1]], [OFF[0] + 2.6, OFF[1]], 2.4, 0, Y + 6, 'palm:marina-office'); { const c = MF.P(...ICE); colAt(env, c[0], c[1], 2.4, 2.4, 0, Y + 4, 'palm:kiosk'); }
  for (const [i, t] of TABLES.entries()) { const p = MF.P(...t); colAt(env, p[0], p[1], 0.5, 0.5, 0, Y + 2, 'palm:table' + i); }
  for (const e of [-1, 1]) { const p = GF.P(0, e * GATE.hw); colAt(env, p[0], p[1], 1.2, 1.2, 0, Y + 10, 'palm:gate' + e); }
}
