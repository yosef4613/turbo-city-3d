// השכרת הרכב במגרש של שדה התעופה: ארבע חברות, שורה לכל אחת. בדלפק (F) או ליד כל רכב במגרש — מסך בחירה גדול עם תמונות, משלמים לפי שעות,
// והרכב עובר מהשורה למקום המסירה. מחזירים: נכנסים למגרש ויורדים מהרכב; הוא חוזר לשורה, והפיקדון חוזר לפי מצב הרכב והזמן.
// השעון, האיחור והפיקדון — אותו קוד של "השכרת הרכב" שבדרך הטרמינל (city/rooms/rental_shop.js).
import { createRent } from '../city/rooms/rental_shop.js';
import { RENT } from '../../shared/landlots.js';
import { COMPANIES, RENT_CARS } from '../../shared/landrent.js';
const nis = (n) => '₪' + Math.round(n).toLocaleString('he-IL'), HOURS = [1, 3, 6, 12, 24];
export const DESK = { x: 1621, z: 3329.6 }, BAYS = [{ x: 1615.4, z: 3334.3 }, { x: 1622, z: 3334.3 }, { x: 1628.6, z: 3334.3 }];
export function createRental(ctx, call) {
  const C = () => ctx.api('city'), slots = () => (C().parkedSlots ? C().parkedSlots() : []).filter((s) => s.place === RENT.id), mem = {}; let menu = null, want = null, held = null, near = null, t = 0, shown = null;
  const name = (type) => { const c = (call('economy', 'vehicleCatalog') || []).find((q) => q.type === type); return c ? c.name : type; }, info = (s) => RENT_CARS[s.i] || null;
  const shop = createRent(ctx, { lot: {
    key: RENT.id, mem, back: 0, where: 'הוא מחכה במקום המסירה, ליד הדלפק', base: () => ({ x: DESK.x, z: DESK.z + 1.6 }), spots: () => BAYS.map((b) => ({ ...b, heading: 1.5 * Math.PI })), near: (v) => v.x > RENT.x0 && v.x < RENT.x1 + 1 && v.z > RENT.z0 && v.z < RENT.z1 + 2,
    taken(f) { held = f.slot || null; if (held) { if (!C().parkedHold(held, true)) held = null; } }, home() { if (held) C().parkedHold(held, false, true); held = null; },
  } });
  const free = () => slots().filter((s) => s.on && !s.vid && !s.tv && info(s));
  /** דגם אחד מכל סוג שעומד עכשיו בשורה של החברה */
  function models() { const seen = new Map(); for (const s of free()) { const q = info(s), k = q.co + q.type; if (!seen.has(k)) seen.set(k, { ...q, slot: s, color: s.hex, n: 1 }); else seen.get(k).n++; } return [...seen.values()].sort((a, b) => a.co - b.co || a.rate - b.rate); }
  const kmh = (type) => { const c = (call('economy', 'vehicleCatalog') || []).find((q) => q.type === type), s = c && call('economy', 'vehicleStats', c.id); return s ? `עד ${s.kmh} קמ"ש` : ''; };
  function open(id, title, opts, co) { menu = { id, opts }; const K = COMPANIES[co ?? 0]; call('ui', 'choice', id, title, opts.map((o, i) => ({ id: i, label: o.item.name, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: true, place: { name: 'השכרת רכב', sub: co == null ? 'ארבע חברות, מגרש אחד' : K.say, layout: 'catalog', set: 'white', c: co == null ? ['#3a1410', '#ffc53a', '#fdf1e4'] : K.c } }); }
  ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const q = menu.opts[e.choice ?? e.index]; menu = null; if (q && q.run) want = q.run; }); // בצעד הבא: התפריט הקודם נסגר קודם
  const busy = () => { const i = shop.info(); return i ? `${i.name} אצלך. נשארו ${Math.max(0, Math.round(i.left * 60))} דקות בשעון. מחזירים כאן במגרש` : ''; };
  function desk() {
    if (busy()) { call('ui', 'toast', busy(), { icon: 'car', ms: 6000 }); return true; } const M = models(); if (!M.length) return false;
    open('landrent:cars', 'השכרת רכב · שדה התעופה', M.map((q) => ({ item: { name: name(q.type), group: COMPANIES[q.co].name, price: q.rate, note: `${nis(q.rate)} לשעה · פיקדון ${nis(q.dep)}`, say: [kmh(q.type), q.n > 1 ? `${q.n} עומדים בשורה` : 'האחרון בשורה'].filter(Boolean).join(' · '), verb: 'לבחור', art: { car: { type: q.type, color: q.color } } }, run: () => hours(q) }))); return true;
  }
  function hours(q) {
    open('landrent:hours', `${name(q.type)} · לכמה זמן?`, HOURS.map((h) => { const r = q.rate * h * (h >= 24 ? 0.6 : h >= 12 ? 0.8 : 1), no = shop.why({ ...q, rate: r / h }, h); return { item: { name: h === 1 ? 'שעה אחת' : h === 24 ? 'יום שלם' : `${h} שעות`, price: Math.round(r) + q.dep, note: `${nis(r)} שכירות · ${nis(q.dep)} פיקדון שחוזר`, say: no || 'שעה בשעון היא דקה אצלך', verb: 'לשכור', art: { car: { type: q.type, color: q.color } } }, run: () => take(q, h, r / h) }; }), q.co);
  }
  function take(q, h, rate) { const r = shop.take({ type: q.type, rate, dep: q.dep, color: q.color, slot: q.slot }, h, q.color); call('ui', 'toast', r.text, { icon: r.ok ? 'key' : 'coin', ms: 7000, kind: r.ok ? 'ok' : 'warn' }); if (r.ok) { const v = call('vehicles', 'get', r.vid); if (v) ctx.emit('landrent:taken', { vid: r.vid, type: q.type, hours: h }); } return r; }
  const foot = () => call('player', 'mode') === 'foot', at = { id: 'landrent:near', name: '', sub: 'לשכור את הרכב הזה', x: -9999, z: -9999, r: 3.4, shy: true, when: () => !!near && near.on && foot() && !shop.info(), open: () => { const s = near, q = s && info(s); if (q) hours({ ...q, slot: s, color: s.hex }); return !!q; } };
  call('ui', 'addPlace', { id: 'landrent:desk', name: 'השכרת רכב', sub: 'בוחרים רכב ושעות, והפיקדון חוזר', x: DESK.x, z: DESK.z + 1, r: 3.4, shy: true, when: foot, open: desk }); call('ui', 'addPlace', at);
  const api = { desk, hours, take, models, info: shop.info, near: () => near, why: shop.why };
  return {
    api, active: () => !!shop.info(), held: () => (shop.info() ? shop.info().dep : mem.rent || 0), load(d) { mem.rent = 0; if (d > 0) setTimeout(() => { call('economy', 'add', d, 'rental:deposit'); call('ui', 'toast', `הרכב השכור חזר לחברה. ${nis(d)} פיקדון חזרו אליך`, { icon: 'coin', ms: 5000 }); }, 900); }, // הרכב השכור לא נשמר: אחרי טעינה הפיקדון חוזר
    step(dt) {
      shop.step(dt); if (want) { const f = want; want = null; f(); } if ((t += dt) < 0.25) return; t = 0; near = null; const p = call('player', 'position');
      if (!p || !foot() || p.x < RENT.x0 || p.x > RENT.x1 || p.z < RENT.z0 || p.z > RENT.z1) return; let b = 9; for (const s of slots()) { if ((!s.on && !s.vid) || !info(s)) continue; const d = (s.x - p.x) ** 2 + Math.max(0, Math.abs(s.z - p.z) - 1.6) ** 2; if (d < b) { b = d; near = s; } }
      if (!near || near === shown) return; shown = near; const q = info(near); at.x = near.x; at.z = near.z; at.name = `${name(q.type)} · ${nis(q.rate)} לשעה`; at.sub = COMPANIES[q.co].name; call('ui', 'addPlace', at);
    },
  };
}
