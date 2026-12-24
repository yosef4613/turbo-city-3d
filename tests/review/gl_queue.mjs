#!/usr/bin/env node
// מה נשלח לכרטיס בזמן הטעינה, אחרי שהתחילו להגיש תוכניות (מכונה 91): ציור עם תוכנית שעוד מתקמפלת חוסם ב-ANGLE/D3D11 את כל התור.
//   node tests/review/gl_queue.mjs <בנייה> [--extra "&split=1"]   — עד "מוכן"; כל קריאה כבדה: מתי, איזו תוכנית, כמה זמן אחרי ההגשה שלה, ומי קרא
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), X = argv.includes('--extra') ? argv[argv.indexOf('--extra') + 1] : '';
const s = await serve(argv[0], 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 640, height: 360 } });
await p.addInitScript(() => {
  Error.stackTraceLimit = 14;
  const P = WebGL2RenderingContext.prototype, Q = window.__Q = { ev: {}, links: [], done: false }, info = new WeakMap(); let cur = null;
  const now = () => Math.round(performance.now());
  const who = () => { const l = (new Error().stack || '').split('\n').slice(3); return l.map((x) => (/at (?:new )?([\w$.]+)/.exec(x) || [])[1]).filter((x) => x && !/^(WebGL|render|Object|P\.|renderObject)/.test(x)).slice(0, 5).join('<'); };
  const add = (k, d, ms) => { if (Q.done) return; const e = Q.ev[k] || (Q.ev[k] = { n: 0, t0: now(), t1: 0, ms: 0, d }); e.n++; e.t1 = now(); e.ms += ms || 0; };
  const link = P.linkProgram; P.linkProgram = function (g) { const src = this.getShaderSource(this.getAttachedShaders(g)[1] || this.getAttachedShaders(g)[0]) || ''; const nm = (/SHADER_NAME (\S+)/.exec(src) || [])[1] || (/SHADER_TYPE (\S+)/.exec(src) || [])[1] || '?'; info.set(g, { t: now(), i: Q.links.length, nm, drawn: false }); Q.links.push(now()); return link.call(this, g); };
  const use = P.useProgram; P.useProgram = function (g) { cur = g; return use.call(this, g); };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const f = P[k]; P[k] = function (...a) { const q = cur && info.get(cur); if (q && !q.drawn) { q.drawn = true; add('ציור ראשון · ' + q.nm + ' #' + q.i, `${((now() - q.t) / 1000).toFixed(1)} שנ' אחרי ההגשה · ${who()}`); } else add('ציור', ''); return f.apply(this, a); }; }
  for (const k of ['getProgramParameter', 'getUniformLocation', 'getActiveUniform', 'getAttribLocation', 'getProgramInfoLog', 'getShaderParameter', 'readPixels', 'finish', 'getError', 'generateMipmap', 'texImage2D', 'texImage3D', 'texSubImage2D', 'texSubImage3D', 'copyTexSubImage2D', 'copyTexSubImage3D', 'blitFramebuffer', 'bufferData', 'texStorage2D', 'texStorage3D']) {
    const f = P[k]; P[k] = function (...a) { const t = performance.now(), r = f.apply(this, a); const ms = performance.now() - t; const x = k === 'getProgramParameter' ? (a[1] === 0x91B1 ? ' COMPLETION' : a[1] === 0x8B82 ? ' LINK_STATUS' : '') : ''; add(k + x + (Q.links.length ? ' (אחרי הגשה)' : ' (לפני)') + (/generateMipmap|copy|blit|3D|readPixels/.test(k) ? ' · ' + who() : ''), '', ms); return r; };
  }
});
await p.goto(s.url + '?rq=low&nomenu&nosave' + X);
await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
const r = await p.evaluate(() => { const q = window.__Q; q.done = true; return { ev: q.ev, links: q.links, t: performance.now() }; });
await br.close(); await s.close();
const L = r.links, sec = (x) => (x / 1000).toFixed(1);
console.log(`מוכן ${sec(r.t)} · ${L.length} תוכניות, מ-${sec(L[0])} עד ${sec(L.at(-1))} (חצי עד ${sec(L[L.length >> 1])})`);
for (const [k, e] of Object.entries(r.ev).sort((a, b) => a[1].t0 - b[1].t0)) console.log(`${sec(e.t0)}–${sec(e.t1)}  ×${e.n}${e.ms > 5 ? ` ${Math.round(e.ms)}מ"ש` : ''}  ${k}${e.d ? '  | ' + e.d : ''}`);
