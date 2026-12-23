// חניה מוסדרת לאורך המדרכה, כולה על הכביש. משותף לציור (city/roads.js — שפה כחולה-לבנה וסימון המקומות; city/street/parked.js —
// המכוניות) ולתנועה (traffic/lanes.js — ליד שורת חניה הנתיב זז לכיוון האמצע). רחוב הוא 11 מ': 2.1 חניה + 3.4 + 3.4 + 2.1.
export const BAY_L = 6.1, BAY_W = 2.1;      // מקום חניה אחד (מ')
export const LANE_SHIFT = 1;                // כמה הנתיב זז (מרכז הנתיב מ-2.75 ל-1.75 מ' מקו האמצע)
export const PARK_IN = 20, PARK_END = 12, STOP_GAP = 19;  // אין חניה: 20 מ' ראשונים אחרי צומת (מי שיוצא מפנייה עוד מתיישר), 12 מ' לפניו, ו-19 מ' מתחנת אוטובוס
const DIST = { downtown: 0.85, suburbs: 0.8, marina: 0.85, oldtown: 0.6, sports: 0.6 };
function h1(n) {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
/** האם יש שורת חניה בצד side (‏1 — ימין לכיוון a→b, ‏-1 — שמאל) של הקשת e ברובע dist */
export const parkSide = (e, dist, side) => e.cls === 'street' && !e.bridge && !e.tag && (e.lanesF ?? 1) === 1 && (e.lanesB ?? 1) === 1 && h1(e.id * 7 + side) < (DIST[dist] ?? 0);
const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** כמה הנתיב זז בנקודה: d — המרחק לקצה של רחוב שממשיך ברחוב אחר, stop — המרחק לתחנת האוטובוס הקרובה. בקצה כזה ובתחנה — 0 */
export const laneShift = (d, stop) => LANE_SHIFT * sm(1, PARK_END - 3, d) * sm(8, STOP_GAP - 3, stop);
/** כל התחנות */
export const busStops = (world) => ((world.bus && world.bus.loops) || []).flatMap((l) => l.stops || []);
