// ביקורת המרדפים: מה יש סביב נקודה — קטעי כביש (רוחב, סוג), קופסאות התנגשות, גבהים. שימוש: node … x,z x,z
import { start } from './lib.mjs';
const g = await start({ query: 'nosave&tod=13&seed=1', view: [320, 180] });
for (const a of process.argv.slice(2)) {
  const [x, z] = a.split(',').map(Number);
  console.log(a, JSON.stringify(await g.ev(([x, z]) => {
    const T = window.__TC3D, C = T.api('city'), W = T.api('world'), rg = C.roadGraph(), out = { edges: [], boxes: [], h: [], build: [] };
    const sd = (p, q) => { const dx = q[0] - p[0], dz = q[1] - p[1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / L)); return Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z); };
    const N = new Map(rg.nodes.map((n) => [n.id, n]));
    for (const e of rg.edges) { const p = e.pts && e.pts.length > 1 ? e.pts : [[N.get(e.a).x, N.get(e.a).z], [N.get(e.b).x, N.get(e.b).z]]; let d = 1e9; for (let i = 1; i < p.length; i++) d = Math.min(d, sd(p[i - 1], p[i])); if (d < 45) out.edges.push({ id: e.id, cls: e.cls, w: (rg.classes[e.cls] || {}).width, a: e.a, b: e.b, br: !!e.bridge, d: +d.toFixed(1), pts: p.map((q) => q.map(Math.round)) }); }
    out.boxes = (C.collidersNear(x, z, 16) || []).map((b) => [b.id, b.rail ? 'rail' : '', +b.minX.toFixed(1), +b.maxX.toFixed(1), +b.minZ.toFixed(1), +b.maxZ.toFixed(1), +(b.h || b.y1 - b.y0).toFixed(1)]);
    for (const b of W.data().buildings || []) if (b.poly && b.poly.some((p) => Math.hypot(p[0] - x, p[1] - z) < 28)) out.build.push([b.id, b.poly.map((p) => p.map((v) => +v.toFixed(1)))]);
    for (let j = -4; j <= 4; j++) out.h.push([-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => { const a = x + i * 6, b = z + j * 6; return W.heightAt(a, b).toFixed(1) + (C.onRoad(a, b) ? 'r' : W.isWater(a, b) ? 'w' : '') + (C.heightOnRoad(a, b) != null ? '^' + C.heightOnRoad(a, b).toFixed(1) : ''); }).join(' '));
    return out;
  }, [x, z]), null, 1).replace(/\n\s+(?=[-\d"\]])/g, ' '));
}
await g.end();
