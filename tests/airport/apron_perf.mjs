#!/usr/bin/env node
// מהירות ברחבה, שתי בניות לסירוגין: node tests/airport/apron_perf.mjs <בסיס> <חדש> [--q low] [--n 3]
// שלושה מקומות ברחבה, ברגל: קריאות ציור, משולשים, זמן ציור (ציור בתוכנה) וזמן צעד — חציון. גם רחוק מהשדה (העיר).
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const [A, B] = process.argv.slice(2), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, N = +arg('--n', 3), Q = arg('--q', 'low');
const AT = [['ליד הכבודה', 1712, 3470, -0.5], ['שערים 3–4', 1850, 3478, 0.1], ['מזרח הרחבה', 2080, 3480, -0.9], ['העיר', 1100, 1500, 0]], all = {};
const med = (L) => L.slice().sort((a, b) => a - b)[L.length >> 1];
for (let i = 0; i < N; i++) for (const [tag, dist] of [['בסיס', A], ['חדש', B]]) {
  const server = await serve(dist, 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.setDefaultTimeout(120000);
  await p.goto(`${server.url}?test&nosave&nomenu&quality=${Q}&tod=11&seed=${i + 2}`); await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  const r = await p.evaluate((AT) => { const T = window.__TC3D, P = T.api('player'), I = T.api('render').renderer().info, out = []; T.step(5); if (P.mode() === 'drive') { P.exit(); T.step(40); }
    for (const [n, x, z, h] of AT) { P.teleport(x, z, h); T.step(60); T.render(); const C = [], R = [], K = []; for (let k = 0; k < 8; k++) { let t = performance.now(); T.step(60); K.push((performance.now() - t) / 60); t = performance.now(); T.render(); R.push(performance.now() - t); C.push([I.render.calls, I.render.triangles]); } const m = (L) => L.sort((a, b) => a - b)[L.length >> 1]; out.push([n, m(C.map((c) => c[0])), m(C.map((c) => c[1])), m(R), m(K)]); } return out; }, AT);
  for (const [n, c, t, ms, st] of r) ((all[n] ||= {})[tag] ||= []).push([c, t, ms, st]); await b.close(); await server.close();
}
for (const n in all) { const f = (t, k) => med(all[n][t].map((q) => q[k])), pc = (a, b) => `${a.toFixed(a < 50 ? 2 : 0)} → ${b.toFixed(b < 50 ? 2 : 0)} (${b >= a ? '+' : ''}${((b / a - 1) * 100).toFixed(0)}%)`; console.log(`${n}: קריאות ${pc(f('בסיס', 0), f('חדש', 0))} · משולשים ${pc(f('בסיס', 1), f('חדש', 1))} · ציור ${pc(f('בסיס', 2), f('חדש', 2))} מ"ש · צעד ${pc(f('בסיס', 3), f('חדש', 3))} מ"ש`); }
