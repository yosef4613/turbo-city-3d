// עזר לבדיקות החווה: בנייה (רשות), דפדפן, ומקשים אמיתיים (page.keyboard) עם צעדים ידניים.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const arg = (n, d = null) => { const a = process.argv.find((q) => q.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : process.argv.includes('--' + n) ? true : d; };
export const results = [];
export const ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); return !!cond; };
// מסך הקנייה הגדול: מצב המסך, בחירה בעכבר (לחיצה = בחירה, ואז כפתור הקנייה), ובחירה במקלדת בלבד (חצים בשורות, לסירוגין ימינה ושמאלה)
export const shop = (page) => page.evaluate(() => __TC3D.state().ui.shop);
export async function clickShop(page, step, name) {
  await page.waitForTimeout(150);
  const card = page.locator('.sh-card').filter({ has: page.locator('.nm').getByText(name, { exact: true }) });
  await card.scrollIntoViewIfNeeded(); if (((await shop(page)) || {}).cur !== name) await card.click();
  await page.locator('.sh-buy').click(); await step(page, 3); await page.waitForTimeout(120);
}
export async function keyShop(page, key, name) {
  const cur = async () => ((await shop(page)) || {}).cur;
  for (let i = 0; i < 12; i++) await key(page, 'ArrowUp');
  for (let row = 0; row < 14; row++) for (let i = 0; i < 6; i++) {
    if ((await cur()) === name) { await key(page, 'Enter'); await page.waitForTimeout(120); return true; }
    await key(page, i === 5 ? 'ArrowDown' : row & 1 ? 'ArrowLeft' : 'ArrowRight');
  }
  return false;
}
export async function start({ query = '', viewport = { width: 960, height: 540 } } = {}) {
  if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) process.exit(1); }
  const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (q) => {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 }); page.setDefaultTimeout(12000);
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(server.url + q);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
    await page.evaluate(async () => {
      const T = window.__TC3D, A = (i) => T.api(i);
      A('traffic').setDensity(0); if (A('police').setEnabled) A('police').setEnabled(false);
      const m = window.__F = { A, T };
      // הפריסה (shared/farm.js) — אותה נוסחה
      const a = 0.0718, c = Math.cos(a), s = Math.sin(a);
      m.W = (u, v) => [1880 + u * c + v * s, 93.6 - u * s + v * c];
      m.st = (n) => T.engine.loop.step(n, false); // צעדים בלי ציור — מהיר
      m.go = (u, v, h = 0) => { const [x, z] = m.W(u, v); A('player').teleport(x, z, h - a); m.st(20); };
      m.out = () => { if (A('player').mode() !== 'foot') { A('player').exit(); for (let i = 0; i < 40 && A('player').mode() !== 'foot'; i++) m.st(10); m.st(60); } };
      m.out();
      m.pl = (id) => A('farm').plot(id);
    });
    return page;
  };
  const page = await open('?test&keys&nosave&nomenu&' + query);
  const step = (p, n) => p.evaluate((k) => { __F.st(k); }, n);
  // לחיצה אמיתית: מקש למטה, צעדים, למעלה, צעד
  const key = async (p, code, n = 2) => { await p.keyboard.down(code); await step(p, n); await p.keyboard.up(code); await step(p, 2); };
  return { server, browser, page, open, step, key, errors, async end() { await browser.close(); await server.close(); const bad = results.filter((r) => !r).length; console.log(bad ? `נכשלו ${bad} מתוך ${results.length}` : `הכול עבר (${results.length})`); process.exit(bad ? 1 : 0); } };
}
