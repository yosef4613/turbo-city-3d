// "סוד המבצר" (r9-escape-hard) — החלק הקטן שנטען עם העיר: התחלה, עצירה, חזרה מטעינה, והמים הקבועים בארמון. כל השאר (run.js) נטען רק בכניסה. הכרטיס: escape/fort.def.js
import { ESC } from '../../../shared/escape_state.js';

export function withFortSecret(lm, { world, env, ctx }) {
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const mem = () => (lm.rooms && lm.rooms.mem('fort', true)) || {}; let run = null, busy = false, flow = null, flowFor = null, t = 0;
  async function start(o = {}) {
    if (busy || run || !lm.rooms || !lm.fortress || ESC.on) return false;
    busy = true; try { const m = await import('./run.js'); run = m.createRun({ ctx, world, env, lm, call, mem: mem(), onEnd: () => { run = null; } }); await run.start(o); return true; } catch (e) { ctx.warn('סוד המבצר: ' + ((e && e.stack) || e)); if (run) { const r = run; run = null; r.end('fail'); } ESC.on = ''; return false; } finally { busy = false; }
  }
  ctx.on('core:loaded', () => { if (run) { const r = run; run = null; r.end('load'); } const m = mem(); if (m.wx) { call('render', 'setWeather', m.wx, 0); delete m.wx; } if (m.back) { call('player', 'teleport', m.back.x, m.back.z, m.back.h, m.back.y); delete m.back; } });
  // אחרי הניצחון המים זורמים בארמון בכל ביקור: נבנה עם המבצר הקרוב, ומשתחרר איתו
  function keepFlow(dt) {
    if ((t -= dt) > 0) { if (flow) flow.step(dt); return; } t = 0; if (flow) flow.step(dt); const near = lm.fortress.near(), want = !!near && !!mem().wins && !run;
    if (flow && (!want || flowFor !== near)) { if (flowFor && flowFor.group) flowFor.group.remove(flow.root); flow.dispose(); flow = null; flowFor = null; }
    if (want && !flow && flowFor !== near) { flowFor = near; import('./flow.js').then((m) => { if (flowFor !== near || flow || lm.fortress.near() !== near) return; flow = m.createFlow({ env }); near.group.add(flow.root); }).catch((e) => ctx.warn('המים של הארמון: ' + (e && e.message))); }
    if (!flow) t = 0.5;
  }
  const api = lm.fortSecret = { start, mem, active: () => !!run, run: () => run, stop: () => { if (run) run.end('quit'); }, flow: () => !!flow };
  const ps = lm.step, pf = lm.frame;
  lm.step = function (dt) { if (ps) ps.call(lm, dt); if (run) { try { run.step(dt); } catch (e) { run && run.fault(e); } } else if (lm.fortress && lm.rooms) keepFlow(dt); };
  lm.frame = function (...a) { if (pf) pf.apply(lm, a); if (run) { try { run.frame(); } catch (e) { run && run.fault(e); } } };
  return api;
}
