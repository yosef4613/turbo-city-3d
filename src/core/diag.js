// מצב אבחון — ?diag (חלק מהליבה; פעיל רק עם הפרמטר, אחרת לא נטען בכלל — import דינמי מ-main.js).
// אוסף: GPU ודפדפן, רזולוציה ו-DPR, רמת האיכות (כולל האוטומטית), קצב פריימים (ממוצע/מינימום ב-10 שניות),
// זמן לכל מערכת (update/frame), renderer.info (קריאות ציור, משולשים, גיאומטריות, טקסטורות, תוכניות), זיכרון JS,
// אובדן/שחזור הקשר WebGL עם זמנים, "פריימים שחורים" (דגימת פיקסלים מהמסך), ושגיאות/אזהרות אחרונות בקונסול.
// סבב 3 (מהירות שלב 2): פיצול CPU מול GPU לכל פריים — זמן הסימולציה (וכמה צעדים), זמן ה-frame של המערכות (כולל
// הגשת הציור), וזמן ה-GPU האמיתי (EXT_disjoint_timer_query_webgl2, אם יש); הקצאות ואיסופי זבל (performance.memory),
// משימות ארוכות מחוץ לפריים (longtask), וסיווג כל "קפיצה" (>50 מ"ש) לפי הסיבה: CPU / GPU / איסוף זבל / אחר.
// "בדיקת ביצועים": מסלול מצלמה קבוע (~40 שניות: מרכז העסקים, העיר העתיקה, הגשר, הנמל), ביום ובלילה, בכל רמת איכות.
// הדוח — טקסט קריא בעברית: "העתק דוח" מעתיק, והוא נשמר ב-localStorage (‏tc3d.diag.last) ונגיש ב-?diag&last.
// &benchsec=N — אורך כל קטע במסלול (ברירת מחדל 10; בבדיקות — קצר) · &benchq=low,medium — רק הרמות האלה.
// סבב 6 (r6-flow): זרימה (אחוזונים של זמן הפריים, גם בנהיגה בלבד), סיכום מתחילת הריצה (היסטוגרמה, אחוז הזמן מעל 33 מ"ש,
// 3 החלונות הגרועים של 10 שנ' עם המיקום), מיקום לכל קפיצה מעל 100 מ"ש, חשמל/סוללה, F9 / Ctrl+Shift+D — העתקת הדוח,
// שמירה גם כשהלשונית מוסתרת. כל פריים — בלי הקצאות (מאגרים קבועים).
import { createDiagPanel } from '../ui/diag.js';

const KEY = 'tc3d.diag.last';
// הבנייה: שם קובץ המשחק כולל את ה-hash של התוכן (game-XXXX) — מזהה ייחודי לכל בנייה; ו-BUILD_ID.txt (רק בגרסה המפורסמת, play/)
const BUNDLE = (() => {
  try {
    const src = [...document.scripts].map((x) => x.src || '').find((u) => /\/game-[\w-]+\.js/.test(u)) || String(import.meta.url);
    const m = /([\w-]+)\.js/.exec(src.split('/').pop() || '');
    return m ? m[1] : '?';
  } catch { return '?'; }
})();
let buildId = '';
try {
  if (/\/play(\/|$)/.test(location.pathname)) {
    fetch('./BUILD_ID.txt', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((t) => { buildId = String(t || '').trim().slice(0, 60); }).catch(() => {});
  }
} catch { /* */ }
const WIN = 10; // שניות לחלון הקצב
const BENCH_SPOTS = [
  // היסטים יחסית ל-POI (כמו tests/shots/shots.json); המצלמה נעה מ-a ל-b ומביטה אל look
  { id: 'downtown', name: 'מרכז העסקים', poi: 'city_square', a: [-40, 2, 90], b: [40, 2, 50], look: { poi: 'mall', d: [0, 35, 0] } },
  { id: 'oldtown', name: 'העיר העתיקה', poi: 'old_town_market', a: [30, 1.8, 34], b: [10, 1.8, 14], look: { poi: 'old_town_market', d: [0, 4, 0] } },
  { id: 'bridge', name: 'הגשר', poi: 'river_bridge_suspension', a: [-90, 28, 70], b: [-40, 22, 40], look: { poi: 'city_square', d: [0, 45, 0] } },
  { id: 'port', name: 'הנמל', poi: 'port_gate', a: [60, 26, -60], b: [20, 18, -30], look: { poi: 'port_containers', d: [0, 10, 0] } },
];
// 'auto' — מה שהשחקן באמת מקבל (האיכות האוטומטית, כולל הורדת הרזולוציה); ראשונה, כי היא החשובה
const ALL_RUNS = [
  { q: 'auto', tod: 12 },
  { q: 'high', tod: 12 }, { q: 'medium', tod: 12 }, { q: 'low', tod: 12 },
  { q: 'high', tod: 22 }, { q: 'medium', tod: 22 }, { q: 'low', tod: 22 },
];
const QNAME = { high: 'גבוהה', medium: 'בינונית', low: 'נמוכה', auto: 'אוטומטית' };
const WXNAME = { clear: 'בהיר', cloudy: 'מעונן', rain: 'גשם', fog: 'ערפל', storm: 'סערה' };
const MODENAME = { pause: 'השהיה', menu: 'בתפריט', cutscene: 'קטע מצולם' };

const fmt = (n, d = 0) => (Number.isFinite(n) ? n.toFixed(d) : '—');
const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const lsGet = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const lsSet = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch { return false; } };

// לפני שהמשחק עולה: מאזינים לשגיאות (גם אם הטעינה נכשלת — הדוח יגיד למה)
export function earlyDiag() {
  const T0 = performance.now();
  const logs = [];
  const push = (kind, args) => {
    const text = args.map((a) => (a instanceof Error ? a.message : typeof a === 'object' ? safeJson(a) : String(a))).join(' ').slice(0, 400);
    logs.push({ t: performance.now() - T0, kind, text });
    if (logs.length > 40) logs.shift();
  };
  for (const kind of ['error', 'warn']) {
    const orig = console[kind].bind(console);
    console[kind] = (...a) => { try { push(kind, a); } catch { /* */ } orig(...a); };
  }
  window.addEventListener('error', (e) => push('error', [e.message || 'שגיאה']));
  window.addEventListener('unhandledrejection', (e) => push('error', ['Promise: ' + ((e.reason && e.reason.message) || e.reason)]));
  return { T0, logs };
}
function safeJson(o) { try { return JSON.stringify(o).slice(0, 200); } catch { return String(o); } }

export function startDiag({ early, params, systems, bus, clock, settings, loop, timings, idleStats = null, data = null }) {
  const T0 = early.T0;
  const R = systems.api('render');
  const renderer = R.renderer ? R.renderer() : null;
  const gl = renderer ? renderer.getContext() : null;
  const snap = () => { const e = systems.entries.get('render'); try { return (e && e.impl && e.impl.snapshot && e.impl.snapshot()) || {}; } catch { return {}; } };
  const events = []; // {t, kind, text}
  const ev = (kind, text) => { events.push({ t: performance.now() - T0, kind, text, tod: clock.label ? clock.label() : '' }); if (events.length > 60) events.shift(); };
  const ctxLog = { lost: 0, restored: 0, lostAt: 0, longest: 0 };
  let black = { samples: 0, black: 0, streak: 0, maxStreak: 0 };

  systems.setTiming(true);
  if (renderer) {
    const cv = renderer.domElement;
    cv.addEventListener('webglcontextlost', () => { ctxLog.lost++; ctxLog.lostAt = performance.now(); ev('lost', 'הקשר WebGL אבד'); });
    cv.addEventListener('webglcontextrestored', () => {
      ctxLog.restored++;
      const d = performance.now() - ctxLog.lostAt;
      ctxLog.longest = Math.max(ctxLog.longest, d);
      ev('restored', `הקשר WebGL שוחזר אחרי ${fmt(d / 1000, 1)} שנ׳`);
    });
    cv.addEventListener('webglcontextcreationerror', (e) => ev('error', 'יצירת הקשר נכשלה: ' + (e.statusMessage || '')));
  }
  bus.on('core:system-fallback', (e) => ev('fallback', `מערכת ${e.id} → ${e.status} (${e.phase}): ${e.error}`), 'diag');
  bus.on('render:quality', (e) => ev('quality', 'איכות → ' + (QNAME[e.level] || e.level)), 'diag');
  document.addEventListener('visibilitychange', () => ev('visibility', document.hidden ? 'הלשונית הוסתרה' : 'הלשונית חזרה'));

  // ---------- מידע קבוע ----------
  function gpuInfo() {
    if (!gl) return { vendor: '—', renderer: 'אין WebGL', version: '' };
    let vendor = '', name = '';
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      vendor = String(gl.getParameter(ext ? ext.UNMASKED_VENDOR_WEBGL : gl.VENDOR) || '');
      name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    } catch { /* */ }
    let maxTex = 0, maxSamples = 0;
    try { maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE); maxSamples = gl.getParameter(gl.MAX_SAMPLES); } catch { /* */ }
    const exts = ['KHR_parallel_shader_compile', 'EXT_color_buffer_float', 'EXT_disjoint_timer_query_webgl2', 'EXT_clip_control']
      .filter((x) => { try { return !!gl.getExtension(x); } catch { return false; } });
    return { vendor, renderer: name, version: String(gl.getParameter(gl.VERSION) || ''), maxTex, maxSamples, exts };
  }
  const GPU = gpuInfo();
  function browserInfo() {
    const ua = navigator.userAgent;
    const m = ua.match(/(Edg|OPR|Chrome|Firefox|Version)\/([\d.]+)/g) || [];
    const plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    return { ua, short: m.join(' '), platform: plat, cores: navigator.hardwareConcurrency || 0, mem: navigator.deviceMemory || 0, lang: navigator.language };
  }
  const BROWSER = browserInfo();

  // ---------- פיצול CPU / GPU לכל פריים (טבעת קבועה, בלי הקצאות) ----------
  const N = 2048;
  const R_T = new Float64Array(N), R_DT = new Float32Array(N), R_SIM = new Float32Array(N), R_ST = new Uint8Array(N);
  const R_FR = new Float32Array(N), R_GPU = new Float32Array(N).fill(-1), R_GC = new Uint8Array(N), R_AL = new Float32Array(N);
  let fno = 0;
  let tq = null;
  try { tq = gl ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null; } catch { tq = null; }
  const qPool = [], qPend = []; // [query, fno]
  let qActive = null, gpuOk = 0, gpuDisjoint = 0;
  const pmem = performance.memory || null;
  let lastHeap = pmem ? pmem.usedJSHeapSize : 0;
  const longTasks = []; // [t (שנ׳), ms]
  try {
    const po = new PerformanceObserver((list) => { for (const e of list.getEntries()) { longTasks.push([(e.startTime - T0) / 1000, e.duration]); if (longTasks.length > 200) longTasks.shift(); } });
    po.observe({ type: 'longtask', buffered: false });
  } catch { /* אין longtask (פיירפוקס) */ }
  // סבב 6 (r6-flow): מי גרם לפריים ארוך — Long Animation Frames (כרום 123+): לכל פריים מעל 50 מ"ש — הסקריפט הכבד
  // בו (מי הפעיל אותו: rAF של המשחק, Worker.onmessage, setTimeout, Promise, אירוע…; הפונקציה, הקובץ והמקום).
  // מצטבר לפי "מפעיל + פונקציה" (הקצאה רק בפריים ארוך).
  const loaf = new Map(); // key → { n, ms, max, block, at }
  let loafN = 0;
  try {
    const po2 = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.duration < 100 && !(e.blockingDuration > 50)) continue;
        loafN++;
        let top = null;
        for (const sc of e.scripts || []) if (!top || sc.duration > top.duration) top = sc;
        const file = top && top.sourceURL ? String(top.sourceURL).split('/').pop().split('?')[0] : '';
        const key = top
          ? `${top.invoker || top.invokerType || '?'}${top.sourceFunctionName ? ' → ' + top.sourceFunctionName : ''}${file ? ` (${file}${top.sourceCharPosition >= 0 ? ':' + top.sourceCharPosition : ''})` : ''}`
          : 'בלי סקריפט (ציור/פריסה/דפדפן)';
        const a = loaf.get(key) || { n: 0, ms: 0, max: 0, script: 0, at: 0 };
        a.n++; a.ms += e.duration; if (e.duration > a.max) { a.max = e.duration; a.at = (e.startTime - T0) / 1000; }
        a.script += top ? top.duration : 0;
        loaf.set(key, a);
        if (loaf.size > 60) { const k0 = loaf.keys().next().value; loaf.delete(k0); }
      }
    });
    po2.observe({ type: 'long-animation-frame', buffered: false });
  } catch { /* אין LoAF */ }
  function loafText() {
    if (!loafN) return null;
    const top = [...loaf].sort((a, b) => b[1].ms - a[1].ms).slice(0, 8);
    return top.map(([k, v]) => `${k}: ${v.n}× · סה"כ ${Math.round(v.ms)} מ"ש · מרבי ${Math.round(v.max)} מ"ש (ב-${mmss(v.at * 1000)}) · הסקריפט ${Math.round(v.script)} מ"ש`);
  }
  if (renderer) renderer.domElement.addEventListener('webglcontextrestored', () => { qPool.length = 0; qPend.length = 0; qActive = null; });
  function beginFrame() {
    fno++;
    R_GPU[fno % N] = -1;
    if (!tq || qActive || qPend.length > 6 || gl.isContextLost()) return;
    try {
      const q = qPool.pop() || gl.createQuery();
      gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
      qActive = q;
    } catch { qActive = null; }
  }
  function endGpu() {
    if (!tq || gl.isContextLost()) return;
    try {
      if (qActive) { gl.endQuery(tq.TIME_ELAPSED_EXT); qPend.push([qActive, fno]); qActive = null; }
      const disjoint = gl.getParameter(tq.GPU_DISJOINT_EXT);
      while (qPend.length) {
        const [q, n] = qPend[0];
        if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
        const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
        qPend.shift(); qPool.push(q);
        if (disjoint) { gpuDisjoint++; continue; }
        if (fno - n < N) { R_GPU[n % N] = ns / 1e6; gpuOk++; if (bench && bench.acc) { bench.acc.gpu += ns / 1e6; bench.acc.gn++; } }
      }
    } catch { /* */ }
  }
  function recordSplit(now, real) {
    const i = fno % N;
    const st = loop.stats || {};
    // frameMs של הלולאה נמדד אחרי שהפריים (כולל האבחון) מסתיים — כלומר כאן הוא של הפריים הקודם
    R_FR[(fno - 1 + N) % N] = st.frameMs || 0;
    R_T[i] = now; R_DT[i] = real; R_SIM[i] = st.simMs || 0; R_ST[i] = Math.min(255, st.steps || 0); R_FR[i] = 0;
    R_GC[i] = 0; R_AL[i] = 0;
    if (pmem) {
      const h = pmem.usedJSHeapSize, d = h - lastHeap;
      lastHeap = h;
      if (d < -524288) R_GC[i] = 1; else if (d > 0) R_AL[i] = d;
    }
    if (bench && bench.acc) { bench.acc.cpu += (st.simMs || 0) + (st.frameMs || 0); bench.acc.steps += st.steps || 0; bench.acc.cn++; } // frameMs — של הפריים הקודם (ממוצע — לא משנה)
  }
  // הסטטיסטיקה — על פריימים שהסתיימו (הנוכחי עוד בלי frameMs)
  function splitStats() {
    const now = (performance.now() - T0) / 1000;
    let n = 0, sim = 0, steps = 0, fr = 0, dt = 0, gN = 0, gpu = 0, gMax = 0, gc = 0, al = 0, dropped = 0;
    const hit = { cpu: 0, gpu: 0, gc: 0, other: 0, n: 0 };
    for (let k = 1; k < N && k < fno; k++) {
      const i = (fno - k) % N;
      if (now - R_T[i] > WIN) break;
      n++; sim += R_SIM[i]; steps += R_ST[i]; fr += R_FR[i]; dt += R_DT[i]; al += R_AL[i]; if (R_GC[i]) gc++;
      if (R_GPU[i] >= 0) { gN++; gpu += R_GPU[i]; if (R_GPU[i] > gMax) gMax = R_GPU[i]; }
      if (R_DT[i] > 0.05) {
        hit.n++;
        const ms = R_DT[i] * 1000, cpu = R_SIM[i] + R_FR[i];
        // הפריים הארוך "שייך" לעבודה של הפריים שלפניו (dt נמדד בתחילת הפריים): בודקים את שניהם
        const j = (fno - k - 1 + N) % N;
        const cpuP = R_SIM[j] + R_FR[j], gpuP = Math.max(R_GPU[i], R_GPU[j]);
        if (R_GC[i] || R_GC[j]) hit.gc++;
        else if (gpuP >= 0.55 * ms) hit.gpu++;
        else if (Math.max(cpu, cpuP) >= 0.55 * ms) hit.cpu++;
        else hit.other++;
      }
    }
    let lt = 0, ltMs = 0;
    for (const [t, ms] of longTasks) if (now - t <= WIN) { lt++; ltMs += ms; }
    const st = loop.stats || {};
    dropped = st.droppedTotal || 0;
    return {
      frames: n, sim: sim / Math.max(1, n), steps: steps / Math.max(1, n), fr: fr / Math.max(1, n), frameMs: (dt * 1000) / Math.max(1, n),
      gpu: gN ? gpu / gN : -1, gpuMax: gMax, gpuN: gN, timer: !!tq, gpuDisjoint,
      gc, allocMBs: dt > 0 ? al / 1048576 / dt : 0, heap: !!pmem, hit, longTasks: lt, longMs: ltMs, stepAvg: st.stepAvg || 0, dropped,
    };
  }

  // ---------- זרימה בנהיגה (סבב 6, r6-flow) ----------
  // רק פריימים שבהם השחקן נוהג (ברכב, מעל 2 מ'/שנ'): אחוזוני זמן הפריים, וכמה פריימים מעל 33 / 50 מ"ש לדקת נהיגה
  const DRV_N = 8192;
  const drvDt = new Float32Array(DRV_N), drvScratch = new Float32Array(DRV_N);
  let drvI = 0, drvN = 0, driving = false, drvCheck = 0;
  function checkDriving() {
    try {
      const P = systems.api('player');
      if (!P || !P.mode || P.mode() !== 'drive') { driving = false; return; }
      const p = P.position();
      driving = !!p && Math.abs(p.speed || 0) > 2;
    } catch { driving = false; }
  }
  function driveStats() {
    const n = Math.min(drvN, DRV_N);
    if (!n) return null;
    for (let k = 0; k < n; k++) drvScratch[k] = drvDt[(drvI - n + k + DRV_N) % DRV_N];
    const a = drvScratch.subarray(0, n); a.sort();
    let sum = 0, o33 = 0, o50 = 0;
    for (let k = 0; k < n; k++) { sum += a[k]; if (a[k] > 33.4) o33++; if (a[k] > 50) o50++; }
    const min = sum / 60000;
    return { frames: n, minutes: min, p50: a[Math.floor(n * 0.5)], p95: a[Math.min(n - 1, Math.floor(n * 0.95))], p99: a[Math.min(n - 1, Math.floor(n * 0.99))], max: a[n - 1], over33: o33, over50: o50, over33PerMin: o33 / Math.max(min, 1e-6), over50PerMin: o50 / Math.max(min, 1e-6) };
  }

  // ---------- איפה השחקן (למיקום של קפיצות וחלונות גרועים — נקרא לעיתים רחוקות, מותר להקצות) ----------
  function snapOf(id) { const e = systems.entries.get(id); try { return (e && e.impl && e.impl.snapshot && e.impl.snapshot()) || {}; } catch { return {}; } }
  function whereText() {
    try {
      const P = systems.api('player');
      const p = P && P.position ? P.position() : null;
      const sp = snapOf('player');
      const W = systems.api('world');
      const d = p && W && W.district ? W.district(p.x, p.z) : null;
      const M = systems.api('missions');
      const act = M && M.active ? M.active() : null;
      const C = systems.api('core');
      const mode = C && C.mode ? C.mode() : '';
      const how = sp.state === 'drive' || (P && P.mode && P.mode() === 'drive') ? 'ברכב' : 'ברגל';
      return `${p ? `x ${Math.round(p.x)}, z ${Math.round(p.z)}` : '?'}${d && (d.name || d.id) ? ` (${d.name || d.id})` : sp.district ? ` (${sp.district})` : ''}`
        + ` · ${how} ${p ? Math.round(Math.abs(p.kmh != null ? p.kmh : (p.speed || 0) * 3.6)) : 0} קמ"ש · משימה ${act && act.id ? act.id : '—'}`
        + ` · ${clock.label ? clock.label() : ''} · ${WXNAME[R.weather ? R.weather() : ''] || (R.weather ? R.weather() : '')}${mode && mode !== 'play' ? ' · ' + (MODENAME[mode] || mode) : ''}`;
    } catch { return '?'; }
  }

  // ---------- חשמל (סוללה): על סוללה ה-HD 620 מאט מאוד ----------
  let batt = null;
  try {
    if (navigator.getBattery) {
      navigator.getBattery().then((b) => {
        batt = b;
        b.addEventListener('chargingchange', () => ev('power', 'חשמל: ' + powerText()));
      }).catch(() => {});
    }
  } catch { /* */ }
  function powerText() {
    if (!batt) return navigator.getBattery ? 'לא ידוע' : 'לא ידוע (הדפדפן לא מדווח)';
    return `${batt.charging ? 'מחובר לחשמל' : 'על סוללה (המחשב עלול להאט)'} · ${Math.round(batt.level * 100)}%`;
  }

  // ---------- מתחילת הריצה (סבב 6): היסטוגרמה של זמן הפריים, הזמן מעל 33 מ"ש, וחלונות של 10 שנ' — בלי הקצאות ----------
  // סלים: חצי מ"ש עד 250 מ"ש, ומשם 10 מ"ש עד 5 שנ' (תקיעות ארוכות); האחרון — הכול מעבר
  const HB = 0.5, HC = 500, HB2 = 10, HN = HC + 475;
  const hist = new Uint32Array(HN + 1);
  const hIdx = (ms) => (ms < 250 ? (ms / HB) | 0 : Math.min(HN, HC + (((ms - 250) / HB2) | 0)));
  const hVal = (i) => (i < HC ? (i + 0.5) * HB : 250 + (i - HC + 0.5) * HB2);
  const run = { frames: 0, ms: 0, o33: 0, o33Ms: 0, o50: 0, o100: 0, max: 0 };
  const win = { t0: -1, frames: 0, ms: 0, o33Ms: 0, max: 0 };
  const worst = []; // עד 3: { fps, o33p, max, at, where } — הגרועים (הכי מעט פריימים לשנייה)
  let lastHitchEv = -10, hitchSupp = 0;
  function runRecord(now, ms) {
    hist[hIdx(ms)]++;
    run.frames++; run.ms += ms;
    if (ms > 33.4) { run.o33++; run.o33Ms += ms; }
    if (ms > 50) run.o50++;
    if (ms > 100) run.o100++;
    if (ms > run.max) run.max = ms;
    if (win.t0 < 0) win.t0 = now;
    win.frames++; win.ms += ms; if (ms > 33.4) win.o33Ms += ms; if (ms > win.max) win.max = ms;
    if (now - win.t0 >= 10) {
      const fps = win.frames / Math.max(1e-3, win.ms / 1000);
      if (worst.length < 3 || fps < worst[worst.length - 1].fps) {
        worst.push({ fps, o33p: (100 * win.o33Ms) / Math.max(1, win.ms), max: win.max, at: win.t0, where: whereText() });
        worst.sort((a, b) => a.fps - b.fps);
        if (worst.length > 3) worst.length = 3;
      }
      win.t0 = now; win.frames = 0; win.ms = 0; win.o33Ms = 0; win.max = 0;
    }
    // קפיצה מעל 100 מ"ש — לאירועים, עם המיקום (לכל היותר אחת ל-2 שנ'; השאר נספרות)
    if (ms > 100) {
      if (now - lastHitchEv >= 2) { lastHitchEv = now; ev('hitch', `פריים של ${Math.round(ms)} מ"ש${hitchSupp ? ` (ועוד ${hitchSupp} מאז הקודמת)` : ''}${topId ? ` · הכבדה בפריים שלפניו: ${topId} ${Math.round(topMs)} מ"ש` : ''} · ${whereText()}`); hitchSupp = 0; } else hitchSupp++;
    }
  }
  function histPct(p) {
    const target = Math.max(1, Math.ceil(p * run.frames));
    let c = 0;
    for (let i = 0; i <= HN; i++) { c += hist[i]; if (c >= target) return i === HN ? run.max : Math.min(run.max, hVal(i)); }
    return run.max;
  }

  // ---------- קצב פריימים ----------
  // 10 השניות האחרונות — מאגר טבעתי (בלי מערך חדש לכל פריים)
  const FT_N = 4096;
  const ftT = new Float64Array(FT_N), ftD = new Float32Array(FT_N), ftS = new Float32Array(FT_N);
  let ftI = 0, ftC = 0;
  function ftPush(t, dt) { ftT[ftI] = t; ftD[ftI] = dt; ftI = (ftI + 1) % FT_N; if (ftC < FT_N) ftC++; }
  function fpsRing() {
    const now = (performance.now() - T0) / 1000;
    let n = 0;
    while (n < ftC && now - ftT[(ftI - 1 - n + FT_N) % FT_N] <= WIN) n++;
    if (!n) return { avg: 0, min: 0, low1: 0, maxMs: 0, hitches: 0 };
    const at = (k) => (ftI - n + k + FT_N) % FT_N; // k=0 — הישן
    let sum = 0, maxDt = 0, hitches = 0, min = Infinity, j = 0, acc = 0;
    const t0 = ftT[at(0)];
    for (let k = 0; k < n; k++) {
      const dt = ftD[at(k)];
      sum += dt; if (dt > maxDt) maxDt = dt; if (dt > 0.05) hitches++;
      ftS[k] = dt;
      acc += dt;
      while (acc > 1 && j < k) { acc -= ftD[at(j)]; j++; }
      if (ftT[at(k)] - t0 >= 1) min = Math.min(min, (k - j + 1) / Math.max(acc, 1e-3));
    }
    if (!Number.isFinite(min)) min = n / Math.max(sum, 1e-3);
    const a = ftS.subarray(0, n); a.sort();
    const p99 = a[Math.max(0, n - 1 - Math.floor(n * 0.01))];
    return { avg: n / Math.max(sum, 1e-3), min, low1: 1 / Math.max(p99, 1e-4), maxMs: maxDt * 1000, hitches };
  }
  let frames = 0, sampleClock = 0, lastPanel = 0, lastSave = 0, timingFrames = 0;
  const timingAcc = {}, frameTm = {};
  let topId = '', topMs = 0;
  function fpsStats(list) {
    if (!list.length) return { avg: 0, min: 0, low1: 0, maxMs: 0, hitches: 0 };
    let sum = 0, maxDt = 0, hitches = 0;
    for (const [, dt] of list) { sum += dt; if (dt > maxDt) maxDt = dt; if (dt > 0.05) hitches++; }
    // המינימום: הקצב הנמוך ביותר בחלון של שנייה
    let min = Infinity;
    let j = 0, acc = 0;
    for (let i = 0; i < list.length; i++) {
      acc += list[i][1];
      while (acc > 1 && j < i) { acc -= list[j][1]; j++; }
      if (list[i][0] - list[0][0] >= 1) min = Math.min(min, (i - j + 1) / Math.max(acc, 1e-3));
    }
    if (!Number.isFinite(min)) min = list.length / Math.max(sum, 1e-3);
    const sorted = list.map((x) => x[1]).sort((a, b) => b - a);
    const p99 = sorted[Math.floor(sorted.length * 0.01)] || sorted[0];
    return { avg: list.length / Math.max(sum, 1e-3), min, low1: 1 / Math.max(p99, 1e-4), maxMs: maxDt * 1000, hitches };
  }

  // דגימת פיקסלים מהמסך (מיד אחרי הציור, לפני שהדפדפן מציג): 9 נקודות — כולן שחורות = "פריים שחור"
  const px = new Uint8Array(4);
  function sampleBlack() {
    if (!gl || !renderer || gl.isContextLost()) return;
    try {
      if (renderer.getRenderTarget() !== null || gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) !== null) return;
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      let dark = 0;
      for (let i = 0; i < 9; i++) {
        gl.readPixels(Math.floor(w * (0.2 + 0.3 * (i % 3))), Math.floor(h * (0.2 + 0.3 * Math.floor(i / 3))), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (px[0] <= 2 && px[1] <= 2 && px[2] <= 2) dark++;
      }
      black.samples++;
      if (dark === 9) {
        black.black++; black.streak++;
        if (black.streak === 2) ev('black', 'מסך שחור (כל 9 הנקודות שחורות, 4 שנ׳ ברציפות)');
        black.maxStreak = Math.max(black.maxStreak, black.streak);
      } else black.streak = 0;
    } catch { /* */ }
  }

  // ---------- המצב הנוכחי ----------
  function current() {
    const s = snap();
    const info = renderer ? renderer.info : null;
    const st = fpsRing();
    const pm = performance.memory;
    const tm = {};
    for (const id in timingAcc) tm[id] = { u: timingAcc[id].u / Math.max(1, timingFrames), f: timingAcc[id].f / Math.max(1, timingFrames) };
    return {
      fpsNow: loop.fps, fps: st,
      quality: R.quality ? R.quality() : '?', setting: settings.get('quality'), auto: !!s.auto, resScale: s.resScale || 1,
      pixelRatio: s.pixelRatio || (renderer ? renderer.getPixelRatio() : 0),
      canvas: renderer ? [renderer.domElement.width, renderer.domElement.height] : [0, 0],
      calls: s.calls || 0, triangles: s.triangles || 0,
      geometries: info ? info.memory.geometries : 0, textures: info ? info.memory.textures : 0, programs: info && info.programs ? info.programs.length : 0,
      js: pm ? { used: pm.usedJSHeapSize / 1048576, total: pm.totalJSHeapSize / 1048576, limit: pm.jsHeapSizeLimit / 1048576 } : null,
      lost: ctxLog.lost, restored: ctxLog.restored, isLost: !!(gl && gl.isContextLost()),
      black: { ...black }, timing: tm, statuses: systems.statuses(), tod: clock.label ? clock.label() : '', weather: R.weather ? R.weather() : '',
      up: performance.now() - T0, autoHistory: s.autoHistory || [], weak: !!s.weak, logDepth: !!s.logDepth,
      split: splitStats(), gpuCost: s.gpuCost || null,
      flow: loop.flow ? loop.flow(600) : null, drive: driveStats(), power: powerText(),
      run: run.frames ? { frames: run.frames, minutes: run.ms / 60000, fps: run.frames / Math.max(1e-3, run.ms / 1000), p50: histPct(0.5), p95: histPct(0.95), p99: histPct(0.99), o33p: (100 * run.o33Ms) / Math.max(1, run.ms), o33: run.o33, o50: run.o50, o100: run.o100, max: run.max } : null,
      idle: idleStats ? { ...idleStats } : null,
    };
  }

  // הערכת זיכרון ה-GPU של התוכן (טקסטורות וגיאומטריות בסצנה) — רק לדוח (מעבר על כל הסצנה)
  function gpuEstimate() {
    const scene = R.scene ? R.scene() : null;
    if (!scene) return null;
    const tex = new Map(), geos = new Set();
    scene.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      const mats = o.material ? [].concat(o.material) : [];
      for (const m of mats) {
        for (const k in m) { const v = m[k]; if (v && v.isTexture) tex.set(v.uuid, v); }
        if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) tex.set(v.uuid, v); }
      }
    });
    let t = 0, g = 0;
    for (const x of tex.values()) { const im = x.image || {}; t += (im.width || 0) * (im.height || 0) * 4 * (x.generateMipmaps !== false ? 1.33 : 1); }
    for (const geo of geos) { for (const k in geo.attributes) g += geo.attributes[k].array.byteLength; if (geo.index) g += geo.index.array.byteLength; }
    const s = snap();
    const [w, h] = renderer ? [renderer.domElement.width, renderer.domElement.height] : [0, 0];
    // מאגרי הציור (הערכה): HDR חצי־צף ×2, MSAA, עומק, bloom; צללים — לפי הרמה
    const q = R.quality ? R.quality() : 'high';
    const msaa = { high: 4, medium: 2, low: 0 }[q] || 0;
    const rt = w * h * (8 * 2 + (msaa ? msaa * 12 : 4) + 8 * 0.4);
    const sh = { high: 3 * 2048 * 2048, medium: 2 * 1024 * 1024, low: 1024 * 1024 }[q] * 4;
    return { texMB: t / 1048576, texCount: tex.size, geoMB: g / 1048576, geoCount: geos.size, rtMB: rt / 1048576, shadowMB: sh / 1048576, shadowMats: s.shadowMats || 0 };
  }

  // ---------- הדוח ----------
  let bench = null; // ריצה פעילה
  let benchResult = (lsGet() && lsGet().bench) || null;
  function reportText() {
    const c = current();
    const E = gpuEstimate();
    const L = [];
    L.push(`דוח אבחון — טורבו סיטי 3D · גרסה ${buildId || 'לא ידועה'} · קובץ ${BUNDLE}`);
    L.push(`נוצר: ${new Date().toLocaleString('he-IL')} · זמן ריצה ${mmss(c.up)} · שעה במשחק ${c.tod} · מזג אוויר ${c.weather}`);
    L.push('');
    L.push('== המחשב ==');
    L.push(`כרטיס מסך: ${GPU.renderer} (${GPU.vendor})`);
    L.push(`WebGL: ${GPU.version} · טקסטורה מרבית ${GPU.maxTex} · MSAA עד ${GPU.maxSamples} · הרחבות: ${(GPU.exts || []).join(', ') || '—'}`);
    L.push(`דפדפן: ${BROWSER.short} · ${BROWSER.platform} · ליבות ${BROWSER.cores}${BROWSER.mem ? ' · זיכרון ~' + BROWSER.mem + ' ג"ב' : ''}`);
    L.push(`מסך: חלון ${innerWidth}×${innerHeight}, מסך ${screen.width}×${screen.height}, DPR ${devicePixelRatio} · קנבס ${c.canvas[0]}×${c.canvas[1]} (pixelRatio ${c.pixelRatio})`);
    L.push(`חשמל: ${c.power}`);
    L.push('');
    if (c.run) {
      const r = c.run;
      L.push('== מתחילת הריצה ==');
      L.push(`${fmt(r.minutes, 1)} דק׳, ${r.frames} פריימים · ממוצע ${fmt(r.fps, 1)} fps · זמן פריים p50 ${fmt(r.p50, 1)} · p95 ${fmt(r.p95, 1)} · p99 ${fmt(r.p99, 1)} · מרבי ${fmt(r.max)} מ"ש`
        + ` · מעל 33 מ"ש: ${r.o33} פריימים (${fmt(r.o33p, 1)}% מהזמן) · מעל 50: ${r.o50} · מעל 100: ${r.o100}`);
      if (worst.length) {
        L.push('3 החלונות הגרועים (10 שנ׳ כל אחד):');
        worst.forEach((w, i) => L.push(`  ${i + 1}. ${mmss(w.at * 1000)} · ${fmt(w.fps, 1)} fps · ${fmt(w.o33p)}% מהזמן מעל 33 מ"ש · פריים ארוך ${fmt(w.max)} מ"ש · ${w.where}`));
      }
      L.push('');
    }
    L.push('== עכשיו ==');
    L.push(`איפה: ${whereText()}`);
    { // יוטיוב (audio/choir.js): השירים שנבדקו — נחסמו בסינון / התנגנו (הזיכרון ב-localStorage, tc3d.yt.*)
      const au = snapOf('audio'), y = au && au.yt;
      if (y) L.push(`יוטיוב: תחנה ${au.station}${au.choir ? ` (${au.choir.title || '—'}${au.choir.probe ? `, בדיקה ${au.choir.probe.ok === null ? 'רצה' : au.choir.probe.ok ? 'עברה' : 'נכשלה'} ${au.choir.probe.ms} מ"ש` : ''})` : ''} · חסומים ${y.blocked} · התנגנו ${y.ok}`
        + (y.log.length ? ' · ' + y.log.map((x) => `${x.title || x.id}: ${x.res === 'ok' ? 'עבר' : x.res === 'blocked' ? 'חסום' : x.res === 'probe' ? 'נבדק' : x.res}${x.why ? ' (' + x.why + ')' : ''}`).join(' | ') : ''));
      const so = au && au.source, sm = au && au.stream;             // r8: מה מתנגן בתחנה (יוטיוב / שידור חי / המלחין), ומה לא עלה בביקור הזה
      if (so) {
        const SRC = { yt: 'יוטיוב', stream: 'שידור חי (קול חי מיוזיק)', composer: 'המלחין' }, PH = { off: 'כבוי', idle: 'מחכה (לא ברכב)', load: 'מתחבר', play: 'מתנגן', fail: 'נכשל' };
        L.push(`רדיו: ${au.station} · מקור ${SRC[so.kind] || '—'}${so.kind === 'composer' && so.composer ? ' (' + so.composer + ')' : ''}`
          + (sm && sm.phase !== 'off' ? ` · שידור חי: ${PH[sm.phase] || sm.phase}${sm.how ? ', ' + sm.how : ''}${sm.ok ? ', ' + sm.time + ' שנ׳' : ''}${sm.failed ? ' — ' + sm.failed : ''}` : '')
          + (so.dead.length ? ' · לא עלו: ' + so.dead.map((u) => u.replace(/^https?:\/\/[^/]+\//, '')).join(', ') : '')
          + (so.ytApiDead ? ' · הנגן של יוטיוב לא עלה' : so.ytGone.length ? ' · יוטיוב חסום: ' + so.ytGone.join(', ') : ''));
      }
      const f = au && au.flash;                                     // מבזק / פרסומות בתחנות האחרות (audio/flash.js)
      if (f) L.push(`מבזק: ${f.count} מבזקים · בתור ${f.queue.length ? f.queue.map((q) => q.cat + (q.urgent ? '!' : '')).join(',') : '—'} · פרסומות ${f.ads.count} (ביוטיוב: ${f.ads.songs}/${f.ads.adNext} שירים, במלחין: עוד ${f.ads.nextIn} שנ׳)${f.active ? ' · עכשיו: ' + (f.kind === 'ad' ? 'פרסומת' : 'מבזק') : ''}`);
    }
    L.push(`איכות: ${QNAME[c.quality] || c.quality}${c.auto ? ` (אוטומטית, רזולוציה ${Math.round(c.resScale * 100)}%)` : ''} · הגדרה: ${QNAME[c.setting] || c.setting}${c.weak ? ' · כרטיס משולב (מתחילים נמוך)' : ''} · עומק לוגריתמי: ${c.logDepth ? 'כן' : 'לא (?ldb=0)'}`);
    L.push(`קצב: עכשיו ${c.fpsNow} · ב-10 שנ׳: ממוצע ${fmt(c.fps.avg, 1)}, מינימום ${fmt(c.fps.min, 1)}, 1% נמוך ${fmt(c.fps.low1, 1)}, פריים ארוך ${fmt(c.fps.maxMs)} מ"ש, קפיצות (>50 מ"ש) ${c.fps.hitches}`);
    if (c.flow && c.flow.frames) {
      const f = c.flow;
      L.push(`זרימה (${f.frames} הפריימים האחרונים): זמן פריים p50 ${fmt(f.p50, 1)} · p95 ${fmt(f.p95, 1)} · p99 ${fmt(f.p99, 1)} · מרבי ${fmt(f.max)} מ"ש · מעל 33 מ"ש: ${f.over33}, מעל 50: ${f.over50} · CPU של המשחק p95 ${fmt(f.cpu.p95, 1)} / p99 ${fmt(f.cpu.p99, 1)} / מרבי ${fmt(f.cpu.max, 1)} מ"ש`);
    }
    if (c.drive) {
      const d = c.drive;
      L.push(`זרימה בנהיגה (${fmt(d.minutes, 1)} דק׳, ${d.frames} פריימים): p50 ${fmt(d.p50, 1)} · p95 ${fmt(d.p95, 1)} · p99 ${fmt(d.p99, 1)} · מרבי ${fmt(d.max)} מ"ש · מעל 33 מ"ש: ${d.over33} (${fmt(d.over33PerMin, 1)} לדקה) · מעל 50: ${d.over50} (${fmt(d.over50PerMin, 1)} לדקה)`);
    }
    if (data && data.loads) {
      const ld = data.loads();
      const late = ld.filter((x) => x.late);
      const big = ld.filter((x) => !x.late).sort((a, b) => b.parseMs - a.parseMs).slice(0, 4);
      L.push(`קבצי נתונים: ${ld.length} (פענוח ${fmt(ld.reduce((a, x) => a + x.parseMs, 0))} מ"ש${big.length ? '; הכבדים: ' + big.map((x) => `${x.path} ${x.kb} ק"ב/${fmt(x.parseMs, 1)}`).join(', ') : ''})`
        + ` · בזמן משחק: ${late.length ? late.map((x) => `${x.path} ${x.kb} ק"ב/${fmt(x.parseMs, 1)} מ"ש`).join(', ') : 'אין'}`);
    }
    if (c.idle) L.push(`עבודה דחויה (idle): רצו ${c.idle.ran}, בכוח ${c.idle.forced}, ממתינות ${c.idle.pending}, מרבי לפריים ${fmt(c.idle.maxMs, 1)} מ"ש, חרגו מ-2 מ"ש: ${c.idle.over}${c.idle.slow ? ` (הכבדה: ${c.idle.slow} ${fmt(c.idle.slowMs, 1)} מ"ש)` : ''}`);
    L.push(`ציור: ${c.calls} קריאות, ${fmt(c.triangles / 1e6, 2)} מיליון משולשים · גיאומטריות ${c.geometries} · טקסטורות ${c.textures} · תוכניות שיידר ${c.programs}`);
    // הערכת העלות ב-GPU (r6-gpu: מודל של כרטיס משולב — לא מדידה): מילוי פיקסלים, מעברי מסך מלא, צל, גאומטריה
    if (c.gpuCost && Number.isFinite(c.gpuCost.estMs)) {
      const g = c.gpuCost;
      L.push(`GPU (הערכה, לא מדידה): ~${fmt(g.estMs, 1)} מ"ש לפריים = מילוי ${fmt(g.fillMs, 1)} + מסך מלא ${fmt(g.postMs, 1)} + צל ${fmt(g.shadowMs, 1)} + גאומטריה ${fmt(g.geoMs, 1)}`
        + (g.px ? ` · ${fmt(g.px / 1e6, 2)} מיליון פיקסלים × overdraw ${fmt(g.od, 1)}` : ''));
    }
    if (E) L.push(`זיכרון GPU (הערכה): טקסטורות ${fmt(E.texMB)} מ"ב (${E.texCount}) · גיאומטריה ${fmt(E.geoMB)} מ"ב (${E.geoCount}) · מאגרי ציור ~${fmt(E.rtMB)} מ"ב · צללים ${fmt(E.shadowMB)} מ"ב`);
    if (c.js) L.push(`זיכרון JS: ${fmt(c.js.used)} מ"ב בשימוש מתוך ${fmt(c.js.total)} (גבול ${fmt(c.js.limit)})`);
    L.push(`הקשר WebGL: אבד ${c.lost} פעמים, שוחזר ${c.restored}${ctxLog.longest ? `, השחזור הארוך ${fmt(ctxLog.longest / 1000, 1)} שנ׳` : ''}${c.isLost ? ' · אבוד עכשיו!' : ''}`);
    L.push(`מסך שחור: ${c.black.black} דגימות שחורות מתוך ${c.black.samples} (רצף מרבי ${c.black.maxStreak})`);
    if (timings && timings.prewarm) L.push(`טעינה: ${fmt(timings.loadMs / 1000, 1)} שנ׳ · קומפילציה מראש ${timings.prewarm.ms || 0} מ"ש (${timings.prewarm.programs || 0} תוכניות${timings.prewarm.parallel ? ', במקביל — KHR_parallel_shader_compile' : ''})`
      + (timings.prewarmMs != null ? ` · הכנה (כל המערכות) ${Math.round(timings.prewarmMs)} מ"ש · התייצבות ${Math.round(timings.settleMs || 0)} מ"ש (${timings.settleFrames || 0} פריימים)` : ''));
    if (systems.initTimes) {
      const it = Object.entries(systems.initTimes()).filter(([, v]) => v >= 50).sort((a, b) => b[1] - a[1]);
      if (it.length) L.push('טעינה לפי מערכת (מ"ש): ' + it.map(([k, v]) => `${k} ${v}`).join(' · ') + (timings && timings.dataMs ? ` · נתונים ${Math.round(timings.dataMs)}` : ''));
      const hp = systems.initHeap ? Object.entries(systems.initHeap()).filter(([, v]) => v >= 5).sort((a, b) => b[1] - a[1]) : [];
      if (hp.length) L.push('זיכרון JS שנוסף באתחול (מ"ב, בערך): ' + hp.map(([k, v]) => `${k} ${v}`).join(' · '));
    }
    const bad = Object.entries(c.statuses).filter(([, v]) => v !== 'ok' && v !== 'stub');
    L.push(`מערכות: ${bad.length ? bad.map(([k, v]) => k + '=' + v).join(', ') : 'כולן תקינות'}`);
    const tm = Object.entries(c.timing).map(([id, v]) => [id, v.u, v.f]).sort((a, b) => b[1] + b[2] - (a[1] + a[2]));
    if (tm.length) {
      L.push('זמן לפריים לכל מערכת (מ"ש, update / frame):');
      L.push('  ' + tm.map(([id, u, f]) => `${id} ${fmt(u, 2)}/${fmt(f, 2)}`).join(' · '));
    }
    {
      const p = c.split;
      const cpu = p.sim + p.fr;
      L.push(`פיצול לפריים (ממוצע ${WIN} שנ׳, ${p.frames} פריימים, פריים ${fmt(p.frameMs, 1)} מ"ש): CPU ${fmt(cpu, 1)} מ"ש = סימולציה ${fmt(p.sim, 1)} (${fmt(p.steps, 1)} צעדים, ${fmt(p.stepAvg, 2)} מ"ש לצעד) + ציור ומערכות ${fmt(p.fr, 1)}`
        + ` · GPU ${p.timer ? (p.gpu >= 0 ? `${fmt(p.gpu, 1)} מ"ש (מרבי ${fmt(p.gpuMax, 1)})` : 'אין עדיין מדידה') : 'אין מדידה (אין EXT_disjoint_timer_query_webgl2)'}`
        + ` · מחוץ לפריים (המתנה לדפדפן/דרייבר/vsync) ${fmt(Math.max(0, p.frameMs - cpu), 1)} מ"ש`);
      const bott = p.timer && p.gpu >= 0 ? (p.gpu > cpu * 1.15 ? 'GPU' : cpu > p.gpu * 1.15 ? 'CPU' : 'מאוזן') : (cpu > p.frameMs * 0.7 ? 'CPU' : 'כנראה GPU/דרייבר');
      L.push(`הצוואר: ${bott} · קפיצות לפי סיבה: CPU ${p.hit.cpu}, GPU ${p.hit.gpu}, איסוף זבל ${p.hit.gc}, אחר ${p.hit.other} (מתוך ${p.hit.n})`
        + ` · הקצאות ${p.heap ? `~${fmt(p.allocMBs, 1)} מ"ב/שנ׳, איסופי זבל ${p.gc} ב-${WIN} שנ׳` : 'אין performance.memory'}`
        + ` · משימות ארוכות מחוץ לפריים ${p.longTasks} (${fmt(p.longMs)} מ"ש) · צעדים שוויתרנו עליהם (האטה) ${p.dropped}`);
    }
    {
      const lf = loafText();
      if (lf) { L.push(`פריימים ארוכים מעל 100 מ"ש — מי גרם (Long Animation Frames, ${loafN} פריימים):`); for (const x of lf) L.push('  ' + x); }
    }
    if (c.autoHistory.length) L.push('האיכות האוטומטית: ' + c.autoHistory.map((h) => `${mmss(h.t * 1000)} ${h.what} ${h.from}→${h.to} (${h.fps} fps)`).join(' · '));
    L.push('');
    if (benchResult) { L.push(...benchText(benchResult)); L.push(''); }
    L.push('== אירועים ==');
    if (!events.length) L.push('אין');
    for (const e of events.slice(-25)) L.push(`${mmss(e.t)} [${e.tod}] ${e.text}`);
    L.push('');
    L.push('== שגיאות ואזהרות אחרונות בקונסול ==');
    // רעש ידוע: עצירה בגלל readPixels (הדגימה שלנו), ואזהרות שחרור של אובייקטים מההקשר הישן אחרי שחזור
    const logs = early.logs.filter((l) => !/GPU stall due to ReadPixels|does not belong to this context/.test(l.text));
    if (!logs.length) L.push('אין');
    for (const l of logs.slice(-15)) L.push(`${mmss(l.t)} ${l.kind === 'error' ? 'שגיאה' : 'אזהרה'}: ${l.text}`);
    return L.join('\n');
  }
  function benchText(b) {
    const L = [];
    L.push(`== בדיקת ביצועים (${b.when}, מסלול ${b.secs} שנ׳: ${BENCH_SPOTS.map((s) => s.name).join(' → ')}) ==`);
    L.push('איכות | שעה | ממוצע fps | מינימום | 1% נמוך | פריים ארוך (מ"ש) | קפיצות | קריאות ציור | משולשים (מ׳) | גיאומטריות/טקסטורות | JS (מ"ב) | CPU / GPU (מ"ש לפריים)');
    for (const r of b.rows) {
      L.push(`${QNAME[r.q]}${r.q === 'auto' ? ` (→${QNAME[r.lvl] || r.lvl}, ${Math.round((r.res || 1) * 100)}%)` : ''} | ${r.tod === 12 ? 'יום' : 'לילה'} | ${fmt(r.avg, 1)} | ${fmt(r.min, 1)} | ${fmt(r.low1, 1)} | ${fmt(r.maxMs)} | ${r.hitches} | ${fmt(r.calls)} | ${fmt(r.tris / 1e6, 2)} | ${r.geo}/${r.tex} | ${r.js ? fmt(r.js) : '—'} | ${r.cpu != null ? fmt(r.cpu, 1) : '—'} / ${r.gpu != null && r.gpu >= 0 ? fmt(r.gpu, 1) : '—'}`);
    }
    if (b.spots) {
      L.push('לפי מקום (ממוצע fps בכל הריצות): ' + Object.entries(b.spots).map(([k, v]) => `${(BENCH_SPOTS.find((s) => s.id === k) || {}).name || k} ${fmt(v.n / Math.max(v.t, 1e-3), 1)}`).join(' · '));
    }
    if (b.lost) L.push(`במהלך הבדיקה הקשר WebGL אבד ${b.lost} פעמים!`);
    if (b.cancelled) L.push('הבדיקה הופסקה לפני הסוף.');
    return L;
  }
  function saveReport() { return lsSet({ at: Date.now(), text: reportText(), bench: benchResult }); }

  async function copyReport() {
    const text = reportText();
    saveReport();
    try { await navigator.clipboard.writeText(text); return true; } catch { /* */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }

  // ---------- בדיקת הביצועים ----------
  const autoSave = !params.has('last');
  const onlyQ = (params.get('benchq') || '').split(',').filter(Boolean);
  const BENCH_RUNS = onlyQ.length ? ALL_RUNS.filter((r) => onlyQ.includes(r.q)) : ALL_RUNS;
  const segSec = Math.max(0.5, Number(params.get('benchsec')) || 10);
  const W = systems.api('world');
  function pose(spot, k) {
    const p = W.poi ? W.poi(spot.poi) : null;
    const lp = W.poi ? W.poi(spot.look.poi) : null;
    if (!p || !lp) return null;
    const lerp = (a, b) => a + (b - a) * k;
    const x = p.x + lerp(spot.a[0], spot.b[0]), z = p.z + lerp(spot.a[2], spot.b[2]);
    const y = (W.heightAt ? W.heightAt(x, z) || 0 : 0) + lerp(spot.a[1], spot.b[1]);
    const lx = lp.x + spot.look.d[0], lz = lp.z + spot.look.d[2];
    const ly = (W.heightAt ? W.heightAt(lp.x, lp.z) || 0 : 0) + spot.look.d[1];
    return { x, y, z, lx, ly, lz, fov: 60 };
  }
  function startBench() {
    if (bench) return false;
    bench = {
      prev: { quality: settings.get('quality'), tod: clock.tod },
      run: -1, t: 0, rows: [], spots: {}, lost0: ctxLog.lost, list: [], acc: null,
    };
    nextRun();
    ev('bench', 'בדיקת ביצועים התחילה');
    return true;
  }
  function nextRun() {
    bench.run++;
    if (bench.run >= BENCH_RUNS.length) return finishBench(false);
    const r = BENCH_RUNS[bench.run];
    settings.set('quality', r.q);
    if (clock.set) clock.set(r.tod);
    bench.t = -Math.min(1.5, segSec * 0.5); // התייצבות אחרי החלפת רמה (קומפילציה, הקצאות) — לא נמדד
    bench.list = [];
    bench.acc = { calls: 0, tris: 0, n: 0, cpu: 0, cn: 0, steps: 0, gpu: 0, gn: 0 };
  }
  function benchFrame(dt) {
    const r = BENCH_RUNS[bench.run];
    const total = segSec * BENCH_SPOTS.length;
    const tt = Math.max(0, bench.t);
    const si = Math.min(BENCH_SPOTS.length - 1, Math.floor(tt / segSec));
    const k = (tt - si * segSec) / segSec;
    const p = pose(BENCH_SPOTS[si], k);
    if (p && R.setCameraOverride) R.setCameraOverride(p);
    // הפריים שהסתיים עכשיו צויר עם המצלמה של הפריים הקודם; חצי שנייה ראשונה בכל מקום (טעינת אריחים) — לא נמדדת
    if (bench.t > 0 && k * segSec > Math.min(0.5, segSec * 0.2) && dt <= 0.5) {
      bench.list.push([bench.t, dt]);
      const sp = bench.spots[BENCH_SPOTS[si].id] || (bench.spots[BENCH_SPOTS[si].id] = { t: 0, n: 0 });
      sp.t += dt; sp.n++;
      const st = R.stats ? R.stats() : null;
      if (st) { bench.acc.calls += st.calls; bench.acc.tris += st.triangles; bench.acc.n++; }
    }
    bench.t += Math.min(dt, 0.1);
    if (bench.t >= total) {
      const s = fpsStats(bench.list);
      const info = renderer ? renderer.info.memory : { geometries: 0, textures: 0 };
      const pm = performance.memory;
      const rs = snap();
      bench.rows.push({ q: r.q, tod: r.tod, ...s, lvl: R.quality ? R.quality() : '', res: rs.resScale || 1, calls: bench.acc.calls / Math.max(1, bench.acc.n), tris: bench.acc.tris / Math.max(1, bench.acc.n), geo: info.geometries, tex: info.textures, js: pm ? pm.usedJSHeapSize / 1048576 : 0, cpu: bench.acc.cpu / Math.max(1, bench.acc.cn), gpu: bench.acc.gn ? bench.acc.gpu / bench.acc.gn : -1 });
      nextRun();
    }
  }
  function finishBench(cancelled) {
    const b = bench;
    bench = null;
    if (R.setCameraOverride) R.setCameraOverride(null);
    settings.set('quality', b.prev.quality);
    if (clock.set) clock.set(b.prev.tod);
    benchResult = { when: new Date().toLocaleString('he-IL'), secs: segSec * BENCH_SPOTS.length, rows: b.rows, spots: b.spots, lost: ctxLog.lost - b.lost0, cancelled };
    ev('bench', cancelled ? 'בדיקת ביצועים הופסקה' : 'בדיקת ביצועים הסתיימה');
    saveReport();
    panel && panel.showBench(benchText(benchResult).join('\n'));
  }
  function benchProgress() {
    if (!bench) return null;
    const total = segSec * BENCH_SPOTS.length;
    const r = BENCH_RUNS[Math.min(bench.run, BENCH_RUNS.length - 1)];
    return { run: bench.run + 1, runs: BENCH_RUNS.length, q: QNAME[r.q], when: r.tod === 12 ? 'יום' : 'לילה', p: Math.max(0, bench.t) / total };
  }

  // ---------- בדיקת שחזור (כפתור): אובדן הקשר בכוח ושחזור אחרי 2 שניות ----------
  function testLose() {
    const ext = gl && gl.getExtension('WEBGL_lose_context');
    if (!ext || gl.isContextLost()) return false;
    ev('test', 'בדיקת שחזור: אובדן הקשר בכוח');
    ext.loseContext();
    setTimeout(() => { try { ext.restoreContext(); } catch { /* */ } }, 2000);
    return true;
  }

  // ---------- כל פריים (נקרא מהלולאה אחרי הציור) ----------
  function frame(real) {
    const now = (performance.now() - T0) / 1000;
    frames++;
    endGpu();
    recordSplit(now, real);
    // הזמן האמיתי של הפריים (הלולאה חותכת את real ל-250 מ"ש; תקיעה של 2 שנ' צריכה להיראות כמו שהיא)
    const rawMs = loop.stats && loop.stats.rawMs > 0 ? loop.stats.rawMs : real * 1000;
    if (real > 0 && real < 1) ftPush(now, real);
    if (rawMs > 0 && rawMs < 30000 && !document.hidden) runRecord(now, rawMs);
    if (++drvCheck >= 10) { drvCheck = 0; checkDriving(); }
    if (driving && rawMs > 0 && rawMs < 30000) { drvDt[drvI] = rawMs; drvI = (drvI + 1) % DRV_N; drvN++; }
    // הזמנים של הפריים הזה (לכל מערכת) — ומהם המערכת הכבדה ביותר (בשביל "מי אשם" בקפיצה הבאה)
    topId = ''; topMs = 0;
    if (systems.addTimingTo) {
      systems.addTimingTo(frameTm);
      for (const id in frameTm) {
        const f = frameTm[id], ms = f.u + f.f;
        if (ms > topMs) { topMs = ms; topId = id; }
        const a = timingAcc[id] || (timingAcc[id] = { u: 0, f: 0 });
        a.u += f.u; a.f += f.f; f.u = 0; f.f = 0;
      }
    } else { const tk = systems.takeTiming(); for (const id in tk) { const a = timingAcc[id] || (timingAcc[id] = { u: 0, f: 0 }); a.u += tk[id].u; a.f += tk[id].f; } }
    timingFrames++;
    if (bench) benchFrame(real);
    sampleClock += real;
    if (sampleClock >= 2) { sampleClock = 0; sampleBlack(); }
    if (now - lastPanel >= 0.5) {
      lastPanel = now;
      if (panel) panel.update(current(), benchProgress());
      // הזמנים: ממוצע של החצי שנייה האחרונה
      for (const id in timingAcc) { timingAcc[id].u = 0; timingAcc[id].f = 0; }
      timingFrames = 0;
    }
    // שמירה אוטומטית (כדי שאחרי מסך שחור/קריסה הדוח יחכה ב-?diag&last); עם &last — לא דורסים את הדוח הישן
    if (autoSave && now - lastSave >= 30) { lastSave = now; saveReport(); }
  }

  const panel = createDiagPanel({
    onBench: () => startBench(),
    onCancel: () => { if (bench) finishBench(true); },
    onCopy: () => copyReport(),
    onLose: () => testLose(),
    gpu: GPU, browser: BROWSER,
    last: params.has('last') ? lsGet() : null,
  });
  ev('start', 'מצב אבחון פעיל');
  window.addEventListener('beforeunload', () => { if (autoSave) saveReport(); });
  // גם כשהלשונית מוסתרת / נסגרת בנייד (beforeunload לא תמיד נקרא) — הדוח נשמר
  window.addEventListener('pagehide', () => { if (autoSave) saveReport(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && autoSave) saveReport(); });
  // F9 (או Ctrl+Shift+D) — מעתיק את הדוח בלי לפתוח את הלוח
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'F9' && !(e.ctrlKey && e.shiftKey && e.code === 'KeyD')) return;
    e.preventDefault();
    copyReport().then((ok) => { if (panel && panel.flash) panel.flash(ok ? 'הדוח הועתק' : 'ההעתקה נחסמה — הדוח נשמר (?diag&last)'); });
  });

  return { frame, beginFrame, split: splitStats, report: reportText, current, startBench, cancelBench: () => bench && finishBench(true), copy: copyReport, save: saveReport, testLose, get benching() { return !!bench; }, get benchResult() { return benchResult; } };
}

// ?diag&last לפני שהמשחק עולה (או כשהטעינה נכשלה): מציג את הדוח השמור
export function showLastOnly() {
  const last = lsGet();
  createDiagPanel({ last, onCopy: async () => { try { await navigator.clipboard.writeText(last ? last.text : ''); return true; } catch { return false; } } });
}
