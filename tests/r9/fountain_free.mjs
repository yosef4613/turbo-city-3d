#!/usr/bin/env node
// אחרי m50: הלוח נשאר ליד האגם ומנגנים חופשי. לפני m50 — אין לוח. בשבת — הלוח נח. TC3D_DIST=<בנייה> node tests/r9/fountain_free.mjs
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const server = await serve(process.env.TC3D_DIST || 'dist', 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), page = await b.newPage({ viewport: { width: 160, height: 90 } }); page.setDefaultTimeout(100000); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} — ${i}`); }, errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(server.url + '?test&rstill&nosave&flow&q=low&tod=21'); await page.waitForFunction(() => document.body.dataset.state === 'ready');
const r = await page.evaluate(() => { const T = window.__TC3D, K = T.api('city').skytower().keys(), P = T.api('player'), M = T.api('missions'), I = T.input, o = {}, D = K.DESK; if (P.vehicle()) P.exit(true); const go = () => { P.teleport(D.sx, D.sz, D.h); T.stepOnly(40); }, press = () => { I.tap('action'); T.stepOnly(8); }; T.api('core').setTime(21, 1); go(); press(); o.before = !!K.state();
  M.setFlag('fountain_keys', true); go(); press(); o.start = !!K.state(); I.hold('left'); T.stepOnly(30); I.release('left'); T.stepOnly(200); o.hits = K.state() && K.state().down ? 1 : 0; I.tap('use'); T.stepOnly(30); o.stop = !K.state(); o.ctl = P.controlEnabled(); T.stepOnly(60);
  T.setTime(11, 7, true); go(); press(); o.day = T.state ? T.state().day : 0; o.shabbat = !!K.state(); return o; });
ok('לפני המשימה אין לוח', !r.before); ok('F — מתחילים לנגן', r.start); ok('E — מסיימים, והשליטה חוזרת', r.stop && r.ctl); ok('בשבת לא מנגנים', !r.shabbat, 'יום ' + r.day); ok('בלי שגיאות', !errs.length, errs.join('|'));
await b.close(); server.close && server.close(); process.exit(bad ? 1 : 0);
