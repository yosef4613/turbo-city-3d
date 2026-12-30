// הים החי (מכונה 139, הענף r8-reef): דגים וצבי ים שרואים מלמעלה (surface.js), וצלילה חופשית מכל סירה ומחוף האי (dive/*).
// הדגים מלמעלה נבנים ומתקמפלים במסך הטעינה; הצלילה נטענת רק כשעומדים עם סירה במים או הולכים על חוף האי. ‏?sealife=0 — כבוי.
// api: fish · turtles · sites · speciesAt · jump · stats · setEnabled · dive() (התחלה, אם אפשר מכאן) · diving() · diveState() · log() — מה נאסף
export const SEALIFE_API = ['fish', 'turtles', 'sites', 'speciesAt', 'jump', 'stats', 'setEnabled', 'photoList'];
const EMPTY = { fish: [], turtles: [], sites: [], speciesAt: [], jump: false, stats: null, setEnabled: false, photoList: [] };
const empty = (k) => (Array.isArray(EMPTY[k]) ? [] : EMPTY[k]);
const fresh = () => ({ day: 0, taken: [], parts: [], met: [], shells: 0, coins: 0, dives: 0, told: false });
const NAMES = new Set(['wheel', 'bell', 'compass', 'lantern', 'anchor', 'plate']), MET = new Set(['turtle', 'ray', 'octopus', 'jelly', 'moray', 'shark']), int = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export default function create() {
  let ctx = null, surf = null, dive = null, diveP = null, tick = 0, here = null; const api = {}, store = fresh();
  for (const k of SEALIFE_API) api[k] = (...a) => (surf ? surf[k](...a) : empty(k));
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  function load() {
    if (!diveP) diveP = import('./dive/index.js').then((m) => (dive = m.createDive(ctx, store))).catch((e) => { diveP = null; ctx.warn('הצלילה לא נטענה: ' + (e && (e.stack || e.message))); return null; });
    return diveP;
  }
  // פעמיים בשנייה: סירה עומדת או חוף האי — טוענים, בונים ברקע, ומציעים F
  function gate() {
    const p = call('player', 'position'), vid = call('player', 'vehicle'); let q = null;
    if (p && Math.abs(p.kmh || 0) < 12 && !(dive && dive.active())) {
      const sea = vid ? (call('vehicles', 'telemetry', vid) || {}).kind === 'boat' && call('world', 'isWater', p.x, p.z) : p.x > 540 && p.x < 660 && p.z > 1770 && p.z < 2260 && call('player', 'mode') === 'foot';
      if (sea) { if (!dive) load(); else { dive.prepare(); q = dive.spot(); } }
    }
    if (!q && !here) return; if (q && here && Math.hypot(q.x - here.x, q.z - here.z) < 1.5 && here.from === q.from) return; const had = !!here; here = q;
    if (!q) { call('ui', 'removePlace', 'dive'); return; }
    if (!had || q) call('ui', 'addPlace', { id: 'dive', name: 'לצלול', sub: q.from === 'boat' ? 'הסירה מחכה למעלה' : 'השונית של האי', x: p.x, z: p.z, r: 6, when: () => !!here && !(dive && dive.active()), open: () => { const s = dive && dive.spot(); if (s) dive.start(s); return false; } });
  }
  api.dive = () => (dive ? dive.start() : false); api.loadDive = () => load().then((d) => (d ? d.prepare().then(() => d) : null)); api.diving = () => !!(dive && dive.active()); api.diveState = () => (dive ? dive.state() : null);
  api.log = () => ({ ...store, taken: store.taken.length, parts: store.parts.slice(), met: store.met.slice() });
  return {
    id: 'sealife', needs: ['render', 'world', 'player', 'fishing'],
    async init(c) {
      ctx = c; if (ctx.params && ctx.params.get('sealife') === '0') return;
      const [{ createSurface }, sp] = await Promise.all([import('./surface.js'), ctx.data.json('fishing/species.json')]);
      surf = createSurface(ctx); surf.init(ctx.api('world').data(), ctx.api('fishing').spots(), sp.species);
    },
    update(dt) { if (!surf) return; if (dive) dive.update(dt); if (dive && dive.active()) return; surf.update(dt); if ((tick += dt) > 0.5) { tick = 0; gate(); } },
    frame(alpha, real) { if (surf) surf.frame(real || 0.016); },
    save: () => ({ v: 1, ...store, taken: store.taken.slice(), parts: store.parts.slice(), met: store.met.slice() }),
    load(s) {
      if (dive && dive.active()) dive.stop(true); Object.assign(store, fresh()); if (!s || typeof s !== 'object') return;
      for (const k of ['day', 'shells', 'coins', 'dives']) store[k] = int(s[k]); store.told = !!s.told;
      if (Array.isArray(s.taken)) store.taken = s.taken.filter((x) => typeof x === 'string').slice(0, 200); if (Array.isArray(s.parts)) store.parts = [...new Set(s.parts.filter((x) => NAMES.has(x)))]; if (Array.isArray(s.met)) store.met = [...new Set(s.met.filter((x) => MET.has(x)))];
    },
    snapshot: () => ({ ready: !!surf, ...(surf ? surf.stats() : {}), diving: api.diving() }),
    dispose() { if (dive) dive.dispose(); dive = null; if (surf) surf.dispose(); surf = null; if (ctx) call('ui', 'removePlace', 'dive'); },
    api,
  };
}
/** הגיבוי: ים בלי דגים */
export function fallback() {
  const api = { dive: () => false, loadDive: async () => null, diving: () => false, diveState: () => null, log: () => ({ ...fresh(), taken: 0 }) }; for (const k of SEALIFE_API) api[k] = () => empty(k);
  return { id: 'sealife', needs: ['render'], init() {}, update() {}, save: () => ({}), load() {}, snapshot: () => ({ ready: false, fallback: true }), api };
}
