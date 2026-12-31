// "שומר האור" (r9-keeper) — החלק הקטן שנטען עם העיר: התחלה, עצירה, והדלת של המגדלור. כל השאר (run.js) נטען רק כשנכנסים. הכרטיס: escape/keeper.def.js
import { ESC } from '../../../shared/escape_state.js';

export function withKeeper(lm, { world, env, ctx }) {
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const mem = () => (lm.rooms && lm.rooms.mem('keepernight')) || {}; let run = null, busy = false;
  async function start(o = {}) {
    if (busy || run || !lm.rooms) return false;
    busy = true; try { const m = await import('./run.js'); run = m.createRun({ ctx, world, env, lm, call, mem: mem(), onEnd: () => { run = null; } }); await run.start(o); return true; } catch (e) { ctx.warn('שומר האור: ' + ((e && e.stack) || e)); if (run) { const r = run; run = null; r.end('fail'); } ESC.on = ''; ESC.dark = false; return false; } finally { busy = false; }
  }
  // שמירה שנעשתה באמצע הלילה: מזג האוויר והמקום חוזרים למה שהיו. הלילה עצמו מחכה בתפריט
  ctx.on('core:loaded', () => { if (run) { const r = run; run = null; r.end('load'); } ESC.on = ''; ESC.dark = false; const m = mem(); if (m.wx) { call('render', 'setWeather', m.wx, 0); delete m.wx; } if (m.back) { call('player', 'teleport', m.back.x, m.back.z, m.back.h); delete m.back; } ESC.gold = !!m.gold; });
  const api = lm.keeper = {
    start, mem, active: () => !!run, run: () => run, stop: () => { if (run) run.end('quit'); },
    /** הדלת של המגדלור בזמן הלילה: true או למה היא סגורה */
    door: () => (run ? run.door() : true), swap: (id) => (run && id === 'lighthouse' ? 'keepernight' : id),
    /** האור הזהוב — אחרי שנמצאו כל הצדפים: יש? דלוק? */
    canGold: () => !!mem().allShells, gold(on) { if (on !== undefined) { const m = mem(); m.gold = on ? 1 : 0; ESC.gold = !!on; } return ESC.gold; },
  };
  const ps = lm.step, pf = lm.frame;
  lm.step = function (dt) { if (ps) ps.call(lm, dt); if (run) { try { run.step(dt); } catch (e) { run && run.fault(e); } } };
  lm.frame = function (...a) { if (run) { try { run.frame(); } catch (e) { run && run.fault(e); } } if (pf) pf.apply(lm, a); };
  return api;
}
