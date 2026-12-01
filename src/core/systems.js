// מנהל המערכות: סדר לפי needs, init לכל מערכת, ומעבר אוטומטי לגרסת הגיבוי (fallback.js)
// אם init / update / frame / מאזין / קריאת api של המערכת זורקים שגיאה.
// מצבים: pending → ok | stub (המערכת המלאה עוד לא נבנתה) | fallback (עברה לגיבוי) | failed (גם הגיבוי נכשל — מושבתת).
// אירוע: 'core:system-fallback' {id, phase, error, status}

const NOOP = () => undefined;

export function topoOrder(registry) {
  const byId = new Map(registry.map((d) => [d.id, d]));
  const out = [];
  const state = new Map();
  const visit = (id, chain) => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) throw new Error('תלות מעגלית: ' + [...chain, id].join(' → '));
    const d = byId.get(id);
    if (!d) throw new Error(`מערכת לא קיימת ב-needs: ${id} (נדרשת ע"י ${chain[chain.length - 1]})`);
    state.set(id, 1);
    for (const n of d.needs || []) visit(n, [...chain, id]);
    state.set(id, 2);
    out.push(d);
  };
  for (const d of registry) visit(d.id, []);
  return out;
}

export function createSystems({ registry, bus, makeCtx, params }) {
  const order = topoOrder(registry);
  const entries = new Map();
  const forceFb = new Set((params.get('fallback') || '').split(',').filter(Boolean));
  const failInit = new Set((params.get('fail') || '').split(',').filter(Boolean));
  const failRun = new Set((params.get('failrun') || '').split(',').filter(Boolean));
  const proxies = new Map();
  let updates = 0;
  // מדידת זמן לכל מערכת (רק במצב אבחון ?diag — אחרת בלי עלות): id → { u: מ"ש update, f: מ"ש frame } מצטבר
  let timing = null;
  const now = () => performance.now();

  for (const d of order) {
    entries.set(d.id, { id: d.id, def: d, impl: null, status: 'pending', errors: [], listeners: [], switching: false, ctx: null });
  }

  function record(e, phase, err) {
    const msg = (err && (err.stack || err.message)) || String(err);
    e.errors.push({ phase, error: String(err && err.message ? err.message : err), tick: updates });
    if (e.errors.length > 20) e.errors.shift();
    console.warn(`[מערכת ${e.id}] שגיאה ב-${phase} — עוברת לגיבוי\n${msg}`);
  }

  async function toFallback(e, phase, err) {
    if (e.switching) return;
    record(e, phase, err);
    e.switching = true;
    const old = e.impl;
    let slice = null;
    try { slice = old && old.save ? old.save() : null; } catch { slice = null; }
    try { old && old.dispose && old.dispose(); } catch { /* מתעלמים */ }
    bus.offOwner(e.listeners);
    e.listeners = [];
    e.impl = null;
    if (e.status === 'fallback' || !e.def.fallback) {
      e.status = 'failed';
    } else {
      try {
        const fb = e.def.fallback();
        e.impl = fb;
        e.status = 'fallback';
        await fb.init(e.ctx);
        if (slice && fb.load) fb.load(slice);
      } catch (err2) {
        record(e, 'fallback-init', err2);
        try { e.impl && e.impl.dispose && e.impl.dispose(); } catch { /* מתעלמים */ }
        bus.offOwner(e.listeners);
        e.listeners = [];
        e.impl = null;
        e.status = 'failed';
      }
    }
    e.switching = false;
    bus.emit('core:system-fallback', { id: e.id, phase, error: String(err && err.message ? err.message : err), status: e.status });
  }

  // העטיפה של כל פונקציה נשמרת (לפי ה-api והפונקציה) — בלי סגור חדש ומערך ארגומנטים בכל קריאה
  // (אלפי קריאות בצעד: world.heightAt, vehicles.get… — זבל שגרם לאיסופים תכופים). ההתנהגות זהה: מחליפים
  // את המימוש (גיבוי) → api אחר → עטיפות חדשות.
  const wrapCache = new WeakMap(); // api → Map(key → { fn, w })
  function api(id) {
    if (proxies.has(id)) return proxies.get(id);
    const p = new Proxy({}, {
      get(_, key) {
        const e = entries.get(id);
        const a = e && e.impl && e.impl.api;
        if (!a) return typeof key === 'string' ? NOOP : undefined;
        const v = a[key];
        if (typeof v !== 'function') return v;
        let m = wrapCache.get(a);
        if (!m) { m = new Map(); wrapCache.set(a, m); }
        const c = m.get(key);
        if (c && c.fn === v) return c.w;
        const w = function () {
          try {
            return v.apply(a, arguments);
          } catch (err) {
            toFallback(e, 'api.' + String(key), err);
            return undefined;
          }
        };
        m.set(key, { fn: v, w });
        return w;
      },
      has(_, key) {
        const e = entries.get(id);
        return !!(e && e.impl && e.impl.api && key in e.impl.api);
      },
    });
    proxies.set(id, p);
    return p;
  }

  async function initAll(onProgress) {
    let i = 0;
    for (const d of order) {
      const e = entries.get(d.id);
      e.ctx = makeCtx(e, { api, status: (id) => entries.get(id)?.status || 'missing' });
      const tInit = now();
      onProgress && onProgress(i / order.length, d);
      if (forceFb.has('all') || forceFb.has(d.id)) {
        e.status = 'ok';
        await toFallback(e, 'forced', new Error('גיבוי בכוח (?fallback)'));
      } else {
        try {
          if (failInit.has(d.id)) throw new Error('כשל מכוון לבדיקה (?fail)');
          const impl = d.primary();
          e.impl = impl;
          await impl.init(e.ctx);
          e.status = impl.stub ? 'stub' : 'ok';
        } catch (err) {
          e.status = 'ok';
          await toFallback(e, 'init', err);
        }
      }
      e.initMs = now() - tInit; // זמן הטעינה של המערכת (לדוח האבחון)
      i++;
    }
    onProgress && onProgress(1, null);
  }

  function update(dt, paused) {
    updates++;
    for (const e of entries.values()) {
      if (!e.impl || e.switching || !e.impl.update) continue;
      if (paused && !e.impl.alwaysUpdate) continue;
      const t0 = timing ? now() : 0;
      try {
        if (failRun.has(e.id) && updates === 30 && e.status !== 'fallback') throw new Error('כשל מכוון בריצה (?failrun)');
        e.impl.update(dt);
      } catch (err) {
        toFallback(e, 'update', err);
      }
      if (timing) (timing[e.id] || (timing[e.id] = { u: 0, f: 0 })).u += now() - t0;
    }
  }

  function frame(alpha, real) {
    const late = [];
    for (const e of entries.values()) {
      if (!e.impl || e.switching || !e.impl.frame) continue;
      if (e.impl.late) { late.push(e); continue; }
      runFrame(e, alpha, real);
    }
    for (const e of late) runFrame(e, alpha, real);
  }
  function runFrame(e, alpha, real) {
    const t0 = timing ? now() : 0;
    try { e.impl.frame(alpha, real); } catch (err) { toFallback(e, 'frame', err); }
    if (timing) (timing[e.id] || (timing[e.id] = { u: 0, f: 0 })).f += now() - t0;
  }

  // הכנה לפני שמסך הטעינה נעלם (למשל קומפילציית שיידרים מראש — render). לא חובה; כשל כאן לא מעביר לגיבוי.
  async function prewarmAll() {
    const out = {};
    for (const e of entries.values()) {
      if (!e.impl || typeof e.impl.prewarm !== 'function') continue;
      try { out[e.id] = await e.impl.prewarm(); } catch (err) { console.warn(`[מערכת ${e.id}] prewarm נכשל`, err && err.message); }
    }
    return out;
  }

  return {
    order: order.map((d) => d.id),
    initAll,
    prewarmAll,
    // מדידת זמנים (אבחון): setTiming(true) מפעיל; takeTiming() מחזיר את המצטבר ומאפס
    setTiming(on) { timing = on ? {} : null; },
    takeTiming() { const t = timing; if (timing) timing = {}; return t || {}; },
    update,
    frame,
    api,
    entries,
    reportError: (id, phase, err) => { const e = entries.get(id); if (e && e.impl) toFallback(e, phase, err); },
    statuses: () => Object.fromEntries([...entries.values()].map((e) => [e.id, e.status])),
    initTimes: () => Object.fromEntries([...entries.values()].map((e) => [e.id, Math.round(e.initMs || 0)])),
    errors: () => Object.fromEntries([...entries.values()].filter((e) => e.errors.length).map((e) => [e.id, e.errors.slice()])),
    snapshot() {
      const out = {};
      for (const e of entries.values()) {
        if (!e.impl || !e.impl.snapshot) continue;
        try { out[e.id] = e.impl.snapshot(); } catch (err) { out[e.id] = { error: String(err) }; }
      }
      return out;
    },
    saveAll() {
      const out = {};
      for (const e of entries.values()) {
        if (!e.impl || !e.impl.save) continue;
        try { out[e.id] = e.impl.save(); } catch (err) { record(e, 'save', err); }
      }
      return out;
    },
    loadAll(slices) {
      for (const e of entries.values()) {
        if (!e.impl || !e.impl.load || !slices || !(e.id in slices)) continue;
        try { e.impl.load(slices[e.id]); } catch (err) { toFallback(e, 'load', err); }
      }
    },
  };
}
