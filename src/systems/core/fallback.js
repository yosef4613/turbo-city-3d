// ליבה — גרסת הגיבוי: מצב המשחק (משחק / השהיה), שמירה אוטומטית, ו-api של שמירה וזמן.
// החוזה המלא: PLAN.md, סעיף 12.1.
const AUTOSAVE_SEC = 120;

export default function createCoreFallback() {
  let ctx = null;
  let mode = 'play';
  let sinceSave = 0;

  const setMode = (m) => {
    if (m === mode) return;
    const prev = mode;
    mode = m;
    ctx.engine.setPaused(m !== 'play');
    ctx.emit('core:mode', { mode: m, prev });
  };

  const api = {
    mode: () => mode,
    setMode,
    pause: () => setMode('pause'),
    resume: () => setMode('play'),
    togglePause: () => setMode(mode === 'play' ? 'pause' : 'play'),
    save: (slot = 'auto') => ctx.engine.save.save(slot),
    load: (slot = 'auto') => ctx.engine.save.load(slot),
    hasSave: (slot = 'auto') => ctx.engine.save.has(slot),
    time: () => ({ tod: ctx.clock.tod, day: ctx.clock.day, phase: ctx.clock.phase, label: ctx.clock.label() }),
    setTime: (h, day) => ctx.clock.set(h, Number.isFinite(day) ? day : ctx.clock.day), // day — אופציונלי (למשל "למחרת")
    setTimeScale: (s) => { ctx.clock.scale = s; },
    newGame: () => false, // הגיבוי: אין משחק חדש (המלא: מוחק שמירה וטוען מחדש)
  };

  return {
    id: 'core',
    needs: [],
    alwaysUpdate: true,
    async init(c) {
      ctx = c;
    },
    update(dt) {
      if (ctx.input.pressed('pause')) api.togglePause();
      if (mode !== 'play') return;
      sinceSave += dt;
      if (sinceSave >= AUTOSAVE_SEC && !ctx.test) {
        sinceSave = 0;
        api.save('auto');
      }
    },
    save: () => ({}),
    load() {},
    snapshot: () => ({ mode }),
    dispose() { if (ctx) ctx.engine.setPaused(false); },
    api,
  };
}
