// בית הכנסת מבפנים — מהמרחב המקומי (plan.js) לעולם. סיבוב של חצי סיבוב סביב ציר הבניין: v = ‎-x, s = S0 - z (הדלת בדרום,
// ארון הקודש בקיר הצפוני), y = הפודיום.
import { SYN, F, toWorld as synWorld, headingOf } from '../layout.js';

export const S0 = 35.2;                                   // s של קיר הכניסה מבפנים
export const YAW = SYN.ang + Math.PI;                     // סיבוב הקבוצה בעולם
export const FLOOR = F + 0.02;
export const toWorld = (x, z) => synWorld(-x, S0 - z);     // [x, z] בעולם
export const heading = (yaw) => headingOf(-Math.sin(yaw), Math.cos(yaw)); // כיוון מקומי → עולם

