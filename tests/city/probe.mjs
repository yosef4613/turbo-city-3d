#!/usr/bin/env node
// בדיקה מהירה: עלייה, זמני הבנייה והציור, מצב city ושגיאות (בלי צילום).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || /city/.test(m.text())) errs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
const t0 = Date.now();
await page.goto(`${server.url}?test&tod=${process.argv[2] || 12}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
console.log('ready', Date.now() - t0, 'ms');
const r = await page.evaluate(() => {
  const T = window.__TC3D;
  const t1 = performance.now(); T.render(); const t2 = performance.now(); T.render(); const t3 = performance.now();
  return { statuses: T.statuses(), errors: T.errors(), city: T.state().city, r1: Math.round(t2 - t1), r2: Math.round(t3 - t2), stats: T.api('render').stats() };
});
console.log(JSON.stringify(r, null, 1));
console.log(errs.slice(0, 20).join('\n'));
if (process.argv[3]) {
  const t5 = Date.now();
  await page.screenshot({ path: process.argv[3], timeout: 300000 });
  console.log('shot', Date.now() - t5, 'ms');
}
await browser.close();
await server.close();
