#!/usr/bin/env node
// בדיקה של ?gpuprobe (r6-gpu) ב-SwiftShader: הבדיקה רצה עד הסוף, הדוח נוצר, אין שגיאות, והכול חוזר למצב הקודם.
// node tests/perf/gpu/probe_check.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await page.goto(server.url + '?test&run&nosave&gpuprobe&probesec=0.3&probesettle=0.2&probestart=1&probespots=s3&rweak=1&rsoft=0' + (process.argv.includes('--high') ? '&rq=high' : ''));
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
let res = null;
const t0 = Date.now();
while (Date.now() - t0 < 600000) {
  res = await page.evaluate(() => window.__TC3D.state().render.gpuProbe);
  if (res && res.report) break;
  await page.waitForTimeout(1000);
}
const after = await page.evaluate(() => { const T = window.__TC3D; const s = T.state().render; return { calls: s.calls, pr: s.pixelRatio, overlay: !!document.querySelector('.tc-gpuprobe'), visibleSky: T.api('render').scene().getObjectByName('tc-sky').visible }; });
let fails = 0;
const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
ok('הבדיקה הסתיימה ויש דוח', !!(res && res.report), JSON.stringify(res && !res.report ? res : {}).slice(0, 200));
ok('כל הגרסאות נמדדו', res && res.results && res.results[0] && res.results[0].rows.length === (process.argv.includes('--high') ? 26 : 24), String(res && res.results && res.results[0] && res.results[0].rows.length));
ok('הכול חזר: השמיים גלויים, מציירים', after.visibleSky && after.calls > 0, JSON.stringify(after));
ok('שכבת הדוח על המסך', after.overlay);
ok('אין שגיאות בקונסול', errs.length === 0, errs.slice(0, 3).join(' | '));
if (res && res.report) console.log('\n' + res.report);
await browser.close(); await server.close();
process.exit(fails ? 1 : 0);
