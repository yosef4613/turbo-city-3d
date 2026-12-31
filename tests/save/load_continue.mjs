#!/usr/bin/env node
// "המשך" במסך הטעינה (ui/loading.js · offer): רק עם שמירה, עם שם המקום; בחירה נכנסת ישר למשחק, ביטול ובלי בחירה — התפריט, כמו תמיד.
// TC3D_DIST=<dist> node tests/save/load_continue.mjs [--shot תיקייה]
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0), sh = process.argv.indexOf('--shot');
const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), ctx = await br.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => { const P = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {}; });
let bad = 0, n = 0; const ok = (c, m, x = '') => { n++; if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (x ? ' — ' + x : '')); };
const menuOn = () => !!document.querySelector('.menu.on .ttl-menu, .menu.on.tco-live'), play = () => document.body.dataset.state === 'ready' && !document.querySelector('.menu.on');
const open = async () => { const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(server.url); p.errs = errs; return p; };
const ready = (p) => p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
{ const p = await open(); await ready(p); ok(!(await p.$('.ld-go')), 'בלי שמירה: אין כפתור'); await p.waitForFunction(menuOn, null, { timeout: 30000 });
  await p.evaluate((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, await seed()); await p.evaluate(() => { window.addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true); }); await p.close({ runBeforeUnload: false }); }
async function seed() { // שמירה אמיתית: משחק במצב בדיקה עם אחסון אמיתי, במקום ידוע
  const c = await br.newContext({ viewport: { width: 320, height: 180 } }), p = await c.newPage(); await p.goto(server.url + '?test&persist&nomenu'); await ready(p);
  const r = await p.evaluate(() => { const T = window.__TC3D, w = T.api('world').poi('lighthouse') || T.api('world').pois()[0], q = T.api('city').nearestRoad(w.x, w.z, 400) || w; T.api('player').teleport(q.x, q.z, 0); T.step(1); T.api('core').save('auto'); const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/save/.test(k)) o[k] = localStorage.getItem(k); } o['tc3d.save.slot1'] = o['tc3d.save.auto']; o['tc3d.opening.slots'] = JSON.stringify({ active: 'slot1', slot1: { chapter: 1, chapterTitle: '', place: 'המגדלור', playSec: 60, at: Date.now() } }); window.__at = [q.x, q.z]; return o; });
  at = await p.evaluate(() => window.__at); await c.close(); return r; }
var at;
{ const p = await open(), b = await p.waitForSelector('.ld-cont', { timeout: 60000 }); ok(/המגדלור/.test(await b.textContent()), 'עם שמירה: הכפתור עם שם המקום', await b.textContent());
  if (sh > 0) await p.screenshot({ path: path.join(process.argv[sh + 1], 'ld_offer.png') });
  await b.click(); ok(/ממשיך כשהטעינה מסתיימת/.test(await b.textContent()) && (await b.getAttribute('aria-pressed')) === 'true' && (await p.isVisible('.ld-cancel')), 'הבחירה מסומנת, ויש ביטול');
  if (sh > 0) await p.screenshot({ path: path.join(process.argv[sh + 1], 'ld_picked.png') });
  await ready(p); const got = await p.waitForFunction(play, null, { timeout: 20000 }).then(() => true, () => false); await p.waitForTimeout(1500);
  ok(got && !(await p.evaluate(menuOn)), 'בחרו "המשך": ישר למשחק, בלי תפריט'); if (sh > 0) await p.screenshot({ path: path.join(process.argv[sh + 1], 'ld_game.png') });
  ok(!p.errs.length, 'בלי שגיאות', p.errs.slice(0, 2).join(' · ')); await p.close(); }
{ const p = await open(); await p.click('.ld-cont', { timeout: 60000 }); await p.click('.ld-cancel'); ok(/המגדלור/.test(await p.textContent('.ld-cont')) && !(await p.isVisible('.ld-cancel')), 'ביטול מחזיר את הכפתור'); await ready(p); ok(await p.waitForFunction(menuOn, null, { timeout: 30000 }).then(() => true, () => false), 'אחרי ביטול: התפריט, כמו תמיד'); await p.close(); }
{ const p = await open(); await ready(p); ok(await p.waitForFunction(menuOn, null, { timeout: 30000 }).then(() => true, () => false), 'בלי בחירה: התפריט, כמו תמיד'); await p.close(); }
await br.close(); await server.close(); console.log(bad ? `נכשלו ${bad} מתוך ${n}` : `הכול עבר (${n})`); process.exit(bad ? 1 : 0);
