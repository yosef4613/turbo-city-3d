// node tests/perf/duo.mjs <לפני> <אחרי> [--drive] [--at 1930,1700,6.224] [--n 40] [--warm 60] [--file vehicles]
// שתי בניות פתוחות יחד ונמדדות לסירוגין באותו רגע: זמן לכל מערכת ולכל פונקציה (לבנות עם ‎--minify false). ‎--drive — נסיעה באותו מסלול דרך העיר ב-90 קמ"ש
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const A = process.argv, arg = (k, d) => (A.includes(k) ? A[A.indexOf(k) + 1] : d), at = arg('--at', '1930,1700,6.224').split(',').map(Number), drive = A.includes('--drive'), N = +arg('--n', 40), F = arg('--file', ''), K = 40, NF = 45;
const open = async (d) => {
  const sv = await serve(d, 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.setDefaultTimeout(600000);
  await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype; window.__ND = 0; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const f = P[k]; P[k] = function (...x) { if (!window.__ND) return f.apply(this, x); }; } const ge = P.getExtension; P.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__o) { e.__o = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) { const f = e[k]; if (f) e[k] = function (...x) { if (!window.__ND) return f.apply(this, x); }; } } return e; }; });
  await p.goto(sv.url + '?test&realidle&nosave&nomenu&rq=low&tod=12&seed=7'); await p.waitForFunction(() => document.body.dataset.state === 'ready');
  await p.evaluate(async ([at, drive, warm]) => {
    const T = __TC3D, P = T.api('player'), V = T.api('vehicles'), C = T.api('city'), W = T.api('world'); window.__ND = 1; P.teleport(...at); const X = (window.X = { acc: 0, sys: {}, ms: 0, st: { slow: 0, full: 0, n: 0, all: 0 } });
    if (drive) { const pts = (X.pts = []), S = ['city_square', 'mall', 'hospital', 'port_gate', 'promenade', 'old_town_market', 'city_square'].map((i) => W.poi(i)).filter(Boolean); for (let i = 0; i + 1 < S.length; i++) for (const p of C.route({ x: S[i].x, z: S[i].z }, { x: S[i + 1].x, z: S[i + 1].z }) || []) pts.push([...p]); X.i = 0; const po = P.position.bind(P); P.position = (...x) => { const o = po(...x); if (o && P.mode() === 'drive') { o.speed = 25; o.kmh = 90; } return o; }; }
    X.move = (k) => { let rem = (25 / 60) * k, [x, z] = X.pts[X.i]; while (rem > 0 && X.i + 1 < X.pts.length) { const [nx, nz] = X.pts[X.i + 1], d = Math.hypot(nx - x, nz - z); if (d <= rem) { rem -= d; X.i++; x = nx; z = nz; } else { x += ((nx - x) * rem) / d; z += ((nz - z) * rem) / d; X.pts[X.i] = [x, z]; rem = 0; } } if (X.i + 1 >= X.pts.length) { X.i = 0; return; } V.teleport(P.vehicle(), { x, z, heading: Math.atan2(X.pts[X.i + 1][0] - x, -(X.pts[X.i + 1][1] - z)) }); };
    X.go = (n) => { for (let i = 0; i < n; i++) { X.acc += 4 / 3; const k = Math.floor(X.acc); X.acc -= k; if (X.pts) X.move(k); T.stepOnly(k); } };
    X.chunk = (n) => { T.timing(true); T.takeTiming(); const t = performance.now(); X.go(n); X.ms += performance.now() - t; const m = T.takeTiming(); for (const s in m) { const q = X.sys[s] || (X.sys[s] = [0, 0]); q[0] += m[s].u; q[1] += m[s].f; } const st = V.slowStats(); X.st.slow += st.slow; X.st.full += st.full; X.st.all += V.list().length; X.st.n++; };
    for (let i = 0; i < warm; i++) { X.go(45); await new Promise((r) => setTimeout(r, 4)); }
  }, [at, drive, +arg('--warm', 60)]);
  const c = await p.context().newCDPSession(p); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 250 }); await c.send('Profiler.start'); return { p, c };
};
const G = await Promise.all([open(A[2]), open(A[3])]);
for (let k = 0; k < K; k++) for (const i of k % 2 ? [1, 0] : [0, 1]) await G[i].p.evaluate(async (n) => { X.chunk(n); await new Promise((r) => setTimeout(r, 0)); }, NF);
const R = []; for (const { p, c } of G) {
  const { profile: P } = await c.send('Profiler.stop'), r = await p.evaluate(() => ({ ms: X.ms, sys: X.sys, st: X.st })), M = new Map(P.nodes.map((n) => [n.id, n])), par = new Map(), self = new Map(), inc = {}, slf = {}, D = K * NF; for (const n of P.nodes) for (const k of n.children || []) par.set(k, n.id);
  P.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + P.timeDeltas[i])); const nm = (n) => { const f = n.callFrame; return (f.url.split('/').pop() || '-').replace(/-[\w-]{8}\.js$/, '') + ' ' + (f.functionName || 'fn'); };
  for (const [id, t] of self) { const a = nm(M.get(id)); slf[a] = (slf[a] || 0) + t / D / 1000; const seen = new Set(); for (let q = id; q !== undefined; q = par.get(q)) { const k = nm(M.get(q)); if (!seen.has(k)) { seen.add(k); inc[k] = (inc[k] || 0) + t / D / 1000; } } }
  R.push({ ms: r.ms / D, sys: r.sys, st: r.st, inc, slf, D });
}
const [a, b] = R; console.log(`פריים ${a.ms.toFixed(2)} → ${b.ms.toFixed(2)} (${((b.ms / a.ms - 1) * 100).toFixed(1)}%)`); for (const r of R) console.log('רכבים', (r.st.all / r.st.n).toFixed(1), 'מלאים', (r.st.full / r.st.n).toFixed(1), 'איטיים', (r.st.slow / r.st.n).toFixed(1));
console.log(Object.keys(b.sys).map((s) => { const x = a.sys[s] || [0, 0], y = b.sys[s]; return [(y[0] + y[1] - x[0] - x[1]) / b.D, `${s} u ${(x[0] / a.D).toFixed(3)}→${(y[0] / b.D).toFixed(3)} f ${(x[1] / a.D).toFixed(3)}→${(y[1] / b.D).toFixed(3)}`]; }).sort((x, y) => y[0] - x[0]).slice(0, 12).map((x) => x[1]).join('\n'));
for (const [t, k] of [['כולל', 'inc'], ['עצמי', 'slf']]) { console.log('== ' + t); for (const n of Object.keys(b[k]).filter((n) => !F || n.startsWith(F)).sort((x, y) => b[k][y] - (a[k][y] || 0) - b[k][x] + (a[k][x] || 0)).slice(0, N)) console.log(`+${(b[k][n] - (a[k][n] || 0)).toFixed(3)}  ${(a[k][n] || 0).toFixed(3)}→${b[k][n].toFixed(3)}  ${n}`); }
process.exit(0);
