// "שומר האור" (r9-keeper) — החלק הקטן שנטען עם העיר: כרטיס בתפריט חדרי הבריחה, מה נעול ולמה, והתחלה. כל השאר (run.js) נטען רק כשנכנסים.
import { ESC, register } from '../../../shared/escape_rooms.js';
import { isShabbat } from '../../../shared/shabbat.js';

export function withKeeper(lm, { world, env, ctx }) {
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const mem = () => (lm.rooms && lm.rooms.mem('keepernight')) || {}; let run = null, busy = false;
  const FL = ['מערת הצדפים', 'האי', 'מגורי השומר', 'חדר המפות והרדיו', 'חדר השעון', 'חדר הפנס'];
  /** למה אי אפשר עכשיו ('' — אפשר). far — לפני סוף הסיפור: בלי לגלות */
  function lock() {
    if (!call('missions', 'isDone', 'm30')) return 'ייפתח אחרי סוף הסיפור';
    const d = (((ctx.clock.day - 1) % 7) + 7) % 7; if (ctx.clock.gate || isShabbat(ctx.clock.day, ctx.clock.tod) || d === 5) return 'שבת מתקרבת. אפשר לשחק אחרי צאת השבת';
    if (ESC.on && ESC.on !== 'keeper') return 'קודם מסיימים את החדר השני'; if (call('missions', 'active')) return 'קודם מסיימים את המשימה הפעילה'; if ((call('police', 'wanted') || 0) > 0) return 'המשטרה מחפשת אותך'; return '';
  }
  async function start(o = {}) {
    if (busy || run) return false; const why = lock(); if (why && !o.force) { call('ui', 'toast', why, { icon: 'info' }); return false; }
    busy = true; try { const m = await import('./run.js'); run = m.createRun({ ctx, world, env, lm, call, mem: mem(), onEnd: () => { run = null; } }); await run.start(o); return true; } catch (e) { ctx.warn('שומר האור: ' + ((e && e.stack) || e)); if (run) { const r = run; run = null; r.end('fail'); } ESC.on = ''; ESC.dark = false; return false; } finally { busy = false; }
  }
  // שמירה שנעשתה באמצע הלילה: מזג האוויר חוזר למה שהיה. הלילה עצמו מחכה בתפריט
  ctx.on('core:loaded', () => { if (run) { const r = run; run = null; r.end('load'); } ESC.on = ''; ESC.dark = false; const m = mem(); if (m.wx) { call('render', 'setWeather', m.wx, 0); delete m.wx; } ESC.gold = !!m.gold; });
  const api = lm.keeper = {
    start, lock, active: () => !!run, run: () => run, stop: () => { if (run) run.end('quit'); }, state: () => { const m = mem(), s = m.S; return { lock: lock(), saved: s && !s.done ? FL[s.lv] : '', done: m.wins || 0, stars: m.stars || 0, note: s && s.gold ? `${s.gold.length} מתוך 10 צדפי זהב` : '' }; },
    /** הדלת של המגדלור בזמן הלילה: true או למה היא סגורה */
    door: () => (run ? run.door() : true), swap: (id) => (run && id === 'lighthouse' ? 'keepernight' : id),
    /** האור הזהוב — אחרי שנמצאו כל הצדפים: יש? דלוק? */
    canGold: () => !!mem().allShells, gold(on) { if (on !== undefined) { const m = mem(); m.gold = on ? 1 : 0; ESC.gold = !!on; } return ESC.gold; },
  };
  register({ id: 'keeper', name: 'שומר האור', sub: 'ליל סערה במגדלור', start, state: api.state });
  const ps = lm.step, pf = lm.frame;
  lm.step = function (dt) { if (ps) ps.call(lm, dt); if (run) { try { run.step(dt); } catch (e) { run && run.fault(e); } } };
  lm.frame = function (...a) { if (run) { try { run.frame(); } catch (e) { run && run.fault(e); } } if (pf) pf.apply(lm, a); };
  return api;
}
