#!/usr/bin/env node
// שגיאה אחת לא מכבה מערכת (core/systems.js · strike). ‏?failonce — שגיאה בודדת: המערכת נשארת. ‏?failkeep — שגיאה בכל צעד: עוברת לגיבוי. ‏?failrun — גיבוי מיידי.
// שימוש: TC3D_DIST=<בנייה> node tests/core/tolerate.mjs
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let pass = 0, fail = 0; const ok = (n, c, i = '') => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(240000);
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&failonce=missions,economy&failkeep=news,police&failrun=home');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  const r = await page.evaluate(async () => {
    const T = window.__TC3D, o = {}; T.stepOnly(45); await 0; o.mid = { ...T.statuses() }; T.stepOnly(90); await new Promise((q) => setTimeout(q, 200)); T.stepOnly(5); o.end = { ...T.statuses() };
    const M = T.api('missions'); M.start('m01', { force: true }); T.stepOnly(60); o.m = (M.active() || {}).id; o.money = T.api('economy').money(); return o;
  });
  ok('שגיאה אחת: המשימות והכלכלה ממשיכות', r.end.missions === 'ok' && r.end.economy === 'ok', JSON.stringify([r.end.missions, r.end.economy]));
  ok('ואפשר להתחיל משימה', r.m === 'm01' && Number.isFinite(r.money), String(r.m));
  ok('שגיאה בכל צעד: עוד לא גיבוי אחרי רבע שנייה, וכן אחרי שנייה', r.mid.police === 'ok' && r.end.police === 'fallback', r.mid.police + ' ← ' + r.end.police);
  ok('כשל מכוון (?failrun): גיבוי מיידי', r.mid.home === 'fallback' || r.end.home === 'fallback', r.mid.home);
} catch (e) { ok('הבדיקה רצה', false, String(e.message || e).slice(0, 300)); }
await browser.close(); server.close && server.close(); console.log(`${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
