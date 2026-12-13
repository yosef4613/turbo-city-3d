// מדידה מהירה (r3-buildings-gfx): משולשי השכבות של העיר (bld / bldFar …) ושכבת הפרטים ליד העיר העתיקה, המרכז והשכונה, ב-low.
// node tests/city/tris.mjs <dist>
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const dist = process.argv[2];
const server = await serve(dist, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(server.url + '?test&tod=12&q=low');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 180000 });
const out = await page.evaluate(async () => {
  const T = window.__TC3D, res = {};
  const d = T.state().city;
  res.layers = d && d.layers; res.tris = d && d.tris;
  for (const [id, x, z] of [['old', 1335, 1832], ['center', 1961, 1721], ['hood', 2110, 2290]]) {
    T.api('player').teleport(x, z, 0);
    for (let i = 0; i < 30; i++) { T.step(2); await new Promise((r) => setTimeout(r, 20)); }
    const dd = T.state().city;
    const info = null;
    res[id] = { detailTris: dd.detailTris, frameTris: info && info.triangles };
  }
  return res;
});
console.log(JSON.stringify(out));
await browser.close(); await server.close();
