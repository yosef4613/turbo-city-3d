#!/usr/bin/env node
// בית השכן (דגם 7): הפעולות (F) — פינג־פונג (רצף של החזרות, ופספוס שמסיים אותו), טיפוס על הקיר וירידה, ישיבה בסלון ובכורסת הביצה.
// שימוש: node tests/home/actions7.mjs   (הבנייה: TC3D_DIST או dist)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), errors = [], results = [];
const ok = (n, c, i = '') => { results.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(300000);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + '?test&nosave&nomenu&tod=12&rq=low'); await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
  const r = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home'), N = H.neighbor, A = () => N.acts(), F = () => { T.input.tap('action'); T.step(1); }, o = {}, at = (x, z, f) => { H.walkTo(x, z, 1.57, f); T.step(3); };
    N.enter(0); T.step(5);
    at(-4.1, -1.8, 'basement'); o.pongSpot = A().spot; F(); o.pongOn = A().on; let best = 0;
    for (let k = 0; k < 1500 && best < 6; k++) { T.step(1); const a = A(); best = Math.max(best, a.rally); if (a.dir > 0 && a.t > 0.92 && a.t < 1.05) { F(); } }
    o.rally = best; for (let k = 0; k < 400 && A().rally; k++) T.step(1); o.miss = A().rally === 0 && A().on === 'pong'; T.input.hold('up'); T.step(3); T.input.release('up'); T.step(2); o.pongOff = A().on;
    at(-4.9, -4.0, 'basement'); o.climbSpot = A().spot; F(); T.input.hold('up'); T.step(140); T.input.release('up'); o.climbY = A().y; F(); T.step(25); o.climbOff = A().on;
    at(-1.9, 5.1, 'basement'); o.sofa = A().spot; F(); o.sofaOn = A().on; T.step(30); T.input.hold('up'); T.step(3); T.input.release('up'); T.step(2); o.sofaOff = A().on;
    at(-3.9, 8.2, 'ground'); o.egg = A().spot; F(); o.eggOn = A().on; T.step(30); T.input.hold('up'); T.step(3); T.input.release('up'); T.step(2); o.eggOff = A().on; o.w = T.state().home.walker;
    return o;
  });
  ok('פינג־פונג: מתחילים, 6 החזרות, פספוס מאפס, קדימה מסיים', r.pongSpot === 'pong' && r.pongOn === 'pong' && r.rally >= 6 && r.miss && !r.pongOff, JSON.stringify(r));
  ok('קיר הטיפוס: עולים ויורדים', r.climbSpot === 'climb' && r.climbY > 1.1 && !r.climbOff);
  ok('יושבים בסלון וקמים', r.sofa === 'sit' && r.sofaOn === 'sit' && !r.sofaOff);
  ok('יושבים בכורסת הביצה וקמים', r.egg === 'sit' && r.eggOn === 'sit' && !r.eggOff);
  ok('בלי שגיאות קונסול', !errors.length, errors.slice(0, 2).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e && e.message); } finally { await browser.close(); server.close(); }
process.exit(results.every(Boolean) ? 0 : 1);
