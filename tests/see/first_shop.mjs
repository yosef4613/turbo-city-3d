#!/usr/bin/env node
// מה קורה בפריימים הארוכים בהליכה הראשונה אל חנות (הבנייה ברקע, החימום, הצילום): לכל פריים ארוך — מה נקרא בו ב-WebGL וכמה זמן.
//   כרטיס אמיתי:  $env:TC3D_GPU=1; node tests/see/first_shop.mjs            ואז שוב עם ‎--finish
//   [--dist <build>] [--q low] [--shop bakery] [--from 39] [--min 50] [--qs '&see=0']
// ‎--finish — קריאת פיקסל (המתנה לכרטיס) אחרי הציור הראשון של כל תוכנית: כך ההמתנה של הכרטיס נופלת על הקריאה שגרמה לה, ורואים את שם התוכנית.
//   בלי זה הציור חוזר מיד, והעצירה מופיעה בפריים שאחריו. דפדפן חדש בכל הרצה = מטמון שיידרים ריק.
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d), GPU = !!process.env.TC3D_GPU, W = GPU ? 1280 : 320;
const server = await serve(arg('--dist', process.env.TC3D_DIST || 'dist'), 0);
const b = await chromium.launch({ headless: !GPU, args: [...(GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']), '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: Math.round(W * 0.5625) } }); p.setDefaultTimeout(240000);
await p.goto(server.url + `?test&run&realidle&nosave&nomenu&rq=${arg('--q', 'low')}&tod=12${arg('--qs', '')}`);
await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
const r = await p.evaluate(async ({ shop, from, fin }) => {
  const T = window.__TC3D, P = T.api('player'), sl = (ms) => new Promise((q) => setTimeout(q, ms)), gl = T.api('render').renderer().getContext();
  T.api('traffic').setDensity(0); if (P.mode() === 'drive') P.exit();
  const d = T.api('city').inside().doors().find((q) => q.brand === shop), at = (o) => P.teleport(d.x + d.nx * o, d.z + d.nz * o, Math.atan2(-d.nx, d.nz));
  let ev = {}, cur = null; const names = new WeakMap(), src = new WeakMap(), used = new WeakSet(), now = () => performance.now();
  const add = (k, ms) => { const e = ev[k] || (ev[k] = [0, 0]); e[0]++; e[1] += ms; };
  const wrap = (n, label, after) => { const f = gl[n]; if (!f) return; gl[n] = function (...a) { const t = now(), v = f.apply(gl, a); if (after) after(a, t); add(label || n, now() - t); return v; }; };
  const ss = gl.shaderSource; gl.shaderSource = function (s, t) { const m = /#define SHADER_NAME ([^\n]+)/.exec(t); src.set(s, (m && m[1]) || '?'); return ss.call(gl, s, t); };
  const as = gl.attachShader; gl.attachShader = function (q, s) { names.set(q, src.get(s)); return as.call(gl, q, s); };
  const up = gl.useProgram; gl.useProgram = function (q) { cur = q; return up.call(gl, q); };
  for (const n of ['compileShader', 'linkProgram', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'generateMipmap', 'copyTexSubImage2D', 'bufferData', 'bufferSubData', 'blitFramebuffer', 'readPixels', 'getProgramParameter', 'getProgramInfoLog', 'getActiveUniform', 'getUniformLocation', 'renderbufferStorageMultisample']) wrap(n);
  const fresh = new Set(), rp = WebGL2RenderingContext.prototype.readPixels; // תוכניות שנקשרו מרגע זה
  const lp = gl.linkProgram; gl.linkProgram = function (q) { fresh.add(q); return lp.call(gl, q); };
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) wrap(n, 'draw', (a, t) => { if (cur && fresh.has(cur) && !used.has(cur)) { used.add(cur); if (fin) { const px = new Uint8Array(4); rp.call(gl, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } add('ציור ראשון: ' + (names.get(cur) || '?'), now() - t); } });
  at(from); await sl(6000); ev = {};
  const F = []; let last = null, on = true; const step = () => { const q = T.interiors().places; for (const k in q) if (/shop|inside/.test(k) || /shop|inside/.test(q[k].id)) if (q[k].state === 'building') { const L = q[k].log; return (L && L.length ? L[L.length - 1] : 'התחלה').split(':')[0] + ' ✓'; } return ''; };
  const loop = (t) => { if (!on) return; if (last !== null) { const q = P.position(); F.push({ t: t - last, m: Math.hypot(q.x - d.x, q.z - d.z), ev, s: step() }); } ev = {}; last = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  T.input.hold('up'); const t0 = now(); for (;;) { await sl(100); const q = P.position(); if (Math.hypot(q.x - d.x, q.z - d.z) < 4 || now() - t0 > 60000) break; } T.input.release('up'); await sl(5000); on = false;
  const e = gl.getExtension('WEBGL_debug_renderer_info'); return { F, card: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '' };
}, { shop: arg('--shop', 'bakery'), from: Number(arg('--from', 39)), fin: av.includes('--finish') });
const MIN = Number(arg('--min', 50)), F = r.F, show = (e) => Object.entries(e).filter(([k, v]) => /ציור ראשון|compile|link|blit|readPixels/.test(k) || v[1] > 1).sort((x, y) => y[1][1] - x[1][1]).map(([k, v]) => `${k}×${v[0]} ${v[1].toFixed(1)}`).join(' · ');
console.log(`כרטיס: ${r.card} · ${F.length} פריימים · רגיל ${F.map((f) => f.t).sort((x, y) => x - y)[F.length >> 1].toFixed(1)} מ"ש${av.includes('--finish') ? ' · finish' : ''}`);
F.forEach((f, i) => { const near = F.slice(Math.max(0, i - 1), i + 2).some((q) => q.t >= MIN); if (near || /ציור ראשון|link/.test(Object.keys(f.ev).join())) console.log(`${f.t >= MIN ? '▲' : ' '} ${String(i).padStart(4)}  ${f.m.toFixed(1)} מ'  ${f.t.toFixed(0).padStart(4)} מ"ש  [${f.s}]  ${show(f.ev)}`); });
await b.close(); process.exit(0);
