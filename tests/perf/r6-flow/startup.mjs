#!/usr/bin/env node
// כלי (r6-flow): ה-45 שניות הראשונות של משחק רגיל (?diag&nosave&nomenu — כמו בשגרה של הבעלים, בלי קלט): אילו פריימים
// כבדים ב-JS (בלי הציור) ומתי, מי גרם לפריימים ארוכים (LoAF), ואירועים. node tests/perf/r6-flow/startup.mjs [--sec 30] · ‏TC3D_DIST
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const SEC = Number(argv.includes('--sec') ? argv[argv.indexOf('--sec') + 1] : 30);
const EXTRA = argv.includes('--q') ? '&rq=' + argv[argv.indexOf('--q') + 1] : '';
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(server.url + '?diag&nosave&nomenu' + EXTRA);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const t0 = Date.now();
await page.waitForTimeout(SEC * 1000);
await page.evaluate(() => window.dispatchEvent(new Event('beforeunload')));
const rep = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tc3d.diag.last') || 'null'); } catch { return null; } });
const text = (rep && rep.text) || '';
const lines = text.split('\n');
console.log(`משחק רגיל, ${SEC} שנ' מאז ready (${((Date.now() - t0) / 1000).toFixed(0)} שנ' בפועל)`);
for (const l of lines) if (/^(טעינה:|פריימים כבדים|פריימים ארוכים|  .*×|עבודה דחויה|קבצי נתונים)/.test(l)) console.log(l);
const ev = lines.slice(lines.indexOf('== אירועים ==') + 1, lines.indexOf('== שגיאות ואזהרות אחרונות בקונסול ==')).filter((l) => l && !/פריים של/.test(l));
console.log('אירועים:\n  ' + ev.slice(-14).join('\n  '));
if (errs.length) console.log('שגיאות:', errs.slice(0, 3).join(' | '));
await browser.close(); await server.close();
