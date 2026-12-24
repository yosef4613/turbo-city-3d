#!/usr/bin/env node
// קובץ של מבנה שנתקע ברשת (לא שגיאה — פשוט לא מגיע): השליטה והמסך חוזרים אחרי התקרה (rooms/index.js · NET_MS),
// וכשהרשת חוזרת הכניסה הבאה עובדת. צריך dist בנוי (או TC3D_DIST).
//   node tests/city/rooms_stall.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let fails = 0;
const ok = (name, cond, info = '') => { if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  const errs = [], held = [];
  let hold = true;
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route(/room-museum-/, (r) => { if (hold) held.push(r); else r.continue(); });
  await page.goto(`${server.url}?test&nosave&nomenu&quality=low&tod=12`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  const st = () => page.evaluate(() => { const T = window.__TC3D; T.step(30); return { room: T.api('city').rooms().state(), ctl: T.api('player').controlEnabled(), veil: !!document.querySelector('[data-rooms-veil]') }; });
  const t0 = Date.now(), sec = () => (Date.now() - t0) / 1000;
  await page.evaluate(() => { window.__TC3D.api('city').rooms().enter('museum', { force: true }); });
  await page.waitForTimeout(1500);
  const a = await st();
  ok('הקובץ נתקע: הכניסה מחכה מאחורי ההחשכה', held.length === 1 && a.room === 'entering' && !a.ctl && a.veil, JSON.stringify(a));
  let b = a;
  while (sec() < 45 && (b.room !== 'out' || b.veil)) { await page.waitForTimeout(500); b = await st(); }
  ok('השליטה והמסך חוזרים לבד', b.room === 'out' && b.ctl && !b.veil, `${sec().toFixed(1)} שנ׳ ${JSON.stringify(b)}`);
  hold = false;
  for (const r of held) await r.continue().catch(() => {});
  await page.waitForTimeout(1500);
  const c = await page.evaluate(async () => { const R = window.__TC3D.api('city').rooms(); return [await R.enter('museum', { force: true }), R.state()]; });
  ok('הרשת חזרה: הכניסה הבאה עובדת', c[0] === true && c[1] === 'in', JSON.stringify(c));
  ok('בלי שגיאות', !errs.length, errs.slice(0, 3).join(' | '));
} finally { await browser.close(); await server.close(); }
console.log(fails ? `${fails} נכשלו` : 'הכול עבר');
process.exit(fails ? 1 : 0);
