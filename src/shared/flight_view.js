// מצב הגובה המשותף (r5-fly): השחקן בכלי טיס — כמה הוא גבוה ומהיר, ואיפה הוא עומד לרדת. מתעדכן פעם בצעד מ-vehicles/air,
// וכל מערכת קוראת ממנו ישר (בלי api ובלי הקצאות). ברחוב, ברכב וברגל on=false וכל הערכים 0 — שום מערכת לא משנה התנהגות.
//   on    — השחקן יושב בכלי טיס · alt — מטרים מעל הרחוב/המים · agl — מעל המשטח (גם גג) · speed — מ"ש אופקי · vs — אנכי
//   k     — 0 ברחוב … 1 מ-ALT1 ומעלה (מדורג וחלק) · street — האם הרחוב "חי" (הולכי רגל): כבה מעל 75 מ', נדלק מתחת ל-60
//   fast  — חולפים מהר מעל המקום: לא בונים ולא מולידים כאן כלום, ממילא עוברים אותו
//   tx,tz — הנקודה שאליה מגיעים אם יורדים עכשיו (לבנייה מראש של פרטי הרחוב לפני הנחיתה)
const ALT0 = 12, ALT1 = 70;
export const flightView = { on: false, alt: 0, agl: 0, speed: 0, vs: 0, k: 0, street: true, fast: false, tx: 0, tz: 0 };

/** v — רשומת הרכב של vehicles (p, vel, A) או null כשהשחקן לא בכלי טיס; ground — גובה הקרקע או המים מתחתיו */
export function setFlightView(v, ground = 0) {
  const F = flightView;
  if (!v) {
    if (F.on) { F.on = false; F.alt = F.agl = F.speed = F.vs = F.k = 0; F.street = true; F.fast = false; }
    return;
  }
  if (!Number.isFinite(ground)) ground = 0;
  F.on = true;
  F.alt = Math.max(0, v.p.y - ground); F.agl = v.A.agl; F.vs = v.vel.y;
  F.speed = Math.sqrt(v.vel.x * v.vel.x + v.vel.z * v.vel.z);
  const t = F.alt <= ALT0 ? 0 : F.alt >= ALT1 ? 1 : (F.alt - ALT0) / (ALT1 - ALT0);
  F.k = t * t * (3 - 2 * t);
  F.street = F.street ? F.alt < 75 : F.alt < 60;
  F.fast = F.alt > ALT0 && F.speed > (F.fast ? 20 : 26);
  // זמן הירידה (8 מ"ש, הקצב של שני הכלים), ובו מאטים בערך לחצי — עד 5 שנ' קדימה
  const T = Math.min(5, F.alt / 8) * 0.5;
  F.tx = v.p.x + v.vel.x * T; F.tz = v.p.z + v.vel.z * T;
}
