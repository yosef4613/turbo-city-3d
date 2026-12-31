// הזחל: מסלול סגור סביב גלגל השיניים, גלגלי המתלה והגלגל האחורי. הטבלה מחושבת פעם אחת (מרחק → z, y, זווית),
// ובכל פריים החוליות רק מתקדמות עליה; בחלק התחתון הן עולות ויורדות עם גלגלי המתלה.
import * as THREE from 'three';
const TAB = 512;
/** T — הגדרת הטנק (tank_model.js · TANK). th — חצי עובי החוליה */
export function trackPath(T, th = 0.035) {
  const C = [{ ...T.drive }, ...T.wheels.map((w) => ({ z: w.z, y: w.y, r: T.wr })), { ...T.idler }], hull = [];
  // מעטפת קמורה של העיגולים: מהחזית למטה ולאחור, ואז חזרה למעלה (הרפיה קלה)
  const circ = []; C.forEach((c, i) => { for (let k = 0; k < 48; k++) { const a = (k / 48) * 2 * Math.PI; circ.push([c.z + Math.cos(a) * (c.r + th), c.y + Math.sin(a) * (c.r + th), i]); } });
  circ.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of circ) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (const p of circ.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  hull.push(...lo.slice(0, -1), ...up.slice(0, -1)); // נגד כיוון השעון ב-(z, y): תחתית מהחזית לאחור, ואז למעלה חזרה
  const P = []; for (let i = 0; i < hull.length; i++) { const a = hull[i], b = hull[(i + 1) % hull.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.05)), long = l > 1.2 && a[1] > 0.6; for (let k = 0; k < n; k++) { const t = k / n; P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - (long ? Math.sin(t * Math.PI) * 0.045 + Math.sin(t * Math.PI * 4) ** 2 * 0.012 : 0)]); } }
  const S = [0]; for (let i = 1; i <= P.length; i++) { const a = P[i - 1], b = P[i % P.length]; S.push(S[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const L = S[P.length], z = new Float32Array(TAB + 1), y = new Float32Array(TAB + 1), low = new Float32Array(TAB + 1); let j = 0;
  for (let i = 0; i <= TAB; i++) { const s = (i / TAB) * L; while (j < P.length - 1 && S[j + 1] < s) j++; const a = P[j], b = P[(j + 1) % P.length], t = (s - S[j]) / (S[j + 1] - S[j] || 1); z[i] = a[0] + (b[0] - a[0]) * t; y[i] = a[1] + (b[1] - a[1]) * t; low[i] = Math.max(0, Math.min(1, (0.3 - y[i]) / 0.24)); }
  return { L, z, y, low, n: Math.round(L / T.link) };
}
/** כותב מטריצות. off — כמה הזחל זז (מ'), lift[6] — תזוזת גלגלי המתלה, x — מרכז הזחל, i0 — ההתחלה במערך */
export function layTrack(mesh, i0, path, T, x, off, lift) {
  const e = mesh.instanceMatrix.array, n = path.n, p = path.L / n, W = T.wheels, f = (off / path.L) % 1;
  const dy = (z) => { if (z <= W[0].z) return lift[0]; for (let k = 1; k < W.length; k++) if (z < W[k].z) { const t = (z - W[k - 1].z) / (W[k].z - W[k - 1].z); return lift[k - 1] + (lift[k] - lift[k - 1]) * t; } return lift[W.length - 1]; };
  const at = (u, k) => { u -= Math.floor(u); const q = u * TAB, i = q | 0, t = q - i, z = path.z[i] + (path.z[i + 1] - path.z[i]) * t, l = path.low[i] + (path.low[i + 1] - path.low[i]) * t; _p[k] = z; _p[k + 1] = path.y[i] + (path.y[i + 1] - path.y[i]) * t + (l > 0 ? dy(z) * l : 0); };
  for (let i = 0; i < n; i++) {
    const u = i / n + f; at(u - 0.5 * p / path.L, 0); at(u + 0.5 * p / path.L, 2);
    const dz = _p[2] - _p[0], d = _p[3] - _p[1], l = Math.hypot(dz, d) || 1, c = dz / l, s = d / l, o = (i0 + i) * 16; // z המקומי לאורך, y — פנימה אל הגלגלים
    e[o] = 1; e[o + 1] = e[o + 2] = e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = c; e[o + 6] = -s; e[o + 7] = 0; e[o + 8] = 0; e[o + 9] = s; e[o + 10] = c; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = (_p[1] + _p[3]) / 2; e[o + 14] = (_p[0] + _p[2]) / 2; e[o + 15] = 1;
  }
}
const _p = new Float64Array(4); void THREE;
