#!/usr/bin/env node
// פריימים ארוכים ליד נקודה (מכונה 91): נהג אוטומטי על קלט אמיתי, בלולאה האמיתית (‏?test&run), עובר דרך הנקודה; לכל פריים ארוך —
// איפה הרכב, מה רץ בחוט הראשי, מה עלה לכרטיס ואיזו תוכנית הוגשה או צוירה בפעם הראשונה.
//   node tests/review/long_frames.mjs <בנייה בלי מזעור> --to 1874,1767 [--from 1961,1720 | --back 400 — כמה מ' לפני הנקודה] [--wait 0 — שניות עמידה לפני היציאה]
//        [--sec 25] [--rate 4 — האטת מעבד] [--th 60] [--ready 300] [--settle 0]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d), DIST = path.resolve(argv[0]);
const READY = Number(arg('--ready', 300)), SEC = Number(arg('--sec', 25)), TH = Number(arg('--th', 60));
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
  const up = { b: 0, t: 0, n: 0 }; for (const k of ['bufferData', 'bufferSubData', 'texImage2D', 'texImage3D', 'texSubImage2D', 'texSubImage3D']) { const f = P[k]; P[k] = function (...a) { for (const v of a) { if (ArrayBuffer.isView(v)) up[k[0]] += k === 'bufferSubData' && a.length > 4 ? a[4] * v.BYTES_PER_ELEMENT : v.byteLength; /* העלאה חלקית: רק החלק */ else if (v && v.width && v.height && k[0] === 't') up.t += v.width * v.height * 4; } up.n++; const t1 = now(), r = f.apply(this, a), ms = now() - t1; if (Q.t0 && k[0] === 't') { const v = a[a.length - 1], w = v && v.width ? v : a.find((z) => z && z.width), sz = w ? w.width + '×' + w.height + ' ' + w.constructor.name : ArrayBuffer.isView(v) ? Math.round(v.byteLength / 1024) + 'ק"ב [' + a.filter((z) => typeof z === 'number').join(',') + ']' : ''; if (ms > 8 || (w && w.width * w.height > 250000) || (ArrayBuffer.isView(v) && v.byteLength > 1e6)) Q.up.push([t1, k, sz, Math.round(ms) + ' מ"ש', who(), Q.pos ? '@' + Q.pos().slice(0, 2).join(',') : '']); } return r; }; }
  const who = () => (new Error().stack || '').split('\n').slice(3).map((q) => (/at (?:new )?([\w$.]+)/.exec(q) || [])[1]).filter((x) => x && !/^(WebGL|SingleUniform|setProgram|renderer?\.|renderObject|uploadTexture$)/.test(x)).slice(0, 9).join('<');
  for (const k of ['generateMipmap', 'texStorage2D', 'texStorage3D', 'copyTexSubImage2D', 'blitFramebuffer', 'readPixels']) { const f = P[k]; P[k] = function (...a) { const t1 = now(), r = f.apply(this, a); if (Q.t0 && !(k === 'texStorage2D' && a[3] * a[4] < 250000)) Q.up.push([t1, k, k[3] === 'S' ? a[3] + '×' + a[4] + (a[5] ? '×' + a[5] : '') : '', Math.round(now() - t1) + ' מ"ש', who(), Q.pos ? '@' + Q.pos().slice(0, 2).join(',') : '']); return r; }; }
  const tick = () => { const t = now(); if (F) Q.fr.push([F, t - F, up.b, up.t, up.n, Q.pos ? Q.pos() : null]); up.b = up.t = up.n = 0; F = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}, READY);
const cdp = await p.context().newCDPSession(p);
await p.goto(s.url + '?test&run&nosave&nomenu&rq=low&rsoft=0&rweak=1&seed=7&tod=12' + arg('--extra', ''));
await p.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(arg('--rate', 4)) });
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
await p.waitForTimeout(Number(arg('--settle', 0)) * 1000); // המתנה אחרי הטעינה, לפני הקפיצה למקום
const tp = await p.evaluate(() => performance.now());
const xy = (v) => v.split(',').map(Number);
const t0 = await p.evaluate(async ([to, from, back, wait]) => {
  const T = window.__TC3D, A = (i) => T.api(i), V = A('vehicles'), P = A('player'), C = A('city'), Q = window.__Q; Q.t0 = performance.now();
  if (P.mode() === 'drive') P.exit();
  let R; const pt = (a) => ({ x: a[0], z: a[1] }), fix = (r) => (r || []).map((q) => (Array.isArray(q) ? q : [q.x, q.z]));
  if (from) R = fix(C.route(pt(from), pt(to)));
  else { // המסלול מגיע אל הנקודה ממרחק back: בודקים 12 כיוונים ולוקחים את הקצר שמספיק ארוך
    let best = null; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, q = C.nearestRoad(to[0] + Math.cos(a) * back, to[1] + Math.sin(a) * back, 150); if (!q) continue; const r = fix(C.route({ x: q.x, z: q.z }, pt(to))); let l = 0; for (let i = 1; i < r.length; i++) l += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); if (l > back * 0.9 && (!best || l < best.l)) best = { l, r }; } R = best.r;
  }
  { const a = R[R.length - 2], b = R[R.length - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = C.nearestRoad(b[0] + (b[0] - a[0]) / d * 160, b[1] + (b[1] - a[1]) / d * 160, 120); if (q) R.push(...fix(C.route(pt(b), { x: q.x, z: q.z })).slice(1)); }
  const h0 = Math.atan2(R[1][0] - R[0][0], -(R[1][1] - R[0][1]));
  P.teleport(R[0][0] + 4, R[0][1] + 4, h0); const vid = V.spawn('sedan', { x: R[0][0], z: R[0][1], heading: h0 }, { driver: 'none' }); P.enter(vid);
  Q.pos = () => { const m = P.position(); return [Math.round(m.x), Math.round(m.z), Math.round(Math.abs(m.kmh || 0))]; };
  for (let i = 0; i < 100 && P.mode() !== 'drive'; i++) await new Promise((r) => setTimeout(r, 100));
  await new Promise((r) => setTimeout(r, wait * 1000)); Q.go = performance.now();
  let wp = 1, stuck = 0, rec = 0; const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), I = T.input;
  const tick = () => { const m = P.position(), kmh = Math.abs(m.kmh || 0); while (wp < R.length - 1 && Math.hypot(R[wp][0] - m.x, R[wp][1] - m.z) < 10) wp++;
    let px = m.x, pz = m.z, rem = 7 + kmh * 0.1, tx = px, tz = pz; for (let i = wp; i < R.length; i++) { const d = Math.hypot(R[i][0] - px, R[i][1] - pz); tx = R[i][0]; tz = R[i][1]; if (d >= rem) { tx = px + (tx - px) * rem / d; tz = pz + (tz - pz) * rem / d; break; } rem -= d; px = tx; pz = tz; }
    const e = wrap(Math.atan2(tx - m.x, -(tz - m.z)) - m.heading), v = Math.abs(e) > 0.4 ? 22 : Math.abs(e) > 0.15 ? 40 : 65; I.clear();
    if (rec > 0) { rec--; I.hold('down'); I.hold(e > 0 ? 'left' : 'right'); } else { if (kmh < v - 2) I.hold('up'); else if (kmh > v + 6) I.hold('down'); if (e > 0.04) I.hold('right'); else if (e < -0.04) I.hold('left'); if (kmh < 2) { if (++stuck > 90) { rec = 60; stuck = 0; } } else stuck = 0; }
    requestAnimationFrame(tick); }; requestAnimationFrame(tick); return Q.t0;
}, [xy(arg('--to', '1874,1767')), arg('--from', '') ? xy(arg('--from', '')) : null, Number(arg('--back', 400)), Number(arg('--wait', 0))]);
await p.waitForTimeout(SEC * 1000);
const { profile: P } = await cdp.send('Profiler.stop'); const q = await p.evaluate(() => window.__Q); await br.close(); await s.close();
const by = new Map(P.nodes.map((n) => [n.id, n])); for (const n of P.nodes) { n.k = n.callFrame.functionName.replace(/\$\d+$/, '') + ' @ ' + src(n.callFrame); for (const c of n.children || []) by.get(c).p = n; }
console.log(`יציאה ב-${((q.go - t0) / 1000).toFixed(1)} · ${q.fr.filter((f) => f[0] > t0).length} פריימים · סוף ${(q.fr.at(-1)[5] || []).join(',')}`);
const ts = []; { let t = 0; for (const d of P.timeDeltas) { t += d; ts.push(tp + t / 1000); } }
const rel = (t) => ((t - t0) / 1000).toFixed(2);
console.log('תוכניות מאז ההתחלה:'); for (const e of q.ev) if (e[0] > t0) console.log(' ', rel(e[0]), e.slice(1).join(' | '));
console.log('טקסטורות גדולות או איטיות:'); { let last = '', n = 0; const L = q.up.map((e) => [rel(e[0]), e.slice(1).join(' | ')]); for (const [t, x] of L) { const k = x.replace(/\d+ מ"ש/, ''); if (k === last) { n++; continue; } if (n) console.log(`     … ועוד ${n}`); n = 0; last = k; console.log('  ' + t, x); } if (n) console.log(`     … ועוד ${n}`); }
console.log(`פריימים מעל ${TH} מ"ש:`);
for (const [a, d, b, t, n, w0] of q.fr) if (a > t0 - 50 && d > TH) {
  const inc = {}; let tot = 0; for (let i = 0; i < ts.length; i++) if (ts[i] >= a && ts[i] < a + d) { const w = P.timeDeltas[i] / 1000, seen = new Set(); let nd = by.get(P.samples[i]); if (/^\((idle|program)/.test(nd.k)) continue; tot += w; for (; nd; nd = nd.p) if (!seen.has(nd.k)) { seen.add(nd.k); inc[nd.k] = (inc[nd.k] || 0) + w; } }
  console.log(`  ${rel(a)} @${w0 ? w0.join(',') : ''}  ${Math.round(d)}מ"ש (JS ${Math.round(tot)}) העלאות ${Math.round(b / 1024)}+${Math.round(t / 1024)}ק"ב/${n} · ` + Object.entries(inc).filter(([k]) => !/^\(root|runFrame|core\/(loop|main|systems)\.js|WebGLRenderer|renderScene|renderObject|WebXR|onAnimation|renderer\./.test(k)).sort((x, y) => y[1] - x[1]).slice(0, 9).map(([k, v]) => `${Math.round(v)} ${k}`).join(' · '));
}
