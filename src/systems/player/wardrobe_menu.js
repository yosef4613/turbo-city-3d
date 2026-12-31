// תפריטי הלבוש: בחנות (לקנות וללבוש מיד) ובארון של הבית (להחליף). המקום שפותח את התפריט מצייר אותו אצלו — כאן רק מה כתוב ומה קורה.
// H: { W — player.wardrobe, buy(name, price) → true אם שולם, toast, after(item, done) — אחרי שלבשו }. תפריט: { title, opts: [{ label, item, run }] }
import { SLOTS, OPTIONAL, BY_ID } from './wardrobe.js';

function slotOpts(H, shop, slot) {
  const opts = [];
  for (const x of H.W.items(shop, slot).sort((a, b) => a.owned - b.owned)) {
    const label = x.worn ? `${x.name} · ${x.slot === 'brim' ? 'כך היא עכשיו' : 'עליך עכשיו'}` : x.owned ? `${x.name} · כבר שלך, ללבוש` : `${x.name} · ₪${x.price}`;
    const now = x.worn ? (x.slot === 'brim' ? 'כך היא עכשיו' : 'עליך עכשיו') : x.owned ? 'כבר שלך' : null;
    const item = { name: x.name, price: x.price, state: now, verb: x.worn ? null : x.owned ? 'ללבוש' : /^(hair|beard|brim)$/.test(x.slot) ? 'לבחור' : 'לקנות וללבוש', art: artOf(x), wear: x.id, group: SLOTS[slot], note: !/^(hair|beard|brim)$/.test(x.slot) ? 'נכנס גם לארון שבבית' : '' };
    opts.push({ label, item, run: () => {
      if (x.worn && x.slot !== 'hair' && x.slot !== 'beard') { H.toast(x.slot === 'brim' ? 'כך היא כבר מעוצבת' : 'זה כבר עליך'); return false; }
      if (!x.owned && !H.buy(x.name, x.price)) return false; // לא קרה כלום — מסך הקנייה נשאר פתוח
      H.W.own(x.id); const p = H.W.wear(x.id); if (H.after) H.after(x, p);
    } });
  }
  return opts;
}

// הציור של הפריט במסך הקנייה (ui/shop/art.js), בצבע האמיתי שלו
const HAIR = { short: 'hairShort', slick: 'hairCrop', side: 'hairSide', curly: 'hairCurly' };
export function artOf(x) {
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
  for (const s of slots) opts.push(...slotOpts(H, shop, s));
  return { title, opts: opts.concat(extra), shop: true };
}
/** הארון בבית — לוח אחד עם כל מה שיש לו: המערכות (SETS) ו"הבגדים שקניתי", ואז כל פריט לפי סוג. הלוח נשאר פתוח אחרי כל החלפה (again), ויוסף נראה לידו */
export function closetMenu(H, more = () => []) {
  const cur = H.W.outfit(), opts = [], NOW = 'עליך עכשיו', worn = H.W.worn();
  const add = (label, item, on, run) => opts.push({ label: label + (on ? ' · ' + NOW : ''), item: { name: label, verb: on ? null : 'ללבוש', state: on ? NOW : null, ...item }, run: () => { if (on) H.toast('זה כבר עליך'); else run(); } });
  for (const o of H.W.outfits()) {
    const c = (id, k) => { const L = (BY_ID.get(id) || {}).look; return L && L.outfit ? L.outfit[k] : undefined; }, over = o.over && BY_ID.get(o.over), oa = over && artOf(over);
    add(o.name, { group: 'מערכות מוכנות', art: { kind: 'outfit', c: c(o.shirt, 'shirt') || '#f3f1ec', c2: c(o.trousers, 'trousers') || '#1c1f26', over: oa && oa.kind, c3: oa && oa.c } }, o.id === cur, () => { H.W.setOutfit(o.id); H.after({ slot: 'set', name: o.name }, H.W.done()); });
  }
  for (const slot of Object.keys(SLOTS)) {
    if (slot === 'hair' || slot === 'beard') continue; // אצל הספר
    const own = H.W.items(null, slot).filter((x) => x.owned), L = own.filter((x) => x.worn || !own.some((y) => y !== x && y.name === x.name && (y.worn || own.indexOf(y) < own.indexOf(x)))); if (!L.length) continue; // אותו שם פעמיים (מהמערכות ומהחנות) — כרטיס אחד
    for (const x of L) add(x.name, { group: SLOTS[slot], art: artOf(x) }, x.worn, () => { const p = H.W.wear(x.id); H.after(x, p); });
    if (OPTIONAL[slot] && worn[slot]) add(OPTIONAL[slot], { group: SLOTS[slot], art: { kind: 'hanger' }, verb: 'להוריד' }, false, () => { const p = H.W.takeOff(slot); H.after({ slot, name: OPTIONAL[slot] }, p); });
  }
  return { title: 'מה לובשים היום?', opts: opts.concat(more()) };
}
