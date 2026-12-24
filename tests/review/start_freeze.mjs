#!/usr/bin/env node
// העצירות בשניות הראשונות של משחק חדש (מכונה 91): מסך הפתיחה → משחק חדש → דילוג על הסרט, ואז כל פריים ארוך — מה רץ בו ומה נשלח לכרטיס.
//   node tests/review/start_freeze.mjs <בנייה בלי מזעור> [--ready 1500 — תוסף ההידור המקבילי מדומה: כל תוכנית "מוכנה" אחרי כך וכך מ"ש] [--sec 12] [--rate 2] [--th 60] [--extra "&x=1"]
// "ציור בכוח" — ציור ראשון של תוכנית לפני שהיא מוכנה: בכרטיס אמיתי הוא עוצר את כל התור.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d), DIST = path.resolve(argv[0]);
const READY = Number(arg('--ready', 1500)), SEC = Number(arg('--sec', 12)), TH = Number(arg('--th', 60));
const marks = new Map(); for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js') && !x.startsWith('pack_'))) { const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\s*\/\/(?:#region)? (?:\S*?\/)??((?:src|node_modules)\/\S+)/.exec(l); if (r) m.push([i, r[1]]); }); marks.set(f, m); }
const src = (cf) => { const f = (cf.url || '').split('/').pop().split('?')[0]; let s = f || 'native'; for (const [i, p] of marks.get(f) || []) { if (i <= cf.lineNumber) s = p; else break; } return s.replace(/^src\/(systems\/)?/, ''); };
const s = await serve(DIST, 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 480, height: 270 } });
await p.addInitScript((READY) => {
  const P = WebGL2RenderingContext.prototype, Q = window.__Q = { ev: [], fr: [], up: [], t0: 0 }, at = new WeakMap(); let cur = null, F = null;
  const now = () => performance.now(), ge = P.getExtension, gp = P.getProgramParameter;
  P.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' && READY ? { COMPLETION_STATUS_KHR: 0x91B1 } : ge.call(this, n); };
  P.getProgramParameter = function (g, k) { if (k === 0x91B1) return now() - (at.get(g) || { t: 0 }).t >= READY; return gp.call(this, g, k); };
  const link = P.linkProgram; P.linkProgram = function (g) { const fs = this.getShaderSource(this.getAttachedShaders(g)[1]) || '', nm = (/SHADER_NAME (\S+)/.exec(fs) || [])[1] || (/SHADER_TYPE (\S+)/.exec(fs) || [])[1]; const defs = fs.split('\n').filter((l) => /^#define (USE_|DOUBLE|FLIP|ALPHA)/.test(l)).map((l) => l.slice(8).replace(/USE_/, '')).join(' '); at.set(g, { t: now(), nm, defs, d: 0 }); Q.ev.push([now(), 'הוגשה', nm, defs.slice(0, 130), (new Error().stack || '').split('\n').slice(3).map((q) => (/at (?:new )?([\w$.]+)/.exec(q) || [])[1]).filter((x) => x && !/^(WebGL|renderer?\.|renderObject|acquire|getProgram|setProgram|Object3D)/.test(x)).slice(0, 5).join('<')]); return link.call(this, g); };
  const use = P.useProgram; P.useProgram = function (g) { cur = g; return use.call(this, g); };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () { const q = cur && at.get(cur); if (q && !q.d) { q.d = 1; if (now() - q.t < READY) Q.ev.push([now(), 'ציור בכוח', q.nm, q.defs.slice(0, 130), Math.round(now() - q.t) + ' מ"ש אחרי ההגשה']); } };
  const up = { b: 0, t: 0, n: 0 }; for (const k of ['bufferData', 'bufferSubData', 'texImage2D', 'texImage3D', 'texSubImage2D', 'texSubImage3D']) { const f = P[k]; P[k] = function (...a) { for (const v of a) { if (ArrayBuffer.isView(v)) up[k[0]] += k === 'bufferSubData' && a.length > 4 ? a[4] * v.BYTES_PER_ELEMENT : v.byteLength; /* העלאה חלקית: רק החלק */ else if (v && v.width && v.height && k[0] === 't') up.t += v.width * v.height * 4; } up.n++; const t1 = now(), r = f.apply(this, a), ms = now() - t1; if (Q.t0 && k[0] === 't') { const v = a[a.length - 1], w = v && v.width ? v : a.find((z) => z && z.width), sz = w ? w.width + '×' + w.height + ' ' + w.constructor.name : ArrayBuffer.isView(v) ? Math.round(v.byteLength / 1024) + 'ק"ב' : ''; if (ms > 8 || (w && w.width * w.height > 250000) || (ArrayBuffer.isView(v) && v.byteLength > 1e6)) Q.up.push([t1, k, sz, Math.round(ms) + ' מ"ש', who()]); } return r; }; }
  const who = () => (new Error().stack || '').split('\n').slice(3).map((q) => (/at (?:new )?([\w$.]+)/.exec(q) || [])[1]).filter((x) => x && !/^(WebGL|SingleUniform|setProgram|renderer?\.|renderObject|uploadTexture$)/.test(x)).slice(0, 6).join('<');
  for (const k of ['generateMipmap', 'texStorage2D', 'texStorage3D', 'copyTexSubImage2D', 'blitFramebuffer', 'readPixels']) { const f = P[k]; P[k] = function (...a) { const t1 = now(), r = f.apply(this, a); if (Q.t0 && !(k === 'texStorage2D' && a[3] * a[4] < 250000)) Q.up.push([t1, k, k[3] === 'S' ? a[3] + '×' + a[4] + (a[5] ? '×' + a[5] : '') : '', Math.round(now() - t1) + ' מ"ש', who()]); return r; }; }
  const tick = () => { const t = now(); if (F) Q.fr.push([F, t - F, up.b, up.t, up.n]); up.b = up.t = up.n = 0; F = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}, READY);
const cdp = await p.context().newCDPSession(p);
await p.goto(s.url + '?rq=low' + arg('--extra', ''));
const click = (re) => p.evaluate((q) => { const b = [...document.querySelectorAll('button')].find((x) => new RegExp(q).test(x.textContent) && x.offsetParent !== null); if (b) b.click(); return !!b; }, re);
while (!(await click('משחק חדש'))) await p.waitForTimeout(100);
await p.waitForTimeout(400); await click('משבצת ריקה'); await p.waitForTimeout(2500);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(arg('--rate', 2)) });
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
const tp = await p.evaluate(() => performance.now());
await p.keyboard.press('Escape'); await click('דילוג|לדלג|דלג');
const t0 = await p.evaluate(() => (window.__Q.t0 = performance.now()));
await p.waitForTimeout(500); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(SEC * 1000);
const { profile: P } = await cdp.send('Profiler.stop'); const q = await p.evaluate(() => window.__Q); await br.close(); await s.close();
const by = new Map(P.nodes.map((n) => [n.id, n])); for (const n of P.nodes) { n.k = n.callFrame.functionName.replace(/\$\d+$/, '') + ' @ ' + src(n.callFrame); for (const c of n.children || []) by.get(c).p = n; }
const ts = []; { let t = 0; for (const d of P.timeDeltas) { t += d; ts.push(tp + t / 1000); } }
const rel = (t) => ((t - t0) / 1000).toFixed(2);
console.log('תוכניות מאז הדילוג:'); for (const e of q.ev) if (e[0] > t0) console.log(' ', rel(e[0]), e.slice(1).join(' | '));
console.log('טקסטורות גדולות או איטיות:'); { let last = '', n = 0; const L = q.up.map((e) => [rel(e[0]), e.slice(1).join(' | ')]); for (const [t, x] of L) { const k = x.replace(/\d+ מ"ש/, ''); if (k === last) { n++; continue; } if (n) console.log(`     … ועוד ${n}`); n = 0; last = k; console.log('  ' + t, x); } if (n) console.log(`     … ועוד ${n}`); }
console.log(`פריימים מעל ${TH} מ"ש:`);
for (const [a, d, b, t, n] of q.fr) if (a > t0 - 50 && d > TH) {
  const inc = {}; let tot = 0; for (let i = 0; i < ts.length; i++) if (ts[i] >= a && ts[i] < a + d) { const w = P.timeDeltas[i] / 1000, seen = new Set(); let nd = by.get(P.samples[i]); if (/^\((idle|program)/.test(nd.k)) continue; tot += w; for (; nd; nd = nd.p) if (!seen.has(nd.k)) { seen.add(nd.k); inc[nd.k] = (inc[nd.k] || 0) + w; } }
  console.log(`  ${rel(a)}  ${Math.round(d)}מ"ש (JS ${Math.round(tot)}) העלאות ${Math.round(b / 1024)}+${Math.round(t / 1024)}ק"ב/${n} · ` + Object.entries(inc).filter(([k]) => !/^\(root|runFrame|core\/(loop|main|systems)\.js|WebGLRenderer|renderScene|renderObject|WebXR|onAnimation|renderer\./.test(k)).sort((x, y) => y[1] - x[1]).slice(0, 9).map(([k, v]) => `${Math.round(v)} ${k}`).join(' · '));
}
