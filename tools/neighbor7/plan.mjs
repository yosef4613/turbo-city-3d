// בית השכן (גרסה 7) — תוכנית מלמעלה של כל קומה עם השטח שהולכים בו, ובדיקת רוחב המעברים.
// plans(B, meshes, src) → { img: [Buffer RGB לכל קומה], W, H, rooms } · ירוק — רוחב פנוי של 70 ס"מ לפחות; צהוב — צר מזה, אבל עוברים (הדמות: 40 ס"מ); אדום — רצפה פנויה שלא מגיעים אליה
import { G, flood, any, inner } from './walk.mjs';
const Y = [0, 2.9], N = G.W * G.H;
export function plans(B, meshes, man, seed = [-7.0, 0, 0.9]) {
  const slim = flood(B, [seed], { tight: true }), wide = flood(B, [seed, ...[...slim].flatMap(([c, L]) => L.map((l) => [G.x0 + (c % G.W + 0.5) * G.c, l * G.v + G.y0 + 0.001, G.z0 + (((c / G.W) | 0) + 0.5) * G.c]))], { R: 0.325, tight: false }), rooms = [], img = [];
  Y.forEach((y0, f) => {
    const at = (S, c) => { const L = S.get(c); return !!L && L.some((l) => Math.abs(l * G.v + G.y0 - y0) < 0.4); }, cover = (S, R) => { const o = new Uint8Array(N), r = Math.round(R / G.c); for (const c of S.keys()) if (at(S, c)) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 0.5) { const q = c + j * G.W + i; if (q >= 0 && q < N) o[q] = 1; } return o; };
    const cs = cover(slim, 0.2), cw = cover(wide, 0.325), out = Buffer.alloc(N * 3, 255), top = new Float32Array(N).fill(-9), col = new Float32Array(N * 3).fill(0.9);
    for (const M of meshes[f]) for (let i = 0; i < M.idx.length; i += 3) { // הצבע של הדבר הגבוה ביותר מתחת ל-1.9 מ'
      const [a, b, c] = [M.idx[i], M.idx[i + 1], M.idx[i + 2]], p = M.pos, n = Math.max(1, Math.ceil(Math.max(Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 2] - p[b * 3 + 2]), Math.hypot(p[a * 3] - p[c * 3], p[a * 3 + 2] - p[c * 3 + 2]), Math.hypot(p[c * 3] - p[b * 3], p[c * 3 + 2] - p[b * 3 + 2])) / 0.04));
      for (let u = 0; u <= n; u++) for (let w = 0; w <= n - u; w++) { const s = u / n, t = w / n, q = (k) => p[a * 3 + k] * (1 - s - t) + p[b * 3 + k] * s + p[c * 3 + k] * t, y = q(1) - y0; if (y > 1.9 || y < -0.1) continue; const x = Math.floor((q(0) - G.x0) / G.c), z = Math.floor((q(2) - G.z0) / G.c); if (x < 0 || z < 0 || x >= G.W || z >= G.H) continue; const e = z * G.W + x; if (y > top[e]) { top[e] = y; for (let k = 0; k < 3; k++) col[e * 3 + k] = M.col[a * 3 + k]; } }
    }
    const lo = Math.round((y0 + 0.37 - G.y0) / G.v), hi = Math.round((y0 + 1.6 - G.y0) / G.v), y1 = Math.round((y0 + 0.02 - G.y0) / G.v);
    for (let c = 0; c < N; c++) { const x = G.x0 + (c % G.W + 0.5) * G.c, z = G.z0 + (((c / G.W) | 0) + 0.5) * G.c, isIn = inner(x, y0 + 0.1, z), free = !any(B, c, lo, hi); let q;
      if (top[c] < -1 && free) q = [255, 255, 255]; else if (free && cw[c]) q = [120, 200, 120]; else if (free && cs[c]) q = [240, 214, 90]; else if (free && isIn && any(B, c, y1 - 3, y1 + 3)) q = [226, 120, 104]; else q = [0, 1, 2].map((k) => Math.round(255 * Math.pow(Math.min(1, Math.max(0, col[c * 3 + k])), 0.45) * (top[c] > 1.5 ? 0.5 : 0.85)));
      out[c * 3] = q[0]; out[c * 3 + 1] = q[1]; out[c * 3 + 2] = q[2]; }
    img.push(out);
    for (const r of man.floors[f ? 'ground' : 'basement'].rooms) { let a = 0, b = 0, free = 0; for (let c = 0; c < N; c++) { const x = G.x0 + (c % G.W + 0.5) * G.c, z = G.z0 + (((c / G.W) | 0) + 0.5) * G.c; if (x < r.b.minX || x > r.b.maxX || z < r.b.minZ || z > r.b.maxZ) continue; if (cs[c]) a++; if (cw[c]) b++; if (!any(B, c, lo, hi)) free++; } rooms.push({ f, name: r.name, slim: +(a * 0.0025).toFixed(2), wide: +(b * 0.0025).toFixed(2), free: +(free * 0.0025).toFixed(2) }); }
  });
  return { img, W: G.W, H: G.H, rooms };
}
