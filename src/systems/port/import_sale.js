// מגרש היבוא (r9-import) — קונים "ישר מהאונייה": F ליד כל רכב במגרש, או בדלפק — כל הדגמים שעומדים עכשיו. מחיר נמוך ב-OFF מהסוכנות,
// באותו מסך קנייה גדול (ui.choice, shop). הכסף והבעלות — economy.buyVehicle; הרכב מחכה ליד השער.
import { YARD } from '../../shared/portstate.js';
import { DESK, rowName } from '../../shared/importlot.js';
import { SITE, LOTS } from '../../shared/importheavy.js';

export const OFF = 0.06;
const nis = (n) => '₪' + Math.round(n).toLocaleString('he-IL');
const WAIT = [{ x: 1396.4, z: 2874.6 }, { x: 1412, z: 2869.4 }, { x: 1417, z: 2869.4 }, { x: 1422, z: 2869.4 }, { x: 1427, z: 2869.4 }]; // כאן מחכה הרכב שנקנה, החזית אל השער

const HWAIT = [{ x: 1355.4, z: 3019.2, heading: -Math.PI / 2 }, { x: 1334, z: 3019.6, heading: Math.PI / 2 }, { x: 1350.3, z: 3012, heading: Math.PI }]; // מי שקנה במגרשים הכבדים: ליד השער אל הרציף, מחוץ לשורות

export function createSale(ctx) {
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const toast = (t, o = {}) => call('ui', 'toast', t, { icon: 'car', ms: 4600, ...o });
  const car = (type) => (call('economy', 'vehicleCatalog') || []).find((c) => c.type === type || c.id === type) || null;
  const price = (c) => call('economy', 'vehiclePrice', c.id, OFF) ?? c.price;
  let menu = null, near = null;
  const spot = (lot) => { const L = lot ? HWAIT : WAIT; return L.find((p) => !call('vehicles', 'nearest', p.x, p.z, 3.1)) || L[0]; };
  function buy(c, hex, lot) {
    const p = spot(lot), cost = price(c); if (!call('economy', 'buyVehicle', c.id, { off: OFF, color: hex, pose: { x: p.x, z: p.z, heading: p.heading || 0 } })) { const m = call('economy', 'money') || 0; toast(m < cost ? `חסרים לך ${nis(cost - m)}` : 'הקנייה לא הצליחה, נסה שוב', { kind: 'warn', icon: 'coin' }); return; }
    call('audio', 'play', 'cash', { volume: 0.7 }); ctx.emit('import:bought', { id: c.id, price: cost }); toast(`מזל טוב! ${c.name} שלך, עם הפלסטיק. מחכה לך ליד השער`, { kind: 'ok', icon: 'key', ms: 7000 });
  }
  const item = (c, hex, group, row) => {
    const p = price(c), m = call('economy', 'money') || 0, s = call('economy', 'vehicleStats', c.id), why = c.reason && !/מספיק כסף/.test(c.reason) ? c.reason : '';
    return { name: c.name, group, price: p, state: c.owned ? 'כבר שלך' : null, verb: c.owned ? 'כבר שלך' : why ? 'עוד לא' : m < p ? 'חסר כסף' : 'לקנות', say: `בסוכנות ${nis(c.price)}`, note: why.replace(' — ', ' —\u00a0') || [row ? `שורה ${row}` : '', s ? `עד ${s.kmh} קמ"ש` : ''].filter(Boolean).join(' · '), art: { car: { type: c.type, color: hex } } };
  };
  function open(id, title, opts) { menu = { id, opts }; call('ui', 'choice', id, title, opts.map((o, i) => ({ id: i, label: o.item.name, item: o.item })).concat([{ id: -1, label: 'לסגור' }]), { shop: true }); }
  ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const q = menu.opts[e.choice ?? e.index]; menu = null; if (q && !q.c.owned) buy(q.c, q.hex, q.lot); });
  const one = (q) => { const c = car(q.type); if (!c) return false; open('import:car', `${c.name} · ישר מהאונייה`, [{ c, hex: q.hex, lot: q.lot, item: item(c, q.hex, q.lot ? LOTS.find((l) => l.id === q.lot).name : 'מגרש היבוא', rowName(q)) }]); return true; };
  function all() { // דגם אחד מכל סוג שעומד במגרש, בצבע של הרכב הראשון שלו
    const seen = new Map(); for (const q of YARD.slots) if (q.on && !seen.has(q.type)) seen.set(q.type, q);
    const L = [...seen.values()].map((q) => ({ q, c: car(q.type) })).filter((o) => o.c).sort((a, b) => a.c.price - b.c.price);
    open('import:desk', `מגרש היבוא · ${Math.round(OFF * 100)}% פחות מהסוכנות`, L.map(({ q, c }) => ({ c, hex: q.hex, lot: q.lot, item: item(c, q.hex, q.lot ? LOTS.find((l) => l.id === q.lot).name : 'רכבים, ישר מהאונייה', rowName(q)) }))); return true;
  }
  const foot = () => call('player', 'mode') === 'foot', at = { id: 'import:near', name: '', sub: 'ישר מהאונייה: מחיר, נתונים וקנייה', x: -9999, z: -9999, r: 4.2, shy: true, when: () => !!near && foot(), open: () => one(near) };
  ctx.on('core:ready', () => { call('ui', 'addPlace', { id: 'import:desk', name: 'מגרש היבוא', sub: `רכבים חדשים, ${Math.round(OFF * 100)}% פחות מהסוכנות`, x: DESK.x - 1, z: DESK.z, r: 2.6, shy: true, when: foot, open: all }); call('ui', 'addPlace', at); });
  let t = 0, shown = null;
  return {
    open: all, one, car, price, types: () => [...new Set(YARD.slots.filter((q) => q.on && car(q.type)).map((q) => q.type))],
    /** הרכב הקרוב לשחקן ברגל — פעם ב-0.2 שנ' */
    step(dt, pl) {
      if ((t += dt) < 0.2) return; t = 0; near = null;
      if (!pl || pl.half || pl.x < SITE.x0 || pl.x > 1448 || pl.z < SITE.z0 || pl.z > 3066) return;
      let b = 9.6; for (const q of YARD.slots) { if (!q.on || Math.abs(q.z - pl.z) > 3.2) continue; const d = Math.max(0, Math.abs(q.x - pl.x) - (q.lot ? q.half : 1.6)) ** 2 + (q.z - pl.z) ** 2; if (d < b) { b = d; near = q; } }
      if (!near || near === shown) return; const c = car(near.type); if (!c) { near = null; return; } shown = near; at.x = near.x; at.z = near.z; at.name = `${c.name} · ${nis(price(c))}`; call('ui', 'addPlace', at);
    },
  };
}
