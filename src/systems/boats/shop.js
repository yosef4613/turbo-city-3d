// חנות הסירות במסך הגדול של הרכבים (ui/shop/carhall.js — אותו מסך של סוכנות הרכב): כל הדגמים בצילום של הסירה עצמה, סינון לפי
// סוג, הצבעים של כל דגם, ולידם לנסות בים או לראות את הסירה במזח (אפליקציית "המעגן שלי", עם המצלמה סביבה).
// הכללים, המחירים והכסף — index.js / state.js.
//   open(modelId?) — כל הדגמים, או כולם כשהדגם הזה מסומן · warm() — כשעולים על המזח: מכין את הצילום ברקע
import { MODELS, MOD, TYPES, STRIPES, HULLS, EXTRA_NAMES, statsOf, colorName } from './catalog.js';

const names = { ...EXTRA_NAMES, ...Object.fromEntries([...STRIPES, ...HULLS]) };
const nameOf = (c) => names[c] || (colorName(c) === 'צבע המפעל' ? '' : colorName(c));
const colorsOf = (lv) => (nameOf(lv[1]) ? `${nameOf(lv[0]) || 'צבע המפעל'} עם פס ${nameOf(lv[1])}` : nameOf(lv[0]) || 'צבע המפעל');
const ONE = { fishing: 'סירת דיג', jet: 'אופנוע ים', motor: 'סירת מנוע', sail: 'מפרשית', yacht: 'יאכטה' };
const CATS = TYPES.map(([id, name]) => [id, name, ONE[id]]);
const FAST = Math.max(...MODELS.map((m) => statsOf(m).kmh)), LONG = Math.max(...MODELS.map((m) => m.len)), MANY = Math.max(...MODELS.map((m) => m.seats));

/** H: { call, toast, can(id), buy(id, liv), tryBoat(id, lv), owned() → [{model}], look(id), mine() } */
export function createBoatShop(ctx, H) {
  // אין מקום פנוי במעגן — אומרים את זה כבר על הכרטיס (שחסר כסף — המסך אומר לבד)
  const full = (m) => { const r = H.can(m.id); return r && !r.ok && (H.call('economy', 'money') || 0) >= m.price ? r.reason : null; };
  function items() {
    const mine = H.owned(), book = (H.call('missions', 'license') || {}), need = H.call('fishing', 'licence', 'BOAT-B') === 'can' && !(book.owned && book.owned('LIC-10')); // בלי רישיון: רואים את זה לפני שמשלמים, לא אחרי
    return MODELS.map((m) => {
      const s = statsOf(m, { fishing: m.fish0 });
      return {
        id: m.id, type: m.vtype, name: m.name, desc: m.he + '. ' + m.engine, price: m.price, cat: m.type, reason: full(m), lockWord: 'אין מקום במעגן', have: mine.filter((b) => b.model === m.id).length,
        looks: m.liv.map((lv) => ({ name: colorsOf(lv), color: lv[0], c2: lv[1], lv, custom: { stripe: lv[1], up: { fishing: m.fish0 || 0 } } })), color: m.liv[0][0], custom: { stripe: m.liv[0][1], up: { fishing: m.fish0 || 0 } },
        rows: [{ name: 'מהירות', v: (s.kmh / FAST) * 100, text: s.kmh + ' קמ״ש' }, { name: 'אורך', v: (m.len / LONG) * 100, text: m.len + ' מ׳' }, { name: 'מקומות', v: (m.seats / MANY) * 100, text: String(m.seats) }], need: need ? 'כדי לשוט צריך רישיון סירה. מבחן קצר, במזח הרביעי, ₪120' : null,
      };
    });
  }
  function open(id) {
    const first = MOD[id];
    return H.call('ui', 'carHall', {
      place: 'המרינה', title: 'חנות הסירות', noun: 'סירה', nounF: true, wait: 'מביאים את הסירה…', cats: CATS, items, pick: first ? id : null,
      buy: (v, l) => { const r = H.buy(v.id, l ? MOD[v.id].liv.indexOf(l.lv) : 0); if (r.ok) H.toast(`קנית את "${v.name}". היא מגיעה עכשיו מהים למקום ${r.berth}`, 'ok', 4500); return r; },
      onBuy: () => true,
      more: [
        { key: 'KeyT', cap: 'T', label: 'לנסות בים, חינם', run: (v, l) => { const r = H.tryBoat(v.id, l ? l.lv : null); return r.ok ? true : r; } },
        { key: 'KeyV', cap: 'V', label: 'לראות במזח', after: (v) => H.look(v.id), run: () => true },
        { key: 'KeyM', cap: 'M', label: 'הסירות שלי', on: () => H.owned().length > 0, after: () => H.mine(), run: () => true },
      ],
    }) === true;
  }
  return { open, warm: () => H.call('ui', 'carHallWarm') };
}
