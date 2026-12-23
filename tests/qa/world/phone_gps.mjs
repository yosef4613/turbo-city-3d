#!/usr/bin/env node
// ה-GPS בלי דפדפן: 400 מסלולים אקראיים — הכביש הקרוב נכון, המסלול רציף וקצר ביותר, ונסיעה לאורכו לא "מדלגת" קדימה (יותר מכיכר אחת) בעדכון של פעם בשנייה.
import fs from 'node:fs';
globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} addPath() {} };
const { buildMap, nearestRoad } = await import('../../../src/systems/ui/mapdata.js');
const { createGps } = await import('../../../src/systems/ui/gps.js');
const rd = (f) => JSON.parse(fs.readFileSync(new URL('../../../data/world/' + f, import.meta.url)));
let w = rd('world.json'); for (const f of ['world_1.json', 'world_2.json']) { const d = rd(f); w = { ...w, ...(d.data || d) }; }
const M = buildMap(w), G = createGps(M);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let maxSeg = 0; for (const e of M.edges) for (let i = 1; i < e.pts.length; i++) maxSeg = Math.max(maxSeg, Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]));
const brute = (x, z) => { let b = 1e9; for (const e of M.edges) for (let i = 1; i < e.pts.length; i++) { const p = e.pts[i - 1], q = e.pts[i], dx = q[0] - p[0], dz = q[1] - p[1]; let t = ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1); t = Math.max(0, Math.min(1, t)); b = Math.min(b, Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t)); } return b; };
let badNear = 0, noRoute = 0, gap = 0, skips = 0, n = 0, worst = [];
for (let k = 0; k < 400; k++) {
  const e = M.edges[Math.floor(rnd() * M.edges.length)], a = e.pts[Math.floor(rnd() * e.pts.length)], f = { x: a[0] + (rnd() - 0.5) * 90, z: a[1] + (rnd() - 0.5) * 90 };
  const nr = nearestRoad(M, f.x, f.z, 600), bd = brute(f.x, f.z);
  if (!nr || nr.d > bd + 0.5) { badNear++; if (badNear < 4) console.log('near', f, nr && nr.d, bd); }
  const e2 = M.edges[Math.floor(rnd() * M.edges.length)], b = e2.pts[0];
  const r = G.route({ x: a[0], z: a[1] }, { x: b[0], z: b[1] });
  if (!r) { noRoute++; continue; } n++;
  for (let i = 1; i < r.pts.length; i++) if (Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]) > maxSeg + 1) gap++;
  // נסיעה 25 מ/ש, 3.5 מ' ימינה מהציר, עדכון כמו checkGps
  let g = r.pts.slice(), len = r.len, s = 0, seg = 1, x = r.pts[0][0], z = r.pts[0][1];
  while (seg < r.pts.length) {
    let left = 25; while (left > 0 && seg < r.pts.length) { const q = r.pts[seg], d = Math.hypot(q[0] - x, q[1] - z); if (d <= left) { x = q[0]; z = q[1]; seg++; left -= d; } else { x += (q[0] - x) * left / d; z += (q[1] - z) * left / d; left = 0; } }
    s += 25; const p0 = r.pts[Math.max(0, seg - 1)], p1 = r.pts[Math.min(seg, r.pts.length - 1)], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, px = x - (p1[1] - p0[1]) / L * 3.5, pz = z + (p1[0] - p0[0]) / L * 3.5;
    const d = G.distTo(g, px, pz); if (d.d > 45) continue;
    if (d.i > 0) { g = [[px, pz]].concat(g.slice(d.i + 1)); const nl = G.length(g); if (len - nl > 150) { skips++; worst.push([k, Math.round(len - nl), Math.round(px), Math.round(pz)]); } len = nl; }
  }
}
console.log({ maxSeg: Math.round(maxSeg), badNear, noRoute, routes: n, gap, skips, worst: worst.slice(0, 6) });
process.exit(badNear || noRoute || gap || skips ? 1 : 0);
