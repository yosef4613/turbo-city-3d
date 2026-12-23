// "הקופסה השחורה" (סבב 4, מכונה 47): רישום תמידי וזול של כל תקיעה (פריים מעל 80 מ"ש) וכל קטיעת שמע — עם הסיבה הכי סבירה,
// ודוח קצר בעברית שהבעלים מעתיק ומדביק בצ'אט. הכול מקומי: שום דבר לא נשלח לרשת, ואין בדוח פרטים אישיים.
//
// בכל פריים (בלי הקצאות, מיקרו־שניות בודדות): begin(simMs) בתחילת ה-frame ו-end() אחרי העבודה הדחויה (main.js).
// הזמן נמדד מתחילת פריים לתחילת הפריים הבא, ולכן פריים ארוך נגרם מהעבודה של הפריים הקודם (prev) ומה שרץ אחריו מחוץ ללולאה (gap).
// רק כשיש תקיעה: אוספים מה ידוע (מערכת, מקטע בנייה, עבודה דחויה, שיידרים, שמירה, זבל, קבצים, מקום, משימה, איכות, זיכרון).
// long-animation-frame (כרום 123+) מגיע מעט אחרי, ומשלים איזה סקריפט רץ מחוץ ללולאה, או כמה לקחה פריסת הדף.
// השמע — blackbox_audio.js. הטקסט — blackbox_report.js.
import { createAudioWatch } from './blackbox_audio.js';
import { buildReport, causeName } from './blackbox_report.js';

export const STALL_MS = 80;
const KEY = 'tc3d.blackbox';
const RING = 4096;          // זמני פריימים אחרונים (~דקה וחצי ב-45 fps)
const MAX_STALLS = 60, MAX_WORST = 12, MAX_MARKS = 8, MAX_EV = 60;
const SAVE_EVERY = 20000;   // כתיבה ל-localStorage: לכל היותר פעם ב-20 שנ' ורק אם נרשם משהו; ובכל סגירה / הסתרה של הלשונית
const r1 = (x) => Math.round(x * 10) / 10;

// אירועי המשחק שנשמרים ביומן הקצר (מה קרה סביב הרגע שבו נתקע): שם → טקסט, או null לדילוג
const EVENTS = {
  'mission:started': (p) => 'התחילה משימה ' + (p.id || ''), 'mission:completed': (p) => 'הושלמה משימה ' + (p.id || ''), 'mission:failed': (p) => 'נכשלה משימה ' + (p.id || ''),
  'job:started': (p) => 'התחילה עבודה ' + (p.job || ''), 'job:completed': (p) => 'הסתיימה עבודה ' + (p.job || ''),
  'player:enter-vehicle': () => 'נכנס לרכב', 'player:exit-vehicle': () => 'יצא מהרכב', 'player:rescued': () => 'חילוץ',
  'mall:entered': () => 'נכנס לקניון', 'mall:exited': () => 'יצא מהקניון', 'terminal:entered': () => 'נכנס לטרמינל', 'terminal:exited': () => 'יצא מהטרמינל',
  'skytower:entered': () => 'נכנס למגדל הרקיע', 'skytower:exited': () => 'יצא ממגדל הרקיע', 'home:entered': () => 'נכנס הביתה', 'home:exited': () => 'יצא מהבית',
  'growth:interior': (p) => 'מוסך מבפנים ' + (p.on === false ? '(יצא)' : ''), 'garage:open': () => 'נפתח המוסך',
  'player:district': (p) => 'עבר לרובע ' + (p.name || ''), 'weather:changed': (p) => 'מזג אוויר ' + (p.to || p.weather || ''),
  'render:pipe': (p) => `הציור עבר לצינור הישן: ${p.reason || ''}`, 'render:quality': (p) => 'איכות ' + (p.level || ''), 'render:context-lost': () => 'כרטיס המסך אותחל', 'core:system-fallback': (p) => `מערכת ${p.id} עברה לגיבוי`,
  'police:wanted': (p) => 'משטרה ' + (p.level ?? ''), 'core:mode': (p) => 'מצב ' + (p.mode || ''), 'ui:phone': (p) => (p.open ? 'נפתח הטלפון' : 'נסגר הטלפון'), 'ui:map': (p) => (p.open ? 'נפתחה המפה' : 'נסגרה המפה'),
  'debug:warp': () => 'קפיצה למקום (F4)',
};

export function buildName() {
  try {
    const u = [...document.scripts].map((x) => x.src || '').find((s) => /\/game-[\w-]+\.js/.test(s)) || '';
    return (/(game-[\w-]+)\.js/.exec(u) || [])[1] || 'פיתוח';
  } catch { return '?'; }
}

/** @param o { bus, persist: bool (localStorage — לא במצב בדיקה) } */
export function createBlackbox({ bus, persist = true }) {
  const T0 = performance.now();
  const now = () => performance.now();
  const sec = () => (now() - T0) / 1000;
  const S = {
    v: 1, at: Date.now(), build: buildName(), sec: 0, playSec: 0, frames: 0, loadMs: 0,
    stalls: [], worst: [], by: {}, nStall: 0, msStall: 0, marks: [], ev: [], audio: null, env: null, heapMax: 0,
  };
  let prevS = null, G = null, dirty = false, lastSave = 0, live = false, skip = 2;

  // ---------- טעינת הדוח של הריצה הקודמת ----------
  if (persist) try { const p = JSON.parse(localStorage.getItem(KEY) || 'null'); if (p && p.v === 1) prevS = p; } catch { prevS = null; }

  // ---------- מה שנמדד בכל פריים ----------
  const dts = new Float32Array(RING), dtT = new Float64Array(RING);
  let di = 0, dn = 0, ema = 33;
  const P = { sim: 0, frame: 0, idle: 0, steps: 0, idleKeyMs: 0, end: 0, start: 0, dProg: 0, dGeo: 0, dTex: 0, saveMs: 0 };
  let idleKey = null, progs = 0, geos = 0, texs = 0, saveMs = 0, idleT0 = 0;
  let sysCur = null, sysPrev = null, ids = [], ren = null;

  // איסוף זבל גדול: זקיף ש-FinalizationRegistry מודיע כשנאסף (בלי שום עלות בפריים)
  let gcAt = -1e9, gcN = 0, sentinel = null, reg = null;
  function arm() { const o = {}; sentinel = new WeakRef(o); reg.register(o, 0); }
  try { reg = new FinalizationRegistry(() => { gcAt = now(); gcN++; arm(); }); arm(); } catch { reg = null; }
  const heapMB = () => { try { const m = performance.memory; return m ? Math.round(m.usedJSHeapSize / 1048576) : 0; } catch { return 0; } };

  // קבצים שנטענו לאחרונה (שם קובץ בלבד), ופריימים ארוכים לפי הדפדפן
  const files = [];
  const obs = (type, fn) => { try { new PerformanceObserver((l) => { for (const e of l.getEntries()) fn(e); }).observe({ type, buffered: false }); } catch { /* הדפדפן לא תומך */ } };
  obs('resource', (e) => {
    let name = '?';
    try { const u = new URL(e.name); name = u.origin === location.origin ? u.pathname.split('/').slice(-2).join('/') : 'שידור / אתר חיצוני'; } catch { /* */ }
    files.push([e.responseEnd, name, e.duration]);
    if (files.length > 24) files.shift();
  });
  obs('long-animation-frame', onLoaf);

  // דיווח אחד של הדפדפן יכול לכסות כמה תקיעות ברצף (ייבוא של 2.8 שנ' ומיד אחריו פריים כבד) — לכל תקיעה רק מה שרץ בחלון שלה
  function onLoaf(e) {
    if (e.duration < STALL_MS) return;
    const a = e.startTime, b = a + e.duration;
    for (let i = S.stalls.length - 1, k = 0; i >= 0 && k < 6; i--, k++) {
      const s = S.stalls[i];
      if (s.p1 == null) continue;
      const cut = Math.min(b, s.p1) - Math.max(a, s.p0);
      if (cut < 0.3 * s.ms || (s.loaf && s.loaf.ms >= cut)) continue;
      const inside = (from, to) => Math.max(0, Math.min(to, s.p1) - Math.max(from, s.p0));
      let top = null, topMs = 0, scripts = 0;
      for (const sc of e.scripts || []) { const d = inside(sc.startTime, sc.startTime + sc.duration); scripts += d; if (d > topMs) { topMs = d; top = sc; } }
      const layout = e.styleAndLayoutStart > 0 ? inside(e.styleAndLayoutStart, b) : 0;
      s.loaf = { ms: Math.round(cut), scripts: Math.round(scripts), layout: Math.round(layout) };
      if (top) {
        const f = top.sourceURL ? String(top.sourceURL).split('/').pop().split('?')[0] : '';
        s.loaf.top = `${top.invoker || top.invokerType || '?'}${top.sourceFunctionName ? ' → ' + top.sourceFunctionName : ''}${f ? ` (${f}:${top.sourceCharPosition})` : ''}`.replace(/https?:\/\/[^\s)]+\//g, '').slice(0, 120);
        s.loaf.topMs = Math.round(topMs);
      }
      // הסיבה עוד לא ידועה (מחוץ ללולאה) — הדפדפן אומר מה רץ שם
      if (s.cause === 'outside' || s.cause === 'gpu') {
        const old = s.cause;
        if (layout > 0.4 * s.ms) { s.cause = 'layout'; s.what = ''; }
        else if (topMs > 0.35 * s.ms && !/requestAnimationFrame|FrameRequestCallback/.test(top.invoker || '')) { s.cause = 'script'; s.what = s.loaf.top; }
        else if (scripts < 0.35 * s.ms) s.cause = 'gpu';
        if (s.cause !== old) { count(old, -1, -s.ms); count(s.cause, 1, s.ms); }
      }
      dirty = true;
    }
  }
  const count = (c, n, ms) => { const b = S.by[c] || (S.by[c] = { n: 0, ms: 0, max: 0 }); b.n += n; b.ms += ms; if (n > 0 && ms > b.max) b.max = Math.round(ms); if (b.n <= 0) delete S.by[c]; };

  function log(text, kind = 'ev') {
    S.ev.push([r1(sec()), kind, String(text).trim()]);
    if (S.ev.length > MAX_EV) S.ev.shift();
  }

  // ---------- איפה השחקן ומה קורה (רק ברגע של רישום) ----------
  function where() {
    const o = { place: '', x: 0, z: 0, kmh: 0, car: false, inside: '', mission: '', mode: '', q: '' };
    if (!G) return o;
    const api = G.systems.api, t = (f) => { try { return f(); } catch { return undefined; } };
    const p = t(() => api('player').position());
    if (p && Number.isFinite(p.x)) {
      o.x = Math.round(p.x); o.z = Math.round(p.z); o.kmh = Math.round(Math.abs(p.kmh || 0));
      const d = t(() => api('world').district(p.x, p.z)); o.place = (d && d.name) || '';
    }
    o.car = !!t(() => api('player').vehicle());
    const c = api('city');
    o.inside = t(() => api('home').inside()) ? 'הבית' : t(() => c.mall().inside()) ? 'הקניון' : t(() => c.terminal().inside()) ? 'הטרמינל'
      : t(() => c.skytower().inside()) ? 'מגדל הרקיע' : t(() => api('growth').interior().inside()) ? 'המוסך' : '';
    const m = t(() => api('missions').active()); o.mission = m ? String(m.id || m.job || '') : '';
    o.mode = t(() => api('core').mode()) || '';
    o.q = t(() => api('render').quality()) || '';
    return o;
  }

  // ---------- סיווג ----------
  function classify(raw, gap) {
    let si = -1, sm = 0;
    for (let i = 0; i < ids.length; i++) { const v = sysPrev[i * 2] + sysPrev[i * 2 + 1]; if (v > sm) { sm = v; si = i; } }
    const sys = si >= 0 ? ids[si] : '';
    const mk = G.engine.marks && G.engine.marks.topPrev ? G.engine.marks.topPrev() : null;
    const rf = ids.indexOf('render') >= 0 ? sysPrev[ids.indexOf('render') * 2 + 1] : 0;
    const gc = gcAt > P.start - 5 || !!(sentinel && sentinel.deref() === undefined);
    const big = 0.3 * raw;
    let cause = 'outside', what = '';
    if (ema > 55 && raw < 1.6 * ema) cause = 'slow';
    else if (P.saveMs > big) cause = 'save';
    else if (P.dProg > 0 && rf > big) { cause = 'shader'; what = P.dProg + ' חדשים'; }
    else if (P.idleKeyMs > big) { cause = 'idle'; what = String(idleKeyPrev || 'בלי שם'); }
    else if (mk && mk[1] > big) { cause = 'build'; what = mk[0]; }
    else if (rf > big) { cause = P.dGeo + P.dTex > 3 ? 'upload' : 'draw'; if (cause === 'upload') what = `${Math.max(0, P.dGeo)} צורות, ${Math.max(0, P.dTex)} טקסטורות`; }
    else if (gc && gap < 0.6 * raw) cause = 'gc';
    else if (sm > big) { cause = 'system'; what = sys; }
    else if (P.sim > big) { cause = 'system'; what = sys || 'סימולציה'; }
    else if (gap < 0.5 * raw) cause = 'mixed'; // הזמן בתוך הפריים, ומפוזר בין כמה מערכות (הפירוט בדוח)
    // נשאר 'outside': רוב הזמן מחוץ ללולאה — הדפדפן (LoAF) ישלים; ניקוי זיכרון, אם היה, נרשם לצד הסיבה
    return { cause, what, gc, sys, sm, mk };
  }
  let idleKeyPrev = null;

  function stall(raw, gap, tNow) {
    const c = classify(raw, gap);
    const parts = [];
    for (let i = 0; i < ids.length; i++) { const v = sysPrev[i * 2] + sysPrev[i * 2 + 1]; if (v > 8) parts.push([ids[i], Math.round(v)]); }
    parts.sort((a, b) => b[1] - a[1]);
    const p0 = P.start, f = [];
    for (const x of files) if (x[0] > p0 - 50 && x[0] < tNow + 5 && !f.includes(x[1])) f.push(x[1]);
    const w = where();
    const s = {
      t: r1((tNow - T0) / 1000), ms: Math.round(raw), cause: c.cause, what: c.what, sim: Math.round(P.sim), frame: Math.round(P.frame), idle: Math.round(P.idle), gap: Math.round(gap),
      steps: P.steps, sys: parts.slice(0, 3), mk: c.mk && c.mk[1] > 5 ? [c.mk[0], Math.round(c.mk[1])] : null, idleKey: idleKeyPrev, pend: G.idle.pending, gc: c.gc, dProg: P.dProg,
      files: f.slice(0, 3), heap: heapMB(), w, loaf: null, p0, p1: tNow,
    };
    S.stalls.push(s); if (S.stalls.length > MAX_STALLS) S.stalls.shift();
    S.worst.push(s); S.worst.sort((a, b) => b.ms - a.ms); if (S.worst.length > MAX_WORST) S.worst.length = MAX_WORST;
    S.nStall++; S.msStall += raw; count(c.cause, 1, raw);
    dirty = true;
  }

  // ---------- הלולאה (main.js) ----------
  // תחילת ה-frame (הסימולציה של הפריים הזה כבר רצה, simMs). הזמן נמדד מתחילת פריים לתחילת פריים בפועל, ולא לפי חותמת ה-rAF:
  // החותמת יכולה להקדים קוד שרץ לפני הפריים (טיימר ארוך), ואז התקיעה הייתה נרשמת על הפריים שאחריו
  function begin(simMs) {
    if (!live) return;
    const t = now(), start = t - simMs, raw = start - P.start;
    if (skip > 0) skip--;
    else if (raw > 0 && raw < 60000 && !document.hidden) {
      dts[di] = raw; dtT[di] = t; di = (di + 1) % RING; if (dn < RING) dn++;
      S.frames++; S.playSec += raw / 1000;
      if (raw > STALL_MS) stall(raw, Math.max(0, start - P.end), start);
      ema += (Math.min(raw, 250) - ema) * 0.05;
    }
    P.start = start;
  }
  function idleBegin() { idleT0 = now(); }
  // סוף הפריים, אחרי העבודה הדחויה: שומרים את המדידות כ"פריים הקודם" ומאפסים
  function end() {
    if (!live) return;
    const t = now(), st = G.loop.stats, is = G.idle.stats;
    P.sim = st.simMs; P.frame = st.frameMs; P.idle = t - idleT0; P.steps = st.steps;
    idleKeyPrev = is.frameKey; P.idleKeyMs = is.frameMs;
    if (ren) {
      const i = ren.info, p = i.programs ? i.programs.length : 0, g = i.memory.geometries, x = i.memory.textures;
      P.dProg = p - progs; P.dGeo = g - geos; P.dTex = x - texs; progs = p; geos = g; texs = x;
    }
    P.saveMs = saveMs; saveMs = 0;
    const tmp = sysPrev; sysPrev = sysCur; sysCur = tmp; sysCur.fill(0); G.systems.setProbe(sysCur);
    if (G.engine.marks && G.engine.marks.swap) G.engine.marks.swap();
    P.end = now();
  }

  // ---------- "עכשיו נתקע לי" ----------
  function frameStats(secs) {
    const t1 = now() - secs * 1000; let n = 0, sum = 0, max = 0, o50 = 0, o80 = 0;
    for (let k = 0; k < dn; k++) { const i = (di - 1 - k + RING) % RING; if (dtT[i] < t1) break; const v = dts[i]; n++; sum += v; if (v > max) max = v; if (v > 50) o50++; if (v > 80) o80++; }
    return { n, fps: sum ? r1(n / (sum / 1000)) : 0, max: Math.round(max), o50, o80 };
  }
  let lastMark = -1e9;
  function mark() {
    if (now() - lastMark < 1000) return null;
    lastMark = now();
    const t = sec(), from = t - 15;
    const m = { t: r1(t), f: frameStats(10), w: where(), audio: aud.brief(), ev: S.ev.filter((e) => e[0] >= from).slice(-12), stalls: S.stalls.filter((s) => s.t >= from).slice(-6).map((s) => [s.t, s.ms, s.cause, s.what]) };
    S.marks.push(m); if (S.marks.length > MAX_MARKS) S.marks.shift();
    log('השחקן סימן: עכשיו נתקע לי', 'mark'); dirty = true; save();
    return m;
  }

  // ---------- שמירה ----------
  function save() {
    S.sec = Math.round(sec()); S.audio = aud.state(); lastSave = now();
    if (!persist) return false;
    try {
      const slim = (s) => ({ ...s, p0: undefined, p1: undefined });
      localStorage.setItem(KEY, JSON.stringify({ ...S, stalls: S.stalls.slice(-20).map(slim), worst: S.worst.map(slim), ev: S.ev.slice(-30) }));
      dirty = false; return true;
    } catch { return false; }
  }
  const aud = createAudioWatch({ bus, log, sec, audio: () => (G ? G.systems.api('audio') : null), stalls: () => S.stalls, touch: () => { dirty = true; } });
  // פעם בשנייה (לא בפריים): מצב השמע, ושמירה אם נרשם משהו
  const timer = setInterval(() => {
    if (!live) return;
    aud.tick();
    if (dirty && now() - lastSave > SAVE_EVERY) { lastSave = now(); if (typeof requestIdleCallback === 'function') requestIdleCallback(save, { timeout: 4000 }); else save(); }
  }, 1000);
  const onHide = () => { if (document.hidden) save(); else skip = 2; };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', save);
  window.addEventListener('error', (e) => { log('שגיאה: ' + String(e.message || '').slice(0, 120), 'err'); dirty = true; });
  for (const [type, fn] of Object.entries(EVENTS)) bus.on(type, (p) => { const x = fn(p || {}); if (x) log(x); }, 'blackbox');

  // ---------- הדוח ----------
  function env() {
    const n = navigator, ua = n.userAgent, b = (/(Edg|OPR|Firefox)\/([\d.]+)/.exec(ua) || /(Chrome)\/([\d.]+)/.exec(ua) || /(Version)\/([\d.]+)/.exec(ua) || ['', '?', '']);
    const cv = ren && ren.domElement;
    let pipe = null; try { pipe = G.systems.api('render').pipe(); } catch { /* */ }
    return {
      gpu: String((G && G.settings.get('gpuName')) || '?').replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 80), cores: n.hardwareConcurrency || 0, mem: n.deviceMemory || 0, browser: `${b[1]} ${String(b[2]).split('.')[0]}`,
      screen: `${window.innerWidth}×${window.innerHeight}`, canvas: cv ? `${cv.width}×${cv.height}` : '', quality: (G && G.settings.get('quality')) || '', dpr: r1(window.devicePixelRatio || 1), pipe,
    };
  }
  function report() {
    S.sec = Math.round(sec()); S.audio = aud.state(); S.env = env(); S.heap = heapMB(); S.gcN = gcN; S.last = frameStats(60);
    return buildReport(S, prevS);
  }
  // העתקה: הלוח של הדפדפן; אם חסום — בחירה והעתקה בדרך הישנה. true / false
  async function copy() {
    const text = report(); S.env = env(); save();
    try { await navigator.clipboard.writeText(text); return true; } catch { /* הדרך הישנה */ }
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch { return false; }
  }

  return {
    /** אחרי שהמערכות עלו: g = { loop, idle, systems, engine, settings } */
    attach(g) {
      G = g; ids = g.systems.order.slice();
      sysCur = new Float64Array(ids.length * 2); sysPrev = new Float64Array(ids.length * 2);
      g.systems.setProbe(sysCur);
      try { ren = g.systems.api('render').renderer() || null; } catch { ren = null; }
      if (ren) { progs = ren.info.programs ? ren.info.programs.length : 0; geos = ren.info.memory.geometries; texs = ren.info.memory.textures; }
      S.loadMs = Math.round(now()); S.env = env();
      P.start = P.end = now(); live = true; skip = 2;
    },
    begin, idleBegin, end, mark, report, copy, save, log,
    saved(ms) { saveMs += ms; },
    /** תקציר למסך ההגדרות ולבדיקות */
    summary: () => ({ stalls: S.nStall, ms: Math.round(S.msStall), playSec: Math.round(S.playSec), frames: S.frames, by: Object.entries(S.by).map(([c, b]) => ({ cause: c, name: causeName(c), n: b.n, ms: Math.round(b.ms), max: b.max })).sort((a, b) => b.ms - a.ms), audio: aud.state(), marks: S.marks.length, prev: !!prevS }),
    data: () => ({ ...S, audio: aud.state() }),
    dispose() { live = false; clearInterval(timer); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', save); },
  };
}
