// בית הכנסת מבפנים — כל החישוב הכבד (גאומטריה, אפייה, עיטורים) כ-generator אחד: עבודת 'synagogue.geo' ב-Worker של הפנים (core/interior_jobs.js). קוד טהור.
import { Geo } from './geom.js';
import { HALL, chandeliers } from './plan.js';
import { buildHall } from './hall.js';
import { buildArk } from './ark.js';
import { buildFurniture, buildChandelier } from './furniture.js';
import { bake } from './bake.js';
import { drawTextures } from './tex.js';

/** hi — נברשות מפורטות. מחזיר { geos: {hall, vestibule, leafL, leafR, ark, furniture, chandeliers}, E, tex } */
export function* buildAll(hi) {
  const E = { segs: [], boxes: [], rects: [], lamps: [], glows: [], seats: [], stands: [] };
  const g = { hall: new Geo(64000), vestibule: new Geo(16000), leafL: new Geo(600), leafR: new Geo(600), ark: new Geo(34000), furniture: new Geo(52000), chandeliers: new Geo(80000) };
  buildHall(g.hall, g.vestibule, [g.leafL, g.leafR], E); yield;
  buildArk(g.ark, E); yield;
  buildFurniture(g.furniture, E); yield;
  let i = 0; for (const [x, y, z] of chandeliers()) { buildChandelier(g.chandeliers, E.glows, x, y, z, HALL.ceil + 0.98, i++, hi); yield; }
  yield* bake(Object.values(g), E.lamps);
  const tex = yield* drawTextures(E.rects), geos = {};
  for (const k in g) { geos[k] = g[k].data(); yield; }
  return { geos, E: { segs: E.segs, boxes: E.boxes, glows: E.glows, seats: E.seats, stands: E.stands }, tex };
}
