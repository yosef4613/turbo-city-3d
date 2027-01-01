// קנבס עם צילום של הרכב האמיתי (vehicles/photo.js), לכל מסך בטלפון. מה שכבר צולם מצויר מיד; השאר — כשמגיע.
import { h } from '../dom.js';

let photo = null;

/** q: { type, color, custom, view — הזווית (vehicles/photo.js) } → <canvas>; cls — מחלקה נוספת */
export function carShot(U, q, cls = '') {
  const c = h('canvas', { class: 'gr-shot ' + cls, width: 352, height: 212 });
  photo = photo || U.api('vehicles', 'photo') || null;
  if (photo) photo.shot({ type: q.type, color: q.color || '#8a8f96', custom: q.custom || null, view: q.view || undefined }, c).then((ok) => { if (ok) c.classList.add('ready'); });
  return c;
}
/** המסך נסגר: מה שעוד לא צולם — מתבטל */
export function dropShots(U) { if (photo && !(U.hall && U.hall.isOpen) && !(U.tune && U.tune.isOpen)) photo.drop(); }
