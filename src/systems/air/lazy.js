// טורבו אוויר — מעטפת בטעינה עצלה (כמו growth/lazy.js): הקוד נטען ב-init בקובץ נפרד, וה-api יציב מרגע היצירה.
import fallback from './fallback.js';
export default function create() {
  const EMPTY = fallback().api, api = {}; let inst = null, pending, has = false;
  for (const k of [...Object.keys(EMPTY), 'pullOut', 'pushIn', 'license', 'examBlock', 'quizOk', 'paid', 'lessonDone', 'best', 'modelPanel', 'openCatalog', 'toast', 'grant', 'prepare', 'work']) api[k] = (...a) => (inst ? inst.api[k](...a) : EMPTY[k] ? EMPTY[k](...a) : null);
  return {
    id: 'air', needs: ['player', 'economy'],
    async init(ctx) { const m = await import('./index.js'), i = m.default(); await i.init(ctx); inst = i; if (has) { i.load(pending); has = false; } },
    update(dt) { if (inst) inst.update(dt); }, frame(a, r) { if (inst && inst.frame) inst.frame(a, r); },
    save() { return inst ? inst.save() : has ? pending : null; }, load(s) { if (inst) inst.load(s); else { pending = s; has = true; } },
    snapshot() { return inst ? inst.snapshot() : {}; }, dispose() { if (inst) { const i = inst; inst = null; i.dispose(); } }, api,
  };
}
