// מצב הגובה המשותף (r5-fly): השחקן בכלי טיס — כמה הוא גבוה ומהיר, ואיפה הוא עומד לרדת. מתעדכן פעם בצעד מ-vehicles/air,
// וכל מערכת קוראת ממנו ישר (בלי api ובלי הקצאות). ברחוב, ברכב וברגל on=false וכל הערכים 0 — שום מערכת לא משנה התנהגות.
//   on    — השחקן יושב בכלי טיס · alt — מטרים מעל הרחוב/המים · agl — מעל המשטח (גם גג) · speed — מ"ש אופקי · vs — אנכי
//   k     — 0 ברחוב … 1 מ-ALT1 ומעלה (מדורג וחלק) · street — האם הרחוב "חי" (הולכי רגל): כבה מעל 75 מ', נדלק מתחת ל-60
//   fast  — חולפים מהר מעל המקום: לא בונים ולא מולידים כאן כלום, ממילא עוברים אותו
//   tx,tz — הנקודה שאליה מגיעים אם יורדים עכשיו (לבנייה מראש של פרטי הרחוב לפני הנחיתה)
const ALT0 = 12, ALT1 = 70;
export const flightView = { on: false, sky: false, alt: 0, agl: 0, speed: 0, vs: 0, k: 0, street: true, fast: false, tx: 0, tz: 0 };

/** v — רשומת הרכב של vehicles (p, vel, A) או null כשהשחקן לא בכלי טיס; ground — גובה הקרקע או המים מתחתיו */
export function setFlightView(v, ground = 0) {
  const F = flightView;
  if (!v) {
    if (F.on) { F.on = false; F.alt = F.agl = F.speed = F.vs = F.k = 0; F.street = true; F.fast = false; }
    return;
  }
  if (!Number.isFinite(ground)) ground = 0;
  F.on = true; F.sky = false;
  put(F, v.p.x, v.p.y, v.p.z, v.vel.x, v.vel.y, v.vel.z, v.A.agl, ground);
}
/** r9-sky: במצנח, בסל של כדור פורח או בספינת האוויר — בלי כלי רכב. o: {x, y, z, vx, vy, vz, agl}, או null */
export function setSkyView(o, ground = 0) {
  const F = flightView;
  if (!o) { if (F.sky) { F.sky = false; setFlightView(null); } return; }
  F.on = F.sky = true; put(F, o.x, o.y, o.z, o.vx || 0, o.vy || 0, o.vz || 0, o.agl, Number.isFinite(ground) ? ground : 0);
}
function put(F, x, y, z, vx, vy, vz, agl, ground) {
  F.alt = Math.max(0, y - ground); F.agl = agl; F.vs = vy;
  F.speed = Math.sqrt(vx * vx + vz * vz);
  const t = F.alt <= ALT0 ? 0 : F.alt >= ALT1 ? 1 : (F.alt - ALT0) / (ALT1 - ALT0);
  F.k = t * t * (3 - 2 * t);
  F.street = F.street ? F.alt < 75 : F.alt < 60;
  F.fast = F.alt > ALT0 && F.speed > (F.fast ? 20 : 26);
  // זמן הירידה (8 מ"ש, הקצב של שני הכלים), ובו מאטים בערך לחצי — עד 5 שנ' קדימה
  const T = Math.min(5, F.alt / 8) * 0.5;
  F.tx = x + vx * T; F.tz = z + vz * T;
}
