#!/usr/bin/env node
// רחוב העננים (r5-player-fix): במקום לרדת ישר דרומה אל דרך הגבעה (45 מ', 38%) הרחוב פונה מערבה לאורך הגבעה ויורד אל העיקול
// שלה — כ-115 מ' בשיפוע של כ-13%. אף בית ואף מגרש לא זזים. ראש הרחוב נשאר מול הכניסה לחניה של בית השכן (src/shared/homesite.js).
// משנה את data/world במקום (אידמפוטנטי). אחר כך: node tools/worldgen/hillroad.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/world'), file = (f) => path.join(DIR, f), load = (f) => JSON.parse(fs.readFileSync(file(f), 'utf8'));
const TOP = [3321.8, 819], LINE = [TOP, [3310, 819.6], [3298, 820.4], [3286, 821.5], [3274, 822.9], [3262, 824.2], [3250, 824.8], [3238, 825], [3226, 825], [3207.1, 824.9]];
const w = load('world.json'), { nodes, edges } = w.roads, E = (id) => edges.find((e) => e.id === id), same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05;
const street = E(664), upper = E(667), hill = E(663);
if (street.b !== 542 || upper.b !== 542 || street.a !== 9) { console.log('כבר מעודכן'); process.exit(0); }
const foot = LINE.at(-1), cut = hill.pts.findIndex((p) => same(p, foot));
if (cut < 0) throw new Error('אין נקודה של דרך הגבעה במקום החיבור');
const low = Math.max(...nodes.map((n) => n.id)) + 1;
nodes.push({ id: low, x: foot[0], z: foot[1], kind: 'junction', signal: false });
edges.push({ ...hill, id: Math.max(...edges.map((e) => e.id)) + 1, a: low, pts: hill.pts.slice(cut) }); // מהחיבור ועד הצומת הבא
hill.b = low; hill.pts = hill.pts.slice(0, cut + 1);
nodes[542].x = TOP[0]; nodes[542].z = TOP[1];
upper.pts = [upper.pts[0], [3323.1, 806], TOP]; // רחוב הפסגה נמשך 5 מ' עד הפינה החדשה
street.a = low; street.pts = LINE.slice().reverse();
fs.writeFileSync(file('world.json'), JSON.stringify(w) + (fs.readFileSync(file('world.json'), 'utf8').endsWith('\n') ? '\n' : ''));
// עצים ופנסים שעל התוואי — זזים הצידה, אל מחוץ לרחוב ולבניינים (המספר שלהם לא משתנה)
const dist = (x, z) => { let m = 1e9; for (let i = 1; i < LINE.length; i++) { const a = LINE[i - 1], b = LINE[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(a[0] + t * dx - x, a[1] + t * dz - z)); } return m; };
const inside = (q, x, z) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i][1] > z !== q[j][1] > z && x < ((q[j][0] - q[i][0]) * (z - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
const parts = ['world_1.json', 'world_2.json'].map((f) => [f, load(f)]), B = parts.flatMap(([, d]) => d.data.buildings || []).filter((b) => b.poly && Math.hypot(b.poly[0][0] - 3265, b.poly[0][1] - 822) < 120);
const hillD = (x, z) => Math.min(...edges.filter((e) => e.name === 'דרך הגבעה').flatMap((e) => e.pts.map((p) => Math.hypot(p[0] - x, p[1] - z))));
const clear = (x, z, r) => dist(x, z) >= r && hillD(x, z) >= r + 4 && !B.some((b) => [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([u, v]) => inside(b.poly, x + u, z + v)));
let moved = 0;
for (const [f, d] of parts) {
  let n = 0;
  for (const k of Object.keys(d.data.props || {})) for (const t of d.data.props[k]) {
    const r = k === 'trees' ? 6.5 : 5.2; if (dist(t[0], t[1]) > r - 1) continue;
    let to = null;
    for (let q = 1; q < 16 && !to; q += 0.5) for (let a = 0; a < 16 && !to; a++) { const x = t[0] + Math.cos((a * Math.PI) / 8) * q, z = t[1] + Math.sin((a * Math.PI) / 8) * q; if (clear(x, z, r)) to = [x, z]; }
    if (!to) throw new Error('אין מקום ל-' + t);
    console.log(`${k} ${t[0]},${t[1]} → ${to.map((v) => v.toFixed(1))}`); t[0] = Math.round(to[0] * 10) / 10; t[1] = Math.round(to[1] * 10) / 10; n++;
  }
  if (n) { const nl = fs.readFileSync(file(f), 'utf8').endsWith('\n') ? '\n' : ''; fs.writeFileSync(file(f), JSON.stringify(d) + nl); moved += n; }
}
console.log(`רחוב העננים: צומת ${low}, ${moved} עצים ופנסים זזו`);
