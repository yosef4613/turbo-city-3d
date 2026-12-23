// חנות הסירות והמעגן של השחקן — המקום (r5-boats). נתונים טהורים, במטרים של העולם. הציר: x מזרחה, z דרומה, heading 0 = צפון, עם השעון.
// המזח: pier_0 של world.json — הרציף הצפוני במרינה (x ‏840–936, ‏z ‏1047.5–1052.5, הדק בגובה 1.7). מגיעים אליו ברגל מטיילת הדקלים (x ≈ 940).
//   הצד הצפוני — 10 המעגנים של השחקן (3 אופנועי ים, 3 עד 8 מ', 2 עד 12 מ', 2 יאכטות — כמו BSHOP.G.slots), ובקצה 2 מעגני אורח
//   (הסירות להשכרה "שחף" ו"אלבטרוס" — מכונה 85) ותחנת הדלק של הסירות.
//   הצד הדרומי — 12 הסירות למכירה, אחת מכל דגם.
// כל הסירות עוגנות בירכתיים אל המזח ובחרטום אל המים: עולים מהמזח או מהאצבע, ויוצאים ישר קדימה.
import { MODELS, CLASSES } from './catalog.js';

export const PIER = { id: 'pier_0', x0: 840, x1: 936, z0: 1047.5, z1: 1052.5, y: 1.7 };
export const GATE = { x: 934, z: 1050, heading: -Math.PI / 2 }; // הכניסה למזח מהיבשה (פונים מערבה)
export const DESK = { x: 917.6, z: 1050 };                      // דלפק המכירות של חנות הסירות
export const FUEL = { x: 843.5, z: 1046, r: 11 };               // תחנת הדלק: סירה שעוצרת בטווח r
export const FINGER = 0.7;                                      // רוחב אצבע (מ')
export const GAP = 1.3;                                         // המרווח בין הירכתיים למזח (המנועים החיצוניים בולטים עד 1 מ')
const W = { jet: 2.8, small: 4.4, medium: 5.6, large: 7.2 };    // רוחב המקום
const D = { jet: 5.4, small: 9.6, medium: 13.2, large: 20 };    // עומק המקום (אורך האצבע 62%)
const EAST = 914;                                               // מכאן מערבה — המים עמוקים מספיק

// side: ‎-1 צפון (שלך), 1 דרום (למכירה)
function row(list, side) {
  let x = EAST;
  const out = [];
  for (const it of list) {
    const w = W[it.cls], d = D[it.cls], cx = x - FINGER - w / 2, z0 = side < 0 ? PIER.z0 : PIER.z1;
    out.push({ ...it, side, x: Math.round(cx * 100) / 100, w, d, edge: z0, heading: side < 0 ? 0 : Math.PI, finger: { x0: x - FINGER, x1: x, z0: side < 0 ? z0 - d * 0.62 : z0, z1: side < 0 ? z0 : z0 + d * 0.62 } });
    x -= FINGER + w;
  }
  return { list: out, end: x };
}
const mine = row(['jet', 'jet', 'jet', 'small', 'small', 'small', 'medium', 'medium', 'large', 'large'].map((cls, i) => ({ id: 'my' + (i + 1), n: i + 1, kind: 'mine', cls }))
  .concat([{ id: 'guest1', n: 11, kind: 'guest', cls: 'small' }, { id: 'guest2', n: 12, kind: 'guest', cls: 'small' }]), -1);
const ORDER = ['J-110', 'J-180', 'R-380', 'M-600', 'F-600', 'M-650', 'F-740', 'M-800', 'S-720', 'F-1100', 'Y-46', 'Y-60'];
const shop = row(ORDER.map((id, i) => ({ id: 'show:' + id, n: i + 1, kind: 'show', model: id, cls: MODELS.find((m) => m.id === id).cls })), 1);

/** {id, n, kind: 'mine'|'guest'|'show', cls, side, x (מרכז), w, d, edge (שפת המזח), heading, finger{x0,x1,z0,z1}, model?} */
export const BERTHS = mine.list;          // 10 שלך + 2 אורח
export const SHOW = shop.list;            // הסירות למכירה, אחת מכל דגם
export const LAST_FINGER = [mine.end, shop.end]; // האצבע שסוגרת את השורה (צפון, דרום)
export const berth = (id) => BERTHS.find((b) => b.id === id || b.n === id) || SHOW.find((b) => b.id === id) || null;

/** התנוחה של סירה באורך len במקום b: הירכתיים GAP מהמזח. */
export function berthPose(b, len) {
  const off = GAP + len / 2;
  return { x: b.x, z: b.edge + b.side * off, heading: b.heading };
}
/** נקודת יציאה: מחוץ למקום, במים הפנויים (לניסיון, לבדיקות ולאיש המעגן). */
export function lanePose(b, len) {
  return { x: b.x, z: b.edge + b.side * (b.d + 2 + len / 2), heading: b.heading };
}
/** איפה עומדים כדי לעלות: על המזח, מאחורי הירכתיים. */
export const boardPose = (b) => ({ x: b.x, z: b.edge - b.side * 0.8, heading: b.heading });
/** הסוג נכנס למקום הזה? אופנוע ים — רק במקום שלו; סירה — במקום מהגודל שלה או גדול יותר. */
export const fits = (cls, b) => b.cls === cls || (cls !== 'jet' && CLASSES.indexOf(b.cls) > CLASSES.indexOf(cls));
/** המקום הפנוי הראשון לסוג, או null. used — קבוצת מספרי המקומות התפוסים. */
export function freeBerth(cls, used) {
  const i0 = CLASSES.indexOf(cls);
  for (let i = i0; i < CLASSES.length; i++) {
    if (i > i0 && cls === 'jet') break;
    const s = BERTHS.find((b) => b.kind === 'mine' && b.cls === CLASSES[i] && !used.has(b.n));
    if (s) return s;
  }
  return null;
}
/** דרך הסירות מהמזח לים: הנתיב הצפוני והפתח שבין קצה החוף לשובר הגלים. */
export const FAIRWAY = [[850, 1019], [800, 1018], [740, 1018]];
/** האצבעות (רציפים צרים בין המקומות) — ציור, הליכה (env.addDeck) והתנגשות לסירות, מאותם מספרים. */
export const FINGER_Y = 1.2;
export const FINGERS = [...BERTHS, ...SHOW].map((b) => b.finger).concat([
  { x0: mine.end - FINGER, x1: mine.end, z0: PIER.z0 - 6, z1: PIER.z0 }, { x0: shop.end - FINGER, x1: shop.end, z0: PIER.z1, z1: PIER.z1 + 12.4 }]);
