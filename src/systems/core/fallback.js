// ליבה — גרסת הגיבוי: מצב המשחק (משחק / השהיה), שמירה אוטומטית, ו-api של שמירה וזמן.
// החוזה המלא: PLAN.md, סעיף 12.1.
const AUTOSAVE_SEC = 120;

export default function createCoreFallback() {
  let ctx = null;
  let mode = 'play';
  let sinceSave = 0; // שניות משחק מאז השמירה / הטעינה האחרונה (0 — אין מה לשמור)
  let shown = 0, noticeT = 0;

  // הילוך איטי של המשחק עצמו (לא של השעון — זה setTimeScale). חוזר לבד ל-1 אחרי sec שניות אמיתיות
  const setSimRate = (k = 1, sec = 4) => { const L = ctx && ctx.engine.loop; return L && L.setRate ? L.setRate(k, sec) : 1; };

  const setMode = (m) => {
    if (m === mode) return;
    setSimRate(1);
    const prev = mode;
    // יוצאים לתפריט הראשי — שומרים: משם סוגרים את הדף, מתחילים משחק חדש או טוענים משבצת אחרת
    if (m === 'menu') leaveSave();
    mode = m;
    ctx.engine.setPaused(m !== 'play');
    ctx.emit('core:mode', { mode: m, prev });
  };

  const canAuto = () => !!ctx.engine.persist && !ctx.engine.save.suspended;
  // שמירה ביציאה (תפריט ראשי, סגירת הדף, מעבר ללשונית אחרת) — רק אם שיחקו מאז השמירה האחרונה. בלי זה סגירה איבדה עד שתי דקות
  function leaveSave() {
    if (!canAuto() || (mode !== 'play' && mode !== 'pause') || sinceSave < 3) return;
    api.save('auto');
  }
  const onHide = () => { if (document.visibilityState === 'hidden') leaveSave(); };

  const api = {
    mode: () => mode,
    setMode,
    pause: () => setMode('pause'),
    resume: () => setMode('play'),
    togglePause: () => setMode(mode === 'play' ? 'pause' : 'play'),
    save: (slot = 'auto') => { const ok = ctx.engine.save.save(slot); if (ok && slot === 'auto') sinceSave = 0; return ok; },
    load: (slot = 'auto') => { const ok = ctx.engine.save.load(slot); if (ok) sinceSave = 0; return ok; },
    hasSave: (slot = 'auto') => ctx.engine.save.has(slot),
    time: () => ({ tod: ctx.clock.tod, day: ctx.clock.day, phase: ctx.clock.phase, label: ctx.clock.label() }),
    setTime: (h, day, exact) => ctx.clock.set(h, Number.isFinite(day) ? day : ctx.clock.day, exact === true), // day — אופציונלי (למשל "למחרת")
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
      window.addEventListener('pagehide', leaveSave);
      document.addEventListener('visibilitychange', onHide);
      ctx.on('core:ready', () => {
        if (ctx.engine.persist && !ctx.storage.persistent) ctx.engine.save.notices.push({ kind: 'blocked', text: 'הדפדפן חוסם שמירה (גלישה פרטית?) — ההתקדמות תימחק כשהדף ייסגר' });
      });
    },
    update(dt) {
      if (ctx.input.pressed('pause')) api.togglePause();
      if (mode !== 'play') return;
      sinceSave += dt;
      if (sinceSave >= AUTOSAVE_SEC && canAuto()) { api.save('auto'); sinceSave = 0; }
      // הודעות על השמירה (נפגמה / חסומה) — מוצגות כשהמשחק עצמו על המסך, גם אם קרו מאחורי מסך הטעינה או התפריט
      const N = ctx.engine.save.notices;
      if (shown < N.length && (noticeT += dt) > 1) { noticeT = -5; ctx.api('ui').toast(N[shown++].text, { kind: 'warn', icon: 'save', ms: 9000 }); }
    },
    save: () => ({}),
    load() {},
    snapshot: () => ({ mode }),
    dispose() {
      if (!ctx) return;
      ctx.engine.setPaused(false);
      window.removeEventListener('pagehide', leaveSave);
      document.removeEventListener('visibilitychange', onHide);
    },
    api,
  };
}
