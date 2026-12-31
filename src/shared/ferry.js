// המעבורת לאי (מכונה 82, r5-port) — הנתונים המשותפים: שני המזחים, האונייה, הסיפון והמקומות במפה. בלי three.
// מהמשחק הקודם (074zf_ferry.js): מעבורת דו-כיוונית שלא מסתובבת בים, ‎₪90 עם רכב ו-‎₪40 ברגל, לינה במרינה בין 00:30 ל-05:30.
// ציר המעבורת: ‎-z מקומי הוא תמיד הצד של האי. במרינה הירכתיים (‎+z) צמודים למזח, ובאי — החרטום (‎-z).
import { PORT } from './portstate.js';

export const FERRY = {
  L: 62, B: 17, fb: 2.0,          // מידות וגובה הסיפון
  end: 31, ramp: 4.7, rampW: 3.2, // קצה הסיפון, אורך הרמפה, וחצי הרוחב שלה
  lounge: [-8.3, -4.9, 20.4],     // הטרקלין: x מקומי מ/עד, וחצי האורך
  walk: 5.1,                      // מכאן ימינה — המעבר להולכי רגל
  laneAI: -2.6,                   // הנתיב של מכוניות העיר; הנתיב השני פנוי תמיד לשחקן
  fareCar: 90, fareFoot: 40, night: [0.5, 5.5], dwell: 48, v: 9.5,
  rushV: 16, rushDwell: 14, wait: 45, // שחקן עם כרטיס על המזח: באה מהר (עד 45 שנ'), ויוצאת זמן קצר אחרי שעלה
};
/** שניות עד שהמעבורת צמודה למזח, כשנשארו לה rem מטרים (לפי הבלימה ב-port/fleet.js) */
export function sailTime(rem, rush = false) {
  const V = rush ? FERRY.rushV : FERRY.v, b = rush ? 1.6 : 0.4, z = (V * V) / b, r = Math.max(0, rem);
  return (2 * Math.sqrt(Math.min(r, z))) / Math.sqrt(b) * 0.95 + Math.max(0, r - z) / V;
}
const S = Math.SQRT1_2;
/** שני המזחים. end — קצה המזח, u — הכיוון מהמזח אל הים, h — כיוון האונייה כשהיא עוגנת, side — איזה קצה של האונייה צמוד (‎+1 ירכתיים) */
export const DOCKS = {
  A: { id: 'A', name: 'המרינה', end: [860, 1232], base: [928, 1232], u: [-1, 0], h: -Math.PI / 2, side: 1, deck: 1.7 },
  B: { id: 'B', name: 'האי', end: [565.5, 1782.5], base: [530.5, 1817.5], u: [S, -S], h: Math.atan2(-S, -S), side: -1, deck: 1.7 },
};
for (const d of Object.values(DOCKS)) { const k = FERRY.end + 4; d.x = d.end[0] + d.u[0] * k; d.z = d.end[1] + d.u[1] * k; d.W = Math.hypot(d.end[0] - d.base[0], d.end[1] - d.base[1]); }
const A = DOCKS.A, B = DOCKS.B, out = (d, k) => [d.x + d.u[0] * k, d.z + d.u[1] * k];
/** ההפלגה מהמרינה לאי (וחזרה — אותו קו, לאחור) */
export const FERRY_PATH = [out(A, 0), out(A, 20), out(A, 42), [752, 1238], [718, 1264], [696, 1312], [684, 1385], [676, 1480], [669, 1575], [658, 1650], out(B, 62), out(B, 40), out(B, 20), out(B, 0)];

/** מקומי לסיפון → עולם. p — { x, z, h } */
export function deckToWorld(p, lx, lz, o) { const c = Math.cos(p.h), s = Math.sin(p.h); o.x = p.x + c * lx - s * lz; o.z = p.z + s * lx + c * lz; return o; }
export function worldToDeck(p, x, z, o) { const c = Math.cos(p.h), s = Math.sin(p.h), dx = x - p.x, dz = z - p.z; o.x = dx * c + dz * s; o.z = -dx * s + dz * c; return o; }

const _l = { x: 0, z: 0 };
/** גובה הסיפון בנקודה, או null. st — המצב החי: { x, z, h, y (תוספת הנדנוד), ramp: [קצה ‎-z, קצה ‎+z] 0–1 } */
export function deckHeight(st, x, z) {
  const dx = x - st.x, dz = z - st.z;
  if (dx * dx + dz * dz > 1500) return null;
  worldToDeck(st, x, z, _l);
  const lx = _l.x, a = Math.abs(_l.z), F = FERRY;
  if (a <= F.end) {
    if (Math.abs(lx) > (a > 27 ? 8.2 - (a - 27) * 0.9 : 8.2)) return null;
    if (lx < F.lounge[1] && a < F.lounge[2]) return null; // קירות הטרקלין
    return F.fb + st.y;
  }
  if (a <= F.end + F.ramp && Math.abs(lx) <= F.rampW && st.ramp[_l.z > 0 ? 1 : 0] > 0.92) return F.fb + st.y + (1.72 - F.fb - st.y) * Math.min(1, (a - F.end) / (F.ramp - 0.7));
  return null;
}
/** הסיפון החי, ל-world.deckAt ולפיזיקה של הרכבים (null כשאין מעבורת בנקודה) */
export const ferryDeck = (x, z) => (PORT.ferry ? deckHeight(PORT.ferry, x, z) : null);

/** המקומות במפה (לניווט): מסוף המעבורת בכל צד */
export function addFerry(world) {
  if (!world || !Array.isArray(world.poi) || !world.paths || !(world.paths.ferry || []).length || world.poi.some((p) => p.id === 'ferry_city')) return world;
  world.poi.push({ id: 'ferry_city', kind: 'ferry', name: 'המעבורת לאי', x: 931, z: 1236.6, heading: -Math.PI / 2 }, { id: 'ferry_island', kind: 'ferry', name: 'המעבורת לעיר', x: 520.5, z: 1828.6, heading: Math.PI / 4 });
  return world;
}
