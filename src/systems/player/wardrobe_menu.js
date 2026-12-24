// תפריטי הלבוש: בחנות (לקנות וללבוש מיד) ובארון של הבית (להחליף). המקום שפותח את התפריט מצייר אותו אצלו — כאן רק מה כתוב ומה קורה.
// H: { W — player.wardrobe, open(m) — פותח תפריט { title, opts: [{label, run}] }, buy(name, price) → true אם שולם, toast, after(item) — אחרי שלבשו }
import { SLOTS, OPTIONAL, BY_ID } from './wardrobe.js';
const PAGE = 6;

function slotMenu(H, shop, slot, title, page = 0, back = null, size = PAGE) {
  const list = H.W.items(shop, slot).filter((x) => (shop ? true : x.owned)).sort((a, b) => (shop ? a.owned - b.owned : 0)), n = Math.max(1, Math.ceil(list.length / size)), opts = [];
  for (const x of list.slice(page * size, page * size + size)) {
    const label = x.worn ? `${x.name} · ${x.slot === 'brim' ? 'כך היא עכשיו' : 'עליך עכשיו'}` : x.owned ? `${x.name} · כבר שלך, ללבוש` : `${x.name} · ₪${x.price}`;
    const now = x.worn ? (x.slot === 'brim' ? 'כך היא עכשיו' : 'עליך עכשיו') : x.owned ? 'כבר שלך' : null;
    const item = { name: x.name, price: x.price, state: now, verb: x.worn ? null : x.owned ? 'ללבוש' : /^(hair|beard|brim)$/.test(x.slot) ? 'לבחור' : 'לקנות וללבוש', art: artOf(x), group: SLOTS[slot], note: shop && !/^(hair|beard|brim)$/.test(x.slot) ? 'נכנס גם לארון שבבית' : '' };
    opts.push({ label, item, run: () => {
      if (x.worn && x.slot !== 'hair' && x.slot !== 'beard') { H.toast(x.slot === 'brim' ? 'כך היא כבר מעוצבת' : 'זה כבר עליך'); return false; }
      if (!x.owned && !H.buy(x.name, x.price)) return false; // לא קרה כלום — מסך הקנייה נשאר פתוח
      H.W.own(x.id); const p = H.W.wear(x.id); if (H.after) H.after(x, p);
    } });
  }
  if (!shop && OPTIONAL[slot] && H.W.worn()[slot]) opts.push({ label: OPTIONAL[slot], run: () => { const p = H.W.takeOff(slot); if (H.after) H.after({ slot, name: OPTIONAL[slot] }, p); } });
  if (n > 1) opts.push({ label: `עוד… (${page + 1}/${n})`, run: () => H.open(slotMenu(H, shop, slot, title, (page + 1) % n, back)) });
  if (back) opts.push({ label: 'חזרה', run: () => H.open(back()) });
  return { title: `${title} · ${SLOTS[slot]}`, opts };
}

// הציור של הפריט במסך הקנייה (ui/shop/art.js), בצבע האמיתי שלו
const HAIR = { short: 'hairShort', slick: 'hairCrop', side: 'hairSide', curly: 'hairCurly' };
function artOf(x) {
  const L = (BY_ID.get(x.id) || {}).look || {}, o = L.outfit || {};
  if (x.slot === 'shirt') return { kind: 'shirt', c: o.shirt };
  if (x.slot === 'over') return { kind: { suit: 'jacket', vest: 'vest', shirt_sweater: 'sweater' }[o.top] || 'coat', c: o.main };
  if (x.slot === 'trousers') return { kind: 'trousers', c: o.trousers };
  if (x.slot === 'neck') return { kind: L.acc === 'scarf' ? 'scarf' : 'tie', c: o.trim };
  if (x.slot === 'hat') return L.acc === 'cap' ? { kind: 'cap', c: o.cap, logo: x.id === 'cap-turbo' ? 1 : 0 } : { kind: 'hat', c: o.hat, wide: o.hatWide ? 1 : 0, round: o.hatRound ? 1 : 0 };
  if (x.slot === 'kippah') return { kind: 'kippah', c: o.kippah, big: o.kippahSize ? 1 : 0 };
  if (x.slot === 'shoes') return x.id === 'boots' ? { kind: 'boots', c: o.shoes } : o.sneakers ? { kind: 'sneaker', c: o.shoes, sole: o.sole || '#c9ced2' } : { kind: 'shoe', c: o.shoes };
  if (x.slot === 'glasses') return { kind: 'glasses', c: L.glasses.color, round: L.glasses.style === 'round' ? 1 : 0 };
  if (x.slot === 'hair') return { kind: HAIR[L.hair.style] || 'hairShort' };
  if (x.slot === 'beard') return { kind: L.beard.style === 'full' ? 'beardFull' : 'beardShort' };
  return { kind: 'brim', b: { down: -1, up: 1 }[o.hatBrim] || 0 };
}
/** החנות: כל הפריטים במסך אחד, לפי סוגים. extra — עוד שורות (מה שהחנות מוכרת חוץ מבגדים) */
export function wearShopMenu(H, shop, title, extra = []) {
  const slots = [...new Set(H.W.items(shop).map((x) => x.slot))], opts = [];
  for (const s of slots) for (const o of slotMenu(H, shop, s, title, 0, null, 99).opts) opts.push(o);
  return { title, opts: opts.concat(extra), shop: true };
}
/** הארון בבית: רק מה שיש לו. קודם המערכות (SETS, באותו סדר כמו בארון הקודם) ו"הבגדים שקניתי", ואז פריט־פריט */
export function closetMenu(H) {
  const cur = H.W.outfit(), opts = H.W.outfits().map((o) => ({ label: o.name + (o.id === cur ? ' ✓' : ''), run: () => { H.W.setOutfit(o.id); if (H.after) H.after({ slot: 'set', name: o.name }, H.W.done()); } }));
  opts.push({ label: 'לבחור פריט־פריט', run: () => H.open(closetItems(H)) });
  return { title: 'מה לובשים היום?', opts };
}
function closetItems(H) {
  const slots = [...new Set(H.W.items().filter((x) => x.owned && x.slot !== 'hair' && x.slot !== 'beard').map((x) => x.slot))];
  return { title: 'הארון שלך', opts: slots.map((s) => ({ label: SLOTS[s], run: () => H.open(slotMenu(H, null, s, 'הארון שלך', 0, () => closetItems(H))) })) };
}
