// תפריט קנייה של דברים שנשארים אצל יוסף (shared/belongings.js): תיקים — ביד, על הגב או בתא המטען; כלי בית — בבית. משותף לחנויות ברחוב ולקניון.
// קונים פעם אחת; תיק שכבר יש — מחליפים בלי לשלם.
import { belongings, byName } from '../../../shared/belongings.js';
const ART = { case: 'case_', glasses: 'glassset', bread: 'breadbox' }; // סוגי הציור ב-ui/shop/art.js
const CARRY = { hand: 'ביד, ובנסיעה בתא המטען', back: 'על הגב, ובנסיעה בתא המטען', roll: 'נגררת על גלגלים, ובנסיעה בתא המטען' };

/** H: { toast(text), buy(name, price) → true אם שולם, after?() — אחרי שהתיק או השקית ביד }. extra — עוד שורות */
export function keepMenu(H, E, title, { extra = [] } = {}) {
  const held = belongings.held(), bag = E.keep === 'bags', done = () => { if ((bag || belongings.parcel()) && H.after) H.after(); };
  const opts = E.items.map(([label, price]) => {
    const x = byName(label), has = belongings.has(x.id), on = held === x.id;
    const item = { price, art: { kind: ART[x.kind] || x.kind, c: x.color, c2: x.trim }, state: !has ? null : !bag ? 'כבר בבית שלך' : on ? 'אצלך עכשיו' : 'כבר שלך', verb: has && bag && !on ? 'לקחת איתי' : null, note: bag ? CARRY[x.carry] : held && (belongings.at() || {}).at === 'hand' ? 'נשלח ישר לבית שלך' : 'בשקית ביד, ובבית זה יחכה במקום' };
    return { item, stay: !bag, label: !has ? `${label} · ₪${price}` : !bag ? `${label} · כבר בבית` : on ? `${label} · אצלך עכשיו` : `${label} · כבר שלך, לקחת`, run: () => {
      if (has) { if (bag && !on) { belongings.hold(x.id); H.toast(`${label} — אצלך`); done(); } else H.toast(bag ? 'התיק הזה כבר אצלך' : 'זה כבר בבית שלך'); return; }
      if (!H.buy(label, price)) return false;
      belongings.own(x.id); H.toast(!bag ? (belongings.parcel() ? 'בשקית שביד שלך. בבית זה יחכה במקום' : 'נשלח הביתה — תראה אותו שם') : x.carry === 'back' ? 'התרמיל על הגב' : 'התיק ביד שלך'); done();
    } };
  });
  return { title, opts: opts.concat(extra), shop: true, again: () => keepMenu(H, E, title, { extra }) };
}
