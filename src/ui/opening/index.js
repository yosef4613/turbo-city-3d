// הפתיחה של טורבו סיטי: מסך פתיחה חי (title.js), סרט פתיחה (film.js), שלוש משבצות שמירה (slots.js), הדרכה למתחילים (tutorial.js).
// נטען מ-src/systems/ui/index.js (שורה אחת: import דינמי → attachOpening(U)); U — האובייקט הפנימי של ui (ctx, api בטוח, rootEl...).
// אין כאן מערכת משלנו: הכול דרך ה-api שבחוזה (core, player, audio, missions, vehicles, render, world, city, ui) ואירועים.
// בדיקות (?test): אירועים opening:title {on} · opening:film · opening:skip · opening:seek {i} · opening:newgame {slot} · opening:load {slot} ·
// opening:query → opening:status {...}. המצב גם ב-dataset.opening של שורש ה-HUD.
import './opening.css';
import { createSlots, SLOTS } from './slots.js';
import { createTitle } from './title.js';
import { createFilm } from './film.js';
import { createTutorial } from './tutorial.js';
import { createSteps } from './steps.js';

const BOOT_KEY = 'opening.boot';
const START_TOD = 7.3;
const FIRST_CALL = ['m01.01', 'm01.02', 'm01.03']; // זאב מתקשר מיד אחרי הסרט (פתיח משימה 1) — נטען מראש בזמן הסרט

export function attachOpening(U) {
  const ctx = U.ctx;
  const S = { mode: (U.api('core', 'mode') || 'play'), live: false, disposed: false, raf: 0, last: 0, perf: { ema: 1 / 60, slow: 0, base: null, cur: null, low: false }, filmSlot: null, bootDone: false };
  const offs = [];
  const on = (t, fn) => { const f = (e) => { try { fn(e || {}); } catch (err) { ctx.warn('opening', t, err && err.message); } }; ctx.on(t, f); offs.push([t, f]); };
  const loadedAtBoot = !ctx.test && !ctx.params.has('nosave') && !!U.api('core', 'hasSave', 'auto');

  const slots = createSlots(U);
  const tutorial = createTutorial(U);
  const steps = createSteps(U, tutorial); // הדרכה בצעדים למשחק חדש (7 צעדים, אפשר לדלג)
  const film = createFilm(U, { logo: mountLogo });
  const title = createTitle(U, slots, {
    continueGame, loadSlot, newGame,
    onStart: () => { perfReset(); film.preload(); }, // השורות של הסרט נטענות כבר במסך הפתיחה
    onStop: () => perfRestore(),
  });

  // ===== זרימות =====
  function continueGame() {
    if (S.live) { title.stop(); U.api('core', 'resume'); return; }
    const last = slots.latest();
    if (!last) { title.openPanel('new'); return; }
    loadSlot(last);
  }
  function loadSlot(slot) {
    title.stop({ restore: false });
    const ok = slots.load(slot);
    if (!ok) { U.api('ui', 'toast', 'הטעינה נכשלה', { kind: 'warn' }); title.start(); return false; }
    S.live = true;
    U.api('player', 'setControlEnabled', true);
    U.api('core', 'resume');
    tutorial.start();
    U.api('ui', 'toast', 'נטען: ' + slots.label(slot), { kind: 'ok', icon: 'save', ms: 3200 });
    return true;
  }
  function newGame(slot) {
    slot = SLOTS.includes(slot) ? slot : slots.firstEmpty();
    if (!slot) { title.openPanel('new'); return; } // שלוש המשבצות מלאות — השחקן בוחר איזו לפנות
    const fresh = !loadedAtBoot && !S.live && !U.api('missions', 'active') && !((U.api('missions', 'progress') || {}).done || []).length;
    if (fresh || ctx.test) { startNewGame(slot); return; }
    // משחק כבר נטען בזיכרון — מתחילים נקי: טעינה מחדש של הדף, בלי השמירה האוטומטית, ומשם ישר לסרט
    try {
      ctx.storage.set(BOOT_KEY, { newgame: slot, at: Date.now() });
      ctx.engine.save.suspend(); // הדף נסגר עוד רגע — בלי שמירה ביציאה שתחזיר את המשחק הישן
      ctx.engine.save.remove('auto');
      ctx.engine.save.remove(slot);
    } catch { /* */ }
    U.api('ui', 'fade', true, 300);
    setTimeout(() => location.reload(), 320);
  }
  function startNewGame(slot) {
    title.stop({ restore: false, film: true });
    ctx.engine.save.remove(slot);
    slots.setActive(slot, { reset: true });
    S.filmSlot = slot;
    S.live = true;
    perfReset();
    S.filmT0 = performance.now();
    film.play({ onEnd: beginMission }).then((ok) => { if (!ok) beginMission({ skipped: true }); else U.api('audio', 'preload', FIRST_CALL); });
  }
  function beginMission(info = {}) {
    U.api('player', 'cameraCut', null);
    U.api('core', 'setTime', film.gameTod ?? START_TOD); // המשכיות עם הסרט (data/opening/film.json gameTod)
    const sp = film.startPose() || U.api('world', 'spawn');
    if (sp && Number.isFinite(sp.x)) U.api('player', 'teleport', sp.x, sp.z, sp.heading || 0);
    film.stageAtTerminal();
    const shot = film.introShot();
    if (shot) {
      U.api('player', 'cameraCut', { ...shot, then: 'hold' });
      // נגמר לפי שעון אמיתי (במחשב איטי 2.6 שנ' משחק הן הרבה יותר), אלא אם התחיל בינתיים סרט / מסך פתיחה
      clearTimeout(S.introT);
      S.introT = setTimeout(() => { if (!film.playing && !title.on) U.api('player', 'cameraCut', null); }, (shot.duration || 2.6) * 1000);
    }
    U.api('audio', 'setStation', 'off'); // זאב יבקש להדליק את הרדיו (R)
    U.api('player', 'setControlEnabled', true);
    U.handsUntil = performance.now() + 20000; // השיחה של זאב בדיבורית — הטלפון לא מכסה את יוסף ואת טיפ ההליכה
    if (U.api('core', 'mode') !== 'play') U.api('core', 'setMode', 'play');
    const started = U.api('missions', 'start', 'm01') || U.api('missions', 'start', 'm01', { force: true });
    tutorial.stop(); tutorial.start(); // מסתנכרן עם השלב הנוכחי של משימה 1
    if (ctx.params.has('steps')) steps.startNew(); // סבב 4: בלי כרטיסי הדרכה — זאב מלמד תוך כדי הנסיעה, והטיפים הקטנים מראים את המקש
    perfRestore();
    setTimeout(() => U.api('ui', 'fade', false, 900), 120);
    setTimeout(() => { if (S.filmSlot) slots.save(S.filmSlot); }, 1500);
    status('film-end', { skipped: !!info.skipped, mission: !!started });
  }

  // ===== הלוגו בכרטיס הסיום =====
  async function mountLogo(node) {
    const box = document.createElement('div');
    box.className = 'tco-logo';
    node.insertBefore(box, node.firstChild);
    if (ctx.test && !ctx.params.has('logo')) return;
    try {
      const L = await import('../logo.js');
      const M = L.mountLogo(box, { fps: () => (node.isConnected ? 30 : 0), dpr: 1 });
      L.logoReady().then((d) => { if (d) node.classList.add('has-logo'); });
      const iv = setInterval(() => { if (!node.isConnected) { clearInterval(iv); try { M.stop(); } catch { /* */ } } }, 500);
    } catch { /* כותרת טקסט נשארת */ }
  }

  // ===== מהירות: רזולוציה מסתגלת בזמן המעוף והסרט (מחשבים חלשים — Intel HD 620) =====
  const renderer = () => U.api('render', 'renderer');
  function perfReset() { S.perf.ema = 1 / 60; S.perf.slow = 0; S.perf.fast = 0; }
  function perfStep(dt) {
    const P = S.perf;
    if (!(title.on || film.playing) || document.hidden) return;
    P.ema += (Math.min(dt, 0.25) - P.ema) * 0.08;
    const r = renderer();
    if (!r || !r.getPixelRatio) return;
    if (P.base == null) { P.base = r.getPixelRatio(); P.cur = P.base; }
    if (P.ema > 1 / 42) P.slow += dt; else P.slow = Math.max(0, P.slow - dt * 0.5);
    if (P.slow > 1.2) {
      const min = Math.max(0.5, P.base * 0.5);
      if (P.cur > min + 0.01) { P.cur = Math.max(min, P.cur * 0.85); applyRatio(P.cur); P.low = true; }
      P.slow = 0; P.ema = 1 / 50;
    }
  }
  function applyRatio(v) {
    const r = renderer();
    if (!r) return;
    try { r.setPixelRatio(v); window.dispatchEvent(new Event('resize')); } catch { /* */ }
  }
  function perfRestore() {
    const P = S.perf;
    if (P.low && P.base != null && !(title.on || film.playing)) { applyRatio(P.base); P.low = false; P.cur = P.base; }
  }

  // ===== לולאה (זמן אמיתי — קישוט, לא סימולציה) =====
  function tick(now) {
    if (S.disposed) return;
    S.raf = requestAnimationFrame(tick);
    const dt = S.last ? Math.min(0.25, (now - S.last) / 1000) : 1 / 60;
    S.last = now;
    if (title.on) title.frame(dt);
    if (film.playing) film.frame(dt);
    if (S.mode === 'play' && !document.hidden) slots.tick(dt);
    perfStep(dt);
  }

  // ===== אירועים =====
  function onMenu(e) {
    if (e.open && (e.screen === 'title' || e.screen === 'settings') && U.api('core', 'mode') === 'menu') {
      S.mode = 'menu';
      if (bootNewGame()) return;
      if (ctx.engine.goOn) { ctx.engine.goOn = false; setTimeout(continueGame, 0); return; } // בחרו "המשך" במסך הטעינה
      if (e.screen === 'title') title.start();
    }
    if (!e.open) title.stop({ restore: S.live });
  }
  function bootNewGame() {
    if (S.bootDone) return false;
    S.bootDone = true;
    let b = null;
    try { b = ctx.storage.get(BOOT_KEY); } catch { /* */ }
    if (!b || !b.newgame) return false;
    try { ctx.storage.remove(BOOT_KEY); } catch { /* */ }
    if (Date.now() - (b.at || 0) > 5 * 60 * 1000) return false;
    setTimeout(() => startNewGame(b.newgame), 0);
    return true;
  }
  on('ui:menu', onMenu);
  on('core:mode', (e) => {
    const prev = S.mode;
    S.mode = e.mode;
    if (film.playing && e.mode !== 'cutscene') { film.skip(); return; } // Esc בסרט → דילוג
    if (e.mode === 'play') {
      if (title.on) title.stop({ restore: S.live });
      if (!slots.active()) slots.setActive(slots.latest() && slots.latest() !== 'auto' ? slots.latest() : slots.firstEmpty() || 'slot1');
      if (prev === 'menu' || prev === 'pause') S.live = true;
      tutorial.start();
      steps.resume();
    }
  });
  on('core:saved', (e) => slots.onCoreSaved(e));
  on('core:loaded', (e) => slots.onCoreLoaded(e));
  // r5-cpu: בלי שמירה הלחיצה הבאה היא "משחק חדש" — השחקנים של הסרט נבנים ועולים לכרטיס כבר בתפריט, אחרי ששאר התוכניות מוכנות
  on('render:programs-ready', () => { if (title.on && !film.playing && !slots.latest()) film.load().then(() => film.prepare()); });
  // בלי שמירה הלחיצה הבאה היא "משחק חדש" — מה שאפשר, כבר במסך הטעינה, ורק אחרי שהשיידרים נשלחו (כדי לא לעכב אותם)
  on('render:waiting', () => { if (!(ctx.sync ?? ctx.test) && !ctx.params.has('nomenu') && !slots.latest()) film.prebuild(); });
  on('audio:unlocked', () => { if (title.on || film.playing) film.preload(); }); // נפתח הקשר השמע → מפענחים את שורות הסרט
  on('core:system-fallback', (e) => { if (e.id === 'ui' && api) api.dispose(); });
  on('mission:started', (e) => { if (e.id === 'm01') film.handOver(); }); // זאב והטנדר עוברים למשימה, באותו מקום
  on('mission:completed', (e) => { if (e.id === 'm01') film.releaseStage(); });
  on('mission:failed', (e) => { if (e.id === 'm01') film.releaseStage(); });

  // בדיקות / שליטה מבחוץ
  on('opening:title', (e) => { if (e.on === false) title.stop(); else { S.mode = 'menu'; U.api('core', 'setMode', 'menu'); title.start(); } });
  on('opening:film', (e) => { const s = (e && e.slot) || slots.firstEmpty(); if (s) startNewGame(s); else title.openPanel('new'); });
  on('opening:skip', () => film.skip());
  on('opening:seek', (e) => film.seek(e.i | 0));
  on('opening:pose', (e) => { const p = film.pose(e.i | 0, +e.t || 0); ctx.emit('opening:posed', { i: e.i | 0, t: +e.t || 0, plane: p }); });
  on('opening:newgame', (e) => newGame(e.slot));
  on('opening:load', (e) => loadSlot(e.slot));
  on('opening:panel', (e) => (e.mode ? title.openPanel(e.mode) : title.closePanel()));
  on('opening:query', () => status('query'));

  function snapshot() {
    return {
      title: title.state(), film: film.state(), tutorial: tutorial.snapshot(), steps: steps.snapshot(), mode: S.mode, live: S.live,
      active: slots.active(), latest: slots.latest(), slots: slots.list().map((s) => ({ slot: s.slot, used: s.used, label: s.label })),
      play: Math.round(slots.playSec()), pixelRatio: S.perf.cur, lowRes: S.perf.low,
    };
  }
  function status(reason, extra = {}) {
    const st = { reason, ...snapshot(), ...extra };
    try { U.rootEl.dataset.opening = JSON.stringify(st); } catch { /* */ }
    ctx.emit('opening:status', st);
    return st;
  }

  // מקשי דילוג בסרט: Enter / רווח
  const onKey = (e) => {
    if (!film.playing || e.repeat) return;
    if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && performance.now() - (S.filmT0 || 0) > 800) { film.skip(); e.preventDefault(); } // לפי שעון אמיתי (R5-13): במחשב איטי 0.8 שנ' של הסרט הן כמה שניות
  };
  window.addEventListener('keydown', onKey);
  const onClick = (e) => { if (film.playing && e.target && e.target.closest && e.target.closest('.tco-skip')) film.skip(); };
  window.addEventListener('click', onClick);

  S.raf = requestAnimationFrame(tick);
  title.load();
  film.load();
  // אם ה-ui כבר פתח את מסך הפתיחה לפני שנטענו
  if (S.mode === 'menu') {
    const m = U.rootEl.querySelector(':scope > .menu.on');
    if (m) onMenu({ open: true, screen: 'title' });
  }

  const api = {
    snapshot,
    title, film, slots, tutorial, steps,
    dispose() {
      if (S.disposed) return;
      S.disposed = true;
      cancelAnimationFrame(S.raf);
      for (const [t, f] of offs) ctx.off(t, f);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onClick);
      title.dispose();
      film.dispose();
      tutorial.dispose();
      steps.dispose();
      perfRestore();
    },
  };
  return api;
}
