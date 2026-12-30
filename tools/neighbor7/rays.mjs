// בית השכן (גרסה 7) — קרניים מול רשת (three-mesh-bvh): פאות נסתרות, והצללה שנאפית לצבע.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

export function bvhOf(M) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(M.pos.slice(), 3)); g.setIndex(new THREE.BufferAttribute(M.idx.slice(), 1)); return new MeshBVH(g, { maxLeafTris: 6 }); }
// n כיוונים על חצי הכדור סביב הנורמל, משוקללים בקוסינוס (Hammersley, מסובב ב-r)
export function hemi(n, N, r, out) { const [nx, ny, nz] = N, s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a, T = [1 + s * nx * nx * a, s * b, -s * nx], B = [b, s + ny * ny * a, -ny]; for (let i = 0; i < n; i++) { let v = 0, q = i, f = 0.5; while (q) { if (q & 1) v += f; q >>= 1; f /= 2; } const u = ((i + 0.5) / n + r) % 1, p = 2 * Math.PI * ((v + r * 7.13) % 1), R = Math.sqrt(u), z = Math.sqrt(1 - u), x = R * Math.cos(p), y = R * Math.sin(p); for (let k = 0; k < 3; k++) out[i * 3 + k] = T[k] * x + B[k] * y + N[k] * z; } return out; }
const ray = new THREE.Ray();
// כמה מהשמיים רואים מנקודה: 0..1 (up — כמה נחשבות הקרניים שיורדות)
export function openness(B, p, N, n = 32, far = 60, down = 0.5, eps = 0.012) {
  const D = hemi(n, N, (Math.abs(p[0] * 12.9 + p[1] * 78.2 + p[2] * 37.7) * 43.7) % 1, new Float32Array(n * 3)); let s = 0, w = 0;
  for (let i = 0; i < n; i++) { const y = D[i * 3 + 1], q = y < -0.05 ? down : 1; w += 1; ray.origin.set(p[0] + N[0] * eps, p[1] + N[1] * eps, p[2] + N[2] * eps); ray.direction.set(D[i * 3], y, D[i * 3 + 2]); if (!B.raycastFirst(ray, THREE.DoubleSide, 0, far)) s += q; }
  return s / w;
}
// משולשים שאי אפשר לראות מבחוץ — נמחקים. L: רשתות (כולן חוסמות); מחזיר אותן בלי הנסתרות
export function cullHidden(L, solid, { n = 40 } = {}) {
  const B = bvhOf(solid), out = [];
  for (const M of L) {
    const keep = [];
    for (let i = 0; i < M.idx.length; i += 3) {
      const V = [0, 1, 2].map((k) => M.idx[i + k] * 3), P = V.map((v) => [M.pos[v], M.pos[v + 1], M.pos[v + 2]]), e = [0, 1, 2].map((k) => P[1][k] - P[0][k]), f = [0, 1, 2].map((k) => P[2][k] - P[0][k]);
      const N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...N); if (l < 1e-9) continue; for (let k = 0; k < 3; k++) N[k] /= l;
      let see = false;
      for (const [a, b] of [[1 / 3, 1 / 3], [0.1, 0.1], [0.8, 0.1], [0.1, 0.8]]) { const p = [0, 1, 2].map((k) => P[0][k] + e[k] * a + f[k] * b); if (openness(B, p, N, n, 60, 0.6, 0.006) > 0) { see = true; break; } }
      if (see) keep.push(M.idx[i], M.idx[i + 1], M.idx[i + 2]);
    }
    out.push({ ...M, idx: Uint32Array.from(keep) });
  }
  return out;
}
