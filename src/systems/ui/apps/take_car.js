// להוציא רכב ששלך (המוסך, "הדברים שלי", מסך הרכבים): אותה הודעה ואותן תקלות בכל מקום.
import { fmtMoney } from '../dom.js';

/** U — של ה-ui. done() — הרכב יצא ואתה בפנים · stay() — נשארנו ברשימה. מחזיר true כשיצא */
export function takeCar(U, id, { before = null, done = null, stay = null } = {}) {
  const eco = (fn, ...a) => U.api('economy', fn, ...a), T = eco('takeInfo', id) || {};
  if (T.reason) {
    if (!T.garage) { U.toast(T.reason, { kind: 'warn', icon: 'car' }); return false; }
    const p = U.poi && U.poi('garage_turbo'); // רחוק מהמוסך: הרכב לא קופץ אליך — ה-GPS מוביל אליו
    if (p) U.setGps({ x: p.x, z: p.z }, { user: true, label: 'המוסך של טורבו' });
    U.toast(T.reason + ' · ה-GPS מכוון לשם', { kind: 'info', icon: 'nav' });
    return false;
  }
  if (before) before();
  const vid = eco('takeVehicle', id, { enter: true });
  if (vid) { U.toast(T.broken ? 'הרכב נגרר ותוקן · ' + fmtMoney(T.fee) + ' — נסיעה טובה' : T.far ? 'הביאו את הרכב למוסך — נסיעה טובה' : 'הרכב שלך יצא מהמוסך — נסיעה טובה', { kind: 'ok', icon: 'key' }); if (done) done(vid); return true; }
  U.toast('אין מקום להוציא את הרכב כרגע', { kind: 'warn' }); if (stay) stay();
  return false;
}
