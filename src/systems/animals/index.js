// בעלי החיים של העיר (r7-animals): יונים, ציפורים קטנות ולהקה בשמיים, חתולי רחוב, כלבים עם הבעלים, שחפים, דולפינים ופרפרים.
// כל מין — InstancedMesh אחד, וכולם באותו חומר (material.js); לכל היותר MAX_DRAWS מינים בתמונה. אף חיה לא נפגעת: היא בורחת בזמן.
// הקוד הכבד (sim.js והדגמים) נטען בטעינה עצלה ב-init, והחומר מתקמפל במסך הטעינה יחד עם שאר הסצנה.
// api: count(kind?) · list(kind?) · near(x, z, r) · setEnabled(on) · place(kind, x, z) · sites() · audit() · snapshot() · setCull(on)
export const ANIMALS_API = ['count', 'list', 'near', 'setEnabled', 'place', 'sites', 'audit', 'setCull', 'dolphins', 'drawn', 'photoShape', 'pet'];
const EMPTY = { count: 0, list: [], near: [], setEnabled: false, place: null, sites: null, audit: null, setCull: false, dolphins: null, drawn: [], photoShape: null, pet: null };

const empty = (k) => (Array.isArray(EMPTY[k]) ? [] : EMPTY[k]);
export default function create() {
  let inst = null, saved = null, wild = null; const api = {};
  for (const k of ANIMALS_API) api[k] = (...a) => (inst ? inst.api[k](...a) : empty(k));
  // הטבע של הצפון (r8-north, north_wild.js): wild() — מצב לבדיקות; photoList / photoShape — אלבום הטלפון
  api.wild = () => (wild ? wild.api : null); api.photoList = (x, z, r) => (wild ? wild.api.photoList(x, z, r) : null); /* null — עמודי הצפון לא מוצגים */ api.photoShape = (k) => (wild && wild.api.photoShape(k)) || (inst ? inst.api.photoShape(k) : null); // קודם הצפון, ואז חיות העיר (r8-goals)
  api.snapshot = () => (inst ? inst.snapshot() : { ready: false });
  return {
    id: 'animals', needs: ['city', 'player', 'peds'],
    async init(ctx) {
      if (ctx.params && ctx.params.get('animals') === '0') return; // להשוואת מהירות
      const { createAnimals } = await import('./sim.js');
      const s = createAnimals(ctx); if (s.init()) { inst = s; if (saved) inst.api.pet('load', saved); }
      if (inst && ctx.api('world').data().north) { try { wild = (await import('./north_wild.js')).createWild(ctx); } catch (e) { ctx.warn('חיות הצפון לא נטענו: ' + (e && e.message)); } }
    },
    update(dt) { if (inst) inst.update(dt); if (wild) wild.update(dt); },
    frame(alpha) { if (inst) inst.frame(alpha); if (wild) wild.frame(); },
    save() { return inst ? inst.api.pet('save') || {} : saved || {}; }, load(s) { saved = s || null; if (inst) inst.api.pet('load', saved); }, // הכלב של יוסף (pet.js)
    snapshot() { return api.snapshot(); },
    dispose() { if (inst) { inst.dispose(); inst = null; } if (wild) { wild.dispose(); wild = null; } },
    api,
  };
}
/** הגיבוי: בלי בעלי חיים (העיר עובדת כרגיל) */
export function fallback() {
  const api = {}; for (const k of ANIMALS_API) api[k] = () => empty(k);
  api.wild = () => null; api.photoList = () => []; api.photoShape = () => null; api.snapshot = () => ({ ready: false, fallback: true });
  return { id: 'animals', needs: ['city', 'player', 'peds'], init() {}, update() {}, save: () => ({}), load() {}, snapshot: api.snapshot, api };
}
