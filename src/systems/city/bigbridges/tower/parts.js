// גשר המגדלים — אבני הבניין: בונה (B) עם "חומרים" אפויים, קירות עם פתחים מקושתים, פרופילים, צריחונים, שרשרת ואדנים.
// הכול ברשת אחת ובחומר החזיתות של העיר — בלי חומר, שיידר, טקסטורה או אור חדשים.
//
// הטריקים (הכול סוגי K קיימים; ראו materials.js):
//  · אבן מסותתת (ash) — K.PUNCHED בווריאנט האבן, עם f.y שלילי וקומה "ענקית": השיידר מצייר נדבכים ומישקים אבל לא חלונות
//    ולא תריסים; הצבע מהקודקוד (עם AO). השיידר מכהה ×0.72 — מפוצה כאן.
//  · אבן/פלדה מוארת בלילה (fl) — K.RIBBON שבו כל הפיקסלים יושבים על שפת "החלון": חלק קטן ורציף מהמשטח זוהר בלילה כמו תאורת
//    הצפה מלמטה, וביום הצבע מפוצה (לכן ערכי צבע מעל 1 — Geo שומר אותם ב-Float32). העוצמה לכל קודקוד (0..0.5), וגוון האור לפי הזרע: חם, ניטרלי או תכלת.
//  · זכוכית (glass) — K.GLASS עם זרע שבו החדר דולק תמיד: משקפת שמיים ביום, חדר מואר בלילה.
import { col, mixCol } from '../../geo.js';
import { K } from '../../materials.js';

const FLH = 1e4;                                   // "קומה" ענקית: חצי מ"מ מעבר בשיידר = 2 מ' ב-f.y
const invSmooth = (m) => 0.5 - Math.sin(Math.asin(1 - 2 * m) / 3);
export const SEED = { WARM: 60, WARM2: 3219, SOFT: 2768, COOL: 2806 };
// זרעים שבהם החדר שמאחורי הזכוכית דולק בכל שעות הלילה
export const GLASS_SEEDS = [52, 75, 78, 132, 143, 254, 278, 294, 365, 382, 383, 393, 394, 450, 467, 493];

const lin = (c) => (typeof c === 'string' ? col(c) : c);
export const plain = (c) => ({ t: 0, c: lin(c), par: [K.PLAIN, 0, 3, 0], fl: 0 });
export const lamp = (c) => ({ t: 0, c: lin(c), par: [K.LAMP, 0, 3, 0], fl: 0 });
export const glow = (c) => ({ t: 0, c: lin(c), par: [K.GLOW, 0, 3, 0], fl: 0 });
export const ash = (c, seed = 1, bw = 1.25, bh = 0.62) => ({ t: 1, c: lin(c), par: [K.PUNCHED, seed, FLH, 11], fl: 0, ku: 0.327 / bw, kv: 0.4 / bh });
export const tiles = (c, seed = 1, k = 1) => ({ t: 3, c: lin(c), par: [K.TILES, seed, 3, 0], fl: 0, k });
/** fl — מספר או פונקציה של y: כמה מהמשטח מואר בלילה */
export const flood = (c, fl = 0.2, seed = SEED.WARM) => ({ t: 2, c: lin(c), par: [K.RIBBON, seed, FLH, 0], fl });
export const glass = (i = 0, c = '#9DB9C9') => ({ t: 4, c: lin(c), par: [K.GLASS, GLASS_SEEDS[((i % 16) + 16) % 16], 3.4, 1], fl: 0 });
export const mix = (a, b, t) => mixCol(lin(a), lin(b), t);
/** אותו חומר בגוון אחר */
export const tint = (m, k) => ({ ...m, c: [m.c[0] * k, m.c[1] * k, m.c[2] * k] });

const G0 = [0.6, 0.55 * 3.4];
/** בונה עם העתקה: מרכז (px, pz) וסיבוב 0 או 180 מעלות (s = ±1) — כך הכיוון של הפאות נשמר */
export class B {
  constructor(g, px = 0, pz = 0, s = 1) { this.g = g; this.px = px; this.pz = pz; this.s = s; }
  /** מרובע נגד כיוון השעון מבחוץ. ao — מספר או 4; uv — רק לזכוכית (u 0..1 לרוחב החלון, v 0..1 לגובה) */
  quad(m, a, b, c, d, ao = 1, uv = null) {
    const g = this.g; while (g.count + 6 > g.cap) g.grow();
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const L = Math.hypot(nx, ny, nz); if (L < 1e-7) return; nx /= L; ny /= L; nz /= L;
    const arr = typeof ao === 'number' ? null : ao;
    const put = (p, i) => {
      const k = arr ? arr[i] : ao, q = m.par; let r = m.c[0] * k, gg = m.c[1] * k, bl = m.c[2] * k, fu = 0, fv = 0;
      if (m.t === 1) { // אבן מסותתת: u לאורך הפאה, v — הגובה
        const h = Math.hypot(nx, nz) || 1; r /= 0.72; gg /= 0.72; bl /= 0.72;
        if (Math.abs(ny) > 0.8) { fu = p[0] * m.ku; fv = p[2] * m.kv; } else { fu = ((p[0] * nz - p[2] * nx) / h) * m.ku; fv = p[1] * m.kv; }
        fu += 40; fv -= 800;
      } else if (m.t === 2) {
        const e = Math.min(0.49, Math.max(0, (typeof m.fl === 'function' ? m.fl(p[1]) : m.fl) * k));
        r /= 1 - e; gg /= 1 - e; bl /= 1 - e; fu = 0.25; fv = FLH * (0.3 + 1e-4 * (2 * invSmooth(e) - 1));
      } else if (m.t === 3) {
        const h = Math.hypot(nx, nz) || 1; fu = ((p[0] * nz - p[2] * nx) / h) * m.k; fv = (p[1] / h) * m.k;
      } else if (m.t === 4) { fu = uv ? 0.08 + uv[i][0] * 0.84 : G0[0]; fv = uv ? (0.14 + uv[i][1] * 0.8) * 3.4 : G0[1]; }
      g.v(this.px + this.s * p[0], p[1], this.pz + this.s * p[2], this.s * nx, ny, this.s * nz, r, gg, bl, fu, fv, q[0], q[1], q[2], q[3]);
    };
    put(a, 0); put(b, 1); put(c, 2); put(a, 0); put(c, 2); put(d, 3);
  }
  tri(m, a, b, c, ao = 1) { // משולש = מרובע מנוון לא עובד בנורמל — מחשבים ישר
    const g = this.g, n0 = g.count; const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
    const k = typeof ao === 'number' ? ao : [ao[0], ao[1], ao[2], (ao[0] + ao[2]) / 2];
    this.quad(m, a, b, c, mid, k); if (g.count === n0 + 6) g.count = n0 + 3;
  }
  /** קורה ישרה בין שתי נקודות: רוחב w (אופקי) וגובה h; ends — עם פאות קצה */
  beam(m, p, q, w, h = w, ends = false, ao = 1) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, t = d.map((x) => x / L);
    let s = Math.abs(t[1]) > 0.98 ? [1, 0, 0] : [-t[2], 0, t[0]]; const sl = Math.hypot(...s); s = s.map((x) => x / sl);
    const u = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
    const k = (o, i) => { const a = i === 0 || i === 3 ? -w / 2 : w / 2, e = i < 2 ? -h / 2 : h / 2; return [o[0] + s[0] * a + u[0] * e, o[1] + s[1] * a + u[1] * e, o[2] + s[2] * a + u[2] * e]; };
    const P = [0, 1, 2, 3].map((i) => k(p, i)), Q = [0, 1, 2, 3].map((i) => k(q, i));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(m, P[j], P[i], Q[i], Q[j], ao); }
    if (ends) { this.quad(m, P[0], P[1], P[2], P[3], ao); this.quad(m, Q[3], Q[2], Q[1], Q[0], ao); }
  }
  /** תיבה מיושרת לצירים; skip — אותיות של פאות שלא מציירים: t b n(-z) s(+z) w(-x) e(+x) */
  box(m, x0, x1, y0, y1, z0, z1, skip = '', ao = 1, aoB = ao) {
    const A = [aoB, aoB, ao, ao];
    if (!skip.includes('s')) this.quad(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], A);
    if (!skip.includes('e')) this.quad(m, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], A);
    if (!skip.includes('n')) this.quad(m, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], A);
    if (!skip.includes('w')) this.quad(m, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], A);
    if (!skip.includes('t')) this.quad(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ao);
    if (!skip.includes('b')) this.quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], aoB * 0.7);
  }
  /** רצועה בין שני מצולעים (נגד כיוון השעון במבט מלמעלה, z כלפי מטה: מ-(-x,+z) אל (+x,+z)) */
  band(m, A, ya, Bp, yb, aoA = 1, aoB = 1, only = null) {
    const n = A.length;
    for (let i = 0; i < n; i++) { if (only && !only(i)) continue; const j = (i + 1) % n, mm = typeof m === 'function' ? m(i) : m; this.quad(mm, [A[i][0], ya, A[i][1]], [A[j][0], ya, A[j][1]], [Bp[j][0], yb, Bp[j][1]], [Bp[i][0], yb, Bp[i][1]], [aoA, aoA, aoB, aoB]); }
  }
  cap(m, A, y, ao = 1) { for (let i = 1; i + 1 < A.length; i++) this.tri(m, [A[0][0], y, A[0][1]], [A[i][0], y, A[i][1]], [A[i + 1][0], y, A[i + 1][1]], ao); }
  /** פרופיל סביב מצולע: poly(off) → מצולע; prof = [[היסט, גובה, ao?], ...]; mats — חומר, מערך או פונקציה לקטע */
  mold(poly, prof, mats, only = null) {
    for (let i = 0; i + 1 < prof.length; i++) { const p = prof[i], q = prof[i + 1], m = Array.isArray(mats) ? mats[i % mats.length] : mats; this.band(m, poly(p[0]), p[1], poly(q[0]), q[1], p[2] ?? 1, q[2] ?? 1, only); }
  }
  /** גוף סיבוב רב־צלעי: prof = [[r, y, ao?], ...] */
  lathe(cx, cz, prof, mats, seg = 8, phase = 0.5, only = null) { this.mold((r) => ngon(cx, cz, r, seg, phase), prof, mats, only); }
  /** קטע לאורך z ב-x קבוע (שרשרת, קורת שפה): pts = [[z, y], ...] בסדר z עולה; חתך 2w × 2h */
  sweepZ(m, x, w, h, pts, skip = '', ao = [1, 1]) {
    const [t, bt] = ao;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [z0, y0] = pts[i], [z1, y1] = pts[i + 1], X = x + w, x0 = x - w;
      if (!skip.includes('e')) this.quad(m, [X, y1 - h, z1], [X, y0 - h, z0], [X, y0 + h, z0], [X, y1 + h, z1], [bt, bt, t, t]);
      if (!skip.includes('w')) this.quad(m, [x0, y0 - h, z0], [x0, y1 - h, z1], [x0, y1 + h, z1], [x0, y0 + h, z0], [bt, bt, t, t]);
      if (!skip.includes('t')) this.quad(m, [x0, y1 + h, z1], [X, y1 + h, z1], [X, y0 + h, z0], [x0, y0 + h, z0], t);
      if (!skip.includes('b')) this.quad(m, [x0, y0 - h, z0], [X, y0 - h, z0], [X, y1 - h, z1], [x0, y1 - h, z1], bt * 0.75);
    }
  }
  /** כמו sweepZ, בחתך משולש סגור (הגרסה הרחוקה): ראש שטוח ברוחב 2w, קודקוד למטה */
  sweepV(m, x, w, h, pts) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [z0, y0] = pts[i], [z1, y1] = pts[i + 1], a = [x - w, y0 + h, z0], b = [x + w, y0 + h, z0], c = [x, y0 - h, z0], d = [x - w, y1 + h, z1], e = [x + w, y1 + h, z1], f = [x, y1 - h, z1];
      this.quad(m, d, e, b, a); this.quad(m, f, c, b, e); this.quad(m, c, f, d, a);
    }
  }
}
export const ngon = (cx, cz, r, seg, phase = 0.5) => { const o = []; for (let i = 0; i < seg; i++) { const t = ((i + phase) / seg) * Math.PI * 2; o.push([cx + r * Math.sin(t), cz + r * Math.cos(t)]); } return o; };
export const rect = (a, b) => [[-a, b], [a, b], [a, -b], [-a, -b]];

// ---------- מישורי קיר: F(ox, oz, nx, nz) — u ימינה (במבט מבחוץ), v גובה, d — מרחק מהציר לאורך הנורמל ----------
export const frame = (ox, oz, nx, nz) => (u, v, d) => [ox + nz * u + nx * d, v, oz - nx * u + nz * d];
export const wrect = (b, F, m, u0, v0, u1, v1, d, ao = 1) => b.quad(m, F(u0, v0, d), F(u1, v0, d), F(u1, v1, d), F(u0, v1, d), ao);
/** תיבה צמודת קיר (בלי גב): מ-d0 (הקיר) עד d1 */
export function wbox(b, F, m, u0, u1, v0, v1, d0, d1, skip = '', ao = 1) {
  wrect(b, F, m, u0, v0, u1, v1, d1, ao);
  if (!skip.includes('l')) b.quad(m, F(u0, v0, d0), F(u0, v0, d1), F(u0, v1, d1), F(u0, v1, d0), ao);
  if (!skip.includes('r')) b.quad(m, F(u1, v0, d1), F(u1, v0, d0), F(u1, v1, d0), F(u1, v1, d1), ao);
  if (!skip.includes('t')) b.quad(m, F(u0, v1, d1), F(u1, v1, d1), F(u1, v1, d0), F(u0, v1, d0), ao);
  if (!skip.includes('b')) b.quad(m, F(u0, v0, d0), F(u1, v0, d0), F(u1, v0, d1), F(u0, v0, d1), ao * 0.6);
  if (skip.includes('B')) b.quad(m, F(u1, v0, d0), F(u0, v0, d0), F(u0, v1, d0), F(u1, v1, d0), ao); // עם גב (חופשי)
}
/** קו המתאר של פתח מקושת: מלמטה־שמאל, הקשת, למטה־ימין. pt > 0 — קשת מחודדת מעט */
export function arch(uc, hw, sill, spring, rise, seg, pt = 0) {
  const o = [[uc - hw, sill]];
  for (let i = 0; i <= seg; i++) { const a = Math.PI * (1 - i / seg), c = Math.cos(a), s = Math.sin(a); o.push([uc + hw * c, spring + rise * (s + pt * s * (1 - Math.abs(c)))]); }
  o.push([uc + hw, sill]); return o;
}
/** קיר מלבני עם פתח מקושת. top — מספר או פונקציה של u */
export function archWall(b, F, m, u0, u1, v0, top, P, d, ao = 1, aoTop = 1) {
  const T = typeof top === 'function' ? top : () => top, n = P.length, uL = P[0][0], uR = P[n - 1][0], sill = P[0][1], sp = P[1][1];
  const q = (a, v, c, w, w2 = w) => { if (c - a > 1e-3) b.quad(m, F(a, v, d), F(c, v, d), F(c, w2, d), F(a, w, d), ao); };
  if (sill - v0 > 1e-3) q(u0, v0, u1, sill);
  q(u0, sill, uL, sp); q(uR, sill, u1, sp);
  const qt = (a, va, c, vc) => { if (c - a > 1e-3) b.quad(m, F(a, va, d), F(c, vc, d), F(c, T(c), d), F(a, T(a), d), [ao, ao, aoTop, aoTop]); };
  qt(u0, sp, uL, sp); for (let i = 1; i + 2 < n; i++) qt(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); qt(uR, sp, u1, sp);
}
/** פנים הפתח (עומק): מ-d0 (חוץ) עד d1; sill — גם אדן */
export function reveal(b, F, m, P, d0, d1, ao0 = 0.85, ao1 = 0.55, sill = false) {
  for (let i = 0; i + 1 < P.length; i++) { const p = P[i], q = P[i + 1], mm = typeof m === 'function' ? m(i) : m; b.quad(mm, F(p[0], p[1], d0), F(p[0], p[1], d1), F(q[0], q[1], d1), F(q[0], q[1], d0), [ao0, ao1, ao1, ao0]); }
  if (sill) { const p = P[0], q = P[P.length - 1]; b.quad(m, F(p[0], p[1], d0), F(q[0], q[1], d0), F(q[0], q[1], d1), F(p[0], p[1], d1), [ao0, ao0, ao1, ao1]); }
}
/** מסגרת אבנים סביב הקשת: בין המתאר הפנימי P לחיצוני Q, בולטת מ-d0 עד d1; m — חומר או פונקציה לאבן */
export function ring(b, F, m, P, Q, d0, d1, edge = true, ao = 1) {
  for (let i = 0; i + 1 < P.length; i++) {
    const mm = typeof m === 'function' ? m(i, P.length - 1) : m, p = P[i], q = P[i + 1], r = Q[i], s = Q[i + 1];
    b.quad(mm, F(r[0], r[1], d1), F(p[0], p[1], d1), F(q[0], q[1], d1), F(s[0], s[1], d1), ao);
    if (edge) b.quad(mm, F(r[0], r[1], d1), F(s[0], s[1], d1), F(s[0], s[1], d0), F(r[0], r[1], d0), ao * 0.9);
  }
}
/** זכוכית שממלאת את הפתח */
export function pane(b, F, m, P, d) {
  const n = P.length, uL = P[0][0], uR = P[n - 1][0], v0 = P[0][1]; let v1 = v0; for (const p of P) v1 = Math.max(v1, p[1]);
  const f = (p) => [(p[0] - uL) / (uR - uL), (p[1] - v0) / (v1 - v0)];
  for (let i = 1; i + 2 < n; i++) { const p = P[i], q = P[i + 1], a = [p[0], v0], c = [q[0], v0]; b.quad(m, F(a[0], v0, d), F(c[0], v0, d), F(q[0], q[1], d), F(p[0], p[1], d), 1, [f(a), f(c), f(q), f(p)]); }
}
export function disc(b, F, m, uc, vc, r, seg, d, ao = 1) { for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2, c = ((i + 1) / seg) * Math.PI * 2; b.tri(m, F(uc, vc, d), F(uc + r * Math.cos(a), vc + r * Math.sin(a), d), F(uc + r * Math.cos(c), vc + r * Math.sin(c), d), ao); } }
export function hoop(b, F, m, uc, vc, r0, r1, seg, d0, d1, ao = 1, inner = true) {
  const p = (r, i) => { const a = (i / seg) * Math.PI * 2; return [uc + r * Math.cos(a), vc + r * Math.sin(a)]; };
  for (let i = 0; i < seg; i++) {
    const a = p(r0, i), c = p(r1, i), e = p(r1, i + 1), f = p(r0, i + 1), mm = typeof m === 'function' ? m(i) : m;
    b.quad(mm, F(...a, d1), F(...c, d1), F(...e, d1), F(...f, d1), ao);
    b.quad(mm, F(...c, d1), F(...c, d0), F(...e, d0), F(...e, d1), ao * 0.9);
    if (inner) b.quad(mm, F(...a, d0), F(...a, d1), F(...f, d1), F(...f, d0), ao * 0.75);
  }
}
export function ringFlat(b, F, m, uc, vc, r0, r1, seg, d) { const p = (r, i) => { const a = (i / seg) * Math.PI * 2; return F(uc + r * Math.cos(a), vc + r * Math.sin(a), d); }; for (let i = 0; i < seg; i++) b.quad(m, p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1)); }
/** פס ישר במישור הקיר (מחוגי השעון, זרועות העוגן) */
export function strip(b, F, m, u0, v0, u1, v1, w0, w1, d0, d1) {
  const L = Math.hypot(u1 - u0, v1 - v0) || 1, nu = -(v1 - v0) / L, nv = (u1 - u0) / L;
  const A = [u0 + nu * w0, v0 + nv * w0], Bq = [u0 - nu * w0, v0 - nv * w0], C = [u1 - nu * w1, v1 - nv * w1], D = [u1 + nu * w1, v1 + nv * w1];
  b.quad(m, F(...Bq, d1), F(...C, d1), F(...D, d1), F(...A, d1));
  if (!d0) return; // שטוח
  const e = [Bq, C, D, A]; for (let i = 0; i < 4; i++) { const p = e[i], q = e[(i + 1) % 4]; b.quad(m, F(...p, d0), F(...q, d0), F(...q, d1), F(...p, d1), 0.8); }
}
/** סמל העוגן (בלי מוט אופקי): טבעת, גזע, זרועות מעוגלות וכפות */
export function anchor(b, F, m, u, v, s, d0, d1, flatOnly = false) {
  if (flatOnly) { ringFlat(b, F, m, u, v + s * 0.86, s * 0.1, s * 0.21, 6, d1); d0 = 0; } else hoop(b, F, m, u, v + s * 0.86, s * 0.11, s * 0.2, 8, d0, d1);
  strip(b, F, m, u, v + s * 0.68, u, v - s * 0.78, s * 0.06, s * 0.09, d0, d1);
  const N = flatOnly ? 3 : 4;
  for (const k of [-1, 1]) {
    let pu = u, pv = v - s * 0.8;
    for (let i = 1; i <= N; i++) { const a = (i / N) * 1.15, qu = u + k * Math.sin(a) * s * 0.78, qv = v - s * 0.8 + (1 - Math.cos(a)) * s * 0.78; strip(b, F, m, pu, pv, qu, qv, s * 0.1 - i * s * 0.008, s * 0.1 - i * s * 0.012, d0, d1); pu = qu; pv = qv; }
    strip(b, F, m, pu - k * s * 0.16, pv - s * 0.02, pu + k * s * 0.05, pv + s * 0.3, s * 0.12, 0.01, d0, d1); // הכף
  }
}
/** כדור נוי על מוט: מרכז (x, y, z) */
export function ball(b, m, x, y, z, r, seg = 5) {
  b.lathe(x, z, [[r * 0.35, y - r * 0.94, 0.7], [r * 0.95, y - r * 0.35, 0.85], [r * 0.95, y + r * 0.35], [0.01, y + r]], m, seg);
}
/** שורת עמודונים (מעקה אבן) בין u0 ל-u1: גובה h */
export function balustrade(b, F, m, u0, u1, v, h, d, step = 0.5, th = 0.3) {
  const L = u1 - u0, n = Math.max(1, Math.round(L / step)), k = th / 2, w = 0.09;
  wbox(b, F, m, u0, u1, v, v + 0.14, d - k, d + k, 'bB', 0.9);
  wbox(b, F, m, u0, u1, v + h - 0.18, v + h, d - k, d + k, 'B');
  for (let i = 0; i < n; i++) { const u = u0 + (L * (i + 0.5)) / n; for (const s of [1, -1]) wrect(b, s > 0 ? F : (a, y, e) => F(2 * u - a, y, 2 * d - e), m, u - w, v + 0.14, u + w, v + h - 0.18, d + w, 0.8); for (const s of [-1, 1]) b.quad(m, F(u + s * w, v + 0.14, d + s * w), F(u + s * w, v + 0.14, d - s * w), F(u + s * w, v + h - 0.18, d - s * w), F(u + s * w, v + h - 0.18, d + s * w), 0.75); }
}

// ---------- המידות והצבעים של הגשר (משותף לגרסה הרחוקה ולקרובה) ----------
// קואורדינטות מקומיות של מגדל: x לרוחב, z לאורך הכביש, ‎+z = הצד של הפתח. y — מטרים מעל הים.
export const D = {
  HX: 11.2, HZ: 7.6,            // גוף המגדל (חצאי מידות)
  TX: 11.2, TZ: 6.8, TR: 2.0,   // צריחוני הפינות: מרכז ורדיוס (מתומן; הפאות מיושרות לצירים)
  Y0: 7.9,                      // רציף הבסיס
  S1: 22.6, S2: 33.2, S3: 43.2, S4: 51.4, // הכרכובים שבין הקומות
  GUT: 53.7,                    // המרזב (תחילת הגג)
  TT: 57.4,                     // ראש גוף הצריחון (תחילת החרוט)
  ROOF: [[10.5, 6.9, 53.7], [9.3, 5.7, 55.3], [3.3, 0.4, 66]],
  GO: 8.85, GR: 5.5,            // השער: הקשת החיצונית
  GI: 8.2, GIR: 4.9, SP: 15.75, // הקשת הפנימית וגובה המשען
  WX: 5.6, WW: 1.7, WH: 4.3,    // גשרוני הראש: היסט, חצי רוחב, גובה
  CX: 9.45,                     // קו השרשראות
  PX: 10.95, PH: 2.35, PZ: 2.5, // מגדלוני הקצה: מרכז, חצי רוחב, חצי עומק
  VX: 8.62,                     // פני גשר הקשתות
};
export const C = {
  stone: col('#E2BE86'), stone2: col('#CFA970'), light: col('#F4DDB0'), dark: col('#A98E68'), deep: col('#6E5C45'),
  wet: col('#6B6552'), alga: col('#3C4638'), slate: col('#46586A'), copper: col('#5FA58E'), copperD: col('#3F7D6C'),
  blue: col('#3C9CCB'), sky: col('#9BD3EC'), white: col('#E9EEF0'), iron: col('#2C3236'), gold: col('#EDB94E'), wood: col('#4A3626'),
  lamp: col('#FFC27A', 0.55), warm: col('#FFB765', 0.28), ledCool: col('#BFE4FF', 0.4),
};
export const TOWERS = (TB) => [[TB.x, TB.towerN, 1], [TB.x, TB.towerS, -1]];
/** תאורת הצפה מכל כרכוב כלפי מעלה: חזקה למטה ודועכת */
export const wash = (a = 0.45, b = 0.12) => (y) => {
  const L = [D.Y0, D.S1 + 1, D.S2 + 0.7, D.S3 + 0.8, D.S4 + 1.4, 66]; let i = 0; while (i < 4 && y >= L[i + 1] - 0.05) i++;
  const t = Math.min(1, Math.max(0, (y - L[i]) / (L[i + 1] - L[i]))); return b + (a - b) * (1 - t) * (1 - t);
};
/** מתאר הבסיס ("אונייה" עם שני חרטומים): o — הרחבה לצד הרחוק מהפתח ולחרטומים; i — הרחבה לכיוון הפתח */
export const hull = (o = 0, i = 0) => [[-17 - o * 0.3, 8.75 + i], [17 + o * 0.3, 8.75 + i], [23.6 + o * 0.7, 5.6 + i * 0.4], [28.2 + o * 1.25, -1], [23.6 + o * 0.7, -7.7 - o * 0.8], [17 + o * 0.3, -11 - o], [-17 - o * 0.3, -11 - o], [-23.6 - o * 0.7, -7.7 - o * 0.8], [-28.2 - o * 1.25, -1], [-23.6 - o * 0.7, 5.6 + i * 0.4]];
/** עומק הגג (מרחק מהציר) בגובה y: k = 0 — הצד הצר (x), 1 — לכיוון הכביש (z) */
export function roofAt(k, y) { const R = D.ROOF; let i = 0; while (i < R.length - 2 && y > R[i + 1][2]) i++; const a = R[i], b = R[i + 1], t = (y - a[2]) / (b[2] - a[2]); return a[k] + (b[k] - a[k]) * t; }
/** השרשרת של מפתח צדדי: s = 0 במגדל … 1 במגדלון. מחזיר [המיתר העליון, התחתון] */
export function chainAt(s, yT, yP, yLow) {
  // פרבולה דרך (0, yT), (0.67, yLow), (1, yP)
  const k = 0.67, A = ((yLow - yT) / k - (yP - yT)) / (k - 1), Bq = yP - yT - A, y = A * s * s + Bq * s + yT;
  const dep = s < 0.67 ? 0.75 + 3.1 * Math.sin((Math.PI * s) / 0.67) ** 1.15 : 0.75 + 1.5 * Math.sin((Math.PI * (s - 0.67)) / 0.33);
  return [y, y - dep];
}
/** שני המפתחות הצדדיים: [z ליד המגדל, z ליד המגדלון, z של מרכז המגדלון] */
export const SPANS = (TB) => [[TB.towerN - 8.2, TB.towerN - TB.pier / 2 - TB.side + 2.3, TB.towerN - TB.pier / 2 - TB.side], [TB.towerS + 8.2, TB.towerS + TB.pier / 2 + TB.side - 2.3, TB.towerS + TB.pier / 2 + TB.side]];
/** גשר הקשתות: 8 קשתות, אומנות שבין הקשתות */
export const VIA = (TB) => { const zA = TB.z0 + 1.5, zB = TB.towerN - TB.pier / 2 - TB.side - D.PZ, n = 8; return { n, zA, zB, p: (zB - zA) / n, w: 1.6 }; };
/** לוחיות "גשר המגדלים" (דרך env.signBoard): [x, y, z, כיוון y, רוחב, גובה] */
export const plaques = (TB, deck) => SPANS(TB).map(([, , z], i) => [TB.x, deck(z) + 12.05, z + (i ? 1.72 : -1.72), i ? 0 : Math.PI, 8.4, 1.3]);
