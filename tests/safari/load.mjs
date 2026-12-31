#!/usr/bin/env node
// זמן הטעינה עד "מוכן" והזיכרון, עם הפארק ובלעדיו (?safari=0): node tests/safari/load.mjs [--rounds=2]. לבד על המכונה.
import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs'; import { ROOT, arg } from './lib.mjs';
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0), out = { with: [], without: [] };
for (let i = 0; i < Number(arg('rounds', 2)); i++) for (const k of i % 2 ? ['without', 'with'] : ['with', 'without']) {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } }), t = Date.now();
  await p.goto(`${server.url}?test&nosave&nomenu&tod=10&q=low&rq=low&${k === 'without' ? 'safari=0' : ''}`); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 180000 });
  const s = (Date.now() - t) / 1000, m = await p.evaluate(() => { const i = __TC3D.api('render').renderer().info; return { mb: Math.round(performance.memory.usedJSHeapSize / 1e6), programs: i.programs.length, tex: i.memory.textures, geo: i.memory.geometries }; }); out[k].push({ s: +s.toFixed(1), ...m }); console.log(k, JSON.stringify(out[k].at(-1))); await b.close();
}
const avg = (a) => a.reduce((x, y) => x + y.s, 0) / a.length; console.log(`הפארק מוסיף לטעינה ${(avg(out.with) - avg(out.without)).toFixed(1)} שניות`); await server.close(); process.exit(0);
