// כרטיס ותשלום בחניונים: נכנסים ברכב — המחסום נפתח והשעון מתחיל; משלמים בעמדה שבשדרה (F), או ביציאה לבד. שעת משחק = דקה.
// חניון העובדים: המחסום נפתח בכרטיס (F ליד הקורא), וכרטיס אורח מקבלים שם בחינם.
import { AVE, CAR_LOTS, medianParts } from '../../shared/landlots.js';
export const RATES = { P2: [8, 60], P3: [6, 45], P4: [6, 45], P5: [4, 28] }; // [לשעה, ליום]
const nis = (n) => '₪' + Math.round(n).toLocaleString('he-IL'), FREE = 0.25; // רבע שעה ראשונה בחינם
export function createTickets(ctx, call) {
  let tick = null, staff = 0, t = 0, was = null, said = 0; // tick: { lot, at, vid, paid }
  const now = () => (ctx.clock ? (ctx.clock.day - 1) * 24 + ctx.clock.tod : 0), toast = (s, o) => call('ui', 'toast', s, { icon: 'car', ms: 4600, ...o });
  const lotAt = (x, z, m = 0) => CAR_LOTS.find((l) => x > l.x0 - m && x < l.x1 + m && z > l.z0 - m && z < l.z1 + m) || null;
  const cost = (q = tick) => { if (!q || q.paid) return 0; const h = Math.max(0, now() - q.at); if (h < FREE) return 0; const r = RATES[q.lot] || [6, 45], d = Math.min(7, Math.floor(h / 24)); return d * r[1] + Math.min(r[1], Math.ceil(h - d * 24) * r[0]); };
  function pay(auto = false) {
    if (!tick || tick.paid) return false; const c = cost(); if (c > 0 && call('economy', 'spend', c, 'parking') === false) { if (!auto) toast(`החניה עולה ${nis(c)}, ואין לך מספיק`, { icon: 'coin' }); return false; }
    tick.paid = true; tick.until = now() + 1; if (c > 0) call('audio', 'play', 'cash', { volume: 0.5 }); toast(c > 0 ? `שולם ${nis(c)}. המחסום ייפתח ביציאה` : 'רבע שעה ראשונה בחינם. נסיעה טובה', { icon: 'coin' }); ctx.emit('landlots:paid', { cost: c, lot: tick.lot }); return true;
  }
  const mine = () => { const v = call('player', 'vehicle'); return v ? call('vehicles', 'get', v) : null; };
  const places = () => {
    for (const l of CAR_LOTS) if (!l.staff) { const [a] = medianParts(l)[0]; call('ui', 'addPlace', { id: 'land:pay:' + l.code, name: 'לשלם על החניה', sub: `${nis(RATES[l.code][0])} לשעה · ${nis(RATES[l.code][1])} ליום`, x: l.cx - 1.5, z: a + 2.2, r: 2.4, shy: true, when: () => !!tick && !tick.paid && tick.lot === l.code && call('player', 'mode') === 'foot', open: () => pay() }); }
    for (const l of CAR_LOTS.filter((q) => q.staff)) call('ui', 'addPlace', { id: 'land:staff:' + l.id, name: 'להעביר כרטיס', sub: 'כרטיס אורח, בחינם', x: l.gate.in, z: l.gate.z + l.gate.dir * 0.5, r: 7, when: () => staff <= 0 && (call('player', 'mode') === 'foot' || !!mine()), open: () => { staff = 9; call('audio', 'play', 'ding', { volume: 0.5 }); toast('ברוך הבא לחניון העובדים. המחסום נפתח'); return true; } });
  }; places();
  return {
    state: () => (tick ? { ...tick, cost: cost() } : null), pay, active: () => false,
    /** המחסום g: לפתוח בשביל השחקן? כניסה — תמיד; יציאה — אחרי תשלום (יורד לבד) */
    want(g, near2) {
      const p = call('player', 'position'); if (!p) return false; const l = CAR_LOTS.find((q) => q.id === g.lot), v = call('player', 'vehicle'); if (!near2(g, p.x, p.z, v ? 8.5 : 3)) return false;
      if (!l || !v) return true; if (l.staff) return g.kind === 'out' || staff > 0 || Math.abs(p.z - g.z) < 2.6; if (g.kind === 'in') return true;
      return !tick || tick.paid || tick.lot !== l.code || said > 0 || Math.abs(p.z - g.z) < 2.6;
    },
    step(dt) {
      if (staff > 0) staff -= dt; if (said > 0) said -= dt; if ((t += dt) < 0.2) return; t = 0; const v = mine(), l = v ? lotAt(v.x, v.z) : null;
      if (v && l && !l.staff) {
        if (!tick || tick.lot !== l.code || tick.out) { const d = (v.z - l.gate.z) * l.gate.dir; if (d > 3.5 && d < 12 && Math.abs(v.x - l.cx) < AVE.w / 2) { tick = { lot: l.code, at: now(), vid: v.id, paid: false }; said = 0; toast(`כרטיס חניה · ${l.name}. רבע שעה בחינם, ואז ${nis(RATES[l.code][0])} לשעה`, { ms: 4200 }); call('audio', 'play', 'ding', { volume: 0.4 }); ctx.emit('landlots:ticket', { lot: l.code }); } }
        else if (Math.abs(v.x - l.gate.out) < 3.2 && (v.z - l.gate.z) * l.gate.dir < 12 && Math.cos(v.heading) * l.gate.dir > 0.4 && !tick.paid && said <= 0) { said = 14; if (!pay(true)) { toast('אין כסף לחניה. השומר פתח הפעם בחינם'); tick.paid = true; } }
        if (tick && tick.paid && tick.until < now()) { tick.paid = false; tick.at = now(); }
      }
      // יצא מהחניון: הכרטיס נגמר
      if (tick && v && v.id && was && !l && lotAt(v.x, v.z, 14) == null) tick = null; was = l ? l.code : was;
    },
    save: () => (tick ? { lot: tick.lot, at: tick.at, paid: tick.paid, until: tick.until } : null), load(s) { tick = s && s.lot ? { ...s } : null; was = tick ? tick.lot : null; staff = said = 0; },
  };
}
