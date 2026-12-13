// מחיל את הצד של העיר (landside.mjs) על קובצי העולם הקיימים בלי להריץ מחדש את כל המחולל — כך שנתונים של מכונות אחרות
// שנכנסו ל-data/world ולא בקוד המחולל (או להפך) לא משתנים. שימוש: node tools/worldgen/apply_landside.mjs [dir=data/world]
// אידמפוטנטי: מסיר קודם את מה שהוסיף (תחנות bus_2_term_*, ורכבים/עצים/פנסים באזורי הצד של העיר) ואז מוסיף מחדש.
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeWorld } from './write.mjs';
import { landsideData } from './landside.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = resolve(process.argv[2] || join(ROOT, 'data/world'));
const main = JSON.parse(readFileSync(join(dir, 'world.json'), 'utf8'));
const world = structuredClone(main);
for (const f of main.parts || []) {
  const part = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const merge = (dst, src) => { for (const k of Object.keys(src)) { if (Array.isArray(src[k])) dst[k] = (dst[k] || []).concat(src[k]); else if (src[k] && typeof src[k] === 'object') merge(dst[k] ??= {}, src[k]); else dst[k] = src[k]; } };
  merge(world, part.data);
}
delete world.parts; delete world.partRule;
// הסרה של תוספות קודמות של הצד של העיר (אידמפוטנטיות): תחנות האוטובוס; העצים/פנסים/רכבים באזורים — landsideData מנקה בעצמו עצים ופנסים
for (const l of world.bus.loops) l.stops = l.stops.filter((s) => !/^bus_2_term_/.test(s.id));
const { airportLayout } = await import('../../src/systems/city/airport/layout.js');
const { landsideLayout } = await import('../../src/systems/city/airport/landside/layout.js');
const prev = landsideLayout(world, airportLayout(world));
if (prev) {
  const key = (c) => c.x + ',' + c.z;
  const mine = new Set(prev.parked.map((c) => c.x + ',' + c.z));
  world.spawns.parked = world.spawns.parked.filter((c) => !mine.has(key(c)));
  const tk = new Set(prev.trees.map((t) => t[0] + ',' + t[1])), lk = new Set(prev.lamps.map((p) => p[0] + ',' + p[1]));
  world.props.trees = world.props.trees.filter((t) => !tk.has(t[0] + ',' + t[1]));
  world.props.lamps = world.props.lamps.filter((p) => !lk.has(p[0] + ',' + p[1]));
}
const log = (m) => console.log('· ' + m);
landsideData(world, log);
const files = writeWorld(world, dir, log);
log(`נכתב: ${files.map((f) => f.name + ' ' + (f.bytes / 1e6).toFixed(2) + 'MB').join(', ')}`);
