#!/usr/bin/env node
// האם הזיכרון גדל עם הזמן? (r8-fast) סיבוב קבוע בין אותם מקומות, שוב ושוב, ובסוף כל סיבוב — איסוף זבל מלא וגודל הערימה.
// node tests/perf/heap_time.mjs <בנייה> [סיבובים=6] [דקות משחק בכל מקום=1]   — ציור מבוטל. הסיבוב הראשון טוען אזורים; השאר מראים אם יש דליפה
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const [dist, N = '6', MIN = '1'] = process.argv.slice(2), s = await serve(dist, 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype; window.__ND = 0; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const f = P[k]; P[k] = function (...x) { if (!window.__ND) return f.apply(this, x); }; } });
await p.goto(s.url + '?test&realidle&nosave&nomenu&rq=low&tod=12&seed=7'); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const c = await p.context().newCDPSession(p), out = [];
const heap = async () => { await c.send('HeapProfiler.collectGarbage'); await c.send('HeapProfiler.collectGarbage'); return (await c.send('Runtime.getHeapUsage')).usedSize / 1048576; };
out.push(await heap());
for (let r = 0; r < +N; r++) {
  await p.evaluate(async (MIN) => { const T = window.__TC3D; window.__ND = 1; for (const id of ['port_gate', 'city_square', 'airport_terminal', 'promenade']) { const q = T.api('world').poi(id), n = T.api('city').nearestRoad(q.x, q.z, 400) || q; T.api('player').teleport(n.x, n.z, n.heading || 0); for (let i = 0; i < MIN * 60 * 10; i++) { T.stepOnly(6); if (i % 20 === 0) await new Promise((f) => setTimeout(f, 0)); } } }, +MIN);
  out.push(await heap());
}
console.log(`${dist.split('/').pop()} · מ"ב אחרי הטעינה ואחרי כל סיבוב (${4 * +MIN} דקות משחק): ${out.map((v) => v.toFixed(0)).join(' · ')}`); await b.close(); await s.close();
