// ליבה — גרסת הגיבוי: מצב המשחק (משחק / השהיה), שמירה אוטומטית, ו-api של שמירה וזמן.
// החוזה המלא: PLAN.md, סעיף 12.1.
const AUTOSAVE_SEC = 120;

export default function createCoreFallback() {
  let ctx = null;
  let mode = 'play';
  let sinceSave = 0;

  // הילוך איטי של המשחק עצמו (לא של השעון — זה setTimeScale). חוזר לבד ל-1 אחרי sec שניות אמיתיות
  const setSimRate = (k = 1, sec = 4) => { const L = ctx && ctx.engine.loop; return L && L.setRate ? L.setRate(k, sec) : 1; };

  const setMode = (m) => {
    if (m === mode) return;
    setSimRate(1);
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
    setSimRate, // (k: 0.2–1, sec: עד 6) → הקצב בפועל. השהיה, טעינה, כישלון והפסקת משימה — מיד 1
    simRate: () => (ctx && ctx.engine.loop && ctx.engine.loop.rate) || 1,
    newGame: () => false, // הגיבוי: אין משחק חדש (המלא: מוחק שמירה וטוען מחדש)
  };

  return {
    id: 'core',
    needs: [],
    alwaysUpdate: true,
    async init(c) {
      ctx = c;
      for (const t of ['mission:failed', 'core:loaded', 'opening:newgame']) ctx.on(t, () => setSimRate(1)); // abort פולט mission:failed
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
