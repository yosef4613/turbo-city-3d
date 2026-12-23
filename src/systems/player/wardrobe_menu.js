// תפריטי הלבוש: בחנות (לקנות וללבוש מיד) ובארון של הבית (להחליף). המקום שפותח את התפריט מצייר אותו אצלו — כאן רק מה כתוב ומה קורה.
// H: { W — player.wardrobe, open(m) — פותח תפריט { title, opts: [{label, run}] }, buy(name, price) → true אם שולם, toast, after(item) — אחרי שלבשו }
import { SLOTS, OPTIONAL } from './wardrobe.js';
const PAGE = 6;

function slotMenu(H, shop, slot, title, page = 0, back = null) {
  const list = H.W.items(shop, slot).filter((x) => (shop ? true : x.owned)).sort((a, b) => (shop ? a.owned - b.owned : 0)), n = Math.max(1, Math.ceil(list.length / PAGE)), opts = [];
  for (const x of list.slice(page * PAGE, page * PAGE + PAGE)) {
    const label = x.worn ? `${x.name} · ${x.slot === 'brim' ? 'כך היא עכשיו' : 'עליך עכשיו'}` : x.owned ? `${x.name} · כבר שלך, ללבוש` : `${x.name} · ₪${x.price}`;
    opts.push({ label, run: () => {
      if (x.worn && x.slot !== 'hair' && x.slot !== 'beard') { H.toast(x.slot === 'brim' ? 'כך היא כבר מעוצבת' : 'זה כבר עליך'); return; }
      if (!x.owned && !H.buy(x.name, x.price)) return;
      H.W.own(x.id); const p = H.W.wear(x.id); if (H.after) H.after(x, p);
    } });
  }
  if (!shop && OPTIONAL[slot] && H.W.worn()[slot]) opts.push({ label: OPTIONAL[slot], run: () => { const p = H.W.takeOff(slot); if (H.after) H.after({ slot, name: OPTIONAL[slot] }, p); } });
  if (n > 1) opts.push({ label: `עוד… (${page + 1}/${n})`, run: () => H.open(slotMenu(H, shop, slot, title, (page + 1) % n, back)) });
  if (back) opts.push({ label: 'חזרה', run: () => H.open(back()) });
  return { title: `${title} · ${SLOTS[slot]}`, opts };
}

/** החנות: קטגוריות (או ישר לפריטים אם יש קטגוריה אחת). extra — עוד שורות (מה שהחנות מוכרת חוץ מבגדים) */
export function wearShopMenu(H, shop, title, extra = []) {
  const slots = [...new Set(H.W.items(shop).map((x) => x.slot))], me = () => wearShopMenu(H, shop, title, extra);
  if (slots.length === 1 && !extra.length) return slotMenu(H, shop, slots[0], title);
  return { title, opts: slots.map((s) => ({ label: SLOTS[s], run: () => H.open(slotMenu(H, shop, s, title, 0, me)) })).concat(extra) };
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
