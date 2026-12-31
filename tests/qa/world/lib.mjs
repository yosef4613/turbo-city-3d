// ביקורת העולם (סבב 4, מכונה 61) — עזר משותף: משחק כמו שחקן, במקלדת אמיתית, בצעדים קבועים של 1/60.
// const g = await start({ query:'', view:[960,540] });  →  g.hold('KeyW', 120) · g.tap('KeyE') · g.step(60) · g.ev(fn, arg)
// g.shot('שם') · g.pos() · g.errors · await g.end()   הבנייה: TC3D_DIST או dist (לבנות לפני: npx vite build).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
export const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'world'));

export async function start({ query = '', view = [960, 540], quality = 'low', base = '?test&keys' } = {}) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve(DIST, 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: view[0], height: view[1] }, deviceScaleFactor: 1 });
  let page = null;
  const errors = [];
  const open = async (q = query) => {
    if (page) await page.close();
    page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + (e.stack || e.message)));
    const b = base === '?test&keys' && /(^|&)test=/.test(q || '') ? '?keys' : base; // query עם test=<שם> — בלי test כפול
    await page.goto(server.url + b + '&quality=' + quality + (q ? '&' + q.replace(/^[?&]/, '') : ''));
    await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
    g.page = page;
    return page;
  };
  const g = {
    page: null, errors, open, browser, server,
    ev: (fn, arg) => page.evaluate(fn, arg),
    step: (n = 1) => page.evaluate((k) => { const T = window.__TC3D; for (let i = 0; i < k; i += 10) T.stepOnly(Math.min(10, k - i)); }, n),
    async hold(codes, n = 60) { const c = [].concat(codes); for (const k of c) await page.keyboard.down(k); await g.step(n); for (const k of c) await page.keyboard.up(k); await g.step(1); },
    async tap(code, n = 2) { await page.keyboard.press(code); if (/^Digit/.test(code) && (await page.evaluate(() => window.__TC3D.state().ui.digitPicks))) { await g.step(1); await page.keyboard.press('KeyF'); } await g.step(n); }, // במסך עם מחירים מספר רק בוחר, ו-F קונה
    pos: () => page.evaluate(() => { const s = window.__TC3D.state(); return { player: s.player, veh: s.player && s.player.vehicle ? window.__TC3D.api('vehicles').get(s.player.vehicle) : null }; }),
    async shot(name) { const p = path.join(SHOTS, name + '.png'); await page.evaluate(() => window.__TC3D.render()); await page.screenshot({ path: p }); return p; },
    async end() { await browser.close(); await server.close(); },
  };
  await open(query);
  return g;
}
