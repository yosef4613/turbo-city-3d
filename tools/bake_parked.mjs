#!/usr/bin/env node
// (r4-gfx-streets) אופה את הצלליות של המכוניות החונות (src/systems/city/street/parked_data.js) מהגאומטריה האמיתית של vehicles:
// חתכים לאורך הרכב (אותה דגימה כמו השכבה הרחוקה של התנועה — traffic/farcars.js) ומיקומי הגלגלים. להריץ שוב אם דגם משתנה.
//   node tools/bake_parked.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkInfo, ownPaint } from '../src/systems/vehicles/specs.js';
import { buildCar } from '../src/systems/vehicles/mesh_car.js';
import { CAR_SIZE } from '../src/shared/villa_cars.js';
import { SLOTS } from '../src/shared/importlot.js';
import { depotCars } from '../src/shared/depots.js';
import { _debugSilhouette } from '../src/systems/traffic/farcars.js';

const TYPES = ['sedan', 'pickup_old', 'hatch', 'polo', 'crossover', 'suv', 'minivan', 'pickup', 'ev', 'luxury', 'jeep', 'micro', 'workpickup', 'oldpickup', 'sport', 'turbo_taxi', 'turbo_van', 'turbo_pickup', 'firetruck', 'turbo_truck', 'turbo_tow', 'turbo_heavytow', 'turbo_ambulance', 'ambulance', 'turbo_light', 'turbo_bus',
  // מגרש היבוא (shared/importlot.js)
  ...new Set(SLOTS.map((q) => q.type)),
  // החניונים והתחנה המרכזית (shared/depots.js)
  ...new Set(depotCars().map((q) => q.type)),
  // הרכבים של אי הדקל (shared/villa_cars.js)
  ...Object.keys(CAR_SIZE)].filter((t, i, a) => a.indexOf(t) === i);
// הצבעים של החונים הרגילים: כמו ברחוב — רוב לבן, כסוף, אפור ושחור (specs.js · ownPaint; אותו יחס כמו data/traffic/config.json)
const STREET = ['#F1F1EE', '#AEB4BA', '#4A4F55', '#15181C', '#F1F1EE', '#2F7FD1', '#AEB4BA', '#F1F1EE', '#4A4F55', '#C8312B', '#15181C', '#7C848C', '#F1F1EE', '#AEB4BA', '#24476B', '#4A4F55'];
const r = (v) => Math.round(v * 1000) / 1000;
const out = {};
for (const t of TYPES) {
  const i = mkInfo(t), G = buildCar(i, false);
  const mesh = (g) => ({ isMesh: true, geometry: g });
  const o = { children: [mesh(G.shell), mesh(G.glass), mesh(G.detail), mesh(G.lights)] };
  const S = _debugSilhouette(o, { len: i.len, wid: i.w, hgt: i.h, wb: i.wb, kind: i.kind });
  const wh = (G.wheels || []).map((w) => (Array.isArray(w) ? w : [w.x, w.y, w.z])).slice(0, 4);
  out[t] = { L: i.len, W: i.w, H: i.h, wb: i.wb, r: i.r, col: ownPaint(t) ? i.colors : STREET, sec: S.sec.map((q) => q.map(r)), wh: wh.map((w) => w.map(r)) };
  console.log(t, S.tris, 'משולשים בצללית;', S.sec.length, 'חתכים; גלגלים', JSON.stringify(out[t].wh));
}
const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/systems/city/street/parked_data.js');
fs.writeFileSync(file, '// נאפה על ידי tools/bake_parked.mjs — לא לערוך ביד. sec: [z, תחתית, קו חלונות, ראש החלון, גג, חצי רוחב למטה, בחלון, בגג]\nexport const CARS = {\n' + Object.entries(out).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n') + '\n};\n');
console.log(fs.statSync(file).size, 'בתים');
