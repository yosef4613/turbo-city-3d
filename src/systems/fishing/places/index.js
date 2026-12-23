// דיג — המקומות (מכונה 86). שני שימושים:
//   city/index.js: withFishingPlaces(lm, …) — בזמן בניית העיר, הגאומטריה הקבועה לתוך האריחים (אפס קריאות ציור).
//   מערכת הדיג: placesOf(world) → { spots, waterY(x, z), kiosk, sorting, racks } — העמדות, פני המים של הבריכה והדלפקים.
import { planParks } from '../../../shared/parks.js';
import { fishingSpots, pondWater, SORTING, RACKS, JETTY, dirXZ } from '../../../shared/fishing_places.js';

export function placesOf(world) {
  const plan = planParks(world), pk = plan.parks.find((p) => p.lake && p.lake.fish), k = pk && pk.lake.fish.kiosk, front = (o, d) => { const [x, z] = dirXZ(o.a); return { x: o.x + x * d, z: o.z + z * d }; };
  return {
    // spots: known — כבר ב-data/fishing/spots.json; השאר (בריכה, מזח הדיג) — api.addSpot
    spots: fishingSpots(plan), waterY: pondWater(plan), jetty: JETTY, racks: RACKS,
    // customer — איפה הקונה עומד; ‏counter — הנקודה על הדלפק (y מעל הקרקע של customer), בשביל הדגים שמונחים עליו
    kiosk: k ? { ...k, customer: front(k, k.d / 2 + 1.0), counter: { ...front(k, k.d / 2 + 0.1), h: 1.1 } } : null,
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
