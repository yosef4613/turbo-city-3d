#!/usr/bin/env node
// הוכחה ש-shared/city_sight.js (ערימות הנמל, נוסעי הרכבת) לא מסתיר דבר שרואים: באותו רגע מציירים בלי ההסתרה, עם שאילתת הסתרה של
// הכרטיס לכל רשת כזאת (עבר ולו פיקסל אחד?), ואז עם ההסתרה: מה שנעלם חייב להיות מה שלא עבר בו אף פיקסל.
// node tests/perf/gpu/sight_check.mjs <בנייה> [--n 40] [--seed 1] [--q low]   — הנקודות: כבישים עד 1,300 מ' מהנמל וליד תחנות.
// לא נבדק כאן: מה שבשכבה המשותפת traffic-far (מנופי החצר והגוררים) — רשת אחת לכל התנועה
import { chromium } from 'playwright'; import { serve } from '../../../tools/serve.mjs';
const a = process.argv.slice(2), arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d), N = +arg('--n', 40), SEED = +arg('--seed', 1), Q = arg('--q', 'low');
const srv = await serve(a[0], 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } });
await p.goto(srv.url + `?test&realidle&nosave&nomenu&rq=${Q}&tod=12&seed=7&rstill`); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const R = await p.evaluate(async ({ N, SEED }) => {
  const T = window.__TC3D, ren = T.api('render').renderer(), gl = ren.getContext(), W = T.api('world'), C = T.api('city'), sc = T.api('render').scene(); let sd = SEED * 7919; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const occ = sc.getObjectByName('city').userData.occl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, out = [], st = W.data().poi.filter((q) => /square|market|mall|airport_terminal|port_gate/.test(q.id));
  const WATCH = /port-stacks|rail-passenger|port-men|port-numbers/, top = (o) => { for (let x = o; x; x = x.parent) if (WATCH.test(x.name)) return x; return null; }; void w; void h;
  const shot = async (on) => {
    occ.set(on); T.render(); T.render(); const L = [], o0 = ren.renderBufferDirect;
    ren.renderBufferDirect = function (c, s2, g, m, o, gr) { const t = s2 === sc ? top(o) : null; if (!t) return o0.call(this, c, s2, g, m, o, gr); const k = gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED, k); o0.call(this, c, s2, g, m, o, gr); gl.endQuery(gl.ANY_SAMPLES_PASSED); L.push([t, k]); };
    T.render(); ren.renderBufferDirect = o0; gl.finish(); await new Promise((f) => setTimeout(f, 30));
    const M = new Map(); for (const [t, k] of L) M.set(t, (M.get(t) || 0) + (gl.getQueryParameter(k, gl.QUERY_RESULT) ? 1 : 0)); return M;
  };
  for (let k = 0; k < N; k++) {
    const port = k % 3 > 0, c = port ? { x: 1250, z: 2790 } : st[k % st.length], r = port ? 620 + rnd() * 650 : 40 + rnd() * 120, q = rnd() * 6.283, n = C.nearestRoad(c.x + Math.cos(q) * r, c.z + Math.sin(q) * r, 300); if (!n) continue;
    const look = Math.atan2(c.x - n.x, -(c.z - n.z)) + (rnd() - 0.5) * 0.7; T.api('player').teleport(n.x, n.z, look); for (let i = 0; i < 12; i++) { T.engine.loop.step(6, false); if (i % 4 === 0) { T.stepOnly(1); await new Promise((f) => setTimeout(f, 2)); } }
    const A = await shot(false), B = await shot(true); let gone = 0, bad = 0, kept = 0; for (const [t, v] of A) if (!B.has(t)) { gone++; if (v) bad++; } else kept++;
    out.push([Math.round(n.x), Math.round(n.z), A.size, gone, bad]);
  }
  return out;
}, { N, SEED });
const S = (k) => R.reduce((x, r) => x + r[k], 0); console.log(`${R.length} נקודות · רשתות שהיו מצוירות ${S(2)} · הוסתרו ${S(3)} · הוסתרו אף שרואים מהן משהו ${S(4)}`);
for (const r of R) if (r[4]) console.log('  ✗', r.join(' ')); console.log(S(4) ? '✗' : S(3) ? '✓ לא נעלם דבר שרואים' : 'לא הוסתר כלום — אין הוכחה'); await b.close(); await srv.close(); process.exit(S(4) || !S(3) ? 1 : 0);
