// אוניית הנוסעים "כוכב הים" מבפנים (r7-cruise) — המידות המשותפות: הקומות, הלובי, ומקום הדלת בדופן. בלי three.
// הצירים הם של האונייה עצמה: ‎-z = החרטום, ‎+x = ימין (ברציף: אל הרציף), ראשית במרכז האונייה, ו-y=0 ברצפת הלובי.
export const Y0 = 4.47;                                         // רצפת הלובי מעל המים (ראש הכבש, city/cruisequay.js)
export const FL = { lobby: 0, prom: 4.2, cabins: 8.8, bridge: 17.9, sun: 21.1 }; // הרצפה של כל קומה
export const HX = 11.4;                                         // חצי הרוחב מבפנים
export const DOOR = { x: HX, z: 23.9 };                         // הדלת בדופן הימנית
export const AT = { x: 0, z: 23.9, r: 6.4 };                    // החלל הגבוה של הלובי
export const ARC = { x: AT.x, z: AT.z, r0: 4.1, r1: 6.1, land: 0.18 };
const D = Math.PI / 180;
export const STAIRS = [{ ...ARC, a0: 52 * D, a1: -62 * D }, { ...ARC, a0: 128 * D, a1: 242 * D }]; // מתחילות מול הדלת, מקיפות, ונפגשות מעל דלפק הקבלה
export const LAND = 2.3;                                        // חצי הרוחב של המשטח שבו שני הגרמים נפגשים
/** האם הנקודה באוויר מעל הלובי (קומת הטיילת) */
export const holeAt = (x, z) => { const dx = x - AT.x, dz = z - AT.z; return dx * dx + dz * dz < AT.r * AT.r && !(dx < -3.4 && Math.abs(dz) < LAND); };

// ---------- מלבני החדרים [x0, z0, x1, z1] ----------
export const ROOM = {
  shop: [1.4, 3.4, HX, 12.9], kids: [-HX, 3.4, -1.4, 12.9],                                  // קומת הלובי
  dining: [-HX, 34.9, HX, 50], library: [-HX, -2, HX, 12.9], shul: [-HX, -14, -1, -2], stairhall: [-1, -14, HX, -2], // הטיילת
  cabhall: [-1, -14, HX, -2], corridor: [3.4, -2, 5.2, 22], cabin: [5.2, 1, HX, 5], cabin2: [5.2, 9, HX, 13], suite: [-HX, 3, -1.4, 11.5], suiteent: [-1.4, 3, 3.4, 7], suitewash: [-1.4, 7, 3.4, 11.5], balcony: [-13.4, 3, -HX, 11.5], // התאים
  bridge: [-13, -33, 13, -25.4], bhall: [-4.5, -25.4, 4.5, -17.5], bow: [-11, -76, 11, -33],       // גשר הפיקוד, והחרטום שרואים מחלונותיו
  house: [-4.5, -25, 4.5, -15.5], sun: [-HX, -15.5, HX, 31], sides: [-16, -40, 16, 36],                                   // הסיפון העליון
};
export const STAIR2 = { r: [6.5, -11, 8.5, -3], dir: 'n', rise: FL.cabins - FL.prom }; // מהטיילת לתאים
export const STAIR3 = { r: [2.5, -24.5, 4.1, -18.7], dir: 's', rise: FL.sun - FL.bridge }; // מהגשר לסיפון העליון

/** רב החובל — גם על הרציף, במשימה m53 */
export const LOOK = { id: 'cruise-captain', height: 1.8, age: 60, skin: '#cf9f80', build: { width: 1.05, belly: 0.3, shoulders: 1.06 }, hair: { style: 'short', color: '#d9d6cf' }, beard: { style: 'full', color: '#e6e3dc', length: 0.9 }, glasses: null, face: { jaw: 1.02, nose: 'straight', cheeks: 0.55, wrinkles: 0.55 }, outfit: { top: 'captain_jacket', shirt: '#ffffff', main: '#f2f1ec', trousers: '#f2f1ec', trim: '#d6b25a', shoes: '#f0efe9' }, accessories: ['captain_hat'], anim: { posture: 0.02, energy: 0.35, gesture: 'calm' } };
