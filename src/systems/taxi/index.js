// מוניות טורבו (r10-taxi; הבעלים, 1.1.2027: "אפשר להזמין מונית ולקפוץ את הנסיעה ולהגיע מהר לכל נקודה במפה?", "2 אופציות לצפות בנסיעה או
// להגיע מיד"). מזמינים מהטלפון, מהמפה או מדלפק הטרמינל, בוחרים יעד, ובוחרים: לשבת ולצפות בנסיעה, או להגיע מיד.
// כאן רק המעטפת: הכללים, המחיר ומה שנשמר. המסך (hall.js) והנסיעה (ride.js) נטענים כשמזמינים. בלי מונית — שום עבודה בשום צעד.
//   open({ dest? }) — המסך · order(dest, 'watch' | 'now') → { ok, reason } · quote(dest) · reason() · arrive() · stopHere() · abort(why)
//   dest: { name, x, z, nx?, nz? — הכיוון מהדלת אל הרחוב, via? — הנקודה בכביש, id? }
const BASE = 12, PER_KM = 6, NOW = 1.5, SPEED = 7.5; // הפתיחה — כמו המחיר שכתוב בדלפק של הטרמינל (airport/terminal/plan.js · TAXI_BASE)
const PICK_R = 250, SHORE = 260; // עד כמה רחוק מהכביש מזמינים · מכאן והלאה, כשיש ים באמצע — זה אי
const isO = (o) => !!o && typeof o === 'object' && !Array.isArray(o), fin = Number.isFinite;

export const TAXI_API = ['open', 'order', 'quote', 'reason', 'arrive', 'stopHere', 'abort', 'busy', 'keys', 'state', 'recent'];

export default function create() {
  let ctx = null, ride = null, loading = null, hall = null, hallP = null, K = null; const store = { recent: [], n: 0 };
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const toast = (t, o) => call('ui', 'toast', t, { kind: 'info', icon: 'taxi', ...o });
  const kerb = () => K || (K = call('economy', 'kerb') || null);

  // ---------- הכללים ----------
  /** למה אי אפשר להזמין עכשיו, או null */
  function reason() {
    if (ride && ride.aboard()) return 'המונית כבר איתך';
    if ((call('police', 'wanted') || 0) > 0) return 'המשטרה מחפשת אותך, ואין נהג שייקח אותך עכשיו. מתרחקים מהניידות, ואז מזמינים';
    if (kerb() && kerb().indoors()) return 'יוצאים לרחוב, והמונית תגיע';
    const vid = call('player', 'vehicle'), v = vid && call('vehicles', 'get', vid), sp = v ? call('vehicles', 'spec', v.type) || {} : {};
    if (sp.kind === 'air' || call('player', 'mode') === 'sky') return 'באוויר אין מוניות. נוחתים, ואז מזמינים';
    if (sp.kind === 'boat' || call('sealife', 'diving')) return 'בים אין מוניות. עולים לחוף, ואז מזמינים';
    const park = call('city', 'funpark'); if ((park && park.riding && park.riding()) || call('player', 'platform') || call('player', 'puppetOn')) return 'לא מכאן. יורדים לרחוב, ואז מזמינים';
    const mis = call('missions', 'taxiRule'); if (mis) return mis;
    if (call('ui', 'isCine') || call('player', 'controlEnabled') === false) return 'עוד רגע, ואז מזמינים';
    if (v && Math.abs(v.kmh || 0) > 12) return 'עוצרים את הרכב, ואז מזמינים מונית';
    return null;
  }

  // ---------- הדרך והמחיר ----------
  const wet = (x, z) => !!call('world', 'isWater', x, z) && !(call('world', 'raycastGround', x, z) > (call('world', 'waterLevel', x, z) || 0) + 0.1);
  /** הנקודה בכביש שממנה מגיעים למקום: { x, z, h, d — כמה מ' ברגל }, או null: אי בלי כביש, או רחוק מכל כביש */
  function roadOf(p, r = 600) {
    const near = p.via || p, q = call('world', 'nearestRoad', near.x, near.z, r); if (!q || !fin(q.x)) return null;
    const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > SHORE) for (let k = 8; k < d - 8; k += 8) if (wet(q.x + ((p.x - q.x) * k) / d, q.z + ((p.z - q.z) * k) / d)) return null; // מלון על המים עם גשר קצר — עד הגשר
    return { x: q.x, z: q.z, h: q.heading, d };
  }
  /** הדרך בכביש מ-a אל המקום: { m, road }. שביל עפר שאין בו תנועה — עד הכביש הקרוב שיש בו */
  function wayOf(a, b) {
    if (!a || !b) return null; let m = call('traffic', 'wayTo', a, b); if (m != null) return { m, road: b };
    for (const r of [50, 100, 160, 230]) for (let i = 0; i < 12; i++) { const q = call('world', 'nearestRoad', b.x + Math.sin(i * 0.5236) * r, b.z - Math.cos(i * 0.5236) * r, 30); if (!q) continue; const c = { x: q.x, z: q.z, h: q.heading, r: 20 }; m = call('traffic', 'wayTo', a, c); if (m != null) return { m, road: { ...c, d: (b.d || 0) + r } }; }
    return null;
  }
  const own = () => !!call('economy', 'own', 'co_taxi');
  /** { km, watch, now — המחירים, free — החברה שלך, road — המונית מגיעה עד ליד המקום, ferry — אי: עד הרציף, walk — מ' ברגל מהכביש, pick — המונית אוספת מכאן, near } */
  function quote(dest) {
    const P = call('player', 'position'); if (!P || !dest || !fin(dest.x + dest.z)) return null;
    const a = roadOf(P, PICK_R), w = a && wayOf(a, roadOf(dest)), m = w ? w.m : null, line = Math.hypot(dest.x - P.x, dest.z - P.z), free = own();
    const pier = m == null && a ? ferry() : null, mp = pier ? call('traffic', 'wayTo', a, pier) : null, km = Math.max(0.1, (m != null ? m : line * 1.3) / 1000), cost = (k) => BASE + PER_KM * k;
    return { km, line, near: line < 60, free, pick: !!a, road: m != null, at: w && w.road, ferry: mp != null ? pier : null, walk: w ? Math.round(w.road.d) : 0, way: m != null ? m : mp, mins: Math.max(1, Math.round((m != null ? m : mp || 0) / SPEED / 60)),
      watch: free ? 0 : Math.round(cost(m != null ? km : (mp || 0) / 1000)), now: free ? 0 : Math.round(cost(km) * NOW) };
  }
  /** הרציף שממנו יוצאים לאיים */
  function ferry() { const R = call('city', 'rooms'), d = R && R.has && R.has('ferry') && R.door('ferry'); if (!d || !fin(d.x)) return null; const q = roadOf(d); return q && { ...q, name: 'מסוף המעבורת', door: { x: d.x, z: d.z } }; }
  const fare = (q, k, now) => (q.free ? 0 : Math.round(now ? q.now - (q.now - q.watch) * k : BASE + (q.watch - BASE) * k)); // k — כמה מהדרך כבר נסעו; "להגיע עכשיו" באמצע — רק ההפרש על מה שנשאר

  // ---------- ההזמנה ----------
  function load() { if (!loading) loading = import('./ride.js').then((m) => (ride = m.createRide({ ctx, call, toast, kerb, roadOf, wet, fare, store, done: remember }))).catch((e) => { loading = null; ctx.warn('מונית: ' + (e && (e.stack || e.message))); return null; }); return loading; }
  function remember(d) { if (!d || !d.name) return; store.recent = [{ id: d.id || null, name: String(d.name).slice(0, 60), x: Math.round(d.x * 10) / 10, z: Math.round(d.z * 10) / 10, ...(fin(d.nx) ? { nx: d.nx, nz: d.nz } : null) }, ...store.recent.filter((q) => Math.hypot(q.x - d.x, q.z - d.z) > 12)].slice(0, 6); }
  function order(dest, mode = 'watch') {
    const why = reason(); if (why) return { ok: false, reason: why };
    const q = quote(dest); if (!q) return { ok: false, reason: 'עוד רגע, ואז מזמינים' };
    if (q.near) return { ok: false, reason: 'המקום ממש לידך. אפשר ללכת ברגל' };
    if (mode === 'watch' && (!q.pick || (!q.road && !q.ferry))) return { ok: false, reason: 'אין לשם כביש. אפשר להגיע מיד' };
    const need = mode === 'now' ? q.now : q.watch; if (!call('economy', 'can', need)) return { ok: false, reason: `חסרים לך ₪${Math.ceil(need - (call('economy', 'money') || 0))} לנסיעה הזאת` };
    store.n++; const go = { ...dest }; if (ctx.sync && ride) ride.start(go, mode, q); else load().then((r) => r && r.start(go, mode, q)); return { ok: true, quote: q };
  }
  async function open(o = {}) {
    if (!hallP) hallP = import('./hall.js').then((m) => (hall = m.createHall({ ctx, call, toast, quote, reason, order: (d, m2) => order(d, m2), store }))).catch((e) => { hallP = null; ctx.warn('מסך המוניות: ' + (e && (e.stack || e.message))); return null; });
    load(); const H = hall || (await hallP); return H ? H.open(o) : false;
  }

  const api = {
    open, order, quote, reason, recent: () => store.recent.map((q) => ({ ...q })),
    arrive: () => (ride ? ride.arrive() : false), stopHere: () => (ride ? ride.stopHere() : false), abort: (why) => (ride ? ride.abort(why) : false),
    busy: () => !!ride && ride.busy(), keys: () => (ride ? ride.keys() : null), state: () => (ride ? ride.state() : null), load, hall: () => (hall ? hall.state() : null), roadOf,
  };
  return {
    id: 'taxi',
    init(c) { ctx = c; ctx.on('sky:cut', () => { if (ride) ride.abort('moved'); }); },
    update(dt) { if (ride) ride.update(dt); },
    frame(alpha, real) { if (ride) ride.frame(alpha || 0, real || 0.016); },
    save: () => ({ v: 1, recent: store.recent, n: store.n }),
    load(s) {
      if (ride) ride.abort('load'); store.recent = []; store.n = 0; if (!isO(s)) return; store.n = fin(s.n) && s.n > 0 ? Math.floor(s.n) : 0;
      if (Array.isArray(s.recent)) store.recent = s.recent.filter((q) => isO(q) && typeof q.name === 'string' && fin(q.x) && fin(q.z)).slice(0, 6).map((q) => ({ id: typeof q.id === 'string' ? q.id : null, name: q.name.slice(0, 60), x: q.x, z: q.z, ...(fin(q.nx) && fin(q.nz) ? { nx: q.nx, nz: q.nz } : null) }));
    },
    snapshot: () => ({ busy: api.busy(), n: store.n, recent: store.recent.length, ride: api.state() }),
    dispose() { if (ride) ride.abort('dispose'); ride = null; },
    api,
  };
}
/** הגיבוי: אין מוניות, והכול מחזיר "לא" */
export function fallback() {
  const no = 'אין מוניות כרגע';
  return { id: 'taxi', init() {}, update() {}, save: () => ({}), load() {}, snapshot: () => ({ fallback: true }), dispose() {}, api: { open: () => Promise.resolve(false), order: () => ({ ok: false, reason: no }), quote: () => null, reason: () => no, recent: () => [], arrive: () => false, stopHere: () => false, abort: () => false, busy: () => false, keys: () => null, state: () => null } };
}
