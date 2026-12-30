// כפר הנשר (פרק 8, מכונה 136): טוען ובונה את מה שעומד בצפון לתמיד (st8_world.js), רק כשהשחקן מתקרב, ומוריד כשהוא רחוק.
import { near8, MAP8 } from '../../../shared/north8.js';
import { addFx, removeFx } from '../jobs/fx.js';
let TOWN = null, townWait = null, ctx = null, MOD = null, wait = null, fx = null;
const load = () => wait || (wait = import('./st8_world.js').then((m) => (MOD = m)).catch(() => { wait = null; return null; }));
const up = () => { if (!MOD || fx) return; MOD.build(ctx); fx = addFx({ frame: (dt) => MOD.frame(dt) }); };
const down = () => { if (fx) removeFx(fx); fx = null; if (MOD) MOD.drop(); };
export const WORLD = {
  init(c) { ctx = c; if (c.test) return load(); return null; },
  tick() {
    let stall = false; try { const M = ctx.api('missions'); MAP8.open = !!M.flag('north_road'); stall = !!M.flag('north_stall'); } catch { /* */ }
    const p = ctx.api('player').position(); if (!p || !Number.isFinite(p.x)) return;
    // הדוכן בשוק והשלט על הטבעת, אחרי m41
    if (TOWN) TOWN.townTick(ctx, p, stall); else if (stall && !townWait) townWait = import('./st8_town.js').then((m) => { TOWN = m; }).catch(() => { townWait = null; });
    if (near8(p.x, p.z, 260)) { if (MOD) up(); else load(); } else if (fx && !near8(p.x, p.z, 420)) down();
  },
  dispose() { down(); if (TOWN) TOWN.townTick(ctx, { x: 0, z: 0 }, false); },
};
