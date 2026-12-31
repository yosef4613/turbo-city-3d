#!/usr/bin/env node
// החושך לפי רובע (city/grid.js): צילומים ומדידה. node tests/r9/grid.mjs [--q low] [--out dir] [--perf]
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, has = (k) => process.argv.includes('--' + k);
const q = opt('q', 'low'), out = opt('out', '/tmp/grid'); fs.mkdirSync(out, { recursive: true });
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }); page.setDefaultTimeout(400000);
page.on('console', (m) => { if (m.type() === 'error' || /shader/i.test(m.text())) console.log('[' + m.type() + ']', m.text().slice(0, 600)); }); page.on('pageerror', (e) => console.log('[err]', e.message));
await page.goto(server.url + `?test&nosave&nomenu&rstill&quality=${q}&rq=${q}&tod=22`);
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error');
await page.addStyleTag({ content: '.tcui{display:none!important}' });
const V = { center: [1700, 2150, 95, 2050, 1500, 60, 62], street: [2010, 1760, 3.2, 1950, 1600, 14, 62], north: [2050, 900, 160, 2050, 1700, 0, 60], old: [1390, 2060, 45, 1330, 1800, 5, 60], hills: [3378, 640, 95, 2300, 1700, 0, 55] };
const only = opt('view', ''), list = Object.entries(V).filter(([k]) => !only || only.split(',').includes(k));
const T = async (fn, a) => page.evaluate(fn, a);
for (const [name, v] of list) {
  await T(([x, , , , z0]) => { const p = window.__TC3D.api('player'); void z0; p.teleport(x, 0 + arguments[0]?.[1] || 0, 0); }, v).catch(() => {});
  await T((v) => { const G = window.__TC3D; G.api('player').teleport(v[0], v[1], 0); G.stepOnly(4); G.api('player').cameraCut({ x: v[0], y: v[2] + (G.api('world').heightAt(v[0], v[1]) || 0), z: v[1], lx: v[3], ly: v[5], lz: v[4], fov: v[6], duration: 1e6, then: 'hold' }); for (let i = 0; i < 6; i++) { G.stepOnly(6); G.render(); } }, v);
  if (has('perf')) { // לסירוגין באותו עמוד: עם רשת תקינה, כבוי, חצי — הפרש זוגי, בלי רעש בין הרצות
    console.log(name, q, JSON.stringify(await T(() => { const G = window.__TC3D, R = G.api('city').grid(), r = G.api('render').renderer(), gl = r.getContext(), px = new Uint8Array(4), S = { on: [], off: [], half: [] }, one = () => { const t = performance.now(); G.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; }; const calls = {};
      for (let i = 0; i < 40; i++) for (const k of i % 2 ? ['on', 'off', 'half'] : ['half', 'off', 'on']) { if (k === 'on') R.reset(); else R.all(k === 'off' ? 0 : 0.45); S[k].push(one()); calls[k] = r.info.render.calls; } R.reset();
      const o = {}; for (const k in S) { S[k].sort((a, b) => a - b); o[k] = +(S[k].slice(4, 24).reduce((a, b) => a + b, 0) / 20).toFixed(1); } return { ms: o, calls }; }))); continue; }
  for (const [tag, p] of [['on', null], ['off', 0], ['half', 0.45]]) {
    await T((p) => { const G = window.__TC3D, R = G.api('city').grid && G.api('city').grid(); if (R) { if (p === null) R.reset(); else R.all(p); } G.stepOnly(2); G.render(); G.render(); }, p);
    await page.screenshot({ path: path.join(out, `${name}_${tag}_${q}.jpg`), type: 'jpeg', quality: 80 });
  }
}
console.log('programs', await T(() => window.__TC3D.api('render').renderer().info.programs.length)); await browser.close(); server.close && server.close();
