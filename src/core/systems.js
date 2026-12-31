// מנהל המערכות: סדר לפי needs, init לכל מערכת, ומעבר אוטומטי לגרסת הגיבוי (fallback.js)
// אם init / update / frame / מאזין / קריאת api של המערכת זורקים שגיאה.
// מצבים: pending → ok | stub (המערכת המלאה עוד לא נבנתה) | fallback (עברה לגיבוי) | failed (גם הגיבוי נכשל — מושבתת).
// אירוע: 'core:system-fallback' {id, phase, error, status}

const NOOP = () => undefined;
// גודל ערימת ה-JS (כרום: performance.memory); ‎-1 — לא ידוע. עם gc חשוף (כלי מדידה) — אחרי איסוף
function heapNow() {
  const pm = typeof performance !== 'undefined' && performance.memory;
  if (!pm) return -1;
  if (typeof globalThis.gc === 'function') globalThis.gc();
  return pm.usedJSHeapSize;
}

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
  const failOnce = new Set((params.get('failonce') || '').split(',').filter(Boolean));
  const failKeep = new Set((params.get('failkeep') || '').split(',').filter(Boolean));
  let updates = 0;
  // מדידת זמן לכל מערכת (רק במצב אבחון ?diag — אחרת בלי עלות): id → { u: מ"ש update, f: מ"ש frame } מצטבר
  let timing = null;
  // הקופסה השחורה (blackbox.js): מערך קבוע [update, frame] לכל מערכת לפי הסדר — בלי הקצאות, תמיד פעיל במשחק
  let probe = null;
  const now = () => performance.now();

  for (const d of order) {
    entries.set(d.id, { id: d.id, def: d, impl: null, status: 'pending', errors: [], listeners: [], switching: false, ctx: null, hits: 0, hitAt: 0 });
  }
  // אותן רשומות במערך (לפי הסדר): הלולאות של update/frame בכל צעד ופריים — בלי איטרטור של Map ובלי מערך זמני
  const list = [...entries.values()];

  function record(e, phase, err) {
    const msg = (err && (err.stack || err.message)) || String(err);
    note(e, phase, err, true);
    console.warn(`[מערכת ${e.id}] שגיאה ב-${phase} — עוברת לגיבוי\n${msg}`);
  }
  // רישום שגיאה בלי מעבר לגיבוי (שמירה / טעינה)
  function note(e, phase, err, quiet = false) {
    e.errors.push({ phase, error: String(err && err.message ? err.message : err), tick: updates });
    if (e.errors.length > 20) e.errors.shift();
    if (!quiet) console.warn(`[מערכת ${e.id}] שגיאה ב-${phase}`, (err && (err.stack || err.message)) || err);
  }

  // שגיאה אחת לא מכבה מערכת שלמה (30.12: טעינת שמירה במשימה 21 כיבתה את כל המשימות עד סוף המשחק). הצעד הזה נעצר, השגיאה נרשמת,
  // והמערכת ממשיכה בצעד הבא. לגיבוי עוברים רק כשהיא נכשלת שוב ושוב: 60 צעדים עם שגיאה, בלי 2 שניות נקיות ביניהם.
  const STRIKES = 60, CLEAN = 120;
  function strike(e, phase, err) {
    if (e.switching) return;
    if (err && err.forced) { toFallback(e, phase, err); return; }
    if (e.hitAt === updates && e.hits) return; // כמה שגיאות באותו צעד — פגיעה אחת
    if (!e.hits || updates - e.hitAt > CLEAN) { e.hits = 0; note(e, phase, err); bus.emit('core:system-error', { id: e.id, phase, error: String(err && err.message ? err.message : err) }); }
    e.hits++; e.hitAt = updates;
    if (e.hits >= STRIKES) { e.hits = 0; toFallback(e, phase, err); }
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
    resetFacade(e.id);
    if (e.status === 'fallback' || !e.def.fallback) {
      e.status = 'failed';
    } else {
      try {
        const fb = e.def.fallback();
        e.impl = fb;
        resetFacade(e.id);
        e.status = 'fallback';
        await fb.init(e.ctx);
        if (slice && fb.load) fb.load(slice);
      } catch (err2) {
        record(e, 'fallback-init', err2);
        try { e.impl && e.impl.dispose && e.impl.dispose(); } catch { /* מתעלמים */ }
        bus.offOwner(e.listeners);
        e.listeners = [];
        e.impl = null;
        resetFacade(e.id);
        e.status = 'failed';
      }
    }
    e.switching = false;
    bus.emit('core:system-fallback', { id: e.id, phase, error: String(err && err.message ? err.message : err), status: e.status });
  }

  // ה-api של מערכת: אובייקט קבוע לכל מערכת ("חזית"), שהאב שלו הוא Proxy.
  // · פונקציה — עטיפה אחת לכל מפתח (try/catch → גיבוי), שנשמרת כשדה רגיל על החזית: הקריאה הבאה היא גישה רגילה
  //   לשדה (מהירה, ממוטבת) ולא מלכודת Proxy + 3 חיפושים במפות בכל קריאה (סבב 4, מהירות: אלפי קריאות בצעד —
  //   world.heightAt מגלגלי הרכבים, vehicles.get… — ‏~3% מזמן ה-JS). העטיפה מוצאת את הפונקציה בזמן הקריאה,
  //   כך שהחלפת פונקציה ב-api ממשיכה לעבוד.
  // · ערך שאינו פונקציה, מפתח חסר, מערכת בלי מימוש (NOOP) — דרך ה-Proxy בכל פעם, כמו קודם.
  // · החלפת המימוש (גיבוי / כשל) — השדות השמורים נמחקים (resetFacade), והחזית חוזרת לשאול את ה-Proxy.
  const facades = new Map(); // id → { f, keys }
  function resetFacade(id) {
    const F = facades.get(id);
    if (!F) return;
    for (const k of F.keys) delete F.f[k];
    F.keys.length = 0;
  }
  // הדרך המהירה בלי סגירות: כשפונקציה מגדירה סגירות שתופסות את הפרמטרים שלה, V8 מקצה "הקשר" בכל קריאה —
  // גם כשהחזית כבר קיימת (24 בתים לכל ctx.api(id), מאות פעמים בצעד — r6-flow). הבנייה עצמה — בפונקציה נפרדת.
  function api(id) {
    const F = facades.get(id);
    return F ? F.f : makeFacade(id);
  }
  function makeFacade(id) {
    const rec = { f: null, keys: [] };
    const p = new Proxy({}, {
      get(_, key) {
        const e = entries.get(id);
        const a = e && e.impl && e.impl.api;
        if (!a) return typeof key === 'string' ? NOOP : undefined;
        const v = a[key];
        if (typeof v !== 'function') return v;
        const w = function () {
          const A = e.impl && e.impl.api;
          const fn = A ? A[key] : undefined;
          if (typeof fn !== 'function') return undefined;
          try {
            return fn.apply(A, arguments);
          } catch (err) {
            strike(e, 'api.' + String(key), err);
            return undefined;
          }
        };
        if (typeof key === 'string') {
          Object.defineProperty(rec.f, key, { value: w, writable: true, configurable: true, enumerable: false });
          rec.keys.push(key);
        }
        return w;
      },
      has(_, key) {
        const e = entries.get(id);
        return !!(e && e.impl && e.impl.api && key in e.impl.api);
      },
    });
    rec.f = Object.create(p);
    facades.set(id, rec);
    return rec.f;
  }

  // weights — משקל לכל מערכת בפס ההתקדמות (זמן הטעינה שלה בפעם הקודמת, מ"ש); בלי — משקל שווה.
  // בין מערכת למערכת — הפסקה קצרה לציור (רק אחרי מערכת שלקחה זמן), כדי שהפס באמת יזוז על המסך.
  async function initAll(onProgress, weights = null) {
    const W = (id) => Math.max(20, (weights && weights[id]) || 30);
    const total = order.reduce((a, d) => a + W(d.id), 0);
    let done = 0, tYield = now();
    for (const d of order) {
      const e = entries.get(d.id);
      e.ctx = makeCtx(e, { api, status: (id) => entries.get(id)?.status || 'missing' });
      // מערכת שתופסת שגיאה בעצמה וממשיכה (missions: shield, part) — רושמת אותה כאן, כדי ש-errors() והבדיקות יראו אותה
      e.ctx.noteError = (phase, err) => note(e, phase, err, true);
      if (onProgress && now() - tYield > 50 && typeof requestAnimationFrame === 'function') {
        // (בלשונית מוסתרת requestAnimationFrame לא נקרא — ממשיכים בכל מקרה אחרי 100 מ"ש)
        await new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 100); });
        tYield = now();
      }
      const tInit = now();
      // הזיכרון שהמערכת מחזיקה אחרי האתחול (בערך — כולל זבל שעוד לא נאסף; עם gc חשוף (‎--expose-gc) — מדויק יותר)
      const heap0 = heapNow();
      onProgress && onProgress(done / total, d, (done + W(d.id)) / total, W(d.id));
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
      for (const x of entries.values()) if (x.impl && typeof x.impl.prewarmPart === 'function') x.impl.prewarmPart(d.id); // render, ‏?epart=1
      e.initMs = now() - tInit; // זמן הטעינה של המערכת (לדוח האבחון)
      e.initHeapMB = heap0 >= 0 ? Math.round((heapNow() - heap0) / 1048576) : null;
      done += W(d.id);
    }
    onProgress && onProgress(1, null);
  }

  // covered — מסך מעבר אטום: כמו השהיה, אבל השמע ממשיך להתעדכן (הרדיו לא נקטע בכניסה לקניון)
  // film — סרט הפתיחה (engine.film): המשחק עצמו עצור (משימות, כסף, משטרה, בית), אבל העולם חי — רכבים, רכבות, אוניות ואנשים
  const FILM = new Set(['world', 'city', 'vehicles', 'player', 'traffic', 'npc', 'peds', 'audio']);
  function update(dt, paused, covered = false, film = false) {
    updates++;
    let t0 = timing || probe ? now() : 0; // קריאת שעון אחת בין מערכת למערכת (הסוף של זו = ההתחלה של הבאה)
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.impl || e.switching || !e.impl.update) continue;
      if (((paused && !(film && FILM.has(e.id))) || (covered && e.id !== 'audio')) && !e.impl.alwaysUpdate) continue;
      try {
        if (updates >= 30 && e.status !== 'fallback') {
          if (failRun.has(e.id) && updates === 30) throw Object.assign(new Error('כשל מכוון בריצה (?failrun)'), { forced: true });
          if ((failOnce.has(e.id) && updates === 30) || failKeep.has(e.id)) throw new Error('כשל מכוון לבדיקה (?failonce / ?failkeep)');
        }
        e.impl.update(dt);
      } catch (err) {
        strike(e, 'update', err);
      }
      if (timing || probe) {
        const t1 = now();
        if (probe) probe[i * 2] += t1 - t0;
        if (timing) (timing[e.id] || (timing[e.id] = { u: 0, f: 0 })).u += t1 - t0;
        t0 = t1;
      }
    }
  }

  // קודם כל המערכות הרגילות, ואחריהן ה"מאוחרות" (late — render), בשני מעברים על אותו מערך
  // onlyAlways — מסך מעבר אטום (engine.covered): רק מערכות שתמיד רצות (שמע, ממשק)
  // still — מצב צילום: האנימציות של כל המערכות עומדות (זמן אפסי); רק הציור, הממשק והמצלמה חיים
  const LIVE = new Set(['render', 'ui', 'goals', 'audio', 'core']);
  function frame(alpha, real, onlyAlways = false, still = false) {
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.impl || e.switching || !e.impl.frame || e.impl.late || (onlyAlways && !e.impl.alwaysUpdate && e.id !== 'audio')) continue;
      runFrame(e, i, alpha, still && !LIVE.has(e.id) ? 1e-6 : real);
    }
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.impl || e.switching || !e.impl.frame || !e.impl.late || (onlyAlways && !e.impl.alwaysUpdate && e.id !== 'audio')) continue;
      runFrame(e, i, alpha, real);
    }
  }
  function runFrame(e, i, alpha, real) {
    const t0 = timing || probe ? now() : 0;
    try { e.impl.frame(alpha, real); } catch (err) { strike(e, 'frame', err); }
    if (probe) probe[i * 2 + 1] += now() - t0;
    if (timing) (timing[e.id] || (timing[e.id] = { u: 0, f: 0 })).f += now() - t0;
  }

  // הכנה לפני שמסך הטעינה נעלם (למשל קומפילציית שיידרים מראש — render). לא חובה; כשל כאן לא מעביר לגיבוי.
  // סבב 6 (r6-flow): קודם כל המערכות הרגילות במקביל (טעינת נכסים, אטלסים — מוסיפות אובייקטים לסצנה), ורק אחריהן
  // המאוחרות (render — קומפילציה של כל מה שכבר בסצנה). לכל prewarm — תקרת זמן (timeoutMs, או prewarmMs של המערכת), כדי לא לתקוע את הטעינה.
  async function prewarmAll(onProgress, timeoutMs = 15000) {
    const out = {};
    const run = (e, late = false) => {
      let to = 0;
      const t0 = now();
      const t = new Promise((r) => { to = setTimeout(() => { console.warn(`[מערכת ${e.id}] prewarm — עבר הזמן`); r(null); }, e.impl.prewarmMs || timeoutMs); });
      return Promise.race([Promise.resolve().then(() => e.impl.prewarm(late ? (p) => { if (onProgress) onProgress((n + Math.max(0, Math.min(1, p))) / Math.max(1, all.length)); } : undefined)), t])
        .then((v) => { out[e.id] = v; }, (err) => { console.warn(`[מערכת ${e.id}] prewarm נכשל`, err && err.message); })
        .finally(() => { clearTimeout(to); e.prewarmMs = now() - t0; });
    };
    const all = list.filter((e) => e.impl && typeof e.impl.prewarm === 'function');
    const early = all.filter((e) => !e.impl.late), late = all.filter((e) => e.impl.late);
    // (r4-load) העיר עוד ממתינה ל-Worker (אריחים, לוגואים) והחוט הראשי פנוי: המאוחרות מתחילות כבר עכשיו את מה שאפשר
    // (render — הגשת השיידרים לקומפילציה ברקע), וב-prewarm שלהן נשאר רק מה שהתווסף מאז
    for (const e of late) if (typeof e.impl.prewarmEarly === 'function') Promise.resolve().then(() => e.impl.prewarmEarly()).catch(() => {});
    let n = 0;
    const tick = () => { n++; if (onProgress) onProgress(n / Math.max(1, all.length)); };
    await Promise.all(early.map((e) => run(e).then(tick)));
    for (const e of late) { await run(e, true); tick(); } // המאוחרות אחת אחרי השנייה — מדווחות התקדמות משלהן לפס
    return out;
  }

  return {
    order: order.map((d) => d.id),
    initAll,
    prewarmAll,
    // מדידת זמנים (אבחון): setTiming(true) מפעיל; takeTiming() מחזיר את המצטבר ומאפס
    setProbe(a) { probe = a; },
    setTiming(on) { timing = on ? {} : null; },
    takeTiming() { const t = timing; if (timing) timing = {}; return t || {}; },
    // בלי הקצאות (לוח האבחון, כל פריים): מוסיף את המצטבר ל-acc ({id: {u, f}} — אותם אובייקטים בכל פעם) ומאפס
    addTimingTo(acc) {
      if (!timing) return;
      for (const id in timing) {
        const t = timing[id];
        const a = acc[id] || (acc[id] = { u: 0, f: 0 });
        a.u += t.u; a.f += t.f; t.u = 0; t.f = 0;
      }
    },
    update,
    frame,
    api,
    entries,
    reportError: (id, phase, err) => { const e = entries.get(id); if (e && e.impl) toFallback(e, phase, err); },
    statuses: () => Object.fromEntries([...entries.values()].map((e) => [e.id, e.status])),
    initTimes: () => Object.fromEntries([...entries.values()].map((e) => [e.id, Math.round(e.initMs || 0)])),
    prewarmTimes: () => Object.fromEntries([...entries.values()].filter((e) => e.prewarmMs != null).map((e) => [e.id, Math.round(e.prewarmMs)])),
    initHeap: () => Object.fromEntries([...entries.values()].filter((e) => e.initHeapMB != null).map((e) => [e.id, e.initHeapMB])),
    errors: () => Object.fromEntries([...entries.values()].filter((e) => e.errors.length).map((e) => [e.id, e.errors.slice()])),
    snapshot() {
      const out = {};
      for (const e of entries.values()) {
        if (!e.impl || !e.impl.snapshot) continue;
        try { out[e.id] = e.impl.snapshot(); } catch (err) { out[e.id] = { error: String(err) }; }
      }
      return out;
    },
    // → { slices, weak }: weak — מערכות שלא מחזיקות את המצב המלא (גיבוי / מושבתת / שגיאה ב-save): save.js משאיר להן
    // את מה שכבר שמור, כדי שתקלה במערכת לא תמחק את ההתקדמות של השחקן
    saveAll() {
      const slices = {}, weak = [];
      for (const e of entries.values()) {
        if (e.status === 'fallback' || e.status === 'failed' || !e.impl) weak.push(e.id);
        if (!e.impl || !e.impl.save) continue;
        try { slices[e.id] = e.impl.save(); } catch (err) { note(e, 'save', err); if (!weak.includes(e.id)) weak.push(e.id); }
      }
      return { slices, weak };
    },
    // spare(id) — החלק של אותה מערכת מהגיבוי. חלק פגום לא מפיל את המערכת לגרסת הגיבוי (היה: שדה אחד פגום ב-missions →
    // משחק בלי משימות): מנסים את הגיבוי, ואם אין — המערכת ממשיכה ממה שיש. מחזיר את המזהים שלא נטענו
    loadAll(slices, spare = null) {
      const bad = [];
      for (const e of entries.values()) {
        if (!e.impl || !e.impl.load || !slices) continue;
        const list = [slices[e.id], spare && spare(e.id)];
        if (list[0] == null) list.shift();
        for (let i = 0; i < list.length && list[i] != null; i++) {
          try { e.impl.load(list[i]); break; } catch (err) { note(e, 'load', err); if (i === 0) bad.push(e.id); }
        }
      }
      return bad;
    },
  };
}
