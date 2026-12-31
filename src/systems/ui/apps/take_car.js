// רכב ששלך, מכל מסך (הטלפון, המוסך, "הדברים שלי", מסך הרכבים, מקש T): אותה הודעה ואותן תקלות בכל מקום.
import { fmtMoney } from '../dom.js';

const carName = (U, id) => { const v = (U.api('economy', 'ownedVehicles') || []).find((q) => q.id === id); return v ? v.name : 'הרכב'; };

/** r9-mygarage: הרכב מגיע אל השחקן (economy/summon.js). בלי id — המועדף או האחרון. done() — הוזמן. מחזיר true כשהוא בדרך */
export function callCar(U, id = null, { done = null } = {}) {
  const which = id || U.api('economy', 'favoriteCar'), q = U.api('economy', 'callCar', which);
  if (!q || !q.ok) { U.toast((q && q.reason) || 'אי אפשר להזמין רכב עכשיו', { kind: 'warn', icon: 'car' }); return false; }
  U.toast(q.near ? carName(U, which) + ' ממש לידך' : carName(U, which) + ' בדרך אליך', { kind: 'ok', icon: 'car', ms: 2200 });
  if (done) done(null);
  return true;
}

/** להוציא רכב: ליד המוסך או ליד הרכב — נכנסים אליו; רחוק — הוא מגיע אליך. done() — יצא או הוזמן · stay() — נשארנו ברשימה */
export function takeCar(U, id, { before = null, done = null, stay = null } = {}) {
  const eco = (fn, ...a) => U.api('economy', fn, ...a), T = eco('takeInfo', id) || {};
  if (T.garage) { if (before) before(); return callCar(U, id, { done }); }
  if (T.reason) { U.toast(T.reason, { kind: 'warn', icon: 'car' }); return false; }
  if (before) before();
  const vid = eco('takeVehicle', id, { enter: true });
  if (vid) { U.toast(T.broken ? 'הרכב נגרר ותוקן · ' + fmtMoney(T.fee) + ' — נסיעה טובה' : T.far ? 'הביאו את הרכב למוסך — נסיעה טובה' : 'הרכב שלך יצא מהמוסך — נסיעה טובה', { kind: 'ok', icon: 'key' }); if (done) done(vid); return true; }
  U.toast('אין מקום להוציא את הרכב כרגע', { kind: 'warn' }); if (stay) stay();
  return false;
}
