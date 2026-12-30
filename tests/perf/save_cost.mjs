#!/usr/bin/env node
// כמה עולה שמירה, ומי בה (r8-smooth): אוסף save() לכל מערכת, JSON, קריאת הקודמת וכתיבה. localStorage אמיתי, מעבד מואט.
//   node tests/perf/save_cost.mjs [--cpu 4] [--n 12] [--load קובץ שמירה]   (TC3D_DIST)
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const server = await serve(process.env.TC3D_DIST || 'dist', 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const SV = arg('--load', null);
await page.addInitScript(({ sv }) => { if (sv) localStorage.setItem('tc3d.save.auto', sv); }, { sv: SV ? fs.readFileSync(SV, 'utf8') : null });
await page.goto(server.url + `?test&persist&nomenu${SV ? '' : '&nosave'}&rq=low&tod=12&seed=3`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(arg('--cpu', 4)) });
const r = await page.evaluate((n) => {
  const T = window.__TC3D, SP = Storage.prototype, S0 = SP.setItem, G0 = SP.getItem, PJ = JSON.parse, JS = JSON.stringify;
  const all = [], rows = [];
  let c; const w = (o, k, f, key) => { o[k] = function (...a) { const t = performance.now(); const v = f.apply(this, a); c[key] += performance.now() - t; return v; }; };
  T.step(60);
  w(SP, 'setItem', S0, 'write'); w(SP, 'getItem', G0, 'read'); w(JSON, 'parse', PJ, 'parse'); w(JSON, 'stringify', JS, 'json');
  for (let i = 0; i < n; i++) { T.step(30); c = { write: 0, read: 0, parse: 0, json: 0 }; const t = performance.now(); T.save('auto'); c.all = performance.now() - t; rows.push(c); all.push(c.all); }
  SP.setItem = S0; SP.getItem = G0; JSON.parse = PJ; JSON.stringify = JS;
  const raw = localStorage.getItem('tc3d.save.auto'), d = JSON.parse(raw);
  const med = (k) => rows.map((q) => q[k]).sort((a, b) => a - b)[rows.length >> 1];
  return { bytes: raw.length, first: +all[0].toFixed(1), max: +Math.max(...all.slice(1)).toFixed(1), med: Object.fromEntries(['all', 'json', 'parse', 'read', 'write'].map((k) => [k, +med(k).toFixed(2)])), big: Object.entries(d.systems).map(([k, v]) => [k, JSON.stringify(v).length]).sort((a, b) => b[1] - a[1]).slice(0, 8) };
}, Number(arg('--n', 12)));
console.log(JSON.stringify(r));
await browser.close(); await server.close();
