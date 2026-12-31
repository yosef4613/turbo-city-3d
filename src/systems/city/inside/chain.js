// פנים — קניית העסק מתוך סניף: "הסניף הזה" או "כל הרשת", והניהול של מה שכבר שלך. משותף לחנויות הרחוב (index.js) ולקניון (mall/index.js).
// הבעלים, 30.12: "אני באחד הסניפים ולא רואה דרך לקנות את העסק" · "עם אופציה לקנות סניף מסוים או את כל הרשת".
// הכסף, המחירים ומספר הסניפים — רק מהכלכלה (economy.branchDeal / buy / own).
//   H: { call, toast, open(menu), again() — מה שמתחדש אחרי שינוי, bought?(b), sold?(b, all), restock?: {label, run} }
const N = (n) => '₪' + Math.round(n || 0).toLocaleString('en-US');
const color = (b) => (b.colors && b.colors.deep) || '#2c7a55';

/** השורה בתפריט הקנייה של החנות — בראש המסך (lead) */
export function chainRow(b, mine, run) {
  if (!b) return [];
  const item = { group: 'העסק עצמו', lead: true, art: { kind: b.total > 1 ? 'chain' : 'store', c: color(b) } };
  if (mine) return [{ item: { ...item, note: b.till > 0 ? `בקופה ${N(b.till)}` : '' }, label: 'העסק שלך — לנהל', run }];
  return [{ item: { ...item, name: 'לקנות את העסק', note: b.total > 1 ? (b.have ? `יש לך ${b.have} מתוך ${b.total} סניפים` : `הסניף הזה, או כל הרשת — ${b.total} סניפים`) : `מכניס ${N(b.unit)} לשעה` }, label: 'לקנות את העסק', run }];
}
/** ההנחיה ליד הלוח שבחנות */
export const standSub = (H, b, bid) => { const one = H.call('economy', 'branchDeal', b.id, bid), all = b.total > 1 && H.call('economy', 'branchDeal', b.id, 'all'); return one ? `הסניף ${N(one.price)}${all && all.n > 1 ? ` · ${b.have ? 'כל מה שנשאר' : 'כל הרשת'} ${N(all.price)}` : ''}` : ''; };

function pay(H, b, what, D) {
  const r = H.call('economy', 'buy', b.id, what) || {};
  if (!r.ok) { H.toast(r.reason || 'אין מספיק כסף', 'coin'); return; }
  H.toast(D.full ? `מזל טוב! כל הרשת של ${b.name} — שלך` : D.n > 1 ? `מזל טוב! ${D.n} סניפים של ${b.name} — שלך` : `מזל טוב! ${b.name} — ${b.total > 1 ? 'הסניף הזה ' : ''}שלך`, 'shop', 4600);
  if (H.bought) H.bought(b);
}
/** קנייה: סניף, רשת, או מה שנשאר. קנייה יקרה — עם אישור */
export function buyMenu(H, b, bid) {
  const E = (what) => H.call('economy', 'branchDeal', b.id, what), one = E(bid), all = b.total > 1 ? E('all') : null, opts = [];
  const locked = (D) => (D.reason && !/כסף/.test(D.reason) ? { state: D.reason, verb: 'עוד לא נפתח' } : {}); // פרק מאוחר יותר
  const add = (what, D, name, facts, art, say) => opts.push({
    item: { name, price: D.price, ask: D.confirm ? false : undefined, /* יש מסך אישור משלו */ facts, ...locked(D), art: { kind: art, c: color(b) }, say }, label: `${name} · ${N(D.price)}`,
    run: () => {
      if (D.reason) { H.toast(D.reason, 'coin'); return; }
      if (!D.confirm) { pay(H, b, what, D); return; }
      H.open({ shop: true, title: D.n > 1 ? `לקנות ${D.n} סניפים של ${b.name}?` : `לקנות את ${b.name}?`, opts: [
        { item: { name: 'כן, לקנות', price: D.price, ask: false, facts: [...facts, `יישארו לך ${N((H.call('economy', 'money') || 0) - D.price)}`], art: { kind: art, c: color(b) } }, label: `כן, לקנות · ${N(D.price)}`, run: () => pay(H, b, what, D) },
        { item: { art: { kind: 'back' } }, label: 'לא, לחזור', run: () => H.open(buyMenu(H, b, bid)) }] });
    } });
  const facts = (D) => [`עוד ${N(D.add)} לשעה`, `חוזר תוך ${D.back} דקות אמיתיות`];
  if (one) add(bid, one, b.total > 1 ? 'הסניף הזה' : 'לקנות את העסק', facts(one), 'store', one.reason || 'הכסף נכנס לקופה בכל שעה, גם כשאינך כאן');
  if (all && all.n > 1) add('all', all, b.have ? `כל מה שנשאר — ${all.n} סניפים` : `כל הרשת — ${all.n} סניפים`, facts(all), 'chain', all.reason || '10% הנחה על הכול ביחד, וקופה אחת לכל הסניפים');
  if (b.total > 1) opts.push({ item: { name: 'סניף אחר', facts: ['לבחור מהרשימה', 'בטלפון'], art: { kind: 'pin' }, say: 'כל הסניפים לפי המרחק ממך' }, label: 'סניף אחר — לבחור בטלפון', run: () => H.call('ui', 'openPhone', 'bizbranches', { id: b.id, title: b.name }) });
  if (b.owned) opts.push({ item: { name: 'לנהל את מה ששלך', facts: [`${b.have} סניפים`, `${N(b.income)} לשעה`], art: { kind: 'coins' }, say: 'קופה, שדרוג ועובד — לכל הסניפים שלך יחד' }, label: 'לנהל את מה ששלך', run: () => H.open(manageMenu(H, b, bid)) });
  return { shop: true, title: `${b.name} — ${b.have ? `יש לך ${b.have} מתוך ${b.total}` : 'למכירה'}`, opts };
}

/** ניהול: קופה, שדרוג, עובד ומכירה. הכול לכל הסניפים שלך יחד */
export function manageMenu(H, b, bid) {
  const id = b.id, { call, toast } = H, here = call('economy', 'own', id, bid), many = b.have > 1, opts = [], forAll = many ? `לכל ${b.have} הסניפים` : '';
  opts.push({ label: b.till > 0 ? `לקחת את הקופה · ${N(b.till)}` : 'הקופה ריקה כרגע', item: b.till > 0 ? { gain: true, art: { kind: 'coins' }, note: many ? 'הקופה של כל הסניפים שלך' : '' } : { art: { kind: 'coins' }, name: 'הקופה', state: 'ריקה כרגע', note: `כל שעה במשחק נכנסים ${N(b.income)}. אפשר לחזור אחר כך`, verb: 'הקופה עוד מתמלאת' }, run: () => { const n = call('economy', 'collect', id, here ? { at: bid } : { remote: true }) || 0; toast(n ? `לקחת ${N(n)} מהקופה` : 'עוד אין מה לקחת', 'coin'); H.again(); } });
  if (H.restock && here) opts.push(H.restock);
  const rest = b.total > b.have && call('economy', 'branchDeal', id, 'all');
  if (rest) opts.push({ item: { name: 'לקנות עוד סניפים', art: { kind: 'chain', c: color(b) }, note: `יש לך ${b.have} מתוך ${b.total}. כל ${rest.n > 1 ? rest.n + ' הנותרים' : 'מה שנשאר'}: ${N(rest.price)}` }, label: 'לקנות עוד סניפים', run: () => {
    H.open({ shop: true, title: `${b.name} — יש לך ${b.have} מתוך ${b.total}`, opts: buyMenu(H, b, bid).opts.filter((o) => o.label !== 'לנהל את מה ששלך') }); } });
  const up = call('economy', 'nextUpgrade', id), W = call('economy', 'candidates', id) || [];
  if (up) opts.push({ label: `לשדרג לרמה ${up.level} · ${N(up.price)} (עוד ${N(up.add)} לשעה)`, item: { note: `עוד ${N(up.add)} לשעה ${forAll}`.trim() }, run: () => { if (call('economy', 'upgradeBusiness', id)) { H.again(); toast(`${b.name} — רמה ${up.level}!`, 'shop'); } else toast(up.reason || 'אין מספיק כסף', 'coin'); } });
  if (W.length) opts.push({ label: b.worker ? 'להחליף עובד' : 'לשכור עובד מצטיין', item: { art: { kind: 'nametag', c: color(b) } }, run: () => H.open({ shop: true, title: many ? `מי ינהל את ${b.have} הסניפים?` : 'מי יעבוד כאן?', opts: W.map((c) => ({ label: `${c.name} — ${c.trait} · ${N(c.fee)} (עוד ${N(c.add)} לשעה)${c.id === b.worker ? ' ✓' : ''}`, item: { art: { kind: 'nametag', c: color(b), n: c.name } }, run: () => { if (c.id === b.worker) return; if (call('economy', 'hire', id, c.id)) { H.again(); toast(`${c.name} התחיל לעבוד אצלך`, 'shop'); } else toast('אין מספיק כסף', 'coin'); } })) }) });
  opts.push({ label: 'כל העסקים שלי', run: () => call('ui', 'openPhone', 'business') });
  const sell = (what, title, price, all) => ({ label: `${title} · ${N(price)}`, item: { gain: true, quiet: true }, run: () => H.open({ shop: true, title: `${title}?`, opts: [{ label: `כן, למכור ב-${N(price)}`, item: { gain: true }, run: () => { if (call('economy', 'sellBusiness', id, what)) { if (H.sold) H.sold(b, all); H.again(); toast(all ? `${b.name} נמכר` : 'הסניף נמכר', 'coin'); } } }] }) });
  if (many && here) opts.push(sell(bid, 'למכור את הסניף הזה', call('economy', 'sellPrice', id, bid), false));
  opts.push(sell(undefined, many ? `למכור את כל ${b.have} הסניפים` : 'למכור את העסק', b.sell, true));
  return { shop: true, title: `${b.name} — ${b.full ? 'בעל הרשת' : many || b.total > 1 ? `יש לך ${b.have} מתוך ${b.total}` : 'שלך'}`, opts };
}
