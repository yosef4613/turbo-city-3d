// ביקורת: הרצף ?test=police (עבירה → ★5 → בריחה → מעצר) על כמה זרעים, ובכל גרסה בנויה — האם מ-★5 באמת אפשר לברוח.
// שימוש: node tests/qa/world/police_seq.mjs 1,2,3 <dist> [<dist>…]
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const [seeds, ...dists] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
for (const sd of seeds.split(',')) for (const d of dists) {
  const s = await serve(d, 0), t0 = Date.now();
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  await p.goto(s.url + '?test=police&tod=22&seed=' + sd);
  await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  const r = await p.evaluate(() => {
    const T = window.__TC3D; let q, n = 0; const lv = []; let near = 0;
    for (let i = 0; i < 1200; i++) { T.stepOnly(30); q = T.state().police; const P = T.api('player').position(); if (q.list.some((u) => u.role !== 'leave' && Math.hypot(u.x - P.x, u.z - P.z) < 15)) near += 0.5; if (!lv.length || lv.at(-1)[1] !== q.wanted) lv.push([Math.round(q.scenario.t), q.wanted, Math.round(P.x), Math.round(P.z), Math.round(P.speed * 3.6)]); if (['calm2', 'bust', 'done'].includes(q.scenario.phase)) break; }
    return { lv, near, esc: q.scenario.escaped, rel: q.counts.relocated, ph: q.scenario.phase };
  });
  console.log(d.split('/').pop(), 'זרע', sd, r.esc ? 'ברח' : 'לא ברח', JSON.stringify(r), ((Date.now() - t0) / 1000).toFixed(0) + 's');
  await p.close(); await s.close();
}
await b.close();
