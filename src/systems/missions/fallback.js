// משימות וסיפור — גרסת הגיבוי: נסיעה חופשית. מנוע שלבים מינימלי שמבין רק "הגע אל" (מקום או נקודה),
// למשימות שנרשמות ב-api.register(def) בפורמט זמן הריצה (PLAN.md, סעיף 12.8). לא קורא את data/story.
const DEFAULT_RADIUS = 25;

export default function createMissionsFallback() {
  let ctx = null;
  const defs = new Map();
  const done = new Set();
  const flags = {};
  let active = null; // { id, index, t }

  const targetOf = (step) => {
    const t = step && step.target;
    if (!t) return null;
    if (t.poi) {
      const p = ctx.api('world').poi(t.poi);
      return p ? { x: p.x, z: p.z, poi: t.poi, radius: t.radius || DEFAULT_RADIUS } : null;
    }
    return Number.isFinite(t.x) ? { x: t.x, z: t.z, radius: t.radius || DEFAULT_RADIUS } : null;
  };

  function enterStep(i) {
    const def = defs.get(active.id);
    active.index = i;
    active.t = 0;
    const step = def.steps[i];
    ctx.emit('mission:step', { id: def.id, index: i, stepId: step.id || String(i), objective: step.objective || '', target: targetOf(step) });
  }

  function finish(ok, reason) {
    if (!active) return;
    const def = defs.get(active.id);
    const id = active.id;
    active = null;
    if (ok) {
      done.add(id);
      const money = (def.reward && def.reward.money) || 0;
      if (money) ctx.api('economy').add(money, 'mission:' + id);
      ctx.emit('mission:completed', { id, reward: def.reward || {} });
    } else ctx.emit('mission:failed', { id, reason: reason || '' });
  }

  const api = {
    register(def) {
      if (!def || !def.id || !Array.isArray(def.steps) || !def.steps.length) return false;
      defs.set(def.id, def);
      return true;
    },
    list: () => [...defs.values()].map((d) => ({ id: d.id, title: d.title || d.id, chapter: d.chapter || 0, status: done.has(d.id) ? 'done' : active && active.id === d.id ? 'active' : 'available' })),
    active() {
      if (!active) return null;
      const step = defs.get(active.id).steps[active.index];
      return { id: active.id, index: active.index, stepId: step.id || String(active.index), objective: step.objective || '', target: targetOf(step), t: active.t };
    },
    start(id) {
      if (active || !defs.has(id)) return false;
      active = { id, index: 0, t: 0 };
      ctx.emit('mission:started', { id, title: defs.get(id).title || id });
      enterStep(0);
      return true;
    },
    advance() {
      if (!active) return false;
      const def = defs.get(active.id);
      if (active.index + 1 >= def.steps.length) finish(true);
      else enterStep(active.index + 1);
      return true;
    },
    complete: () => finish(true),
    fail: (reason) => finish(false, reason),
    abort: () => finish(false, 'abort'),
    isDone: (id) => done.has(id),
    available: () => [],
    trigger: () => false,
    flag: (name) => flags[name],
    setFlag(name, value) { flags[name] = value; ctx.emit('story:flag', { name, value }); },
    jobs: () => [],
    startJob: () => false,
    progress: () => ({ chapter: 0, done: [...done], flags: { ...flags } }),
  };

  return {
    id: 'missions',
    needs: ['player', 'economy'],
    async init(c) { ctx = c; },
    update(dt) {
      if (!active) return;
      active.t += dt;
      const step = defs.get(active.id).steps[active.index];
      if (step.timeLimit && active.t > step.timeLimit) return finish(false, 'time');
      const tg = targetOf(step);
      if (!tg) return;
      const p = ctx.api('player').position();
      if (p && (p.x - tg.x) ** 2 + (p.z - tg.z) ** 2 <= tg.radius * tg.radius) api.advance();
    },
    save: () => ({ done: [...done], flags: { ...flags } }),
    load(s) {
      if (s && Array.isArray(s.done)) for (const id of s.done) done.add(id);
      if (s && s.flags) Object.assign(flags, s.flags);
    },
    snapshot: () => ({ active: active ? { id: active.id, index: active.index } : null, done: done.size, registered: defs.size }),
    api,
  };
}
