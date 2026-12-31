#!/usr/bin/env node
// כמה עצמים three עובר עליהם בכל פריים (projectObject + updateMatrixWorld), לפי ענף בסצנה — בנייה מול בנייה, בכיכר.
//   node tests/perf/scene_count.mjs <לפני> <אחרי>
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const out = [];
for (const d of process.argv.slice(2, 4)) {
  const s = await serve(d, 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } });
  await p.goto(s.url + '?test&realidle&nosave&nomenu&rq=low&tod=12&seed=7'); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
  out.push(await p.evaluate(() => { const T = __TC3D; T.api('player').teleport(1961, 1720.6, 6.224); T.step(60); const o = { all: 0, walk: 0, auto: 0, vis: {}, mat: {} };
    const go = (x, name, on) => { o.all++; const v = on && x.visible; if (on) { o.walk++; o.vis[name] = (o.vis[name] || 0) + 1; } if (x.matrixAutoUpdate) { o.auto++; o.mat[name] = (o.mat[name] || 0) + 1; } for (const c of x.children) go(c, name, v); };
    for (const c of T.api('render').scene().children) { if (c.name === 'city') { for (const q of c.children) go(q, 'city/' + (q.name || q.type).replace(/[-\d]+$/, ''), c.visible); } else go(c, (c.name || c.type).replace(/[-\d]+$/, ''), true); } return o; }));
  await b.close(); await s.close();
}
const [a, c] = out; console.log('עצמים', a.all, '→', c.all, '· נסרקים לציור', a.walk, '→', c.walk, '· עם matrixAutoUpdate', a.auto, '→', c.auto);
for (const k of ['vis', 'mat']) { console.log(k === 'vis' ? 'נסרקים לציור:' : 'matrixAutoUpdate:'); for (const n of [...new Set([...Object.keys(a[k]), ...Object.keys(c[k])])].sort((x, y) => (c[k][y] || 0) - (a[k][y] || 0) - (c[k][x] || 0) + (a[k][x] || 0)).slice(0, 14)) if (c[k][n] !== a[k][n]) console.log(`  ${String((c[k][n] || 0) - (a[k][n] || 0)).padStart(5)}  ${n} (${c[k][n] || 0})`); }
