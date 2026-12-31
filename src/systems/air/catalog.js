// כל כלי הטיס של "טורבו אוויר" במסך הגדול של הרכבים (ui/shop/carhall.js — אותו מסך של סוכנות הרכב ושל חנות הסירות): צילום של הדגם שטסים בו,
// צבעים, נתונים, מחיר, וטיסת ניסיון. נפתח אצל נתן המוכר (city/rooms/airhall.js); מהטלפון — אותו מסך כקטלוג, שמסמן את האולם במפה.
// A: { cfg, list() → catalog, buy(id, look), trial(id, look), have(id), ready(id), stats(m), toast, call }
const PAIRS = { white: 'red', navy: 'gold', sky: 'white', red: 'white', gold: 'navy', silver: 'navy', black: 'gold', bordeaux: 'gold' }; // גוף → פס שמתאים לו
export function openCatalog(A, { phone = false, onBuy, onTrial } = {}) {
  const { cfg } = A, hex = Object.fromEntries(cfg.colors.map((c) => [c.id, c])), nameOf = (h) => (cfg.colors.find((c) => c.hex.toUpperCase() === h.toUpperCase()) || { name: 'הצבע המקורי' }).name;
  const look = (color, accent) => ({ name: `${nameOf(color)}, פס ${nameOf(accent)}`, color, c2: accent, custom: { accent, logo: 'turbo' } });
  const items = () => A.list().map((m) => ({
    id: m.id, type: m.type, name: m.name, desc: m.desc, price: m.price, cat: m.kind, reason: m.block && m.block !== 'אין מספיק כסף' ? m.block : null, lockWord: /מלא/.test(m.block || '') ? 'ההאנגר מלא' : null, have: A.have(m.id),
    color: m.color, custom: { accent: m.accent, logo: 'turbo' },
    looks: [look(m.color, m.accent), ...Object.entries(PAIRS).filter(([b]) => hex[b] && hex[b].hex.toUpperCase() !== m.color.toUpperCase()).slice(0, 4).map(([b, s]) => look(hex[b].hex, hex[s].hex))],
    rows: A.stats(m).map((s) => ({ name: s.name, v: s.v * 100, text: s.text })),
  }));
  const full = (l) => ({ color: l.color, accent: l.custom.accent, logo: 'turbo' });
  let got = null;
  return A.call('ui', 'carHall', {
    place: phone ? 'הקטלוג של טורבו אוויר' : 'טורבו אוויר · שדה התעופה', title: 'מסוקים ומטוסים', noun: 'כלי טיס', wait: 'מביאים את הכלי…', items,
    cats: [['heli', 'מסוקים', 'מסוק'], ['plane', 'מטוסים', 'מטוס']],
    ...(phone ? { buyWord: 'לסמן את האולם במפה', buy: () => { A.call('ui', 'closeCarHall'); phone(); return false; } } : {
      buy: (v, l) => (got = A.buy(v.id, full(l))),
      onBuy: (v) => { A.toast(`"${v.name}" שלך! הוא בהאנגר שלך, מקום ${got.bay}: יוצאים בדלת שבקצה האולם אל הרחבה, ופונים שמאלה`, 'trophy', 6500); if (onBuy) onBuy(got); return true; },
      more: [{ key: 'KeyT', cap: 'T', label: 'טיסת ניסיון עם אורי, חינם', run: (v, l) => { if (!A.ready(v.id)) return { reason: 'הכלי בטיפול. אפשר לנסות עוד מעט' }; const r = A.trial(v.id, full(l)); if (r.ok && onTrial) onTrial(); return r.ok ? true : r; } }],
    }),
  }) === true;
}
