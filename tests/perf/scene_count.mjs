#!/usr/bin/env node
// מה three עושה בפריים אחד, בנייה מול בנייה: עצמים שנסרקים (projectObject), מטריצות שמתעדכנות, בדיקות חיתוך, קריאות ומעברי ציור — ולפי ענף בסצנה.
//   node tests/perf/scene_count.mjs <לפני> <אחרי> [square|farm|promenade]     (לבנות עם --minify false)
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const spot = process.argv[4] || 'square';
const run = async (d) => {
  const s = await serve(d, 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } });
  await p.goto(s.url + '?test&realidle&nosave&nomenu&rq=low&tod=12&seed=7'); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
  const r = await p.evaluate((spot) => {
    const T = __TC3D, R = T.api('render'), sc = R.scene(), ren = R.renderer(); let at = { square: [1961, 1720.6, 6.224], farm: [1880.2, 93, 3.07] }[spot]; if (!at) { const w = T.api('world').poi('promenade'), n = T.api('city').nearestRoad(w.x, w.z, 400) || w; at = [n.x, n.z, n.heading || 0]; }
    T.api('player').teleport(...at); T.step(90);
    const br = new Map(), N = {}; const walk = (o, n) => { br.set(o, n); for (const c of o.children) walk(c, n); };
    for (const c of sc.children) { const nm = (x) => (x.name || x.type).replace(/[-\d]+$/, ''); if (c.name === 'city' || c.name === 'world') { br.set(c, c.name); for (const q of c.children) walk(q, c.name + '/' + nm(q)); } else walk(c, nm(c)); }
    // visible — כמה פעמים נקרא: projectObject ומפת הצל קוראים אותו פעם לכל עצם שהם מגיעים אליו
    const add = (k, o) => { const n = br.get(o) || '?'; const q = (N[k] ||= {}); q[n] = (q[n] || 0) + 1; q._ = (q._ || 0) + 1; }; let on = false;
    for (const o of br.keys()) { let v = o.visible; Object.defineProperty(o, 'visible', { configurable: true, get() { if (on) add('visible', o); return v; }, set(x) { v = x; } });
      const um = o.updateMatrix, uw = o.updateMatrixWorld; o.updateMatrix = function () { if (on) add('updateMatrix', o); return um.call(this); }; o.updateMatrixWorld = function (f) { if (on) add('updateMatrixWorld', o); return uw.call(this, f); };
      if (o.isMesh || o.isPoints || o.isLine) { const b0 = o.onBeforeRender; o.onBeforeRender = function (...a) { if (on) add('ציור', o); return b0.apply(this, a); }; } }
    const F = Object.getPrototypeOf(ren).constructor; void F; let passes = 0; const r0 = ren.render; ren.render = function (...a) { if (on) passes++; return r0.apply(this, a); };
    on = true; for (let i = 0; i < 10; i++) T.step(1); on = false; return { N, passes, calls: R.stats().calls, all: br.size };
  }, spot);
  await b.close(); await s.close(); return r;
};
const [a, c] = await Promise.all([run(process.argv[2]), run(process.argv[3])]);
console.log(spot, '· עצמים', a.all, '→', c.all, '· render בפריים', a.passes / 10, '→', c.passes / 10, '· קריאות', a.calls, '→', c.calls);
for (const k of ['visible', 'updateMatrixWorld', 'updateMatrix', 'ציור']) { const A = a.N[k] || {}, C = c.N[k] || {}; console.log(`${k}: ${(A._ || 0) / 10} → ${(C._ || 0) / 10} בפריים`); for (const n of [...new Set([...Object.keys(A), ...Object.keys(C)])].filter((n) => n !== '_').map((n) => [(C[n] || 0) - (A[n] || 0), n]).sort((x, y) => Math.abs(y[0]) - Math.abs(x[0])).slice(0, 12)) if (n[0]) console.log(`  ${(n[0] / 10).toFixed(1).padStart(7)}  ${n[1]} (${(C[n[1]] || 0) / 10})`); }
const M = c.N.updateMatrix; console.log('מי מחשב מטריצה (אחרי):', Object.entries(M).filter(([k]) => k !== '_').sort((x, y) => y[1] - x[1]).slice(0, 24).map(([k, v]) => `${k} ${v / 10}`).join(' · '));
