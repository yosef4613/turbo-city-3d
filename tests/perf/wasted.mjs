#!/usr/bin/env node
// אילו קריאות ציור לא תורמות אף פיקסל (r8-fast): שאילתת הסתרה לכל קריאה בפריים, בכמה מקומות ובארבעה כיוונים. ספירה, לא מדידת זמן.
// node tests/perf/wasted.mjs <בנייה> [low|high] [--at x/z,x/z]   — "נראה" = לפחות פיקסל אחד עבר את בדיקת העומק בזמן הציור
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const a = process.argv.slice(2), q = a[1] === 'high' ? 'high' : 'low', i = a.indexOf('--at');
const AT = i > 0 ? a[i + 1].split(',').map((s) => s.split('/').map(Number)) : [[1961, 1720.6], [1335, 1832], [1572.7, 2380.1], [1882.9, 133.5], [1880, 93], [285.9, 1557], [2260.1, 1142.8], [3370.8, 807.5]];
const s = await serve(a[0], 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 480, height: 270 } });
await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype; window.__ND = 0; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const f = P[k]; P[k] = function (...x) { if (!window.__ND) return f.apply(this, x); }; } });
await p.goto(s.url + `?test&realidle&nosave&nomenu&rq=${q}&tod=12&seed=7`); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const R = await p.evaluate(async (AT) => {
  const T = window.__TC3D, ren = T.api('render').renderer(), sc = T.api('render').scene(), gl = ren.getContext(), out = {}; let frames = 0;
  const top = (x) => { const l = []; while (x && x !== sc) { if (x.name) l.push(x.name.replace(/-?\d+(-\d+)*$/, '#')); x = x.parent; } return l.reverse().slice(-2).join('/'); };
  for (const [x, z] of AT) for (let h = 0; h < 4; h++) {
    T.api('player').teleport(x, z, h * 1.57 + 0.1); for (let i = 0; i < (h ? 10 : 45); i++) { T.stepOnly(3); await new Promise((r) => setTimeout(r, 4)); } // התייצבות: רכב שנולד עכשיו מצויר במלואו עד שהצללית שלו מוכנה
    window.__ND = 0; T.stepOnly(1); T.stepOnly(1);
    const L = [], o0 = ren.renderBufferDirect;
    ren.renderBufferDirect = function (c, s2, g, m, o, gr) { const f = ren.info.render.calls, k = gl.createQuery(), w = /water/.test(o.name); if (!w) gl.beginQuery(gl.ANY_SAMPLES_PASSED, k); o0.call(this, c, s2, g, m, o, gr); if (!w) gl.endQuery(gl.ANY_SAMPLES_PASSED); if (ren.info.render.calls > f) L.push([/epth/.test(m.type) ? 'S ' + top(o) : top(o), k]); };
    T.render(); ren.renderBufferDirect = o0; frames++; gl.finish(); await new Promise((r) => setTimeout(r, 60));
    for (const [n, k] of L) { const e = out[n] || (out[n] = [0, 0]); e[0]++; if (gl.getQueryParameter(k, gl.QUERY_RESULT) === 0) e[1]++; /* המים: שאילתה משלהם, אין תשובה */ gl.deleteQuery(k); }
  }
  return { out, frames };
}, AT);
console.log(`${q} · ${R.frames} פריימים · קריאות לפריים ${(Object.values(R.out).reduce((x, y) => x + y[0], 0) / R.frames).toFixed(1)}, מהן בלי אף פיקסל ${(Object.values(R.out).reduce((x, y) => x + y[1], 0) / R.frames).toFixed(1)}`);
for (const [n, [c, w]] of Object.entries(R.out).sort((x, y) => y[1][1] - x[1][1])) if (w) console.log(`${String(w).padStart(4)} / ${String(c).padEnd(4)} ${n}`);
await b.close(); await s.close();
