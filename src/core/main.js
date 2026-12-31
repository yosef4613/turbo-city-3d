// נקודת הכניסה: מקים את הליבה, טוען את 12 המערכות לפי needs, ומפעיל את הלולאה.
// פרמטרים בכתובת: ?test (מצב בדיקה: סימולציה ידנית, window.__TC3D, אחסון בזיכרון) · &run (במצב בדיקה — גם לולאה רגילה)
// &seed=N · &fallback=all|id,id (גרסאות גיבוי בכוח) · &fail=id (כשל מכוון ב-init) · &failrun=id (כשל מכוון ב-update)
// &tod=17.5 (שעה בהתחלה) · &nosave (לא לטעון שמירה)
// &budget (r3-perf3, מצב מדידה) — במצב בדיקה, אבל עם תקציבי המשחק האמיתיים: step() מריץ את העבודה הדחויה בתקציב של
//   פריים (idle.run) ולא מרוקן את התור, ו-ctx.sync=false (city/world/hud מתנהגים כמו בלולאה האמיתית). כך כלי הזרימה
//   רואים את הקפיצות שהמשחק באמת רואה. בלי &budget — ctx.sync=true, כמו קודם (בדיקות דטרמיניסטיות).
// ?diag — מצב אבחון (לוח בפינה, בדיקת ביצועים, דוח להעתקה — src/core/diag.js) · ?diag&last — הדוח השמור האחרון
import '../ui/theme.css';
import { createBus } from './bus.js';
import { createClock } from './clock.js';
import { fromCivil } from '../shared/hebcal.js';
import { createStorage } from './storage.js';
import { createSettings } from './settings.js';
import { createInput } from './input.js';
import { createData } from './data.js';
import { createRngHub } from './rng.js';
import { createLoop, STEP } from './loop.js';
import { slowMeshes } from './slow_shaders.js';
import { createIdle, FRAME_BUDGET_MS, SLICE_MS } from './idle.js';
import { createSystems } from './systems.js';
import { createSaveManager } from './save.js';
import { REGISTRY } from './registry.js';
import { exposeTestApi } from './testapi.js';
import { createLoading } from '../ui/loading.js';
import { latestSave } from '../ui/opening/slots.js';
import { showVersion } from '../ui/version.js';
import { createBlackbox } from './blackbox.js';
import { startPrebuild } from './prebuild.js';
import { settleRegions, stepRegions } from './far_region.js';
import { openBootCache, setBootData, bootCacheOk, bootCacheHas } from './boot_cache.js';
import { YOSEF } from '../systems/player/character.js';

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
// &persist — במצב בדיקה עם האחסון האמיתי (localStorage) וטעינת השמירה האוטומטית בעלייה — רענון דף אמיתי (tests/save)
const PERSIST = !TEST || params.has('persist');
const SYNC = TEST && !params.has('budget'); // בבדיקה רגילה: בנייה ועבודה דחויה בלי תקציב (דטרמיניסטי)
const SEED = Number(params.get('seed')) || 1;
const loading = createLoading(document.getElementById('loading'));
showVersion(); // מספר הגרסה בפינה — כבר ממסך הטעינה
const DIAG = params.has('diag');
// ?test&realidle (כלי הגמגומים, tests/perf/cpu_drive.mjs): העבודה הדחויה רצה בתקציב כמו בלולאה האמיתית (לא מתרוקנת בכל צעד),
// וההתייצבות שאחרי הטעינה מלאה — כך שהמדידה בצעדים ידניים מראה את מה שהשחקן מרגיש
const REALIDLE = params.has('realidle');
// האבחון נטען רק עם ?diag (קובץ נפרד). המאזינים לשגיאות — מההתחלה, כדי שגם כשל בטעינה ייכנס לדוח
const diagMod = DIAG ? import('./diag.js') : null;
let diagEarly = null;
if (diagMod) diagMod.then((m) => { diagEarly = m.earlyDiag(); }).catch(() => {});

// פריימים מאחורי מסך הטעינה עד שהציור "מתייצב": אין תוכניות שיידר, גאומטריות וטקסטורות חדשות stable פריימים ברצף,
// והתור של העבודה הדחויה ריק (loop.step(0) — ריקון התור ופריים ציור, בלי סימולציה). לכל היותר maxMs.
async function settleFrames(loop, idle, systems, onProgress, { maxMs = 5000, stable = 2, minFrames = 3 } = {}) {
  let ren = null;
  try { const R = systems.api('render'); ren = R && R.renderer ? R.renderer() : null; } catch { ren = null; }
  const sig = () => {
    const i = ren && ren.info;
    return i ? (i.programs ? i.programs.length : 0) * 1e8 + i.memory.geometries * 1e4 + i.memory.textures : 0;
  };
  const t0 = performance.now();
  let last = -1, same = 0, frames = 0;
  while (performance.now() - t0 < maxMs) {
    await new Promise((r) => requestAnimationFrame(() => r()));
    loop.step(0);
    // מאחורי מסך הטעינה אין מה לשמור על קצב פריימים: העבודה הדחויה בפרוסות גדולות (במשחק — 2 מ"ש לפריים)
    if (idle.pending) idle.run(performance.now(), 30, 30);
    frames++;
    const s = sig();
    same = s === last ? same + 1 : 0;
    last = s;
    onProgress(Math.min(1, Math.max(frames / (minFrames + stable + 2), (performance.now() - t0) / maxMs)));
    if (frames >= minFrames && same >= stable && !idle.pending) break;
  }
  return { frames };
}

function createMarks() {
  const idx = new Map(), names = [];
  let val = new Float64Array(64), prev = new Float64Array(64);
  return {
    // הקופסה השחורה (blackbox.js): בסוף כל פריים — הערכים נשמרים כ"פריים הקודם" ומתאפסים; topPrev — המקטע הכבד בו (רק בתקיעה)
    swap() { const t = prev; prev = val; val = t; val.fill(0); },
    topPrev() { let k = -1, m = 0; for (let i = 0; i < names.length; i++) if (prev[i] > m) { m = prev[i]; k = i; } return k < 0 ? null : [names[k], m]; },
    add(k, ms) { let i = idx.get(k); if (i === undefined) { if (names.length >= 64) return; i = names.length; idx.set(k, i); names.push(k); } val[i] += ms; },
    clear() { val.fill(0); },
    take() { const o = {}; for (let i = 0; i < names.length; i++) if (val[i]) { o[names[i]] = val[i]; val[i] = 0; } return o; },
  };
}

// קוד שמערכות טוענות ב-import() בתוך ה-init שלהן: ההורדה והפענוח מתחילים כבר עכשיו, במקביל לעולם ולעיר
const BOOT_CODE = [
  (fresh) => import('../systems/traffic/airport/index.js').then((m) => (fresh ? m.earlyLogos() : null)), () => import('../systems/player/npc/index.js'),
  () => import('../systems/growth/index.js'), () => import('../systems/farm/index.js'), () => import('../systems/safari/index.js'), () => import('../systems/peds/sim.js'), () => import('../systems/animals/sim.js'), () => import('../systems/sealife/surface.js'),
];
const BOOT_FILES = [
  'baked/world_masks.json', 'world/world.json', 'world/world_1.json', 'world/world_2.json', 'garage/growth.json', 'home/home.json', 'home/house8.json', 'farm/farm.json',
  'traffic/config.json', 'economy/econ.json', 'economy/tuning.json', 'economy/events.json', 'police/config.json', 'radio/stations.json', 'radio/mordechai.json', 'radio/shows.json',
  'story/chapters.json', 'story/characters.json', 'story/side.json', 'story/missions_growth.json', 'story/crew_chatter.json', 'story/npc_looks.json',
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `story/missions_ch${i}.json`), 'voices/index.json',
  'activities/races.json', 'activities/stunts.json', 'activities/journal.json', 'activities/places.json', 'jobs/delivery.json', 'jobs/gigs.json',
];

async function boot() {
  openBootCache({ code: import.meta.url, on: !TEST || params.has('bootcache') }); // תוצאות מהפתיחה הקודמת; בבדיקות — רק עם ‎&bootcache
  // חישובים כבדים של העלייה — ב-Worker, במקביל לטעינה (גם במצב בדיקה: אותו קוד, אותה תוצאה)
  startPrebuild({ ...(bootCacheHas() ? null : { 'city.roads.load': null }), 'world.ground': null, 'city.kinds': null, 'npc.all': { look: YOSEF, lods: ['y'] }, 'vehicle.near': { type: 'van' }, 'airport.fleet': null, 'water.normal': { n: 256 }, 'npc.all#warm': { look: {}, lods: [0] }, 'water.mask': null });
  // הסדר — לפי מי שמחכה ראשון. 'van' — הרכב שהשחקן מתחיל בו (player/index.js · init)
  let systems = null;
  const bus = createBus({ onListenerError: (owner, type, err) => systems && systems.reportError(owner, 'event:' + type, err) });
  const storage = createStorage({ memoryOnly: !PERSIST });
  const settings = createSettings(storage, bus);
  const tod = params.has('tod') ? Number(params.get('tod')) : 17;
  // r8-chagim: התאריך של היום ללוח העברי (shared/calendar.js). בבדיקות — רק עם ‎?today=2026-12-08
  const today = () => { const p = params.get('today'), d = p ? new Date(p + 'T12:00:00') : new Date(); return fromCivil(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  const clock = createClock(bus, { tod, scale: settings.get('timeScale'), today: TEST && !params.has('today') ? null : today, real: () => settings.get('calendar') === 'real' });
  if (params.has('feast')) clock.jumpToFeast(params.get('feast')); // ‎?feast=purim — מתחילים בהכנות לחג (בדיקות וצילומים)
  bus.on('settings:changed', (e) => { if (e && (e.key === 'calendar' || e.key === '*')) clock.setRealDate(settings.get('calendar') === 'real'); });
  const input = createInput(window);
  const data = createData('./data/');
  const rngHub = createRngHub(SEED);
  const el = { app: document.getElementById('app'), game: document.getElementById('game'), hud: document.getElementById('hud') };
  // עבודה לא דחופה — בסוף פריימים שנשאר בהם זמן (src/core/idle.js); מערכות: ctx.defer(fn, {key, maxWaitMs})
  const idle = createIdle();
  // hook — ?test&budget: זמן ה-CPU של city/world שרץ בתוך renderer.render (onBeforeRender / updateMatrixWorld), כדי
  // שכלי הנסיעה ישייכו אותו למערכת ולא ל"ציור" (render מפחית אותו מ-drawMs). מחוץ למצב המדידה — null (בלי מדידה)
  // marks — תמיד במשחק (הקופסה השחורה), וב-?test&budget: מקטעי זמן בתוך מערכות (שם → מ"ש מצטבר; כלי הנסיעה מאפס בכל פריים) — כדי לדעת מה בתוך
  // המערכת גרם לקפיצה. מערכות: `const M = ctx.engine.marks; if (M) M.add('city.x', ms)` (מחוץ למצב המדידה — null).
  // הערכים במערך קבוע (בלי הקצאות — אחרת המדידה עצמה מנפחת את איסוף הזבל)
  const engine = { goOn: false, paused: false, film: false, still: false, save: null, ready: false, startAt: null, idle, drawMs: 0, busyMs: 0, hook: TEST && !SYNC ? { city: 0, world: 0 } : null, marks: !SYNC || REALIDLE ? createMarks() : null, blackbox: null };

  const makeCtx = (entry, { api, status }) => {
    // הביטול — גם מהרשימה של המערכת, אחרת מאזין זמני (כל שלב של משימה, כל כניסה למבנה) נשאר שם לנצח עם כל מה שהוא מחזיק
    const off = (type, fn) => { const L = entry.listeners, i = L.findIndex((q) => q[0] === type && q[1] === fn); if (i >= 0) L.splice(i, 1); bus.off(type, fn); };
    const on = (type, fn) => {
      entry.listeners.push([type, fn]);
      bus.on(type, fn, entry.id);
      return () => off(type, fn);
    };
    return {
      id: entry.id,
      test: TEST,
      // sync — לעשות הכול מיד, בלי תקציב לפריים (דטרמיניזם בבדיקות); ב-?test&budget וב-?test&realidle — לא: התקציבים כמו במשחק
      sync: SYNC && !REALIDLE,
      params,
      seed: SEED,
      STEP,
      on,
      off,
      emit: (type, payload) => bus.emit(type, payload),
      clock,
      defer: idle.defer,
      input,
      settings,
      storage,
      data,
      rng: (name = 'main') => rngHub(entry.id + ':' + name),
      api,
      status,
      el,
      engine,
      log: (...a) => console.info(`[${entry.id}]`, ...a),
      warn: (...a) => console.warn(`[${entry.id}]`, ...a),
    };
  };

  systems = createSystems({ registry: REGISTRY, bus, makeCtx, params });
  engine.slowMeshes = slowMeshes;
  engine.systemIds = REGISTRY.map((d) => d.id); // "הדברים שלי" (ui/apps/stuff.js) עובר על כל המערכות
  const saves = createSaveManager({ storage, systems, clock, bus });
  engine.save = saves;
  engine.persist = PERSIST; // יש שמירה אוטומטית (לא בבדיקה רגילה)
  // הקופסה השחורה (סבב 4): כל תקיעה וקטיעת שמע נרשמות עם הסיבה; ‏F8 — "עכשיו נתקע לי"; הדוח — הגדרות / F1. מקומי בלבד.
  // בבדיקות — רק בלולאה אמיתית (‎?test&run‎), ובלי שמירה (‎&bbstore‎ — עם)
  const bb = !TEST || params.has('run') ? createBlackbox({ bus, persist: !TEST || params.has('bbstore') }) : null;
  engine.blackbox = bb;
  if (bb) {
    const save0 = saves.save;
    saves.save = (slot) => { const t = performance.now(), ok = save0(slot); bb.saved(performance.now() - t); return ok; };
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'F8' || e.repeat) return;
      e.preventDefault();
      if (bb.mark()) systems.api('ui').toast('סימנתי את הרגע. הדוח: הגדרות ← תקיעות ← "העתק דוח תקיעות"', { kind: 'ok', ms: 3600 });
    }, true);
  }
  engine.setPaused = (v) => { engine.paused = !!v; };

  // פס ההתקדמות לפי הזמנים האמיתיים של הטעינה הקודמת (storage 'loadprof': נתונים, כל מערכת, הכנה, התייצבות) —
  // כך שהפס זז בקצב אחיד ולא "נתקע" על מערכת כבדה. בפעם הראשונה — הערכה קבועה.
  const prof = storage.get('loadprof', null) || { data: 200, sys: null, prewarm: 3000, settle: 600 };
  // בפעם הראשונה — היחס שנמדד בין המערכות (tests/perf/load_ab.mjs --sys); השאר — systems.initAll
  const sysW = prof.sys || (prof.sys = { city: 4200, world: 1850, traffic: 1100, render: 290, missions: 200, peds: 100, home: 100 });
  const sysTotal = Object.values(sysW).reduce((a, b) => a + b, 0) || 3000;
  const T_ALL = prof.data + sysTotal + prof.prewarm + prof.settle;
  const P1 = prof.data / T_ALL, P2 = (prof.data + sysTotal) / T_ALL, P3 = (prof.data + sysTotal + prof.prewarm) / T_ALL;

  loading.set(0.02, 'טוען נתונים…');
  const tData = performance.now();
  await data.ready();
  setBootData(data.version());
  // הקבצים שהעלייה הקודמת טענה (מתעדכן לבד בכל עלייה); בפעם הראשונה — הרשימה הקבועה (רק רמז: קובץ חסר — מדלגים, חדש — נטען כרגיל)
  data.prefetch(prof.files || BOOT_FILES);
  const fresh = !(SYNC && !REALIDLE) && (TEST || params.has('nosave') || !saves.has('auto')); // משחק חדש — מתחילים בשדה התעופה
  engine.fresh = fresh;
  // r8-light: עד שהשמירה נטענת השחקן "עומד" במקום ההתחלתי, ליד הטרמינל. מי ששואל בטעינה מה קרוב אליו (לוגואי שדה התעופה, ‏~12 מ"ב) — מהשמירה
  const willLoad = PERSIST && !params.has('nosave') && saves.has('auto');
  engine.startAt = willLoad ? saves.where('auto') : null;
  // "המשך" במסך הטעינה (ui/loading.js); הבחירה מתבצעת כשהתפריט נפתח (ui/opening/index.js). לא כשהדף נטען מחדש בשביל משחק חדש
  const last = willLoad && !params.has('nomenu') && !storage.get('opening.boot', null) ? latestSave(storage, (s) => saves.has(s)) : null;
  if (last) loading.offer({ place: last.place, onPick: (v) => { engine.goOn = v; } });
  for (const f of BOOT_CODE) f(fresh).catch(() => {});
  const dataMs = performance.now() - tData;
  await systems.initAll((p, d, to, ms) => loading.set(P1 + p * (P2 - P1), d ? `טוען: ${d.name}…` : 'כמעט מוכן…', d ? P1 + to * (P2 - P1) : 0, ms), prof.sys);

  if (willLoad) saves.load('auto');
  engine.startAt = null;
  // עובדות על המחשב — ל-ui (אזהרה כשבוחרים איכות גבוהה בכרטיס משולב): settings.get('gpuWeak') / get('gpuName')
  try {
    const re = systems.entries.get('render');
    const rs = re && re.impl && re.impl.snapshot ? re.impl.snapshot() : null;
    if (rs) { settings.setRuntime('gpuWeak', !!rs.weak); settings.setRuntime('gpuName', rs.gpu || ''); }
  } catch { /* render בגיבוי — בלי הדגלים */ }

  // הכנה לפני שמסך הטעינה נעלם: נכסים של המערכות (במקביל) ואז קומפילציית כל השיידרים מראש (render) — בלי "קפיצות"
  // באמצע נסיעה
  loading.set(P2, 'מכין את הציור…', P3, prof.files ? prof.prewarm : 8000); // פתיחה ראשונה: בכרטיס חלש ההידור ארוך, אז הפס זז לאט
  const tPre = performance.now();
  // הפס זז לפי מספר השיידרים שהתקמפלו. בכרטיס חלש בפעם הראשונה (המטמון של הדפדפן ריק) זה ארוך — אומרים את זה לשחקן
  const prewarm = await systems.prewarmAll((p) => loading.set(P2 + p * (P3 - P2),
    performance.now() - tPre > 6000 ? 'מכין את הציור… בפעם הראשונה זה לוקח קצת יותר' : undefined));
  const prewarmMs = performance.now() - tPre;

  const ctxSync = SYNC && !REALIDLE; // כמו ctx.sync: ב-‎?realidle (כלי המדידה) מסך המעבר מקפיא את העולם בדיוק כמו במשחק
  let filmDt = 0;
  const loop = createLoop({
    manual: TEST && !params.has('run'),
    budgeted: TEST && !SYNC,
    update(dt) {
      clock.catchUp = loop.stats.stepLeft > 0;
      // r4-stall-doors: מסך מעבר אטום (core/interior_overlay.js) — צעד אחד לפריים, בלי "להשלים" זמן: הזמן הולך לבנייה
      // והעולם עומד מאחוריו (כמו בהשהיה): רק מערכות שתמיד רצות — שמע, ממשק
      const cov = engine.covered && !ctxSync;
      if (cov && clock.catchUp) return;
      // סרט הפתיחה במחשב איטי (כמה צעדים לפריים): שני צעדים כאחד — העולם הוא רק רקע, והמעבד פנוי לתמונה
      if (engine.film) { filmDt += dt; if (clock.catchUp && filmDt < 0.03) return; dt = filmDt; filmDt = 0; }
      if ((!engine.paused || engine.film) && !cov) clock.advance(dt);
      stepRegions(systems);
      systems.update(dt, engine.paused, cov, engine.film);
      input.endStep();
    },
    frame(alpha, real) {
      if (bb) bb.begin(loop.stats.simMs);
      if (diag) diag.beginFrame();
      systems.frame(engine.still ? 1 : alpha, real, engine.covered && !ctxSync, !!engine.still); // still — מצב צילום (ui/photo.js): העולם קפוא לגמרי, רק המצלמה זזה
      if (diag) diag.frame(real);
    },
    // בסוף הפריים: עבודה דחויה בזמן שנשאר (frameStart — תחילת הפריים, לפני הסימולציה). בבדיקה — הכול, דטרמיניסטי
    idle(frameStart, manualStep) {
      if (bb) bb.idleBegin();
      // ?test&budget: זמן הציור לא נספר (ב-SwiftShader הוא המתנה ל-GPU בתוכנה) — התקציב כמו במחשב עם כרטיס
      // ?test&realidle (cpu_drive): העבודה הדחויה בתקציב כמו בלולאה האמיתית
      if (manualStep && SYNC && !REALIDLE) idle.flush(); else idle.run(manualStep && !REALIDLE ? frameStart + (engine.drawMs || 0) : frameStart, FRAME_BUDGET_MS, SLICE_MS - engine.busyMs);
      engine.busyMs = 0; // פריים שכבר בנה פרטים של העיר (city.updateDetail) לא מתחיל גם עבודה דחויה — שתיים לא נופלות יחד
      if (bb && !manualStep) bb.end();
    },
  });
  let diag = null;
  engine.loop = loop;

  // התייצבות (סבב 6, r6-flow): מאחורי מסך הטעינה — פריימים ראשונים (העלאת הגאומטריות והטקסטורות ל-GPU,
  // קומפילציה של מה שעוד חסר) וריקון העבודה הדחויה, עד ששום דבר חדש לא נוצר 3 פריימים ברצף (לכל היותר ~5 שנ').
  // בלי צעדי סימולציה — המצב לא משתנה. במצב בדיקה — פריים אחד, כמו קודם (בדיקות מהירות ודטרמיניסטיות).
  loading.set(P3, 'כמעט מוכן…');
  const tSettle = performance.now();
  const settle = TEST && !REALIDLE ? { frames: 0 } : await settleFrames(loop, idle, systems, (p) => loading.set(P3 + p * (1 - P3)));
  if (!ctxSync) await settleRegions(systems);
  if (!ctxSync) { const re = systems.entries.get('render'); if (re && re.impl && re.impl.warmRest) re.impl.warmRest(); }
  const settleMs = performance.now() - tSettle;
  // loadMs — מתחילת טעינת הדף עד שאפשר לנהוג
  const timings = { loadMs: performance.now(), prewarm: prewarm.render || null, dataMs, prewarmMs, settleMs, settleFrames: settle.frames };
  if (!TEST) storage.set('loadprof', { data: Math.round(dataMs), sys: systems.initTimes(), prewarm: Math.round(prewarmMs), settle: Math.round(settleMs), files: data.loads().map((l) => l.path) });
  engine.ready = true;
  bootCacheOk(!Object.values(systems.statuses()).includes('fallback'));

  if (TEST) {
    input.setEnabled(params.has('keys'));
    exposeTestApi({ loop, systems, bus, clock, input, saves, settings, engine, timings });
  }
  if (diagMod) {
    try {
      const m = await diagMod;
      diag = m.startDiag({ early: diagEarly || m.earlyDiag(), params, systems, bus, clock, settings, loop, timings, idleStats: idle.stats, data });
      if (TEST && window.__TC3D) window.__TC3D.diag = diag;
    } catch (err) { console.warn('[אבחון] לא עלה', err && err.message); }
  }
  if (bb) bb.attach({ loop, idle, systems, engine, settings });
  data.markPlaying();
  loop.start();
  loop.step(0); // פריים ראשון מיד
  loading.done();
  document.body.dataset.state = 'ready';
  bus.emit('core:ready', { systems: systems.statuses(), test: TEST, seed: SEED });
}

window.addEventListener('error', (e) => {
  if (document.body.dataset.state !== 'ready') loading.fail('שגיאה בטעינה: ' + (e.message || 'לא ידועה'));
});

boot().catch((err) => {
  console.error('[טורבו סיטי] הטעינה נכשלה', err);
  document.body.dataset.state = 'error';
  loading.fail('המשחק לא הצליח לעלות: ' + (err && err.message ? err.message : String(err)));
  if (diagMod) diagMod.then((m) => m.showLastOnly()).catch(() => {});
});
