// בית הכנסת מבפנים — האפייה: לכל קודקוד אור מהנברשות (וממנורות מקומיות) ואור יום מהחלונות, עם נורמל, מרחק והסתרה גסה של היציעות.
// רץ פעם אחת במסך המעבר, בחלקים (yield), וכותב לשני בתים ב-aAux (×100).
import { GAL, HALL, WIN, FWIN, winZ, chandeliers } from './plan.js';

const wait = () => new Promise((r) => setTimeout(r, 0));
export async function bake(geos, lamps) {
  const CH = chandeliers().map(([x, y, z]) => [x, y + 2.4, z]);
  const W = [];
  for (let i = 0; i < WIN.n; i++) for (const s of [-1, 1]) W.push([s * HALL.x, 13.6, winZ(i), -s, 0]);
  for (const x of FWIN) W.push([x, 13, HALL.z1, 0, -1]);
  for (const x of [-9.2, 9.2]) W.push([x, 16, HALL.z0, 0, 1]);
  const CS = 6, grid = new Map(), key = (i, j) => i * 997 + j;
  for (const l of lamps) { const r = Math.ceil(l[3] * 2 / CS), a = Math.floor(l[0] / CS), b = Math.floor(l[2] / CS); for (let i = a - r; i <= a + r; i++) for (let j = b - r; j <= b + r; j++) { const k = key(i, j); let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(l); } }
  let t = performance.now();
  for (const G of geos) {
    const P = G.pos, N = G.nor, A = G.aux;
    for (let v = 0, n = G.n; v < n; v++) {
      if ((v & 4095) === 0 && performance.now() - t > 24) { await wait(); t = performance.now(); }
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx = N[v * 4] / 127, ny = N[v * 4 + 1] / 127, nz = N[v * 4 + 2] / 127, ax = Math.abs(x);
      let L = 0, D = 0;
      const inHall = z > HALL.z0 - 0.75, low = z < HALL.z0 && z > 6.3 && y < 6.2;
      if (inHall || low) {
        const und = ax > GAL.x && y < GAL.y - 0.1; // מתחת ליציעה
        for (let i = 0; i < CH.length; i++) {
          const c = CH[i], dx = c[0] - x, dy = c[1] - y, dz = c[2] - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2);
          let k = (nx * dx + ny * dy + nz * dz) / d; k = k * 0.64 + 0.36; if (k <= 0) continue;       // מעט "עטיפה" — אור מוחזר
          if (und && dy > 0) { const q = (GAL.x - ax) / (Math.abs(c[0] - x) || 1e-3) * -1, yy = y + dy * Math.abs(q); if (yy > 5.7) k *= Math.max(0, 1 - (yy - 5.7) * 1.2); }
          if (low) { const q = (HALL.z0 - z) / dz, yy = y + dy * q; if (yy > 5.0) k *= Math.max(0, 1 - (yy - 5.0) * 0.9); }
          L += k * 46 / (d2 + 26);
        }
        for (let i = 0; i < W.length; i++) {
          const w = W[i], dx = w[0] - x, dy = w[1] - y, dz = w[2] - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2);
          let k = (nx * dx + ny * dy + nz * dz) / d * 0.7 + 0.3; const f = -(w[3] * dx + w[4] * dz) / d; if (k <= 0 || f <= 0.02) continue;
          if (und && dy > 0) k *= 0.25; if (low) k *= 0.3;
          D += k * f * 46 / (d2 + 55);
        }
        D *= 0.62;
      } else { D = 0.03; }
      const g = grid.get(key(Math.floor(x / CS), Math.floor(z / CS)));
      if (g) for (const l of g) { const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz, r = l[3]; if (d2 > r * r * 4) continue; const k = (nx * dx + ny * dy + nz * dz) / Math.sqrt(d2 + 0.01) * 0.65 + 0.35; if (k > 0) L += k * 0.62 / (0.32 + d2 / (r * r) * 3.2) * Math.max(0, 1 - d2 / (r * r * 4)); }
      A[v * 4 + 2] = Math.min(255, L * 100); A[v * 4 + 3] = Math.min(255, D * 100);
    }
  }
}
