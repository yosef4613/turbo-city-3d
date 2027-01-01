// השכרת הרכב — מה שקורה בחוץ (r9-inside): הרכב מחכה ליד הכניסה, השעון רץ, איחור יורד מהפיקדון, ומי שמחזיר אל הרחבה מקבל את הפיקדון בחזרה.
// נטען עם העיר (rental.place.js), בלי three. שעת משחק = דקה. ההשכרה לא נשמרת: אחרי טעינה הפיקדון חוזר (mem.rent).
export const FLEET = [ // סוג, מחיר לשעה, פיקדון, צבע, מילה עליו
  { type: 'hatch', rate: 9, dep: 60, color: '#2f86b8' }, { type: 'sedan', rate: 12, dep: 90, color: '#e9e6de' }, { type: 'jeep', rate: 18, dep: 140, color: '#3f6b52' }, { type: 'sport', rate: 40, dep: 300, color: '#d8402c' }, { type: 'pickup', rate: 16, dep: 120, color: '#e8a23a' }, { type: 'minivan', rate: 22, dep: 160, color: '#f4f2ea' },
];
const nis = (n) => '₪' + Math.round(n).toLocaleString('he-IL'), BACK = 24;
let RENTED = null; // רכב שכור אחד בכל פעם, בכל החברות
/** pl.lot (r10-landside) — השכרה במגרש של שדה התעופה: { fleet, spots, base, back, key, take(f), home(vid) } במקום הדלת והרחבה */
export function createRent(ctx, pl) {
  const lot = pl.lot || null;
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } }, toast = (t, o) => call('ui', 'toast', t, { icon: 'car', ms: 5000, ...o });
  const d = pl.doors ? pl.doors[0] : null, now = () => (ctx.clock ? (ctx.clock.day - 1) * 24 + ctx.clock.tod : 0), mem = () => { if (lot) return lot.mem; const R = call('city', 'rooms'); return (R && R.mem('rental')) || {}; }; let cur = null, acc = 0;
  const names = () => { const L = call('economy', 'vehicleCatalog') || []; return (t) => { const c = L.find((q) => q.type === t); return c ? c.name : t; }; };
  const has = (t) => !!call('vehicles', 'spec', t);
  const spots = () => lot ? lot.spots() : [7, -7, 13, -13].flatMap((u) => [6.5, 9.5].map((o) => ({ x: d.wx - d.nz * u + d.nx * o, z: d.wz + d.nx * u + d.nz * o, heading: Math.atan2(-d.nz, -d.nx) }))), base = () => lot ? lot.base() : ({ x: d.wx + d.nx * 4, z: d.wz + d.nz * 4 }), BK = lot ? lot.back : BACK;
  /** למה אי אפשר עכשיו; '' — אפשר */
  function why(f, hours) { if (cur || RENTED) return 'כבר יש לך רכב שכור. קודם מחזירים'; if ((call('police', 'wanted') || 0) > 0) return 'קודם מסדרים את העניין עם המשטרה'; if (call('missions', 'active')) return 'באמצע משימה לא שוכרים רכב'; const p = f.rate * hours + f.dep; return (call('economy', 'money') || 0) < p ? `צריך ${nis(p)}: ${nis(f.rate * hours)} שכירות, ו-${nis(f.dep)} פיקדון שחוזר` : ''; }
  function take(f, hours, color) {
    const no = why(f, hours); if (no) return { ok: false, text: no }; let pose = null; for (const s of spots()) if (!call('vehicles', 'nearest', s.x, s.z, 3.4)) { pose = s; break; } if (!pose) pose = spots()[0];
    const vid = call('vehicles', 'spawn', f.type, pose, { driver: 'none', color: color || f.color }); if (!vid) return { ok: false, text: 'הרכב הזה בשטיפה. אפשר לבחור אחר' };
    if (call('economy', 'spend', f.rate * hours + f.dep, 'rental') === false) { call('vehicles', 'despawn', vid); return { ok: false, text: 'אין מספיק כסף' }; }
    RENTED = vid; if (lot && lot.taken) lot.taken(f, vid); cur = { vid, f, name: names()(f.type), dep: f.dep, end: now() + hours, said: 0, in: 0, out: 0 }; mem().rent = f.dep; const b = base(); ctx.emit('player:loan', { vid, x: b.x, z: b.z, heading: (d && d.heading) || 0 }); call('audio', 'play', 'cash', { volume: 0.6 }); ctx.emit('rental:taken', { vid, type: f.type, hours });
    return { ok: true, vid, text: `${cur.name} שלך ל-${hours} שעות. ${lot ? lot.where : 'הוא מחכה בחוץ, ליד הכניסה'}` };
  }
  function end(back, text) {
    const c = cur; if (!c) return; cur = null; RENTED = null; if (lot && lot.home) lot.home(c); mem().rent = 0; ctx.emit('player:loan', {}); const mine = call('player', 'vehicle') === c.vid; if (mine) call('player', 'exit'); if (call('vehicles', 'get', c.vid)) call('vehicles', 'despawn', c.vid);
    if (back > 0) call('economy', 'add', back, 'rental:deposit'); if (text) toast(text, { ms: 6500, icon: back > 0 ? 'coin' : 'car' }); const M = mem(); if (back > 0) M.trips = (M.trips || 0) + 1; ctx.emit('rental:back', { back });
  }
  /** פעם ברבע שנייה, בחוץ */
  function step(dt) {
    if (!cur) return; if ((acc += dt) < 0.25) return; acc = 0; const c = cur, v = call('vehicles', 'get', c.vid); if (!v) { end(0, 'הרכב השכור כבר לא איתנו. הפיקדון נשאר אצלם'); return; }
    const inn = call('player', 'vehicle') === c.vid, b = base(), near = lot ? lot.near(v) : Math.hypot(v.x - b.x, v.z - b.z) < BK, left = c.end - now(); if (inn) c.in = 1; if (!near) c.out = 1;
    const hurt = Math.min(0.6, (v.damage || 0) * 0.8), late = Math.max(0, -left), back = Math.max(0, Math.round(c.dep * (1 - hurt) - Math.ceil(late * 4) * c.f.rate * 0.35));
    if (c.out && near && c.in && (!inn || Math.abs(v.speed || 0) < 0.6)) { if (inn && !c.ask) { c.ask = 1; toast('הגעת להשכרה. E, לצאת מהרכב, והוא מוחזר', { icon: 'key' }); } if (!inn) end(back, back >= c.dep ? `הרכב חזר בזמן, ובלי שריטה. ${nis(back)} פיקדון חזרו אליך` : back > 0 ? `הרכב חזר${hurt > 0.05 ? ' עם מזכרת בפח' : ' באיחור קטן'}. ${nis(back)} מתוך ${nis(c.dep)} חזרו אליך` : 'הרכב חזר. הפיקדון נשאר כאן, למרות החיוך'); return; }
    if (!near) c.ask = 0;
    if (left < 1 && c.said < 1) { c.said = 1; toast('נשארה שעה בשעון (דקה אצלך) להחזיר את הרכב השכור'); } if (left < 0 && c.said < 2) { c.said = 2; toast('הזמן נגמר. כל רבע שעה של איחור יורדת מהפיקדון'); }
    if (late > 0 && back <= 0) end(0, `חברת ההשכרה לקחה את ${c.name} בחזרה. הפיקדון כיסה את האיחור`);
  }
  // הרכב השכור לא נשמר: אחרי טעינה הפיקדון חוזר
  ctx.on('core:loaded', () => { if (cur && lot && lot.home) lot.home(cur); cur = null; RENTED = null; ctx.emit('player:loan', {}); const M = mem(), back = M.rent; if (back > 0) { M.rent = 0; setTimeout(() => { call('economy', 'add', back, 'rental:deposit'); toast(`הרכב השכור חזר לחברה. ${nis(back)} פיקדון חזרו אליך`); }, 600); } });
  return { fleet: () => { const n = names(); return FLEET.filter((f) => has(f.type)).map((f) => ({ ...f, name: n(f.type) })); }, take, why, step, end, info: () => (cur ? { vid: cur.vid, name: cur.name, dep: cur.dep, left: cur.end - now() } : null), base };
}
