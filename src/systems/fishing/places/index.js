// דיג — המקומות (מכונה 86). שני שימושים:
//   city/index.js: withFishingPlaces(lm, …) — בזמן בניית העיר, הגאומטריה הקבועה לתוך האריחים (אפס קריאות ציור).
//   מערכת הדיג: placesOf(world) → { spots, waterY(x, z), kiosk, sorting, racks } — העמדות, פני המים של הבריכה והדלפקים.
import { planParks } from '../../../shared/parks.js';
import { heightAt } from '../../../shared/terrain.js';
import { NPIER, LAKE, inLake, inNorth } from '../../../shared/north.js';

// הרציף של אגם הצפון (r8-north): שלוש עמדות בראש, דגי אגם
const northSpots = () => { const q = NPIER, x = q.x1 - q.headD + 0.75, o = { y: q.y, water: 'pond', zone: 'pier', depth: 4.2, gate: [q.x0 + 6, q.z], place: 'north' }; return [
  { ...o, id: 'north_1', x, z: q.z, dir: -Math.PI / 2, name: 'רציף אגם הצפון' },
  { ...o, id: 'north_2', x: x + 1.2, z: q.z - q.headHW + 0.75, dir: 0, name: 'רציף אגם הצפון · צפון' },
  { ...o, id: 'north_3', x: x + 1.2, z: q.z + q.headHW - 0.75, dir: Math.PI, name: 'רציף אגם הצפון · דרום' }]; };
const withLake = (pond) => (x, z) => (z < 0 && inNorth(x, z) ? (inLake(x, z) ? LAKE.y : null) : pond(x, z));
import { fishingSpots, pondWater, SORTING, RACKS, JETTY, dirXZ } from '../../../shared/fishing_places.js';

export function placesOf(world) {
  const plan = planParks(world), pk = plan.parks.find((p) => p.lake && p.lake.fish), k = pk && pk.lake.fish.kiosk, front = (o, d) => { const [x, z] = dirXZ(o.a); return { x: o.x + x * d, z: o.z + z * d }; };
  return {
    // spots: known — כבר ב-data/fishing/spots.json; השאר (בריכה, מזח הדיג) — api.addSpot
    spots: fishingSpots(plan).concat(northSpots()), waterY: withLake(pondWater(plan)), jetty: JETTY, racks: RACKS,
    // customer — איפה הקונה עומד; ‏counter — הנקודה על הדלפק (y מעל הקרקע של customer), בשביל הדגים שמונחים עליו
    kiosk: k ? { ...k, customer: front(k, k.d / 2 + 1.0), counter: { ...front(k, k.d / 2 + 0.1), h: 1.1 } } : null,
    // booth — המקום של המוכר והדלפק לפי life/stand.js: ‎+Z אל הקונה, הראשית באמצע הדלפק, y — הרצפה שבפנים (כמו ב-build.js kiosk)
    booth: k ? { ...front(k, k.d / 2 + 0.08), heading: Math.PI - k.a, y: Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, f]) => { const [fx, fz] = dirXZ(k.a); return heightAt(k.x + (-fz * s * k.w) / 2 + (fx * f * k.d) / 2, k.z + (fx * s * k.w) / 2 + (fz * f * k.d) / 2); })) + 0.12, top: 1.08 } : null,
    sorting: { ...SORTING, worker: front(SORTING, -(SORTING.d / 2 + 0.45)) },
    pond: pk ? { x: pk.lake.x, z: pk.lake.z, y: pk.lake.y + 0.02, ring: pk.lake.ring } : null,
  };
}
export async function withFishingPlaces(lm, { world, env, ctx }) {
  if (!lm) return lm;
  const done = lm.done || (lm.done = new Set());
  try { const { buildPlaces } = await import('./build.js'); lm.fishing = buildPlaces(planParks(world), env); done.add('fishing:places'); } catch (e) { done.add('!fishing:places'); ctx.warn('דיג: המקומות לא נבנו — ' + (e && e.stack)); }
  return lm;
}
