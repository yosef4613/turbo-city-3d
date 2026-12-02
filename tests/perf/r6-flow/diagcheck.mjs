#!/usr/bin/env node
// בדיקה (r6-flow): דוח ?diag במשחק רגיל — נסיעה במקלדת, F9 מעתיק (והודעה "הדוח הועתק"), והדוח כולל: חשמל, "איפה",
// "מתחילת הריצה" עם אחוזונים, החלונות הגרועים, זרימה בנהיגה. node tests/perf/r6-flow/diagcheck.mjs [--sec 25] · ‏TC3D_DIST
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const SEC = Number(argv.includes('--sec') ? argv[argv.indexOf('--sec') + 1] : 25);
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 480, height: 270 }, permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
await page.goto(server.url + '?diag&nosave&nomenu&rq=low');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
await page.click('canvas', { position: { x: 240, y: 200 } }).catch(() => {});
await page.keyboard.down('ArrowUp');
await page.waitForTimeout(SEC * 1000);
await page.keyboard.up('ArrowUp');
await page.keyboard.press('F9');
await page.waitForTimeout(400);
const flash = await page.evaluate(() => { const t = document.getElementById('tc-diag-flash'); return t && t.style.display !== 'none' ? t.textContent : null; });
const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
const rep = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tc3d.diag.last') || 'null'); } catch { return null; } });
const text = clip || (rep && rep.text) || '';
let ok = 0, bad = 0;
const t = (c, name) => { if (c) { ok++; console.log('✓', name); } else { bad++; console.log('✗', name); } };
t(flash === 'הדוח הועתק', `F9 → הודעה (${flash})`);
t(clip.length > 500, `F9 העתיק את הדוח ללוח (${clip.length} תווים)`);
for (const [re, name] of [[/^חשמל: /m, 'חשמל'], [/^== מתחילת הריצה ==/m, 'מתחילת הריצה'], [/p95 [\d.]+ · p99/, 'אחוזונים'], [/% מהזמן/, 'אחוז הזמן מעל 33'], [/^איפה: x \d+, z \d+/m, 'איפה (מיקום)'], [/^זרימה/m, 'זרימה'], [/^קבצי נתונים/m, 'קבצי נתונים'], [/^GPU \(הערכה/m, 'הערכת GPU'], [/^דוח אבחון — .* · קובץ game-/m, 'גרסה/קובץ']]) t(re.test(text), name);
t(!errs.length, 'בלי שגיאות קונסול' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
console.log('\n' + text.split('\n').filter((l) => /^(דוח אבחון|חשמל|== מתחילת|  [123]\. |[0-9.]+ דק׳|איפה|זרימה|קבצי|עבודה|טעינה|פריימים ארוכים|  .*×)/.test(l)).join('\n'));
const evs = text.split('\n').filter((l) => /פריים של/.test(l)).slice(-3);
if (evs.length) console.log('קפיצות:\n' + evs.join('\n'));
console.log(`\n${ok}/${ok + bad} עברו`);
await browser.close(); await server.close();
process.exit(bad ? 1 : 0);
