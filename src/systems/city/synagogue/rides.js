// בית הכנסת הגדול — הסעות ועבודות אל המקום (המונית, משימות הצד, המשלוחים). בלי three.
//   · בשבת אין: לא מציעים נסיעה או משלוח אל המקום. נסיעה נמשכת כמה שעות משחק (שעת משחק = דקה), ולכן מפסיקים להציע כבר לפני.
//   · מי שיורד כאן הולך ברגל: מהמדרכה, בין שני עמודונים ליד הציר, ברחבה, במדרגות ואל הדלת.
import { SHULS } from '../../../shared/shuls.js';
import { SYN, F, G0, toWorld, toLocal, isShabbat } from './layout.js';

export const SHUL = SYN.id;
/** אמצע המרווח שבין עמודון המחסום שעל הציר לזה שלידו (bollards ב-massing.js: 54 מרווחים שווים) */
export const GAP_V = SYN.lot.vFront / 54;
const MARGIN = 3; // שעות משחק לפני השקיעה

export const ridesOff = (day, tod) => isShabbat(day, tod) || isShabbat(day, tod + MARGIN);
/** יעד שלא מסיעים אליו עכשיו? E — הסביבה של המשימות */
export function closedNow(E, dest) {
  if (dest !== SHUL && !SHULS.some((s) => s.id === dest)) return false; // גם בתי הכנסת בשכונות והישיבה (r8-shuls)
  let t = null;
  try { t = E.api('core').time(); } catch { /* בלי שעון */ }
  return !!t && ridesOff(t.day, t.tod);
}

/** גובה הדרך ליד הציר: שני מהלכי מדרגות עם משטח ביניהם, ופודיום; undefined — הרחבה והמדרכה (הקרקע) */
export function walkY(s) {
  const { s0, s1, landing: [l0, l1] } = SYN.stairs;
  if (s >= s1) return undefined;
  if (s <= s0) return F;
  const run = (s1 - l1) + (l0 - s0), done = s > l1 ? s1 - s : s > l0 ? s1 - l1 : s1 - l1 + (l0 - s);
  return G0 + (F - G0) * (done / run);
}

/** מסלול ההליכה מהרכב אל הדלת: נקודות עולם {x, z}. car — {x, z, heading, len, w}; from — הנקודה שליד הדלת של הרכב */
export function walkIn(from, car) {
  const pts = [{ x: from.x, z: from.z }], at = (v, s) => { const p = toWorld(v, s); pts.push({ x: p[0], z: p[1] }); };
  const cs = toLocal(car.x, car.z), me = toLocal(from.x, from.z);
  const curb = SYN.plaza.s1 + 1.6;
  // ירד בצד של הכביש — עוקף את הרכב (מהצד שקרוב לציר) ואז עולה למדרכה
  if (me[1] > cs[1] + 0.2 && me[1] > curb) {
    const along = Math.abs(Math.sin(car.heading - SYN.ang)) > 0.7; // הרכב עומד לאורך הכביש
    const half = (along ? car.len : car.w) / 2 + 0.9, dir = me[0] > 0 ? -1 : 1;
    at(cs[0] + dir * half, me[1]); at(cs[0] + dir * half, Math.max(curb, cs[1] - (along ? car.w : car.len) / 2 - 0.9));
  }
  at(GAP_V, curb); at(GAP_V, SYN.stairs.s1); at(GAP_V, SYN.stairs.s0); at(0, SYN.portico.s1); at(0, SYN.hall.s1 + 1.5);
  return pts;
}
export const sOf = (x, z) => toLocal(x, z)[1];
