import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const server = await serve(process.env.TC3D_DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
await page.goto(server.url + `?test&tod=12&rq=low`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
await page.evaluate(() => {
  const T = window.__TC3D; const W = T.api('world'); const C = T.api('city');
  const p = W.poi('city_square');
  const n = C.nearestRoad(p.x + 60, p.z + 60, 400) || { x: p.x, z: p.z, heading: 0 };
  T.api('player').teleport(n.x, n.z, n.heading || 0);
  T.step(120); T.input.hold('up'); for (let i = 0; i < 600; i++) T.step(1);
});
const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
await cdp.send('Profiler.start');
await page.evaluate(() => { const T = window.__TC3D; for (let i = 0; i < 600; i++) { T.step(1); if (i % 240 === 210) { T.input.hold('left'); T.step(20); T.input.release('left'); } } });
const { profile } = await cdp.send('Profiler.stop');
const cnt = new Map();
for (const id of profile.samples) cnt.set(id, (cnt.get(id) || 0) + 1);
const agg = new Map();
for (const n of profile.nodes) {
  const f = n.callFrame.functionName;
  if (!/heightCalc|seaPoly|coastDist|riverInto|islandPoly|^fbm$|polyDistOutside|smoothstep|hAt|heightAt/.test(f)) continue;
  const k = f + (n.deoptReason ? ' [deopt: ' + n.deoptReason + ']' : '');
  agg.set(k, (agg.get(k) || 0) + (cnt.get(n.id) || 0));
}
for (const [k, v] of [...agg].sort((a, b) => b[1] - a[1])) console.log(v, k);
await browser.close(); await server.close();
