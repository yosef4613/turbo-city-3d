// התחושה של כל כלי טיס (r5-fly): אותן פיזיקה ומקשים, אבל כל כלי מגיב אחרת. מ"ש, מ"ש², רדיאנים לשנייה.
// מסוק: acc / brake — תאוצה והאטה · yaw — קצב הפנייה · resp — כמה מהר הפנייה והגובה נענים (נמוך = כבד) · bank — כמה הוא נוטה
// מטוס: acc · vR — מהירות ההמראה · vStall — ההזדקרות · turn — קצב הפנייה במצב קל · roll — מהירות ההטיה · bank — ההטיה המרבית · brake — הבלמים
import { FEEL_PLANES9 } from './types_r9_planes.js';
import { FEEL_HELIS9 } from './types_r9_helis.js';
import { FEEL10 } from './types_r10.js';
import { FEEL_ARMY_AIR } from '../army/air_types.js';
export const FEEL = {
  heli_light: { acc: 9.2, brake: 12, yaw: 1.5, resp: 5.6, bank: 1.15 },   // רוח: קל וזריז, מסתובב על המקום
  heli_tour: { acc: 6.6, brake: 8, yaw: 1.02, resp: 3.1, bank: 0.75 },    // תיירות: רך ויציב, בלי טלטולים
  heli_exec: { acc: 11.5, brake: 10, yaw: 0.92, resp: 2.3, bank: 1 },     // מנהלים: כבד וחזק — לוקח רגע להגיב, ואז דוהר
  plane_light: { acc: 5.6, vR: 28, vStall: 23, turn: 0.58, roll: 3, bank: 0.62, brake: 6.5 },   // שחף: איטי וסלחני, ממריא קצר
  plane_twin: { acc: 7.6, vR: 35, vStall: 28, turn: 0.5, roll: 2.3, bank: 0.68, brake: 7 },     // דו־מנועי: יציב, מאיץ חזק
  plane_jet: { acc: 11, vR: 50, vStall: 40, turn: 0.45, roll: 1.9, bank: 0.95, brake: 9.5 },    // סילון: מהיר מאוד, צריך מסלול ופנייה רחבה
  ...FEEL_PLANES9, ...FEEL_HELIS9, ...FEEL10, ...FEEL_ARMY_AIR,
};
export const feelOf = (info) => FEEL[info.id] || (info.air === 'heli' ? FEEL.heli_light : FEEL.plane_light);
