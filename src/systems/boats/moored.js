// לעלות על כל סירה חונה (r6-moored). הסירות הקשורות הן ציור (shared/moorings.js); כשיוסף עומד לידן ולוחץ E, הציור נעלם
// ובאותו צעד עומד במקומו רכב אמיתי (vehicles, boat_*) — אותו מקום, כיוון, מידות וצבעים. כמו במכוניות החונות (city/street/parked.js):
// בלי כסף ובלי משטרה, גם באמצע משימה; המקום מתמלא שוב רק כשהשחקן רחוק והסירה לא שם.
//   take(x, z, y) → vid | null — נקרא מ-player כשנלחץ E ואין רכב ליד. סירת השכרה: הסבר מה צריך.
//   boat(x, z, y) → { id, name } | null · taken() — המקומות שהתפנו · list() — כל הסירות החונות
// הגאומטריה נבנית ב-Worker כשמתקרבים (vehicles.boatGeo); הרציפים והסירות השכנות עוצרים את הסירה רק בזמן ששטים.
import { MOOR, showMooring, moorDist, moorRing } from '../../shared/moorings.js';
import { BY_VTYPE } from './catalog.js';
import { baseOf, sizedBoat } from '../vehicles/specs.js';

const REACH = 3.3;    // מ' מהדופן — גם מאמצע המזח (חצי רוחב 2.4 ועוד 0.8 עד החרטום), ומהמקום שיורדים אליו
const PRELOAD = 45;   // מ' — מכאן הדגם מתחיל להיבנות ב-Worker
const REFILL = 600;   // מ' — מעבר לזה המקום מתמלא
const KEEP = 3;       // סירות שננטשו ונשארות בעולם; הישנות, כשהן רחוקות, מפונות
const KIND = { fishing: 'סירת הדיג', motor: 'סירת המנוע', sail: 'המפרשית', yacht: 'היאכטה' };

export const nameOf = (type) => { const m = BY_VTYPE[baseOf(type)]; return !m ? 'הסירה' : m.type === 'jet' ? `אופנוע הים "${m.name}"` : m.id === 'R-380' ? `סירת הגומי "${m.name}"` : `${KIND[m.type]} "${m.name}"`; };

export default function create() {
  let ctx = null, tick = 0, want = null, pend = null, shown = '', adopt = 0, seen = -1, sail = null, back = null;
  const away = new Set();   // מקומות ריקים (id) — גם כאלה שעוד לא נרשמו (הווילות נרשמות כשמתקרבים)
  const mine = [];          // [{ vid, slot }] — סירות שעלו עליהן, מהישנה לחדשה
  const solids = new Map(); // id → { P, slot }
  const V = () => ctx.api('vehicles'), P = () => ctx.api('player');
  const call = (s, f, ...a) => { try { const q = ctx.api(s); return q && typeof q[f] === 'function' ? q[f](...a) : null; } catch { return null; } };

  // ---------- הסירה הציורית ----------
  function show(s, on) {
    showMooring(s.id, on);
    if (s.spot) s.spot[6] = on; // המקום פנוי לחכה (traffic.boatAt)
    if (on) away.delete(s.id); else away.add(s.id);
    const q = solids.get(s.id); if (q) V().solidOn(q.P, on && !!sail);
  }
  function near(x, z, y, r = REACH) {
    if (y > 4.5) return null;
    let best = null, bd = r;
    const L = MOOR.list();
    for (let i = 0; i < L.length; i++) {
      const s = L[i];
      if (!s.on || Math.abs(s.x - x) > 18 || Math.abs(s.z - z) > 18) continue;
      const d = moorDist(s, x, z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  // סירה שמישהו אחר הציב ליד הרציף (משימה) — קודמת לכל סירה חונה: עד 6 מ' מהדופן שלה E הוא אליה
  function theirs(x, z) {
    let best = null, bd = 6;
    for (const v of V().list()) {
      if (v.driver !== 'none' || (v.x - x) ** 2 + (v.z - z) ** 2 > 400 || V().isLocked(v.id) || mine.some((m) => m.vid === v.id)) continue;
      const sp = V().spec(v.type);
      if (!sp || sp.kind !== 'boat') continue;
      const d = moorDist({ x: v.x, z: v.z, h: v.heading, L: sp.len, B: sp.w }, x, z);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  const custom = (s) => ({ stripe: s.stripe, up: s.up || { fishing: (BY_VTYPE[s.type] || {}).fish0 || 0 } }); // r7-villas: אותו ציוד כמו בציור
  // ---------- עלייה ----------
  function swap(s) {
    const vid = V().spawn(sizedBoat(s.type, s.L, s.B), { x: s.x, z: s.z, heading: s.h }, { driver: 'none', color: s.color, custom: custom(s) });
    if (!vid) return null;
    V().moor(vid, { x: s.x, z: s.z, heading: s.h }); // קשורה: בדיוק במקום ובגובה של הגל; משתחררת כשיוסף ליד ההגה
    show(s, false);
    mine.push({ vid, slot: s.id });
    ctx.emit('boats:taken', { slot: s.id, vid, type: s.type });
    // קשורה עם החרטום אל הרציף (כל המרינה): W לא מזיז אותה, אז אומרים מה ללחוץ
    for (let d = 0.8; d < 6; d += 0.8) {
      const k = s.L / 2 + d, deck = call('world', 'deckAt', s.x + Math.sin(s.h) * k, s.z - Math.cos(s.h) * k);
      if (deck != null) { call('ui', 'toast', 'החרטום אל הרציף — S כדי לצאת לאחור', { kind: 'info', icon: 'anchor', ms: 5200 }); break; }
    }
    return vid;
  }
  function take(x, z, y) {
    const s = near(x, z, y), r = beside(x, z, y);
    if (r && (!s || r.d < moorDist(s, x, z))) return r.v.id;
    const m = s && theirs(x, z); if (m) return m.id;
    if (!s) { rental(x, z); return null; }
    if (!V().boatGeo(s.type, custom(s))) { pend = { s, t: 0 }; return null; } // הדגם עוד נבנה ב-Worker (עשיריות שנייה) — עולים כשהוא מוכן
    return swap(s);
  }
  // סירות מועדון השייט (fishing/sea) נעולות: E אומר מה צריך
  function rental(x, z) {
    for (const v of V().list()) {
      if (!V().isLocked || !V().isLocked(v.id) || (v.x - x) ** 2 + (v.z - z) ** 2 > 100) continue;
      const sp = V().spec(v.type);
      if (!sp || sp.kind !== 'boat' || moorDist({ x: v.x, z: v.z, h: v.heading, L: sp.len, B: sp.w }, x, z) > REACH) continue;
      const own = call('fishing', 'licence', 'FISH-OFF') === 'owned';
      const t = v.type === 'schoolboat' ? 'זו סירת המבחן. F בקצה המזח — לגשת למבחן לרישיון סירה'
        : own ? `${sp.name} היא סירה להשכרה. F בקצה המזח — לשכור אותה עם סקיפר` : `${sp.name} היא סירה להשכרה, וצריך רישיון דיג עמוק. F בקצה המזח — מה חסר לך`;
      call('ui', 'toast', t, { kind: 'info', icon: 'anchor', ms: 4200 });
      return;
    }
  }
  // ---------- ההנחיה "E — לעלות על…" ----------
  function hint(text) {
    if (text === shown) return;
    shown = text;
    call('ui', 'prompt', text ? { keys: ['E'], text, soft: true } : null);
  }
  function beside(x, z, y) { // סירה אמיתית ופנויה ליד הרציף (כזו שחזרו איתה) → { v, d }
    if (y > 4.5) return null;
    let best = null;
    for (const m of mine) {
      const v = V().get(m.vid);
      if (!v || v.driver !== 'none' || Math.abs(v.x - x) > 18 || Math.abs(v.z - z) > 18) continue;
      const sp = V().spec(v.type);
      const d = moorDist({ x: v.x, z: v.z, h: v.heading, L: sp.len, B: sp.w }, x, z);
      if (d < (best ? best.d : REACH)) best = { v, d };
      else if (!best && Math.hypot(v.x - x, v.z - z) < 13) best = { v, d }; // ירדו ממנה לחוף: יורדים מעד 11 מ', אז גם חוזרים מאותו מקום
    }
    return best;
  }
  function onFoot(p) {
    want = near(p.x, p.z, p.y);
    const b = beside(p.x, p.z, p.y), real = b && (!want || b.d < moorDist(want, p.x, p.z)) ? b.v : null, L = MOOR.list();
    const m = want && theirs(p.x, p.z);
    if (real || m) want = null;
    const car = (want || real) && V().nearest(p.x, p.z, 5, (v) => (v.driver === 'none' || v.driver === 'ai') && !V().isLocked(v.id) && !mine.some((m) => m.vid === v.id)); // רכב ליד — E נכנס אליו
    hint(car || m || call('player', 'controlEnabled') === false ? '' : want ? 'לעלות על ' + nameOf(want.type) : real ? 'לעלות על ' + nameOf(real.type) : '');
    // הדגם מראש: הסירה הקרובה עם הצבע שלה, ואחריה הסוגים שבסביבה
    if (want) V().boatGeo(want.type, custom(want));
    // רק הדגם המשותף: הגאומטריה עם הצבעים של כל סירה נשמרת במטמון קטן (12), ולכן מבקשים אותה רק לזו שעומדים לידה
    if (tick % 30 === 0) for (let i = 0; i < L.length; i++) { const s = L[i]; if (s.on && Math.abs(s.x - p.x) < PRELOAD && Math.abs(s.z - p.z) < PRELOAD && !V().boatGeo(s.type, null)) break; }
  }
  // ---------- הרציפים והסירות השכנות עוצרים סירה ----------
  function setSail(vid) {
    if (vid === sail && (!vid || seen === MOOR.rev)) return;
    sail = vid;
    if (vid) {
      seen = MOOR.rev;
      for (const q of MOOR.piers()) if (!solids.has(q.id)) solids.set(q.id, { P: V().solid(q.pts, q.top + 3, q.id, -2), slot: null });
      for (const s of MOOR.list()) if (!solids.has(s.id)) solids.set(s.id, { P: V().solid(moorRing(s, -0.12), 5, 'moor-' + s.id, -2), slot: s });
    }
    for (const q of solids.values()) V().solidOn(q.P, !!vid && (!q.slot || q.slot.on));
  }
  // של משימה (לא סירה חונה) — בלי מכשולים חדשים, בדיוק כמו קודם
  function sailing() {
    const vid = P().mode() === 'drive' ? P().vehicle() : null, v = vid && V().get(vid);
    if (!v) return null;
    const sp = V().spec(v.type);
    return sp && sp.kind === 'boat' && !V().isLocked(vid) && (mine.some((m) => m.vid === vid) || !call('missions', 'active')) ? vid : null;
  }
  // ---------- תחזוקה: פעם בחצי שנייה ----------
  const far = (q, p, r) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 > r * r;
  function upkeep(p) {
    const L = MOOR.list();
    // סירה אחרת (של משימה, או שמישהו השאיר) עומדת על מקום של סירה ציורית — הציור מפנה לה אותו
    let close = false;
    for (let i = 0; i < L.length && !close; i++) close = !far(L[i], p, 260);
    const boats = close || away.size ? V().list().filter((v) => { const s = V().spec(v.type); return s && s.kind === 'boat'; }) : [];
    if (close) for (const v of boats) {
      if (Math.abs(v.speed) > 1) continue;
      const sp = V().spec(v.type);
      for (let i = 0; i < L.length; i++) { const s = L[i]; if (s.on && Math.abs(s.x - v.x) < 25 && Math.abs(s.z - v.z) < 25 && overlap(s, v, sp)) show(s, false); }
    }
    // מתמלא כשהשחקן רחוק: הסירה שחזרה בדיוק למקום שלה (או קרוב אליו) נעלמת והציור חוזר
    if (away.size && !adopt) for (const id of [...away]) { // (אחרי טעינה — רק כשהסירות שנשמרו כבר הוחזרו)
      const s = MOOR.get(id);
      if (!s) continue;
      if (s.on) show(s, false);
      if (!far(s, p, REFILL)) continue;
      if (mine.some((m) => { const v = m.slot === id && V().get(m.vid); return v && !overlap(s, v, V().spec(v.type), 1); })) continue; // (r8-bikes) הסירה שלו עוד קיימת, במקום אחר
      const on = boats.filter((v) => overlap(s, v, V().spec(v.type), 1));
      if (on.some((v) => v.driver !== 'none' || !mine.some((m) => m.vid === v.id))) continue;
      for (const v of on) V().despawn(v.id);
      show(s, true);
    }
    for (let i = mine.length - 1; i >= 0; i--) if (!V().get(mine[i].vid)) mine.splice(i, 1);
    if (mine.length > KEEP) { const m = mine[0], v = V().get(m.vid); if (v.driver === 'none' && far(v, p, 300)) { V().despawn(m.vid); mine.shift(); } }
    // ירדו ממנה — נקשרת במקום שבו עצרה (בלי זה הגל סוחף אותה)
    for (const m of mine) { const v = V().get(m.vid); if (v && v.driver === 'none' && Math.abs(v.speed) < 0.8 && !V().moored(m.vid)) V().moor(m.vid, { x: v.x, z: v.z, heading: v.heading }); }
  }
  function overlap(s, v, sp, pad = 0) {
    const R = [[s, moorRing(s, pad)], null], o = { x: v.x, z: v.z, h: v.heading, L: sp.len, B: sp.w };
    R[1] = [o, moorRing(o, pad)];
    for (const [q] of R) { // מלבנים מסובבים: ציר מפריד
      for (const a of [q.h, q.h + Math.PI / 2]) {
        const ax = Math.cos(a), az = Math.sin(a), S = R.map(([, r]) => r.map(([x, z]) => x * ax + z * az));
        if (Math.max(...S[0]) < Math.min(...S[1]) || Math.max(...S[1]) < Math.min(...S[0])) return false;
      }
    }
    return true;
  }

  const api = {
    take,
    boat: (x, z, y = 0) => { const s = near(x, z, y); return s ? { id: s.id, type: s.type, name: nameOf(s.type) } : null; },
    list: () => MOOR.list().map((s) => ({ id: s.id, type: s.type, x: s.x, z: s.z, heading: s.h, L: s.L, B: s.B, on: s.on, color: s.color, stripe: s.stripe, name: nameOf(s.type) })),
    taken: () => [...away],
    /** משימה מפנה מקום (m44: היאכטה של הווילה נסחפה). הוא מתמלא לבד כשהשחקן רחוק, כמו כל מקום שהתפנה */
    vacate(id) { const q = MOOR.get(id); if (q) show(q, false); else away.add(id); return true; },
  };
  return {
    id: 'moored', needs: ['vehicles', 'player', 'traffic'],
    async init(c) { ctx = c; for (const s of MOOR.list()) if (!s.on) show(s, true); },
    update(dt) {
      tick++;
      if (pend) { // לחצו E לפני שהדגם הגיע
        pend.t += dt;
        const s = pend.s, p = P().position();
        if (P().mode() !== 'foot' || !s.on || moorDist(s, p.x, p.z) > REACH + 0.6) pend = null;
        else if (V().boatGeo(s.type, custom(s)) || pend.t > 4) { pend = null; const vid = swap(s); if (vid) P().enter(vid); }
      }
      if (tick % 6) return;
      const foot = P().mode() === 'foot', p = P().position();
      if (foot) onFoot(p); else { want = null; hint(''); }
      setSail(foot ? null : sailing());
      if (adopt === 1 && back) { // אחרי שכל המערכות נטענו
        for (const q of back) {
          if (q.me) { const l = call('player', 'lastVehicle'), g = l && V().get(l); if (g && /^boat_/.test(g.type)) mine.push({ vid: l, slot: q.slot }); continue; }
          const b = q.v, vid = V().spawn(b.type, { x: b.x, z: b.z, heading: b.heading }, { driver: 'none', color: b.color || undefined, plate: b.plate || undefined, custom: b.custom || undefined });
          if (!vid) continue;
          if (b.damage > 0) V().setDamage(vid, Math.min(0.85, b.damage));
          V().moor(vid, { x: b.x, z: b.z, heading: b.heading }); mine.push({ vid, slot: q.slot || null });
        }
        back = null;
      }
      if (adopt && --adopt === 0) for (const v of V().list()) if (/^boat_/.test(v.type) && !call('boats', 'boatOf', v.id) && !mine.some((m) => m.vid === v.id)) mine.push({ vid: v.id, slot: null }); // הסירה מהשמירה
      if (tick % 30 === 0) upkeep(p);
    },
    frame() {},
    // (r8-bikes) גם הסירות שעזבו רחוק נשמרות (עד KEEP): איפה, באיזה צבע ומאיזה מקום. זו שהשחקן בה או לידה — אצל player
    save() {
      const me = call('player', 'savedVehicle');
      return { away: [...away], boats: back || mine.map((m) => {
        if (m.vid === me) return { me: 1, slot: m.slot };
        const v = V().saveState(m.vid), q = V().moored(m.vid);
        return { v: v && q ? { ...v, x: q.x, z: q.z, heading: q.heading } : v, slot: m.slot };
      }).filter((q) => q.v || (q.me && q.slot)) };
    },
    load(s) {
      const last = call('player', 'lastVehicle');
      for (const m of mine) if (m.vid !== last && V().get(m.vid)) V().despawn(m.vid);
      back = s && Array.isArray(s.boats) ? s.boats.filter((q) => q && (q.me || (q.v && /^boat_/.test(q.v.type) && Number.isFinite(q.v.x) && Number.isFinite(q.v.z)))).slice(0, KEEP + 1) : null;
      mine.length = 0; pend = null;
      const a = new Set((s && Array.isArray(s.away) ? s.away : []).filter((id) => typeof id === 'string'));
      for (const id of [...away]) if (!a.has(id)) { const q = MOOR.get(id); if (q) show(q, true); else away.delete(id); }
      for (const id of a) { const q = MOOR.get(id); if (q) show(q, false); else away.add(id); }
      adopt = 3;
    },
    snapshot() { return { slots: MOOR.list().length, away: away.size, mine: mine.length, sail: !!sail }; },
    dispose() { if (ctx) { hint(''); try { setSail(null); } catch { /* */ } } solids.clear(); },
    api,
  };
}

/** גיבוי: הסירות נשארות ציור */
export function fallback() {
  return { id: 'moored', needs: ['vehicles', 'player', 'traffic'], async init() {}, update() {}, frame() {}, save: () => ({}), load() {}, snapshot: () => ({ fallback: true }), dispose() {}, api: { take: () => null, boat: () => null, list: () => [], taken: () => [] } };
}
