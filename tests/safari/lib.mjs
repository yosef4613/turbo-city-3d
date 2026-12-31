// עזר לבדיקות הספארי: דפדפן, צעדים ידניים, ומקשים אמיתיים (page.keyboard). מסגרת מקומית: u מזרחה, v דרומה (shared/safari.js)
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const arg = (n, d = null) => { const a = process.argv.find((q) => q.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : process.argv.includes('--' + n) ? true : d; };
process.on('unhandledRejection', (e) => { console.log('✗ הבדיקה נעצרה — ' + String(e && e.message).slice(0, 700)); process.exit(1); }); process.on('uncaughtException', (e) => { console.log('✗ הבדיקה נעצרה — ' + String(e && e.message).slice(0, 700)); process.exit(1); });
const results = []; export const ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info !== '' ? ' — ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''}`); return !!cond; };
export async function start({ query = '', viewport = { width: 960, height: 540 } } = {}) {
  const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), errors = [];
  const page = await browser.newPage({ viewport }); page.setDefaultTimeout(60000); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning' && /ספארי/.test(m.text())) console.log('⚠ ' + m.text()); }); page.on('pageerror', (e) => errors.push('pageerror: ' + (e.stack || e.message)));
  await page.goto(`${server.url}?test&keys&nosave&nomenu&tod=10&q=${arg('q', 'low')}&rq=${arg('q', 'low')}&${query}`); await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  await page.evaluate(() => {
    const T = window.__TC3D, A = (i) => T.api(i); A('traffic').setDensity(0); if (A('police').setEnabled) A('police').setEnabled(false);
    const m = window.__S = { T, A, W: (u, v) => [3880 + u, 2600 + v], st: (n) => T.engine.loop.step(n, false), draw: (n = 1) => { for (let i = 0; i < n; i++) T.step(1); }, sf: () => A('safari'), status: () => A('safari').status(), prompt: () => { const e = [...document.querySelectorAll('[class*=prompt]')].find((q) => q.offsetParent && q.textContent.trim() && +getComputedStyle(q).opacity > 0.3); return e ? e.textContent.trim() : ''; } };
    m.pos = () => { const p = A('player').position(); return { u: p.x - 3880, v: p.z - 2600, y: p.y, x: p.x, z: p.z, mode: A('player').mode(), vid: A('player').vehicle && A('player').vehicle() }; };
    m.out = () => { if (A('player').mode() !== 'foot') { A('player').exit(); for (let i = 0; i < 40 && A('player').mode() !== 'foot'; i++) m.st(10); m.st(60); } };
    m.go = (u, v, h = 0, n = 20) => { const [x, z] = m.W(u, v); A('player').teleport(x, z, h); m.st(n); };
    T.input.setVirtual = (a, on) => (on ? T.input.hold(a) : T.input.release(a));
    m.did = (type) => T.events(4000).filter((e) => (e.type || e[0]) === type).length;
  });
  const step = (n) => page.evaluate((k) => { __S.st(k); }, n), key = async (code, n = 2) => { await page.keyboard.down(code); await step(n); await page.keyboard.up(code); await step(2); };
  return { server, browser, page, step, key, errors, E: (f, a) => page.evaluate(f, a), async end() { ok('בלי שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | ').slice(0, 600)); await browser.close(); await server.close(); const bad = results.filter((r) => !r).length; console.log(bad ? `נכשלו ${bad} מתוך ${results.length}` : `הכול עבר (${results.length})`); process.exit(bad ? 1 : 0); } };
}
