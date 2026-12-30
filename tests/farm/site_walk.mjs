#!/usr/bin/env node
// הליכה בפתחים של החווה במקשים אמיתיים: מתבן, חנות, בית אריזה ושתי החממות (פנימה והחוצה), וקיר שעוצר.
// ‏node tests/farm/site_walk.mjs --dist <בנייה> [--shots <תיקייה>]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { farmH, farmL, farmW } from '../../src/shared/farm.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const server = await serve(path.resolve(arg('--dist', path.join(ROOT, 'dist'))), 0), shots = arg('--shots', '');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`${server.url}?test&nosave&nomenu&tod=10&q=low&rq=low`); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
await page.evaluate(() => { const T = window.__TC3D; T.api('player').exit(); T.step(90); }); console.log('מצב:', await page.evaluate(() => window.__TC3D.api('player').mode()));
// [שם, u, v, כיוון מקומי (0 צפון, π/2 מזרח), שניות, בדיקה (u, v) → עבר]
const E = Math.PI / 2, S = Math.PI, W = -Math.PI / 2;
const T = [
  ['מתבן — פנימה', -11, 54, W, 6, (u) => u < -19], ['מתבן — החוצה', -22, 54, E, 6, (u) => u > -14], ['מתבן — קיר עוצר', -11, 44, W, 6, (u) => u > -16.6],
  ['חנות — פנימה', 22, 33, 0, 5, (u, v) => v < 27 && v > 22.9], ['חנות — החוצה', 22, 25, S, 5, (u, v) => v > 30], ['חנות — קיר עוצר', 28, 34, 0, 6, (u, v) => v > 28.4],
  ['בית האריזה — פנימה', 12, 58, E, 7, (u) => u > 20], ['בית האריזה — החוצה', 24, 58, W, 7, (u) => u < 15], ['חממה מערבית — פנימה', 45, 50, E, 7, (u) => u > 53], ['חממות — מעבר ביניהן', 86, 50, E, 12, (u) => u > 104], ['חממה — קיר עוצר', 46, 40, E, 6, (u) => u < 49.6],
  ['מתבן — במדרגות לעליית הגג', -23.2, 57.95, W, 6, (u, v, y) => u < -28.5 && y > 3],
  ['שער — פנימה', 1, 8, S, 6, (u, v) => v > 18], ['גדר עוצרת', -20, 10, S, 5, (u, v) => v < 14.6],
];
const only = arg('--only', ''); let bad = 0;
for (const [i, [name, u, v, h, sec, ok]] of T.filter((t) => t[0].includes(only)).entries()) {
  const [x, z] = farmW(u, v);
  await page.evaluate(({ x, z, h }) => { const T = window.__TC3D; T.input.clear(); T.api('player').teleport(x, z, h); T.stepOnly(30); T.api('player').teleport(x, z, h); T.stepOnly(5); }, { x, z, h: farmH(h) });
  const p = await page.evaluate((n) => { const T = window.__TC3D; T.input.hold('up'); for (let i = 0; i < n; i += 15) T.stepOnly(15); T.input.clear(); T.step(2); const p = T.api('player').position(); return { x: p.x, up: p.y - T.api('world').heightAt(p.x, p.z), z: p.z }; }, Math.round(sec * 100));
  const q = farmL(p.x, p.z), y = ok(q[0], q[1], p.up); if (!y) bad++;
  console.log(y ? 'עבר' : 'נכשל', name, [...q, p.up].map((n) => n.toFixed(1)).join(', ')); if (shots) { await page.evaluate(() => window.__TC3D.step(1)); await page.screenshot({ path: path.join(shots, `walk_${i}.jpg`), type: 'jpeg', quality: 78, timeout: 120000 }).catch(() => {}); }
}
await browser.close(); server.close && server.close(); process.exit(bad ? 1 : 0);
