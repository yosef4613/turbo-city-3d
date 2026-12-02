// צילומי סרט הפתיחה (r7-ux): שוט לפי אינדקס, והשניות הראשונות אחרי הסרט. צילומים ל-OUT (ברירת מחדל /tmp/r7).
// שימוש: TC3D_DIST=dist node tests/opening/film_shots.mjs [1,3,9]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = process.env.OUT || '/tmp/r7';
const want = (process.argv[2] || '1,3,9').split(',').map(Number);
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.goto(server.url + '?test&run&nosave');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 120000 });
await page.waitForFunction(() => { window.__TC3D.emit('opening:query'); return window.__TC3D.events(4).some((e) => e.type === 'opening:status'); }, null, { timeout: 60000, polling: 400 });
await page.evaluate(() => window.__TC3D.emit('opening:film', { slot: 'slot1' }));
await page.waitForTimeout(3000);
for (const i of want) {
  await page.evaluate((i) => window.__TC3D.emit('opening:seek', { i }), i);
  await page.waitForTimeout(+process.env.HOLD || 2500);
  await page.screenshot({ path: `${OUT}/film_${i}.png` });
  console.log('shot', i, await page.evaluate(() => window.__TC3D.api('core').time && JSON.stringify(window.__TC3D.api('core').time())));
}
await page.evaluate(() => window.__TC3D.emit('opening:skip'));
for (const t of [600, 1600, 3500, 6000]) {
  await page.waitForTimeout(t === 600 ? 600 : t === 1600 ? 1000 : t === 3500 ? 1900 : 2500);
  await page.screenshot({ path: `${OUT}/after_${t}.png` });
}
console.log('after', await page.evaluate(() => JSON.stringify({ t: window.__TC3D.api('core').time(), cam: window.__TC3D.api('player').cameraMode() })));
await browser.close(); await server.close();
