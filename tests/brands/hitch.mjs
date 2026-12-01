#!/usr/bin/env node
// מדידת תקיעות בעלייה (סבב 4, המותגים): הלולאה האמיתית (בלי ?test), 45 שנ' מרגע שהמשחק מוכן —
// מספר הפריימים מעל 250 מ"ש, הארוך ביותר, והממוצע. השוואה: TC3D_DIST=<dist אחר> (למשל main).
// שימוש: node tests/brands/hitch.mjs [שניות=45] [נסיעה: drive]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SEC = Number(process.argv[2]) || 45;
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  const F = (window.__hitch = { t: [], last: 0 });
  const tick = (now) => { if (F.last) F.t.push(now - F.last); F.last = now; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
await page.goto(server.url);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
await page.evaluate(() => { window.__hitch.t.length = 0; });
await page.waitForTimeout(SEC * 1000);
const r = await page.evaluate(() => {
  const t = window.__hitch.t.slice();
  const s = t.slice().sort((a, b) => a - b);
  return { frames: t.length, over250: t.filter((x) => x > 250).length, over100: t.filter((x) => x > 100).length, max: Math.round(s[s.length - 1] || 0), p50: Math.round(s[Math.floor(s.length / 2)] || 0), p95: Math.round(s[Math.floor(s.length * 0.95)] || 0) };
});
console.log(JSON.stringify({ dist: process.env.TC3D_DIST || 'dist', sec: SEC, ...r, errors: errs.slice(0, 5) }));
await browser.close();
process.exit(0);
