// מחולל העיר של טורבו סיטי 3D.  הרצה:  node tools/worldgen/index.mjs [--no-check]
// זרע קבוע → אותה עיר תמיד. הפלט: data/world/world.json (+ world_1.json …), כל קובץ ≤ 1.3 מ"ב.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mulberry32 } from './geom.mjs';
import { WORLD_SEED, TERRAIN_PARAMS, SEA_POLY, RIVER_POLY, ISLAND_POLY } from '../../src/shared/terrain.js';
import { DISTRICTS } from './skeleton.mjs';
import { buildRoads } from './roads.mjs';
import { CLASSES } from './roadgraph.mjs';
import { populate } from './populate.mjs';
import { fixups } from './fixups.mjs';
import { landsideData } from './landside.mjs';
import { skytowerSite } from './skytower.mjs';
import { writeWorld } from './write.mjs';
import { runChecks } from './check.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'data/world');
const VERSION = '1.0.0';
const log = m => console.log('· ' + m);

const t0 = Date.now();
const rng = mulberry32(WORLD_SEED);
const R = buildRoads(rng, log);
log(`כבישים: ${R.nodes.length} צמתים, ${R.edges.length} קשתות`);
const P = populate(R, mulberry32(WORLD_SEED + 1), log);

const world = {
  meta: { seed: WORLD_SEED, size: [4000, 4000], units: 'm', version: VERSION, axes: 'x=east,z=south,y=up', generator: 'tools/worldgen/index.mjs' },
  terrain: { seed: WORLD_SEED, params: TERRAIN_PARAMS },
  water: { sea: SEA_POLY, river: RIVER_POLY, lakes: [], island: ISLAND_POLY, seaLevel: 0, riverLevel: TERRAIN_PARAMS.riverLevel },
  districts: DISTRICTS.map(d => ({ id: d.id, name: d.name, style: d.style, poly: d.poly.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]) })),
  areas: R.areas.map(a => ({ id: a.id, kind: a.kind, name: a.name, poly: a.poly.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]) })),
  roads: { classes: CLASSES, nodes: R.nodes, edges: R.edges },
  blocks: P.blocks,
  buildings: P.buildings,
  poi: P.poi,
  rail: P.rail,
  bus: P.bus,
  paths: P.paths,
  spawns: P.spawns,
  props: P.props,
};
// תיקונים נקודתיים לרשת הכבישים — אחרי האכלוס, כדי שרצף ה-RNG וכל מה ש-populate יצר יישארו זהים
fixups(world, log);
// מגדל הרקיע (r3-skytower): המגרש בגוש 191 — אחרי התיקונים (המזהים של הבניינים נשמרים)
skytowerSite(world, log);
landsideData(world, log); // הצד של העיר של הטרמינל (מכונה 35): תחנות אוטובוס, דקלים, פנסים, רכבים חונים
mkdirSync(OUT, { recursive: true });
const files = writeWorld(world, OUT, log);
log(`נכתב: ${files.map(f => f.name + ' ' + (f.bytes / 1e6).toFixed(2) + 'MB').join(', ')} (${((Date.now() - t0) / 1000).toFixed(1)} ש׳)`);
if (!process.argv.includes('--no-check')) {
  const ok = runChecks(OUT, log);
  if (!ok) process.exitCode = 1;
}
