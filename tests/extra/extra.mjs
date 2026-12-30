#!/usr/bin/env node
// בדיקה של "החלק שלי": עולה בלי שגיאות, המסך בעיר עומד במקום, שורה חדשה מגיעה לטלפון, ונשמרת.
//   node tests/extra/extra.mjs            (אחרי npm run build)      צילומים: TC3D_SHOTS או תיקיית הזמניים
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'extra')); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  const a = await page.evaluate(() => { const T = window.__TC3D; return { st: T.state().extra, status: T.status ? T.status('extra') : null }; });
  ok('המערכת עלתה', !!a.st && a.st.n >= 1, JSON.stringify(a));
  ok('המסך עומד בעיר', !!(a.st && a.st.screen), JSON.stringify(a.st && a.st.screen));
  const s = a.st.screen;
  await page.evaluate((s) => {
    const T = window.__TC3D, W = T.api('world'), p = W.poi('garage_turbo'), h = p.heading, f = [Math.sin(h), -Math.cos(h)];
    T.api('extra').add('שורה מהבדיקה', 'כך נראית שורה חדשה על המסך ובטלפון');
    if (T.api('player').vehicle()) { T.api('player').exit(); T.step(90); }
    T.api('player').teleport(s.x + f[0] * 9, s.z + f[1] * 9, h + Math.PI); T.step(60);
    T.api('render').setCameraOverride({ x: s.x + f[0] * 9 + 2, y: s.y + 2.4, z: s.z + f[1] * 9, lx: s.x, ly: s.y + 2.4, lz: s.z, fov: 60 }); T.step(20); T.render();
  }, s);
  await page.screenshot({ path: path.join(OUT, 'screen.png') });
  await page.evaluate(() => { const T = window.__TC3D; T.api('ui').openPhone('extra'); T.step(30); T.render(); });
  await page.waitForTimeout(400);
  const txt = await page.evaluate(() => document.body.innerText);
  ok('השורה החדשה בטלפון', txt.includes('שורה מהבדיקה'));
  await page.screenshot({ path: path.join(OUT, 'phone.png') });
  ok('בלי שגיאות', !errors.length, errors.join(' | '));
} finally { await browser.close(); await server.close(); }
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר · צילומים: ' + OUT); process.exit(bad ? 1 : 0);
