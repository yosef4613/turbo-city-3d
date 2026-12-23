// מוסך השכונה: רכב על ליפט, רכב עם מכסה מנוע פתוח, קיר כלים, ארון אדום, צמיגים, חביות, תריס גלילה ומשרד עם חלון.
// כאן גם ה"רכב מהערכה" (car) והכלים הקטנים face / disc — משמשים גם את taxi.js ואת fuelshop.js.
import { S, shade } from '../kit.js';
import { text, plate } from '../labels.js';
import { wipers } from './shapes_stock.js';

// ---------- כלים ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** מרובע חופשי: הנורמל מחושב, ופונה הרחק מ-ref (נקודה שבתוך הגוף). ao — מספר או [4] */
export function face(K, a, b, c, d, ref, col, k, ao = 1, o = null) {
  let n = norm(cross(sub(b, a), sub(c, a))); if (Math.hypot(...cross(sub(b, a), sub(c, a))) < 1e-6) n = norm(cross(sub(c, a), sub(d, a)));
  const m = [(a[0] + b[0] + c[0] + d[0]) / 4 - ref[0], (a[1] + b[1] + c[1] + d[1]) / 4 - ref[1], (a[2] + b[2] + c[2] + d[2]) / 4 - ref[2]];
  if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) { n = [-n[0], -n[1], -n[2]]; [b, d] = [d, b]; if (Array.isArray(ao)) ao = [ao[0], ao[3], ao[2], ao[1]]; }
  K.geo.quad(a, b, c, d, n, col, k, ao, o);
  return n;
}
const AX = { '-z': [[-1, 0, 0], [0, 1, 0]], '+z': [[1, 0, 0], [0, 1, 0]], '-x': [[0, 0, 1], [0, 1, 0]], '+x': [[0, 0, -1], [0, 1, 0]], '+y': [[1, 0, 0], [0, 0, -1]], '-y': [[1, 0, 0], [0, 0, 1]] };
/** עיגול מלא שפונה לאחד הצירים. o.seg זוגי; o.sq — מעיכה בציר השני; o.jag — שפה לא סדירה (כתם) */
export function disc(K, x, y, z, dir, r, col, k, o = {}) {
  const [u, v] = AX[dir], n = cross(u, v), seg = o.seg || 12, sq = o.sq || 1;
  const P = (i) => { const a = i / seg * Math.PI * 2, q = r * (o.jag ? 1 - o.jag * (0.5 + 0.28 * Math.sin(2 * a + x * 7) + 0.22 * Math.sin(3 * a + z * 5)) : 1), c = Math.cos(a) * q, s = Math.sin(a) * q * sq; return [x + u[0] * c + v[0] * s, y + u[1] * c + v[1] * s, z + u[2] * c + v[2] * s]; };
  for (let i = 0; i < seg; i += 2) K.geo.quad([x, y, z], P(i), P(i + 1), P(i + 2), n, col, k, o.ao == null ? 1 : o.ao, o);
}
/** פס אזהרה שחור־צהוב אלכסוני על הרצפה, לאורך x */
export function hazard(K, x0, z0, x1, z1, y = 0.012) {
  const { geo } = K, d = z1 - z0; geo.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], '#1d1e20', S.plain);
  for (let x = x0; x < x1 - 0.12; x += 0.36) { const a = Math.min(x1, x + 0.18), s = Math.min(d, x1 - a); geo.quad([x, y + 0.003, z1], [a, y + 0.003, z1], [Math.min(x1, a + s), y + 0.003, z0], [Math.min(x1, x + s), y + 0.003, z0], [0, 1, 0], '#e2ab14', S.plain); }
}

// ---------- רכב ----------
// תחנות לאורך הרכב (החזית ב-‎-z): [z, חצי רוחב, תחתית, כתף, גג המכסה]
const ST = [[-2.16, 0.70, 0.34, 0.52, 0.62], [-2.02, 0.84, 0.25, 0.62, 0.74], [-1.45, 0.90, 0.23, 0.74, 0.88], [-0.80, 0.90, 0.22, 0.82, 0.96], [0.2, 0.90, 0.22, 0.85, 0.97], [1.35, 0.90, 0.23, 0.87, 0.99], [1.98, 0.85, 0.28, 0.80, 0.96], [2.16, 0.74, 0.38, 0.66, 0.84]];
/** רכב מפורט יחסית (כ-450 משולשים). o: {c, hood: מכסה פתוח, out: בחוץ (S.out), taxi, lift: עם תחתית} */
export function car(K, o = {}) {
  const { geo } = K, out = !!o.out, c = o.c || '#b3261e', kB = out ? S.out : S.gloss, kD = out ? S.out : S.plain, kM = out ? S.out : S.chrome, G = out ? '#4c6270' : '#26343d', BL = '#15171a', E = out ? { e: 75 } : null; // בלילה: מואר באור הרחוב
  const mid = [0, 0.55, 0], t = (q) => (out ? shade(c, q) : c);
  const sec = ST.map(([z, w, yb, ys, yt]) => [[w * 0.92, yb, z], [w, yb + (ys - yb) * 0.42, z], [w * 0.97, ys, z], [w * 0.80, yt, z], [0, yt + 0.025, z]]);
  const m = (p) => [-p[0], p[1], p[2]];
  for (let i = 0; i < sec.length - 1; i++) for (const s of [1, -1]) {
    const A = sec[i].map((p) => (s > 0 ? p : m(p))), B = sec[i + 1].map((p) => (s > 0 ? p : m(p))), ref = [0, 0.5, (A[0][2] + B[0][2]) / 2];
    for (let j = 0; j < 4; j++) { if (o.hood && j === 3 && i < 3) continue; const a0 = [0.5, 0.8, 0.95, 1, 1][j], a1 = [0.5, 0.8, 0.95, 1, 1][j + 1]; face(K, A[j], B[j], B[j + 1], A[j + 1], ref, t([0.62, 0.85, 1.05, 1.1][j]), kB, [a0, a0, a1, a1], E); }
  }
  for (const q of [sec[0], sec[sec.length - 1]]) for (let j = 0; j < 4; j++) face(K, q[j], m(q[j]), m(q[j + 1]), q[j + 1], [0, 0.5, 0], t(0.8), kB, 0.7 + j * 0.08, E);
  // תחתית
  geo.quad([-0.84, 0.24, -2.0], [0.84, 0.24, -2.0], [0.84, 0.24, 2.0], [-0.84, 0.24, 2.0], [0, -1, 0], '#3a3d40', kD, 0.9);
  if (o.lift) { geo.rod([0.25, 0.2, -0.9], [0.25, 0.2, 1.9], 0.05, '#8c8378', S.metal, { seg: 6 }); geo.box(0.05, 0.13, 1.15, 0.45, 0.27, 1.7, '#9a9186', S.metal, { skip: 't' }); geo.box(-0.3, 0.12, -1.7, 0.3, 0.26, -0.95, '#5b6166', S.metal, { skip: 't' }); for (const z of [-1.34, 1.34]) geo.rod([-0.75, 0.28, z], [0.75, 0.28, z], 0.045, '#6a7076', S.metal, { seg: 5 }); }
  // התא: בסיס וגג
  const y0 = 0.95, y1 = 1.42, b = [[-0.78, 0.74], [1.62, 0.72]], r = [[-0.08, 0.60], [1.05, 0.59]], P = (q, y, s) => [q[1] * s, y, q[0]], rf = [0, 1.1, 0.5];
  const inset = (p, u0, u1, v0, v1, col, kk = out ? S.out : S.gloss) => { const at = (u, v) => lerp3(lerp3(p[0], p[1], u), lerp3(p[3], p[2], u), v); const n = norm(cross(sub(p[1], p[0]), sub(p[3], p[0]))); const cen = at(0.5, 0.5), sg = (cen[0] - rf[0]) * n[0] + (cen[1] - rf[1]) * n[1] + (cen[2] - rf[2]) * n[2] < 0 ? -1 : 1; const f = (q) => [q[0] + n[0] * 0.012 * sg, q[1] + n[1] * 0.012 * sg, q[2] + n[2] * 0.012 * sg]; face(K, f(at(u0, v0)), f(at(u1, v0)), f(at(u1, v1)), f(at(u0, v1)), rf, col, kk, [0.7, 0.7, 1.25, 1.25].map((x) => Math.min(1, x))); };
  const ws = [P(b[0], y0, 1), P(b[0], y0, -1), P(r[0], y1, -1), P(r[0], y1, 1)], rw = [P(b[1], y0, 1), P(b[1], y0, -1), P(r[1], y1, -1), P(r[1], y1, 1)];
  face(K, ...ws, rf, t(0.95), kB, 1, E); face(K, ...rw, rf, t(0.9), kB, 1, E); inset(ws, 0.06, 0.94, 0.06, 0.93, out ? '#6d8794' : '#3d525e'); inset(rw, 0.08, 0.92, 0.12, 0.9, G);
  for (const s of [1, -1]) {
    const sd = [P(b[0], y0, s), P(b[1], y0, s), P(r[1], y1, s), P(r[0], y1, s)]; face(K, ...sd, rf, t(0.92), kB, 1, E); inset(sd, 0.16, 0.50, 0.12, 0.86, G); inset(sd, 0.535, 0.86, 0.12, 0.86, G);
    face(K, P(r[0], y1, s), P(r[1], y1, s), [0, y1 + 0.055, 1.0], [0, y1 + 0.055, -0.02], rf, t(1.12), kB, 1, E);
    // פס תחתון, קווי דלת, ידיות, מראה
    geo.box(s * 0.905 - 0.012, 0.25, -0.95, s * 0.905 + 0.012, 0.34, 0.95, BL, kD, { skip: s > 0 ? 'lkf' : 'rkf' });
    for (const z of [-0.62, 0.42, 1.12]) geo.box(s * 0.897 - 0.01, 0.36, z - 0.012, s * 0.897 + 0.01, 0.82, z + 0.012, shade(c, 0.35), kD, { skip: s > 0 ? 'lkftb' : 'rkftb' });
    geo.box(s * 0.70, 0.96, -0.60, s * 0.93, 1.07, -0.50, t(0.9), kB);
    // פנסים
    geo.box(s * 0.44, 0.52, -2.17, s * 0.74, 0.64, -2.0, '#fff6d8', out ? S.out : S.glow, { e: out ? 120 : 40, skip: 'kbt' });
    geo.box(s * 0.46, 0.62, 2.02, s * 0.77, 0.78, 2.175, '#c41d18', out ? S.out : S.glow, { e: 30, skip: 'fbt' });
    // גלגלים
    for (const z of [-1.34, 1.34]) {
      const d = s > 0 ? '+x' : '-x'; disc(K, s * 0.903, 0.38, z, d, 0.405, '#0d0e10', kD, { seg: 12, ao: 0.6 });
      geo.rod([s * 0.66, 0.33, z], [s * 0.93, 0.33, z], 0.33, '#1b1c1f', kD, { seg: 12 }); disc(K, s * 0.93, 0.33, z, d, 0.33, '#25272b', kD, { seg: 12, ao: 0.85 }); disc(K, s * 0.937, 0.33, z, d, 0.21, '#c3c9ce', kM, { seg: 10 }); disc(K, s * 0.942, 0.33, z, d, 0.075, '#3a3f45', kD, { seg: 6 });
    }
  }
  // פגושים, שבכה, לוחית צהובה
  geo.box(-0.66, 0.30, -2.20, 0.66, 0.44, -2.10, '#24272b', kD); geo.box(-0.40, 0.50, -2.175, 0.40, 0.63, -2.1, '#101214', kD); geo.box(-0.40, 0.56, -2.182, 0.40, 0.58, -2.17, '#d6dadd', kM, { skip: 'k' }); geo.box(-0.26, 0.33, -2.215, 0.26, 0.42, -2.2, '#f0c21c', kD, { skip: 'k' });
  geo.box(-0.68, 0.36, 2.10, 0.68, 0.50, 2.20, '#24272b', kD); geo.box(-0.26, 0.56, 2.165, 0.26, 0.66, 2.185, '#f0c21c', kD, { skip: 'f' });
  if (o.hood) {
    geo.box(-0.70, 0.50, -2.0, 0.70, 0.52, -0.82, '#17191b', kD); // תא המנוע: רצפה ודפנות
    for (const s of [1, -1]) geo.box(s * 0.70, 0.5, -1.98, s * 0.735, 0.86, -0.82, '#2a2d30', kD); geo.box(-0.70, 0.5, -0.84, 0.70, 0.95, -0.80, '#2a2d30', kD);
    geo.box(-0.58, 0.52, -1.98, 0.58, 0.78, -1.88, '#3a3f44', S.metal); geo.box(-0.32, 0.52, -1.72, 0.30, 0.80, -1.02, '#8d949a', S.metal); geo.box(-0.20, 0.80, -1.68, 0.18, 0.89, -1.06, '#c4261c', S.gloss); geo.box(0.40, 0.52, -1.35, 0.66, 0.82, -0.98, '#1f5a8a', S.gloss); geo.cyl(-0.50, 0.52, -1.20, 0.12, 0.32, '#dfe4e8', S.gloss, { seg: 8 }); geo.cyl(-0.48, 0.52, -1.62, 0.10, 0.28, '#d9a41c', S.gloss, { seg: 8 });
    geo.rod([0.28, 0.76, -1.6], [0.5, 0.78, -1.9], 0.035, BL, S.plain); geo.rod([-0.28, 0.80, -1.3], [-0.52, 0.74, -1.85], 0.03, BL, S.plain);
    const h0 = [-0.80, 0.98], h1 = [-1.52, 2.02], q = (s, h, d) => [s * 0.70, h[1] + d * 0.55, h[0] + d * 0.8]; // המכסה המורם
    face(K, q(1, h0, 0), q(-1, h0, 0), q(-1, h1, 0), q(1, h1, 0), [0, 1.5, 0.5], '#c9ccca', S.metal, [0.6, 0.6, 1, 1]); face(K, q(1, h0, 0.035), q(-1, h0, 0.035), q(-1, h1, 0.035), q(1, h1, 0.035), [0, 1.2, -2], c, kB, [0.8, 0.8, 1, 1]);
    face(K, q(0.62, h0, -0.01), q(-0.62, h0, -0.01), q(-0.62, h1, -0.01), q(0.62, h1, -0.01), [0, 1.5, 0.5], shade(c, 0.5), S.plain, [0.5, 0.5, 0.9, 0.9]);
    for (const u of [-0.24, 0.24]) face(K, q(u + 0.04, h0, -0.02), q(u - 0.04, h0, -0.02), q(u - 0.04, h1, -0.02), q(u + 0.04, h1, -0.02), [0, 1.5, 0.5], shade(c, 0.85), S.gloss);
    geo.rod([0.62, 0.86, -1.7], [0.62, 1.72, -1.36], 0.014, '#cfd4d8', S.metal, { seg: 4 });
  }
  if (o.taxi) { // פס שחמט ושלט גג
    for (const s of [1, -1]) for (let i = 0; i < 18; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) { const x = s * 0.912, z = -0.95 + i * 0.106, y = 0.62 + j * 0.09; face(K, [x, y, z], [x, y, z + 0.106], [x * 0.996, y + 0.09, z + 0.106], [x * 0.996, y + 0.09, z], [0, y, z], BL, kD); }
    geo.box(-0.30, 1.46, 0.30, 0.30, 1.66, 0.52, '#ffd640', out ? S.out : S.glow, { e: 190 }); geo.box(-0.32, 1.44, 0.28, 0.32, 1.475, 0.54, BL, kD);
  }
  if (o.solid !== 0) for (let i = 0; i < 6; i++) K.solid(-0.7, -2.1 + i * 0.7, 0.7, -1.4 + i * 0.7, 1.2); // בפרוסות — כדי שגם רכב באלכסון ייחסם בצורתו
}
/** ערימת צמיגים (גב קצר, חור במרכז) */
export function tireStack(K, x, z, n = 4, r = 0.33) {
  const { geo } = K, h = 0.21;
  for (let i = 0; i < n; i++) { const dx = (i % 2) * 0.03 - 0.015, y = i * h; geo.cyl(x + dx, y, z, r * 0.88, h * 0.5, '#2a2c30', S.gloss, { r2: r, caps: '', seg: 12, aoB: 0.45, aoT: 0.95 }); geo.cyl(x + dx, y + h * 0.5, z, r, h * 0.5, '#2f3236', S.gloss, { r2: r * 0.88, caps: i === n - 1 ? 't' : '', seg: 12, aoB: 0.95, aoT: 0.6 }); }
  disc(K, x, n * h + 0.004, z, '+y', r * 0.56, '#0c0d0e', S.plain, { seg: 10 }); K.solid(x - r, z - r, x + r, z + r, n * h);
}
const drum = (K, x, z, c) => { const { geo } = K; geo.cyl(x, 0, z, 0.29, 0.88, c, S.gloss, { seg: 12, top: shade(c, 0.75) }); for (const y of [0.28, 0.57]) geo.cyl(x, y, z, 0.302, 0.035, shade(c, 0.8), S.gloss, { seg: 12, caps: '' }); geo.cyl(x + 0.14, 0.88, z, 0.04, 0.03, '#c9ced3', S.chrome, { seg: 6 }); K.solid(x - 0.29, z - 0.29, x + 0.29, z + 0.29, 0.9); };

export default {
  id: 'garage', W: 12, D: 11, H: 4.6,
  floor: ['#8f9293', S.concrete], wall: '#d3cdbf', back: '#d3cdbf', wains: { h: 1.25, c: '#33424c', k: S.gloss }, ceil: '#a9adae', trim: '#22292e', frame: '#e07b1f',
  build(K, o) {
    const { geo } = K, W = K.W, D = K.D, H = K.H, or = '#e07b1f';
    // פס כתום סביב, ורצפה: פסים צהובים וכתמי שמן
    geo.box(-W / 2, 1.30, 0, -W / 2 + 0.02, 1.48, D, or, S.gloss); geo.box(W / 2 - 0.02, 1.30, 0, W / 2, 1.48, D, or, S.gloss); geo.box(-W / 2, 1.30, D - 0.02, W / 2, 1.48, D, or, S.gloss);
    const Y = '#e0ab1a'; for (const x of [-1.25, 1.05]) K.floor(x - 0.05, 1.5, x + 0.05, 7.3, Y, S.concrete, 0, H, 0.012); K.floor(-1.25, 7.25, 1.05, 7.35, Y, S.concrete, 0, H, 0.012);
    for (const [x, z, r] of [[1.75, 4.45, 0.42], [4.3, 6.5, 0.42], [-2.5, 2.7, 0.5], [0.5, 5.9, 0.2]]) disc(K, x, 0.014, z, '+y', r, '#2f2e2d', S.carpet, { seg: 20, jag: 0.55, sq: 0.75 });

    // ---- הליפט והרכב שעליו ----
    K.at(3.75, 5.7, 0.42, () => {
      const lb = '#1f5f9a', y = 1.62;
      for (const s of [-1, 1]) {
        const x = s * 1.42; geo.box(x - 0.15, 0, 0.0, x + 0.15, 3.75, 0.30, lb, S.gloss); geo.box(x - 0.30, 0, -0.22, x + 0.30, 0.05, 0.52, '#2a3036', S.metal);
        geo.box(x - 0.19, y + 0.02, -0.04, x + 0.19, y + 0.72, 0.34, or, S.gloss); geo.box(x - 0.155, 0.9, -0.012, x + 0.155, 1.05, 0.0, '#e2ab14', S.plain, { skip: 'k' });
        for (const z of [-0.95, 1.2]) { geo.rod([x, y + 0.14, 0.15], [s * 0.72, y + 0.14, z], 0.055, '#30373d', S.metal, { seg: 5 }); geo.cyl(s * 0.72, y + 0.12, z, 0.09, 0.10, '#17191b', S.plain, { seg: 8 }); }
        K.solid(x - 0.2, -0.1, x + 0.2, 0.4, 2);
      }
      geo.box(-1.57, 3.75, 0.04, 1.57, 3.90, 0.26, lb, S.gloss);
      K.at(0, 0, 0, () => car(K, { c: '#c0281f', lift: 1, solid: 0 }), y); K.shadow(-0.8, -1.9, 0.8, 1.9, 0.5);
      hazard(K, -1.45, -2.62, 1.45, -2.42); hazard(K, -1.45, 2.5, 1.45, 2.7);
      // קולט שמן מתחת
      geo.cyl(0.0, 0, -1.1, 0.05, 0.9, '#8a9198', S.metal, { seg: 6 }); geo.cyl(0, 0.9, -1.1, 0.10, 0.16, '#d9a41c', S.gloss, { r2: 0.30, seg: 10, top: '#1a1512' }); geo.cyl(0, 0.05, -1.1, 0.26, 0.42, '#d9a41c', S.gloss, { seg: 10 }); K.solid(-0.26, -1.36, 0.26, -0.84, 0.8);
      K.light(0, -0.4, 1.7, 0.75, [1, 0.92, 0.78]);
    });
    // ---- רכב עם מכסה מנוע פתוח ----
    K.at(-3.85, 5.25, -0.5, () => { car(K, { c: '#2a8f80', hood: 1 }); K.light(0, -1.9, 1.3, 0.55, [1, 0.9, 0.7]); });
    // ---- קיר הכלים, שולחן עבודה, ארון אדום ----
    K.back(3.35, () => {
      for (const x of [-1.28, 1.28]) { geo.box(x - 1.27, 1.52, -0.06, x + 1.27, 2.86, 0, '#6b4a2e', S.wood, { skip: 'k' }); K.card('toolwall', x, 1.57, -0.065, 2.46, 1.24); }
      geo.box(-2.5, 0.84, -0.78, 1.3, 0.92, 0, '#a9743f', S.wood); geo.box(-2.45, 0.22, -0.7, 1.25, 0.28, 0, '#5b6166', S.metal); for (const x of [-2.45, -0.62, 1.2]) geo.box(x, 0, -0.72, x + 0.07, 0.84, 0, '#4a5258', S.metal);
      K.row(['parts', 'tools'], -2.35, 1.2, 0.28, -0.5, { sc: 0.95 }); K.row('tools', -2.3, -0.7, 0.92, -0.35, { sc: 0.85 });
      geo.box(0.1, 0.92, -0.7, 0.42, 1.10, -0.35, '#1f5f9a', S.metal); geo.box(0.05, 1.05, -0.78, 0.47, 1.16, -0.66, '#7d858c', S.metal); // מלחציים
      K.solid(-2.5, -0.78, 1.3, 0, 0.9); for (const x of [-1.3, 1.2]) K.light(x, -0.7, 1.5, 0.8, [1, 0.88, 0.66], 1.6, 0);
      K.led(-2.5, 2.92, -0.25, 2.5, '#fff0cc', 1); geo.box(-2.54, 2.94, -0.32, 2.54, 3.0, 0, '#33424c', S.metal);
    });
    K.at(5.0, D - 0.42, 0, () => { // ארון כלים אדום על גלגלים
      geo.box(-0.52, 0.12, -0.30, 0.52, 0.98, 0.30, '#c4201a', S.gloss); geo.box(-0.44, 0.98, -0.26, 0.44, 1.42, 0.28, '#d42a22', S.gloss); geo.box(-0.55, 0.96, -0.33, 0.55, 1.0, 0.33, '#1c1e21', S.metal);
      for (let i = 0; i < 4; i++) geo.box(-0.46, 0.18 + i * 0.2, -0.312, 0.46, 0.20 + i * 0.2, -0.30, '#e8ecee', S.chrome, { skip: 'k' }); for (let i = 0; i < 2; i++) geo.box(-0.38, 1.10 + i * 0.16, -0.272, 0.38, 1.12 + i * 0.16, -0.26, '#e8ecee', S.chrome, { skip: 'k' });
      for (const x of [-0.42, 0.42]) geo.cyl(x, 0, -0.2, 0.06, 0.12, '#17191b', S.plain, { seg: 6 }); K.solid(-0.55, -0.33, 0.55, 0.33, 1.4);
    });
    // ---- השלט ----
    K.back(0.1, () => { const w = 4.0, h = w / K.labels.ratio(o.logo); geo.box(-w / 2 - 0.08, 3.24, -0.10, w / 2 + 0.08, 3.40 + h, 0, '#22292e', S.metal); K.sign(o.logo, 0, 3.32, -0.11, w, h, 0.75); K.light(0, -0.6, 1.6, 0.6, null, 3, 0); });
    // ---- המשרד בפינה ----
    const ox = -W / 2 + 3.2, oz = D - 2.5, oh = 2.6, fr = '#33424c';
    geo.box(-W / 2, 0, oz - 0.05, ox, 0.95, oz + 0.05, '#c9713a', S.wood); geo.box(-W / 2, 0.95, oz - 0.08, ox, 1.02, oz + 0.08, fr, S.metal); geo.box(-W / 2, 2.35, oz - 0.06, ox, oh, oz + 0.06, fr, S.metal);
    for (const x of [-W / 2 + 0.04, -W / 2 + 1.55, ox - 0.04]) geo.box(x - 0.04, 0, oz - 0.06, x + 0.04, oh, oz + 0.06, fr, S.metal); K.glass.box(-W / 2, 1.0, oz - 0.01, ox, 2.35, oz + 0.01, '#ffffff');
    geo.box(ox - 0.05, 0, oz + 1.05, ox + 0.05, oh, D, '#d3cdbf', S.plaster); geo.box(-W / 2, oh, oz - 0.1, ox + 0.1, oh + 0.08, D, '#5b6166', S.metal);
    K.seg(-W / 2, oz, ox, oz, 0.12); K.seg(ox, oz, ox, D, 0.12); K.shadow(-W / 2, oz - 0.05, ox, oz + 0.05, 0.8);
    K.label('garage_office', 508, 100, (g, w, h) => plate(g, w, h, 'קבלת רכב · משרד', '', '#e07b1f', '#ffffff', '#22292e')); K.at((ox - W / 2) / 2, oz - 0.07, 0, () => K.sign('garage_office', 0, 2.36, 0, 1.15, 0.226, 0.6));
    K.at(-W / 2 + 1.4, oz + 1.2, 0, () => { geo.box(-0.8, 0.72, -0.35, 0.8, 0.78, 0.35, '#a9743f', S.wood); geo.box(-0.75, 0, -0.33, 0.75, 0.72, 0.33, '#6b4a2e', S.wood); K.till(0.3, 0.78, 0); K.row('files', -0.7, 0.1, 0.78, 0.1, { sc: 0.8 }); });
    K.back(-W / 2 + 1.4, () => K.shelf(2.2, ['files', 'files', 'parts'], { h: 2.0, n: 3, d: 0.3, solid: 0 })); K.light(-W / 2 + 1.6, D - 1.4, 1.5, 1.15, [1, 0.84, 0.55]);
    geo.cyl(-W / 2 + 1.5, oh - 0.3, oz + 1.2, 0.26, 0.2, or, S.gloss, { r2: 0.08, seg: 10 }); geo.cyl(-W / 2 + 1.5, oh - 0.31, oz + 1.2, 0.2, 0.01, '#fff0d0', S.lamp, { caps: 'b', seg: 10 });
    for (let i = 0; i < 5; i++) K.at(0, 0, 0, () => tireStack2(K, -W / 2 + 0.45 + i * 0.62, D - 0.5 - (i % 2) * 0.25, 1 + (i * 2) % 3), oh + 0.08);
    // ---- הדלפק ----
    K.at(-0.85, 8.3, 0, () => K.counter(2.3, { c: '#33424c', k: S.gloss, top: '#a9743f', topK: S.wood, accent: or, logo: o.logo, wx: 0.1 })); K.at(-0.85, 8.3, 0, () => { K.row('@repairkit|bulbs', -1.1, -0.62, 1.07, -0.14, { sc: 0.9 }); wipers(K, -0.48, 1.07, -0.1, 0.4); wipers(K, -0.28, 1.07, -0.08, 0.4); K.row('motoroil', 0.88, 1.12, 1.07, -0.14, { sc: 0.7, u: 0 }); }); // מהתפריט
    K.back(-1.55, () => { K.sign(o.menu, 0, 1.55, -0.05, 1.75, 1.75 / K.labels.ratio(o.menu), 0.55); });
    // ---- תריס גלילה (קיר ‎+x) ----
    K.right(5.4, () => {
      const w = 1.8, h = 3.3; for (let i = 0; i < 15; i++) K.panel(0, i * h / 15, -0.05, w * 2, h / 15, '#b9bfc3', S.metal, { ao: 1, aoB: 0.55 });
      for (const s of [-1, 1]) { geo.box(s * w - 0.09, 0, -0.14, s * w + 0.09, h, 0, '#1d1e20', S.gloss); for (let i = 0; i < 8; i++) K.panel(s * w, 0.05 + i * 0.41, -0.145, 0.18, 0.2, '#e2ab14', S.plain); }
      geo.box(-w - 0.1, h, -0.42, w + 0.1, h + 0.42, 0, '#5b6166', S.metal); K.panel(0, 0, -0.06, w * 2, 0.12, '#1d1e20', S.plain);
      K.label('garage_gate', 508, 100, (g, a, b) => { g.fillStyle = '#e2ab14'; g.fillRect(0, 0, a, b); g.fillStyle = '#1d1e20'; for (let x = -40; x < a; x += 44) { g.beginPath(); g.moveTo(x, b); g.lineTo(x + 22, b); g.lineTo(x + 34, b - 16); g.lineTo(x + 12, b - 16); g.fill(); g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 22, 16); g.lineTo(x + 34, 0); g.lineTo(x + 12, 0); g.fill(); } text(g, 'זהירות — כניסת רכב', a / 2, b / 2 + 2, a - 40, 54, '#1d1e20', 'center', 900); }); K.sign('garage_gate', 0, h + 0.03, -0.43, 1.9, 0.374, 0.5);
    }, 0.02);
    // ---- קיר ‎-x: מדף שמנים וצמיגים ----
    K.left(2.2, () => K.shelf(2.2, ['tires', 'motoroil', '@repairkit', '@bulbs'], { h: 2.3, n: 4, d: 0.42, c: '#4a5258', k: S.metal, price: '#e2ab14' }));
    K.left(6.9, () => { K.clock(2.9, 0.34); });
    // ---- צמיגים, חביות ----
    tireStack(K, W / 2 - 0.5, 1.0, 5); tireStack(K, W / 2 - 1.22, 0.75, 4); tireStack(K, W / 2 - 0.62, 1.78, 3); tireStack(K, -2.55, 8.02, 5); tireStack(K, -3.28, 8.1, 3);
    drum(K, W / 2 - 0.45, 8.3, '#1f5f9a'); drum(K, W / 2 - 0.45, 8.98, '#c4201a'); drum(K, W / 2 - 1.05, 8.62, '#1f5f9a'); drum(K, -W / 2 + 0.5, 0.95, '#e2ab14'); drum(K, -W / 2 + 1.15, 0.8, '#1f5f9a');
    // ---- תקרה: קורות, צינור אוורור ומנורות פס ----
    for (const z of [2.2, 5.4, 8.6]) { geo.box(-W / 2, H - 0.30, z - 0.07, W / 2, H - 0.02, z + 0.07, '#7e2f22', S.metal); geo.box(-W / 2, H - 0.33, z - 0.13, W / 2, H - 0.29, z + 0.13, '#8f3828', S.metal); }
    geo.rod([-W / 2, H - 0.26, D - 0.42], [W / 2, H - 0.26, D - 0.42], 0.2, '#b4bbc0', S.metal, { seg: 8 }); for (let i = 0; i < 6; i++) geo.box(-W / 2 + 1 + i * 2 - 0.03, H - 0.48, D - 0.64, -W / 2 + 1 + i * 2 + 0.03, H, D - 0.2, '#7d858c', S.metal);
    for (const x of [-3.9, 1.0, 4.6]) for (const z of [3.8, 7.0]) K.lampPanel(x, z, 0.24, 1.7, { y: H - 0.42, r: 2.5, i: 0.62, frame: '#e8ecee', c: [1, 0.95, 0.84] });
    // ---- אנשים ----
    K.person(1.75, 5.1, { kind: 'worker', act: 'stock', yaw: Math.PI / 2 + 0.1 }); K.person(-0.75, 6.65, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(-2.05, 5.75, { yaw: -Math.PI / 2, act: 'browse' });
  },
};
function tireStack2(K, x, z, n) { const { geo } = K, r = 0.29, h = 0.19; for (let i = 0; i < n; i++) geo.cyl(x, i * h, z, r, h - 0.02, '#26282b', S.gloss, { seg: 10, r2: r * 0.94, caps: i === n - 1 ? 't' : '', aoB: 0.5 }); }
