// כלים לבדיקות של חדרי הבריחה: דפדפן, כניסה לרכבת, צילום.
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const opt = (k, d) => { const a = process.argv.find((q) => q.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : process.argv.includes('--' + k) ? true : d; };
export async function launch({ q = 'low', tod = 12, params = '', w = opt('shots') ? 1366 : 960, h = opt('shots') ? 768 : 600 } = {}) {
  const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(240000); const errors = []; page.on('pageerror', (e) => { errors.push(e.message); console.log('  [pageerror]', (e.stack || e.message).slice(0, 700)); }); page.on('console', (m) => { const t = m.text(); if (m.type() === 'error') errors.push(t); if (m.type() === 'error' || /חדרים|חדרי בריחה|\[rooms\]|hader/.test(t)) console.log('  [' + m.type() + ']', t.slice(0, 600)); });
  await page.goto(server.url + `?test&keys&nomenu&rstill&quality=${q}&rq=low&tod=${tod}${params}`); await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 240000 });
  if (opt('time')) { const f = page.evaluate.bind(page); let sum = 0, k = 0; page.evaluate = async (...a) => { const t = Date.now(); try { return await f(...a); } finally { sum += Date.now() - t; k++; } }; process.on('exit', () => console.log('  evaluate', k, sum, 'ms')); }
  const T = {
    page, errors, async close() { await browser.close(); if (server.close) server.close(); },
    ev: (f, a) => page.evaluate(f, a),
    /** n צעדי משחק (60 בשנייה) ופריים */
    step: (n = 30) => page.evaluate(async (n) => { const T = window.__TC3D; for (let i = 0; i < n; i += 30) { T.stepOnly(Math.min(30, n - i)); if (i + 30 >= n) T.render(); await new Promise((r) => setTimeout(r, 0)); } }, n),
    async enter(run) { return page.evaluate(async (run) => { const T = window.__TC3D, RM = T.api('city').rooms(), m = RM.mem('express'); if (run) m.run = run; return (await RM.enter('express', { force: true })) || RM.err(); }, run || null); },
    snap: async (f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); await page.screenshot({ path: f, type: 'jpeg', quality: 82 }); },
  };
  return T;
}
