// חנות החווה במסך הקנייה הגדול (r7-farm, בקשת הבעלים 24.12: "מסך גדול עם תמונות של כל אופציה"): F בנקודת מכירה.
// זרעים, מכירת תוצרת, הטרקטור והכלים (איפה הם ומה כל אחד עושה), ובחנות החווה גם קניית העסק. המסך — ui/shop, הציורים — ui/shop/art.js.
// הכסף, המלאי והמחירים — רק דרך farm (buySeed, sell, value) ו-economy; כאן רק התפריט. אחרי כל פעולה המסך נבנה מחדש ונשאר פתוח.
import { fmtMoney } from '../ui/dom.js';

// שם היחידה ברבים — כך הוא כתוב על הכרטיס (ולפיו ההסבר ב-say.js)
const MANY = { wheat: 'שקי חיטה', corn: 'ארגזי תירס', sunflower: 'שקי גרעיני חמניות', veg: 'ארגזי ירקות', tomato: 'ארגזי עגבניות', cucumber: 'ארגזי מלפפונים', strawberry: 'סלסלות תותים', pepper: 'ארגזי פלפלים', melon: 'ארגזי מלונים', potato: 'שקי תפוחי אדמה', onion: 'שקי בצל', apple: 'ארגזי תפוחים', egg: 'ביצים טריות', milk: 'כדי חלב', goatmilk: 'כדי חלב עיזים', wool: 'שקי צמר' };
const TOOLS = [['tractor', 'הטרקטור'], ['plow', 'המחרשה'], ['seeder', 'המזרעה'], ['sprayer', 'המרסס'], ['harvester', 'הקוצר']];
const SELL = 'מכירת תוצרת', SEEDS = 'זרעים — מנה אחת לחלקה', BIZ = 'החנות עצמה', KIT = 'הטרקטור והכלים — בחצר, בלי תשלום';

/** o: { ctx, call, api, toast, markets, tractorAt(): {x,z} } */
export function createFarmShop({ ctx, call, api, toast, markets, tractorAt, herdCards = () => [] }) {
  let menu = null, n = 0;
  const bizNow = () => (call('economy', 'businesses') || []).find((b) => b.id === 'farmshop') || null;

  function sellCards(I) {
    const bag = Object.entries(I.bag);
    if (!bag.length) return [{ item: { name: 'תוצרת למכירה', group: SELL, state: 'התיק ריק', verb: 'אין עדיין מה למכור', art: { kind: 'farmsell' } }, run: () => toast('קוצרים בשדה או קוטפים תפוחים, וחוזרים לכאן למכור', 'info') }];
    const out = [];
    if (bag.length > 1) out.push({ item: { name: 'למכור את כל התוצרת', group: SELL, price: bag.reduce((a, [k]) => a + api.value(k), 0), gain: true, verb: 'למכור הכול', art: { kind: 'farmsell' } }, run: () => { let s = 0; for (const [k] of bag) s += api.sell(k, true) || 0; if (s) toast('מכרת תוצרת ב-' + fmtMoney(s), 'ok', 'coin'); } });
    for (const [k, have] of bag) {
      const sum = api.value(k), low = sum < have * api.fullPrice(k);
      out.push({ item: { name: MANY[k], group: SELL, price: sum, gain: true, count: have, verb: 'למכור', note: low ? 'הביקוש ירד, ועם הזמן המחיר חוזר' : `${api.price(k)} ₪ ליחידה`, art: { kind: 'farmgoods', c: k } }, run: () => { const s = api.sell(k, true); if (s) toast('מכרת ב-' + fmtMoney(s), 'ok', 'coin'); } });
    }
    return out;
  }
  const seedCards = (I) => I.crops.map((c) => ({
    item: { name: 'זרעי ' + c.name, group: SEEDS, price: c.seed, count: I.seeds[c.id] || 0, verb: 'לקנות מנה', note: `מוכן אחרי ${c.grow} שנ׳ · ${c.yield} יחידות × ${c.price} ₪`, art: { kind: 'seeds', c: c.id, t: c.name, col: c.color } },
    run: () => { if (api.buySeed(c.id, 1)) toast('קנית זרעי ' + c.name, 'ok'); },
  }));
  function bizCards(market) {
    const b = market === 'A6-MARKET' && bizNow(); if (!b) return [];
    if (b.owned) return [{ item: { name: 'החנות שלך', group: BIZ, state: `בקופה ${fmtMoney(b.till)}`, verb: 'לפרטים', note: '10% יותר על כל מכירה' }, run: () => { call('ui', 'openPhone', 'bizinfo', { id: 'farmshop', title: b.name }); return 'close'; } }];
    return [{ item: { name: 'לקנות את החנות', group: BIZ, price: b.price, verb: 'לקנות את החנות', note: `הכנסה ${fmtMoney(b.income)} לשעה, ו-10% יותר על התוצרת שלך` }, run: () => { if (!b.available) { toast(b.reason || 'עוד לא למכירה', 'warn'); return; } const r = call('economy', 'buy', 'farmshop'); if (r && r.ok) return 'close'; toast((r && r.reason) || 'אי אפשר לקנות עכשיו', 'warn', 'coin'); } }];
  }
  // חיות ועגלה (r8-herd) — herd.js; הצילום של הדגם עצמו — herd_photo.js
  const kitCards = () => TOOLS.map(([kind, name]) => ({
    item: { name, group: KIT, state: 'בחצר', verb: 'לסמן במפה את הטרקטור', art: { kind } },
    run: () => { const p = tractorAt(); if (p) { call('ui', 'setGps', { x: p.x, z: p.z, kind: 'user', label: 'הטרקטור' }); toast('ה-GPS מכוון אל הטרקטור. עולים עליו עם F', 'info', 'nav'); } return 'close'; },
  }));

  function open(market) {
    const m = markets.find((q) => q.id === market); if (!m) return false;
    const I = api.info(), full = Object.keys(I.bag).length > 0;
    const sell = sellCards(I), seeds = seedCards(I);
    const cards = (full ? sell.concat(seeds) : seeds.concat(sell)).concat(herdCards(), bizCards(market), kitCards());
    menu = { id: 'farm-shop:' + ++n, market, cards };
    const opts = cards.map((c, i) => ({ id: i, label: c.item.name, item: c.item })).concat([{ id: -1, label: 'לסגור' }]);
    call('ui', 'choice', menu.id, m.name, opts, { shop: true });
    return true;
  }
  ctx.on('ui:choice', (e) => {
    if (!menu || !e || e.id !== menu.id) return;
    const { market, cards } = menu; menu = null;
    const c = cards[e.choice];
    const r = c && c.run(); if (c && r !== 'close' && r !== 'stay' && !menu) open(market);
  });
  return { open, isOpen: () => !!menu };
}
