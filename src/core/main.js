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
// האבחון נטען רק עם ?diag (קובץ נפרד). המאזינים לשגיאות — מההתחלה, כדי שגם כשל בטעינה ייכנס לדוח
const diagMod = DIAG ? import('./diag.js') : null;
let diagEarly = null;
if (diagMod) diagMod.then((m) => { diagEarly = m.earlyDiag(); }).catch(() => {});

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

  loading.set(0.05, 'טוען נתונים…');
  const tData = performance.now();
  await data.ready();
  const dataMs = performance.now() - tData;
  await systems.initAll((p, d) => loading.set(0.1 + p * 0.85, d ? `טוען: ${d.name}…` : 'כמעט מוכן…'));

  if (!TEST && !params.has('nosave') && saves.has('auto')) saves.load('auto');

  // הכנה לפני שמסך הטעינה נעלם: קומפילציית כל השיידרים מראש (render) — בלי "קפיצות" באמצע נסיעה
  loading.set(0.96, 'מכין את הציור…');
  const prewarm = await systems.prewarmAll();
  // loadMs — מתחילת טעינת הדף עד שאפשר לנהוג
  const timings = { loadMs: performance.now(), prewarm: prewarm.render || null, dataMs };

  const loop = createLoop({
    manual: TEST && !params.has('run'),
    update(dt) {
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
      if (manualStep) idle.flush(); else idle.run(frameStart);
    },
  });
  let diag = null;
  engine.loop = loop;
  engine.ready = true;

  if (TEST) {
    input.setEnabled(params.has('keys'));
    exposeTestApi({ loop, systems, bus, clock, input, saves, settings, engine });
  }
  if (diagMod) {
    try {
      const m = await diagMod;
      diag = m.startDiag({ early: diagEarly || m.earlyDiag(), params, systems, bus, clock, settings, loop, timings });
      if (TEST && window.__TC3D) window.__TC3D.diag = diag;
    } catch (err) { console.warn('[אבחון] לא עלה', err && err.message); }
  }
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
