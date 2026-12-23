#!/usr/bin/env node
// משולשים וקריאות בתחנות של השער (r4-gfx-buildings), בלי נסיעה: 4 כיוונים בכל תחנה, שתי בנייות זו מול זו. ~חצי דקה.
// node tests/city/bld_tris.mjs <dist לפני> <dist אחרי>
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const run = async (d) => {
  const srv = await serve(d, 0), page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  await page.goto(srv.url + '?test&rq=low&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  const r = await page.evaluate(() => {
    const T = window.__TC3D, W = T.api('world'), R = T.api('render'), out = {};
    for (const id of ['city_square', 'old_town_market', 'river_bridge_suspension', 'port_containers', 'hospital', 'promenade']) {
      const p = W.poi(id), n = T.api('city').nearestRoad(p.x, p.z, 400) || p;
      T.api('player').teleport(n.x, n.z, n.heading || 0); T.step(20);
      let t = 0, c = 0;
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + 0.3, y = (W.heightAt(n.x, n.z) || 0) + 3;
        R.setCameraOverride({ x: n.x, y, z: n.z, lx: n.x + Math.cos(a) * 50, ly: y + 3, lz: n.z + Math.sin(a) * 50, fov: 65 });
        T.step(2); for (let i = 0; i < 2; i++) { T.render(); const s = R.stats(); if (s.triangles > t) t = s.triangles; if (s.calls > c) c = s.calls; }
      }
      out[id] = [t, c];
    }
    return out;
  });
  await page.close(); await srv.close(); return r;
};
const [a, b] = await Promise.all([run(process.argv[2]), run(process.argv[3])]);
for (const k in a) console.log(k.padEnd(26), `משולשים ${(a[k][0] / 1e3).toFixed(0)}k → ${(b[k][0] / 1e3).toFixed(0)}k (${((b[k][0] / a[k][0] - 1) * 100).toFixed(1)}%) · קריאות ${a[k][1]} → ${b[k][1]}`);
await browser.close();
