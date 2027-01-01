// החניונים החיים (r9-depots): אוטובוסים ומשאיות שיוצאים ונכנסים, ונוסעים שמחכים ברציפים — רק כשהשחקן קרוב (עד 230 מ').
// הקוד עצמו (live.js) נטען בהתקרבות הראשונה; רחוק משם — בדיקת מרחק אחת בשנייה, בלי קריאות ציור. ‏?depots=0 — כבוי.
// api: runs() — מי זז עכשיו · gates() — המחסומים (0 סגור, 1 פתוח) · washing() — השטיפה (wash.js) · send(site, dir) — לבדיקות: 'out' / 'in' מיד · people() — כמה מחכים · setEnabled
import { BUSES, GATE_ARMS, STATION, TRUCKS, stW } from '../../shared/depots.js';

const MID = [[TRUCKS.id, 1040, 2436], [BUSES.id, 2060, 1080], [STATION.id, ...stW(20, 24)], ...GATE_ARMS.filter((g) => g.far).map((g) => [g.id, g.x, g.z])], NEAR = 230;
export default function create() {
  let ctx = null, live = null, loading = null, t = 0, on = true, site = null;
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const load = () => (loading = loading || import('./live.js').then((m) => (live = m.createLive(ctx))).catch((e) => { loading = null; on = false; ctx.warn('החניונים החיים לא נטענו: ' + (e && (e.stack || e.message))); return null; }));
  const none = [], api = { drawn: () => (live ? live.drawn() : none), runs: () => (live ? live.runs() : []), send: async (s, dir) => { await load(); return live ? live.send(s, dir) : false; }, people: () => (live ? live.people() : 0), gates: () => (live ? live.gates() : []), washing: () => (live ? live.washing() : null), setEnabled(k) { on = !!k; if (!on && live) live.clear(); return on; } };
  return {
    id: 'depots', needs: ['city', 'vehicles', 'player'],
    init(c) { ctx = c; if (ctx.params && ctx.params.get('depots') === '0') on = false; },
    update(dt) {
      if (!on) return;
      if ((t += dt) > 1) { t = 0; const p = call('player', 'position'); site = null; if (p) { let b = NEAR; for (const m of MID) { const d = Math.hypot(m[1] - p.x, m[2] - p.z); if (d < b) { b = d; site = m[0]; } } } if (site && !live) load(); }
      if (live) live.update(dt, site);
    },
    frame(alpha, real) { if (live && on) live.frame(real || 0.016); },
    save: () => ({}), load() { if (live) live.clear(); }, snapshot: () => ({ site, runs: live ? live.runs().length : 0 }), dispose() { if (live) live.dispose(); live = null; }, api,
  };
}
/** הגיבוי: חניונים שקטים */
export function fallback() { return { id: 'depots', needs: [], init() {}, update() {}, save: () => ({}), load() {}, snapshot: () => ({ fallback: true }), api: { drawn: () => [], runs: () => [], send: async () => false, people: () => 0, gates: () => [], washing: () => null, setEnabled: () => false } }; }
