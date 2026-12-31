#!/usr/bin/env node
// r9-cars: אילו דגמים השתנו מול גרסה אחרת של המאגר — טביעת אצבע של כל הגאומטריה, בכל רמת פירוט, ומספר המשולשים.
// node tests/vehicles/look/geo_same.mjs <מאגר הבסיס> [--keep a,b — דגמים שאסור שישתנו]
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), base = path.resolve(process.argv[2]);
const k = process.argv.indexOf('--keep'), KEEP = new Set(k > 0 ? process.argv[k + 1].split(',') : 'micro,jeep,jeepopen,oldpickup,grandcoupe,grandsuv,flagship,evsport,sportsuv,semi,conttruck,tanker,truck,bus,turbo_truck,turbo_light,turbo_tow,tractor,atv,oldtaxi,scooter,courier,motorbike,policebike,bicycle,horse'.split(','));
const load = async (r) => ({ ...(await import(path.join(r, 'src/systems/vehicles/specs.js'))), ...(await import(path.join(r, 'src/systems/vehicles/mesh_car.js'))) });
const A = await load(base), B = await load(ROOT);
const PARTS = ['shell', 'glass', 'detail', 'lights'], sig = (m, t, l) => { const G = m.buildCar(m.mkInfo(t), l), h = createHash('sha1'); let n = 0; for (const p of PARTS) for (const [k2, a] of Object.entries(G[p].attributes)) { h.update(k2).update(Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength)); if (k2 === 'position') n += a.count / 3; } return [h.digest('hex'), n]; };
// מה שאסור שישתנה בכל דגם: מזהה, שם, מידות להתנגשות, נהיגה, צבעים
const SAFE = ['id', 'name', 'q', 'cat', 'kind', 'seats', 'mass', 'power', 'vmax', 'drive', 'mu', 'gears', 'len', 'w', 'h', 'wb', 'r', 'tw', 'zF', 'zR', 'track', 'livery', 'siren', 'ev', 'colors', 'com'];
const DIM = process.argv.includes('--dims') ? +process.argv[process.argv.indexOf('--dims') + 1] / 100 : 0, DIMS = ['len', 'w', 'h', 'wb', 'r', 'tw', 'zF', 'zR', 'track', 'com']; // --dims 8: מותר לשנות אורך, רוחב וגובה עד 8% (r9-cars-b)
let bad = 0, same = 0; const ch = [];
const mi = process.argv.indexOf('--m'), only = mi > 0 ? new Set(process.argv[mi + 1].split(',')) : null; // --m a,b — רק אלה (מהיר)
for (const t of A.TYPES) {
  if (only && !only.has(t)) continue;
  const a = A.mkInfo(t), b = B.mkInfo(t); if (!a) continue; if (a.kind === 'boat') continue;
  if (DIM) for (const f of ['len', 'w', 'h']) if (Math.abs(b[f] / a[f] - 1) > DIM + 1e-6) { bad++; console.log(`✗ ${t}.${f}: ${a[f]} → ${b[f]} — יותר מ-${DIM * 100}%`); }
  for (const f of SAFE) if (!(DIM && DIMS.includes(f)) && JSON.stringify(a[f]) !== JSON.stringify(b[f])) { bad++; console.log(`✗ ${t}.${f}: ${JSON.stringify(a[f])} → ${JSON.stringify(b[f])}`); }
  const r = [0, 1, 2].map((l) => [sig(A, t, l), sig(B, t, l)]), eq = r.every(([x, y]) => x[0] === y[0]);
  if (eq) { same++; continue; }
  const over = r.some(([x, y]) => y[1] > x[1]); ch.push([t, r.map(([x, y]) => `${x[1]}→${y[1]}${y[1] > x[1] ? '!' : ''}`).join('  '), over]);
  if (over) bad++;
  if (KEEP.has(t)) { bad++; console.log(`✗ ${t} השתנה, ואסור`); }
}
for (const [t, s] of ch) console.log(t.padEnd(16), s);
console.log(`${same} דגמים זהים בדיוק, ${ch.length} השתנו, חריגות: ${bad}`);
process.exit(bad ? 1 : 0);
