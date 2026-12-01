#!/usr/bin/env node
// כלי עזר לפיתוח (לא חלק מהבדיקה): פותח ?test=audio ומודד משימות ארוכות ב-thread הראשי (longtask) ואת הקצב של הטיימרים.
// שימוש: node tests/audio/probe.mjs [שניות=15] [query]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const secs = +(process.argv[2] || 15), query = process.argv[3] || '?test=audio&fast';
const server = await serve(path.join(ROOT, 'dist'), 0);
const GL = process.argv.includes('nogl') ? ['--disable-gpu', '--disable-webgl'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args: [...GL, '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console.' + m.type() + ':', m.text()); });
await page.goto(server.url + query);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 60000 });
await page.evaluate(() => {
  window.__lt = []; window.__gaps = []; let last = performance.now();
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
  setInterval(() => { const n = performance.now(); window.__gaps.push(Math.round(n - last)); last = n; }, 50);
});
if (!process.argv.includes('noclick')) await page.mouse.click(640, 360);
await page.waitForTimeout(secs * 1000);
const r = await page.evaluate(() => {
  const g = window.__gaps.slice().sort((a, b) => a - b);
  return { longtasks: window.__lt.slice(0, 40), ltTotal: window.__lt.reduce((s, x) => s + x[1], 0), gapsP50: g[g.length >> 1], gapsP95: g[Math.floor(g.length * 0.95)], gapsMax: g[g.length - 1], n: g.length, audio: window.__TC3D.state().audio };
});
console.log(JSON.stringify(r, null, 1));
await browser.close();
await server.close();
