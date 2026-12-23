// טעינת הקוד של הפרקים (actions/ch<N>*.js): HANDLERS — סוגי שלבים, HOOKS — תוספת לשלב קיים ('m07.s2') או לכל שלב ('*').
// זמני עד שהגרסה של מכונה 68 מתמזגת (docs/v2/story_tools.md, סעיף 0) — אותו חוזה, ועוד: tick של HOOK שמחזיר 'wait' עוצר את
// השלב לצעד הזה, 'done' מסיים אותו; objective / target של HOOK גוברים כשהם לא undefined/null.
let mods = {};
try { mods = import.meta.glob('./ch*.js', { eager: true }); } catch { mods = {}; } // ב-Node (בדיקות טהורות) — אין glob
export const CH_HANDLERS = {};
const HOOKS = {};
for (const m of Object.values(mods)) {
  Object.assign(CH_HANDLERS, m.HANDLERS || {});
  for (const [k, h] of Object.entries(m.HOOKS || {})) (HOOKS[k] = HOOKS[k] || []).push(h);
}
const cache = new WeakMap();
const hooksOf = (s) => { let l = cache.get(s); if (!l) { l = [...(HOOKS['*'] || []), ...(HOOKS[s.id] || [])]; cache.set(s, l); } return l; };
export function withHooks(base) {
  const H = { ...base };
  H.enter = (M, s, st, E) => { if (base.enter) base.enter(M, s, st, E); for (const h of hooksOf(s)) if (h.enter) h.enter(M, s, st, E); };
  H.tick = (M, s, st, E, dt) => {
    for (const h of hooksOf(s)) { const r = h.tick ? h.tick(M, s, st, E, dt) : null; if (r === 'wait') return null; if (r) return r; }
    return base.tick(M, s, st, E, dt);
  };
  H.exit = (M, s, st, E) => { for (const h of hooksOf(s)) if (h.exit) h.exit(M, s, st, E); if (base.exit) base.exit(M, s, st, E); };
  H.objective = (M, s, st, E) => { for (const h of hooksOf(s)) { const o = h.objective && h.objective(M, s, st, E); if (o) return o; } return base.objective ? base.objective(M, s, st, E) : s.objective; };
  H.target = (M, s, st, E) => { for (const h of hooksOf(s)) { const o = h.target && h.target(M, s, st, E); if (o !== undefined && o !== null) return o === false ? null : o; } return base.target ? base.target(M, s, st, E) : null; };
  H.interact = (M, s, st, E) => { for (const h of hooksOf(s)) if (h.interact && h.interact(M, s, st, E)) return true; return base.interact ? base.interact(M, s, st, E) : false; };
  H.wantsInteract = (M, s, st, E) => hooksOf(s).some((h) => h.interact) || (base.wantsInteract ? base.wantsInteract(M, s, st, E) : !!s.interact);
  H.event = (M, s, st, E, type, e) => { for (const h of hooksOf(s)) if (h.event) h.event(M, s, st, E, type, e); if (base.event) base.event(M, s, st, E, type, e); };
  return H;
}
