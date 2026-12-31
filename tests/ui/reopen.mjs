#!/usr/bin/env node
// בדיקת "סגור באמצע ופתח שוב" ויציאה בכל מקש — מקלדת אמיתית (?test=ui&keys), כמו שהבעלים משחק.
// התקלה: הטלפון נסגר כשהוא על "הגדרות", ובפתיחה הבאה — המסך הישן בלי מיקוד במקלדת (חצים ו-Enter מתים), "תקוע בהגדרות".
// כאן: לכל אפליקציה (וגם המסכים הפנימיים — איש קשר, שיחה, פרטי עסק, תצוגת מוסך) — סגירה ב-P / Esc / Tab באמצע,
// ופתיחה ב-P → תמיד מסך הבית, עם מיקוד, והחצים עובדים; יציאה ב-Backspace (שלב אחורה), Esc, P וכפתור החזרה.
// גם: ההגדרות בהפסקה ובמסך הפתיחה (Esc / Backspace), חלון המשבצות של הפתיחה, המפה המלאה (Esc / M / כפתור סגירה),
// המפה מתוך הטלפון, שיחה נכנסת כשהטלפון סגור, המוסך (כשעוצרים לידו — P פותח את המוסך), מיקוד שלא קופץ ברענון,
// כפתור שנלחץ בעכבר לא נשאר בפוקוס אחרי הסגירה, B14 ("null" בכרזה) ו-N3 ("בהנמל" במפה).
// הבנייה: TC3D_DIST (ברירת מחדל ROOT/dist; בלי --no-build — בונה לשם). הצילומים — מחוץ למאגר: TC3D_SHOTS, או <tmp>/tc3d_shots/ui_reopen.
// שימוש: node tests/ui/reopen.mjs [--no-build]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'ui_reopen'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('אין בנייה ב-' + DIST); process.exit(1); }

const results = [];
const T0 = Date.now();
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''} [${Math.round((Date.now() - T0) / 1000)}s]`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(30000);
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));

const ev = (fn, arg) => page.evaluate(fn, arg);
const step = (n = 1) => ev((k) => { window.__TC3D.step(k); }, n); // צעדים + פריים (phone.tick של האפליקציות רץ ב-frame)
// צעד סימולציה בלי ציור (swiftshader איטי): input.tap של פעולה שלא קיימת = loop.step(1, false) — P / Tab / M / Esc נקראים ב-update
const tick = (n = 1) => ev((k) => { const T = window.__TC3D; for (let i = 0; i < k; i++) T.input.tap('_'); }, n);
// מקש אמיתי (keydown/keyup בדפדפן) ואז צעד סימולציה
async function key(code, frames = 0) { await page.keyboard.press(code); await tick(1); if (frames) await step(frames); await page.waitForTimeout(40); }
// לחיצת עכבר אמיתית (הכפתור מקבל פוקוס של הדפדפן — כמו אצל השחקן)
async function click(sel) { await page.locator(sel).first().click(); await tick(1); await page.waitForTimeout(40); }
const S = () => ev(() => {
  const T = window.__TC3D, s = T.state();
  const wrap = document.querySelector('.tcui .phone-wrap');
  const body = wrap.querySelector('.pcont');
  const f = body.querySelector('.focus');
  const a = document.activeElement;
  const fm = document.querySelector('.tcui .fullmap');
  const mn = document.querySelector('.tcui .menu');
  return {
    open: s.ui.open, app: s.ui.phoneApp, menu: s.ui.menu, mode: T.api('core').mode(), paused: s.paused,
    on: wrap.classList.contains('on'), home: wrap.querySelector('.head').classList.contains('home'), grid: !!body.querySelector('.ph-grid'),
    ttl: wrap.querySelector('.ttl').textContent, focus: f ? f.dataset.id || f.className : null, dmode: wrap.dataset.mode || '',
    // כפתור בטלפון / במפה / בתפריט שנשאר בפוקוס של הדפדפן (Enter במשחק היה לוחץ עליו)
    activeIn: !!(a && a !== document.body && (wrap.contains(a) || fm.contains(a) || mn.contains(a))),
    map: fm.classList.contains('on'),
    pv: T.api('economy').preview ? T.api('economy').preview() : null,
  };
});
const brief = (s) => JSON.stringify({ open: s.open, app: s.app, menu: s.menu, mode: s.mode, ttl: s.ttl, focus: s.focus, dmode: s.dmode, activeIn: s.activeIn });
async function shot(name) { await ev(() => window.__TC3D.render()); await page.waitForTimeout(450); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); }

// פותח את הטלפון ב-P ומוודא שזה מסך הבית, עם מיקוד, ושהחצים מזיזים אותו
async function reopenHome(label) {
  await key('KeyP');
  const s = await S();
  const good = s.open === 'phone' && s.on && s.app === 'home' && s.home && s.grid && !!s.focus && s.dmode === '';
  await key('ArrowDown');
  const s2 = await S();
  ok(`${label}: P פותח שוב את מסך הבית, עם מיקוד, והחצים עובדים`, good && !!s2.focus && s2.focus !== s.focus && s2.app === 'home', brief(s) + ' → ' + (s2.focus || 'null'));
}
// נכנס לאפליקציה בלחיצה על האייקון (מסך הבית)
async function enterApp(app) {
  const s = await S();
  if (s.open !== 'phone') await key('KeyP');
  await click(`.tcui .phone .ph-app[data-id="${app}"]`);
  return S();
}
// מסך פנימי (אם יש): איש קשר, שיחת הודעות, פרטי עסק, תצוגת מוסך
const INNER = { contacts: '.ph-item[data-id^="c_"]', msg: '.ph-item[data-id^="t_"]', business: '.bz-card', garage: '[data-id="p_blue"]' };
const inside = async (app) => { if (app === 'garage' && (await page.$('.tcui .phone .pcont [data-id="g_paint"]'))) await click('.tcui .phone .pcont [data-id="g_paint"]'); await click('.tcui .phone .pcont ' + INNER[app]); };
const INNER_APP = { contacts: 'contact', msg: 'thread', business: 'bizinfo', garage: 'garage' };

try {
  await page.goto(server.url + '?test=ui&keys&seed=7&tod=12&blur=0'); // blur=0 — בלי backdrop-filter (ב-swiftshader כל פריים של הדפדפן איטי מאוד איתו)
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  const s0 = await ev(() => {
    const T = window.__TC3D;
    T.step(2);
    const E = T.api('economy');
    E.add(30000, 'test'); E.unlock('garage'); E.unlock('garage_upgrades');
    const U = T.api('ui');
    U.phoneMessage('rivi', 'יוסף, זאב מחכה במוסך.');
    U.phoneMessage('zeev', 'המפתחות בפנים.');
    { const P = T.api('player'), p = P.position(); if (P.vehicle()) P.exit(true); T.step(60); P.enter(T.api('vehicles').spawn('hatch', { x: p.x + 3, z: p.z + 3, heading: 0 }, { driver: 'none' })); T.step(120); } // רכב שלא שלי: הצבע נשאר בטלפון, עם תצוגה
    T.step(2);
    return { ui: T.state().systems.ui, mode: T.api('core').mode() };
  });
  ok('ui במצב ok, משחק', s0.ui === 'ok' && s0.mode === 'play', JSON.stringify(s0));

  // ===== התקלה של הבעלים: הגדרות → סגירה → פתיחה (במקלדת בלבד) =====
  await key('KeyP');
  for (let i = 0; i < 30 && (await S()).focus !== 'settings'; i++) { // הולכים לפי המקום על המסך — מספר האפליקציות משתנה
    const d = await page.evaluate(() => { const r = (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, a = document.querySelector('.phone-wrap .pcont .focus'), b = document.querySelector('.phone-wrap .pcont [data-id="settings"]'); if (!a || !b) return null; const p = r(a), q = r(b); return [q[0] - p[0], q[1] - p[1]]; });
    await key(!d ? 'ArrowDown' : d[1] > 20 ? 'ArrowDown' : d[1] < -20 ? 'ArrowUp' : d[0] > 0 ? 'ArrowRight' : 'ArrowLeft');
  }
  await key('Enter');
  let s = await S();
  ok('במקלדת: חצים ו-Enter → הגדרות', s.app === 'settings' && !!s.focus, brief(s));
  await shot('01_settings');
  await key('KeyP');
  s = await S();
  ok('P בהגדרות — הטלפון נסגר', s.open === null && !s.on, brief(s));
  await reopenHome('הגדרות (P)');
  await shot('02_reopen_home');
  await key('Backspace');
  ok('Backspace במסך הבית — סוגר', (await S()).open === null);

  // ===== כל אפליקציה × סגירה באמצע (P / Esc / Tab), גם מתוך מסך פנימי =====
  const APPS = ['team', 'contacts', 'msg', 'map', 'garage', 'radio', 'business', 'save', 'settings'];
  const CLOSE = ['KeyP', 'Escape', 'Tab'];
  let n = 0;
  for (const app of APPS) {
    for (const inner of [false, true]) {
      if (inner && !INNER[app]) continue;
      const closeKey = CLOSE[n++ % CLOSE.length];
      s = await enterApp(app);
      let where = app;
      if (inner) {
        await inside(app);
        s = await S();
        where = app + '/' + INNER_APP[app] + (app === 'garage' ? '(תצוגה)' : '');
        ok(`${where}: נכנסו`, s.app === INNER_APP[app] && (app !== 'garage' || (s.dmode === 'preview' && !!s.pv)), brief(s));
      } else ok(`${app}: נפתחה`, s.app === app, brief(s));
      await key(closeKey);
      s = await S();
      ok(`${where}: ${closeKey} באמצע — נסגר, ואין כפתור בפוקוס`, s.open === null && !s.on && !s.activeIn && s.dmode === '' && !s.pv, brief(s));
      await reopenHome(`${where} (${closeKey})`);
      await key('Escape');
    }
  }

  // ===== יציאה מכל מסך: Backspace צעד אחורה, Esc ו-P סוגרים, כפתור החזרה =====
  for (const app of APPS) {
    // Backspace: מסך פנימי → האפליקציה → הבית → סגור
    s = await enterApp(app);
    if (INNER[app]) { await inside(app); }
    let count = 0;
    for (; count < 4 && (await S()).open === 'phone'; count++) await key('Backspace');
    s = await S();
    ok(`${app}: Backspace חוזר אחורה עד הסגירה (${count} לחיצות)`, s.open === null && count === (INNER[app] ? 3 : 2), brief(s));
    // כפתור החזרה בכותרת (העכבר) — מהאפליקציה לבית (בכמה אפליקציות — הבדיקה איטית ב-swiftshader)
    if (!['settings', 'garage', 'business'].includes(app)) continue;
    await enterApp(app);
    await click('.tcui .phone .head .ib');
    s = await S();
    ok(`${app}: כפתור החזרה → מסך הבית`, s.open === 'phone' && s.app === 'home' && s.home, brief(s));
    await key('KeyP');
    ok(`${app}: P מהבית — סוגר`, (await S()).open === null);
  }
  // Esc מתוך מסך פנימי — סוגר את הטלפון; פתיחה — הבית
  await enterApp('msg');
  await click('.tcui .phone .pcont ' + INNER.msg);
  await key('Escape');
  s = await S();
  ok('Esc מתוך שיחת הודעות — סוגר (בלי השהיה)', s.open === null && s.mode === 'play', brief(s));
  await reopenHome('שיחת הודעות (Esc)');
  await key('KeyP');

  // ===== הרענון לא מקפיץ את המיקוד =====
  await enterApp('radio');
  await key('ArrowDown'); await key('ArrowDown');
  const f1 = (await S()).focus;
  await ev(() => { const T = window.__TC3D; T.emit('radio:nowplaying', { station: 'kol_turbo', title: 'שיר חדש', kind: 'song' }); T.emit('money:changed', { money: 31000, delta: 10 }); });
  await page.waitForTimeout(250);
  const f2 = (await S()).focus;
  ok('רענון של האפליקציה (רדיו, כסף) — המיקוד נשאר על אותו פריט', !!f1 && f1 === f2, f1 + ' → ' + f2);
  await key('Escape');

  // ===== המפה מתוך הטלפון =====
  await enterApp('map');
  await click('.tcui .phone .pcont .btn.primary');
  s = await S();
  ok('הטלפון → "מפה מלאה": המפה פתוחה, הטלפון סגור, המשחק עצר', s.map && s.open === 'map' && s.paused, brief(s));
  const dist = await ev(() => document.querySelector('.tcui .fullmap .title small').textContent);
  ok('N3: "אתה ב…" בלי "בה" כפול', /^אתה ב/.test(dist) && !/^אתה בה/.test(dist), dist);
  await shot('03_map_close_btn');
  await key('Escape');
  s = await S();
  ok('Esc במפה — סוגר וחוזרים למשחק', !s.map && s.open === null && s.mode === 'play' && !s.paused, brief(s));
  await reopenHome('אחרי המפה');
  await key('KeyP');
  // M פותח, M סוגר; כפתור הסגירה
  await key('KeyM');
  ok('M פותח את המפה', (await S()).map);
  await key('KeyM');
  s = await S();
  ok('M סוגר את המפה', !s.map && s.mode === 'play', brief(s));
  await key('KeyM');
  await click('.tcui .fullmap .title .x');
  s = await S();
  ok('כפתור הסגירה במפה — סוגר וחוזרים למשחק, בלי פוקוס שנשאר', !s.map && s.mode === 'play' && !s.activeIn, brief(s));

  // ===== ההפסקה וההגדרות שלה =====
  await key('Escape');
  s = await S();
  ok('Esc — הפסקה', s.menu === 'pause' && s.mode === 'pause', brief(s));
  await click('.tcui .menu .scr.on .btn:has-text("הגדרות")');
  ok('הפסקה → הגדרות', (await S()).menu === 'settings');
  await key('Escape');
  ok('Esc בהגדרות → חזרה להפסקה', (await S()).menu === 'pause');
  await click('.tcui .menu .scr.on .btn:has-text("הגדרות")');
  await key('Backspace');
  ok('Backspace בהגדרות → חזרה להפסקה', (await S()).menu === 'pause');
  await click('.tcui .menu .scr.on .btn:has-text("הגדרות")');
  await ev(() => window.__TC3D.api('core').resume());
  await tick(1);
  s = await S();
  ok('ההפסקה נסגרה כשהיא על הגדרות — המשחק חוזר, אין כפתור בפוקוס', s.menu === null && s.mode === 'play' && !s.activeIn, brief(s));
  await key('Escape');
  s = await S();
  ok('Esc שוב — ההפסקה (לא ההגדרות)', s.menu === 'pause', brief(s));
  await key('Escape');
  ok('Esc בהפסקה — חזרה למשחק', (await S()).mode === 'play');
  await key('KeyP');
  ok('P אחרי ההפסקה — מסך הבית', (await S()).app === 'home');
  await key('KeyP');

  // ===== מסך הפתיחה: הגדרות, וחלון המשבצות =====
  await ev(() => { window.__TC3D.api('core').setMode('menu'); window.__TC3D.input.tap('_'); });
  s = await S();
  ok('מסך הפתיחה', s.menu === 'title' && s.mode === 'menu', brief(s));
  await click('.tcui .menu .scr.on .ttl-menu .btn:has-text("הגדרות")');
  ok('פתיחה → הגדרות', (await S()).menu === 'settings');
  await key('Escape');
  ok('Esc → חזרה למסך הפתיחה', (await S()).menu === 'title');
  await key('KeyP');
  ok('P במסך הפתיחה — לא פותח את הטלפון', (await S()).open === 'menu');
  const hasPanel = await ev(() => { window.__TC3D.emit('opening:panel', { mode: 'new' }); return !!document.querySelector('.tcui .menu .tco-slots'); });
  if (hasPanel) {
    await key('Escape');
    let p = await ev(() => !!document.querySelector('.tcui .menu .tco-slots'));
    ok('חלון המשבצות (משחק חדש) — Esc סוגר', !p && (await S()).menu === 'title');
    await ev(() => window.__TC3D.emit('opening:panel', { mode: 'new' }));
    await key('Backspace');
    p = await ev(() => !!document.querySelector('.tcui .menu .tco-slots'));
    ok('חלון המשבצות — Backspace סוגר', !p && (await S()).menu === 'title');
  } else ok('חלון המשבצות של הפתיחה זמין', false, 'אין .tco-slots');
  await ev(() => { window.__TC3D.api('core').setMode('play'); window.__TC3D.input.tap('_'); });
  ok('חזרה למשחק', (await S()).mode === 'play');

  // ===== שיחה נכנסת כשהטלפון סגור (על הגדרות) — אחריה הטלפון נסגר, ובפתיחה — הבית =====
  await enterApp('settings');
  await key('KeyP');
  await ev(() => window.__TC3D.api('ui').phoneMessage('zeev', 'יוסף, תבוא למוסך.', { app: 'call', ms: 400 }));
  await tick(1);
  s = await S();
  ok('שיחה נכנסת פותחת את הטלפון', s.open === 'phone' && s.app === 'call', brief(s));
  await page.waitForFunction(() => window.__TC3D.state().ui.open === null, null, { timeout: 15000 }).catch(() => {});
  s = await S();
  ok('בסוף השיחה הטלפון נסגר', s.open === null, brief(s));
  await reopenHome('אחרי שיחה');
  await key('KeyP');
  // Backspace בשיחה — ניתוק, נשארים בטלפון במסך הבית
  await key('KeyP');
  await ev(() => window.__TC3D.api('ui').phoneMessage('rivi', 'שיחה קצרה.', { app: 'call', ms: 3000 }));
  await tick(1);
  await key('Backspace');
  await page.waitForTimeout(120);
  s = await S();
  ok('Backspace בשיחה — ניתוק, והטלפון במסך הבית עם מיקוד', s.open === 'phone' && s.app === 'home' && !!s.focus, brief(s));
  await key('Escape');

  // ===== B14: בלי "null" בכרזות ובכרטיס התחנה =====
  const b14 = await ev(() => {
    const T = window.__TC3D;
    T.emit('police:busted', {});
    const a = document.querySelector('.tcui .banner').textContent;
    T.emit('mission:started', { id: 'x', title: 'בדיקה' });
    const b = document.querySelector('.tcui .banner').textContent;
    T.emit('radio:station', { id: 'kol_turbo', name: 'קול טורבו' });
    const c = document.querySelector('.tcui .stationcard') ? document.querySelector('.tcui .stationcard').textContent : '';
    return { a, b, c };
  });
  ok('B14: אין "null" בכרזה ("נתפסת" בלי קנס, "משימה חדשה") ובכרטיס התחנה', !/null/.test(b14.a + b14.b + b14.c), JSON.stringify(b14));

  // ===== המוסך: כשעוצרים לידו שום דבר לא נפתח לבד (13.12) — F פותח, E סוגר; P — תמיד הטלפון; Backspace → הבית =====
  const g = await ev(() => {
    const T = window.__TC3D;
    const gp = T.api('world').poi('garage_turbo');
    T.api('ui').closePhone();
    T.api('player').teleport(gp.x, gp.z, Number.isFinite(gp.heading) ? gp.heading : 0);
    T.input.clear();
    for (let i = 0; i < 240; i++) T.input.tap('_');
    T.step(2);
    return { open: T.api('economy').garageView().open, app: T.state().ui.phoneApp, place: T.state().ui.place, prompt: (document.querySelector('.tcui .actprompt.on') || {}).textContent || null };
  });
  ok('ליד המוסך — לא נפתח כלום לבד, רק הנחיה "F — המוסך של טורבו"', g.open && g.app === null && g.place === 'garage' && /המוסך של טורבו/.test(g.prompt || ''), JSON.stringify(g));
  await key('KeyF', 2);
  s = await S();
  ok('F (מקש אמיתי) — אפליקציית המוסך נפתחת', s.app === 'garage' && s.dmode === 'garage', brief(s));
  await key('KeyE', 2);
  ok('E — נסגר, כמו כל תפריט', (await S()).open === null);
  await step(12); // הנחיית המקום מחושבת כל כמה צעדים (places.js · EVERY): שחקן לא לוחץ F שני צעדים אחרי E
  await key('KeyF', 2);
  s = await S();
  ok('F — נפתח שוב', s.app === 'garage', brief(s));
  await page.waitForTimeout(900); await step(5); // אנימציית הפתיחה של הטלפון — לפני לחיצת עכבר (באמצע היא עוד מחוץ למסך)
  await click('.tcui .phone .pcont [data-id="tab_upgrades"]');
  await inside('garage');
  s = await S();
  ok('מסך המוסך → תצוגת צבע', s.dmode === 'preview' && !!s.pv, brief(s));
  await key('KeyP');
  s = await S();
  ok('P בתצוגה — עוברים למסך הבית של הטלפון, התצוגה בוטלה, הטלפון בצורתו', s.app === 'home' && !s.pv && s.dmode === '', brief(s));
  await key('KeyP');
  ok('P שוב — נסגר', (await S()).open === null);
  await key('KeyP');
  s = await S();
  ok('P ליד המוסך — הטלפון (מסך הבית), לא המוסך (הבעלים, 23.12)', s.app === 'home' && s.dmode === '' && s.home, brief(s));
  await key('KeyP');
  await step(6); // תפריט המקום מחושב כל 6 צעדים (0.1 שנ') — אחרי סגירת הטלפון, כמו אצל שחקן, לפני F
  await key('KeyF', 2);
  s = await S();
  ok('F ליד המוסך — המוסך (רשימה, לא התצוגה הישנה), עם מיקוד', s.app === 'garage' && s.dmode === 'garage' && !s.pv && !!s.focus, brief(s));
  await shot('04_garage_reopen');
  await key('Backspace', 1);
  s = await S();
  ok('Backspace מהמוסך → מסך הבית, הטלפון בצורתו', s.app === 'home' && s.dmode === '' && s.home, brief(s));
  await key('Backspace');
  ok('Backspace → סגור', (await S()).open === null);

  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (err) {
  ok('הבדיקה רצה עד הסוף', false, String(err && err.stack ? err.stack : err));
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\nצילומים: ${SHOTS}`);
console.log(failed.length ? `נכשלו ${failed.length} מתוך ${results.length}` : `הכול עבר (${results.length} בדיקות)`);
process.exit(failed.length ? 1 : 0);
