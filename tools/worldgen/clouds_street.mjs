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
// עצים ופנסים שעל התוואי — מוסרים (הרחוב 7 מ' רוחב, ועוד שוליים)
const dist = (x, z) => { let m = 1e9; for (let i = 1; i < LINE.length; i++) { const a = LINE[i - 1], b = LINE[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(a[0] + t * dx - x, a[1] + t * dz - z)); } return m; };
let gone = 0;
for (const f of ['world_1.json', 'world_2.json']) {
  const d = load(f); let n = 0;
  for (const k of Object.keys(d.data.props || {})) { const keep = d.data.props[k].filter((t) => dist(t[0], t[1]) > (k === 'trees' ? 5.5 : 4.2)); n += d.data.props[k].length - keep.length; d.data.props[k] = keep; }
  if (n) { const old = fs.readFileSync(file(f), 'utf8'); fs.writeFileSync(file(f), JSON.stringify(d) + (old.endsWith('\n') ? '\n' : '')); gone += n; }
}
console.log(`רחוב העננים: צומת ${low}, ${gone} עצים ופנסים הוסרו`);
