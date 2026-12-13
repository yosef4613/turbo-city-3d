// סטטיסטיקה של הטיפוסים (r3-buildings-gfx): כמה בניינים מכל סגנון קיבלו נסיגה / קומת עמודים / חדר מדרגות / חיפוי / סוג גג.
// בלי דפדפן: node tests/city/arch_stats.mjs
import fs from 'node:fs';
import { Geo } from '../../src/systems/city/geo.js';
import { buildBuildings } from '../../src/systems/city/buildings.js';
const w = JSON.parse(fs.readFileSync('data/world/world.json'));
for (const f of ['world_1.json', 'world_2.json']) { const p = JSON.parse(fs.readFileSync('data/world/' + f)); for (const k in p.data) if (Array.isArray(p.data[k])) w[k] = (w[k] || []).concat(p.data[k]); }
const env = { H: () => 10, geo: () => new Geo(), detail() {}, roadDist: (x, z) => ({ dist: (Math.abs(Math.sin(x * 0.1 + z * 0.07)) * 12) }), addCollider() {}, addSign() {} };
const out = buildBuildings(w, env);
const c = {};
for (const i of out) { const A = i.A || {}; const k = i.b.style; c[k] = c[k] || {}; const t = (i.ringTop !== i.ring ? 'setback ' : '') + (A.pilotis ? 'pilotis ' : '') + (i.stair ? 'stair ' : '') + (A.clad ? 'clad ' : '') + i.roof; c[k][t] = (c[k][t] || 0) + 1; }
for (const k in c) console.log(k, JSON.stringify(c[k]));
