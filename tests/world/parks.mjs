#!/usr/bin/env node
// הפארקים — בדיקת התכנון הטהור (src/shared/parks.js), בלי דפדפן: דטרמיניסטי, בלי כביש/בניין/מים מתחת לשבילים, ומעט עצים מוסתרים.
// ‏node tests/world/parks.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planParks } from '../../src/shared/parks.js';
import { planCablecar } from '../../src/shared/cablecar.js';
import { isWater, pointInPoly } from '../../src/shared/terrain.js';
import { buildMasks } from '../../src/systems/world/masks.js';

const D = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/world');
const load = () => {
  const w = JSON.parse(fs.readFileSync(path.join(D, 'world.json'), 'utf8'));
  const mix = (a, b) => { for (const k in b) if (Array.isArray(b[k])) a[k] = (a[k] || []).concat(b[k]); else mix(a[k] || (a[k] = {}), b[k]); };
  for (const f of ['world_1.json', 'world_2.json']) mix(w, JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')).data);
  return w;
};
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const w = load(), t0 = performance.now(), P = planParks(w), ms = performance.now() - t0;
ok('ארבעה פארקים וטיילת נהר', P.parks.length === 4 && P.prom.length >= 4, `${P.parks.map((p) => p.name).join(', ')} · ${P.prom.length} קטעי טיילת · ${Math.round(ms)} מ"ש`);
ok('דטרמיניסטי', JSON.stringify(planParks(load()).keepOut) === JSON.stringify(P.keepOut));
const cls = w.roads.classes, segs = w.roads.edges.flatMap((e) => e.pts.slice(1).map((b, i) => [e.pts[i], b, cls[e.cls].width / 2]));
const road = (x, z) => { let m = 1e9; for (const [a, b, hw] of segs) { if (Math.min(a[0], b[0]) - 60 > x || Math.max(a[0], b[0]) + 60 < x || Math.min(a[1], b[1]) - 60 > z || Math.max(a[1], b[1]) + 60 < z) continue; const dx = b[0] - a[0], dz = b[1] - a[1]; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-9); t = Math.max(0, Math.min(1, t)); m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) - hw); } return m; };
const solid = w.buildings.map((b) => b.poly).concat(planCablecar(w).keepOut);
const inSolid = (x, z) => solid.some((p) => Math.abs(p[0][0] - x) < 90 && Math.abs(p[0][1] - z) < 90 && pointInPoly(x, z, p));
const pts = P.parks.flatMap((p) => p.paths.flatMap((q) => q.pts)).concat(P.prom.flatMap((q) => q.pts));
const things = P.parks.flatMap((p) => [...p.benches, ...p.tables, ...p.beds].map((o) => [o.x, o.z]).concat(p.lamps, p.bins, [[p.play.x, p.play.z], [p.plaza.x, p.plaza.z]])).concat(P.prom.flatMap((q) => q.benches.map((b) => [b.x, b.z]).concat(q.lamps)));
const count = (l, f) => l.filter(([x, z]) => f(x, z)).length;
ok('שבילים לא על כביש', count(pts, (x, z) => road(x, z) < 1.4) === 0, `${pts.length} נקודות`);
ok('שבילים לא בתוך בניין / תחנת הרכבל / מים', count(pts, (x, z) => inSolid(x, z) || isWater(x, z)) === 0);
ok('חפצים לא על כביש, בניין או מים', count(things, (x, z) => road(x, z) < 1.5 || inSolid(x, z) || isWater(x, z)) === 0, `${things.length} חפצים`);
ok('הקפיצה מעל הנהר (stunt_07, x=1800) בלי מכשולים בטיילת', count(P.prom.flatMap((q) => q.benches.map((b) => [b.x, b.z]).concat(q.lamps, q.rocks)), (x) => Math.abs(x - 1800) < 44) === 0);
const m = buildMasks(w);
for (const k of P.keepOut) m.addKeepOut(k);
const hid = w.props.trees.filter((t) => m.keptOut(t[0], t[1], 2.5)).length;
ok('עצים מוסתרים ≤ 380 מתוך 11,060', w.props.trees.length === 11060 && hid <= 380, `${hid}`);
process.exit(bad ? 1 : 0);
