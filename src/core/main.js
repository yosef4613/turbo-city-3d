// נקודת הכניסה: מקים את הליבה, טוען את 12 המערכות לפי needs, ומפעיל את הלולאה.
// פרמטרים בכתובת: ?test (מצב בדיקה: סימולציה ידנית, window.__TC3D, אחסון בזיכרון) · &run (במצב בדיקה — גם לולאה רגילה)
// &seed=N · &fallback=all|id,id (גרסאות גיבוי בכוח) · &fail=id (כשל מכוון ב-init) · &failrun=id (כשל מכוון ב-update)
// &tod=17.5 (שעה בהתחלה) · &nosave (לא לטעון שמירה)
import '../ui/theme.css';
import { createBus } from './bus.js';
import { createClock } from './clock.js';
import { createStorage } from './storage.js';
import { createSettings } from './settings.js';
import { createInput } from './input.js';
import { createData } from './data.js';
import { createRngHub } from './rng.js';
import { createLoop, STEP } from './loop.js';
import { createSystems } from './systems.js';
import { createSaveManager } from './save.js';
import { REGISTRY } from './registry.js';
import { exposeTestApi } from './testapi.js';
import { createLoading } from '../ui/loading.js';

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const SEED = Number(params.get('seed')) || 1;
const loading = createLoading(document.getElementById('loading'));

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
  const engine = { paused: false, save: null, ready: false };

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
  await data.ready();
  await systems.initAll((p, d) => loading.set(0.1 + p * 0.85, d ? `טוען: ${d.name}…` : 'כמעט מוכן…'));

  if (!TEST && !params.has('nosave') && saves.has('auto')) saves.load('auto');

  const loop = createLoop({
    manual: TEST && !params.has('run'),
    update(dt) {
      if (!engine.paused) clock.advance(dt);
      systems.update(dt, engine.paused);
      input.endStep();
    },
    frame(alpha, real) {
      systems.frame(alpha, real);
    },
  });
  engine.loop = loop;
  engine.ready = true;

  if (TEST) {
    input.setEnabled(params.has('keys'));
    exposeTestApi({ loop, systems, bus, clock, input, saves, settings, engine });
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
});
