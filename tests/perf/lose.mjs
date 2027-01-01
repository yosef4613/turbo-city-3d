#!/usr/bin/env node
// כלי: אובדן הקשר WebGL בכפייה (WEBGL_lose_context) ושחזור — צילום לפני/אחרי, סטטוסים, שגיאות.
// node tests/perf/lose.mjs [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = process.argv[2] || null;
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const logs = [];
page.on('console', (m) => logs.push(m.type() + ': ' + m.text().slice(0, 300)));
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto(server.url + '?test&rstill&tod=12&rq=medium');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
const view = () => page.evaluate(() => {
  const T = window.__TC3D; const R = T.api('render'); const W = T.api('world');
  const p = W.poi('city_square');
  R.setCameraOverride({ x: p.x, y: W.heightAt(p.x, p.z) + 20, z: p.z + 150, lx: p.x, ly: 10, lz: p.z, fov: 60 });
  T.step(2);
  return { keep: R.keepStats ? R.keepStats() : null, st: T.statuses(), stats: R.stats(), mem: { ...R.renderer().info.memory }, lost: T.state().render.lost };
});
console.log('before', JSON.stringify(await view()));
if (OUT) await page.screenshot({ path: path.join(OUT, 'lose_before.png') });
await page.evaluate(() => { window.__ext = window.__TC3D.api('render').renderer().getContext().getExtension('WEBGL_lose_context'); window.__ext.loseContext(); });
await page.waitForTimeout(300);
console.log('lost', JSON.stringify(await page.evaluate(() => { window.__TC3D.step(5); return { st: window.__TC3D.statuses(), lost: window.__TC3D.state().render.lost }; })));
await page.evaluate(() => window.__ext.restoreContext());
await page.waitForFunction(() => !window.__TC3D.state().render.lost, null, { timeout: 60000 }).catch(() => {}); await page.waitForTimeout(1500);
const after = await view();
console.log('after', JSON.stringify(after));
await page.evaluate(() => window.__TC3D.step(30));
await page.waitForTimeout(300);
if (OUT) await page.screenshot({ path: path.join(OUT, 'lose_after.png') });
console.log(logs.filter((l) => !/GPU stall|GL Driver/.test(l)).slice(-30).join('\n'));
await browser.close(); await server.close();
