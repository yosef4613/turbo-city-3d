// בית השכן (גרסה 7) — האור שנאפה מראש: לכל נקודה (קודקוד, או תא במפת הרצפה) נורות ישירות עם צל, אור יום מהחלונות, ושלוש החזרות.
// אותו קובץ הוא גם ה-Worker. bake({ pos, idx, alb } — הרשת שחוסמת, { P, N } — נקודות, lamps, …) → { lamp, day, ao } (Float32, ליניארי).
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { hemi } from './rays.mjs';

const EPS = 0.012;
const shared = (a) => { const s = new a.constructor(new SharedArrayBuffer(a.byteLength)); s.set(a); return s; };

export async function bake(solid, pts, lamps, { rays = 96, workers = 4, sun = [-0.55, 0.62, 0.56], sunI = 0.9, bounces = 3 } = {}) {
  const n = pts.P.length / 3, nt = solid.idx.length / 3;
  const D = { pos: shared(solid.pos), idx: shared(solid.idx), P: shared(pts.P), N: shared(pts.N), hits: new Int32Array(new SharedArrayBuffer(n * rays * 4)), sky: new Float32Array(new SharedArrayBuffer(n * 4)), lamp: new Float32Array(new SharedArrayBuffer(n * 4)), ao: new Float32Array(new SharedArrayBuffer(n * 4)), next: new Int32Array(new SharedArrayBuffer(4)), lamps, rays, sun, sunI };
  await Promise.all(Array.from({ length: workers }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: D }); w.on('error', no); w.on('exit', (c) => (c ? no(new Error('bake ' + c)) : ok())); })));
  // החזרות: האור על המשולש שנפגע — ממוצע הנקודות שיושבות עליו (tri: לכל משולש של solid שלוש נקודות, או 1- כשהוא לא נאפה)
  const tri = solid.tri, alb = solid.alb, fixed = solid.day0, run = (E0) => { let E = Float32Array.from(E0); for (let b = 0; b < bounces; b++) { const T = new Float32Array(nt); for (let t = 0; t < nt; t++) { const a = tri[t * 3]; T[t] = a < 0 ? (E0 === D.sky ? fixed[t] : 0) : ((E[a] + E[tri[t * 3 + 1]] + E[tri[t * 3 + 2]]) / 3) * alb[t]; } const O = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let r = 0; r < rays; r++) { const h = D.hits[i * rays + r]; if (h >= 0) s += T[h]; } O[i] = E0[i] + s / rays; } E = O; } return E; };
  return { lamp: run(D.lamp), day: run(D.sky), ao: Float32Array.from(D.ao) };
}

if (!isMainThread && workerData && workerData.hits) {
  const { pos, idx, P, N, hits, sky, lamp, ao, next, lamps, rays, sun, sunI } = workerData, n = P.length / 3;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos.slice(), 3)); g.setIndex(new THREE.BufferAttribute(idx.slice(), 1));
  const B = new MeshBVH(g, { maxLeafTris: 5, indirect: true }), ray = new THREE.Ray(), D = new Float32Array(rays * 3), S = new THREE.Vector3(...sun).normalize();
  const src = g.index.array;
  const cast = (ox, oy, oz, dx, dy, dz, far) => { ray.origin.set(ox, oy, oz); ray.direction.set(dx, dy, dz); return B.raycastFirst(ray, THREE.DoubleSide, 0, far); };
  for (;;) {
    const a = Atomics.add(next, 0, 512); if (a >= n) break;
    for (let i = a; i < Math.min(n, a + 512); i++) {
      const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], ox = P[i * 3] + nx * EPS, oy = P[i * 3 + 1] + ny * EPS, oz = P[i * 3 + 2] + nz * EPS;
      hemi(rays, [nx, ny, nz], (Math.abs(Math.sin(ox * 12.9898 + oy * 78.233 + oz * 37.719)) * 43758.5) % 1, D); let s = 0, open = 0;
      for (let r = 0; r < rays; r++) {
        const dx = D[r * 3], dy = D[r * 3 + 1], dz = D[r * 3 + 2], h = cast(ox, oy, oz, dx, dy, dz, 40);
        if (!h || h.distance > 1.6) open += 1; else open += Math.pow(h.distance / 1.6, 0.7);
        if (!h) { hits[i * rays + r] = -1; s += dy > 0 ? 0.75 + 0.4 * dy : 0.42; } // שמיים, או הקרקע המוארת בחוץ
        else { const t = h.faceIndex; const A = src[t * 3] * 3, q = src[t * 3 + 1] * 3, c = src[t * 3 + 2] * 3, ex = pos[q] - pos[A], ey = pos[q + 1] - pos[A + 1], ez = pos[q + 2] - pos[A + 2], fx = pos[c] - pos[A], fy = pos[c + 1] - pos[A + 1], fz = pos[c + 2] - pos[A + 2]; const back = (ey * fz - ez * fy) * dx + (ez * fx - ex * fz) * dy + (ex * fy - ey * fx) * dz > 0; hits[i * rays + r] = back ? -2 : t; }
      }
      ao[i] = open / rays; let e = s / rays; const cs = nx * S.x + ny * S.y + nz * S.z; if (sunI > 0 && cs > 0.05 && !cast(ox, oy, oz, S.x, S.y, S.z, 60)) e += sunI * cs; sky[i] = e;
      let L = 0;
      for (const l of lamps) { const dx = l.p[0] - ox, dy = l.p[1] - oy, dz = l.p[2] - oz, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2); if (d > l.r) continue; const ux = dx / d, uy = dy / d, uz = dz / d, c = nx * ux + ny * uy + nz * uz; if (c <= 0.01) continue; const sp = l.spot ? Math.max(0, Math.min(1, (uy + 0.05) / 0.5)) : 1; if (sp <= 0) continue; const f = l.I * c * sp / Math.max(0.35, d2) * (1 - (d / l.r) ** 4); if (f < 0.002) continue; if (!cast(ox, oy, oz, ux, uy, uz, Math.max(0.05, d - 0.12))) L += f; }
      lamp[i] = L;
    }
  }
  parentPort.close();
}
