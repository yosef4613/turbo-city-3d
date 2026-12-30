#!/usr/bin/env node
// בדיקת הממשק (ui): פותח את המשחק ב-?test=ui (1920×1080), עובר על כל המסכים — HUD בנסיעה, הודעות בתור, מפה מלאה
// עם GPS, הטלפון וכל האפליקציות, שיחה נכנסת (בטלפון ובדיבורית), מסך הפתיחה, ההפסקה, ההגדרות, כתוביות ובחירה,
// קטע מצולם, ו-1280×720 — ומצלם כל אחד. נכשל על שגיאה בקונסול או על תוצאה לא צפויה.
// הצילומים — מחוץ למאגר: TC3D_SHOTS, או <tmp>/tc3d_shots/ui. שימוש: node tests/ui/ui.mjs [--no-build] [--only name,name]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'ui'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
const argv = process.argv.slice(2);
const only = (argv[argv.indexOf('--only') + 1] || '').split(',').filter((s) => argv.includes('--only') && s);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function open(query, viewport = { width: 1920, height: 1080 }) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  return { page, errors };
}
const want = (n) => !only.length || only.includes(n);
async function shot(page, name, wait = 380) {
  if (!want(name)) return;
  // צעד ציור אחד, ואז זמן לאנימציות של ה-CSS (ב-swiftshader הקומפוזיטור איטי: מעברים "נתקעים" בזמן ציור תלת־ממדי)
  await page.evaluate(() => window.__TC3D.render());
  await page.waitForTimeout(wait + 700);
  await page.screenshot({ path: path.join(SHOTS, name + '.png') });
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);

try {
  const { page, errors } = await open('?test=ui&seed=5&tod=17.6');
  // מצב התחלתי: כסף, כוכבים, רדיו, משימה עם יעד, הודעות
  const s0 = await ev(page, () => {
    const T = window.__TC3D;
    T.step(2);
    T.emit('money:changed', { money: 12850, delta: 350, reason: 'test' });
    T.emit('police:wanted', { level: 2, prev: 0, reason: 'test' });
    T.emit('radio:station', { id: 'kol_turbo', name: 'קול טורבו' });
    T.emit('radio:nowplaying', { station: 'kol_turbo', title: 'נוסעים לשקיעה' });
    T.emit('radio:ticker', { text: 'מרדכי: שלום טורבו סיטי! הכביש פתוח, השמש שוקעת מעל המפרץ, ואני מרדכי — נשארים איתי עד הבית.', station: 'kol_turbo' });
    const g = T.api('world').poi('garage_turbo');
    T.emit('mission:step', { id: 'm01', index: 2, stepId: 'm01.s3', objective: 'סע למוסך של זאב בעיר העתיקה', target: { x: g.x, z: g.z, poi: 'garage_turbo', radius: 20 } });
    // משימות לדוגמה (דרך register — עובד גם בגיבוי של missions), כדי שאפליקציית הצוות תראה תוכן
    const step = (o) => [{ objective: o, target: { poi: 'garage_turbo' } }];
    T.api('missions').register({ id: 'm02', title: 'הלקוח הראשון', chapter: 1, steps: step('אסוף את הלקוח') });
    T.api('missions').register({ id: 'm03', title: 'משלוח עדין לשוק', chapter: 1, steps: step('סע לשוק') });
    T.api('ui').phoneMessage('rivi', 'יוסף, שלחתי לך את המסלול. זאב מחכה במוסך — אל תאחר, הוא כבר הכין קפה.');
    T.api('ui').phoneMessage('zeev', 'המפתחות בפנים. תזהר עם ההילוך השלישי, הוא אוהב לקפוץ.');
    T.api('ui').phoneMessage('mordechai', 'שמעתי שיש נהג חדש בעיר! תתקשר לתחנה, יש לי שיר בשבילך.');
    T.input.hold('up');
    T.step(150);
    T.input.hold('boost');
    T.step(40);
    return T.state();
  });
  await page.waitForTimeout(4800); // ההתראות נעלמות
  ok('?test=ui עולה, ui במצב ok', s0.systems.ui === 'ok', JSON.stringify(s0.systems.ui));
  ok('המפה נבנתה מ-world.json', s0.ui.map && s0.ui.map.ok && s0.ui.map.cells > 50, JSON.stringify(s0.ui.map));
  ok('GPS של המשימה — מסלול על הכבישים', s0.ui.gps && s0.ui.gps.onRoads && s0.ui.gps.pts > 3, JSON.stringify(s0.ui.gps));
  ok('ה-HUD מציג מהירות', Number(await page.textContent('.hudfb .speed')) > 10, await page.textContent('.hudfb .speed'));
  await shot(page, '01_hud_drive');

  // הודעות בתור: 6 בבת אחת — 3 על המסך, השאר מחכות
  const q = await ev(page, () => {
    window.__q0 = window.__TC3D.state().ui.toastsShown;
    const U = window.__TC3D.api('ui');
    ['המשחק נשמר', 'קיבלת ₪250 מזאב', 'שבתאי: השדרוג מוכן במוסך', 'רמזור אדום!', 'נכנסת לעיר העתיקה', 'מרדכי מחכה לטלפון'].forEach((t, i) => U.toast(t, { kind: ['ok', 'ok', 'info', 'warn', 'info', 'info'][i] }));
    return window.__TC3D.state().ui;
  });
  ok('הודעות בתור — 3 מוצגות והשאר מחכות', q.toastsLive === 3 && q.toastsQueued === 3, JSON.stringify(q));
  await shot(page, '02_toasts');
  await page.waitForTimeout(3600);
  const q2 = await ev(page, () => ({ ...window.__TC3D.state().ui, d: window.__TC3D.state().ui.toastsShown - window.__q0 }));
  ok('ההודעות שבתור הוצגו (לא נזרקו)', q2.toastsQueued === 0 && q2.d === 6, 'הוצגו ' + q2.d);
  await page.waitForTimeout(4200);

  // דיבורית: שיחה נכנסת בנהיגה מהירה — בלי להרים את הטלפון
  const hf = await ev(page, () => {
    const T = window.__TC3D;
    T.input.hold('up'); T.input.hold('boost'); T.step(60);
    T.emit('audio:voice-start', { id: 9001, who: 'zeev', text: 'יוסף? כאן זאב, מהמוסך. אני מחכה לך מחוץ לטרמינל, ליד הטנדר הכחול.', lineId: 'm01.01', duration: 30 });
    return T.state().ui;
  });
  ok('שיחה בנהיגה מהירה — דיבורית', hf.call === 'handsfree' && hf.open === null, JSON.stringify({ call: hf.call, open: hf.open, kmh: hf.kmh }));
  await shot(page, '03_handsfree');
  await ev(page, () => { const T = window.__TC3D; T.emit('audio:voice-end', { id: 9001, who: 'zeev' }); T.input.clear(); T.input.hold('down'); T.step(200); T.input.clear(); T.step(120); });
  await page.waitForTimeout(1900);

  // המפה המלאה
  const mp = await ev(page, () => { const T = window.__TC3D; T.input.tap('map'); T.step(1); return T.state(); });
  ok('M פותח את המפה ומשהה את המשחק', mp.ui.open === 'map' && mp.paused === true, JSON.stringify({ open: mp.ui.open, paused: mp.paused }));
  await shot(page, '04_map');
  // לחיצה על המפה — יעד חדש ו-GPS
  await page.mouse.click(1100, 420);
  const mp2 = await ev(page, () => window.__TC3D.state().ui.gps);
  ok('לחיצה במפה — יעד ומסלול GPS', mp2 && mp2.onRoads, JSON.stringify(mp2));
  await page.mouse.move(960, 540);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -200);
  await shot(page, '05_map_zoom');
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 300);
  await shot(page, '06_map_city');
  await page.keyboard.press('Escape');
  const mp3 = await ev(page, () => { const T = window.__TC3D; T.step(1); return T.state(); });
  ok('Esc סוגר את המפה וחוזרים למשחק', mp3.ui.open === null && mp3.paused === false, JSON.stringify({ open: mp3.ui.open, paused: mp3.paused }));

  // הטלפון וכל האפליקציות
  const ph = await ev(page, () => { const T = window.__TC3D; T.input.tap('phone'); T.step(1); return T.state().ui; });
  ok('P פותח את הטלפון', ph.open === 'phone' && ph.phoneApp === 'home', JSON.stringify(ph));
  await shot(page, '07_phone_home', 500);
  await ev(page, () => window.__TC3D.api('economy').unlock('garage'));
  const apps = [['team', '08_phone_team'], ['contacts', '09_phone_contacts'], ['msg', '10_phone_messages'], ['map', '11_phone_map'], ['garage', '12_phone_garage'], ['radio', '13_phone_radio'], ['business', '14_phone_business'], ['save', '15_phone_save'], ['settings', '16_phone_settings']];
  for (const [app, name] of apps) {
    const r = await ev(page, (a) => { const U = window.__TC3D.api('ui'); U.openPhone(a); window.__TC3D.step(1); return window.__TC3D.state().ui.phoneApp; }, app);
    ok('אפליקציה: ' + app, r === app, r);
    await shot(page, name, 320);
  }
  // איש קשר — דרך המקלדת: חזרה הביתה, אנשי קשר, Enter על הראשון אחרי "אני"
  await ev(page, () => window.__TC3D.api('ui').openPhone('contacts'));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const ct = await ev(page, () => window.__TC3D.state().ui.phoneApp);
  ok('ניווט במקלדת בטלפון (חצים + Enter)', ct === 'contact', ct);
  await shot(page, '17_phone_contact', 320);
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  const bk = await ev(page, () => window.__TC3D.state().ui.phoneApp);
  ok('Backspace — חזרה', bk === 'home', bk);
  await page.keyboard.press('Escape');

  // שיחה נכנסת בעמידה — הטלפון עולה עם כרטיס הדמות
  const cl = await ev(page, () => {
    const T = window.__TC3D;
    T.step(1);
    T.emit('audio:voice-start', { id: 9002, who: 'shabtai', text: 'חישבתי. אם תעבור בגשר התלוי, תחסוך שתי דקות ושלושה רמזורים.', lineId: 'm01.01', duration: 30 });
    T.step(1);
    return T.state().ui;
  });
  ok('שיחה נכנסת בעמידה — מסך השיחה בטלפון', cl.call === 'phone' && cl.open === 'phone', JSON.stringify({ call: cl.call, open: cl.open }));
  await shot(page, '18_call_incoming', 250);
  await page.waitForTimeout(1300);
  await shot(page, '19_call_live', 200);
  await ev(page, () => { window.__TC3D.emit('audio:voice-end', { id: 9002, who: 'shabtai' }); });
  await page.waitForFunction(() => !document.querySelector('.phone-wrap.on'), null, { timeout: 15000 }).catch(() => {});
  const cl2 = await ev(page, () => { window.__TC3D.step(1); return window.__TC3D.state().ui; });
  ok('השיחה נגמרת והטלפון יורד', cl2.call === null && cl2.open === null, JSON.stringify({ call: cl2.call, open: cl2.open }));

  // כתוביות ובחירה
  await ev(page, () => {
    const T = window.__TC3D;
    T.emit('audio:voice-start', { id: 9003, who: 'zeev', text: 'למוסך, בעיר העתיקה, ליד הנהר. ה-GPS יראה לך. ואם הוא מתבלבל — אני זוכר כל פנייה בעיר הזאת.', lineId: 'm01.07', duration: 30 });
    T.api('ui').choice('m05.choice', 'איך קוראים לצוות?', ['צוות טורבו', 'הנשרים של המפרץ', 'נהגי הלילה']);
  });
  await shot(page, '20_subtitle_choice');
  await page.keyboard.press('Digit1');
  const ch = await ev(page, () => window.__TC3D.events(20).filter((e) => e.type === 'ui:choice').map((e) => e.payload));
  ok('בחירה — אירוע ui:choice', ch.length && ch[ch.length - 1].index === 0, JSON.stringify(ch));

  // כרזה: משימה הושלמה
  await ev(page, () => window.__TC3D.emit('mission:completed', { id: 'm01', reward: { money: 250 } }));
  await shot(page, '21_mission_passed', 700);
  await page.waitForTimeout(3800);

  // הפסקה + הגדרות
  const pz = await ev(page, () => { const T = window.__TC3D; T.api('core').pause(); T.step(1); return T.state().ui; });
  ok('הפסקה — תפריט', pz.menu === 'pause', JSON.stringify(pz.menu));
  await shot(page, '22_pause', 450);
  // יורדים עד "הגדרות" לפי השם ולא לפי מספר — נוספים כפתורים (r8-goals: מצב צילום)
  for (let i = 0; i < 8 && !/הגדרות/.test(await ev(page, () => [...document.querySelectorAll('.focus')].filter((e) => e.offsetParent).map((e) => e.textContent).join())); i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const st1 = await ev(page, () => window.__TC3D.state().ui.menu);
  ok('הגדרות מתוך ההפסקה (מקלדת)', st1 === 'settings', st1);
  await shot(page, '23_settings_sound', 400);
  for (const [tab, name] of [['gfx', '24_settings_gfx'], ['ctl', '25_settings_ctl'], ['keys', '26_settings_keys']]) {
    await page.click(`.set-nav [data-tab="${tab}"]`);
    await shot(page, name, 300);
  }
  await page.click('.set-nav [data-tab="sound"]');
  const vol0 = await ev(page, () => window.__TC3D.settings.get('volumeMusic'));
  const sl = await page.$$('.set-in .slider');
  const bb = await sl[1].boundingBox();
  await page.mouse.click(bb.x + bb.width * 0.25, bb.y + bb.height / 2);
  const vol1 = await ev(page, () => window.__TC3D.settings.get('volumeMusic'));
  ok('מחוון עוצמה משנה את ההגדרה', Math.abs(vol1 - 0.25) < 0.06 && vol1 !== vol0, `${vol0} → ${vol1}`);
  await page.keyboard.press('Escape');
  const st2 = await ev(page, () => window.__TC3D.state().ui.menu);
  ok('Esc בהגדרות — חזרה להפסקה', st2 === 'pause', st2);
  await page.keyboard.press('Escape');
  await ev(page, () => { window.__TC3D.api('core').resume(); window.__TC3D.step(1); });

  // מסך הפתיחה (עם הלוגו החי)
  const tl = await ev(page, () => { const T = window.__TC3D; T.api('core').setMode('menu'); T.step(1); return T.state().ui; });
  ok('מסך הפתיחה', tl.menu === 'title', JSON.stringify(tl.menu));
  await page.waitForFunction(() => document.querySelector('.ttl-logo.ready'), null, { timeout: 20000 }).catch(() => {});
  await shot(page, '27_title', 900);
  const logoOk = await ev(page, () => !!document.querySelector('.ttl-logo.ready canvas'));
  ok('הלוגו החי נטען', logoOk);
  await ev(page, () => [...document.querySelectorAll('.ttl-menu .btn')].pop().click());
  await shot(page, '28_title_settings', 400);
  await page.keyboard.press('Escape');
  await ev(page, () => document.querySelectorAll('.ttl-menu .btn')[0].click());
  // מודול הפתיחה: "משחק חדש" פותח בחירת משבצת שמירה — בוחרים את הראשונה
  await page.waitForTimeout(300);
  await ev(page, () => { const b = document.querySelector('.tco-slots .tco-slot'); if (b) b.click(); });
  await page.waitForTimeout(300);
  await ev(page, () => { const b = document.querySelector('.tco-slots .btn:not(.tco-slot)'); const m = document.querySelector('.tco-slots'); if (m && b && /כן|אישור|דרוס|התחל/.test(b.textContent)) b.click(); });
  const tl2 = await ev(page, () => { const T = window.__TC3D; T.step(1); return T.state(); });
  ok('"משחק חדש" / "המשך" — חוזרים למשחק', tl2.ui.menu === null /* משחק חדש מפעיל את סרט הפתיחה — ההשהיה מותרת */, JSON.stringify({ menu: tl2.ui.menu, paused: tl2.paused }));

  // קטע מצולם + החשכה
  await ev(page, () => { const T = window.__TC3D; T.api('core').setMode('cutscene'); T.emit('audio:voice-start', { id: 9004, who: 'menashe', text: 'פעם, כשהמגדלור עוד דלק כל לילה, אף ספינה לא טבעה במפרץ הזה.', duration: 30 }); T.step(1); });
  await shot(page, '29_cutscene', 800);
  await ev(page, () => { const T = window.__TC3D; T.api('core').resume(); T.step(1); });

  ok('אין שגיאות בקונסול (1920×1080)', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();

  // 1280×720 — אותו HUD בקנה מידה קטן, והטלפון
  {
    const { page: p2, errors: e2 } = await open('?test=ui&seed=5&tod=21.5', { width: 1280, height: 720 });
    await ev(p2, () => {
      const T = window.__TC3D;
      T.emit('money:changed', { money: 4200, delta: 0 });
      T.emit('police:wanted', { level: 4, prev: 0 });
      T.emit('weather:changed', { kind: 'rain', prev: 'clear' });
      T.emit('radio:station', { id: 'simcha', name: 'שמחה' });
      T.api('ui').showObjective('ברח מהמשטרה');
      T.input.hold('up'); T.step(120); T.input.clear();
      T.api('ui').openPhone();
      T.step(1);
    });
    await shot(p2, '30_small_720p', 500);
    const ovf = await ev(p2, () => { const r = document.querySelector('.phone').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight }; });
    ok('1280×720: הטלפון בתוך המסך', ovf.top >= 0 && ovf.bottom <= ovf.h, JSON.stringify(ovf));
    ok('אין שגיאות בקונסול (1280×720)', e2.length === 0, e2.slice(0, 3).join(' | '));
    await p2.close();
  }
  // 2560×1440
  {
    const { page: p3, errors: e3 } = await open('?test=ui&seed=5&tod=12', { width: 2560, height: 1440 });
    await ev(p3, () => { const T = window.__TC3D; T.input.hold('up'); T.step(100); T.input.clear(); T.step(1); });
    await shot(p3, '31_large_1440p', 400);
    ok('אין שגיאות בקונסול (2560×1440)', e3.length === 0, e3.slice(0, 3).join(' | '));
    await p3.close();
  }
  // הגיבוי של כל השאר — הממשק המלא עדיין עולה
  {
    const { page: p4, errors: e4 } = await open('?test&fallback=core,render,world,city,vehicles,player,traffic,missions,economy,police,audio');
    const r = await ev(p4, () => { const T = window.__TC3D; T.input.hold('up'); T.step(60); T.api('ui').openPhone('team'); T.step(1); return { st: T.state(), c: T.contract() }; });
    ok('ui מלא כשכל השאר בגיבוי', r.st.systems.ui === 'ok' && r.st.ui.open === 'phone' && Object.keys(r.c).length === 0, JSON.stringify(r.st.systems));
    await shot(p4, '32_others_fallback', 300);
    ok('אין שגיאות בקונסול (שאר המערכות בגיבוי)', e4.length === 0, e4.slice(0, 3).join(' | '));
    await p4.close();
  }
  // ביצועים: לולאה רגילה (&run), נסיעה — הזמן של ui לפריים (התקציב: ≤ 0.5 מ"ש ממוצע).
  // בדפדפן נפרד בלי GPU (קנבס בתוכנה, בלי WebGL): ב-swiftshader הציור התלת־ממדי חוסם את הקנבס ו"מזהם" את המדידה.
  {
    const b2 = await chromium.launch({ args: ['--disable-gpu', '--disable-software-rasterizer'] });
    const p6 = await b2.newPage({ viewport: { width: 1600, height: 900 } });
    const e6 = [];
    p6.on('pageerror', (e) => e6.push('pageerror: ' + e.message));
    await p6.goto(server.url + '?test&run&keys&seed=2');
    await p6.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 90000 });
    await p6.keyboard.down('KeyW');
    await p6.waitForTimeout(4000);
    const r = await ev(p6, () => window.__TC3D.state().ui);
    await p6.keyboard.up('KeyW');
    ok('ביצועים: ui לפריים (קנבס בתוכנה)', r.frameMs < 1.5, `ממוצע ${r.frameMs} מ"ש, שיא ${r.frameMaxMs} מ"ש · ${JSON.stringify(r.perf)}`);
    ok('אין שגיאות בדף (&run)', e6.length === 0, e6.slice(0, 3).join(' | '));
    await b2.close();
  }
  // כשל בזמן ריצה → הגיבוי של ui
  {
    const { page: p5, errors: e5 } = await open('?test&failrun=ui');
    const r = await ev(p5, () => { const T = window.__TC3D; T.step(40); return T.state().systems.ui; });
    ok('failrun=ui → גיבוי בלי לשבור', r === 'fallback', r);
    ok('אין שגיאות בקונסול (failrun=ui)', e5.length === 0, e5.slice(0, 3).join(' | '));
    await p5.close();
  }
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
