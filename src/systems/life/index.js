// החיים ברחוב (r8-life): אירועים קטנים שקורים ליד השחקן ואפשר להצטרף אליהם (events.js, scenes.js), ואנשים שעושים דברים —
// בעלי חנויות, יושבים בבית קפה, אבא וילד, בחורים שמדברים, שליח על אופניים (street.js). הציור — ברשתות של הולכי הרגל.
// נטען בטעינה עצלה ב-init (קובץ המשחק הראשי לא גדל). בלי שמירה של אירוע באמצע: אחרי טעינה הרחוב רגיל.
// api: info() · startEvent(id, near) · endEvent() · scenes() · stats() · people() · setGap(sec) · setEnabled(on)
export const LIFE_API = ['info', 'startEvent', 'endEvent', 'scenes', 'stats', 'people', 'setGap', 'setEnabled', 'groups', 'site', 'street', 'actors', 'road', 'roadStart', 'roadEnd', 'roadPrep', 'roadList', 'roadRoute', 'roadMem', 'roadReset'];
const EMPTY = { info: null, startEvent: false, endEvent: false, scenes: [], stats: null, people: 0, setGap: false, setEnabled: false, groups: [], site: null, street: null, actors: [], road: null, roadStart: false, roadEnd: false, roadPrep: false, roadList: [], roadMem: null, roadRoute: null, roadReset: false };
export default function create() {
  let inst = null, saved = null; const api = {};
  for (const k of LIFE_API) api[k] = (...a) => (inst ? inst.api[k](...a) : Array.isArray(EMPTY[k]) ? [] : EMPTY[k]);
  api.snapshot = () => (inst ? inst.snapshot() : { ready: false });
  return {
    id: 'life', needs: ['city', 'player', 'peds', 'ui'],
    async init(ctx) {
      if (ctx.params && ctx.params.get('life') === '0') return; // להשוואת מהירות
      const { createLife } = await import('./sim.js');
      const s = createLife(ctx); if (await s.init()) { inst = s; if (saved) s.load(saved); }
    },
    update(dt) { if (inst) inst.update(dt); },
    frame() { if (inst) inst.frame(); },
    save() { return inst ? inst.save() : saved || {}; },
    load(s) { if (inst) inst.load(s); else saved = s; },
    snapshot: api.snapshot,
    dispose() { if (inst) { inst.dispose(); inst = null; } },
    api,
  };
}
/** הגיבוי: רחוב בלי אירועים (העיר והולכי הרגל עובדים כרגיל) */
export function fallback() {
  const api = {}; for (const k of LIFE_API) api[k] = () => (Array.isArray(EMPTY[k]) ? [] : EMPTY[k]);
  api.snapshot = () => ({ ready: false, fallback: true });
  return { id: 'life', needs: ['city', 'player', 'peds', 'ui'], init() {}, update() {}, save: () => ({}), load() {}, snapshot: api.snapshot, api };
}
