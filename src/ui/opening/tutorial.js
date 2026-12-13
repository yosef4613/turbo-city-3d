// הדרכה למתחילים — טיפים קצרים במקום ובזמן בתוך משימה 1 (לא חוסמים, לא קופצים).
// כרטיס זכוכית אחד בכל פעם, מתחת למטרת המשימה (מרכז־ימין). התוכן והכללים: data/opening/tips.json.
// טיפ שהושלם נשמר ב-storage ('opening.tips.seen') ולא חוזר. כיבוי: הגדרה 'tutorialTips' (+ שורת מתג שמוזרקת
// ללשונית "שליטה" של מסך ההגדרות — בתפריט ובאפליקציית ההגדרות בטלפון).
// בלי עבודה בכל פריים: בדיקת מצב ב-setInterval של 250ms, רק כשהמודול פעיל.
import './tutorial.css';

const SEEN_KEY = 'opening.tips.seen';
const SETTING = 'tutorialTips';
const TICK_MS = 250;
const M01 = 'm01';
// המקשים הפיזיים לכל פעולה (כמו src/core/input.js) — לזיהוי לחיצה קצרה בין שתי בדיקות
const CODES = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'], boost: ['ShiftLeft', 'ShiftRight'], use: ['KeyF', 'Enter'], camera: ['KeyC'],
  radio: ['KeyR'], map: ['KeyM'], phone: ['KeyP', 'Tab'], action: ['KeyE'],
};
const CODE_ACT = new Map();
for (const [a, cs] of Object.entries(CODES)) for (const c of cs) CODE_ACT.set(c, a);

/**
 * @param U  האובייקט של מערכת ui (ctx, api, rootEl, tok)
 * @param [opts]  לבדיקות בלבד: { now(), setInterval, clearInterval, tips } — tips: הנתונים במקום tips.json
 */
export function createTutorial(U, opts = {}) {
  const ctx = U.ctx;
  const now = opts.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const setI = opts.setInterval || ((f, ms) => setInterval(f, ms));
  const clearI = opts.clearInterval || ((id) => clearInterval(id));
  const hasDom = typeof document !== 'undefined' && !!U.rootEl;

  const S = {
    started: false, defs: null, byId: new Map(), stepTips: new Map(), cfg: { ms: 7000, gapMs: 1500, maxShows: 2, retryMs: 40000 },
    seen: new Set(), shows: new Map(), retryAt: new Map(), queue: [], cur: null, // cur: {id, el, shownMs, visible, done}
    inM01: false, m01Lost: 0, mode: 'play', open: null, gapUntil: 0, lastT: 0,
    timer: null, offs: [], keyT: new Map(), keyG: 0,
    kmhFor: 0, kmhForLvl: new Map(), driven: 0, moved: 0, lastPos: null, available: new Map(), tick: 0,
    loading: null, disposed: false, target: null, levels: [],
    held: new Set(), // טיפים שההדרכה בצעדים (steps.js) מכסה כרגע — לא מוצגים, כדי שלא יופיעו שני כרטיסים על אותו דבר
  };
  let layer = null, card = null;

  // ===== עזרים =====
  const api = (id, fn, ...a) => { try { return U.api(id, fn, ...a); } catch { return undefined; } };
  const store = {
    get: (k) => { try { return ctx.storage && ctx.storage.get(k); } catch { return undefined; } },
    set: (k, v) => { try { if (ctx.storage) ctx.storage.set(k, v); } catch { /* */ } },
  };
  const enabled = () => { try { return ctx.settings.get(SETTING) !== false; } catch { return true; } };
  const loadSeen = () => { const v = store.get(SEEN_KEY); S.seen = new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []); };
  const saveSeen = () => store.set(SEEN_KEY, [...S.seen]);
  loadSeen();

  const pose = () => { const p = api('player', 'position'); return p && Number.isFinite(p.x) ? p : null; };
  const vid = () => api('player', 'vehicle') || null;
  const kmh = () => { const p = pose(); return p ? Math.abs(p.kmh || 0) : 0; };
  const matches = (payload, match) => {
    if (!match) return true;
    if (!payload || typeof payload !== 'object') return false;
    for (const [k, v] of Object.entries(match)) if (payload[k] !== v) return false;
    return true;
  };

  // ===== הנתונים =====
  function setDefs(d) {
    if (!d || !Array.isArray(d.tips)) return;
    S.defs = d;
    Object.assign(S.cfg, d.defaults || {});
    S.byId = new Map(d.tips.filter((t) => t && typeof t.id === 'string').map((t) => [t.id, t]));
  }
  function load() {
    if (S.loading) return S.loading;
    if (opts.tips) { setDefs(opts.tips); S.loading = Promise.resolve(); }
    else {
      S.loading = Promise.resolve()
        .then(() => (ctx.data && ctx.data.json ? ctx.data.json('opening/tips.json') : null))
        .then((d) => { if (!S.byId.size) setDefs(d); })
        .catch(() => { /* בלי נתונים — בלי טיפים */ });
    }
    // שלבי המשימות → הטיפים שלהם (stepId → [tipId]). פרק 4: הטיפים של הסירה (m19.s3, דוח ch4-6)
    for (const file of ['story/missions_ch1.json', 'story/missions_ch4.json']) {
      Promise.resolve()
        .then(() => (ctx.data && ctx.data.json ? ctx.data.json(file) : null))
        .then((d) => {
          const ms = d && (Array.isArray(d.missions) ? d.missions : Array.isArray(d) ? d : []);
          for (const m of ms || []) for (const s of (m && m.steps) || []) if (s && s.id && Array.isArray(s.tips)) S.stepTips.set(s.id, s.tips.slice());
        })
        .catch(() => { /* */ });
    }
    return S.loading;
  }

  // ===== התור =====
  const general = (t) => !!(t && t.general);
  const contextOk = (t) => S.inM01 || general(t);
  function enqueue(id) {
    const t = S.byId.get(id);
    if (!t || S.seen.has(id) || S.held.has(id) || !contextOk(t)) return false;
    if ((S.cur && S.cur.id === id) || S.queue.includes(id)) return false;
    if ((S.retryAt.get(id) || 0) > now()) return false;
    S.queue.push(id);
    return true;
  }
  function markSeen(id) {
    if (!S.byId.has(id) || S.seen.has(id)) return;
    S.seen.add(id);
    saveSeen();
    const qi = S.queue.indexOf(id);
    if (qi >= 0) S.queue.splice(qi, 1);
    if (S.cur && S.cur.id === id) finish(true);
  }
  const fromStep = (t) => !Array.isArray(t.show) || !t.show.length;

  // ===== תנאים =====
  function gateOk(t) {
    if (t.need === 'vehicle' && !vid()) return false;
    if (t.need === 'foot' && vid()) return false;
    if (t.after && !S.seen.has(t.after)) return false;
    const g = t.gate;
    if (!g) return true;
    if (g.kmhFor && (S.kmhForLvl.get(g.kmhFor.kmh) || 0) < (g.kmhFor.sec || 0)) return false;
    if (g.drivenSec && S.driven < g.drivenSec) return false;
    if (g.nitro) {
      const v = vid();
      const tl = v ? api('vehicles', 'telemetry', v) : null;
      if (!(tl && Number(tl.nitro) > 0)) return false;
    }
    if (g.nearVehicle) {
      const p = pose();
      if (!p) return false;
      const near = api('vehicles', 'nearest', p.x, p.z, g.nearVehicle);
      if (near === undefined) { /* אין api — לא חוסמים */ } else if (!near) return false;
    }
    if (g.nearAvailable && !nearAvailable(g.nearAvailable)) return false;
    if (g.gpsFar) {
      const tg = S.target;
      const p = pose();
      if (!tg || !p || Math.hypot(tg.x - p.x, tg.z - p.z) < g.gpsFar) return false;
    }
    return true;
  }
  function nearAvailable(dist) {
    const p = pose();
    if (!p) return false;
    const list = api('missions', 'available');
    const items = Array.isArray(list) ? list : [...S.available.values()].map((poi) => ({ poi }));
    for (const a of items) {
      if (!a) continue;
      const q = Number.isFinite(a.x) && Number.isFinite(a.z) ? a : a.poi ? api('world', 'poi', a.poi) : null;
      if (q && Number.isFinite(q.x) && Math.hypot(q.x - p.x, q.z - p.z) <= dist) return true;
    }
    return false;
  }
  function doneNow(t, el) {
    const k = kmh();
    for (const d of t.done || []) {
      if (d.kmh != null && vid() && k >= d.kmh) return true;
      if (d.moved != null && el && el.moved >= d.moved) return true;
      if (d.input && (d.minKmh == null || k >= d.minKmh) && inputRecent(d.input)) return true;
      if (d.shownFor != null && el && el.shownMs >= d.shownFor * 1000) return true;
    }
    return false;
  }
  function inputRecent(a) {
    try { if (ctx.input && ctx.input.down(a)) return true; } catch { /* */ }
    return now() - (S.keyT.get(a) || -1e9) <= TICK_MS + 60;
  }

  // ===== התצוגה =====
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function ensureLayer() {
    if (!hasDom || layer) return;
    layer = h('div', 'layer tco-tip-layer');
    layer.setAttribute('aria-live', 'polite');
    const hudEl = U.rootEl.querySelector(':scope > .hud');
    if (hudEl && hudEl.nextSibling) U.rootEl.insertBefore(layer, hudEl.nextSibling);
    else U.rootEl.appendChild(layer);
  }
  function buildCard(t, ms) {
    if (!hasDom) return null;
    ensureLayer();
    const el = h('div', 'tco-tip glass');
    el.dataset.tip = t.id;
    el.style.setProperty('--tco-ms', ms + 'ms');
    el.append(h('i', 'tco-tip-ico'));
    const body = h('div', 'tco-tip-body');
    body.append(h('div', 'tco-tip-txt', t.text || ''));
    const groups = (t.keys || []).map((g) => (Array.isArray(g) ? g : [g])).filter((g) => g.length);
    if (groups.length) {
      const kc = h('div', 'tco-tip-keys');
      groups.forEach((g, i) => {
        if (i) kc.append(h('span', 'tco-tip-or', 'או'));
        const grp = h('span', 'tco-tip-grp');
        grp.dir = 'ltr';
        for (const k of g) grp.append(h('span', 'keycap', String(k)));
        kc.append(grp);
      });
      body.append(kc);
    }
    el.append(body, h('i', 'tco-tip-bar'));
    layer.append(el);
    return el;
  }
  function setVisible(v) {
    const c = S.cur;
    if (!c || c.visible === v) return;
    c.visible = v;
    if (c.el) {
      c.el.classList.toggle('on', v);
      c.el.classList.toggle('paused', !v);
    }
  }
  function removeEl(el, delay) {
    if (!el) return;
    el.classList.remove('on');
    el.classList.add('out');
    setTimeout(() => { try { el.remove(); } catch { /* */ } }, delay);
  }
  function show(id) {
    const t = S.byId.get(id);
    const ms = Number(t.ms) || S.cfg.ms;
    const el = buildCard(t, ms);
    S.cur = { id, el, ms, shownMs: 0, moved: 0, visible: false };
    S.shows.set(id, (S.shows.get(id) || 0) + 1);
    if (el) { void el.offsetWidth; } // כדי שהמעבר ייכנס
    setVisible(true);
  }
  /** סיום הטיפ הנוכחי: ok — בוצע (נשמר), אחרת — פג הזמן / לא רלוונטי */
  function finish(ok, drop) {
    const c = S.cur;
    if (!c) return;
    S.cur = null;
    if (ok) {
      if (!S.seen.has(c.id)) { S.seen.add(c.id); saveSeen(); }
      if (c.el) { c.el.classList.add('done'); setTimeout(() => removeEl(c.el, 260), 520); }
      S.gapUntil = now() + 520 + S.cfg.gapMs;
    } else {
      removeEl(c.el, 260);
      S.gapUntil = now() + S.cfg.gapMs;
      if (!drop) {
        if ((S.shows.get(c.id) || 0) >= S.cfg.maxShows) { S.seen.add(c.id); saveSeen(); } // לא מציקים — פעמיים ודי
        else S.retryAt.set(c.id, now() + S.cfg.retryMs);
      }
    }
  }
  function clearCard() {
    if (S.cur && S.cur.el) try { S.cur.el.remove(); } catch { /* */ }
    S.cur = null;
    if (layer) layer.replaceChildren();
  }

  // ===== הבדיקה (250ms) =====
  function allowedNow() {
    if (!enabled()) return false;
    if (S.mode !== 'play') return false;
    if (S.open === 'phone' || S.open === 'map' || S.open === 'menu') return false;
    return true;
  }
  function tick() {
    try {
      const t = now();
      const dt = Math.min(1000, Math.max(0, t - (S.lastT || t)));
      S.lastT = t;
      const m = api('core', 'mode');
      if (typeof m === 'string') S.mode = m;
      const o = api('ui', 'isOpen');
      if (o !== undefined) S.open = o || null;
      // משימה 1 עדיין פעילה? (abort לא פולט אירוע)
      if (S.inM01) {
        const act = api('missions', 'active');
        if (act === null || (act && act.id !== M01)) { S.m01Lost += dt; if (S.m01Lost > 1200) endM01(); } else S.m01Lost = 0;
      }
      // מדדים: מהירות רציפה, זמן נסיעה, הליכה
      const p = pose();
      const k = p ? Math.abs(p.kmh || 0) : 0;
      const inCar = !!vid();
      if (S.mode === 'play') {
        for (const lvl of S.levels) S.kmhForLvl.set(lvl, inCar && k >= lvl ? (S.kmhForLvl.get(lvl) || 0) + dt / 1000 : 0);
        if (inCar && k > 5) S.driven += dt / 1000;
      }
      if (p && S.cur && !inCar && S.lastPos) S.cur.moved += Math.min(5, Math.hypot(p.x - S.lastPos.x, p.z - S.lastPos.z));
      S.lastPos = p ? { x: p.x, z: p.z } : null;
      // auto — נכנסים לתור כשהתנאי מתקיים
      for (const tip of S.byId.values()) {
        if (S.seen.has(tip.id) || !Array.isArray(tip.show) || !tip.show.some((s) => s && s.auto)) continue;
        if (!contextOk(tip) || S.queue.includes(tip.id) || (S.cur && S.cur.id === tip.id)) continue;
        if (gateOk(tip)) enqueue(tip.id);
      }
      // כבר יודע? (הפעולה בוצעה לפני שהטיפ הוצג) — נשמר בשקט
      for (const id of S.queue.slice()) { const tip = S.byId.get(id); if (tip && !(tip.done || []).some((d) => d.shownFor != null) && gateOk(tip) && doneNow(tip, null)) markSeen(id); }
      const allowed = allowedNow();
      const c = S.cur;
      if (c) {
        const tip = S.byId.get(c.id);
        if (!contextOk(tip)) { finish(false, true); }
        else {
          setVisible(allowed);
          if (allowed) {
            c.shownMs += dt;
            if (doneNow(tip, c)) finish(true);
            else if (c.shownMs >= c.ms) finish(false);
          }
        }
      }
      if (!S.cur && allowed && t >= S.gapUntil) {
        for (let i = 0; i < S.queue.length; i++) {
          const id = S.queue[i];
          const tip = S.byId.get(id);
          if (!tip || S.seen.has(id) || !contextOk(tip)) { S.queue.splice(i--, 1); continue; }
          if (gateOk(tip)) { S.queue.splice(i, 1); show(id); break; }
        }
      }
    } catch { /* לעולם לא שוברים את המשחק */ }
  }

  // ===== האירועים =====
  function endM01() {
    S.inM01 = false;
    S.m01Lost = 0;
    S.queue = S.queue.filter((id) => general(S.byId.get(id)));
  }
  function onEvent(type, e) {
    // done לפי אירוע — גם אם הטיפ עוד לא הוצג
    for (const tip of S.byId.values()) {
      if (S.seen.has(tip.id)) continue;
      for (const d of tip.done || []) if (d.event === type && matches(e, d.match)) { markSeen(tip.id); break; }
    }
    // show לפי אירוע
    for (const tip of S.byId.values()) {
      if (S.seen.has(tip.id) || !Array.isArray(tip.show)) continue;
      for (const s of tip.show) {
        if (!s || s.event !== type || !matches(e, s.match)) continue;
        if (s.target && !(e && e.target && Number.isFinite(e.target.x))) continue;
        enqueue(tip.id);
      }
    }
  }
  const HANDLERS = {
    'core:mode': (e) => { if (e && e.mode) S.mode = e.mode; },
    'ui:phone': (e) => { S.open = e && e.open ? 'phone' : S.open === 'phone' ? null : S.open; },
    'ui:map': (e) => { S.open = e && e.open ? 'map' : S.open === 'map' ? null : S.open; },
    'ui:menu': (e) => { S.open = e && e.open ? 'menu' : S.open === 'menu' ? null : S.open; },
    'mission:started': (e) => { if (e && e.id === M01) { S.inM01 = true; S.m01Lost = 0; } if (e && e.id) S.available.delete(e.id); },
    'mission:step': (e) => {
      if (!e) return;
      if (e.id === M01) S.inM01 = true;
      S.target = e.target && Number.isFinite(e.target.x) ? { x: e.target.x, z: e.target.z } : null;
      // מחוץ למשימה 1 — רק טיפים כלליים שהשלב מונה (הסירה ב-m19)
      for (const id of S.stepTips.get(e.stepId) || []) { const tip = S.byId.get(id); if (tip && fromStep(tip) && (e.id === M01 || general(tip))) enqueue(id); }
    },
    'mission:completed': (e) => { if (e && e.id === M01) endM01(); S.target = null; },
    'mission:failed': (e) => { if (e && e.id === M01) endM01(); S.target = null; },
    'mission:available': (e) => { if (e && e.id && e.poi) S.available.set(e.id, e.poi); },
    'settings:changed': (e) => {
      if (!e || (e.key !== SETTING && e.key !== '*')) return;
      syncToggles();
      if (!enabled()) { if (S.cur) { removeEl(S.cur.el, 260); S.cur = null; } stopTimer(); }
      else if (S.started) startTimer();
    },
  };
  const EVENT_TYPES = () => {
    const set = new Set(Object.keys(HANDLERS));
    for (const tip of S.byId.values()) {
      for (const d of tip.done || []) if (d.event) set.add(d.event);
      for (const s of tip.show || []) if (s && s.event) set.add(s.event);
    }
    return set;
  };
  function listen() {
    unlisten();
    for (const type of EVENT_TYPES()) {
      const fn = (e) => {
        try {
          if (HANDLERS[type]) HANDLERS[type](e);
          if (type !== 'settings:changed') onEvent(type, e);
        } catch { /* */ }
      };
      try { ctx.on(type, fn); S.offs.push(() => { try { ctx.off(type, fn); } catch { /* */ } }); } catch { /* */ }
    }
    if (typeof window !== 'undefined') {
      const kd = (e) => {
        try {
          if (!e || e.repeat) return;
          const a = CODE_ACT.get(e.code);
          if (a) S.keyT.set(a, now());
          if (e.code === 'KeyG') for (const tip of S.byId.values()) if ((tip.done || []).some((d) => d.key === 'KeyG') && (S.cur && S.cur.id === tip.id)) markSeen(tip.id);
        } catch { /* */ }
      };
      window.addEventListener('keydown', kd, true);
      S.offs.push(() => window.removeEventListener('keydown', kd, true));
    }
  }
  function unlisten() { for (const f of S.offs.splice(0)) f(); }
  function startTimer() { if (S.timer == null && S.started && enabled()) { S.lastT = now(); S.timer = setI(tick, TICK_MS); } }
  function stopTimer() { if (S.timer != null) { clearI(S.timer); S.timer = null; } }

  // ===== שורת המתג במסך ההגדרות =====
  let obs = null, obsQueued = false;
  const ROW_ATTR = 'data-tco-tips';
  function syncToggles() {
    if (!hasDom) return;
    for (const b of U.rootEl.querySelectorAll(`[${ROW_ATTR}] .tog`)) b.classList.toggle('on', enabled());
  }
  function makeRow() {
    const r = document.createElement('div');
    r.className = 'row tco-tip-row';
    r.dataset.nav = '1';
    r.setAttribute(ROW_ATTR, '1');
    const lab = h('div', 'lab', 'טיפים למתחילים');
    lab.append(h('small', null, 'הסברים קצרים על המקשים במשימה הראשונה'));
    const tog = h('button', 'tog tc-interactive' + (enabled() ? ' on' : ''));
    tog.type = 'button';
    tog.addEventListener('click', () => { try { api_.setEnabled(!enabled()); } catch { /* */ } });
    r.append(lab, tog);
    r._act = () => tog.click();
    return r;
  }
  function injectRows() {
    obsQueued = false;
    if (!hasDom || S.disposed) return;
    for (const body of U.rootEl.querySelectorAll('.set-body')) {
      const h3 = body.querySelector('h3');
      if (!h3 || h3.textContent.trim() !== 'שליטה') continue;
      if (body.querySelector(`[${ROW_ATTR}]`)) continue;
      body.append(makeRow()); // המוטציה הזו מפעילה שוב את ה-observer — והבדיקה למעלה עוצרת אותו
    }
  }
  function watchSettings() {
    if (!hasDom || obs || typeof MutationObserver === 'undefined') return;
    obs = new MutationObserver(() => {
      if (obsQueued) return;
      obsQueued = true;
      Promise.resolve().then(injectRows).catch(() => { obsQueued = false; });
    });
    obs.observe(U.rootEl, { childList: true, subtree: true });
    injectRows();
  }

  // ===== ה-api =====
  const api_ = {
    start() {
      if (S.disposed) return;
      if (S.started) return;
      S.started = true;
      loadSeen();
      const m = api('core', 'mode');
      if (typeof m === 'string') S.mode = m;
      const act = api('missions', 'active');
      if (act && act.id === M01) S.inM01 = true;
      if (act && act.target && Number.isFinite(act.target.x)) S.target = { x: act.target.x, z: act.target.z };
      const av = api('missions', 'available');
      if (Array.isArray(av)) for (const a of av) if (a && a.id && a.poi) S.available.set(a.id, a.poi);
      load().then(() => {
        if (!S.started) return;
        S.levels = [...new Set([...S.byId.values()].map((t) => t.gate && t.gate.kmhFor && t.gate.kmhFor.kmh).filter(Number.isFinite))];
        listen();
        // התחלנו באמצע שלב של משימה 1 — הטיפים של השלב
        if (S.inM01 && act && act.stepId) for (const id of S.stepTips.get(act.stepId) || []) { const tip = S.byId.get(id); if (tip && fromStep(tip)) enqueue(id); }
        // תחילת משימה 1 ברגל (אחרי הסרט, עוד בזמן השיחה של זאב) — טיפ ההליכה מיד, לא אחרי השיחה (R5-19)
        if (S.inM01 && !vid()) enqueue('tip.walk');
        startTimer();
      });
      watchSettings();
    },
    stop() {
      S.started = false;
      stopTimer();
      unlisten();
      clearCard();
      if (layer) { layer.remove(); layer = null; }
      S.queue = [];
      S.inM01 = false;
    },
    enabled,
    setEnabled(v) {
      try { ctx.settings.set(SETTING, !!v); } catch { /* */ }
      // אם settings:changed לא הגיע (אין מאזין) — מסנכרנים בעצמנו
      HANDLERS['settings:changed']({ key: SETTING, value: !!v });
    },
    seen: () => [...S.seen],
    // ההדרכה בצעדים (steps.js): hold(ids) — לא להציג את הטיפים האלה (ריק — משחרר); markSeen(ids) — הצעד נעשה, הטיפ כבר לא נחוץ
    hold(ids) {
      S.held = new Set(Array.isArray(ids) ? ids : []);
      if (S.held.size) S.queue = S.queue.filter((id) => !S.held.has(id));
      if (S.cur && S.held.has(S.cur.id)) finish(false, true);
    },
    markSeen(ids) { for (const id of Array.isArray(ids) ? ids : [ids]) markSeen(id); },
    reset() {
      S.seen.clear();
      saveSeen();
      S.shows.clear();
      S.retryAt.clear();
      S.queue = [];
      if (S.cur) { removeEl(S.cur.el, 0); S.cur = null; }
      S.kmhForLvl.clear();
      S.driven = 0;
    },
    dispose() {
      api_.stop();
      S.disposed = true;
      if (obs) { obs.disconnect(); obs = null; }
      if (hasDom) for (const r of U.rootEl.querySelectorAll(`[${ROW_ATTR}]`)) r.remove();
    },
    snapshot: () => ({ enabled: enabled(), current: S.cur ? S.cur.id : null, seen: [...S.seen], queue: S.queue.length, held: [...S.held] }),
  };
  watchSettings();
  return api_;
}
