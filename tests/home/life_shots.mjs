#!/usr/bin/env node
// צילומי הבית החי (home/life): מטבח, שולחן, נרות, אורחים, סידור הבית, בריכה וגינה. לכל שלב — אחרי צעדים מדומים.
// שימוש: node tests/home/life_shots.mjs <בנייה> <תיקיית פלט> [איכות=low] [שם,שם…]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { SHOTS } from './life_steps.mjs';
const [, , D, OUT, Q = 'low', only = ''] = process.argv; fs.mkdirSync(OUT, { recursive: true });
const L = SHOTS.filter((s) => !only || only.split(',').some((o) => s[0].startsWith(o)));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const server = await serve(path.resolve(D), 0), page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(300000);
page.on('pageerror', (e) => console.log('שגיאה:', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | '))); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 300)); });
await page.goto(server.url + `?test&nosave&nomenu&quality=${Q}&tod=11`); await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
for (const [name, fn, arg] of L) {
  const r = await page.evaluate(`(${fn})(window.__TC3D, ${JSON.stringify(arg ?? null)})`);
  await page.waitForTimeout(250); await page.evaluate(() => window.__TC3D.render());
  await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 80 }); console.log(name, JSON.stringify(r));
}
await browser.close(); process.exit(0);
