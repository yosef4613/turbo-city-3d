// הנחיתה בסרט הפתיחה — קוד טהור (בלי three): המיקום והזווית של המטוס לפי הזמן מהנגיעה, על המסלול האמיתי של העיר.
// קודם הגבהים היו מספרים קבועים ב-film.json (עד y=0.4) והאספלט ב-3.08 — הגלגלים שקעו 2.7 מ' בתוך המסלול.
// tt — שניות יחסית לנגיעה של הגלגלים הראשיים (שלילי: באוויר). גישה ב-3°, הרמת אף (flare), נגיעה ב-tdz, האף יורד לאט, ובלימה.
import { clamp, smooth } from './cine.js';

const D2R = Math.PI / 180;
export const RUNWAY_LIFT = 0.08; // האספלט של המסלול מעל הקרקע (city/areas.js, וכך גם airportLayout: ground + 0.08)
export const TDZ = 300;          // נקודת המגע מתחילת המסלול (כמו runway.tdz)

// המידות של המטוס (props.js): הראשיים 1 מ' מאחורי הראשית, ציר הגלגל בגובה הרדיוס; האף 15.55 מ' לפניה
export const GEAR = { mainZ: 1.0, mainR: 0.57, noseZ: -15.55, noseR: 0.38, halfTrack: 4.4 };

const VAPP = 68, VTD = 63.5, GLIDE = Math.tan(3 * D2R);
const SINK0 = VAPP * GLIDE, SINK1 = 0.6, T_FLARE = 4.6; // שקיעה בגישה וברגע הנגיעה (מ'/שנ'), וכמה זמן נמשך ה-flare
const A_FL = (SINK0 - SINK1) / T_FLARE, H_FL = SINK1 * T_FLARE + 0.5 * A_FL * T_FLARE * T_FLARE;
const DV = (VAPP - VTD) / T_FLARE, X_FL = VTD * T_FLARE + 0.5 * DV * T_FLARE * T_FLARE;
const P_APP = 2.6 * D2R, P_TD = 5.6 * D2R, HOLD = 0.55, NOSE_T = 2.7; // האף: זווית בגישה ובנגיעה, כמה נשאר למעלה, וכמה זמן יורד
const T_BRAKE = 1.1, DEC = 3.1, V_TAXI = 13;

/** המסלול מהנתונים של העולם: {x0, x1, z, w, y, tdz}, או null. ground(x,z) — גובה הקרקע */
export function runwayOf(world, ground) {
  const a = world && (world.areas || []).find((q) => q.kind === 'runway');
  if (!a) return null;
  const X = a.poly.map((p) => p[0]), Z = a.poly.map((p) => p[1]);
  const x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), z = (z0 + z1) / 2;
  const tdz = x0 + TDZ;
  return { x0, x1, z, w: z1 - z0, tdz, y: ground(tdz, z) + RUNWAY_LIFT };
}

/** איפה הגלגלים הראשיים ברגע tt: {x, y (תחתית הצמיגים), z, h (מעל האספלט), v, pitch, air} */
export function wheelsAt(rw, tt) {
  let x, h = 0, v, pitch;
  if (tt < 0) {
    const t = -tt, f = Math.min(t, T_FLARE), g = Math.max(0, t - T_FLARE);
    x = rw.tdz - (VTD * f + 0.5 * DV * f * f) - VAPP * g;
    h = SINK1 * f + 0.5 * A_FL * f * f + SINK0 * g;
    v = VTD + DV * f;
    pitch = P_TD + (P_APP - P_TD) * smooth(f / T_FLARE);
  } else {
    const b = Math.max(0, tt - T_BRAKE), tb = Math.min(b, (VTD - V_TAXI) / DEC);
    v = VTD - DEC * tb;
    x = rw.tdz + VTD * Math.min(tt, T_BRAKE) + VTD * tb - 0.5 * DEC * tb * tb + V_TAXI * (b - tb);
    pitch = P_TD * (1 - smooth(clamp((tt - HOLD) / NOSE_T, 0, 1)));
  }
  return { x, y: rw.y + h, z: rw.z, h, v, pitch, air: tt < 0 };
}

/** תנוחת המודל: הראשית שלו, כך שתחתית הצמיגים הראשיים בדיוק ב-wheelsAt (הסיבוב סביבם). טסים מזרחה */
export function planePose(rw, tt) {
  const w = wheelsAt(rw, tt), s = Math.sin(w.pitch), c = Math.cos(w.pitch);
  // ציר הגלגל במודל: (0, R, mainZ). אחרי הרמת אף ב-pitch: גובה R·c − mainZ·s, ואחורה mainZ·c + R·s
  const y = w.y + GEAR.mainR - (GEAR.mainR * c - GEAR.mainZ * s);
  const x = w.x + (GEAR.mainZ * c + GEAR.mainR * s);
  return { x, y, z: w.z, heading: Math.PI / 2, pitch: w.pitch, wheels: w, noseH: y + GEAR.noseR * c - GEAR.noseZ * s - GEAR.noseR - rw.y };
}
export const FLARE = { h: H_FL, x: X_FL, t: T_FLARE };
