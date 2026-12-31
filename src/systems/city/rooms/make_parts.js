// חלקים משותפים ל-12 המקומות של r8-rooms: צורות (גלילים שוכבים, גלגלים, מסועים), מים ואדים, כתב על קנבס, ומכונת שלבים קטנה לעבודות של יוסף.
import { m } from './kit_mat.js';

export const PI = Math.PI, F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif';
export const C = {
  steel: m('metal', '#c9cfd4', { gloss: 0.7 }), raw: m('metal', '#8f979d', { gloss: 0.4 }), dark: m('flat', '#24292f'), black: m('flat', '#121417', { gloss: 0.3 }), white: m('flat', '#f5f3ec', { gloss: 0.25 }), brass: m('metal', '#c99b3f', { gloss: 0.85 }),
  copper: m('metal', '#c0703a', { gloss: 0.8 }), oak: m('veneer', '#b5854e', { gloss: 0.2 }), pine: m('veneer', '#dcb27a', { gloss: 0.12 }), walnut: m('veneer', '#6a4226', { gloss: 0.3 }), lamp: m('flat', '#fff0cf', { glow: 1 }), go: m('flat', '#2ecc71', { glow: 0.9 }), stop: m('flat', '#e5392c', { glow: 0.9 }), rubber: m('flat', '#2b2e33'),
};
/** עיגול שטוח: ציר x או z, הפנים לכיוון dir */
export function disc(g, x, y, z, r, ax, dir, mt, seg = 16) { const n = ax === 'x' ? [dir, 0, 0] : [0, 0, dir], P = (a) => (ax === 'x' ? [x, y + Math.cos(a) * r, z + Math.sin(a) * r] : [x + Math.cos(a) * r, y + Math.sin(a) * r, z]); for (let i = 0; i < seg; i++) { const a = (i / seg) * 2 * PI, b = ((i + 1) / seg) * 2 * PI, [p, q] = dir > 0 ? [a, b] : [b, a], v = [[x, y, z], P(p), P(q)].map((c) => g.v(c[0], c[1], c[2], n[0], n[1], n[2], c[ax === 'x' ? 2 : 0], c[1], mt, 1, 1)); g.tri(v[0], v[1], v[2]); } }
/** גליל שוכב (ציר x או z) עם שני קצוות */
export function drum(g, x, y, z, r, len, ax, mt, cap = mt, seg = 16) { const h = len / 2; if (ax === 'x') g.rod([x - h, y, z], [x + h, y, z], r, mt, seg); else g.rod([x, y, z - h], [x, y, z + h], r, mt, seg); for (const s of [-1, 1]) disc(g, ax === 'x' ? x + s * h : x, y, ax === 'x' ? z : z + s * h, r, ax, s, cap, seg); }
/** גלגל רכב שוכב על ציר x, סביב הראשית */
export function wheel(g, x, y, z, r = 0.33, w = 0.24, rim = C.steel) { drum(g, x, y, z, r, w, 'x', C.rubber, C.rubber, 20); for (const s of [-1, 1]) { disc(g, x + s * (w / 2 + 0.004), y, z, r * 0.66, 'x', s, rim, 18); for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI; g.rod([x + s * (w / 2 + 0.012), y, z], [x + s * (w / 2 + 0.012), y + Math.cos(a) * r * 0.6, z + Math.sin(a) * r * 0.6], 0.03, C.dark, 4); } } }
/** מסוע לאורך x: L, w, y (גובה המשטח) */
export function belt(g, L, w, y, frame, top = C.rubber) { g.box(0, y - 0.1, 0, L, 0.1, w, top, { bottom: true }); for (const s of [-1, 1]) { g.box(0, y - 0.13, s * (w / 2 + 0.035), L + 0.06, 0.19, 0.06, frame, { bottom: true, bev: 0.01 }); drum(g, s * L / 2, y - 0.05, 0, 0.05, w, 'z', C.steel, C.steel, 10); } const n = Math.max(2, Math.round(L / 1.8)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) g.box(-L / 2 + 0.2 + (i * (L - 0.4)) / (n - 1), 0, s * (w / 2 - 0.02), 0.07, y - 0.12, 0.07, C.dark); }
/** שק מלא */
export const sack = (g, x, y, z, mt = m('fabric', '#e6d6b4'), k = 1) => { g.ball(x, y + 0.3 * k, z, 0.27 * k, 0.31 * k, 0.21 * k, mt, 10, 6); g.cyl(x, y + 0.54 * k, z, 0.06 * k, 0.12 * k, 0.12 * k, mt, 8); };
/** אדים או עשן: כמה כדורים רכים; מנפישים עם puffs() */
export const puff = (c = '#f4f4f0') => (g) => { for (const [x, y, z, r] of [[0, 0, 0, 0.12], [0.08, 0.16, 0.03, 0.1], [-0.06, 0.3, -0.02, 0.08], [0.03, 0.42, 0.02, 0.055]]) g.ball(x, y, z, r, r, r, m('flat', c, { glow: 0.35 }), 8, 5); };
export function txt(g, s, x, y, px, c = '#fff', a = 'center', w = 800, max = 0) { g.direction = 'rtl'; g.textAlign = a; g.textBaseline = 'middle'; g.font = `${w} ${px}px ${F}`; if (max) { const t = g.measureText(s).width; if (t > max) g.font = `${w} ${(px * max) / t}px ${F}`; } g.fillStyle = c; g.fillText(s, x, y); }
export const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
export const hider = (R) => (id, h) => { const o = R.props[id]; if (o) { o.hidden = h; if (h) o.visible = false; } };
export const lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** פס חיווי צבעוני על הרצפה */
export const line = (K, x0, z0, x1, z1, c = '#f2b705') => { K.G.at(0, 0, 0, 0); K.G.flat(x0, z0, x1, z1, 0.006, m('flat', c), true); };
/** קריאה בטוחה לחפץ: מזיז, ומסתובב */
export const setAt = (o, x, y, z, ry) => { if (!o) return; o.position.set(x, y, z); if (ry != null) o.rotation.y = ry; };
/** קשת אבנים בחזית (פונה אל ‎-z): מרכז cx, cy, רדיוסים, עומק; spandrel — חומר הקיר שסוגר את הפינות עד הגובה top */
export function arch(g, cx, cy, r0, r1, z, dep, mts, n = 11, wall = null, top = 0, flat = 1) { const P = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r * flat]; for (let i = 0; i < n; i++) { const a = PI * (i + 0.04) / n, b = PI * (i + 0.96) / n, A = P(a, r0), B = P(b, r0), D = P(a, r1), E = P(b, r1), mt = mts[i % mts.length]; g.quad([D[0], D[1], z], [A[0], A[1], z], [B[0], B[1], z], [E[0], E[1], z], [0, 0, -1], mt, [[0, r1], [0, r0], [0.3, r0], [0.3, r1]]); g.quad([A[0], A[1], z], [A[0], A[1], z + dep], [B[0], B[1], z + dep], [B[0], B[1], z], [-Math.cos((a + b) / 2), -Math.sin((a + b) / 2), 0], mt, [[0, 0], [dep, 0], [dep, 0.3], [0, 0.3]], 0.8); if (wall) { const zz = z + 0.03, C0 = P(PI * i / n, r1 - 0.02), C1 = P(PI * (i + 1) / n, r1 - 0.02); g.quad([C0[0], C0[1], zz], [C1[0], C1[1], zz], [C1[0], top, zz], [C0[0], top, zz], [0, 0, -1], wall, [[C0[0], C0[1]], [C1[0], C1[1]], [C1[0], top], [C0[0], top]]); } } }
