// חלקים לדירות apt_n0 ו-apt_n3: רהיטי בית (מיטה, ספה, כורסה, ארון ספרים, מטבח), מנורות, וילונות, חיפויי קיר, במה שעולים עליה, ותנועה קצרה של חפצים.
// הכול על ערכת החדרים: אותו חומר, אותו עט (kit_geo.js). הפנים של כל רהיט אל yaw (‎-z המקומי), הגב אל ‎+z.
import { m } from './kit_mat.js';

export const PI = Math.PI;
export const GLOW = m('flat', '#ffe9c6', { glow: 1, kind: 4 }), SHADE = m('fabric', '#ffe6bd', { glow: 0.72, kind: 4 }), BULB = m('flat', '#fff3d8', { glow: 1, kind: 4 });
export const BRASS = m('metal', '#c4a878', { gloss: 0.9 }), COPPER = m('metal', '#bd8160', { gloss: 0.85 }), STEEL = m('metal', '#c4cad0', { gloss: 0.8 }), IRON = m('metal', '#3a3f45', { gloss: 0.4 }), BLACK = m('flat', '#17191c', { gloss: 0.4 }), WHITE = m('flat', '#f6f4ee', { gloss: 0.15 }), LINEN = m('fabric', '#f7f3ea');
export const rnd = (s) => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const pl = (p) => (Array.isArray(p) ? { x: p[0], z: p[1], yaw: p[2] || 0 } : p);

// ---------- צורות ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** מרובע חופשי: מסדר לבד את כיוון הסיבוב לפי הנורמל */
export function face(g, a, b, c, d, n, mt, u = 1, v = 1, ao = 1) { const k = dot(cross(sub(b, a), sub(c, a)), n) >= 0; g.quad(...(k ? [a, b, c, d] : [d, c, b, a]), n, mt, k ? [[0, 0], [u, 0], [u, v], [0, v]] : [[0, v], [u, v], [u, 0], [0, 0]], ao); }
/** קורה בין שתי נקודות: w רוחב, t עובי, הסיב לאורך. ref — לאן פונה העובי (ברירת מחדל: למעלה; לקורה זקופה: ‎+z) */
export function beam(g, a, b, w, t, mt, ref) {
  const D = norm(sub(b, a)), L = Math.hypot(...sub(b, a)), r = ref || (Math.abs(D[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0]), X = norm(cross(r, D)), Y = cross(D, X);
  const P = (e, i, j) => { const q = e ? b : a; return [q[0] + X[0] * i * w / 2 + Y[0] * j * t / 2, q[1] + X[1] * i * w / 2 + Y[1] * j * t / 2, q[2] + X[2] * i * w / 2 + Y[2] * j * t / 2]; }, neg = (q) => [-q[0], -q[1], -q[2]];
  for (const s of [1, -1]) { face(g, P(0, s, -1), P(1, s, -1), P(1, s, 1), P(0, s, 1), s > 0 ? X : neg(X), mt, L, t, 0.92); face(g, P(0, -1, s), P(1, -1, s), P(1, 1, s), P(0, 1, s), s > 0 ? Y : neg(Y), mt, L, w); }
  face(g, P(0, -1, -1), P(0, 1, -1), P(0, 1, 1), P(0, -1, 1), neg(D), mt, w, t, 0.9); face(g, P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1), D, mt, w, t);
}
/** לוח עומד עם סיב אנכי */
export const plank = (g, x, y, z, w, h, t, mt) => beam(g, [x, y, z], [x, y + h, z], w, t, mt, [0, 0, 1]);
/** טבעת: ציר 'y' (שוכבת) או 'z' (עומדת) */
export function ring(g, x, y, z, R, r, mt, axis = 'y', seg = 20, side = 5) { let p = null; for (let i = 0; i <= seg; i++) { const a = (i / seg) * PI * 2, q = axis === 'y' ? [x + Math.cos(a) * R, y, z + Math.sin(a) * R] : axis === 'x' ? [x, y + Math.cos(a) * R, z + Math.sin(a) * R] : [x + Math.cos(a) * R, y + Math.sin(a) * R, z]; if (p) g.rod(p, q, r, mt, side); p = q; } }
/** עיגול שטוח שפונה אל ‎-z (מראה, עדשה, לוח שעון) */
export const disc = (g, x, y, z, r, mt, seg = 24) => { for (let i = 0; i < seg; i += 2) { const p = (k) => [x + Math.cos((k / seg) * PI * 2) * r, y + Math.sin((k / seg) * PI * 2) * r, z]; face(g, [x, y, z], p(i), p(i + 1), p(i + 2), [0, 0, -1], mt, r, r); } };
/** כרית נוי מרובעת ותפוחה, נשענת אחורה */
export function cushion(g, x, y, z, s, mt, lean = 0.22, yaw = 0) { const N = 4, t = s * 0.3, c = Math.cos(yaw), n = Math.sin(yaw), P = (i, j, e) => { const u = i / N * 2 - 1, v = j / N * 2 - 1, k = Math.sqrt(Math.max(0, (1 - u * u) * (1 - v * v))), a = u * s * (1 - 0.1 * (1 - v * v)), b = v * s * (1 - 0.1 * (1 - u * u)), d = e * t * k; return [x + a * c - d * n, y + b, z + a * n + d * c + (b + s) * lean]; }; for (const e of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const u = (i + 0.5) / N * 2 - 1, v = (j + 0.5) / N * 2 - 1, q = norm([u * 0.6, v * 0.6 + 0.12, e]); face(g, P(i, j, e), P(i + 1, j, e), P(i + 1, j + 1, e), P(i, j + 1, e), [q[0] * c - q[2] * n, q[1], q[0] * n + q[2] * c], mt, 0.1, 0.1, 0.86 + v * 0.14); } }
/** כתם אור קטן על תקרה (פונה למטה) */
export const spark = (g, x, y, z, r, mt) => g.quad([x - r, y, z], [x, y, z - r], [x + r, y, z], [x, y, z + r], [0, -1, 0], mt, [[0, 0], [1, 0], [1, 1], [0, 1]]);

// ---------- חפצים קטנים (מציירים בתוך put) ----------
const BK = ['#7d2f2a', '#28466a', '#2f5d46', '#b98a3e', '#5a3d5e', '#d9cfb8', '#3a3f48', '#a35a33', '#8a8f7a', '#c9b48a'];
const book = (g, x, y, z0, w, h, z1, mt) => { const X = x + w, Y = y + h; g.quad([X, y, z0], [x, y, z0], [x, Y, z0], [X, Y, z0], [0, 0, -1], mt, [[0, 0], [w, 0], [w, h], [0, h]], [0.8, 0.8, 1, 1]); g.quad([x, Y, z1], [X, Y, z1], [X, Y, z0], [x, Y, z0], [0, 1, 0], mt, [[0, 0], [w, 0], [w, 0.1], [0, 0.1]]); face(g, [x, y, z0], [x, y, z1], [x, Y, z1], [x, Y, z0], [-1, 0, 0], mt, 0.1, h, 0.8); face(g, [X, y, z0], [X, y, z1], [X, Y, z1], [X, Y, z0], [1, 0, 0], mt, 0.1, h, 0.8); };
/** ספרים עומדים מ-x0 עד x1 על y */
export function books(g, x0, x1, y, z, d, H, seed, pal = BK) { const r = rnd(seed); let x = x0; while (x < x1 - 0.03) { const w = Math.min(x1 - x, 0.034 + r() * 0.036), h = H * (0.72 + r() * 0.28); book(g, x, y, z - (d / 2) * (0.86 + r() * 0.14), w - 0.003, h, z + d / 2, m('flat', pal[(r() * pal.length) | 0])); x += w; } }
export const pile = (g, x, y, z, n, seed) => { const r = rnd(seed); for (let i = 0; i < n; i++) { g.box(x + (r() - 0.5) * 0.03, y, z + (r() - 0.5) * 0.03, 0.24 - r() * 0.05, 0.032, 0.17 - r() * 0.03, m('flat', BK[(r() * BK.length) | 0])); y += 0.033; } return y; };
export const vase = (g, x, y, z, s, c, twig) => { const mt = m('flat', c, { gloss: 0.55 }); g.cyl(x, y, z, 0.05 * s, 0.085 * s, 0.13 * s, mt, 12, { noTop: true }); g.cyl(x, y + 0.13 * s, z, 0.085 * s, 0.035 * s, 0.1 * s, mt, 12, { noTop: true }); g.cyl(x, y + 0.23 * s, z, 0.035 * s, 0.045 * s, 0.04 * s, mt, 12, { top: BLACK }); if (twig) for (let i = 0; i < 7; i++) { const a = i * 2.4, k = 0.1 + (i % 3) * 0.05, t = [x + Math.cos(a) * k * s, y + (0.55 + (i % 4) * 0.07) * s, z + Math.sin(a) * k * s]; g.rod([x, y + 0.25 * s, z], t, 0.005 * s, m('flat', '#6a5238'), 4); g.ball(t[0], t[1], t[2], 0.035 * s, 0.055 * s, 0.035 * s, m('flat', twig), 5, 4); } };
export const bowl = (g, x, y, z, s, c, fruit) => { g.cyl(x, y, z, 0.07 * s, 0.17 * s, 0.08 * s, m('flat', c, { gloss: 0.6 }), 14, { top: m('flat', '#cfc7b6') }); if (fruit) for (let i = 0; i < 6; i++) { const a = i * 1.257; g.ball(x + (i ? Math.cos(a) * 0.085 * s : 0), y + (i ? 0.105 : 0.13) * s, z + (i ? Math.sin(a) * 0.085 * s : 0), 0.045 * s, 0.045 * s, 0.045 * s, m('flat', fruit[i % fruit.length], { gloss: 0.4 }), 6, 4); } };
export const mug = (g, x, y, z, c) => { g.cyl(x, y, z, 0.035, 0.04, 0.09, m('flat', c, { gloss: 0.5 }), 8, { top: m('flat', '#4a2f1c') }); };
export const sprig = (g, x, y, z, s, pot = '#d9d2c4', lf = '#4f8a45') => { g.cyl(x, y, z, 0.05 * s, 0.065 * s, 0.1 * s, m('flat', pot, { gloss: 0.3 }), 10, { top: m('concrete', '#4a3626') }); const mt = m('leaf', lf), md = m('leaf', '#7fae5e'); g.ball(x, y + 0.17 * s, z, 0.1 * s, 0.085 * s, 0.1 * s, mt, 6, 4); g.ball(x + 0.07 * s, y + 0.13 * s, z + 0.03 * s, 0.06 * s, 0.055 * s, 0.06 * s, md, 5, 3); g.ball(x - 0.06 * s, y + 0.14 * s, z - 0.04 * s, 0.065 * s, 0.06 * s, 0.06 * s, md, 5, 3); };
export const lampT = (g, x, y, z, s = 1, foot = BRASS) => { g.cyl(x, y, z, 0.075 * s, 0.065 * s, 0.02, foot, 12); g.cyl(x, y + 0.02, z, 0.012, 0.012, 0.24 * s, foot, 6, { noTop: true }); g.cyl(x, y + 0.23 * s, z, 0.15 * s, 0.1 * s, 0.2 * s, SHADE, 14, { bottom: true }); };

// ---------- קירות, תקרה וחלונות ----------
/** חיפוי מסגרות נגרות (שייקר) לגובה h על קיר, מ-u0 עד u1. הלוח עצמו — ה-dado של החדר */
export function wainscot(K, side, u0, u1, o = {}) {
  const h = o.h || 1, mt = o.m || WHITE, w = u1 - u0, p = K.wall(side, (u0 + u1) / 2, 0.012), n = Math.max(1, Math.round(w / (o.step || 0.62)));
  K.put(p, 0, 0, 0, (g) => { g.box(0, h - 0.09, 0, w, 0.09, 0.024, mt); g.box(0, h, -0.012, w, 0.028, 0.06, mt, { bottom: true, bev: 0.008 }); g.box(0, 0.0, -0.006, w, 0.15, 0.036, mt); for (let i = 0; i <= n; i++) g.box(-w / 2 + 0.04 + ((w - 0.08) * i) / n, 0.15, 0, 0.08, h - 0.24, 0.024, mt, { noTop: true }); });
}
/** מסגרות עדינות על הקיר (בואזרי) */
export function frames(K, side, u0, u1, y0, y1, n, mt = WHITE) { const w = (u1 - u0) / n; for (let i = 0; i < n; i++) K.put(K.wall(side, u0 + w * (i + 0.5), 0.01), 0, 0, 0, (g) => { const q = w - 0.18; for (const y of [y0, y1 - 0.035]) g.box(0, y, 0, q, 0.035, 0.022, mt, { bottom: true }); for (const s of [-1, 1]) g.box(s * (q / 2 - 0.0175), y0, 0, 0.035, y1 - y0, 0.022, mt, { noTop: true }); }); }
/** קיר פסי עץ אמיתיים (עומק, לא ציור) */
export function slatWall(K, side, u0, u1, o = {}) { const w = u1 - u0, h = (o.h || K.R.h) - (o.y || 0), s = o.step || 0.085, n = Math.floor(w / s), mt = o.m || m('veneer', '#7a5030', { gloss: 0.2 }); K.put(K.wall(side, (u0 + u1) / 2, 0.03), 0, 0, 0, (g) => { g.plane(0, o.y || 0, 0.02, w, h, o.back || m('flat', '#2a1d14')); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * (w / n), a = [x - s * 0.29, o.y || 0], b = [x + s * 0.29, h + (o.y || 0)], z = -0.03; g.quad([b[0], a[1], z], [a[0], a[1], z], [a[0], b[1], z], [b[0], b[1], z], [0, 0, -1], mt, [[a[1], 0], [a[1], 0.05], [b[1], 0.05], [b[1], 0]], 1); for (const e of [-1, 1]) { const q = e < 0 ? a[0] : b[0]; face(g, [q, a[1], z], [q, a[1], 0.02], [q, b[1], 0.02], [q, b[1], z], [e, 0, 0], mt, 0.05, h, 0.7); } } }); }
/** כרכוב בפינת התקרה */
export function crown(K, sides, mt = WHITE, s = 0.09) { const h = K.R.h; for (const q of sides) { const p = K.wall(q, 0.001, s / 2), L = p.len; const c = K.wall(q, L / 2, s / 2); K.put(c, 0, 0, 0, (g) => { g.box(0, h - s, 0, L - 0.16, s, s, mt, { noTop: true, bottom: true, ao: 1 }); g.box(0, h - s - 0.045, s * 0.26, L - 0.16, 0.045, s * 0.5, mt, { noTop: true, bottom: true, ao: 1 }); }); } }
/** תקרה מונמכת מסביב עם פס אור נסתר */
export function cove(K, o = {}) {
  const R = K.R, h = R.h, w = o.w || 0.7, dr = o.drop || 0.16, mt = o.m || m('plaster', '#fbf8f0', { glow: 0.12 }), x0 = R.x0 + 0.08, x1 = R.x1 - 0.08, z0 = R.z0 + (o.n ?? 0.08), z1 = R.z1 - 0.08, X0 = x0 + w, X1 = x1 - w, Z0 = z0 + w, Z1 = z1 - w, y = h - dr, G = m('flat', o.color || '#ffdf9f', { glow: 1, kind: 4 });
  K.put([0, 0, 0], 0, 0, 0, (g) => {
    for (const [a, b, c, d] of [[x0, z0, x1, Z0], [x0, Z1, x1, z1], [x0, Z0, X0, Z1], [X1, Z0, x1, Z1]]) g.flat(a, b, c, d, y, mt, false);
    for (const [e, H, q] of [[0, 0.05, mt], [0.05, 0.06, G]]) { const A = y + e, B = A + H; face(g, [X0, A, Z0], [X1, A, Z0], [X1, B, Z0], [X0, B, Z0], [0, 0, 1], q, X1 - X0, H); face(g, [X0, A, Z1], [X1, A, Z1], [X1, B, Z1], [X0, B, Z1], [0, 0, -1], q, X1 - X0, H); face(g, [X0, A, Z0], [X0, A, Z1], [X0, B, Z1], [X0, B, Z0], [1, 0, 0], q, Z1 - Z0, H); face(g, [X1, A, Z0], [X1, A, Z1], [X1, B, Z1], [X1, B, Z0], [-1, 0, 0], q, Z1 - Z0, H); }
    if (o.n) face(g, [x0, y, z0], [x1, y, z0], [x1, h, z0], [x0, h, z0], [0, 0, -1], mt, x1 - x0, dr);
  });
}
/** קורות עץ בתקרה: axis — הכיוון שלאורכו הקורה, n קורות */
export function beams(K, axis, n, mt, o = {}) { const R = K.R, h = R.h, w = o.w || 0.16, t = o.t || 0.16; K.put([0, 0, 0], 0, 0, 0, (g) => { for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; if (axis === 'x') { const z = R.z0 + (R.z1 - R.z0) * k; beam(g, [R.x0 + 0.08, h - t / 2, z], [R.x1 - 0.08, h - t / 2, z], w, t, mt); } else { const x = R.x0 + (R.x1 - R.x0) * k; beam(g, [x, h - t / 2, R.z0 + 0.08], [x, h - t / 2, R.z1 - 0.08], w, t, mt); } } }); }
/** וילון מלא עד הרצפה: קפלים רכים מ-u0 עד u1 על קיר side */
export function drape(K, side, u0, u1, o = {}) {
  const h = o.h || K.R.h - 0.14, w = u1 - u0, n = Math.max(3, Math.round(w / 0.13)), c = m('fabric', o.color || '#e9e2d2'), p = K.wall(side, (u0 + u1) / 2, o.out ?? 0.15), S = 4, y0 = o.y ?? 0.025;
  K.put(p, 0, 0, 0, (g) => { const N = n * S, X = (i) => -w / 2 + (w * i) / N, Z = (i) => Math.cos((i / S) * PI * 2) * 0.05; for (let i = 0; i < N; i++) { const a = [X(i + 1), Z(i + 1)], b = [X(i), Z(i)], dl = Math.hypot(a[0] - b[0], a[1] - b[1]), nn = [(a[1] - b[1]) / dl, 0, -(a[0] - b[0]) / dl], q = (z) => 0.74 + 0.26 * (0.5 - z * 10), A = q(a[1]), B = q(b[1]); g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], nn, c, [[X(i + 1), 0], [X(i), 0], [X(i), h], [X(i + 1), h]], [A * 0.86, B * 0.86, B, A]); } });
  K.shadow(p.x, p.z, w, 0.14, p.yaw, 0.35);
}
/** זוג וילונות לחלון ומוט */
export function drapes(K, side, u0, u1, o = {}) { const w = o.w || 0.7, h = o.h || K.R.h - 0.14; drape(K, side, u0, u0 + w, { ...o, h }); drape(K, side, u1 - w, u1, { ...o, h }); const p = K.wall(side, (u0 + u1) / 2, o.out ?? 0.15), L = u1 - u0 + 0.16, q = o.rod || BRASS; K.put(p, 0, 0, 0, (g) => { g.rod([-L / 2, h + 0.02, 0], [L / 2, h + 0.02, 0], 0.016, q, 6); for (const s of [-1, 1]) g.ball(s * L / 2, h + 0.02, 0, 0.035, 0.035, 0.035, q, 8, 6); }); }
/** תמונה ממוסגרת עם פספרטו. key — ייחודי לציור */
export function art(K, p, o) { const w = o.w || 0.9, h = o.h || 0.65, y = o.y ?? 1.3, q = pl(p), b = o.mat ?? 0.07, W = w + b * 2, H = h + b * 2, f = o.frame || m('veneer', '#5b3d26'); K.put(q, 0, 0, 0, (g) => { g.box(0, y - b - 0.03, 0, W + 0.06, H + 0.06, 0.035, f, { bottom: true, ao: 1, bev: 0.01 }); if (b) g.plane(0, y - b, -0.0195, W, H, m('paper' === o.pm ? 'paper' : 'flat', o.matc || '#f4efe4')); }); const s = K.pt(q, 0, -0.018); K.sign({ x: s.x, z: s.z, y, w, h, yaw: q.yaw, key: 'art-' + o.key, draw: o.draw, px: o.px || Math.min(420, Math.round(w * 300)), glow: o.glow }); }
/** מסגרת פתח (פתח פתוח ברוחב w) — משקוף מעוצב בשני הצדדים. axis 'x' — הפתח על קיר לאורך x */
export function casing(K, x, z, axis, w, h, mt = WHITE, t = 0.09) { K.put([x, z, axis === 'x' ? 0 : PI / 2], 0, 0, 0, (g) => { for (const s of [-1, 1]) g.box(s * (w / 2 + t / 2 - 0.012), 0, 0, t, h, 0.23, mt, { noTop: true }); g.box(0, h - 0.012, 0, w + t * 2 + 0.03, 0.1, 0.25, mt, { bottom: true, bev: 0.01, ao: 1 }); }); }
/** שטיח שכבות: בסיס, מסגרת ופסים. מידות w×d */
export function rug(K, x, z, w, d, o = {}) { K.put([x, z, o.yaw || 0], 0, 0, 0, (g) => { const T = o.tex || 'carpet', L = [[0, o.color || '#d8d2c4']]; if (o.border) L.push([o.bw || 0.12, o.border], [(o.bw || 0.12) + (o.bt || 0.06), o.color || '#d8d2c4']); let y = o.y || 0.008; g.box(0, o.y || 0, 0, w, 0.014, d, m(T, L[0][1]), { ao: 0.95 }); y += 0.008; for (const [k, c] of L.slice(1)) { g.flat(-w / 2 + k, -d / 2 + k, w / 2 - k, d / 2 - k, (y += 0.003), m(T, c), true); } if (o.stripes) { const q = (o.bw || 0) + (o.bt || 0) + 0.1, n = o.stripes.n || 5, sw = o.stripes.w || 0.1; y += 0.003; for (let i = 0; i < n; i++) { const c = -d / 2 + q + ((d - 2 * q) * (i + 0.5)) / n; g.flat(-w / 2 + q, c - sw / 2, w / 2 - q, c + sw / 2, y, m(T, o.stripes.color), true); } } if (o.diamonds) { y += 0.003; const n = o.diamonds.n || 4, r = o.diamonds.r || 0.22; for (let i = 0; i < n; i++) { const c = -w / 2 + (w * (i + 0.5)) / n; for (const [k, col] of [[r, o.diamonds.color], [r * 0.55, o.diamonds.in || o.color]]) g.quad([c, y, k], [c + k, y, 0], [c, y, -k], [c - k, y, 0], [0, 1, 0], m(T, col), [[0, 0], [k, 0], [k, k], [0, k]]), (y += 0.0015); } } }); }
export function rugRound(K, x, z, r, L) { K.put([x, z, 0], 0, 0, 0, (g) => { let y = 0; for (const [k, c] of L) { g.cyl(0, y, 0, r * k, r * k, 0.012, m('carpet', c), 36); y += 0.004; } }); }

// ---------- רהיטים ----------
/** מיטה: הראש אל ‎+z. head: 'panel' מרופד | 'wood' | 'slats'; o: {w, l, frame, color (שמיכה), throw, pillow, y} */
export function bed(K, p, o = {}) {
  const w = o.w || 1.6, l = 2.05, f = o.frame || m('veneer', '#8a5f3a'), c = m('fabric', o.color || '#8fa9b8'), th = m('carpet', o.throw || '#c98a4a'), H = o.hh || 1.15;
  const r = K.put(p, w + 0.1, l + 0.14, 0.6, (g) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (w / 2 - 0.1), 0, z * (l / 2 - 0.12), 0.07, 0.14, 0.07, f, { noTop: true });
    g.box(0, 0.13, 0, w + 0.06, 0.2, l + 0.04, f, { bev: 0.015, bottom: true }); g.box(0, 0.33, 0, w - 0.04, 0.2, l - 0.04, LINEN, { bev: 0.05 });
    g.box(0, 0.37, -0.26, w + 0.05, 0.22, l - 0.56, c, { bev: 0.06 }); g.box(0, 0.42, 0.48, w + 0.055, 0.178, 0.16, LINEN, { bev: 0.04 });
    if (o.throw) g.box(0, 0.36, -0.68, w + 0.075, 0.245, 0.5, th, { bev: 0.05 });
    const n = w > 1.2 ? 2 : 1; for (let i = 0; i < n; i++) { const x = n > 1 ? (i ? 1 : -1) * w * 0.25 : 0; g.ball(x, 0.6, 0.8, w / n * 0.42, 0.1, 0.2, LINEN, 12, 7); cushion(g, x, 0.74, 0.62, 0.19, m('fabric', o.pillow || '#ffffff'), 0.4); }
    if (o.head === 'wood') { for (const s of [-1, 1]) plank(g, s * (w / 2 - 0.02), 0, l / 2 + 0.04, 0.09, H + 0.06, 0.07, f); for (let i = 0; i < 4; i++) beam(g, [-w / 2, 0.5 + i * (H - 0.5) / 3.2, l / 2 + 0.04], [w / 2, 0.5 + i * (H - 0.5) / 3.2, l / 2 + 0.04], 0.03, 0.15, f); } else { const q = o.wide || w + 0.1, k = Math.round(q / 0.34), hm = m('fabric', o.headc || '#cfc4b0'); g.box(0, 0.1, l / 2 + 0.05, q, H - 0.1, 0.05, f); for (let i = 0; i < k; i++) g.box(-q / 2 + (q * (i + 0.5)) / k, 0.32, l / 2 - 0.0, q / k - 0.012, H - 0.36, 0.08, hm, { bev: 0.03 }); }
  }, o);
  r.lie = { ...K.pt(r, 0, -0.85), y: 0.56, lie: true }; return r;
}
export const nightstand = (K, p, o = {}) => K.put(p, 0.48, 0.4, 0.5, (g) => { const w = o.m || m('veneer', '#8a5f3a'), k = o.k || BRASS; for (const x of [-0.19, 0.19]) for (const z of [-0.15, 0.15]) g.box(x, 0, z, 0.035, 0.14, 0.035, k, { noTop: true }); g.box(0, 0.14, 0, 0.48, 0.36, 0.38, w, { bev: 0.012, bottom: true }); g.box(0, 0.31, -0.193, 0.44, 0.008, 0.008, BLACK); g.box(0, 0.42, -0.2, 0.1, 0.014, 0.02, k); g.box(0, 0.24, -0.2, 0.1, 0.014, 0.02, k); lampT(g, -0.08, 0.5, 0.04, 1.05, k); pile(g, 0.13, 0.5, -0.05, 2, o.seed || 3); }, o);
/** ארון בגדים: דלתות עם מסגרת, קרניז ורגלית */
export const wardrobe = (K, p, o = {}) => { const w = o.w || 2.2, h = o.h || 2.3, d = o.d || 0.6, c = o.m || WHITE, k = o.k || BRASS, n = Math.round(w / 0.55); return K.put(p, w, d, h, (g) => { g.box(0, 0.08, 0, w, h - 0.08, d, c); g.box(0, 0, 0.03, w - 0.04, 0.08, d - 0.08, BLACK, { noTop: true }); g.box(0, h, -0.02, w + 0.06, 0.05, d + 0.08, c, { bottom: true, bev: 0.02 }); for (let i = 0; i < n; i++) { const x = -w / 2 + (w * (i + 0.5)) / n, q = w / n - 0.012; g.box(x, 0.11, -d / 2 - 0.008, q, h - 0.15, 0.016, c); if (o.flat !== true) { for (const y of [0.11, h * 0.42, h - 0.14]) g.box(x, y, -d / 2 - 0.02, q, 0.1, 0.012, c, { bottom: true }); for (const s of [-1, 1]) g.box(x + s * (q / 2 - 0.04), 0.11, -d / 2 - 0.02, 0.08, h - 0.15, 0.012, c, { noTop: true }); } g.box(x + (i % 2 ? -1 : 1) * (q / 2 - 0.045), h * 0.42, -d / 2 - 0.045, 0.018, 0.22, 0.018, k, { bottom: true }); } }); };
/** ספרייה פתוחה: cols×rows תאים; fill(g, i, j, x, y, w, h, d) — ציור לתא (ברירת מחדל: ספרים וקישוטים). led — פס אור מתחת לכל מדף */
export function bookcase(K, p, o = {}) {
  const w = o.w || 2.4, h = o.h || 2.2, d = o.d || 0.32, C = o.cols || 3, R = o.rows || 5, f = o.m || m('veneer', '#7a5233'), bk = o.back || f, T = 0.035, y0 = o.base ?? 0.08, cw = (w - T) / C, ch = (h - y0 - T) / R;
  return K.put(p, w, d, h, (g) => {
    g.box(0, 0, 0.03, w - 0.04, y0, d - 0.06, BLACK, { noTop: true }); g.plane(0, y0, d / 2 - 0.012, w, h - y0, bk);
    for (let i = 0; i <= C; i++) plank(g, -w / 2 + T / 2 + cw * i, y0, 0, T, h - y0, d, f); for (let j = 0; j <= R; j++) g.box(0, y0 + ch * j, 0, w, T, d, f, { bottom: true }); if (o.top) g.box(0, h, -0.015, w + 0.06, 0.05, d + 0.05, f, { bottom: true, bev: 0.015 });
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
      const x = -w / 2 + T / 2 + cw * (i + 0.5), y = y0 + ch * j + T, q = cw - T, H = ch - T, s = i * 7 + j * 13 + (o.seed || 1), D = d - 0.05;
      if (o.led && j) g.box(x, y0 + ch * (j + 1) - 0.012, d * 0.3, q - 0.06, 0.012, 0.02, GLOW, { bottom: true, noTop: true });
      if (o.doors && j < o.doors) { g.box(x, y - T * 0.5, -d / 2 - 0.004, q + 0.02, H + T * 0.6, 0.02, o.doorm || f); g.box(x, y + H - 0.07, -d / 2 - 0.022, 0.09, 0.014, 0.02, o.k || BRASS); continue; }
      if (o.fill && o.fill(g, i, j, x, y, q, H, D)) continue;
      const k = s % 5, Hb = Math.min(0.29, H - 0.03);
      if (k === 0) { books(g, x - q / 2 + 0.01, x + q * 0.1, y, 0.02, D * 0.7, Hb, s, o.pal); sprig(g, x + q * 0.3, y, 0, 0.9); } else if (k === 1) { pile(g, x - q * 0.22, y, 0, 4, s); vase(g, x + q * 0.24, y, 0, 0.75, s % 2 ? '#3f6f8c' : '#d8cdb8'); } else if (k === 2) { books(g, x - q * 0.05, x + q / 2 - 0.01, y, 0.02, D * 0.7, Hb, s, o.pal); bowl(g, x - q * 0.28, y, 0, 0.6, '#b9835a'); } else books(g, x - q / 2 + 0.01, x + q / 2 - (k === 3 ? 0.01 : 0.12), y, 0.02, D * 0.7, Hb, s, o.pal);
    }
  }, o);
}
/** ספה: גוף נמוך, כריות גב נפרדות, רגליים. chaise: 'l' | 'r' (מבט של היושב) — שזלונג. pil — צבעי כריות נוי */
export function sofa(K, p, o = {}) {
  const w = o.w || 2.3, d = 0.92, T = o.tex || 'fabric', c = m(T, o.color || '#b9b2a4'), n = o.n || Math.max(1, Math.round(w / 0.8)), lg = o.legs || m('veneer', '#5a3c26'), iw = (w - 0.36) / n, r = K.put(p, w, d, 0.5, (g) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(x * (w / 2 - 0.12), 0, z * (d / 2 - 0.12), 0.018, 0.028, 0.13, lg, 7, { noTop: true });
    g.box(0, 0.13, 0, w, 0.17, d, c, { bev: 0.03, bottom: true }); g.box(0, 0.28, d / 2 - 0.1, w, 0.42, 0.2, c, { bev: 0.06 }); for (const s of [-1, 1]) g.box(s * (w / 2 - 0.09), 0.28, 0, 0.18, 0.28, d, c, { bev: 0.05 });
    for (let i = 0; i < n; i++) { const x = -w / 2 + 0.18 + iw * (i + 0.5); g.box(x, 0.29, -0.1, iw - 0.016, 0.17, d - 0.24, c, { bev: 0.045 }); g.box(x, 0.44, 0.22, iw - 0.03, 0.4, 0.18, c, { bev: 0.07 }); }
    if (o.chaise) { const s = o.chaise === 'l' ? -1 : 1, x = s * (w / 2 - 0.18 - iw / 2); g.box(x, 0.13, -d / 2 - 0.33, iw + 0.12, 0.17, 0.68, c, { bev: 0.03, bottom: true }); g.box(x, 0.29, -d / 2 - 0.3, iw - 0.016, 0.17, 0.72, c, { bev: 0.045 }); }
    (o.pil || []).forEach((q, i) => { const s = i % 2 ? 1 : -1, x = s * (w / 2 - 0.36 - (i >> 1) * 0.3); cushion(g, x, 0.65, -0.02 - (i >> 1) * 0.09, 0.2, m('fabric', q), 0.24, s * 0.16); });
    if (o.throw) { g.box(w * 0.2, 0.31, -0.02, 0.5, 0.165, d - 0.36, m('carpet', o.throw), { bev: 0.04 }); g.box(w * 0.2, 0.44, 0.215, 0.5, 0.415, 0.2, m('carpet', o.throw), { bev: 0.07 }); }
  }, o);
  if (o.chaise) { const s = o.chaise === 'l' ? -1 : 1, q = K.pt(r, s * (w / 2 - 0.18 - iw / 2), -d / 2 - 0.33); K.solid(q.x, q.z, iw + 0.12, 0.68, r.yaw, 0.45); }
  r.seats = []; for (let i = 0; i < n; i++) r.seats.push({ ...K.pt(r, -w / 2 + 0.18 + iw * (i + 0.5), -0.06), sit: true }); return r;
}
/** כורסה: מסגרת עץ עם מושב וגב נטויים. rock — כיסא נדנדה */
export function loungeGeo(g, o = {}) {
  const w = o.wood || m('veneer', '#7a4f2e', { gloss: 0.25 }), c = m(o.tex || 'fabric', o.color || '#a7663a'), W = 0.62;
  for (const s of [-1, 1]) { const x = s * W / 2; if (o.rock) { let q = null; for (let i = 0; i <= 8; i++) { const a = -0.62 + i * 0.155, t = [x, 1.05 - Math.cos(a) * 1.03, Math.sin(a) * 1.03 + 0.05]; if (q) beam(g, q, t, 0.045, 0.04, w); q = t; } } beam(g, [x, o.rock ? 0.07 : 0, -0.3], [x, 0.58, -0.32], 0.045, 0.05, w); beam(g, [x, o.rock ? 0.07 : 0, 0.36], [x, 0.6, 0.27], 0.045, 0.05, w); beam(g, [x, 0.6, -0.38], [x, 0.63, 0.34], 0.075, 0.035, w); beam(g, [x, 0.32, -0.3], [x, 0.26, 0.32], 0.04, 0.06, w); }
  beam(g, [-W / 2, 0.32, -0.3], [W / 2, 0.32, -0.3], 0.04, 0.06, w); beam(g, [0, 0.4, -0.36], [0, 0.33, 0.24], W - 0.07, 0.13, c); beam(g, [0, 0.36, 0.24], [0, 1.0, 0.5], W - 0.07, 0.12, c, [0, 0, 1]); if (o.head) beam(g, [0, 0.84, 0.36], [0, 1.02, 0.43], W - 0.2, 0.09, m('fabric', o.head), [0, 0, 1]);
}
export const lounge = (K, p, o = {}) => { const r = K.put(p, 0.68, 0.78, 0.5, (g) => loungeGeo(g, o), o); r.seat = { ...r, sit: true }; return r; };
/** כיסא אוכל: רגליים משופעות, מושב מרופד, גב */
export function chair(K, p, o = {}) {
  const w = o.wood || m('veneer', '#7a4f2e', { gloss: 0.25 }), c = o.seat || m('fabric', o.color || '#d8cdb8');
  const r = K.put(p, 0.46, 0.48, 0.46, (g) => { for (const s of [-1, 1]) { beam(g, [s * 0.2, 0, -0.2], [s * 0.18, 0.43, -0.17], 0.035, 0.035, w); beam(g, [s * 0.2, 0, 0.23], [s * 0.18, 0.44, 0.17], 0.035, 0.035, w); beam(g, [s * 0.18, 0.44, 0.17], [s * 0.18, 0.86, 0.26], 0.035, 0.03, w); } g.box(0, 0.42, -0.01, 0.44, 0.06, 0.42, c, { bev: 0.022, bottom: true }); if (o.back === 'pad') beam(g, [0, 0.54, 0.185], [0, 0.88, 0.255], 0.4, 0.055, c, [0, 0, 1]); else for (const y of [0.62, 0.8]) beam(g, [-0.18, y, 0.2 + (y - 0.6) * 0.24], [0.18, y, 0.2 + (y - 0.6) * 0.24], 0.025, 0.09, w); }, { a: 0.42, ...o });
  r.seat = { x: r.x, z: r.z, yaw: r.yaw, sit: true }; return r;
}
/** שולחן אוכל וכיסאות סביבו: n — מכל צד ארוך, ends. top, leg — חומרים; set(g, w, d, h) — מה שעל השולחן */
export function dining(K, p, o = {}) {
  const w = o.w || 1.9, d = o.d || 0.95, h = 0.75, t = o.top || m('veneer', '#a87546', { gloss: 0.3 }), lg = o.leg || m('veneer', '#5e3f28');
  const r = K.put(p, w, d, h, (g) => { if (o.round) { g.cyl(0, h - 0.045, 0, w / 2, w / 2, 0.045, t, 26, { bottom: true }); g.cyl(0, 0.03, 0, 0.16, 0.07, h - 0.08, lg, 12, { noTop: true }); g.cyl(0, 0, 0, w * 0.27, w * 0.25, 0.035, lg, 18); } else { g.box(0, h - 0.05, 0, w, 0.05, d, t, { bev: 0.014, bottom: true }); if (o.slab) for (const s of [-1, 1]) g.box(s * (w / 2 - 0.34), 0, 0, 0.09, h - 0.05, d - 0.26, lg, { noTop: true }); else for (const a of [-1, 1]) for (const b of [-1, 1]) beam(g, [a * (w / 2 - 0.07), 0, b * (d / 2 - 0.07)], [a * (w / 2 - 0.13), h - 0.05, b * (d / 2 - 0.13)], 0.06, 0.06, lg); if (!o.slab) for (const b of [-1, 1]) g.box(0, h - 0.13, b * (d / 2 - 0.13), w - 0.3, 0.08, 0.025, lg, { noTop: true, bottom: true }); } if (o.set) o.set(g, w, d, h); }, o);
  r.seats = []; const n = o.n || 0, C = (a, b, y) => r.seats.push(chair(K, K.pt(r, a, b, y), { ...o.chair, y: o.y }).seat);
  if (o.round) for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + 0.4, q = w / 2 + 0.2; C(Math.sin(a) * q, -Math.cos(a) * q, a + PI); } else { for (const s of [-1, 1]) for (let i = 0; i < n; i++) C(-w / 2 + (w * (i + 0.5)) / n, s * (d / 2 + 0.16), s < 0 ? PI : 0); if (o.ends) for (const s of [-1, 1]) C(s * (w / 2 + 0.18), 0, s < 0 ? PI / 2 : -PI / 2); }
  return r;
}
/** מטבח לאורך קיר. o: {w, m (חזיתות), top, splash, k (ידיות), upper: 'cab' | 'shelf' | null, hood, sinks, oven} */
export function kitchen(K, p, o = {}) {
  const w = o.w || 3.6, c = o.m || WHITE, t = o.top || m('marble', '#e9e4da'), k = o.k || BRASS, n = Math.round(w / 0.6), H = o.uh || 2.2;
  return K.put(p, w, 0.62, 0.92, (g) => {
    const cx = w * 0.17, X = (i) => -w / 2 + (w * (i + 0.5)) / n; g.box(0, 0, 0.05, w - 0.02, 0.09, 0.5, BLACK, { noTop: true }); g.box(0, 0.09, 0.01, w, 0.77, 0.58, c, { noTop: true }); g.box(0, 0.86, -0.005, w + 0.03, 0.045, 0.64, t, { bev: 0.01, bottom: true });
    const ov = Math.round((cx + w / 2) / (w / n) - 0.5);
    for (let i = 0; i < n; i++) { const x = X(i), q = w / n - 0.014; if (i === ov) { g.box(x, 0.12, -0.292, q, 0.72, 0.022, BLACK, { gloss: 1 }); g.box(x, 0.2, -0.305, q - 0.1, 0.36, 0.006, m('flat', '#3a2417', { gloss: 0.8, glow: 0.15 })); g.box(x, 0.66, -0.325, q - 0.08, 0.02, 0.025, STEEL, { bottom: true }); for (const e of [-0.15, 0, 0.15]) g.cyl(x + e, 0.76, -0.3, 0.018, 0.018, 0.02, STEEL, 8); continue; } g.box(x, 0.12, -0.288, q, 0.72, 0.018, c); for (const y of [0.12, 0.77]) g.box(x, y, -0.3, q, 0.07, 0.01, c, { bottom: true }); for (const s of [-1, 1]) g.box(x + s * (q / 2 - 0.035), 0.12, -0.3, 0.07, 0.72, 0.01, c, { noTop: true }); g.box(x, 0.785, -0.32, 0.16, 0.016, 0.02, k, { bottom: true }); }
    g.plane(0, 0.905, 0.302, w, (o.upper === null ? 0.6 : 0.62), o.splash || m('tile', '#e8efec'));
    for (const [sx, i] of (o.sinks === 1 ? [[-w * 0.3, 0]] : [[-w * 0.36, 0], [-w * 0.2, 1]])) { g.box(sx, 0.903, -0.01, 0.4, 0.008, 0.38, STEEL); g.box(sx, 0.909, -0.01, 0.33, 0.004, 0.31, m('metal', '#7f878d', { gloss: 0.7 })); void i; } { const sx = o.sinks === 1 ? -w * 0.3 : -w * 0.28; g.rod([sx, 0.9, 0.22], [sx, 1.24, 0.22], 0.014, k, 7); g.rod([sx, 1.24, 0.22], [sx, 1.27, 0.12], 0.013, k, 7); g.rod([sx, 1.27, 0.12], [sx, 1.15, 0.05], 0.013, k, 7); }
    g.box(cx, 0.905, -0.01, 0.58, 0.012, 0.5, BLACK); for (const a of [-0.14, 0.14]) for (const b of [-0.12, 0.12]) { g.cyl(cx + a, 0.917, b - 0.01, 0.085, 0.085, 0.004, m('flat', '#4a4e54', { gloss: 0.4 }), 14); } { const pm = m('metal', o.pot || '#b8653a', { gloss: 0.7 }); g.cyl(cx - 0.14, 0.921, 0.11, 0.1, 0.1, 0.13, pm, 14, { top: STEEL }); g.ball(cx - 0.14, 1.06, 0.11, 0.018, 0.018, 0.018, BLACK, 6, 4); }
    { const s = w * 0.4; g.box(s, 0.905, 0.12, 0.3, 0.02, 0.2, m('veneer', '#a9764a')); g.box(s, 0.925, 0.12, 0.17, 0.07, 0.1, m('flat', '#c98f4e'), { bev: 0.03 }); g.cyl(s - 0.28, 0.905, 0.18, 0.05, 0.055, 0.14, m('flat', '#e8e2d2', { gloss: 0.5 }), 10, { top: BLACK }); for (let i = 0; i < 4; i++) g.rod([s - 0.28, 1.0, 0.18], [s - 0.33 + i * 0.035, 1.24, 0.17 + (i % 2) * 0.04], 0.007, m('veneer', '#b98a58'), 4); } sprig(g, -w * 0.46, 0.905, 0.16, 0.9);
    if (o.hood !== null) { const hm = o.hood || STEEL; g.box(cx, 1.55, 0.1, 0.62, 0.09, 0.42, hm, { bottom: true }); g.quad([cx + 0.31, 1.64, -0.11], [cx - 0.31, 1.64, -0.11], [cx - 0.13, 1.9, 0.06], [cx + 0.13, 1.9, 0.06], [0, 0.5, -0.86], hm, [[0, 0], [0.6, 0], [0.4, 0.3], [0.2, 0.3]]); for (const s of [-1, 1]) face(g, [cx + s * 0.31, 1.64, -0.11], [cx + s * 0.31, 1.64, 0.31], [cx + s * 0.13, 1.9, 0.31], [cx + s * 0.13, 1.9, 0.06], [s * 0.86, 0.5, 0], hm, 0.4, 0.3); g.box(cx, 1.9, 0.18, 0.26, K.R.h - 1.9, 0.24, hm, { noTop: true }); g.box(cx, 1.542, 0.02, 0.4, 0.01, 0.05, GLOW, { bottom: true }); }
    const U = (x0, x1) => { if (x1 - x0 < 0.4) return; const q = x1 - x0, xc = (x0 + x1) / 2, N = Math.max(1, Math.round(q / 0.5)); if (o.upper === 'shelf') { for (const y of [1.48, 1.86]) { beam(g, [x0, y, 0.18], [x1, y, 0.18], 0.24, 0.035, o.shelfm || m('veneer', '#8a5f3a')); let x = x0 + 0.12, i = (y * 10) | 0; while (x < x1 - 0.1) { const e = i % 5, col = (o.ware || ['#f1ece0', '#3f6f8c', '#c98a4a', '#dfe6e4'])[i % 4], mt = m('flat', col, { gloss: 0.5 }); if (e === 0) { g.cyl(x, y + 0.018, 0.18, 0.07, 0.09, 0.035, mt, 10); g.cyl(x, y + 0.053, 0.18, 0.07, 0.09, 0.03, m('flat', '#f1ece0', { gloss: 0.5 }), 10); x += 0.27; } else if (e === 1) { g.cyl(x, y + 0.018, 0.18, 0.05, 0.05, 0.16, m('flat', '#e9dcc0', { gloss: 0.6 }), 10, { top: m('veneer', '#9a6b42') }); x += 0.15; } else if (e === 2) { mug(g, x, y + 0.018, 0.16, col); mug(g, x + 0.1, y + 0.018, 0.2, col); x += 0.28; } else if (e === 3) { bowl(g, x + 0.02, y + 0.018, 0.18, 0.62, col); x += 0.26; } else { sprig(g, x, y + 0.018, 0.18, 0.8); x += 0.2; } i++; } } } else { g.box(xc, 1.5, 0.14, q, H - 1.5, 0.34, c, { bottom: true }); g.box(xc, H, 0.13, q + 0.03, 0.045, 0.38, c, { bottom: true, bev: 0.012 }); for (let i = 0; i < N; i++) { const x = x0 + (q * (i + 0.5)) / N, e = q / N - 0.014; g.box(x, 1.51, -0.04, e, H - 1.53, 0.018, c, { bottom: true }); for (const y of [1.51, H - 0.09]) g.box(x, y, -0.052, e, 0.07, 0.01, c, { bottom: true }); for (const s of [-1, 1]) g.box(x + s * (e / 2 - 0.035), 1.51, -0.052, 0.07, H - 1.53, 0.01, c, { noTop: true }); g.box(x + (i % 2 ? -1 : 1) * (e / 2 - 0.035), 1.56, -0.07, 0.014, 0.13, 0.016, k, { bottom: true }); } g.box(xc, 1.488, 0.04, q - 0.06, 0.012, 0.03, GLOW, { bottom: true, noTop: true }); } };
    if (o.upper !== null) { if (o.hood === null) U(-w / 2, w / 2); else { U(-w / 2, cx - 0.36); U(cx + 0.36, w / 2); } }
  });
}
/** מקרר/עמודת תנור ברוחב 0.75 בתוך ארון */
export const fridge = (K, p, o = {}) => K.put(p, 0.8, 0.66, 2.2, (g) => { const c = o.m || STEEL, H = o.h || 2.2, k = o.k || STEEL; g.box(0, 0.06, 0, 0.8, H - 0.06, 0.62, o.side || c); g.box(0, 0, 0.03, 0.76, 0.06, 0.54, BLACK, { noTop: true }); g.box(0, 0.09, -0.316, 0.77, 0.68, 0.02, c); g.box(0, 0.79, -0.316, 0.77, H - 0.83, 0.02, c); g.box(-0.31, 0.95, -0.35, 0.022, 0.6, 0.022, k, { bottom: true }); g.box(-0.31, 0.4, -0.35, 0.022, 0.3, 0.022, k, { bottom: true }); });
/** אי: גוף, משטח ושרפרפים n בצד הקדמי */
export function island(K, p, o = {}) {
  const w = o.w || 2, d = o.d || 0.85, c = o.m || WHITE, t = o.top || m('marble', '#e9e4da'), r = K.put(p, w, d, 0.93, (g) => { g.box(0, 0, 0.12, w - 0.1, 0.07, d - 0.38, BLACK, { noTop: true }); g.box(0, 0.07, 0.1, w - 0.04, 0.81, d - 0.3, c, { noTop: true }); const n = Math.round(w / 0.62); for (let i = 0; i < n; i++) { const x = -w / 2 + 0.02 + ((w - 0.04) * (i + 0.5)) / n, q = (w - 0.04) / n - 0.1; for (const y of [0.15, 0.76]) g.box(x, y, -d / 2 + 0.244, q, 0.05, 0.014, c, { bottom: true }); for (const s of [-1, 1]) g.box(x + s * (q / 2 - 0.025), 0.15, -d / 2 + 0.244, 0.05, 0.66, 0.014, c, { noTop: true }); } if (o.slab) for (const s of [-1, 1]) g.box(s * (w / 2 - 0.025), 0, 0, 0.05, 0.88, d, t, { noTop: true }); g.box(0, 0.88, 0, w + 0.04, 0.05, d, t, { bev: 0.012, bottom: true }); if (o.set) o.set(g, 0.93); });
  for (let i = 0; i < (o.n || 0); i++) stool(K, K.pt(r, -w / 2 + (w * (i + 0.5)) / o.n, -d / 2 - 0.16, PI), o.stool); return r;
}
export const stool = (K, p, o = {}) => { const r = K.put(p, 0.36, 0.36, 0.5, (g) => { const w = o.wood || IRON, h = o.h || 0.68; for (const a of [-1, 1]) for (const b of [-1, 1]) beam(g, [a * 0.17, 0, b * 0.17], [a * 0.12, h, b * 0.12], 0.028, 0.028, w); for (const a of [-1, 1]) { beam(g, [-0.155, 0.24, a * 0.155], [0.155, 0.24, a * 0.155], 0.02, 0.02, w); beam(g, [a * 0.155, 0.24, -0.155], [a * 0.155, 0.24, 0.155], 0.02, 0.02, w); } g.cyl(0, h, 0, 0.17, 0.18, 0.06, o.seat || m('leather', '#8a5a36'), 14, { bottom: true }); }, { a: 0.35, ...o }); r.seat = { ...r, sit: true }; return r; };
/** שולחן סלון. kind: 'round' | 'box' | 'slab' */
export const coffee = (K, p, o = {}) => { const w = o.w || 1.1, d = o.d || 0.65, h = 0.38, t = o.top || m('veneer', '#9a6b42', { gloss: 0.3 }), l = o.leg || BRASS; return K.put(p, o.round ? w * 0.8 : w, o.round ? w * 0.8 : d, h, (g) => { if (o.round) { g.cyl(0, h - 0.04, 0, w / 2, w / 2, 0.04, t, 26, { bottom: true }); for (let i = 0; i < 3; i++) { const a = i * 2.094; beam(g, [Math.cos(a) * w * 0.4, 0, Math.sin(a) * w * 0.4], [Math.cos(a) * w * 0.28, h - 0.04, Math.sin(a) * w * 0.28], 0.035, 0.035, l); } } else { g.box(0, h - 0.045, 0, w, 0.045, d, t, { bev: 0.012, bottom: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * (w / 2 - 0.06), 0, b * (d / 2 - 0.06), 0.035, h - 0.045, 0.035, l, { noTop: true }); if (o.shelf) g.box(0, 0.12, 0, w - 0.14, 0.025, d - 0.14, t, { bottom: true }); } if (o.set) o.set(g, h); }, o); };
/** קונסולה / מזנון נמוך על רגליים */
export const credenza = (K, p, o = {}) => { const w = o.w || 1.8, d = o.d || 0.42, h = o.h || 0.72, c = o.m || m('veneer', '#8a5f3a'), k = o.k || BRASS, n = o.n || Math.round(w / 0.5); return K.put(p, w, d, h, (g) => { for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * (w / 2 - 0.08), 0, b * (d / 2 - 0.07), 0.035, 0.18, 0.035, k, { noTop: true }); g.box(0, 0.18, 0, w, h - 0.18, d, c, { bottom: true, top: o.top || c, bev: 0.01 }); for (let i = 0; i < n; i++) { const x = -w / 2 + (w * (i + 0.5)) / n; g.box(x, 0.21, -d / 2 - 0.008, w / n - 0.02, h - 0.24, 0.016, c, { bev: 0.004 }); g.box(x + (i % 2 ? -1 : 1) * (w / n / 2 - 0.05), h * 0.56, -d / 2 - 0.028, 0.014, 0.11, 0.02, k, { bottom: true }); } if (o.set) o.set(g, h, w); }, o); };
export const shelf = (K, side, u, y, w, o = {}) => K.put(K.wall(side, u, (o.d || 0.24) / 2), 0, 0, 0, (g) => { const d = o.d || 0.24, t = o.m || m('veneer', '#8a5f3a'); beam(g, [-w / 2, y, 0], [w / 2, y, 0], d, 0.035, t); if (o.br) for (const s of [-1, 1]) { g.rod([s * (w / 2 - 0.15), y - 0.02, d / 2 - 0.01], [s * (w / 2 - 0.15), y - 0.18, d / 2 - 0.01], 0.01, o.br, 5); g.rod([s * (w / 2 - 0.15), y - 0.17, d / 2 - 0.01], [s * (w / 2 - 0.15), y - 0.02, -d / 2 + 0.05], 0.008, o.br, 5); } if (o.set) o.set(g, y + 0.0175, w); });
/** עץ נוי: גזע וכתמי עלים. kind 'olive' | 'ficus' */
export const tree = (K, p, o = {}) => { const s = o.s || 1, c = o.kind === 'olive' ? ['#7d8f68', '#93a37c', '#68795a'] : ['#3f7a3e', '#5a9450', '#336a35'], r = rnd(o.seed || 5); return K.put(p, 0.44 * s, 0.44 * s, 0.4, (g) => { g.cyl(0, 0, 0, 0.17 * s, 0.22 * s, 0.4 * s, m('flat', o.pot || '#e7e1d5', { gloss: 0.25 }), 16, { top: m('concrete', '#4a3626') }); const b = m('veneer', '#6d5238'), T = [0.03 * s, 1.05 * s, 0.02 * s]; g.rod([0, 0.38 * s, 0], T, 0.024 * s, b, 6); for (let i = 0; i < 5; i++) { const a = i * 1.257 + r() * 0.5, e = [T[0] + Math.cos(a) * 0.2 * s, (1.3 + r() * 0.2) * s, T[2] + Math.sin(a) * 0.2 * s]; g.rod(T, e, 0.011 * s, b, 4); } for (let i = 0; i < 13; i++) { const q = 1 - (2 * (i + 0.5)) / 13, a = i * 2.4, R = Math.sqrt(1 - q * q) * (0.27 + r() * 0.08), z = (0.1 + r() * 0.045) * s; g.ball(T[0] + Math.cos(a) * R * s, (1.5 + q * 0.3) * s, T[2] + Math.sin(a) * R * s, z * 1.15, z * 0.85, z * 1.15, m('leaf', c[(i * 5 + (q > 0.2 ? 1 : 0)) % 3], { scale: 0.7 }), 6, 4); } }, o); };

// ---------- מנורות ----------
/** מנורה תלויה. kind: 'dome' | 'globe' | 'cone' | 'basket' | 'bar' (ארוכה, w) | 'rings' (טבעות אור) | 'cluster' */
export const pendant = (K, x, z, y, kind, o = {}) => K.put([x, z, o.yaw || 0], 0, 0, 0, (g) => {
  const c = o.m || BRASS, H = K.R.h, s = o.s || 1, cord = (a, b, q) => g.rod([a, q, b], [a, H, b], 0.006, IRON, 4), cap = (a, b) => g.cyl(a, H - 0.03, b, 0.06, 0.06, 0.03, c, 10, { bottom: true });
  if (kind === 'dome') { cap(0, 0); cord(0, 0, y + 0.24 * s); g.cyl(0, y, 0, 0.24 * s, 0.17 * s, 0.13 * s, c, 18, { noTop: true }); g.cyl(0, y + 0.13 * s, 0, 0.17 * s, 0.04 * s, 0.11 * s, c, 18); g.cyl(0, y + 0.005, 0, 0.225 * s, 0.225 * s, 0.01, GLOW, 18, { bottom: true, noTop: true }); }
  else if (kind === 'cone' || kind === 'basket') { cap(0, 0); cord(0, 0, y + 0.28 * s); g.cyl(0, y, 0, 0.27 * s, 0.13 * s, 0.28 * s, kind === 'basket' ? m('fabric', o.color || '#d9b98a', { glow: 0.42, kind: 4 }) : SHADE, 18, { bottom: false }); g.cyl(0, y + 0.02, 0, 0.24 * s, 0.24 * s, 0.01, GLOW, 18, { bottom: true, noTop: true }); if (kind === 'basket') for (const q of [0.002, 0.14, 0.27]) ring(g, 0, y + q * s, 0, (0.272 - q * 0.5) * s, 0.008, m('fabric', '#8a6238'), 'y', 18, 4); }
  else if (kind === 'globe') { cap(0, 0); cord(0, 0, y + 0.18 * s); g.cyl(0, y + 0.14 * s, 0, 0.05 * s, 0.03 * s, 0.06 * s, c, 10); g.ball(0, y, 0, 0.16 * s, 0.16 * s, 0.16 * s, BULB, 14, 8); }
  else if (kind === 'bar') { const w = o.w || 1.4; for (const q of [-1, 1]) cord(q * w * 0.36, 0, y + 0.05); g.box(0, H - 0.03, 0, w * 0.8, 0.03, 0.06, c, { noTop: true, bottom: true }); g.box(0, y, 0, w, 0.055, 0.06, c, { bev: 0.01 }); g.box(0, y - 0.012, 0, w - 0.05, 0.012, 0.04, GLOW, { noTop: true, bottom: true }); }
  else if (kind === 'rings') { const L = o.rings || [[0.62, 0], [0.42, 0.24], [0.26, 0.44]]; cap(0, 0); for (const [R, d] of L) { ring(g, 0, y + d, 0, R, 0.02, c, 'y', 24, 4); ring(g, 0, y + d - 0.02, 0, R, 0.014, GLOW, 'y', 24, 3); for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([Math.cos(a) * R, y + d, Math.sin(a) * R], [0, H - 0.03, 0], 0.004, c, 3); } } }
  else { const n = o.n || 7; g.cyl(0, H - 0.04, 0, 0.3, 0.3, 0.04, c, 20, { bottom: true, noTop: true }); for (let i = 0; i < n; i++) { const a = i * 2.4, R = i ? 0.09 + (i % 3) * 0.08 : 0, q = y + ((i * 5) % n) * 0.13; cord(Math.cos(a) * R, Math.sin(a) * R, q + 0.09); g.cyl(Math.cos(a) * R, q + 0.07, Math.sin(a) * R, 0.03, 0.02, 0.05, c, 8); g.ball(Math.cos(a) * R, q, Math.sin(a) * R, 0.08 * s, 0.08 * s, 0.08 * s, BULB, 7, 5); } }
});
/** מנורת עמידה. arc — קשת אל נקודה מקומית קדימה */
export const floorLamp = (K, p, o = {}) => K.put(p, 0.3, 0.3, 0.4, (g) => { const c = o.m || BRASS; g.cyl(0, 0, 0, 0.15, 0.14, 0.025, c, 16); if (o.arc) { let q = [0, 0.02, 0]; for (let i = 1; i <= 9; i++) { const a = (i / 9) * 2.2, t = [0, 1.05 + Math.sin(a) * 0.9 - 0.95 * (i < 2 ? 0.5 : 0), -(1 - Math.cos(a)) * o.arc / 1.59]; g.rod(q, t, 0.013, c, 6); q = t; } g.cyl(q[0], q[1] - 0.2, q[2], 0.2, 0.09, 0.18, c, 16); g.cyl(q[0], q[1] - 0.195, q[2], 0.185, 0.185, 0.01, GLOW, 16, { bottom: true, noTop: true }); } else { g.rod([0, 0.02, 0], [0, 1.42, 0], 0.013, c, 6); g.cyl(0, 1.38, 0, 0.21, 0.15, 0.27, SHADE, 18, { bottom: true }); } }, { a: 0.3, ...o });
export const sconce = (K, side, u, y, c = BRASS) => K.put(K.wall(side, u, 0.02), 0, 0, 0, (g) => { g.box(0, y, 0, 0.07, 0.16, 0.03, c, { bottom: true }); g.rod([0, y + 0.08, 0], [0, y + 0.08, -0.1], 0.01, c, 5); g.cyl(0, y + 0.04, -0.11, 0.065, 0.05, 0.17, SHADE, 12, { bottom: true }); });
/** ספוט שקוע בתקרה — מנורה ל-lamps של החדר */
export const spot = (x, z, power = 0.7, range = 2.4) => ({ x, z, w: 0.13, d: 0.13, round: true, power, range });
/** אור בלי גוף (הגוף מצויר לבד) */
export const lit = (x, z, power = 1, range = 3.2) => ({ x, z, w: 0.5, d: 0.5, round: true, power, range, hide: true });

// ---------- תנועה ----------
const T = [];
/** אנימציה קצרה: fn(e 0..1) לאורך sec. להריץ tick(dt) מה-step של הנכס */
export const tween = (sec, fn, done) => { T.push({ t: 0, sec, fn, done }); };
export const loop = (id, fn) => { stopLoop(id); T.push({ id, t: 0, fn, loop: true }); };
export const stopLoop = (id) => { for (const q of T) if (q.id === id) q.dead = true; };
export const running = (id) => T.some((q) => q.id === id && !q.dead);
export const clearMoves = () => { T.length = 0; };
export function tick(dt) { for (let i = T.length - 1; i >= 0; i--) { const q = T[i]; if (q.dead) { T.splice(i, 1); continue; } q.t += dt; if (q.loop) { q.fn(q.t, dt); continue; } const k = Math.min(1, q.t / q.sec); q.fn(k * k * (3 - 2 * k), k); if (k >= 1) { q.dead = true; if (q.done) q.done(); } } }
/** להראות / להסתיר חפץ נייד */
export const show = (R, id, on) => { const o = R.props[id]; if (o) { o.hidden = !on; o.visible = on; } };

// ---------- במה: אזורים מוגבהים שהולכים עליהם ----------
// list: [{r: [x0, z0, x1, z1], y}] לפי קומה. ההליכה של הערכה יודעת רצפה אחת לקומה — כאן מוסיפים את הגובה אחרי כל צעד, ברכות.
export function platforms(R, si, list) {
  const w = R.walker, P = (w.apPlat = w.apPlat || { by: {}, y: 0 }); P.by[si] = list;
  if (P.on) return; P.on = true; const f = w.step, plan = R.plan;
  w.step = (...a) => { f(...a); const st = w.st, L = P.by[st.si], dt = a[4] || 0.016; let h = 0; if (L) for (const q of L) if (q.y > h && st.x > q.r[0] && st.x < q.r[2] && st.z > q.r[1] && st.z < q.r[3]) h = q.y; if (P.si !== st.si) { P.si = st.si; P.y = 0; } P.y += (h - P.y) * Math.min(1, dt * 11); if (Math.abs(h - P.y) < 0.002) P.y = h; if (!st.onStair) st.y = plan.storeys[st.si].y + P.y; };
}
