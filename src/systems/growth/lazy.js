// מוסך טורבו גדל — מעטפת בטעינה עצלה (כמו npc/lazy.js): הקוד (index.js, והבניינים ב-world3d.js) נטען ב-init בקובץ נפרד,
// כך שגרף הקבצים של המשחק בעלייה לא משתנה (ייבוא סטטי מ-registry שינה את חלוקת הקבצים ואת סדר האתחול של city).
// ה-api יציב מרגע היצירה (בדיקת החוזה) ומעביר אל המימוש אחרי init.
const API = ['stage', 'info', 'stages', 'invest', 'grant', 'pois', 'poi', 'index', 'lot', 'site', 'setStage', 'finishBuild', 'fleet', 'interior', 'story', 'solidAt', 'holdLift', 'holdFleet', 'liftHeld', 'liftSlot'];
const EMPTY = { stage: 1, stages: [], pois: [], invest: { ok: false, reasons: ['טוען…'] }, finishBuild: false, setStage: 1, solidAt: false, liftHeld: false };

export default function create() {
  let inst = null, pending = null;
  const api = {};
  for (const k of API) {
    api[k] = (...a) => {
      if (!inst) { const v = EMPTY[k]; return Array.isArray(v) ? [] : v === undefined ? null : v; }
      return inst.api[k](...a);
    };
  }
  return {
    id: 'growth',
    needs: ['world', 'economy'],
    async init(ctx) {
      const m = await import('./index.js');
      const i = m.default();
      await i.init(ctx);
      inst = i;
      if (pending) { i.load(pending); pending = null; }
    },
    update(dt) { if (inst) inst.update(dt); },
    frame(alpha, real) { if (inst) inst.frame(alpha, real); },
    save() { return inst ? inst.save() : pending || {}; },
    load(s) { if (inst) inst.load(s); else pending = s; },
    snapshot() { return inst ? inst.snapshot() : {}; },
    dispose() { if (inst) { const i = inst; inst = null; i.dispose(); } },
    api,
  };
}
