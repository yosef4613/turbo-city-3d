// נקודת הכניסה: מקים את הליבה, טוען את 12 המערכות לפי needs, ומפעיל את הלולאה.
// פרמטרים בכתובת: ?test (מצב בדיקה: סימולציה ידנית, window.__TC3D, אחסון בזיכרון) · &run (במצב בדיקה — גם לולאה רגילה)
// &seed=N · &fallback=all|id,id (גרסאות גיבוי בכוח) · &fail=id (כשל מכוון ב-init) · &failrun=id (כשל מכוון ב-update)
// &tod=17.5 (שעה בהתחלה) · &nosave (לא לטעון שמירה)
// ?diag — מצב אבחון (לוח בפינה, בדיקת ביצועים, דוח להעתקה — src/core/diag.js) · ?diag&last — הדוח השמור האחרון
import '../ui/theme.css';
import { createBus } from './bus.js';
import { createClock } from './clock.js';
import { createStorage } from './storage.js';
import { createSettings } from './settings.js';
import { createInput } from './input.js';
import { createData } from './data.js';
import { createRngHub } from './rng.js';
import { createLoop, STEP } from './loop.js';
import { createIdle } from './idle.js';
import { createSystems } from './systems.js';
import { createSaveManager } from './save.js';
import { REGISTRY } from './registry.js';
import { exposeTestApi } from './testapi.js';
import { createLoading } from '../ui/loading.js';

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const SEED = Number(params.get('seed')) || 1;
const loading = createLoading(document.getElementById('loading'));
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
async function settleFrames(loop, idle, systems, onProgress, { maxMs = 5000, stable = 3, minFrames = 3 } = {}) {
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
    frames++;
    const s = sig();
    same = s === last ? same + 1 : 0;
    last = s;
    onProgress(Math.min(1, Math.max(frames / (minFrames + stable + 2), (performance.now() - t0) / maxMs)));
    if (frames >= minFrames && same >= stable && !idle.pending) break;
  }
  return { frames };
}

async function boot() {
  let systems = null;
  const bus = createBus({ onListenerError: (owner, type, err) => systems && systems.reportError(owner, 'event:' + type, err) });
  const storage = createStorage({ memoryOnly: TEST });
  const settings = createSettings(storage, bus);
  const tod = params.has('tod') ? Number(params.get('tod')) : 17;
  const clock = createClock(bus, { tod, scale: settings.get('timeScale') });
  const input = createInput(window);
  const data = createData('./data/');
  const rngHub = createRngHub(SEED);
  const el = { app: document.getElementById('app'), game: document.getElementById('game'), hud: document.getElementById('hud') };
  // עבודה לא דחופה — בסוף פריימים שנשאר בהם זמן (src/core/idle.js); מערכות: ctx.defer(fn, {key, maxWaitMs})
  const idle = createIdle();
  const engine = { paused: false, save: null, ready: false, idle };

  const makeCtx = (entry, { api, status }) => {
    const on = (type, fn) => {
      entry.listeners.push([type, fn]);
      return bus.on(type, fn, entry.id);
    };
    return {
      id: entry.id,
      test: TEST,
      // sync — לעשות הכול מיד, בלי תקציב לפריים (דטרמיניזם בבדיקות); ב-?test&realidle — לא: התקציבים כמו במשחק
      sync: TEST && !REALIDLE,
      params,
      seed: SEED,
      STEP,
      on,
      off: (type, fn) => bus.off(type, fn),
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
  const saves = createSaveManager({ storage, systems, clock, bus });
  engine.save = saves;
  engine.setPaused = (v) => { engine.paused = !!v; };

  // פס ההתקדמות לפי הזמנים האמיתיים של הטעינה הקודמת (storage 'loadprof': נתונים, כל מערכת, הכנה, התייצבות) —
  // כך שהפס זז בקצב אחיד ולא "נתקע" על מערכת כבדה. בפעם הראשונה — הערכה קבועה.
  const prof = storage.get('loadprof', null) || { data: 400, sys: null, prewarm: 1500, settle: 600 };
  const sysW = prof.sys || {};
  const sysTotal = Object.values(sysW).reduce((a, b) => a + b, 0) || 3000;
  const T_ALL = prof.data + sysTotal + prof.prewarm + prof.settle;
  const P1 = prof.data / T_ALL, P2 = (prof.data + sysTotal) / T_ALL, P3 = (prof.data + sysTotal + prof.prewarm) / T_ALL;

  loading.set(0.02, 'טוען נתונים…');
  const tData = performance.now();
  await data.ready();
  const dataMs = performance.now() - tData;
  await systems.initAll((p, d) => loading.set(P1 + p * (P2 - P1), d ? `טוען: ${d.name}…` : 'כמעט מוכן…'), prof.sys);

  if (!TEST && !params.has('nosave') && saves.has('auto')) saves.load('auto');
  // עובדות על המחשב — ל-ui (אזהרה כשבוחרים איכות גבוהה בכרטיס משולב): settings.get('gpuWeak') / get('gpuName')
  try {
    const re = systems.entries.get('render');
    const rs = re && re.impl && re.impl.snapshot ? re.impl.snapshot() : null;
    if (rs) { settings.setRuntime('gpuWeak', !!rs.weak); settings.setRuntime('gpuName', rs.gpu || ''); }
  } catch { /* render בגיבוי — בלי הדגלים */ }

  // הכנה לפני שמסך הטעינה נעלם: נכסים של המערכות (במקביל) ואז קומפילציית כל השיידרים מראש (render) — בלי "קפיצות"
  // באמצע נסיעה
  loading.set(P2, 'מכין את הציור…');
  const tPre = performance.now();
  const prewarm = await systems.prewarmAll((p) => loading.set(P2 + p * (P3 - P2)));
  const prewarmMs = performance.now() - tPre;

  const loop = createLoop({
    manual: TEST && !params.has('run'),
    update(dt) {
      clock.catchUp = loop.stats.stepLeft > 0;
      if (!engine.paused) clock.advance(dt);
      systems.update(dt, engine.paused);
      input.endStep();
    },
    frame(alpha, real) {
      if (diag) diag.beginFrame();
      systems.frame(alpha, real);
      if (diag) diag.frame(real);
    },
    // בסוף הפריים: עבודה דחויה בזמן שנשאר (frameStart — תחילת הפריים, לפני הסימולציה). בבדיקה — הכול, דטרמיניסטי
    idle(frameStart, manualStep) {
      if (manualStep && !REALIDLE) idle.flush(); else idle.run(frameStart);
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
  const settleMs = performance.now() - tSettle;
  // loadMs — מתחילת טעינת הדף עד שאפשר לנהוג
  const timings = { loadMs: performance.now(), prewarm: prewarm.render || null, dataMs, prewarmMs, settleMs, settleFrames: settle.frames };
  if (!TEST) storage.set('loadprof', { data: Math.round(dataMs), sys: systems.initTimes(), prewarm: Math.round(prewarmMs), settle: Math.round(settleMs) });
  engine.ready = true;

  if (TEST) {
    input.setEnabled(params.has('keys'));
    exposeTestApi({ loop, systems, bus, clock, input, saves, settings, engine });
  }
  if (diagMod) {
    try {
      const m = await diagMod;
      diag = m.startDiag({ early: diagEarly || m.earlyDiag(), params, systems, bus, clock, settings, loop, timings, idleStats: idle.stats, data });
      if (TEST && window.__TC3D) window.__TC3D.diag = diag;
    } catch (err) { console.warn('[אבחון] לא עלה', err && err.message); }
  }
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
