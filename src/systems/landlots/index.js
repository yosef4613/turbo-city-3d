// החניונים של שדה התעופה חיים (r10-landside): הסעות בין החניונים לטרמינל, רכבים שנכנסים ויוצאים, מחסומים, כרטיס ותשלום, והשכרת רכב.
// הפריסה: shared/landlots.js. הקוד (live.js) נטען בהתקרבות הראשונה; רחוק מהשדה — בדיקת מרחק אחת בשנייה, ושום רכב לא נוסע. ‏?landlots=0 — כבוי.
// api: runs() · shuttles() · ride(k) · rent() · ticket() · drawn() — הרכבים לשכבה הרחוקה של traffic · send(lot, dir) — לבדיקות
const BOX = [1310, 3285, 2760, 3372], NEAR = 320;
export const distTo = (p) => Math.hypot(Math.max(0, BOX[0] - p.x, p.x - BOX[2]), Math.max(0, BOX[1] - p.z, p.z - BOX[3]));
export default function create() {
  let ctx = null, live = null, loading = null, t = 0, on = true, near = false, saved = null; const none = [];
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const load = () => (loading = loading || import('./live.js').then((m) => { live = m.createLive(ctx); if (saved) live.load(saved); return live; }).catch((e) => { loading = null; on = false; ctx.warn('חניוני השדה לא נטענו: ' + (e && (e.stack || e.message))); return null; }));
  return {
    id: 'landlots', needs: ['city', 'vehicles', 'player'],
    init(c) { ctx = c; if (ctx.params && ctx.params.get('landlots') === '0') on = false; },
    update(dt) {
      if (!on) return;
      if ((t += dt) > 1) { t = 0; const p = call('player', 'position'), W = ctx.api('world'); near = !!p && !!(W && W.poi && W.poi('air_p3')) && distTo(p) < NEAR; if (near && !live) load(); }
      if (live && (near || live.busy())) live.update(dt, near);
    },
    save: () => (live ? live.save() : saved || {}), load(s) { saved = s || null; if (live) live.load(s || {}); else if (s && s.rent) load(); /* רכב שכור: הפיקדון חוזר גם רחוק מהשדה */ },
    snapshot: () => ({ near, runs: live ? live.runs().length : 0 }), dispose() { if (live) live.dispose(); live = null; },
    api: { ready: load, drawn: () => (live ? live.drawn() : none), runs: () => (live ? live.runs() : []), shuttles: () => (live ? live.shuttles() : []), ride: (k) => (live ? live.ride(k) : false), rent: () => (live ? live.rent : null), ticket: () => (live ? live.ticket() : null), pay: () => (live ? live.pay() : false), send: async (lot, dir) => { await load(); return live ? live.send(lot, dir) : false; }, setEnabled(k) { on = !!k; if (!on && live) live.clear(); return on; } },
  };
}
/** הגיבוי: חניונים שקטים */
export function fallback() { return { id: 'landlots', needs: [], init() {}, update() {}, save: () => ({}), load() {}, snapshot: () => ({ fallback: true }), api: { ready: async () => null, drawn: () => [], runs: () => [], shuttles: () => [], ride: () => false, rent: () => null, ticket: () => null, pay: () => false, send: async () => false, setEnabled: () => false } }; }
