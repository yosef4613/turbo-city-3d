#!/usr/bin/env node
// r9-cars-a: משולשים לכל דגם (רכב + 4 גלגלים) בשלוש הרמות מול מאגר הבסיס, ושינוי המידות באחוזים (מותר עד 8%).
// node tests/vehicles/look/tris.mjs <מאגר הבסיס> --m a,b,c
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), base = path.resolve(process.argv[2]), M = process.argv[process.argv.indexOf('--m') + 1].split(',');
const load = async (r) => ({ ...(await import(path.join(r, 'src/systems/vehicles/specs.js'))), ...(await import(path.join(r, 'src/systems/vehicles/mesh_car.js'))) });
const A = await load(base), B = await load(ROOT), tri = (g) => (g ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0);
const cnt = (m, t, l) => { const i = m.mkInfo(t), G = m.buildCar(i, l), w = m.buildWheel(i.r, i.tw, i.ds.rim || 'alloy', l, i); return ['shell', 'glass', 'detail', 'lights'].reduce((s, k) => s + tri(G[k]), 0) + tri(w) * G.wheels.length; };
let bad = 0;
for (const t of M) {
  const a = A.mkInfo(t), b = B.mkInfo(t); if (!b) { console.log(t, 'לא קיים'); bad++; continue; }
  const c = [0, 1, 2].map((l) => [a ? cnt(A, t, l) : null, cnt(B, t, l)]), over = c.some(([x, y]) => x != null && y > x);
  const dim = a ? ['len', 'w', 'h', 'wb'].map((k) => [k, (b[k] / a[k] - 1) * 100]) : [], far = dim.some(([, p]) => Math.abs(p) > 8.05);
  let nan = 0; for (const l of [0, 1, 2]) for (const g of Object.values(B.buildCar(b, l)).filter((g) => g && g.attributes)) for (const v of g.attributes.position.array) if (!Number.isFinite(v)) nan++;
  if (over || far || nan) bad++;
  console.log(over || far || nan ? '✗' : '✓', t.padEnd(13), c.map(([x, y]) => `${x}→${y}${x != null && y > x ? '!' : ''}`).join('  '), dim.map(([k, p]) => `${k} ${p.toFixed(1)}%`).join(' '), nan ? `NaN: ${nan}` : '');
}
process.exit(bad ? 1 : 0);
