// עזר לבדיקות נקודתיות של סיפור: פותח את המשחק (?test) ומריץ קטע בתוך הדף. שימוש: const h = await open(dist, '&flow'); await h.ev(fn, arg); await h.close()
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
export async function open(dist, params = '', size = { width: 192, height: 108 }, before = null) {
  const server = await serve(path.resolve(dist), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  if (before) await before(page); // page.route וכדומה, לפני הטעינה
  await page.goto(server.url + '?test&rstill&nosave' + params);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  return { page, errors, ev: (fn, a) => page.evaluate(fn, a), async close() { await browser.close(); await server.close?.(); } };
}
