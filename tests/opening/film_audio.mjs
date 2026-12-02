#!/usr/bin/env node
// בדיקת הקול של סרט הפתיחה (תקלה מהבעלים: "אין קול בסרטון הפתיחה", Chrome ב-Windows).
// Chrome עם מדיניות autoplay קשוחה (--autoplay-policy=user-gesture-required), ובנוסף הדמיה בדף: הקשר שמע שנוצר לפני לחיצה אמיתית — מושהה
// עד לחיצה (כך מתנהג Chrome כשהסרט מתחיל בלי מחווה — "משחק חדש" כשיש משחק שמור טוען את הדף מחדש וישר לסרט).
// 1) כמו משתמש: מסך הפתיחה → לחיצה על "משחק חדש" → משבצת → הסרט: הקשר השמע running, 5 השורות של מרדכי (audio:voice-start עם ה-lineId
//    הנכון, מוקלטות, אף שורה לא מתחילה על הקודמת), המוזיקה של הסרט (הרדיו נשמע); אחרי הסרט — שיחת הטלפון של משימה 1 (m01.01–m01.03,
//    מוקלטות) והרדיו ברכב.
// 2) בלי מחווה: "לחץ להפעלת קול", כתובית במקום הקול, ואחרי לחיצה — הקול של אותה שורה באותו שוט.
// נכשל על שגיאה בקונסול. שימוש: node tests/opening/film_audio.mjs [--no-build] [--dist <תיקייה>]
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const di = argv.indexOf('--dist');
const DIST = path.resolve(di >= 0 ? argv[di + 1] : path.join(os.tmpdir(), 'tc3d_film_audio_dist'));
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const LINES = ['radio.morning.01', 'radio.morning.05', 'radio.show_open.07', 'radio.show_open.02', 'radio.weather_sun.02'];
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

// הדמיית המדיניות: הקשר שנוצר לפני לחיצה/מקש אמיתיים (isTrusted) — מושהה, ו-resume נדחה עד מחווה
const STRICT_AUTOPLAY = () => {
  let gest = false;
  for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, (e) => { if (e.isTrusted) gest = true; }, true);
  const AC0 = window.AudioContext;
  window.AudioContext = function (...a) {
    const ac = new AC0(...a);
    if (!gest) {
      ac.suspend();
      const r0 = ac.resume.bind(ac);
      ac.resume = () => (gest ? r0() : Promise.reject(new DOMException('not allowed to start', 'NotAllowedError')));
    }
    return ac;
  };
  window.AudioContext.prototype = AC0.prototype;
};

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.addInitScript(STRICT_AUTOPLAY);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  await page.waitForFunction(() => { window.__TC3D.emit('opening:query'); return window.__TC3D.events(4).some((e) => e.type === 'opening:status'); }, null, { timeout: 60000, polling: 400 });
  // כל האירועים (ההיסטוריה של ה-bus — 300 אחרונים; אוספים לפי seq)
  const evs = [];
  let last = 0;
  const pull = async () => {
    const a = await page.evaluate(() => window.__TC3D.events(300).filter((e) => /^(audio|opening):|^mission:started/.test(e.type) && e.type !== 'opening:status'));
    for (const e of a) if (e.seq > last) { evs.push(e); last = e.seq; }
    return evs;
  };
  return { page, errors, evs, pull };
}
const filmState = (page) => page.evaluate(() => { window.__TC3D.emit('opening:query'); const e = window.__TC3D.events(30).reverse().find((x) => x.type === 'opening:status'); return e && e.payload.film; });
const ctxState = (page) => page.evaluate(() => window.__TC3D.api('audio').ctxState());
// מחכה לאירוע (לפי פונקציה על האירועים שנאספו)
async function waitEv(T, fn, timeout = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const e = (await T.pull()).find(fn);
    if (e) return e;
    await T.page.waitForTimeout(300);
  }
  return null;
}
const voiceStart = (id) => (e) => e.type === 'audio:voice-start' && e.payload.lineId === id;

try {
  // 1) כמו משתמש: לחיצה על "משחק חדש" → משבצת → הסרט
  {
    const T = await open('?test&run&nosave');
    const { page, errors } = T;
    await page.evaluate(() => window.__TC3D.emit('opening:title', { on: true }));
    await page.waitForSelector('#hud .ttl-menu button', { timeout: 30000 });
    await page.waitForTimeout(800);
    ok('לפני הלחיצה: אין עדיין הקשר שמע', (await ctxState(page)) === 'none', await ctxState(page));
    await page.locator('#hud .ttl-menu button', { hasText: 'משחק חדש' }).first().click();
    await page.waitForSelector('#hud .tco-slots .tco-slot', { timeout: 10000 });
    await page.waitForTimeout(300);
    await page.locator('#hud .tco-slots .tco-slot').first().click();
    const started = await page.waitForFunction(() => { window.__TC3D.emit('opening:query'); const e = window.__TC3D.events(30).reverse().find((x) => x.type === 'opening:status'); return e && e.payload.film.playing && e.payload.film.index >= 0; }, null, { timeout: 30000, polling: 200 }).then(() => true, () => false);
    ok('הסרט מתחיל אחרי "משחק חדש"', started);
    ok('הקשר השמע פועל (running) בסרט', (await ctxState(page)) === 'running', await ctxState(page));
    const said = [];
    const v1 = await waitEv(T, voiceStart(LINES[0]), 90000);
    said.push(v1);
    // שאר השורות: קפיצה לשוט של כל שורה (seek; הקול של השוט הקודם נקטע)
    const fs0 = await filmState(page);
    const shotsWithLines = await page.evaluate(async () => {
      const d = await (await fetch('./data/opening/film.json')).json();
      return d.shots.map((s, i) => [i, (s.lines || []).map((l) => l.lineId)]).filter((x) => x[1].length);
    });
    for (const [i, ids] of shotsWithLines.slice(1)) {
      await page.evaluate((i) => window.__TC3D.emit('opening:seek', { i }), i);
      said.push(await waitEv(T, voiceStart(ids[0]), 90000));
    }
    const got = said.map((e) => (e ? e.payload.lineId : null));
    ok('הסרט: 5 שורות של מרדכי (voice-start, lineId לפי הסדר)', JSON.stringify(got) === JSON.stringify(LINES), got.join(', '));
    ok('הסרט: כל השורות מוקלטות (recorded)', said.every((e) => e && e.payload.recorded === true), said.map((e) => (e ? `${e.payload.lineId}:${e.payload.recorded}/${e.payload.duration}s` : '—')).join(' '));
    // אף שורה לא מתחילה כשקול קודם של הסרט עוד נשמע
    const evs = await T.pull();
    let open1 = 0, overlap = 0;
    const live = new Set();
    for (const e of evs) {
      if (e.type === 'audio:voice-start' && /^radio\./.test(e.payload.lineId || '')) { if (live.size) overlap++; live.add(e.payload.id); open1++; }
      if (e.type === 'audio:voice-end') live.delete(e.payload.id);
    }
    ok('הסרט: שורה לא מתחילה על הקודמת', overlap === 0 && open1 === 5, `${open1} שורות, ${overlap} חפיפות`);
    const a = await page.evaluate(() => window.__TC3D.state().audio);
    ok('הסרט: המוזיקה של הסרט (הרדיו נשמע, classic)', a.station === 'classic' && a.radio && a.radio.renders > 0 && a.level.music > -70, `${a.station} · renders=${a.radio && a.radio.renders} · ${a.level && a.level.music} dB`);
    ok('הסרט: בלי "לחץ להפעלת קול" (היה מחווה)', !(await filmState(page)).soundHint && fs0.audio === 'running');

    // אחרי הסרט: שיחת הטלפון של משימה 1
    await page.keyboard.press('Enter');
    const fe = await waitEv(T, (e) => e.type === 'mission:started' && e.payload.id === 'm01', 30000);
    ok('אחרי הסרט: משימה 1 מתחילה', !!fe);
    const calls = [];
    for (const id of ['m01.01', 'm01.02', 'm01.03']) calls.push(await waitEv(T, voiceStart(id), 60000));
    ok('משימה 1: שיחת הטלפון — m01.01–m01.03 מתנגנות מוקלטות', calls.every((e) => e && e.payload.recorded), calls.map((e) => (e ? `${e.payload.lineId}:${e.payload.recorded}` : '—')).join(' '));
    // הרדיו ברכב אחרי הסרט
    await page.evaluate(() => { const p = window.__TC3D.api('player').position(); const v = window.__TC3D.api('vehicles').nearest(p.x, p.z, 60); if (v) window.__TC3D.api('player').enter(v.id != null ? v.id : v); });
    await page.waitForFunction(() => window.__TC3D.api('player').mode() === 'drive', null, { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => window.__TC3D.api('audio').setStation('kol_turbo'));
    const radioOk = await page.waitForFunction(() => { const a = window.__TC3D.state().audio; return a.driving && a.radio.chunks > 0 && a.level.music > -60; }, null, { timeout: 40000, polling: 500 }).then(() => true, () => false);
    const a2 = await page.evaluate(() => window.__TC3D.state().audio);
    ok('אחרי הסרט: הרדיו מתנגן ברכב', radioOk, `${a2.station} · driving=${a2.driving} · chunks=${a2.radio.chunks} · ${a2.level.music} dB`);
    ok('כמו משתמש: בלי שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 2) בלי מחווה: הסרט מתחיל בלי לחיצה
  {
    const T = await open('?test&run&nosave');
    const { page, errors } = T;
    await page.evaluate(() => window.__TC3D.emit('opening:film', { slot: 'slot1' }));
    await page.waitForFunction(() => { window.__TC3D.emit('opening:query'); const e = window.__TC3D.events(30).reverse().find((x) => x.type === 'opening:status'); return e && e.payload.film.playing && e.payload.film.index >= 0; }, null, { timeout: 30000, polling: 200 });
    ok('בלי מחווה: הקשר השמע נפתח בסרט, מושהה', (await ctxState(page)) === 'suspended', await ctxState(page));
    const hint = await page.waitForFunction(() => { const e = document.querySelector('#hud .tco-sound.on'); return e && /לחץ להפעלת קול/.test(e.textContent); }, null, { timeout: 15000 }).then(() => true, () => false);
    ok('בלי מחווה: "לחץ להפעלת קול"', hint);
    const sub = await page.waitForFunction(() => { const e = document.querySelector('#hud .sub.on'); return e && /בוקר טוב/.test(e.textContent); }, null, { timeout: 60000, polling: 300 }).then(() => true, () => false);
    const early = (await T.pull()).filter((e) => e.type === 'audio:voice-start');
    ok('בלי מחווה: כתובית בינתיים, בלי קול', sub && early.length === 0, `voice-start=${early.length}`);
    await page.click('#hud .tco-sound');
    const v = await waitEv(T, voiceStart(LINES[0]), 20000);
    const fs = await filmState(page);
    ok('בלי מחווה: אחרי לחיצה — running, והשורה מתנגנת באותו שוט', !!v && v.payload.recorded && (await ctxState(page)) === 'running' && fs.index === 0, `${v ? v.payload.lineId : '—'} · שוט ${fs.shot}`);
    await page.waitForTimeout(1200);
    ok('בלי מחווה: ההודעה נעלמת', !(await page.$('#hud .tco-sound.on')));
    ok('בלי מחווה: בלי שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e.message);
}
await browser.close();
await server.close();
const fail = results.filter((r) => !r.pass);
console.log(`\nהקול של סרט הפתיחה: ${results.length - fail.length}/${results.length}${fail.length ? ' — נכשלו: ' + fail.map((f) => f.name).join(', ') : ''}`);
process.exit(fail.length ? 1 : 0);
