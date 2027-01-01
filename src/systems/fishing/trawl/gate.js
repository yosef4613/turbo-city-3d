// השער של דיג הרשת: הדבר היחיד שנטען עם המשחק. פעם בשנייה — המרחק מרציף הרשת; עד 420 מ' טוען את index.js.
import { TRAWL_BERTH, TRAWL, TRAWL_FERRY } from '../../../shared/trawl.js';
export function createTrawlGate(ctx, core) {
  let m = null, p = null, t = 0, saved = null;
  function load() {
    if (!p) p = import('./index.js').then((q) => q.createTrawl(ctx, core)).then((q) => { m = q; if (saved) { q.load(saved); saved = null; } return q; }).catch((e) => { p = null; ctx.warn('ספינת הדיג לא נטענה: ' + (e && (e.stack || e.message))); return null; });
    return p;
  }
  // הגעה קלה: הסירה הקטנה של "אורות הים", מהמרינה לרציף הרשת ובחזרה. בפעם הראשונה ליד המרינה — הודעה מצדוק בטלפון
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  let told = false, ride = null, placed = false, tt = 0;
  function ferry(to, text) { if (ride || (m && m.aboard())) return; call('ui', 'fade', true, 400); ride = { t: 0.6, to, text }; }
  function ferryStep(dt) {
    if (ride && (ride.t -= dt) <= 0) { const r = ride; if (r.back) { ride = null; call('ui', 'fade', false, 500); return; } call('player', 'teleport', r.to.x, r.to.z, r.to.h); call('ui', 'toast', r.text, { kind: 'info', icon: 'anchor', ms: 3600 }); if (r.to === TRAWL_FERRY.pier) load(); r.back = 1; r.t = 0.5; return; }
    if ((tt += dt) < 1) return; tt = 0;
    if (!placed) { placed = true; const foot = () => !ride && !(m && m.aboard()) && call('player', 'mode') === 'foot', A = TRAWL_FERRY.marina, B = TRAWL_FERRY.pier;
      call('ui', 'addPlace', { id: 'trawl_ferry', name: 'סירה לרציף הרשת', sub: 'לספינת הדיג "אורות הים" · חינם', x: A.x, z: A.z, r: 3, when: foot, open: () => { ferry(B, 'הגעתם לרציף הרשת. הספינה קשורה בהמשך המזח'); return false; } });
      call('ui', 'addPlace', { id: 'trawl_ferry_back', name: 'סירה בחזרה למרינה', sub: 'חינם', x: B.x, z: B.z, r: 2.4, when: foot, open: () => { ferry(A, 'בחזרה במרינה'); return false; } }); }
    if (!told) { const p = call('player', 'position'); if (p && Math.hypot(p.x - TRAWL_FERRY.marina.x, p.z - TRAWL_FERRY.marina.z) < 170) { told = true; call('ui', 'phoneMessage', 'tr_tzadok', 'כאן צדוק, הקברניט של "אורות הים". אני יוצא לדוג ברשת, וחסרות לי שתי ידיים. במרינה, ליד המזח השני, יש סירה שמביאה ישר אליי. חינם.', {}); } }
  }
  return {
    load, get: () => m,
    trips: () => (m ? m.trips() : (saved && saved.trips) | 0),
    update(dt) { ferryStep(dt); if (m) { m.update(dt); return; } if ((t += dt) < 1) return; t = 0; const P = ctx.api('player').position(); if (P && Math.hypot(P.x - TRAWL_BERTH.x, P.z - TRAWL_BERTH.z) < TRAWL.load) load(); },
    frame(alpha, real) { if (m) m.frame(alpha, real); },
    save: () => { const o = m ? m.save() : saved; return told ? { ...(o || { v: 1 }), told: 1 } : o; }, load_(s) { told = !!(s && (s.told || s.trips)); if (m) m.load(s); else saved = s && typeof s === 'object' ? s : null; },
    snapshot: () => (m ? m.state() : null), dispose() { call('ui', 'removePlace', 'trawl_ferry'); call('ui', 'removePlace', 'trawl_ferry_back'); if (m) m.dispose(); m = null; },
  };
}
