// הפארקים — צורות עזר זולות מעל Geo: מרובע עם צבע לכל קודקוד, גבעול/אבן/שיח, פרח, גליל אופקי.
import { col } from '../geo.js';
import { K } from '../materials.js';

export const PL = [K.PLAIN, 0, 3, 0];
export const LAMP = [K.LAMP, 0, 3, 0];
const F0 = [0, 0];
const _c = new Map();
export const C = (hex) => { let c = _c.get(hex); if (!c) _c.set(hex, (c = col(hex))); return c; };
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// מרובע a,b,c,d (סדר היקפי) עם צבע לכל קודקוד; up — הנורמל פונה מעלה (מתהפך לפי הצורך)
export function quadC(g, a, b, c, d, ca, cb, cc, cd, par, up = true) {
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
  let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
  const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
  if (up && ny < 0) { const t = b, tc = cb; b = d; cb = cd; d = t; cd = tc; nx = -nx; ny = -ny; nz = -nz; }
  while (g.count + 6 > g.cap) g.grow();
  const v = (p, q) => g._pv(p, F0, nx, ny, nz, q[0], q[1], q[2], par[0], par[1], par[2], par[3]);
  v(a, ca); v(b, cb); v(c, cc); v(a, ca); v(c, cc); v(d, cd);
}
const mulc = (c) => [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8];
export function triC(g, a, b, c, n, cl, par = PL) { g.tri(a, b, c, n, cl, F0, F0, F0, par); }
// משולש שפונה "החוצה" מהנקודה o
export function triOut(g, a, b, c, o, cl, par = PL) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
  let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
  const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
  const s = nx * ((a[0] + b[0] + c[0]) / 3 - o[0]) + ny * ((a[1] + b[1] + c[1]) / 3 - o[1]) + nz * ((a[2] + b[2] + c[2]) / 3 - o[2]);
  if (s >= 0) g.tri(a, b, c, [nx, ny, nz], cl, F0, F0, F0, par); else g.tri(a, c, b, [-nx, -ny, -nz], cl, F0, F0, F0, par);
}
// גוש (אבן / שיח / גוש פרחים): שתי טבעות של n צלעות ומכסה; הצבע בהיר למעלה וכהה למטה (הצללה אפויה)
export function blob(g, x, y, z, rx, ry, rz, rnd, cl, n = 5, flat = 0.55) {
  const o = [x, y + ry * 0.4, z], A = [], B = [], a0 = rnd() * 6.283;
  for (let i = 0; i < n; i++) {
    const t = a0 + (i / n) * 6.283, k = 0.85 + rnd() * 0.3, k2 = flat * (0.85 + rnd() * 0.3);
    A.push([x + Math.cos(t) * rx * k, y - ry * 0.12, z + Math.sin(t) * rz * k]);
    B.push([x + Math.cos(t + 0.4) * rx * k2, y + ry * (0.72 + rnd() * 0.2), z + Math.sin(t + 0.4) * rz * k2]);
  }
  const T = [x, y + ry, z], lo = mul(cl, 0.72), hi = mul(cl, 1.08);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    triOut(g, A[i], A[j], B[i], o, lo); triOut(g, A[j], B[j], B[i], o, cl); triOut(g, B[i], B[j], T, o, hi);
  }
}
// פרח: מעוין (2 משולשים), נטוי בזווית tilt לכיוון t (הנורמל כמעט למעלה — צבע בהיר ואחיד)
export function flower(g, x, y, z, r, t, tilt, cl) {
  const c = Math.cos(t), s = Math.sin(t), k = Math.sin(tilt), n = [c * 0.3, 0.95, s * 0.3];
  const P = (a, h) => { const u = Math.cos(a) * r, v = Math.sin(a) * r; return [x + c * u - s * v, y - u * k + h, z + s * u + c * v]; };
  const Q = [0, 1, 2, 3].map((i) => P(-i * 1.5708 + x * 9, 0));
  triC(g, Q[0], Q[1], Q[2], n, cl); triC(g, Q[0], Q[2], Q[3], n, mulc(cl));
}
// עלה גבוה (קנה) — דו צדדי
export function blade(g, x, y, z, w, h, t, lean, cl) {
  const c = Math.cos(t), s = Math.sin(t), a = [x - c * w, y, z - s * w], b = [x + c * w, y, z + s * w], T = [x - s * lean, y + h, z + c * lean];
  const n = [-s * 0.7, 0.7, c * 0.7], m = [s * 0.7, 0.7, -c * 0.7];
  triC(g, a, b, T, n, cl); triC(g, b, a, T, m, cl);
}
// לוח (מושב/משענת): קופסה בלי הקצוות ובלי התחתית — 6 משולשים. w לאורך הכיוון a, d לרוחב, h גובה
export function slab(g, x, y, z, w, d, h, a, cl) {
  const c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, nx = -Math.sin(a) * d / 2, nz = Math.cos(a) * d / 2, o = [x, y + h / 2, z];
  const P = (e, f, k) => [x + c * e + nx * f, y + k, z + s * e + nz * f];
  const q = (A, B, D, E, k) => { triOut(g, A, B, D, o, k); triOut(g, A, D, E, o, k); };
  q(P(-1, -1, h), P(1, -1, h), P(1, 1, h), P(-1, 1, h), cl);
  for (const f of [-1, 1]) q(P(-1, f, 0), P(1, f, 0), P(1, f, h), P(-1, f, h), cl);
}
// גליל אופקי/כללי בין שתי נקודות, עם מכסים
export function tube(g, a, b, r, n, cl, capCol = null) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1; d[0] /= L; d[1] /= L; d[2] /= L;
  const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const l = Math.hypot(...u) || 1; u = u.map((q) => q / l);
  const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const P = (o, t) => { const c = Math.cos(t) * r, s = Math.sin(t) * r; return [o[0] + u[0] * c + w[0] * s, o[1] + u[1] * c + w[1] * s, o[2] + u[2] * c + w[2] * s]; };
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  for (let i = 0; i < n; i++) {
    const t0 = (i / n) * 6.2832, t1 = ((i + 1) / n) * 6.2832, A = P(a, t0), B = P(a, t1), D = P(b, t0), E = P(b, t1);
    triOut(g, A, B, D, mid, cl); triOut(g, B, E, D, mid, cl);
    if (capCol) { triOut(g, A, B, a, mid, capCol); triOut(g, D, E, b, mid, capCol); }
  }
}
