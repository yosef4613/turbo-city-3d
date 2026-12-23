// בית הכנסת הגדול מבפנים — הפריסה (בלי three). צירים מקומיים: z — מהדלת (0) אל ארון הקודש (65), x — לרוחב, y — מעל הרצפה.
// המפה לעולם: סיבוב של חצי סיבוב סביב ציר הבניין — v = ‎-x, s = S0 - z (הדלת בדרום, הארון בקיר הצפוני), y = F.
// כשפונים אל הארון (yaw = π) ימין = ‎-x (מזרח). קדימה = (sin yaw, ‎-cos yaw) — כמו בקניון ובטרמינל.
import { SYN, F, toWorld as synWorld, headingOf } from '../layout.js';

export const S0 = 35.2;                                   // s של קיר הכניסה מבפנים
export const YAW = SYN.ang + Math.PI;                     // סיבוב הקבוצה בעולם
export const FLOOR = F + 0.02;
export const toWorld = (x, z) => synWorld(-x, S0 - z);     // [x, z] בעולם
export const heading = (yaw) => headingOf(-Math.sin(yaw), Math.cos(yaw)); // כיוון מקומי → עולם

export const VEST = { x: 7.5, z0: 0, z1: 6.0, h: 5.4 };    // המבואה
export const INNER = { w: 4.6, h: 4.9, z0: 6.0, z1: 6.7 }; // הפתח אל האולם (הדלתות הפנימיות פתוחות)
export const NARTHEX = { z0: 6.7, z1: 12.4, h: 5.9 };      // מתחת לעזרת הנשים — תקרה נמוכה, ואז הכול נפתח
export const HALL = { x: 24, z0: 12.4, z1: 65, corn: 21.2, ceil: 25.2 };
export const GAL = { x: 19, y: 6.7, under: 5.9, rail: 7.75 }; // היציעות בצדדים: הקצה, הרצפה, תחתית, המעקה
export const WIN = { n: 6, z0: 18.2, step: 8.2, hw: 1.95, sill: 8.2, spring: 18.0, x: 24.75 };
export const FWIN = [-18.4, -12.2, 12.2, 18.4];             // החלונות בקיר הארון (x)
export const COLS = { x: 19.25, z0: 14.1, step: 4.1, n: 13 };
export const winZ = (i) => WIN.z0 + i * WIN.step;

export const ARK = { hw: 6.6, z: 64.55, h: 12, base: 1.05 };   // הארון: גב בקיר, 12 מ' מעל הבמה
export const DAIS = { x: 9.6, z0: 57.4, step: 0.42, n: 5, stairHw: 5.2 }; // הבמה לפני הארון ומדרגות השיש
export const BIMA = { z: 33, hx: 3.5, hz: 3.9, y: 1.05, stairHw: 1.15, stair: 0.36, n: 5 };
export const AMUD = { x: -4.4, z: 53.5 };                   // עמוד התפילה — מימין לארון
export const CHAN = { xs: [-12.8, 0, 12.8], zs: [24.4, 38.7, 53.0], y: 10.4, h: 5.5, r: 1.7 }; // תשע הנברשות
export const chandeliers = () => { const o = []; for (const z of CHAN.zs) for (const x of CHAN.xs) o.push([x, CHAN.y, z]); return o; };

/** גובה הרצפה המקומי (הבמה שלפני הארון, הבימה והמדרגות שלהן) */
export function floorY(x, z) {
  const D = DAIS, ax = Math.abs(x);
  if (z >= D.z0 && ax <= D.x) return ARK.base;
  const zs = D.z0 - D.step * (D.n - 1);
  if (z > zs - 0.1 && z < D.z0 && ax < D.stairHw) return ARK.base * Math.min(1, Math.max(0, (z - zs + 0.1) / (D.z0 - zs + 0.1)));
  const B = BIMA, dz = Math.abs(z - B.z);
  if (ax <= B.hx && dz <= B.hz) return B.y;
  const run = B.stair * (B.n - 1);
  if (dz < B.stairHw && ax < B.hx + run) return B.y * Math.max(0, 1 - (ax - B.hx) / run);
  return 0;
}
/** התקרה מעל המצלמה */
export function ceilY(x, z) {
  if (z < 6.35) return VEST.h;
  if (z < NARTHEX.z1) return NARTHEX.h;
  if (Math.abs(x) > GAL.x - 0.3) return GAL.under - 0.1;
  return HALL.corn;
}
export const DOOR = { x: 2.3, z: 14.6, yaw: Math.PI + 0.36 };  // כאן עומדים כשנכנסים: בתוך האולם, מוסטים — הארון גלוי ליד השחקן
export const EXIT = { x: 0, z: 1.2 };

/** מספר המתפללים (מתוך 100%) לפי השעה — שחרית, לומדים בצהריים, מנחה וערבית, לילה; בשבת — מלא */
export function crowdLevel(tod, shabbat) {
  const t = ((tod % 24) + 24) % 24;
  if (shabbat) return t >= 18 && t < 21.5 ? 1 : t >= 8 && t < 12.2 ? 1 : t >= 16.5 && t < 18 ? 0.85 : t >= 21.5 && t < 23.5 ? 0.3 : t < 6 ? 0.05 : 0.4;
  if (t >= 5.6 && t < 6.3) return 0.5;
  if (t >= 6.3 && t < 9) return 1;
  if (t >= 9 && t < 9.4) return 0.7;
  if (t < 11.8 && t >= 9.4) return 0.32;
  if (t < 15.8 && t >= 11.8) return 0.22;
  if (t < 17 && t >= 15.8) return 0.55;
  if (t < 20.6 && t >= 17) return 1;
  if (t < 22.8 && t >= 20.6) return 0.5;
  if (t >= 22.8 || t < 0.6) return 0.12;
  return 0.03;
}
