// window.__TC3D — רק במצב ?test. בדיקות מבחוץ (Playwright) שולטות במשחק דרכו.
// step(n) — n צעדי סימולציה של 1/60 (דטרמיניסטי) ופריים אחד, ומחזיר את המצב.
// state() — { tick, t, tod, day, paused, systems, <id>: snapshot() של כל מערכת }
// input.hold(action) / release(action) / tap(action) / clear() — קלט וירטואלי (שמות הפעולות: src/core/input.js)
// api(id) — ה-api של מערכת · events(n) — האירועים האחרונים · errors() — שגיאות לפי מערכת
// save(slot) / load(slot) · setTime(hours) · render() — פריים בלי סימולציה · contract() — פונקציות api חסרות
// flow() / flowReset() — מדד הזרימה (אחוזונים של זמן הפריים) · idle() — העבודה הדחויה (core/idle.js)
import { regionStats } from './far_region.js';
import { checkContracts } from './contracts.js';
import { interiorSnapshot } from './interior_loader.js';
import { doorList, doorsAll } from './walkdoor.js';

export function exposeTestApi({ loop, systems, bus, clock, input, saves, settings, engine, timings = null }) {
  const state = () => ({
    tick: loop.ticks,
    t: Math.round(clock.t * 1000) / 1000,
    tod: Math.round(clock.tod * 1000) / 1000,
    day: clock.day,
    paused: engine.paused,
    systems: systems.statuses(),
    ...systems.snapshot(),
  });
  const api = {
    version: 1,
    ready: true,
    engine, // הליבה עצמה (loop, idle) — לבדיקות
    get blackbox() { return engine.blackbox; }, // הקופסה השחורה (‎?test&run‎)
    step(n = 1) {
      loop.step(n);
      return state();
    },
    // בלי state() (תמונת מצב של כל המערכות — מקצה ולוקח זמן): למדידות זמן והקצאות (tests/perf/cpu_drive.mjs)
    stepOnly(n = 1) { loop.step(n); },
    simOnly(n = 1) { loop.step(n, false); }, // בלי ציור — לבדיקות ארוכות שדוגמות את הסימולציה
    render() { loop.step(0); },
    state,
    statuses: () => systems.statuses(),
    errors: () => systems.errors(),
    api: (id) => systems.api(id),
    events: (n = 50) => bus.history(n),
    emit: (type, payload) => bus.emit(type, payload),
    on: (type, fn) => bus.on(type, fn),
    input: {
      hold: (a) => input.setVirtual(a, true),
      release: (a) => input.setVirtual(a, false),
      tap(a) { input.setVirtual(a, true); loop.step(1, false); input.setVirtual(a, false); },
      clear: () => input.clearVirtual(),
    },
    save: (slot = 'test') => saves.save(slot),
    load: (slot = 'test') => saves.load(slot),
    setTime: (h, day = clock.day, exact = false) => clock.set(h, day, exact), // exact: גם שעה שבתוך השבת (shared/shabbat.js)
    jumpToFeast: (id) => clock.jumpToFeast(id), // r8-chagim: ההכנות של החג הקרוב מהסוג הזה
    settings: { get: (k) => settings.get(k), set: (k, v) => settings.set(k, v) },
    fps: () => loop.fps,
    // מדד הזרימה (src/core/loop.js): אחוזוני זמן הפריים, פריימים מעל 33/50 מ"ש, CPU של המשחק לפריים; flowReset — מאפס
    flow: (maxFrames) => loop.flow(maxFrames),
    flowReset: () => loop.flowReset(),
    idle: () => ({ ...engine.idle.stats }),
    // ?test&budget: מדידות הפריים האחרון (loop.stats: simMs/frameMs/idleMs) וזמן הציור (render) — כלי הנסיעה tests/perf/drive.mjs
    // מקטעי הזמן בתוך המערכות מאז הקריאה הקודמת (?test&budget), ומאפס
    takeMarks: () => (engine.marks ? engine.marks.take() : {}),
    clearMarks: () => { if (engine.marks) engine.marks.clear(); },
    loopStats: () => ({ ...loop.stats, drawMs: engine.drawMs || 0, pending: engine.idle.pending, hookCity: engine.hook ? engine.hook.city : 0, hookWorld: engine.hook ? engine.hook.world : 0 }),
    // הטעינה לפי מערכת: זמן (מ"ש) וזיכרון JS שנוסף באתחול (מ"ב, בערך)
    initTimes: () => systems.initTimes(),
    // כל העלייה (מ"ש): נתונים, כל מערכת, הכנה לפי מערכת, התייצבות — tests/perf/doors.mjs מדפיס
    loadTimes: () => (timings ? { data: Math.round(timings.dataMs), sys: systems.initTimes(), prewarm: systems.prewarmTimes(), settle: Math.round(timings.settleMs), frames: timings.settleFrames } : null),
    initHeap: () => (systems.initHeap ? systems.initHeap() : {}),
    // המקומות שנכנסים אליהם (core/interior_loader.js): מצב, צעדים, הצעד הארוך, זמן לכל שלב
    interiors: () => interiorSnapshot(),
    doorsAll: () => doorsAll(), // כל הדלתות, גם היציאות שבפנים: { id, side, x, z, nx, nz, w, vis, went, p, amount, locked }
    regions: () => regionStats(), // האזורים הרחוקים (core/far_region.js): מה נבנה, מתי וכמה עלה
    doors: () => doorList(), // דלתות הכניסה שבחוץ: [{ x, z, nx, nz, w }]
    // מדידת זמן לכל מערכת (כלי הביצועים tests/perf/cpu.mjs): timing(true) ואז takeTiming() — מצטבר מאז הקריאה הקודמת
    timing: (on = true) => systems.setTiming(on),
    takeTiming: () => systems.takeTiming(),
    // כמה מאזינים רשומים לכל מערכת (בדיקת זליגות — tests/qa/world/save_long.mjs)
    listeners: () => Object.fromEntries([...systems.entries.values()].map((e) => [e.id, e.listeners.length])),
    // פונקציות api שחסרות לפי החוזה (src/core/contracts.js) — {} כשהכול תקין
    contract: () => checkContracts(systems.entries),
  };
  window.__TC3D = api;
  return api;
}
