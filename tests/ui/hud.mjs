#!/usr/bin/env node
// בדיקת התצוגה הקבועה (r7-hud): הארנק (כסף עם מונה רץ וסכום צף, דרגה ו-XP, נכסים והרחבה), הכוכבים, מד המהירות,
// ההנחיה והמיני־מפה — ב-?test=ui (1920×1080), ועם economy בגיבוי. מצלם ל-TC3D_SHOTS (או <tmp>/tc3d_shots/hud).
// שימוש: node tests/ui/hud.mjs [--no-build]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'hud'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  return { page, errors };
}
const txt = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent : null; }, sel);

try {
  const { page, errors } = await open('?test=ui&seed=5&tod=12');
  const s0 = await page.evaluate(() => {
    const T = window.__TC3D;
    T.step(2);
    const E = T.api('economy');
    E.add(5000, 'test');
    E.buyBusiness('icecream');
    E.buyBusiness('cafe');
    T.input.hold('up');
    T.step(90);
    return { money: E.money(), career: E.career(), ui: T.state().ui };
  });
  ok('economy.career() — דרגה, שם, XP והתקדמות', s0.career && s0.career.rank === 1 && typeof s0.career.name === 'string' && s0.career.next > 0, JSON.stringify(s0.career));
  ok('הארנק מציג את הכסף (אחרי המונה הרץ)', (await txt(page, '.wallet .amt')) === new Intl.NumberFormat('he-IL').format(s0.money), await txt(page, '.wallet .amt'));
  ok('הנכסים: 2 נכסים והכנסה לשעה', /2 נכסים/.test(await txt(page, '.w-assets .as-n')) && /₪\d+/.test(await txt(page, '.w-assets .as-rate')), (await txt(page, '.w-assets')) || '');
  ok('snapshot של ה-HUD: נכסים והכנסה', s0.ui.assets === 2 && s0.ui.perHour > 0, JSON.stringify({ a: s0.ui.assets, p: s0.ui.perHour }));

  // סכום צף ומונה רץ (הסכום הצף נוצר מיד באירוע — לפני הצעד)
  const f1 = await page.evaluate(() => {
    const T = window.__TC3D;
    T.api('economy').add(500, 'test');
    const fl = [...document.querySelectorAll('.w-float')].map((e) => e.className + '|' + e.textContent);
    const up = document.querySelector('.wallet .amt').classList.contains('up');
    T.api('economy').spend(200, 'test');
    const fl2 = [...document.querySelectorAll('.w-float')].map((e) => e.className + '|' + e.textContent);
    return { fl, up, fl2 };
  });
  ok('+₪ צף בירוק, והמספר נצבע בעלייה', f1.fl.some((s) => /up/.test(s) && /\+₪500/.test(s)) && f1.up, JSON.stringify(f1.fl));
  ok('−₪ צף באדום בירידה', f1.fl2.some((s) => /down/.test(s) && /₪200/.test(s)), JSON.stringify(f1.fl2));

  // הכנסה מעסק — הבזק עדין עם שם העסק, בלי הודעה בתור
  const inc = await page.evaluate(() => {
    const T = window.__TC3D;
    const n0 = T.state().ui.toastsShown;
    T.emit('money:changed', { money: T.api('economy').money() + 80, delta: 80, reason: 'business:cafe' });
    T.emit('business:income', { id: 'cafe', amount: 80 });
    const f = [...document.querySelectorAll('.w-float.income')].map((e) => e.textContent);
    return { f, coin: document.querySelector('.wallet .coin').classList.contains('spin'), toasts: T.state().ui.toastsShown - n0 };
  });
  ok('הכנסה מעסק: הבזק במטבע וסכום זהב עם שם העסק, בלי הודעה', inc.f.some((s) => /₪80/.test(s) && /קפה/.test(s)) && inc.coin && inc.toasts === 0, JSON.stringify(inc));

  // XP ועליית דרגה
  const xp = await page.evaluate(() => {
    const T = window.__TC3D;
    T.emit('job:completed', { job: 'taxi', pay: 3400 });
    T.step(8);
    const c = T.api('economy').career();
    return { c, ui: T.state().ui, name: document.querySelector('.rk-name').textContent, banner: document.querySelector('.banner').className, bt: document.querySelector('.banner .t') && document.querySelector('.banner .t').textContent };
  });
  ok('job:completed → XP ודרגה 2 בארנק', xp.c.rank === 2 && xp.ui.rank === 2 && xp.name === xp.c.name, JSON.stringify({ c: xp.c, n: xp.name }));
  ok('עליית דרגה → כרזה חגיגית', /rank/.test(xp.banner) && xp.bt === xp.c.name, xp.banner + ' ' + xp.bt);
  await page.screenshot({ path: path.join(SHOTS, 'hud_rankup.png') });

  // כוכבים
  const st = await page.evaluate(() => {
    const T = window.__TC3D;
    T.emit('police:wanted', { level: 3, prev: 0 });
    T.emit('police:search', { x: 2000, z: 2000, radius: 80 });
    return { on: document.querySelectorAll('.wanted .star.on').length, idle: document.querySelector('.wanted').classList.contains('idle'), search: document.querySelector('.wanted').classList.contains('search') };
  });
  ok('כוכבים: 3 דולקים, מצב חיפוש', st.on === 3 && !st.idle && st.search, JSON.stringify(st));

  // מד המהירות, ההנחיה עם מרחק, המיני־מפה
  const g = await page.evaluate(() => {
    const T = window.__TC3D;
    const p = T.api('world').poi('garage_turbo');
    T.emit('mission:step', { id: 'm01', index: 2, stepId: 'm01.s3', objective: 'סע למוסך של זאב', target: { x: p.x, z: p.z, poi: 'garage_turbo', radius: 20 } });
    T.step(12);
    return { speed: Number(document.querySelector('.speedo .speed').textContent), gear: document.querySelector('.speedo .gear').textContent, od: document.querySelector('.objective .od').textContent, ot: document.querySelector('.objective .ot').textContent, bezel: !!document.querySelector('.minimap .bezel') };
  });
  ok('מד המהירות: מהירות והילוך', g.speed > 5 && /^[1-9NR]$/.test(g.gear), JSON.stringify(g));
  ok('ההנחיה: טקסט ומרחק ליעד', g.ot === 'סע למוסך של זאב' && /(מ'|ק"מ)/.test(g.od), JSON.stringify({ ot: g.ot, od: g.od }));
  ok('המיני־מפה: מסגרת', g.bezel);
  await page.screenshot({ path: path.join(SHOTS, 'hud_drive.png') });

  // הטלפון פתוח → הארנק מורחב עם רשימת העסקים; נסגר → חוזר
  const ph = await page.evaluate(() => {
    const T = window.__TC3D;
    T.api('ui').openPhone();
    T.step(3);
    const a = { open: document.querySelector('.wallet').classList.contains('open'), rows: document.querySelectorAll('.w-list .wl-row').length };
    T.api('ui').closePhone();
    T.step(3);
    a.closed = !document.querySelector('.wallet').classList.contains('open');
    return a;
  });
  ok('טלפון פתוח → הרחבת הנכסים (2 שורות); נסגר → מקופל', ph.open && ph.rows === 2 && ph.closed, JSON.stringify(ph));

  // ביצועים: ה-HUD לא נוגע ב-DOM בכל פריים כשאין שינוי
  const dom = await page.evaluate(() => {
    const T = window.__TC3D;
    T.input.release && T.input.release('up');
    T.step(30);
    let n = 0;
    // ההודעות הקופצות יושבות באותו אזור ומתחלפות לפי תור — הן לא הארנק
    const mo = new MutationObserver((l) => { n += l.filter((q) => !(q.target.nodeType === 1 ? q.target : q.target.parentElement)?.closest('.toasts')).length; });
    mo.observe(document.querySelector('.hud-tr'), { subtree: true, childList: true, characterData: true, attributes: true });
    T.step(30);
    return new Promise((r) => setTimeout(() => { mo.disconnect(); r(n); }, 0));
  });
  ok('הארנק בלי שינויי DOM כשאין שינוי (30 פריימים)', dom === 0, 'שינויים: ' + dom);
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();

  // economy בגיבוי — הארנק עובד (career בגיבוי)
  {
    const { page: p2, errors: e2 } = await open('?test=ui&fallback=economy&seed=5');
    const r = await p2.evaluate(() => { const T = window.__TC3D; T.step(2); T.api('economy').add(250, 'test'); T.step(40); return { st: T.state().systems.economy, amt: document.querySelector('.wallet .amt').textContent, m: T.api('economy').money() }; });
    ok('economy בגיבוי: הארנק מציג את הכסף', r.st === 'fallback' && r.amt === new Intl.NumberFormat('he-IL').format(r.m), JSON.stringify(r));
    ok('אין שגיאות בקונסול (גיבוי)', e2.length === 0, e2.slice(0, 3).join(' | '));
    await p2.close();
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
