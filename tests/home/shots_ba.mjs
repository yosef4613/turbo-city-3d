#!/usr/bin/env node
// צילומי לפני ואחרי של הבית מבפנים, מאותן נקודות: שתי בניות, זו מעל זו. אותה תנוחה של יוסף; כל בנייה עם המצלמה שלה.
// שימוש: node tests/home/shots_ba.mjs <בנייה לפני> <בנייה אחרי> <תיקיית פלט>
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const [, , A, B, OUT] = process.argv; fs.mkdirSync(OUT, { recursive: true });
// [שם, רמה, פעולה, איזו מהן, כיוון במעלות]
const P = [['1_mirror', 1, 'mirror', 0, 90], ['2_mirror_back', 1, 'mirror', 0, 270], ['3_bed', 1, 'sleep', 0, 90], ['4_fridge', 3, 'fridge', 0, 0], ['5_wardrobe', 7, 'wardrobe', 0, 180]];
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all([['a', A], ['b', B]].map(async ([k, D]) => {
  const server = await serve(path.resolve(D), 0), page = await browser.newPage({ viewport: { width: 960, height: 540 } }); page.setDefaultTimeout(300000);
  await page.goto(server.url + '?test&nosave&nomenu&quality=medium&tod=11'); await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
  for (const [n, lv, what, i, deg] of P) {
    await page.evaluate(([lv, what, i, deg]) => {
      const T = window.__TC3D, H = T.api('home'), R = T.api('render'); if (H.inside()) H.exit(); H.setLevels(lv, lv); T.step(2); const f = H.info(); T.api('player').teleport(f.door.x, f.door.z, 0); T.step(20); H.enter(); T.step(2);
      const a = H.interior().actions.filter((q) => q.k === what || q.act === what)[i]; H.walkTo(a.x, a.z, deg * Math.PI / 180, a.f); H.viewSettle(1.8); T.step(2); H.viewSettle(0.4); T.render();
    }, [lv, what, i, deg]);
    await page.screenshot({ path: path.join(OUT, `${n}_${k}.png`) });
  }
  server.close && server.close();
}));
await browser.close(); process.exit(0);
