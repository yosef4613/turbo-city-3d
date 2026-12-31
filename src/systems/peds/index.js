// הולכי הרגל (peds) — אנשים רגילים על המדרכות בכל העיר: גברים, בחורים וילדים, הולכים, חוצים במעברי חצייה בירוק,
// יושבים על ספסלים, מחכים בתחנות, נכנסים ויוצאים מחנויות, ומגיבים לשחקן (מתחמקים, מסתכלים כשצופרים).
// נבנים רק סביב השחקן; ציור ב-InstancedMesh (שתי רמות פירוט, קריאה אחת לכל רמה). הקוד הכבד (sim.js, graph.js, mesh.js)
// נטען בטעינה עצלה ב-init — קובץ המשחק הראשי לא גדל. ה-api יציב מרגע היצירה ומעביר אל המימוש אחרי init.
// api: count() · near(x, z, r) · list() · get(id) · snapshot() · setDensity(d) · density() · setEnabled(on) · audit() · place(x, z) ·
//      zebras() — מעברי החצייה הפעילים, לתנועה · graphStats() · crossings(x, z, r) · setCull(on) (בדיקות עם מצלמה מוחלפת)
export const PEDS_API = ['count', 'near', 'list', 'get', 'setDensity', 'density', 'setEnabled', 'audit', 'place', 'graphStats', 'crossings', 'setCull', 'keepClear', 'walkY', 'zebras', 'setGuests', 'setWalkers', 'setCrowd', 'hideIn', 'setBlocks', 'sidewalk', 'along', 'raining', 'clearZone', 'admire'];
const EMPTY = { count: 0, near: [], list: [], get: null, setDensity: 0, density: 0, setEnabled: false, audit: null, place: null, graphStats: null, crossings: [], setCull: false, keepClear: null, setGuests: false, setWalkers: false, setCrowd: false, walkY: null, zebras: [], setBlocks: false, sidewalk: null, along: null, raining: false, clearZone: null, admire: [] };

export default function create() {
  let inst = null;
  let ctx = null;
  const api = {};
  for (const k of PEDS_API) api[k] = (...a) => { if (!inst) { const v = EMPTY[k]; return Array.isArray(v) ? [] : v; } return inst.api[k](...a); };
  api.snapshot = () => (inst ? inst.snapshot() : { ready: false });
  return {
    id: 'peds',
    needs: ['city', 'player'],
    async init(c) {
      ctx = c;
      const { createPedSim } = await import('./sim.js');
      const s = createPedSim(ctx);
      if (!s.init()) { ctx.log && ctx.log('הולכי רגל: אין רשת כבישים (גיבוי של city) — בלי הולכי רגל'); return; }
      inst = s;
      const R = ctx.api('render');
      const rq = () => { const q = R && R.quality ? R.quality() : null; return q === 'high' || q === 'medium' || q === 'low' ? q : ctx.settings.get('quality'); };
      s.setQuality(rq());
      ctx.on('render:quality', (e) => { if (e && e.level) s.setQuality(e.level); });
      ctx.on('settings:changed', (e) => { if (e && e.key === 'quality') s.setQuality(rq()); });
      // נכנסים לבית / לטרמינל / למצב שבו העולם מוסתר — בלי הולכי רגל עד שיוצאים (בדיקה זולה כל שנייה)
    },
    update(dt) { if (inst) inst.update(dt); },
    frame() { if (inst) inst.frame(); },
    save() { return {}; },
    load() {},
    snapshot() { return inst ? inst.snapshot() : { ready: false }; },
    dispose() { if (inst) { inst.dispose(); inst = null; } },
    api,
  };
}
