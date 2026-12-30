// תוכנית הפארק (r8-park): איפה כל דבר עומד. מזח גדול מעל הים, מערבית לגלגל הטיילת. בלי three — גם העולם, המפה והבדיקות קוראים מכאן.
// צירים של העולם: ‎+X מזרחה (אל הטיילת), ‎-X אל הים, ‎+Z דרומה. F — גובה הדק.
import { layPath, smoothPath } from './track.js';

export const F = 2.15;
export const PARK = {
  name: 'פארק הטיילת', x0: 789, x1: 886, z0: 1395, z1: 1508,     // הדק
  shore: 850,                                                       // ממערב לכאן — מים מתחת לדק
  gate: { x: 886, z: 1494, hw: 6 },                                 // השער: מול רחוב הספנים
  wheel: { x: 880, z: 1452, ang: 0.08, hub: 38, r: 32 },
  carousel: { x: 850, z: 1476, r: 7.6 },
  bumper: { x: 814, z: 1476, hx: 12.5, hz: 8 },
  ship: { x: 848, z: 1446, L: 11 },
  flume: { x: 815, z: 1449 },
  chairs: { x: 849, z: 1421, r: 8.5 },
  tower: { x: 826, z: 1423, h: 42 },
  station: { x0: 799, x1: 829, z: 1401 },
};

/** המקום במפה, ב-GPS וברשימות — על המדרכה, מול השער (world/index.js) */
export const parkPoi = () => ({ id: 'funpark', kind: 'place', name: PARK.name, x: 899, z: PARK.gate.z, heading: 4.712, radius: 22, building: null });

// ---------- רכבת ההרים: כולה מעל המים, מצפון למזח ----------
const RY = F + 1.0;
let coaster = null;
export function coasterTrack() {
  if (coaster) return coaster;
  const P = layPath({ x: 829, y: RY, z: 1401, h: 270 }, [
    { L: 29, tag: 'station' },
    { L: 3 }, { r: 11, a: 90, y: RY + 0.6 }, { L: 5, y: RY + 2.4, tag: 'lift' },
    { L: 58, y: 36.6, ease: 'lin', tag: 'lift' }, { L: 5, y: 38, tag: 'lift' },
    { r: 7.5, a: 180, y: 36.6 },
    { L: 40, y: 4.2 }, { L: 3 },
    { loop: 8.6, side: 4.4 },
    { L: 3, y: 4.6 }, { r: 9, a: -180, y: 11 },
    { L: 48, y: 13, hump: -5.5 },
    { r: 9.6, a: 540, y: 4.6 },
    { L: 44, y: 5.4, hump: 3.2 }, { L: 14.5, y: RY + 0.2, tag: 'brake' },
    { r: 9.5, a: 90, y: RY, tag: 'brake' }, { L: 0.6, tag: 'brake' },
  ]);
  coaster = smoothPath(P, 0.5, { lift: 5.2, station: 2.6, brake: 3.4, maxBank: 66, bankK: 0.85 });
  coaster.gap = P.gap;
  return coaster;
}

// ---------- מגלשת המים: תעלה מעל הדק, עולה ל-9 מ', יורדת לבריכה (סירות עץ) ----------
const WY = F + 0.75;
let flume = null;
export function flumeTrack() {
  if (flume) return flume;
  const P = layPath({ x: 826, y: WY, z: 1456, h: 270 }, [
    { L: 12, tag: 'station' }, { L: 6 }, { r: 5.5, a: 90, y: WY + 0.1 }, { L: 0.8, y: WY + 0.3, tag: 'lift' },
    { r: 5.5, a: 90, y: WY + 2.2, tag: 'lift' }, { L: 17, y: WY + 8.6, ease: 'lin', tag: 'lift' }, { L: 2, y: WY + 9, tag: 'lift' },
    // למעלה — פנייה, ואז הירידה חזרה לאורך הבריכה
    { r: 3.6, a: -180, y: WY + 8.8 },
    { L: 3, y: WY + 8.6 }, { L: 12, y: WY - 0.15 }, { L: 6, y: WY, tag: 'basin' }, { r: 2.6, a: -90, tag: 'basin' }, { L: 6.6, tag: 'basin' }, { r: 2.6, a: -90, tag: 'basin' }, { L: 24, tag: 'basin' }, { r: 2.6, a: 90, tag: 'basin' }, { r: 2.6, a: 90, tag: 'basin' }, { L: 1 },
  ], 1.5);
  flume = smoothPath(P, 0.4, { lift: 2.2, station: 0.7, brake: 2, maxBank: 8, min: 1.6, roll: 0.02 });
  flume.gap = P.gap;
  return flume;
}

// ---------- הרכבת הקטנה: סביב הפארק, על הדק ----------
let rail = null;
export const TRAIN = { x0: 793, x1: 864, z0: 1409.5, z1: 1504.5, r: 7, stop: { x: 864, z: 1478 }, v: 4.2 };
export function trainTrack() {
  if (rail) return rail;
  const { x0, x1, z0, z1, r } = TRAIN, W = x1 - x0 - 2 * r, H = z1 - z0 - 2 * r;
  const P = layPath({ x: x1, y: F + 0.06, z: 1484, h: 0 }, [
    { L: 1484 - z0 - r }, { r, a: -90 }, { L: W }, { r, a: -90 }, { L: H }, { r, a: -90 }, { L: W }, { r, a: -90 }, { L: z1 - r - 1484 },
  ], 2);
  rail = smoothPath(P, 0.5, { cap: TRAIN.v, min: TRAIN.v, maxBank: 0 });
  rail.gap = P.gap;
  return rail;
}

// ---------- הדוכנים: שורה אחת לאורך הרחוב, הפנים צפונה (אל הרחוב) ----------
/** עגלות בכיכר הגלגל, הפנים מערבה (אל השביל), ונקודת הצילום: עומדים כאן ומכוונים אל look */
export const CARTS = [{ id: 'coffee', x: 873.6, z: 1470.5, name: 'קפה ומאפה' }, { id: 'souvenir', x: 873.6, z: 1430.5, name: 'מזכרות הגלגל' }];
export const PHOTO_SPOTS = [{ id: 'wheel', name: 'גלגל הטיילת', x: 868.6, z: 1424, look: [880, 34, 1452] }, { id: 'coaster', name: 'סופת הים', x: 833.5, z: 1409, look: [806, 18, 1370] }];
export const STALL_Z = 1498.8;
export const STALLS = [
  { id: 'falafel', x: 802.5, kind: 'food', name: 'פלאפל הטיילת', hue: 'green' }, { id: 'popcorn', x: 808.5, kind: 'food', name: 'פופקורן', hue: 'red' },
  { id: 'hoops', x: 815.5, kind: 'game', name: 'קליעה לסל', hue: 'orange' }, { id: 'rings', x: 821.5, kind: 'game', name: 'זריקת טבעות', hue: 'purple' },
  { id: 'ducks', x: 828.5, kind: 'game', name: 'דיג ברווזונים', hue: 'blue' }, { id: 'hammer', x: 834.5, kind: 'game', name: 'פטיש הכוח', hue: 'red' },
  { id: 'icecream', x: 841.5, kind: 'food', name: 'גלידה וקרח', hue: 'teal' }, { id: 'drinks', x: 847.5, kind: 'food', name: 'מיץ טבעי', hue: 'yellow' },
];
