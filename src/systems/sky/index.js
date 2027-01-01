// השמיים (r9-sky): מצנחים, כדורים פורחים וספינת האוויר של טורבו. כאן רק המעטפת: מה שנשמר, השערים (מתי טוענים מה) וה-api.
// הקוד הכבד נטען כשצריך: main.js — המצנח, הלוח, החנות והאתגרים · balloon/ — הכדורים · ship/ — ספינת האוויר.
// השמירה: chute {have, model, color} · balloon {have, model, color} · n — מונים · medals — מדליות · photos — אלבום האוויר · story — שלב סיפור הצד.
import { isShabbat } from '../../shared/shabbat.js';
import { warmShip } from './ship/mats.js';

export const SKY_API = ['busy', 'abort', 'tryJump', 'keys', 'state', 'info', 'photoList'];
const fresh = () => ({ chute: null, balloon: null, n: { jumps: 0, soft: 0, water: 0, roof: 0, flights: 0, ship: 0, high: 0, helm: 0, tours: 0 }, medals: {}, photos: [], story: 0, told: 0 });
const int = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0), isO = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

export default function create() {
  let ctx = null, main = null, loading = null, tick = 0; const store = fresh();
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  /** טוען את main.js פעם אחת (המצנח, הלוח, השיידרים) */
  function load() {
    if (!loading) loading = import('./main.js').then(async (m) => { const q = m.createMain({ ctx, store, call, holy: () => isShabbat() }); await q.init(); main = q; return q; }).catch((e) => { loading = null; ctx.warn('השמיים: ' + (e && (e.stack || e.message))); return null; });
    return loading;
  }
  const api = {
    /** יוסף עכשיו באוויר (מצנח, סל, ספינה) או על גג אחרי נחיתה: 'chute' | 'roof' | 'balloon' | 'ship' | false */
    busy: () => (main ? main.busy() : false),
    abort: (why) => (main ? main.abort(why) : false),
    /** E בכלי טיס באוויר: קופצים אם יש מצנח. true — קפצנו (או שהוסבר למה לא) */
    tryJump: (vid) => (main ? main.tryJump(vid) : (load(), false)),
    keys: () => (main ? main.keys() : null),
    state: () => (main ? main.state() : null),
    info: () => ({ ...store, n: { ...store.n }, medals: { ...store.medals }, ready: !!main }),
    /** כדורים וספינת האוויר שבשמיים עכשיו, לאלבום של מצלמת הטלפון */
    photoList: () => (main ? main.photoList() : []),
    /** "טיסות בכדור פורח" בבעלות השחקן (economy/assets.js): השיט חינם */
    owned: () => !!call('economy', 'own', 'balloons'),
    spots: () => spots.map((s) => ({ ...s })),
    load, main: () => main,
  };
  const spots = [];
  return {
    id: 'sky', needs: ['vehicles', 'player', 'economy', 'ui', 'air'],
    async init(c) {
      ctx = c; if (ctx.params && ctx.params.get('sky') === '0') return;
      call('render', 'add', warmShip());
      const D = await ctx.data.json('sky/sky.json'); for (const s of D.spots) spots.push(s);
      ctx.on('air:enter', () => load());
      ctx.on('decks:open', () => load());
      ctx.on('sky:helm', (e) => { if (e && e.on) store.n.helm++; }); ctx.on('sky:tour', () => { store.n.tours++; });
      ctx.on('core:loaded', () => { if (main) main.loaded(); });
    },
    update(dt) {
      if (main) { main.update(dt); return; }
      if ((tick += dt) < 1 || !spots.length) return; tick = 0;
      const p = call('player', 'position'); if (p) for (const s of spots) if ((s.x - p.x) ** 2 + (s.z - p.z) ** 2 < s.r * s.r) { load(); break; }
    },
    frame(alpha, real) { if (main) main.frame(alpha || 0, real || 0.016); },
    save: () => ({ v: 1, ...store, n: { ...store.n }, medals: { ...store.medals }, photos: store.photos.slice(0, 24) }),
    load(s) {
      if (main && main.busy()) main.abort('load'); Object.assign(store, fresh()); if (!isO(s)) return;
      for (const k of ['chute', 'balloon']) if (isO(s[k]) && typeof s[k].model === 'string') store[k] = { model: s[k].model, color: String(s[k].color || 'gold') };
      if (isO(s.n)) for (const k of Object.keys(store.n)) store.n[k] = int(s.n[k]);
      if (isO(s.medals)) for (const [k, v] of Object.entries(s.medals)) if (int(v)) store.medals[k] = Math.min(3, int(v));
      if (Array.isArray(s.photos)) store.photos = s.photos.filter((x) => typeof x === 'string').slice(0, 24);
      store.story = int(s.story); store.told = int(s.told);
    },
    snapshot: () => ({ ready: !!main, busy: api.busy(), jumps: store.n.jumps }),
    dispose() { if (main) main.dispose(); main = null; },
    api,
  };
}
/** הגיבוי: אין טיסות, והכול מחזיר "לא" */
export function fallback() {
  return { id: 'sky', needs: ['player'], init() {}, update() {}, save: () => ({}), load() {}, snapshot: () => ({ fallback: true }), api: { busy: () => false, abort: () => false, tryJump: () => false, keys: () => null, state: () => null, info: () => ({ fallback: true, n: {}, medals: {}, photos: [] }), photoList: () => [], owned: () => false, spots: () => [], load: async () => null, main: () => null } };
}
