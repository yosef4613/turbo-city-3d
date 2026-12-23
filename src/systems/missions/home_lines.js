// הבית בסיפור, מחוץ למשימות: (1) שורה לכל עליית רמה שהשחקן קונה (data/story/missions_home.json → levels: "ext.2", "int.5"…) — שיחת טלפון
// קצרה של דמות; לא בזמן משימה, ולא על רמה שהסיפור נתן במתנה (grant). (2) אחרי טעינה: הערפל של h3 לא נשאר, ויוני חוזר להיות החבר לדרך.
import { placeMenashe, clearMenashe } from './actions/ch8_home.js';
export function createHomeLines(ctx, eng, data) {
  if (ctx.test && typeof window !== 'undefined') window.__menashe = { place: () => placeMenashe({ api: (n) => ctx.api(n) }), clear: clearMenashe }; // לבדיקות (home_missions.mjs)
  const levels = (data && data.levels) || {};
  let last = null;
  ctx.on('home:upgraded', (e) => {
    if (!e || e.grant || eng.api.active()) return;
    const l = levels[`${e.kind}.${e.level}`];
    if (!l || last === l.id) return;
    last = l.id;
    eng._debug.comms.play({ kind: 'call', lines: [l] }, { owner: 'home:level' });
  });
  ctx.on('core:loaded', () => {
    try { if (eng.api.flag('home_fog')) { ctx.api('render').setWeather('clear', 0); eng.api.setFlag('home_fog', false); } } catch { /* */ }
    try { const N = ctx.api('npc'), q = N.companion && N.companion(); if (q && q.want === false) N.companion({ with: true }); } catch { /* */ }
  });
}
