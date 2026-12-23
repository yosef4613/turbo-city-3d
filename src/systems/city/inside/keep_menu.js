// תפריט קנייה של דברים שנשארים אצל יוסף (shared/belongings.js): תיקים — ביד, על הגב או בתא המטען; כלי בית — בבית. משותף לחנויות ברחוב ולקניון.
// קונים פעם אחת; תיק שכבר יש — מחליפים בלי לשלם.
import { belongings, byName } from '../../../shared/belongings.js';

/** H: { open(menu), toast(text), buy(name, price) → true אם שולם, after?() — אחרי שהתיק ביד }. extra — עוד שורות */
export function keepMenu(H, E, title, { page = 0, size = 7, extra = [] } = {}) {
  const n = Math.ceil(E.items.length / size), held = belongings.held(), bag = E.keep === 'bags', done = () => { if ((bag || belongings.parcel()) && H.after) H.after(); };
  const opts = E.items.slice(page * size, page * size + size).map(([label, price]) => {
    const x = byName(label), has = belongings.has(x.id), on = held === x.id;
    return { label: !has ? `${label} · ₪${price}` : !bag ? `${label} · כבר בבית` : on ? `${label} · אצלך עכשיו` : `${label} · כבר שלך, לקחת`, run: () => {
      if (has) { if (bag && !on) { belongings.hold(x.id); H.toast(`${label} — אצלך`); done(); } else H.toast(bag ? 'התיק הזה כבר אצלך' : 'זה כבר בבית שלך'); return; }
      if (!H.buy(label, price)) return;
      belongings.own(x.id); H.toast(!bag ? (belongings.parcel() ? 'בשקית שביד שלך. בבית זה יחכה במקום' : 'נשלח הביתה — תראה אותו שם') : x.carry === 'back' ? 'התרמיל על הגב' : 'התיק ביד שלך'); done();
    } };
  });
  if (n > 1) opts.push({ label: 'עוד…', run: () => H.open(keepMenu(H, E, title, { page: (page + 1) % n, size, extra })) });
  return { title, opts: opts.concat(extra) };
}
