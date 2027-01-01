// מחסום הרכבת של דרך המטענים (airfield_ext.js · ROADS.cross): מצב משותף. טהור, בלי three.
//   traffic/train.js (רכבת המשא) כותב closed לפי המקום והמהירות שלה · city/airport/crossing.js מצייר ומצלצל · התנועה והניידות עוצרות בקו.
import { ROADS } from './airfield_ext.js';

export const XING = { x: ROADS.cross.x, z: ROADS.cross.z, line: 7.5, built: false, closed: false, eta: 0 };
const WARN = 14, HOLD = 30; // שניות לפני ההגעה (הזרוע למטה ~12 שנ' לפני) · רכבת שנעצרה קרוב (משהו על הפסים) — נשארים סגורים

/** נקרא בכל צעד מרכבת המשא: sX — המקום של המעבר על המסילה; [lo, hi] — הרכבת; dir — כיוון הנסיעה; v — מ'/ש */
export function xingTrain(sX, lo, hi, dir, v) {
  if (sX == null) { XING.closed = false; return; }
  const over = lo - 6 < sX && sX < hi + 5, d = dir > 0 ? sX - hi : lo - sX;
  XING.eta = d > 0 && v > 0.3 ? d / Math.max(v, 4) : over ? 0 : Infinity;
  XING.closed = over || (d > 0 && (XING.eta <= WARN || (XING.closed && d < HOLD)));
}

/** לנהגים שלא על גרף הנתיבים (ניידות): המרחק עד קו העצירה של המחסום הסגור לכיוון הנסיעה, או Infinity */
export function xingAhead(x, z, heading) {
  if (!XING.closed || Math.abs(z - XING.z) > 6.5) return Infinity;
  const fx = Math.sin(heading);
  if (Math.abs(fx) < 0.7) return Infinity;
  const d = (XING.x - x) * Math.sign(fx) - XING.line;
  return d > -2 && d < 140 ? Math.max(0, d) : Infinity;
}
