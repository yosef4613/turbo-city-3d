// מה שבניית הכבישים של העיר (systems/city/roads.js) צריכה מהעולם — משותף ל-city ול-Worker (systems/city/roads_job.js), כדי ששניהם
// יבנו בדיוק אותו דבר. בלי three: world שולח מכאן את העבודה.
import { CRUISE_QUAY } from '../systems/port/routes.js'; // נקודות בלבד
export function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}

/** הרובעים עם התיבה שלהם, ובאיזה מהם הנקודה (הראשון שמכיל קובע) */
export const districtBoxes = (list) => (list || []).map((d) => {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of d.poly || []) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
  return { id: d.id, poly: d.poly || [], minX, maxX, minZ, maxZ };
});
export function districtIn(boxes, x, z) {
  for (const d of boxes) {
    if (x < d.minX || x > d.maxX || z < d.minZ || z > d.maxZ) continue;
    if (pointInPoly(x, z, d.poly)) return d.id;
  }
  return 'rural';
}
/** האריח של נקודה */
export const tileKeyOf = (x, z, size) => Math.max(-2, Math.min(9, Math.floor(x / size))) * 100 + Math.max(-2, Math.min(9, Math.floor(z / size)));
/** מזחים: מעקה הגדה לא חוסם את הכניסה אליהם */
export const piersOf = (world) => (world.areas || []).filter((a) => a.kind === 'pier' && a.poly).map((a) => ({ x0: Math.min(...a.poly.map((q) => q[0])), x1: Math.max(...a.poly.map((q) => q[0])), z0: Math.min(...a.poly.map((q) => q[1])), z1: Math.max(...a.poly.map((q) => q[1])) }))
  .concat({ x0: CRUISE_QUAY.face, x1: CRUISE_QUAY.x1, z0: CRUISE_QUAY.z0, z1: CRUISE_QUAY.z1 }); // רציף הנוסעים (cruisequay.js) — יש לו מעקה משלו

/** החלק של נתוני העולם שנשלח ל-Worker */
export const roadsArgs = (world) => ({ world: { roads: world.roads, poi: (world.poi || []).map((p) => ({ x: p.x, z: p.z })), bus: world.bus }, districts: districtBoxes(world.districts), trees: (world.props && world.props.trees) || [], piers: piersOf(world) });
