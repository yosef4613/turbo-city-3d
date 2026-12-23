#!/usr/bin/env node
// מה רץ בפריים שבו render לוקח הרבה יותר מהרגיל (r4-stall-gc): עומדים (או נוסעים) בנקודה, בלי הרסטור של SwiftShader (קריאות draw
// מבוטלות), פרופיל CDP רציף, ולכל פריים חריג — הפונקציות לפי זמן עצמי ולפי זמן כולל. צריך בנייה בלי כיווץ (TC3D_DIST).
// node tests/perf/render_spike.mjs [--q low] [--at 1900,3303] [--frames 700] [--mult 2.5] [--tod 12] [--sys render]
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low'), AT = arg('--at', '1900,3303').split(',').map(Number), FR = Number(arg('--frames', 700)), MULT = Number(arg('--mult', 2.5)), SYS = arg('--sys', 'render');
const server = await serve(process.env.TC3D_DIST || 'dist', 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
page.setDefaultTimeout(400000);
await page.goto(server.url + `?test&realidle&nosave&rq=${Q}&tod=${arg('--tod', 12)}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready');
await page.evaluate(([x, z]) => {
  const T = window.__TC3D; T.api('player').teleport(x, z, 0); T.stepOnly(90);
  const P = WebGL2RenderingContext.prototype;
  window.__glT = {};
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = () => {};
  // זמן בקריאות GL שיכולות לחסום — בנפרד
  for (const k of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'bufferData', 'bufferSubData', 'linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'getActiveUniform', 'readPixels', 'generateMipmap', 'blitFramebuffer']) {
    const o = P[k]; P[k] = function (...a) { const t = performance.now(); const r = o.apply(this, a); const d = performance.now() - t; const e = window.__glT; e[k] = (e[k] || 0) + d; return r; };
  }
  T.stepOnly(120); T.timing(true);
}, AT);
const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); await cdp.send('Profiler.start');
const fr = await page.evaluate(([N, SYS]) => {
  const T = window.__TC3D, out = []; let acc = 0; T.takeTiming();
  for (let i = 0; i < N; i++) {
    acc += 60 / 45; const n = Math.floor(acc); acc -= n;
    window.__glT = {};
    const t0 = performance.now(); T.stepOnly(n); const t1 = performance.now();
    const s = T.takeTiming(); out.push({ i, t0, t1, ms: s[SYS] ? s[SYS].f + s[SYS].u : 0, gl: window.__glT });
  }
  return { out, base: performance.now() };
}, [FR, SYS]);
const { profile } = await cdp.send('Profiler.stop');
const end = profile.endTime; // µs; fr.base ≈ end
const nodes = new Map(profile.nodes.map((n) => [n.id, n])), parent = new Map();
for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
const name = (id) => { const c = nodes.get(id).callFrame; return `${c.functionName || '(anon)'}@${(c.url || '').split('/').pop().replace(/-[\w-]{8}\.js$/, '')}:${c.lineNumber + 1}`; };
const srt = fr.out.map((f) => f.ms).sort((a, b) => a - b), med = srt[srt.length >> 1];
const bad = fr.out.filter((f) => f.ms > med * MULT && f.ms > 4).sort((a, b) => b.ms - a.ms);
console.log(`${SYS} (${Q}, ${AT}): חציון ${med.toFixed(1)} מ"ש · p95 ${srt[Math.floor(srt.length * 0.95)].toFixed(1)} · מרבי ${srt.at(-1).toFixed(1)} · חריגים ${bad.length}/${FR}`);
console.log('פריימים חריגים:', bad.slice(0, 40).map((f) => `${f.i}:${f.ms.toFixed(0)}`).sort((a, b) => parseInt(a) - parseInt(b)).join(' '));
for (const f of bad.slice(0, 5)) {
  const a = end - (fr.base - f.t0) * 1000, b = end - (fr.base - f.t1) * 1000;
  const self = new Map(), tot = new Map(); let t = profile.startTime;
  for (let k = 0; k < profile.samples.length; k++) {
    t += profile.timeDeltas[k];
    if (t < a || t > b) continue;
    const d = (profile.timeDeltas[k + 1] || 0) / 1000; let id = profile.samples[k]; const nm = name(id); self.set(nm, (self.get(nm) || 0) + d);
    const seen = new Set(); while (id) { const q = name(id); if (!seen.has(q)) { seen.add(q); tot.set(q, (tot.get(q) || 0) + d); } id = parent.get(id); }
  }
  const top = (m, n) => [...m].sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => `${v.toFixed(1)} ${k}`).join('\n      ');
  console.log(`\nפריים ${f.i}: ${SYS} ${f.ms.toFixed(1)} מ"ש, הכול ${(f.t1 - f.t0).toFixed(1)} · GL ${JSON.stringify(f.gl, (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v))}\n   עצמי:\n      ${top(self, 10)}\n   כולל:\n      ${top(tot, 28)}`);
}
await browser.close(); await server.close();
