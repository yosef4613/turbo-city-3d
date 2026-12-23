#!/usr/bin/env node
// כלי (r6-flow): הטעינה הראשונית במשחק רגיל (?diag&nosave&nomenu, בלי ?test) — זמן עד שאפשר לנהוג, התקדמות הפס
// (נדגם כל 100 מ"ש: האם זז באופן רציף), ומה קורה ב-10 השניות שאחרי שמסך הטעינה נעלם: תוכניות שיידר, גאומטריות
// וטקסטורות חדשות, ופריימים ארוכים (CPU של המשחק, לפי loop.stats). נטען פעמיים — בפעם השנייה הפס לפי הזמנים
// האמיתיים של הפעם הראשונה (storage 'loadprof'). node tests/perf/r6-flow/load.mjs [--q low] · ‏TC3D_DIST · ‏TC3D_GPU=1
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const Q = argv.includes('--q') ? argv[argv.indexOf('--q') + 1] : 'low';
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const gpuArgs = process.env.TC3D_GPU
  ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
  : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args: gpuArgs });
const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
for (let run = 1; run <= 2; run++) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  const t0 = Date.now();
  await page.goto(server.url + `?diag&nosave&nomenu&rq=${Q}`);
  // דגימת הפס עד ready
  const bar = [];
  while (true) {
    const s = await page.evaluate(() => { const i = document.querySelector('#loading .ld-bar > i'); return [document.body.dataset.state || '', i ? 100 * (Number((/scaleX\(([\d.]+)/.exec(i.style.transform) || [])[1]) || 0) : 0, (document.querySelector('#loading .ld-msg') || {}).textContent || '']; });
    bar.push([Date.now() - t0, s[1], s[2]]);
    if (s[0] === 'ready' || s[0] === 'error' || Date.now() - t0 > 300000) break;
    await page.waitForTimeout(100);
  }
  const readyMs = Date.now() - t0;
  // 10 שניות של משחק אחרי שהמסך נעלם, ואז הדוח של ?diag (נשמר ב-localStorage באירוע beforeunload)
  await page.waitForTimeout(10000);
  await page.evaluate(() => window.dispatchEvent(new Event('beforeunload')));
  const rep = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tc3d.diag.last') || 'null'); } catch { return null; } });
  // התקדמות: קפיצה מרבית בפס בין שתי דגימות, וזמן מרבי שהפס עמד במקום
  let maxJump = 0, maxStall = 0, lastChange = 0, lastV = 0;
  for (const [t, v] of bar) { if (v !== lastV) { maxJump = Math.max(maxJump, v - lastV); maxStall = Math.max(maxStall, t - lastChange); lastChange = t; lastV = v; } }
  console.log(`\nריצה ${run}: מוכן אחרי ${(readyMs / 1000).toFixed(1)} שנ' · ${bar.length} דגימות · קפיצה מרבית בפס ${maxJump.toFixed(0)}% · הפס עמד לכל היותר ${(maxStall / 1000).toFixed(1)} שנ'`);
  console.log('  הפס:', bar.filter((_, i) => i % Math.max(1, Math.floor(bar.length / 14)) === 0).map(([t, v]) => `${(t / 1000).toFixed(1)}s:${v.toFixed(0)}%`).join(' '));
  if (rep && rep.text) for (const l of rep.text.split('\n').filter((l) => /^טעינה|^זרימה|^עבודה דחויה|^ציור|^פיצול/.test(l))) console.log('  ' + l);
  if (errs.length) console.log('  שגיאות:', errs.slice(0, 4).join(' | '));
  await page.close();
}
await browser.close(); await server.close();
