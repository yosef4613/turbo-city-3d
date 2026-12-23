// בית השכן (גרסה 7) — מפת ההליכה: איפה אפשר לעמוד ובאיזה גובה, בתוך הבית, בחצר, במדרגות החוץ וברחבה. נגזרת מהגאומטריה עצמה:
// הגופים נדגמים לתאים של 5×5×2.5 ס"מ, ומהדלת יוצאים בהצפה — צעד עד 30 ס"מ, גוף ברדיוס 20 ס"מ ובגובה 1.6 מ'. מה שלא מגיעים אליו — חסום.
import { PIN } from './mesh.mjs';
import { INNER } from './ext.mjs';
export const G = { x0: -14.4, z0: -16.3, W: 296, H: 580, c: 0.05, y0: -1.6, v: 0.025, L: 320 };
const WD = 10;
export function voxels(list) {
  const B = new Uint32Array(G.W * G.H * WD);
  for (const [M, keep] of list) for (let i = 0; i < M.idx.length; i += 3) {
    if (keep && !keep(M, M.idx[i])) continue;
    const a = M.idx[i] * 3, b = M.idx[i + 1] * 3, c = M.idx[i + 2] * 3, p = M.pos, ex = p[b] - p[a], ey = p[b + 1] - p[a + 1], ez = p[b + 2] - p[a + 2], fx = p[c] - p[a], fy = p[c + 1] - p[a + 1], fz = p[c + 2] - p[a + 2];
    const n1 = Math.max(1, Math.ceil(Math.hypot(ex, ey, ez) / 0.022)), n2 = Math.max(1, Math.ceil(Math.max(Math.hypot(fx, fy, fz), Math.hypot(fx - ex, fy - ey, fz - ez)) / 0.022));
    for (let q = 0; q <= n1; q++) { const u = q / n1, m = Math.max(1, Math.ceil(n2 * (1 - u))); for (let r = 0; r <= m; r++) { const w = (r / m) * (1 - u), x = Math.floor((p[a] + ex * u + fx * w - G.x0) / G.c), z = Math.floor((p[a + 2] + ez * u + fz * w - G.z0) / G.c), y = Math.floor((p[a + 1] + ey * u + fy * w - G.y0) / G.v + 0.02); if (x < 0 || z < 0 || x >= G.W || z >= G.H || y < 0 || y >= G.L) continue; B[(z * G.W + x) * WD + (y >> 5)] |= 1 << (y & 31); } }
  }
  return B;
}
export const any = (B, c, lo, hi) => { for (let w = lo >> 5; w <= hi >> 5; w++) { let m = B[c * WD + w]; if (!m) continue; if (w === lo >> 5) m &= -1 << (lo & 31); if (w === hi >> 5 && (hi & 31) !== 31) m &= (1 << ((hi & 31) + 1)) - 1; if (m) return true; } return false; };
const top = (B, c, lo, hi) => { for (let y = hi; y >= lo; y--) if (B[c * WD + (y >> 5)] & (1 << (y & 31))) return y; return -1; };
export function flood(B, seeds, { R = 0.2, up = 12, down = 14 } = {}) {
  const disk = (R) => { const r = Math.round(R / G.c), D = []; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 0.5) D.push([i, j]); return D; }, D0 = disk(R), D1 = disk(0.13);
  // מעברים של 45–50 ס"מ: ליד המיטה בחדר הקטן שליד הסלון העליון, ובין הכיסאות לדלת הזכוכית בפינת האוכל — שם מותר להתקרב יותר
  const tight = (x, z, l) => { const X = G.x0 + x * G.c, Z = G.z0 + z * G.c; const up = l * G.v + G.y0 > 2.5; return up ? X > -2.3 && X < -0.7 && Z > -7.5 && Z < -5.1 : X > -5.1 && X < 0.2 && Z > 7 && Z < 8; };
  const seen = new Map(), Q = [];
  const ok = (x, z, l) => { for (const [i, j] of tight(x, z, l) ? D1 : D0) { const a = x + i, b = z + j; if (a < 0 || b < 0 || a >= G.W || b >= G.H) return false; if (any(B, b * G.W + a, l + 15, l + 64)) return false; } return true; };
  const push = (x, z, l0) => { if (x < 0 || z < 0 || x >= G.W || z >= G.H) return; const c = z * G.W + x, l = top(B, c, Math.max(0, l0 - down), Math.min(G.L - 70, l0 + up)); if (l < 0) return; const S = seen.get(c); if (S && S.some((q) => Math.abs(q - l) < 20)) return; if (!ok(x, z, l)) return; if (S) S.push(l); else seen.set(c, [l]); Q.push(x, z, l); };
  for (const [x, y, z] of seeds) push(Math.floor((x - G.x0) / G.c), Math.floor((z - G.z0) / G.c), Math.round((y - G.y0) / G.v));
  for (let q = 0; q < Q.length; q += 3) { const x = Q[q], z = Q[q + 1], l = Q[q + 2]; push(x + 1, z, l); push(x - 1, z, l); push(x, z + 1, l); push(x, z - 1, l); }
  return seen;
}
export const inner = (x, y, z) => (y > 1.45 ? PIN(x, z, INNER.ground) || (x > -5.06 && x < 0.2 && z > 7.7 && z < 8.95) || (x > -3.95 && x < 0.3 && z > -0.1 && z < 1.75) : PIN(x, z, INNER.basement));
// מעברים בין פנים לחוץ: קבוצות של תאים שכנים משני צדי הגבול
export function crossings(seen) {
  const C = []; for (const [c, S] of seen) for (const l of S) { const i = c % G.W, j = (c / G.W) | 0, y = l * G.v + G.y0, x = G.x0 + (i + 0.5) * G.c, z = G.z0 + (j + 0.5) * G.c; if (!inner(x, y, z)) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const T = seen.get((j + b) * G.W + i + a); if (T && T.some((q) => Math.abs(q - l) < 15) && !inner(x + a * G.c, y, z + b * G.c)) { let g = C.find((q) => Math.hypot(q.x - x, q.z - z) < 1 && Math.abs(q.y - y) < 0.6); if (!g) C.push((g = { x, z, y, n: 0, x0: x, x1: x, z0: z, z1: z, a, b })); g.n++; g.x0 = Math.min(g.x0, x); g.x1 = Math.max(g.x1, x); g.z0 = Math.min(g.z0, z); g.z1 = Math.max(g.z1, z); } } }
  return C.map((g) => ({ y: +g.y.toFixed(2), x: [+g.x0.toFixed(2), +g.x1.toFixed(2)], z: [+g.z0.toFixed(2), +g.z1.toFixed(2)], out: [g.a, g.b], n: g.n }));
}
