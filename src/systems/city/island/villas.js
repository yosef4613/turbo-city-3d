// שכונת הווילות של אי הדקל (r4-island): 190 מגרשים — שישה דגמים ועוד וילה גדולה בקצה כל ענף, חצרות, מזחים וסירות.
// job אחד לכל ענף; הבנייה במחולל (yield אחרי כל וילה), החומר — mats.facade בלבד. המידות המשותפות — villaspec.js.
// הכול במסגרת המגרש [u, y, v]: u לאורך הכביש (האגף הנמוך והחניה בצד +u), v מהכביש אל הים, y מעל הרמה.
// ב-low אין רעש ואין מרקמים עדינים: היופי בא מהצללית, מהצבע ומהצללה בקודקודים (קיר כהה למטה, מרפסת כהה ליד הבית).
import { col, mixCol } from '../geo.js';
import { K } from '../materials.js';
import { addMooring, addPier } from '../../../shared/moorings.js'; // r6-moored
import { PALM } from '../../../shared/palm.js';
import { villaLooks, gateOf, ENTR, FOUNT } from './villaspec.js';
import { VILLA_BOATS } from '../../../shared/villa_boats.js'; // r7-villas
import { boatSpec } from './boatspec.js';
import { DRIVE } from '../../../shared/villa_cars.js';
import { OPEN_LOTS } from '../../../shared/homes.js';
import { TERR, TERR_TIP, DOCK, LIP, lotFrame, frameXZ, dockLine } from './decks.js';

const PI = Math.PI, SEA = 0.25 - PALM.Y; // פני המים במסגרת המגרש
const P0 = [K.PLAIN, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], TILE = [K.TILES, 0, 3, 0], RIB = [K.METAL, 0, 3, 0];
const lit = (a) => [K.PLAIN, 0, 3, a];
const C = {
  white: col('#FCFAF4'), cream: col('#EFE6D4'), under: col('#BCA98A'), wood: col('#A87647'), woodD: col('#7E5634'), deck: col('#C08E5C'), dark: col('#2B2F33'),
  trav: col('#EADFC8'), stone: col('#D9C8A5'), path: col('#DCCFB6'), hedge: col('#4F8A3C'), hedgeL: col('#74AC4E'), cyp: col('#2F6238'), pink: col('#D4568C'), pinkL: col('#EC8FB2'),
  pool: col('#1DB4CC'), poolL: col('#6ADDE2'), lamp: col('#FFCF87'), pave: col('#CBBFA9'), cloth: col('#FFFDF6'), teal: col('#2E9AA0'), coral: col('#E8694A'), navy: col('#22415F'), sun: col('#F2B63C'),
  glass: col('#33454F'), rail: col('#CFE2E4'), pile: col('#6B4F38'), iron: col('#3A3D40'),
};
const PIER = col('#D8D2C6');
const mul = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];

// ---------- חלונות: סוג VILLA (חדר אמיתי מאחורי הזכוכית), עם זרע שנבחר כך שאין מפרץ אטום והאור ידוע מראש ----------
const fr = (x) => x - Math.floor(x);
const h31 = (x, y, z) => { let a = fr(x * 0.1031), b = fr(y * 0.1030), c = fr(z * 0.0973); const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
const SEEDS = [];
function seeds(n, on) {
  const key = n * 2 + on;
  if (!SEEDS[key]) {
    const good = [], ok = [];
    for (let s = 1; s < 100; s++) {
      let solid = false, l = 0, d = 0;
      for (let c = 0; c < n; c++) { if (h31(s, c, 3) < 0.36) solid = true; const r = h31(s, c, 0); if (r < 0.3) l++; else if (r > 0.62) d++; }
      if (solid) continue;
      ok.push(s);
      if (on ? l >= Math.ceil(n * 0.5) : d === n) good.push(s);
    }
    SEEDS[key] = good.length ? good : ok.length ? ok : [1];
  }
  return SEEDS[key];
}

// ---------- העט: פאות במסגרת המגרש, עם צבע ואור לילה לכל קודקוד ----------
class Pen {
  constructor(g) { this.g = g; this.F = null; this.y = PALM.Y; this.k = 0; }
  at(F, y = PALM.Y) { this.F = F; this.y = y; return this; }
  w(p) { const F = this.F; return [F.ox + F.ux * p[0] + F.dx * p[2], this.y + p[1], F.oz + F.uz * p[0] + F.dz * p[2]]; }
  // מצולע קמור (3–8 נקודות מקומיות [u,y,v]); n — רמז לכיוון הנורמל; c — צבע או צבע לכל נקודה; fac — [u,v] לכל נקודה; em — אור לילה לכל נקודה; nn — נורמל לכל נקודה (החלקה)
  poly(pts, n, c, par = P0, fac = null, em = null, nn = null) {
    const g = this.g, F = this.F, W = pts.map((p) => this.w(p)), m = W.length;
    const dir = (q) => [F.ux * q[0] + F.dx * q[2], q[1], F.uz * q[0] + F.dz * q[2]];
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < m; i++) { const a = W[i], b = W[(i + 1) % m]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const L = Math.hypot(nx, ny, nz); if (L < 1e-7) return;
    nx /= L; ny /= L; nz /= L;
    const h = dir(n), back = nx * h[0] + ny * h[1] + nz * h[2] < 0;
    if (back) { nx = -nx; ny = -ny; nz = -nz; }
    const each = Array.isArray(c[0]);
    const put = (i) => {
      const p = W[i], q = each ? c[i] : c, f = fac ? fac[i] : ZF, N = nn ? dir(nn[i]) : null;
      g.v(p[0], p[1], p[2], N ? N[0] : nx, N ? N[1] : ny, N ? N[2] : nz, q[0], q[1], q[2], f[0], f[1], par[0], par[1], par[2], em ? em[i] : par[3]);
    };
    for (let i = 1; i + 1 < m; i++) { put(0); if (back) { put(i + 1); put(i); } else { put(i); put(i + 1); } }
  }
  // קיר/פאה אנכית מ-(u0,v0) ל-(u1,v1): הצללה מלמטה למעלה, ואור גינה רך בלילה
  wall(u0, v0, u1, v1, y0, y1, n, c, o = {}) {
    const lo = mul(c, o.lo ?? 0.82), hi = mul(c, o.hi ?? 1), L = Math.hypot(u1 - u0, v1 - v0), e = o.em ?? 0;
    const par = o.par || P0, k = o.k || 1;
    this.poly([[u0, y0, v0], [u1, y0, v1], [u1, y1, v1], [u0, y1, v0]], n, [lo, lo, hi, hi], par, par === P0 ? null : [[0, o.f0 ?? 0], [L * k, o.f0 ?? 0], [L * k, (o.f0 ?? 0) + y1 - y0], [0, (o.f0 ?? 0) + y1 - y0]], par === P0 && e ? [e, e, e * 0.15, e * 0.15] : null);
  }
  // תיבה: f — הפאות: r כביש, s ים, l שמאל, e ימין, t למעלה, b למטה
  box(u0, u1, v0, v1, y0, y1, c, o = {}) {
    const f = o.f || 'rslet';
    if (f.includes('r')) this.wall(u0, v0, u1, v0, y0, y1, [0, 0, -1], c, o);
    if (f.includes('s')) this.wall(u0, v1, u1, v1, y0, y1, [0, 0, 1], c, o);
    if (f.includes('l')) this.wall(u0, v0, u0, v1, y0, y1, [-1, 0, 0], c, o);
    if (f.includes('e')) this.wall(u1, v0, u1, v1, y0, y1, [1, 0, 0], c, o);
    if (f.includes('t')) this.flat(u0, u1, v0, v1, y1, o.top || c, o.topPar || P0, o.topK);
    if (f.includes('b')) this.flat(u0, u1, v0, v1, y0, o.bot || mul(c, 0.6), P0, 0, -1);
  }
  flat(u0, u1, v0, v1, y, c, par = P0, k = 0, up = 1) {
    // k > 0: קרשים לאורך v (k פסים למטר); k < 0: לאורך u
    const fc = k > 0 ? [[u0 * k, 0], [u1 * k, 0], [u1 * k, 1], [u0 * k, 1]] : k < 0 ? [[-v0 * k, 0], [-v0 * k, 1], [-v1 * k, 1], [-v1 * k, 0]] : null;
    this.poly([[u0, y, v0], [u1, y, v0], [u1, y, v1], [u0, y, v1]], [0, up, 0], c, par, fc);
  }
  // זכוכית: side r/s/l/e, המישור במקום at; n מפרצים; arch — ראש חצי עגול. lit: 1 דולק ברוב הערב, 0 כבוי
  glass(side, at, a0, a1, y0, y1, n = 1, on = 1, arch = false) {
    const s = seeds(n, on ? 1 : 0), seed = s[(this.k++ * 7 + (this.id | 0) * 3) % s.length];
    const sea = side === 's' || side === 'r', sg = side === 's' || side === 'e' ? 1 : -1, q = at + 0.045 * sg;
    const N = sea ? [0, 0, sg] : [sg, 0, 0], F = this.F;
    // f.x גדל בכיוון המשיק של השיידר (T = (-Nz, 0, Nx)) — כך העומק של החדר נכון
    const nw = [F.ux * N[0] + F.dx * N[2], F.uz * N[0] + F.dz * N[2]], ax = sea ? [F.ux, F.uz] : [F.dx, F.dz];
    const fwd = ax[0] * -nw[1] + ax[1] * nw[0] > 0;
    const fh = (y1 - y0) / 0.8, H = (a, y) => { const t = 0.105 + ((n - 0.21) * (a - a0)) / (a1 - a0); return [fwd ? t : n - t, 0.05 * fh + (y - y0)]; };
    const pt = (a, y) => (sea ? [a, y, q] : [q, y, a]);
    const par = [K.VILLA, seed, fh, 0], S = [[a0, y0], [a1, y0]];
    if (arch) { const r = (a1 - a0) / 2, c = (a0 + a1) / 2, yc = y1 - r; for (let i = 0; i <= 8; i++) { const t = (i / 8) * PI; S.push([c + Math.cos(t) * r, yc + Math.sin(t) * r]); } } else S.push([a1, y1], [a0, y1]);
    this.poly(S.map((p) => pt(p[0], p[1])), N, n > 1 ? PIER : C.dark, par, S.map((p) => H(p[0], p[1])));
  }
  // לוח צבוע על קיר (דלת, תריס, חיפוי)
  panel(side, at, a0, a1, y0, y1, c, par = P0, k = 0, off = 0.04) {
    const sea = side === 's' || side === 'r', sg = side === 's' || side === 'e' ? 1 : -1, q = at + off * sg, pt = (a, y) => (sea ? [a, y, q] : [q, y, a]);
    this.poly([pt(a0, y0), pt(a1, y0), pt(a1, y1), pt(a0, y1)], sea ? [0, 0, sg] : [sg, 0, 0], c, par, k ? (k > 0 ? [[a0 * k, 0], [a1 * k, 0], [a1 * k, 1], [a0 * k, 1]] : [[-y0 * k, 0], [-y0 * k, 1], [-y1 * k, 1], [-y1 * k, 0]].map((_, i) => [-(i < 2 ? y0 : y1) * k, 1])) : null);
  }
  // גג ארבע שיפועים עם כרכוב ותחתית
  hip(u0, u1, v0, v1, y, rh, c, over = 0.5, f = 'rsleb') {
    const a = u0 - over, b = u1 + over, d = v0 - over, e = v1 + over, t = 0.16;
    const alongU = b - a >= e - d, ins = Math.min(b - a, e - d) / 2, yr = y + rh;
    const cu = (a + b) / 2, cv = (d + e) / 2;
    const R0 = alongU ? [a + ins, yr, cv] : [cu, yr, d + ins], R1 = alongU ? [b - ins, yr, cv] : [cu, yr, e - ins];
    const sl = Math.hypot(ins, rh), dk = mul(c, 0.86), lt = mul(c, 1.12);
    const A = [a, y, d], B = [b, y, d], D = [b, y, e], E = [a, y, e];
    const face = (p, q, tops, n, L) => this.poly([p, q, ...tops], n, [dk, dk, ...tops.map(() => lt)], TILE, [[0, 0], [L, 0], ...(tops.length > 1 ? [[L - ins, sl], [ins, sl]] : [[L / 2, sl]])]);
    if (alongU) { face(A, B, [R1, R0], [0, 1, -1], b - a); face(E, D, [R1, R0], [0, 1, 1], b - a); face(A, E, [R0], [-1, 1, 0], e - d); face(B, D, [R1], [1, 1, 0], e - d); }
    else { face(A, E, [R1, R0], [-1, 1, 0], e - d); face(B, D, [R1, R0], [1, 1, 0], e - d); face(A, B, [R0], [0, 1, -1], b - a); face(E, D, [R1], [0, 1, 1], b - a); }
    this.box(a, b, d, e, y - t, y, C.white, { f, lo: 0.9, bot: C.under });
  }
  // גג גמלון: הרכס לאורך u או v; משולשי הקיר בקצוות
  gable(u0, u1, v0, v1, y, rh, c, wc, along = 'u', over = 0.45, wpar = P0) {
    const U = along === 'u', pt = (a, yy, b) => (U ? [a, yy, b] : [b, yy, a]);
    const [a0, a1, b0, b1] = U ? [u0, u1, v0, v1] : [v0, v1, u0, u1], m = (b0 + b1) / 2, hw = (b1 - b0) / 2, drop = (rh * over) / hw, sl = Math.hypot(hw + over, rh + drop), L = a1 - a0 + 2 * over;
    const dk = mul(c, 0.86), lt = mul(c, 1.12), th = 0.14;
    for (const sg of [-1, 1]) {
      const e = m + sg * (hw + over), n = pt(0, 1, sg);
      const q = [pt(a0 - over, y - drop, e), pt(a1 + over, y - drop, e), pt(a1 + over, y + rh, m), pt(a0 - over, y + rh, m)];
      this.poly(q, n, [dk, dk, lt, lt], TILE, [[0, 0], [L, 0], [L, sl], [0, sl]]);
      this.poly(q.map((p) => [p[0], p[1] - th, p[2]]), [-n[0], -1, -n[2]], C.under);
      this.poly([q[0], q[1], [q[1][0], q[1][1] - th, q[1][2]], [q[0][0], q[0][1] - th, q[0][2]]], pt(0, 0, sg), C.white);
      for (const a of [0, 1]) { const p = q[a], r = q[a ? 2 : 3]; this.poly([p, r, [r[0], r[1] - th, r[2]], [p[0], p[1] - th, p[2]]], pt(a ? 1 : -1, 0, 0), C.white); }
    }
    for (const [a, s] of [[a0, -1], [a1, 1]]) this.poly([pt(a, y, b0), pt(a, y, b1), pt(a, y + rh - 0.02, m)], pt(s, 0, 0), wc, wpar, wpar === P0 ? null : [[0, 11.7], [(2 * hw) / 2.6, 11.7], [hw / 2.6, 11.7 + rh]]);
  }
  // עמוד/מוט: מנסרה בת n צלעות עם נורמלים חלקים
  prism(u, v, r0, r1, y0, y1, n, c, o = {}) {
    const q = (i, r, y) => { const a = ((i + 0.5) / n) * 2 * PI; return [u + Math.cos(a) * r, y, v + Math.sin(a) * r]; };
    const N = (i) => { const a = ((i + 0.5) / n) * 2 * PI; return [Math.cos(a) * 0.96, 0.28 * (r1 < r0 ? 1 : 0), Math.sin(a) * 0.96]; };
    const lo = mul(c, o.lo ?? 0.8);
    for (let i = 0; i < n; i++) {
      const a = ((i + 1) / n) * 2 * PI, nh = [Math.cos(a), 0.01, Math.sin(a)], nn = o.sharp ? null : [N(i), N(i + 1), N(i + 1), N(i)];
      const par = o.par || P0;
      if (r1 > 0) this.poly([q(i, r0, y0), q(i + 1, r0, y0), q(i + 1, r1, y1), q(i, r1, y1)], nh, [lo, lo, c, c], par, par[0] === K.TILES ? [[i, 0], [i + 1, 0], [i + 1, 3], [i, 3]] : null, null, nn);
      else this.poly([q(i, r0, y0), q(i + 1, r0, y0), [u, y1, v]], nh, [lo, lo, c], par, par[0] === K.TILES ? [[i * r0 * 0.8, 0], [(i + 1) * r0 * 0.8, 0], [(i + 0.5) * r0 * 0.8, Math.hypot(r0, y1 - y0)]] : null, null, nn && nn.slice(0, 3));
      if (o.cap && r1 > 0) this.poly([q(i, r1, y1), q(i + 1, r1, y1), [u, y1, v]], [0, 1, 0], o.cap, P0);
    }
    if (o.under) this.poly(Array.from({ length: n }, (_, i) => q(i, r0, y0)), [0, -1, 0], o.under);
  }
  // שיח: כיפה נמוכה וחלקה (15 משולשים)
  bush(u, v, r, h, c, y = 0) {
    const n = 5, A = (i) => { const a = ((i + 0.5) / n) * 2 * PI; return [Math.cos(a), Math.sin(a)]; }, P = (q, k, yy) => [u + q[0] * r * k, yy, v + q[1] * r * k], lo = mul(c, 0.6), md = mul(c, 0.95), hi = mul(c, 1.18);
    for (let i = 0; i < n; i++) {
      const a = A(i), b = A(i + 1), s = y + h * 0.62, N = (q, k) => [q[0] * k, Math.sqrt(1 - k * k), q[1] * k];
      this.poly([P(a, 1, y - 0.05), P(b, 1, y - 0.05), P(b, 0.8, s), P(a, 0.8, s)], [a[0] + b[0], 0.3, a[1] + b[1]], [lo, lo, md, md], P0, null, null, [N(a, 0.98), N(b, 0.98), N(b, 0.7), N(a, 0.7)]);
      this.poly([P(a, 0.8, s), P(b, 0.8, s), [u, y + h, v]], [0, 1, 0], [md, md, hi], P0, null, null, [N(a, 0.7), N(b, 0.7), [0, 1, 0]]);
    }
  }
  // גדר חיה: חתך טרפז
  hedge(u0, u1, v0, v1, h, y = 0) {
    const t = 0.09, a = C.hedge, b = C.hedgeL, lo = mul(a, 0.62), y0 = y - 0.12, y1 = y + h;
    const A = [[u0, y0, v0], [u1, y0, v0], [u1, y0, v1], [u0, y0, v1]], B = [[u0 + t, y1, v0 + t], [u1 - t, y1, v0 + t], [u1 - t, y1, v1 - t], [u0 + t, y1, v1 - t]], N = [[0, 0.2, -1], [1, 0.2, 0], [0, 0.2, 1], [-1, 0.2, 0]];
    for (const i of [0, 1, 3]) { const j = (i + 1) % 4; this.poly([A[i], A[j], B[j], B[i]], N[i], [lo, lo, a, a]); } // הגב מוסתר מאחורי הצמח
    this.poly(B, [0, 1, 0], [b, mul(b, 0.9), b, mul(b, 1.08)]);
  }
  // עמוד קטן עם נורה בראש
  bollard(u, v, y = 0, h = 0.7) { this.prism(u, v, 0.07, 0.07, y - 0.05, y + h, 3, C.iron); this.prism(u, v, 0.15, 0, y + h, y + h + 0.26, 4, C.lamp, { par: LAMP, lo: 1, sharp: true }); }
  // קשתות פתוחות אל הים: קיר בעובי d עם n פתחים
  arcade(u0, u1, v, d, y0, y1, n, pier, c) {
    const bay = (u1 - u0 - pier) / n, r = (bay - pier) / 2, yc = y1 - 0.42 - r, lo = mul(c, 0.86);
    for (let i = 0; i <= n; i++) { const a = u0 + i * bay; this.box(a, a + pier, v - d, v, y0, y1, c, { f: 'sle', em: 0.35 }); }
    for (let i = 0; i < n; i++) {
      const a = u0 + i * bay + pier, m = a + r; let q = null;
      for (let k = 0; k <= 4; k++) { const t = PI - (k / 4) * PI, u = m + Math.cos(t) * r, y = yc + Math.sin(t) * r; if (q) this.poly([[q[0], q[1], v], [u, y, v], [k === 4 ? a + 2 * r : u, y1, v], [k === 1 ? a : q[0], y1, v]], [0, 0, 1], [lo, lo, c, c]); q = [u, y]; }
    }
  }
}
const ZF = [0, 0];

// ---------- דגמי הווילות ----------
const EM = 0.3; // אור גינה על הקירות בלילה (בבסיס)
const shutters = (p, side, at, a0, a1, y0, y1, c, w = 0.42) => { p.panel(side, at, a0 - w - 0.03, a0 - 0.03, y0, y1, c, P0, 0, 0.06); p.panel(side, at, a1 + 0.03, a1 + w + 0.03, y0, y1, c, P0, 0, 0.06); };
// מעקה עמודונים מ-(u0,v0) אל (u1,v1): פס תחתון, פס עליון ועמודונים; urn — כדור על עמוד הפינה
function rail(p, u0, v0, u1, v1, y, h = 0.85) {
  const U = Math.abs(u1 - u0) > Math.abs(v1 - v0), L = U ? Math.abs(u1 - u0) : Math.abs(v1 - v0), a = Math.min(u0, u1), b = Math.max(u0, u1), c = Math.min(v0, v1), d = Math.max(v0, v1), n = Math.max(2, Math.round(L / 0.42));
  const bar = (q, y0, y1) => p.box(U ? a : a - q, U ? b : b + q, U ? c - q : c, U ? d + q : d, y0, y1, C.white, { f: 'rsletb', lo: 0.9 });
  bar(0.09, y, y + 0.1); bar(0.12, y + h - 0.12, y + h);
  for (let i = 1; i < n; i++) { const t = i / n; p.prism(a + (b - a) * t, c + (d - c) * t, 0.075, 0.055, y + 0.1, y + h - 0.12, 4, C.white, { lo: 0.86 }); }
}
function urn(p, u, v, y) { p.box(u - 0.2, u + 0.2, v - 0.2, v + 0.2, y - 0.95, y + 0.06, C.white, { f: 'rslet', lo: 0.9 }); p.prism(u, v, 0.12, 0.24, y + 0.06, y + 0.3, 6, C.trav, { cap: C.trav }); p.bush(u, v, 0.27, 0.36, C.hedgeL, y + 0.26); }
// דקל: גזע מתעקל מעט וכפות מתקפלות, נראות משני הצדדים
function palmTree(p, u, v, h, q) {
  const lean = 0.25 * q, tr = col('#9A7B55'); p.prism(u, v, 0.24, 0.16, -0.1, h * 0.5, 6, tr, { lo: 0.7 }); p.prism(u + lean * 0.3, v, 0.16, 0.13, h * 0.48, h, 6, tr, { lo: 0.95 });
  const U = u + lean * 0.3, n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI + q, R = 2.15 + (i % 3) * 0.2, c = Math.cos(a), s = Math.sin(a), at = (r, w, y) => [U + c * r - s * w, h + y, v + s * r + c * w], K1 = i % 2 ? C.hedge : C.hedgeL, K2 = mul(K1, 0.6);
    for (const k of [-1, 1]) for (const n1 of [1, -1]) { const A = at(0, 0, 0), B = at(R * 0.5, 0, 0.42), D = at(R * 0.45, 0.36 * k, 0.12), E = at(R, 0, -0.55); p.poly([A, B, D], [0, n1, 0], n1 > 0 ? K1 : K2); p.poly([B, E, D], [c * 0.3 * n1, n1, s * 0.3 * n1], n1 > 0 ? K1 : K2); }
  }
}
// מזרקה עגולה בחזית הארמון: בריכה, שתי קערות וסילונים. המקום — FOUNT (villaspec.js), וההתנגשות ב-index.js
function fountain(p) {
  const v = FOUNT.v, n = 14, ring = (r, y) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 2 * PI) * r, y, v + Math.sin((i / n) * 2 * PI) * r]);
  p.prism(0, v, FOUNT.r, FOUNT.r, 0, 0.5, n, C.white, { cap: C.white, lo: 0.8 }); p.poly(ring(FOUNT.r - 0.2, 0.525), [0, 1, 0], C.pool, lit(1.0));
  p.prism(0, v, 0.3, 0.18, 0.5, 1.25, 8, C.white); p.prism(0, v, 0.2, 0.62, 1.2, 1.48, 12, C.white, { cap: C.poolL }); p.prism(0, v, 0.13, 0.1, 1.48, 2.05, 6, C.white); p.prism(0, v, 0.1, 0.34, 2.0, 2.2, 10, C.white, { cap: C.poolL });
  p.prism(0, v, 0.07, 0, 2.2, 2.95, 5, C.poolL, { lo: 1 });
  const W = col('#D6F4F6');
  for (const [r0, y0, r1, y1, k, m] of [[0.62, 1.48, 0.88, 0.53, 8, 0.07], [0.34, 2.2, 0.5, 1.49, 6, 0.05]]) for (let i = 0; i < k; i++) { const a = ((i + 0.5) / k) * 2 * PI, c = Math.cos(a), s = Math.sin(a), q = (r, w, y) => [c * r - s * w, y, v + s * r + c * w]; for (const g of [1, -1]) p.poly([q(r0, -m, y0), q(r0, m, y0), q((r0 + r1) / 2 + 0.06, m, y0 - (y0 - y1) * 0.35), q(r1, m, y1), q(r1, -m, y1), q((r0 + r1) / 2 + 0.06, -m, y0 - (y0 - y1) * 0.35)], [c * g, 0.2 * g, s * g], W); }
}
// דלת כניסה סגורה: מסגרת בהירה, כנף קרשים וידית, ופנס קיר שמאיר בלילה; arch — ראש חצי עגול
const door = (p, at, u, w, h, c, arch = false) => {
  const fr = (r, y1, col0, off) => { const S = [[u - r, 0], [u + r, 0]]; if (arch) for (let i = 0; i <= 4; i++) { const t = (i / 4) * PI; S.push([u + Math.cos(t) * r, y1 - r + Math.sin(t) * r]); } else S.push([u + r, y1], [u - r, y1]); p.poly(S.map((q) => [q[0], q[1], at - off]), [0, 0, -1], col0, off > 0.05 ? RIB : P0, S.map((q) => [q[0] * 3, 1])); };
  fr(w / 2 + 0.12, h + 0.12, C.white, 0.035); fr(w / 2, h, c, 0.075);
  p.panel('r', at, u + w * 0.3, u + w * 0.3 + 0.07, 0.95, 1.25, C.sun, P0, 0, 0.11);
  p.panel('r', at, u - w / 2 - 0.44, u - w / 2 - 0.28, 1.75, 2.15, C.lamp, LAMP, 0, 0.09);
};
const garage = (p, at, u0, u1, h, c) => { p.panel('r', at, u0, u1, 0, h, c, RIB, -2.2, 0.07); };

const MODELS = [
  // 0 — ים־תיכונית: רעפים, קשתות, לוג'ה אל הים ואגף נמוך
  function med(p, L) {
    const w = L.wall, t = L.roof;
    p.box(-6, 1.6, -3, 3, -0.2, 6, w, { f: 'rsle', em: EM });
    p.hip(-6, 1.6, -3, 3, 6, 1.75, t);
    p.box(1.6, 6, -2.6, 2.6, -0.2, 3.2, w, { f: 'rse', em: EM });
    p.hip(1.6, 6, -2.6, 2.6, 3.2, 1.35, t, 0.4, 'rseb');
    p.glass('e', 6, -0.9, 0.9, 0.9, 2.4, 1, 1);
    garage(p, -2.6, 2.6, 5.3, 2.3, C.wood);
    // כניסה מקושתת עם גגון רעפים
    p.box(-3.5, -0.9, -3.75, -3, -0.2, 3, w, { f: 'rle', em: EM });
    p.poly([[-3.8, 2.95, -4.05], [-0.6, 2.95, -4.05], [-0.6, 3.75, -3], [-3.8, 3.75, -3]], [0, 1, -1], t, TILE, [[0, 0], [3.2, 0], [3.2, 1.3], [0, 1.3]]);
    door(p, -3.75, -2.2, 1.3, 2.5, L.shut, true);
    for (const a of [-5, -0.4]) { p.glass('r', -3, a - 0.45, a + 0.45, 3.9, 5.2, 1, a < -1); shutters(p, 'r', -3, a - 0.45, a + 0.45, 3.9, 5.2, L.shut); }
    // אל הים: לוג'ה של שלוש קשתות ומעליה מרפסת
    p.glass('s', 3, -5.6, 1.2, 0.1, 2.6, 3, 1);
    p.arcade(-6, 1.6, 3.98, 0.4, 0, 3.05, 3, 0.42, w);
    p.box(-6.1, 1.7, 3, 4.04, 3.05, 3.2, C.white, { f: 'slet', top: C.trav });
    p.box(-6, 1.6, 3.8, 3.98, 3.2, 4, w, { f: 'rst', top: C.white });
    for (const a of [-4.9, -2.2, 0.5]) p.glass('s', 3, a - 0.65, a + 0.65, 3.25, 5.5, 1, a !== -2.2, true);
    p.glass('s', 2.6, 2.4, 5.2, 0.1, 2.6, 2, 1);
    p.glass('l', -6, -0.7, 0.7, 3.8, 5.2, 1, 0); 
    p.box(-5, -4.2, -0.9, -0.2, 6.4, 8, w, { f: 'rslet', top: t, lo: 0.95 });
  },
  // 1 — מודרנית לבנה: הקומה העליונה תלויה מעל קומת קרקע נסוגה מאבן, קיר זכוכית במסגרת עמוקה
  function cantilever(p, L) {
    const w = L.wall, s = L.acc;
    p.box(-4.4, 3.4, -2.5, 2.5, -0.2, 3, s, { f: 'rsl', em: 0.5 });
    p.box(3.05, 6.1, -2.9, 2.7, -0.2, 3.02, s, { f: 'rslet', top: L.roof, par: RIB, k: 2.4, lo: 0.9 });
    p.panel('r', -2.9, 3.9, 5.7, 0, 2.3, C.white, RIB, -2.2, 0.05);
    // הקופסה העליונה
    p.box(-6.2, 3.1, -3.6, 3.95, 3, 6.4, w, { f: 'rle', lo: 0.94 });
    p.flat(-6.2, 3.1, -3.6, 3.95, 3, mul(w, 0.62), P0, 0, -1);
    p.flat(-6.2, 3.1, -3.6, 3.95, 6.4, L.roof);
    for (const [a, b, c, d] of [[-6.2, 3.1, 6.05, 6.4], [-6.2, 3.1, 3, 3.3], [-6.2, -5.85, 3.3, 6.05], [2.75, 3.1, 3.3, 6.05]]) p.panel('s', 3.95, a, b, c, d, w, P0, 0, 0);
    p.wall(-5.85, 3.05, -5.85, 3.95, 3.3, 6.05, [1, 0, 0], mul(w, 0.9)); p.wall(2.75, 3.05, 2.75, 3.95, 3.3, 6.05, [-1, 0, 0], mul(w, 0.9));
    p.flat(-5.85, 2.75, 3.05, 3.95, 3.3, C.deck); p.flat(-5.85, 2.75, 3.05, 3.95, 6.05, C.wood, P0, 0, -1);
    p.wall(-5.85, 3.05, 2.75, 3.05, 3.3, 6.05, [0, 0, 1], C.dark);
    p.glass('s', 3.05, -5.8, 2.7, 3.32, 6.03, 3, 1);
    p.wall(-5.85, 3.85, 2.75, 3.85, 3.3, 4.2, [0, 0, 1], C.rail, { lo: 0.75 });
    p.glass('s', 2.5, -4.1, 3.1, 0.1, 2.85, 3, 1);
    // אל הכביש: סרט חלונות, פיר אבן אנכי וכניסה
    p.glass('r', -3.6, -5.6, -1.6, 4.2, 5.4, 2, 1);
    p.box(0.6, 1.5, -3.95, 1, -0.2, 7.1, s, { f: 'rslet', lo: 0.85, em: 0.45 });
    door(p, -2.5, -1.2, 1.3, 2.4, C.wood);
    p.glass('l', -6.2, -1.6, 1.8, 3.9, 5.6, 1, 1);
    p.glass('e', 3.1, -1.4, 1.6, 4, 5.6, 1, 0); p.glass('e', 6.1, -0.8, 1, 1, 2.3, 1, 1);
    for (const v of [-3.2, 3.4]) p.prism(-5.7, v, 0.13, 0.13, 0, 3, 4, C.white);
  },
  // 2 — שתי קומות עם מרפסת גג ופרגולה מעץ
  function pergola(p, L) {
    const w = L.wall, wd = L.r(9) < 0.5 ? C.wood : C.white;
    p.box(-6, 1, -3, 3.1, -0.2, 6.2, w, { f: 'rsle', em: EM });
    p.box(-6.25, 1.25, -3.25, 3.35, 6.2, 6.5, C.white, { f: 'rsletb', top: L.roof, lo: 0.92 });
    p.box(1, 6, -2.8, 3, -0.2, 3.1, w, { f: 'rse', em: EM });
    p.flat(1, 6, -2.8, 3, 3.1, C.deck, RIB, 3);
    for (const [a, b, c, d, n] of [[1, -2.8, 6, -2.8, [0, 0, 1]], [6, -2.8, 6, 3, [1, 0, 0]], [1, 3, 6, 3, [0, 0, 1]]]) { p.wall(a, b, c, d, 3.05, 3.85, n, w, { lo: 0.95 }); p.wall(a, b, c, d, 3.05, 3.85, n.map((x) => -x), mul(w, 0.85)); }
    // הפרגולה
    for (const [u, v] of [[5.7, -2.5], [5.7, 2.7], [1.3, 2.7]]) p.prism(u, v, 0.12, 0.12, 3.1, 5.5, 3, wd);
    for (const v of [-2.5, 2.7]) p.box(1, 6.15, v - 0.07, v + 0.07, 5.5, 5.72, wd, { f: 'rsb' });
    for (let i = 0; i < 6; i++) { const u = 1.35 + i * 0.86; p.flat(u, u + 0.2, -2.85, 3.05, 5.76, wd); p.flat(u, u + 0.2, -2.85, 3.05, 5.755, mul(wd, 0.7), P0, 0, -1); }
    garage(p, -2.8, 2.2, 5.2, 2.3, wd === C.white ? C.teal : C.white);
    p.box(-4, -1.1, -3.95, -3, 2.75, 2.95, wd, { f: 'rletb' });
    door(p, -3, -2.5, 1.2, 2.3, L.shut);
    for (const a of [-4.7, -0.5]) { p.glass('r', -3, a - 0.5, a + 0.5, 3.8, 5.3, 1, a > -1); shutters(p, 'r', -3, a - 0.5, a + 0.5, 3.8, 5.3, L.shut); }
    p.glass('s', 3.1, -5.5, 0.5, 0.1, 2.6, 3, 1);
    p.box(-5.8, 0.8, 3.1, 4, 2.95, 3.12, C.white, { f: 'sletb', top: C.trav });
    p.wall(-5.8, 3.96, 0.8, 3.96, 3.12, 4, [0, 0, 1], C.rail, { lo: 0.78 }); p.wall(-5.8, 3.96, 0.8, 3.96, 3.12, 4, [0, 0, -1], mul(C.rail, 0.8));
    p.glass('s', 3.1, -5.2, 0.2, 3.2, 5.5, 2, 1);
    p.glass('s', 3, 1.8, 5.2, 0.1, 2.5, 2, 0);
    p.glass('l', -6, -1, 0.6, 3.8, 5.3, 1, 1); p.glass('e', 6, -0.9, 1.1, 0.8, 2.3, 1, 1); p.glass('e', 1, -0.8, 1, 3.15, 5.3, 1, 0);
  },
  // 3 — וילה עם מגדלון מתומן
  function turret(p, L) {
    const w = L.wall, t = L.roof;
    p.box(-6, 3.2, -2.3, 3.2, -0.2, 5.6, w, { f: 'rsle', em: EM });
    p.hip(-6, 3.2, -2.3, 3.2, 5.6, 1.7, t);
    p.box(3.2, 6, -0.6, 2.9, -0.2, 3, w, { f: 'rse', em: EM });
    p.hip(3.2, 6, -0.6, 2.9, 3, 1.2, t, 0.35, 'seb');
    p.glass('e', 6, 0.9, 2.1, 0.9, 2.3, 1, 1);
    // המגדלון: גוף, חגורה, חלונות סביב וגג מחודד
    p.prism(3.6, -1.2, 2, 2, -0.2, 8.1, 8, w, { lo: 0.84 });
    p.prism(3.6, -1.2, 2.5, 0, 8.05, 9.35, 8, t, { par: TILE, sharp: true, under: C.under, lo: 0.9 });
    const R = 2 * Math.cos(PI / 8);
    for (const [s, at, c, on] of [['r', -1.2 - R, 3.6, 1], ['e', 3.6 + R, -1.2, 1], ['l', 3.6 - R, -1.2, 0], ['s', -1.2 + R, 3.6, 1]]) p.glass(s, at, c - 0.62, c + 0.62, 6.2, 7.6, 1, on);
    p.glass('r', -1.2 - R, 2.95, 4.25, 3.1, 4.9, 1, 1);
    // כניסה עם גגון רעפים על שני עמודים
    p.box(-3.2, 0, -3.7, -2.3, 2.65, 2.85, C.white, { f: 'rleb' });
    p.poly([[-3.4, 2.85, -3.9], [0.2, 2.85, -3.9], [0.2, 3.6, -2.3], [-3.4, 3.6, -2.3]], [0, 1, -1], t, TILE, [[0, 0], [3.6, 0], [3.6, 1.8], [0, 1.8]]);
    for (const u of [-3, -0.2]) p.prism(u, -3.5, 0.14, 0.12, 0, 2.65, 5, C.white);
    door(p, -2.3, -1.6, 1.2, 2.25, L.shut);
    for (const a of [-4.8, -0.9]) { p.glass('r', -2.3, a - 0.45, a + 0.45, 3.85, 5, 1, a < -2); shutters(p, 'r', -2.3, a - 0.45, a + 0.45, 3.85, 5, L.shut); }
    p.glass('s', 3.2, -5.6, 0.6, 0.1, 2.5, 3, 1);
    p.box(-5.8, 0.8, 3.2, 4, 2.8, 2.97, C.white, { f: 'sletb', top: C.trav });
    p.wall(-5.8, 3.95, 0.8, 3.95, 2.97, 3.8, [0, 0, 1], C.white, { lo: 0.9 }); p.wall(-5.8, 3.95, 0.8, 3.95, 2.97, 3.8, [0, 0, -1], C.cream);
    for (const a of [-4.8, -2.5, -0.2]) p.glass('s', 3.2, a - 0.6, a + 0.6, 3.05, 5.1, 1, a !== -2.5, true);
    p.glass('s', 2.9, 3.7, 5.6, 0.1, 2.4, 1, 1);
    p.glass('l', -6, -0.6, 0.8, 3.6, 5, 1, 1);
  },
  // 4 — בית אבן בהיר: גמלונים, ארובת אבן, ומרפסת עץ מקורה אל הים
  function stone(p, L) {
    const w = L.wall, t = L.roof, ST = [K.PUNCHED, 3, 100, 11], o = { par: ST, k: 1 / 2.6, f0: 7.2, lo: 0.88 };
    p.box(-6, 6, -2.3, 2.7, -0.2, 4.4, w, { ...o, f: 'rsle' });
    p.gable(-6, 6, -2.3, 2.7, 4.4, 2.3, t, w, 'u', 0.45, ST);
    // גמלון הכניסה
    p.box(-4.6, -0.8, -3.6, -2.3, -0.2, 4.4, w, { ...o, f: 'rle' });
    p.gable(-4.6, -0.8, -3.6, 0.2, 4.4, 1.9, t, w, 'v', 0.35, ST);
    p.glass('r', -3.6, -3.35, -2.05, 3.05, 4.9, 1, 1, true);
    door(p, -3.6, -2.7, 1.3, 2.35, L.shut);
    for (const a of [0.9, 3.6]) { p.glass('r', -2.3, a - 0.55, a + 0.55, 1, 2.6, 1, a < 2); shutters(p, 'r', -2.3, a - 0.55, a + 0.55, 1, 2.6, L.shut); }
    // גמלון זכוכית אל הים
    p.box(0.9, 5.3, 2.7, 3.9, -0.2, 4.4, w, { ...o, f: 'sle' });
    p.gable(0.9, 5.3, 0.4, 3.9, 4.4, 1.95, t, w, 'v', 0.35, ST);
    p.glass('s', 3.9, 1.4, 4.8, 0.1, 2.6, 2, 1); p.glass('s', 3.9, 1.7, 4.5, 2.85, 5.1, 1, 1, true);
    // מרפסת מקורה
    p.poly([[-6.2, 2.75, 4.15], [0.7, 2.75, 4.15], [0.7, 3.65, 2.7], [-6.2, 3.65, 2.7]], [0, 1, 1], t, TILE, [[0, 0], [6.9, 0], [6.9, 1.7], [0, 1.7]]);
    p.poly([[-6.2, 2.65, 4.15], [0.7, 2.65, 4.15], [0.7, 3.55, 2.7], [-6.2, 3.55, 2.7]], [0, -1, -1], C.woodD);
    p.panel('s', 4.15, -6.2, 0.7, 2.6, 2.77, C.wood, P0, 0, 0);
    for (const u of [-5.9, -3.4, -0.9]) p.box(u - 0.1, u + 0.1, 3.8, 4, 0, 2.7, C.wood, { f: 'rsle' });
    p.glass('s', 2.7, -5.6, 0.2, 0.1, 2.5, 3, 1);
    p.box(5.95, 6.25, -1.1, 0.3, -0.2, 7.8, mul(w, 0.92), { ...o, f: 'rslet', top: C.stone });
    p.glass('l', -6, -0.8, 1.1, 1, 2.5, 1, 1); p.glass('e', 6, 0.8, 2, 1, 2.5, 1, 1);
  },
  // 5 — מודרנית: גג דק ונטוי שמרחף מעל הכול, מרפסת לכל האורך
  function thinroof(p, L) {
    const w = L.wall, s = L.acc;
    p.box(-5.4, 5.3, -2.8, 2.6, -0.2, 3, w, { f: 'rslet', em: EM, top: C.trav });
    // הגג: עולה אל הים
    const A = [-6.25, 6.25, -3.8, 4], y0 = 5.95, y1 = 6.95, T = 0.2, q = (u, v) => [u, v < 0 ? y0 : y1, v];
    const top = [q(A[0], A[2]), q(A[1], A[2]), q(A[1], A[3]), q(A[0], A[3])], bot = top.map((k) => [k[0], k[1] - T, k[2]]);
    p.poly(top, [0, 1, 0], L.roof); p.poly(bot, [0, -1, 0], C.wood);
    const NN = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; p.poly([bot[i], bot[j], top[j], top[i]], NN[i], C.white); }
    // הקומה העליונה, וקיר עץ/אבן שחוצה את שתי הקומות: ראש הקירות עולה עם הגג
    const slant = (a, b, c, d, lo, colr, e) => {
      const Y = (v) => y0 + ((v - A[2]) / (A[3] - A[2])) * (y1 - y0) - T * 0.6, k = mul(colr, 0.86), em = [e, e, e * 0.15, e * 0.15];
      for (const [v, n] of [[c, -1], [d, 1]]) p.poly([[a, lo, v], [b, lo, v], [b, Y(v), v], [a, Y(v), v]], [0, 0, n], [k, k, colr, colr], P0, null, em);
      for (const [u, n] of [[a, -1], [b, 1]]) p.poly([[u, lo, c], [u, lo, d], [u, Y(d), d], [u, Y(c), c]], [n, 0, 0], [k, k, colr, colr], P0, null, em);
    };
    slant(-5, 3.4, -2.7, 2.4, 3, w, 0.12); slant(3.4, 4.1, -3.1, 3, -0.2, s, 0.45);
    p.box(-6.1, 5.9, 2.4, 4, 2.9, 3.1, C.white, { f: 'sletb', top: C.deck, bot: C.wood });
    p.wall(-6.1, 3.94, 5.9, 3.94, 3.1, 4, [0, 0, 1], C.rail, { lo: 0.75 }); p.wall(-6.1, 3.94, 5.9, 3.94, 3.1, 4, [0, 0, -1], mul(C.rail, 0.8));
    for (const u of [-5.9, 0, 5.7]) p.box(u - 0.08, u + 0.08, 3.72, 3.88, 0, 6.7, C.white, { f: 'rsle' });
    p.glass('s', 2.6, -5, 3.1, 0.1, 2.8, 3, 1);
    p.glass('s', 2.4, -4.8, 3.2, 3.15, 5.9, 3, 1);
    garage(p, -2.8, 4.3 - 3.3, 3.2, 2.3, s);
    door(p, -2.8, -2.6, 1.3, 2.4, C.wood);
    p.box(-4.2, -1, -3.9, -2.8, 2.7, 2.88, C.white, { f: 'rletb' });
    p.glass('r', -2.7, -4.6, -0.6, 3.6, 5.4, 2, 1); p.glass('r', -2.7, 0.4, 2.8, 4.5, 5.4, 1, 0);
    p.glass('l', -5, -1.6, 1.4, 3.5, 5.6, 1, 1); p.glass('e', 5.3, -1.2, 1.2, 0.9, 2.5, 1, 1); p.glass('e', 3.4, -1.4, 1.2, 3.6, 5.6, 1, 0);
  },
  // 6 — קצה הענף: ארמון עם אגפים, אכסדרה אל הים; סגנון 0 — ארמון על הים (r9-homes: אכסדרת עמודים, מרפסת רחבה, מעקות וגג נמוך), 1 — מודרני
  function palace(p, L) {
    const w = L.wall, t = L.roof, M = L.style === 1;
    const win = (side, at, a, b, y0, y1, n, on) => { if (!M) p.panel(side, at, a - 0.16, b + 0.16, y0 - 0.16, y1 + 0.18, C.trav, P0, 0, 0.02); p.glass(side, at, a, b, y0, y1, n, on); };
    p.box(-4.2, 4.2, -4, 3.6, -0.2, 7, w, { f: 'rsle', em: 0.4 });
    for (const s of [-1, 1]) {
      const a = s < 0 ? -8.2 : 4.2, b = s < 0 ? -4.2 : 8.2, o = s < 0 ? 'l' : 'e';
      p.box(a, b, -3, 3, -0.2, 3.8, w, { f: s < 0 ? 'rsl' : 'rse', em: 0.4 });
      if (M) p.box(a - (s < 0 ? 0.25 : 0), b + (s < 0 ? 0 : 0.25), -3.25, 4, 3.8, 4.1, C.white, { f: 'rsletb', top: L.roof, bot: C.wood });
      else { // האגף: כרכוב, מרפסת גג ומעקה עמודונים
        const c = a - (s < 0 ? 0.3 : 0), d = b + (s < 0 ? 0 : 0.3), e = s * 8.35;
        p.box(c, d, -3.3, 3.3, 3.8, 4.06, C.white, { f: 'rsletb', top: C.trav, bot: C.under });
        rail(p, c + 0.12, -3.15, d - 0.12, -3.15, 4.06); rail(p, c + 0.12, 3.15, d - 0.12, 3.15, 4.06); rail(p, e, -3.15, e, 3.15, 4.06);
        for (const v of [-3.15, 3.15]) urn(p, e, v, 5);
      }
      p.glass('s', 3, a + 0.4, b - 0.4, 0.1, 3, 2, 1); p.glass(o, s * 8.2, -1.2, 1.2, 0.8, 2.9, 1, s > 0); p.glass(o, s * 4.2, -1, 1, 5.2, 6.5, 1, 1);
      if (M) for (const u of [-1, 1]) p.glass('r', -3, (a + b) / 2 + u - 0.45, (a + b) / 2 + u + 0.45, 0.8, 2.9, 1, u > 0); else win('r', -3, (a + b) / 2 - 1.3, (a + b) / 2 + 1.3, 0.75, 2.95, 2, s > 0);
    }
    if (M) { p.box(-5.2, 5.2, -4.6, 5, 7, 7.28, C.white, { f: 'rsletb', top: L.roof, bot: C.wood }); p.box(-1.7, -0.9, -4.5, 2, -0.2, 8.2, L.acc, { f: 'rslet', em: 0.5 }); } else {
      // כרכוב כפול, מעקה סביב הגג וגג רעפים נמוך מאחוריו
      p.box(-4.4, 4.4, -4.2, 3.8, 6.72, 6.9, C.trav, { f: 'rsleb' });
      p.box(-4.75, 4.75, -4.55, 4.15, 6.95, 7.25, C.white, { f: 'rsletb', top: C.trav, bot: C.under });
      for (const v of [-4.38, 3.98]) rail(p, -4.58, v, 4.58, v, 7.25); for (const u of [-4.58, 4.58]) { rail(p, u, -4.38, u, 3.98, 7.25); for (const v of [-4.38, 3.98]) urn(p, u, v, 8.2); }
      p.hip(-3.1, 3.1, -2.9, 2.5, 7.5, 1.05, t, 0.35, 'rsle');
    }
    // האכסדרה: עמודים, גג־מרפסת ומעקה
    p.box(-4.6, 4.6, 3.6, 5.45, 3.6, 3.9, C.white, { f: 'sletb', top: C.trav });
    for (let i = 0; i < 5; i++) p.prism(-4.2 + i * 2.1, 5.05, 0.2, 0.17, 0, 3.6, 6, C.white, { lo: 0.88 });
    if (M) { p.wall(-4.6, 5.4, 4.6, 5.4, 3.9, 4.8, [0, 0, 1], C.rail, { lo: 0.86 }); p.wall(-4.6, 5.4, 4.6, 5.4, 3.9, 4.8, [0, 0, -1], C.cream); }
    else { rail(p, -4.5, 5.33, 4.5, 5.33, 3.9); for (const u of [-4.5, 4.5]) rail(p, u, 3.6, u, 5.33, 3.9); }
    p.glass('s', 3.6, -3.9, 3.9, 0.1, 3.3, 3, 1);
    p.glass('s', 3.6, -3.9, 3.9, 4, M ? 6.8 : 6.4, 3, 1);
    // הכניסה: אכסדרת עמודים ומעליה מרפסת רחבה (או גגון דק)
    if (M) { for (const u of [-1.3, 2.5]) p.prism(u, -5.1, 0.22, 0.19, 0, 3.4, 6, C.white, { lo: 0.88 }); p.box(-0.9, 2.9, -5.4, -4, 3.4, 3.62, C.white, { f: 'rletb' }); } else {
      for (const u of [-4, -1.75, 1.75, 4]) {
        p.box(u - 0.32, u + 0.32, -5.77, -5.13, -0.1, 0.32, C.trav, { f: 'rslet' });
        p.prism(u, -5.45, 0.24, 0.2, 0.32, 3.22, 10, C.white, { lo: 0.9 });
        p.box(u - 0.3, u + 0.3, -5.75, -5.15, 3.2, 3.45, C.white, { f: 'rsleb' });
      }
      p.box(-4.5, 4.5, -5.95, -4, 3.45, 3.8, C.white, { f: 'rletb', top: C.trav, bot: C.under, em: 0.5 });
      rail(p, -4.36, -5.82, 4.36, -5.82, 3.8); for (const u of [-4.36, 4.36]) { rail(p, u, -5.82, u, -4, 3.8); urn(p, u, -5.82, 4.75); }
      p.flat(-4.4, 4.4, -5.9, -4, 0.08, C.trav);
    }
    door(p, -4, M ? 1 : 0, 1.7, 2.9, C.wood);
    if (M) for (const a of [-3.1, 3.1]) p.glass('r', -4, a - 0.5, a + 0.5, 4.3, 6.1, 1, 1);
    else { win('r', -4, -1.15, 1.15, 3.95, 6.3, 2, 1); for (const a of [-2.95, 2.95]) win('r', -4, a - 0.8, a + 0.8, 3.95, 6.3, 1, 1); for (const a of [-2.95, 2.95]) win('r', -4, a - 0.75, a + 0.75, 0.75, 2.8, 1, a > 0); }
  },
];
// הכניסה של כל דגם (u), והקצה האחורי של הבית
const GAR = [[2.5, 5.4], [3.8, 5.8], [2.1, 5.3], null, null, [0.9, 3.3], null];

// ---------- החצר ----------
function parasol(p, u, v, y, c) {
  p.prism(u, v, 0.045, 0.045, y, y + 2.3, 3, C.white);
  const n = 5, R = 1.5, y0 = y + 2.05, y1 = y + 2.6;
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI, A = [u + Math.cos(a) * R, y0, v + Math.sin(a) * R], B = [u + Math.cos(b) * R, y0, v + Math.sin(b) * R]; p.poly([A, B, [u, y1, v]], [Math.cos(a), 1, Math.sin(a)], i % 2 ? C.cloth : c); }
  p.poly(Array.from({ length: n }, (_, i) => [u + Math.cos((i / n) * 2 * PI) * (R - 0.02), y0 - 0.01, v + Math.sin((i / n) * 2 * PI) * (R - 0.02)]), [0, -1, 0], mul(c, 0.7));
}
// שיזוף: מושב וגב מורם, מכוון אל הים
function lounger(p, u, v, y, c, q) {
  const w = 0.36, s = y + 0.34, b = y + 0.82;
  p.poly([[u - w, s, v - 0.35], [u + w, s, v - 0.35], [u + w, s, v + 1.05], [u - w, s, v + 1.05]], [0, 1, 0], c);
  p.poly([[u - w, s, v - 0.35], [u + w, s, v - 0.35], [u + w, b, v - 0.95], [u - w, b, v - 0.95]], [0, 1, 1], mul(c, 1.06));
  p.wall(u + q * w, v - 0.35, u + q * w, v + 1.05, y, s, [q, 0, 0], C.wood);
  p.wall(u - w, v + 1.05, u + w, v + 1.05, y, s, [0, 0, 1], C.wood);
}
// השבילים של הרכבים (shared/villa_cars.js): בית רגיל — רצועה מהמדרכה עד מאחורי הרכב, לאורך הבית; ארמון — רחבה משני צדי סוף הסמטה.
// שתי רצועות בהירות מתחת לגלגלים ושפה בהירה — השביל נראה כמו שביל גם כשהרכב נסע
const PAVE2 = mul(C.pave, 0.86), DR = DRIVE.y;
function drives(p, L, tip, gaps) {
  if (tip) {
    for (const s of [-1, 1]) {
      p.poly([[s * 3.2, DR, -7.2], [s * 12.4, DR, -7.2], [s * 14.2, DR, -9.4], [s * 14.2, DR, -15.6], [s * 4.6, DR, -16.2]], [0, 1, 0], [C.pave, C.pave, C.pave, PAVE2, PAVE2]);
      p.poly([[s * 3.2, DR, -7.2], [s * 12.4, DR, -7.2], [s * 12.4, DR + 0.05, -6.95], [s * 3.2, DR + 0.05, -6.95]], [0, 1, -0.4], C.white);
    }
    return;
  }
  for (const c of L.cars) {
    const q = c.u * L.flip, h = DRIVE.half, v1 = c.v + c.len / 2 + 0.5, a = Math.max(q - h, 6.3), b = q + h, F = DRIVE.v0;
    p.flat(a, b, F, v1, DR, [PAVE2, PAVE2, C.pave, C.pave]);
    for (const k of [-0.78, 0.78]) p.flat(q + k - 0.3, q + k + 0.3, F, v1 - 0.3, DR + 0.012, C.trav);
    p.flat(b, b + 0.12, F, v1, DR + 0.05, C.white);
    gaps.push([a - 0.15, 20]);
  }
}
function yard(p, v, L, hasDock, tip) {
  const T = tip ? TERR_TIP : TERR, y = T.y, wood = L.r(11) < 0.55, eu = tip ? (L.style ? 1 : 0) : ENTR[L.type];
  // המרפסת מעל החוף: קיר תומך, שפה לבנה, רצפה (כהה ליד הבית)
  const top = wood ? C.deck : C.trav, sh = mul(top, 0.62), par = wood ? RIB : P0;
  p.box(-T.u, T.u, T.v0, T.v1, -T.s, y, C.stone, { f: 'sle', lo: 0.7, em: 0.25 });
  p.panel('s', T.v1 + LIP, -T.u, T.u, y - 0.18, y, C.white, P0, 0, 0);
  const vm = tip ? 6 : 4.5, fq = (a, b, ca, cb) => p.poly([[-T.u, y, a], [T.u, y, a], [T.u, y, b], [-T.u, y, b]], [0, 1, 0], [ca, ca, cb, cb], par, [[0, 0], [T.u * 2 * 3, 0], [T.u * 2 * 3, 1], [0, 1]]);
  fq(T.v0, vm, sh, top); fq(vm, T.v1 + 0.12, top, top);
  // הבריכה: שפה לבנה, מים בהירים בקצוות; זוהרת בלילה
  const [a0, a1, b0, b1] = tip ? [-6.6, -1.6, 6.5, 9.7] : L.r(12) < 0.3 ? [-5.3, -1.5, 4.75, 7.15] : [-5.4, -1.35, 4.9, 6.95], py = y + 0.05;
  p.flat(a0 - 0.28, a1 + 0.28, b0 - 0.28, b1 + 0.28 > T.v1 ? T.v1 + 0.1 : b1 + 0.28, py, C.white);
  p.poly([[a0, py + 0.04, b0], [a1, py + 0.04, b0], [a1, py + 0.04, b1], [a0, py + 0.04, b1]], [0, 1, 0], [C.pool, C.poolL, C.pool, C.poolL], lit(1.1));
  // פינת השיזוף
  const pc = [C.coral, C.teal, C.sun, C.navy][Math.floor(L.r(13) * 4)], x = tip ? 4.4 : 3.6, vv = tip ? 7.8 : 5.7;
  lounger(p, x - 0.85, vv, y, C.cloth, -1); lounger(p, x + 0.85, vv, y, C.cloth, 1); parasol(p, x, vv - 0.4, y, pc);
  p.prism(T.u - 0.3, T.v1 - 0.25, 0.17, 0, y, y + 0.42, 4, C.lamp, { par: LAMP, lo: 1, sharp: true });
  // מדרגות אל המזח
  if (hasDock && !tip) { const n = DOCK.steps, h = (y - DOCK.y) / n; for (let i = 0; i < n; i++) { const q = y - h * (i + 0.5), a = T.v1 + LIP + i * DOCK.run; p.box(-1.08, 1.08, a - 0.02, a + DOCK.run, q - h, q, C.trav, { f: 'st', lo: 0.8 }); }
    const e = T.v1 + LIP + n * DOCK.run; for (const k of [-1.1, 1.1]) p.poly([[k, y - 1.1, T.v1], [k, DOCK.y - 0.24, e], [k, DOCK.y + 0.08, e], [k, y - 0.02, T.v1 + LIP]], [k, 0, 0], C.trav); }
  // החזית: שביל, חניה, שער נמוך וגדר חיה
  const F = tip ? -13.8 : -6.32, H0 = tip ? -6.9 : -5.35, E = tip ? 8 : 6.6, gw = tip ? 1.6 : 0.95, hf = tip ? -4 : -3;
  p.flat(eu - gw + 0.1, eu + gw - 0.1, F, hf, 0.1, C.path); 
  const gaps = [[eu - gw - 0.3, eu + gw + 0.3]];
  if (!tip && GAR[L.type]) { const [a, b] = GAR[L.type]; p.flat(a - 0.1, b + 0.1, F, -2.6, 0.06, C.pave); gaps.push([a - 0.25, b + 0.25]); }
  drives(p, L, tip, gaps);
  gaps.sort((a, b) => a[0] - b[0]);
  let u = -E;
  const wallFront = L.modern;
  for (const [a, b] of [...gaps, [E, E]]) { if (a - u > 1.2) { if (wallFront) { p.box(u, Math.min(a, E), H0, H0 + 0.3, -0.1, 0.75, C.white, { f: 'rlet', lo: 0.85, em: 0.35 }); } else p.hedge(u, Math.min(a, E), H0, H0 + 0.6, 1.05); } u = Math.max(u, b); }
  for (const s of [-1, 1]) { const q = eu + s * (gw + 0.14), z = H0 + 0.25; p.box(q - 0.18, q + 0.18, z - 0.18, z + 0.18, -0.1, 1.35, wallFront ? L.acc : L.wall, { f: 'rle' }); p.prism(q, z, 0.3, 0, 1.35, 1.68, 4, C.lamp, { par: LAMP, lo: 1, sharp: true, }); }
  // שער הגינה: שתי כנפי עץ סגורות, קורה ומנעול
  // בית שקונים (shared/homes.js): השער פתוח, שתי הכנפיים צמודות לשביל
  if (OPEN_LOTS.has(v.id)) { const G = gateOf(L, tip), z = G.v, wd = L.modern ? L.acc : C.wood; for (const s of [-1, 1]) { const u = G.u + s * (G.w - 0.02); p.box(u - 0.04, u + 0.04, z, z + G.w - 0.05, 0.14, 1.12, wd, { f: 'rslet', lo: 0.8 }); } }
  else { const G = gateOf(L, tip), z = G.v, wd = L.modern ? L.acc : C.wood; p.box(G.u - G.w - 0.02, G.u - 0.015, z - 0.04, z + 0.04, 0.14, 1.12, wd, { f: 'rst', lo: 0.8 }); p.box(G.u + 0.015, G.u + G.w + 0.02, z - 0.04, z + 0.04, 0.14, 1.12, wd, { f: 'rst', lo: 0.8 }); p.panel('r', z - 0.04, G.u - G.w, G.u + G.w, 0.82, 0.92, mul(wd, 0.7), P0, 0, 0.012); p.panel('r', z - 0.04, G.u - 0.09, G.u + 0.09, 0.6, 0.78, C.sun, P0, 0, 0.03); }
  // צמחים: ברושים (סגנון קלאסי) או שיחים מעוגלים, ובוגנוויליה על הקיר
  const e2 = tip ? 7.6 : 5.9;
  if (tip && !L.modern) { for (const [q, z, h] of [[-9.9, -4.4, 6.6], [9.9, -4.4, 6.9], [-6.1, -5.1, 5.3], [6.1, -5.1, 5.0]]) palmTree(p, q, z, h, q < 0 ? 1 : -1); fountain(p); for (const q of [-7.4, 7.4]) p.bush(q, -4, 0.7, 0.95, q < 0 ? C.pink : C.pinkL); }
  else if (!L.modern) { for (const q of [-e2, eu + 1.75]) p.prism(q, -3.75, 0.42, 0, 0, 3.6 + L.r(q | 0) * 0.8, 4, C.cyp, { lo: 0.75 }); } else p.bush(-e2 + 0.5, -4.1, 0.75, 1.3, C.hedgeL);
  if (L.r(17) < 0.6) p.bush(-T.u - 0.35, T.v0 + 0.5, 0.75, 1.15, L.r(14) < 0.6 ? C.pink : C.hedge, 0.05);
  if (L.r(15) < 0.2) p.bush(eu - 1.6, tip ? -5.2 : -4.15, 0.6, 1.05, L.r(16) < 0.5 ? C.pinkL : C.hedgeL);
}

// ---------- המזח ----------
function dock(p, D, tip) {
  const w = DOCK.w, y = DOCK.y, c = C.deck, lo = mul(c, 0.86); let v1 = D.v1;
  p.flat(-w, w, D.v0 - 0.02, v1, y, [lo, lo, c, c], RIB, -3.4);
  p.box(-w, w, D.v0, v1, y - 0.24, y - 0.002, C.woodD, { f: 'sle', lo: 0.8 });
  if (tip) { p.flat(-3, 3, v1, v1 + 3, y, c, RIB, 3.4); p.box(-3, 3, v1, v1 + 3, y - 0.24, y - 0.002, C.woodD, { f: 'rsle', lo: 0.8 }); v1 += 3; }
  const W = tip ? 2.8 : w;
  for (const s of [-1, 1]) { p.prism(s * (W + 0.05), v1 - 0.25, 0.14, 0.14, -4.2, y + 0.7, 3, C.pile, { cap: C.white }); p.prism(s * (w - 0.1), (D.v0 + D.v1) / 2, 0.14, 0.14, -4.2, y - 0.1, 3, C.pile); }
  p.bollard(0.75, v1 - 0.2, y, 1.15);
  // הכבש מהחול: דק משופע שעולים בו בלי מדרגה (אותם מספרים כמו dockDecks)
  if (tip) return;
  const s = D.side, a = s * D.u1, b = s * w, r = DOCK.rw;
  p.poly([[a, D.y0, D.vf - r], [b, y - 0.01, D.vr - r], [b, y - 0.01, D.vr + r], [a, D.y0, D.vf + r]], [0, 1, 0], c, RIB, [[0, 0], [D.u1 * 2.4, 0], [D.u1 * 2.4, 1], [0, 1]]);
  for (const q of [-r, r]) p.poly([[a, D.y0 - 0.16, D.vf + q], [b, y - 0.24, D.vr + q], [b, y - 0.01, D.vr + q], [a, D.y0, D.vf + q]], [0, 0, q], C.woodD);
}

// ---------- הסירות (r7-villas): לפי ערך הבית (shared/villa_boats.js), מצוירות מהדגמים האמיתיים (boatdraw.js) ----------
const BOATS_AT = new Map(); // מגרש → [{ id, x, z, h, type, … }]
for (const [id, lot, type, color, stripe, design, engine, elec, u, v] of VILLA_BOATS) { if (!BOATS_AT.has(lot)) BOATS_AT.set(lot, []); BOATS_AT.get(lot).push({ id, u, v, type, color, stripe, design, engine, elec }); }
function lotBoats(v) {
  const F = lotFrame(v, 1), h = Math.atan2(F.dx, -F.dz); // החרטום אל הים
  return (BOATS_AT.get(v.id) || []).map((b) => { const [x, z] = frameXZ(F, b.u, b.v); return { ...boatSpec(b), id: b.id, x, z, h }; });
}
// המזח כמכשול לשיט, והסירות שלו ברישום
function registerDock(v, d, boats) {
  const F = lotFrame(v, 1), D = dockLine(v, d), end = D.v1 + (v.tip ? 3 : 0);
  addPier('villa' + v.id, [[-DOCK.w, D.v0], [DOCK.w, D.v0], [DOCK.w, end], [-DOCK.w, end]].map(([a, b]) => frameXZ(F, a, b)), 1.5);
  if (v.tip) addPier('villaT' + v.id, [[-3, D.v1], [3, D.v1], [3, end], [-3, end]].map(([a, b]) => frameXZ(F, a, b)), 1.5);
  for (const b of boats) addMooring(b);
}

/** וילה אחת עם החצר והמזח, לצילום (still.js) */
export function oneVilla(g, plan, id) {
  const p = new Pen(g), v = plan.lots.find((q) => q.id === id), L = villaLooks()[id], dk = plan.docks.find((d) => d.lot === id);
  p.id = id; p.k = 0; p.at(lotFrame(v, L.flip)); MODELS[L.type](p, L); yard(p, v, L, !!dk, v.tip); if (dk) { p.at(lotFrame(v, 1)); dock(p, dockLine(v, dk), v.tip); }
}

/** ה-jobs של הווילות: אחד לכל ענף (וילות, חצרות, מזחים וסירות) */
export function villaJobs({ env, plan, mats, ctx, draw }) {
  const looks = villaLooks(), docks = new Map(plan.docks.map((d) => [d.lot, d])), by = new Map(), boats = new Map();
  for (const v of plan.lots) { if (!by.has(v.fr)) by.set(v.fr, []); by.get(v.fr).push(v); }
  const jobs = [];
  for (const v of plan.lots) if (docks.has(v.id)) { boats.set(v.id, lotBoats(v)); registerDock(v, docks.get(v.id), boats.get(v.id)); }
  draw.request([...boats.values()].flat());
  for (const [f, lots] of by) {
    const parts = [], mine = lots.flatMap((v) => boats.get(v.id) || []), lod = { far: 0, near: 0, at: mine.map((b) => [b.x, b.z]) };
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const v of lots) { const F = lotFrame(v); a = Math.min(a, F.ox); c = Math.max(c, F.ox); b = Math.min(b, F.oz); d = Math.max(d, F.oz); }
    jobs.push({
      name: 'villas' + f, x: (a + c) / 2, z: (b + d) / 2, r: Math.hypot(c - a, d - b) / 2 + 12, mat: mats.facade, shadow: true, parts, lod: mine.length ? lod : null,
      ready: () => mine.every((s) => draw.ready(s)),
      fn: function* (g) {
        const p = new Pen(g); parts.length = 0;
        // הצלליות הרחוקות ראשונות, הפרטים מקרוב אחרונים — near.js מצייר טווח אחד לפי המרחק
        for (const s of mine) parts.push([s.id, ...draw.emit(g, s, s.x, s.z, s.h, 'far'), 'near0']);
        lod.far = g.count;
        yield;
        for (const v of lots) {
          const L = looks[v.id], dk = docks.get(v.id);
          p.id = v.id; p.k = 0;
          p.at(lotFrame(v, L.flip));
          MODELS[L.type](p, L);
          yield;
          yard(p, v, L, !!dk, v.tip);
          if (dk) { p.at(lotFrame(v, 1)); dock(p, dockLine(v, dk), v.tip); }
          yield;
        }
        lod.near = g.count;
        for (const s of mine) { parts.push([s.id, ...draw.emit(g, s, s.x, s.z, s.h, 'near'), 'near']); yield; }
      },
    });
  }
  void env; void ctx;
  return jobs;
}
