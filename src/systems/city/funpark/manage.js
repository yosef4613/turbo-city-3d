// הקופה והבעלות (r8-park): צמיד יומי, קניית הפארק, ושני מתקנים שבונים בו ורואים אותם — מגדל הנפילה וכיסאות מעופפים. דוכני האוכל.
// המחירים לפי הכלל של כל הנכסים (data/economy/econ.json): הקנייה מחזירה את עצמה ב-90 דקות משחק. ההכנסה נאספת בקופה של הפארק.
import { F, PARK, STALLS, STALL_Z, CARTS } from './plan.js';
import { belongings, itemOf } from '../../../shared/belongings.js';

export const PARK_BIZ = { income: 120, price: 10800, tillHours: 16 };
export const ADDONS = [
  { id: 'tower', name: 'מגדל הנפילה', price: 2700, income: 30, note: '42 מטר. עולים לאט, ונופלים אל מול הים', art: { kind: 'droptower' } },
  { id: 'chairs', name: 'כיסאות מעופפים', price: 1800, income: 20, note: '12 כיסאות שעפים מעל הפארק', art: { kind: 'swingride' } },
];
export const BAND = 90; // צמיד יומי — כל המתקנים עד סוף היום
const FOOD = {
  coffee: [['קפה הפוך', 14, 'עם קצף'], ['קרואסון חמאה', 13, 'חם מהתנור'], ['מאפין שוקולד', 12, 'גדול']],
  falafel: [['פלאפל בפיתה', 18, 'חם, עם טחינה וחמוצים'], ['צ׳יפס בקרטון', 12, 'פריך ומלוח'], ['חומוס בצלחת', 22, 'עם שמן זית ופיתה']],
  popcorn: [['פופקורן קטן', 8, 'שקית חמה'], ['פופקורן גדול', 14, 'מספיק לכל הילדים'], ['צמר גפן מתוק', 10, 'ורוד, על מקל']],
  icecream: [['גביע גלידה', 12, 'שני כדורים'], ['ברד תות', 9, 'קר במיוחד'], ['ארטיק לימון', 7, 'פרווה']],
  drinks: [['מיץ תפוזים', 12, 'סחוט עכשיו'], ['לימונדה', 10, 'עם נענע וקרח'], ['מים קרים', 6, 'בקבוק חצי ליטר']],
};
// מה שמצולם במסך הקנייה (ui/shop/models/fun.js); לשאר המודל נמצא לפי השם
const SHOTS = { 'חומוס בצלחת': { kind: 'hummus' }, 'פופקורן קטן': { kind: 'popcornbag' }, 'פופקורן גדול': { kind: 'popcornbag', big: 1 }, 'צמר גפן מתוק': { kind: 'cottoncandy' }, 'ברד תות': { kind: 'slush' }, 'ארטיק לימון': { kind: 'popsicle' } };
const M = (n) => '₪' + Math.round(n).toLocaleString('en-US');

export function createManage({ ctx, call, toast, own, save, rides }) {
  const booth = { x: PARK.x1 - 6, z: PARK.gate.z - 9.6 }, hour = () => ((ctx.clock && ctx.clock.day) || 1) * 24 + ((ctx.clock && ctx.clock.tod) || 0);
  const income = () => (own.park ? PARK_BIZ.income + ADDONS.reduce((n, a) => n + (own[a.id] ? a.income : 0), 0) : 0);
  const till = () => (own.park ? Math.floor(Math.min(PARK_BIZ.tillHours, Math.max(0, hour() - (save.since || hour()))) * income() + (save.kept || 0)) : 0);
  const today = () => (ctx.clock && ctx.clock.day) || 1, band = () => own.park || save.band === today();
  const pay = (n, why) => { if (call('economy', 'can', n) === false || call('economy', 'spend', n, why) === false) { toast(`אין מספיק כסף — צריך ${M(n)}`, 'coin'); return false; } return true; };
  const settle = () => { save.kept = till(); save.since = hour(); };
  function buyPark() { if (own.park || !pay(PARK_BIZ.price, 'funpark')) return false; own.park = true; save.since = hour(); save.kept = 0; toast('הפארק שלך! כל המתקנים חינם, והקופה עובדת בשבילך', 'coin', 4200); ctx.emit('funpark:bought', { id: 'park' }); return true; }
  function buyAddon(id) { const a = ADDONS.find((q) => q.id === id); if (!a || !own.park || own[id] || !pay(a.price, 'funpark')) return false; settle(); own[id] = true; toast(`${a.name} עומד! בואו לנסות`, 'pin', 3800); ctx.emit('funpark:bought', { id }); return true; }
  function collect() { const n = till(); if (n <= 0) return 0; save.kept = 0; save.since = hour(); call('economy', 'add', n, 'funpark'); toast(`אספת ${M(n)} מהקופה של הפארק`, 'coin'); return n; }
  let menu = null;
  const show = (id, make) => { const m = make(); menu = { id, make, m }; call('ui', 'choice', id, m.title, m.opts.map((o, i) => ({ id: i, label: o.item.name, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: true }); };
  ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const k = menu; menu = null; const o = k.m.opts[e.choice ?? e.option ?? e.value]; if (!o) return; if (o.run() !== 'close') show(k.id, k.make); });
  const cards = () => {
    const o = [], T = own.park ? 'כרטיסים' : 'בקופה', P = own.park ? 'הפארק שלך' : T; // לפני הקנייה — הכול בשורה אחת, ושום כרטיס לא נחתך
    if (!own.park) o.push(band() ? { item: { name: 'צמיד יומי', group: T, state: 'על היד', verb: 'יש לך', note: 'כל המתקנים עד סוף היום', art: { kind: 'wristband' } }, run: () => {} } : { item: { name: 'צמיד יומי', group: T, price: BAND, verb: 'לקנות', note: 'כל המתקנים, כמה שרוצים, עד סוף היום', art: { kind: 'wristband' } }, run: () => { if (pay(BAND, 'funpark')) { save.band = today(); toast('הצמיד על היד. כל המתקנים פתוחים לך היום', 'pin'); } } });
    if (save.free) o.push({ item: { name: 'כרטיסי חינם', group: T, count: save.free, verb: 'משתמשים בכניסה למתקן', note: 'מהדוכנים. נלקח לבד במתקן הבא', art: { kind: 'wristband' } }, run: () => {} });
    if (!own.park) o.push({ item: { name: 'לקנות את הפארק', group: P, price: PARK_BIZ.price, verb: 'לקנות את הפארק', note: `הכנסה ${M(PARK_BIZ.income)} לשעה, כל המתקנים חינם, ואפשר להוסיף מתקנים`, art: { kind: 'ferriswheel' } }, run: buyPark });
    else {
      const t = till(); o.push({ item: { name: 'הקופה של הפארק', group: P, state: M(t), verb: t > 0 ? 'לאסוף' : 'עוד ריקה', note: `נכנסים ${M(income())} לשעה`, gain: t > 0 ? t : undefined, art: { kind: 'coins' } }, run: () => { collect(); } });
      for (const a of ADDONS) o.push(own[a.id] ? { item: { name: a.name, group: 'מתקנים חדשים', state: 'עומד בפארק', verb: 'שלך', note: a.note, art: a.art }, run: () => {} } : { item: { name: a.name, group: 'מתקנים חדשים', price: a.price, verb: 'לבנות', note: `${a.note} · ועוד ${M(a.income)} לשעה`, art: a.art }, run: () => (buyAddon(a.id) ? 'close' : null) });
    }
    return { title: 'פארק הטיילת — הקופה', opts: o };
  };
  const eat = (id) => ({ title: STALLS.concat(CARTS).find((s) => s.id === id).name, opts: FOOD[id].map(([name, price, note]) => ({ item: { name, price, note, verb: 'לקנות', group: 'טעים', art: SHOTS[name] }, run: () => { if (pay(price, 'food')) { save.eaten = (save.eaten || 0) + 1; toast(`${name} — בתיאבון!`, 'cafe'); ctx.emit('funpark:food', { id, name }); return 'close'; } } })) });
  // הגלגל: איזה תא
  const cabins = (R, go) => show('funpark-cabin', () => ({ title: 'גלגל הטיילת — איזה תא?', opts: [
    { item: { name: 'תא רגיל', price: R.price, verb: 'לעלות', note: 'קפסולת זכוכית, שני ספסלים, סיבוב של כשתי דקות', group: 'כרטיס לסיבוב', art: { kind: 'gondola' } }, run: () => (go(false) ? 'close' : null) },
    { item: { name: 'תא הזהב — רצפת זכוכית', price: R.gold, verb: 'לעלות', note: 'רואים את הפארק ישר מתחת לרגליים, ועל השולחן מיץ ועוגה', group: 'כרטיס לסיבוב', art: { kind: 'gondola', gold: 1 } }, run: () => (go(true) ? 'close' : null) }] }));
  // המזכרות עומדות בבית ליד הפרסים (shared/belongings.js)
  const gifts = () => ({ title: 'מזכרות הגלגל', opts: ['park-wheel', 'park-globe'].map((id) => { const q = itemOf(id), has = belongings.has(id); return { item: { name: q.name, price: has ? undefined : q.price, state: has ? 'אצלך בבית' : undefined, verb: has ? 'כבר שלך' : 'לקנות', note: 'עומד בסלון, ליד הפרסים מהדוכנים', group: 'מזכרות', art: { kind: id === 'park-wheel' ? 'ferriswheel' : 'snowglobe' } }, run: () => { if (!has && pay(q.price, 'funpark')) { belongings.own(id); toast(`${q.name} — מחכה לך בבית`, 'gift'); } } }; }) });
  return {
    cabins, booth, till, income, band, collect, buyPark, buyAddon, pay, today, price: PARK_BIZ.price, settle, isOpen: () => !!menu,
    near(p) { for (const c of CARTS) if (p.x < c.x + 0.2 && p.x > c.x - 3.2 && Math.abs(p.z - c.z) < 1.8) return { id: c.id, text: c.name, sub: 'מה בא לך?', open: () => (c.id === 'coffee' ? show('funpark-coffee', () => eat('coffee')) : show('funpark-gifts', gifts)) }; if (Math.hypot(p.x - booth.x, p.z - booth.z - 2.4) < 2.4) return { id: 'booth', text: own.park ? 'הקופה שלך' : 'הקופה — כרטיסים והפארק', sub: own.park ? `בקופה ${M(till())}` : 'צמיד יומי · לקנות את הפארק', open: () => show('funpark-booth', cards) }; for (const s of STALLS) if (s.kind === 'food' && Math.abs(p.x - s.x) < 2.6 && p.z > STALL_Z - 2.6 && p.z < STALL_Z + 0.2) return { id: s.id, text: s.name, sub: 'מה בא לך?', open: () => show('funpark-' + s.id, () => eat(s.id)) }; return null; },
    menu: () => cards(), rides, F,
  };
}
