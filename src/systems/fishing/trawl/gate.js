// השער של דיג הרשת: הדבר היחיד שנטען עם המשחק. פעם בשנייה — המרחק מרציף הרשת; עד 420 מ' טוען את index.js.
import { TRAWL_BERTH, TRAWL } from '../../../shared/trawl.js';
export function createTrawlGate(ctx, core) {
  let m = null, p = null, t = 0, saved = null;
  function load() {
    if (!p) p = import('./index.js').then((q) => q.createTrawl(ctx, core)).then((q) => { m = q; if (saved) { q.load(saved); saved = null; } return q; }).catch((e) => { p = null; ctx.warn('ספינת הדיג לא נטענה: ' + (e && (e.stack || e.message))); return null; });
    return p;
  }
  return {
    load, get: () => m,
    trips: () => (m ? m.trips() : (saved && saved.trips) | 0),
    update(dt) { if (m) { m.update(dt); return; } if ((t += dt) < 1) return; t = 0; const P = ctx.api('player').position(); if (P && Math.hypot(P.x - TRAWL_BERTH.x, P.z - TRAWL_BERTH.z) < TRAWL.load) load(); },
    frame(alpha, real) { if (m) m.frame(alpha, real); },
    save: () => (m ? m.save() : saved), load_(s) { if (m) m.load(s); else saved = s && typeof s === 'object' ? s : null; },
    snapshot: () => (m ? m.state() : null), dispose() { if (m) m.dispose(); m = null; },
  };
}
