#!/usr/bin/env node
// לאן הולך הזיכרון: ערימת JS אחרי איסוף, ArrayBuffers (לפי מי שמחזיק), טקסטורות, חוצצים ו-render targets בכרטיס, קנבסים ותמונות. r4-stall-gc
// node tests/perf/memsum.mjs [--q low] [--w 1366 --h 768] [--steps 600] [--top 25] [--json f] · ‏TC3D_DIST
import fs from 'node:fs'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d), TOP = +arg('--top', 25);
const srv = await serve(process.env.TC3D_DIST || 'dist', 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: +arg('--w', 1366), height: +arg('--h', 768) } }); p.setDefaultTimeout(600000);
await p.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, bound = new Map(), M = (window.__m = { tex: new Map(), buf: new Map(), rb: new Map(), canv: [], img: [], work: [] });
  const bpp = { 0x8058: 4, 0x8c43: 4, 0x881a: 8, 0x8814: 16, 0x8229: 1, 0x822b: 2, 0x822d: 2, 0x822f: 4, 0x8c3a: 4, 0x8cac: 4, 0x81a6: 4, 0x88f0: 4, 0x8230: 8, 0x822e: 4, 0x81a5: 2, 0x8cad: 8 };
  const wrap = (n, f) => { const o = P[n]; P[n] = function (...a) { f.apply(this, a); return o.apply(this, a); }; };
  let unit = 0; wrap('activeTexture', (u) => { unit = u; }); wrap('bindTexture', (t, x) => { bound.set(unit + ':' + t, x); });
  const reg = (t, lv, f, w, h, d) => { const cube = t >= 0x8515 && t <= 0x851a ? 0x8513 : t, x = bound.get(unit + ':' + cube); if (!x) return; let px = 0, W = w, H = h; for (let i = 0; i < lv; i++) { px += W * H * d; W = Math.max(1, W >> 1); H = Math.max(1, H >> 1); } M.tex.set(x, { w, h, d, lv, f, mb: (px * (bpp[f] || 4) * (cube === 0x8513 ? 6 : 1)) / 1048576 }); };
  wrap('texStorage2D', (t, l, f, w, h) => reg(t, l, f, w, h, 1)); wrap('texStorage3D', (t, l, f, w, h, d) => reg(t, l, f, w, h, d));
  const i2 = P.texImage2D; P.texImage2D = function (t, l, f, w, h) { if (l === 0 && arguments.length >= 9) reg(t, 1, f, w, h, 1); return i2.apply(this, arguments); };
  wrap('deleteTexture', (x) => M.tex.delete(x));
  let vao = null; const el = new Map(), b2 = {}; wrap('bindVertexArray', (v) => { vao = v; });
  wrap('bindBuffer', (t, b) => { if (t === 0x8893) el.set(vao, b); else b2[t] = b; });
  wrap('bufferData', (t, d) => { const b = t === 0x8893 ? el.get(vao) : b2[t]; if (b) M.buf.set(b, typeof d === 'number' ? d : d ? d.byteLength : 0); }); wrap('deleteBuffer', (b) => M.buf.delete(b));
  let rb = null; wrap('bindRenderbuffer', (t, r) => { rb = r; });
  wrap('renderbufferStorage', (t, f, w, h) => M.rb.set(rb, { w, h, s: 1, mb: (w * h * (bpp[f] || 4)) / 1048576 })); wrap('renderbufferStorageMultisample', (t, s, f, w, h) => M.rb.set(rb, { w, h, s, mb: (w * h * Math.max(1, s) * (bpp[f] || 4)) / 1048576 })); wrap('deleteRenderbuffer', (r) => M.rb.delete(r));
  const ce = Document.prototype.createElement; Document.prototype.createElement = function (n) { const e = ce.apply(this, arguments), t = String(n).toLowerCase(); if (t === 'canvas') M.canv.push(new WeakRef(e)); if (t === 'img') M.img.push(new WeakRef(e)); return e; };
  const OC = window.OffscreenCanvas; if (OC) window.OffscreenCanvas = class extends OC { constructor(w, h) { super(w, h); M.canv.push(new WeakRef(this)); } };
  const cb = window.createImageBitmap; window.createImageBitmap = async (...a) => { const b = await cb(...a); M.img.push(new WeakRef(b)); return b; };
  const W0 = window.Worker; window.Worker = class extends W0 { constructor(u, o) { super(u, o); this.__u = String(u); this.__live = true; M.work.push(this); } terminate() { this.__live = false; super.terminate(); } };
  const AC = window.AudioContext && window.AudioContext.prototype.decodeAudioData; M.aud = []; if (AC) BaseAudioContext.prototype.decodeAudioData = function (...a) { const r = AC.apply(this, a); r.then && r.then((b) => M.aud.push(new WeakRef(b)), () => {}); return r; };
});
const c = await p.context().newCDPSession(p), WS = new Map(); c.on('Target.attachedToTarget', (e) => WS.set(e.sessionId, e.targetInfo.url)); c.on('Target.detachedFromTarget', (e) => WS.delete(e.sessionId));
await c.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: false }); const wait = new Map(); let mid = 1;
c.on('Target.receivedMessageFromTarget', (e) => { const m = JSON.parse(e.message); wait.get(m.id)?.(m.result || {}); });
const wsend = (s, method) => new Promise((r) => { const id = mid++; wait.set(id, r); setTimeout(() => r({}), 20000); c.send('Target.sendMessageToTarget', { sessionId: s, message: JSON.stringify({ id, method }) }).catch(() => r({})); });
const t0 = Date.now();
await p.goto(`${srv.url}?test&realidle&nosave&nomenu&tod=12&seed=3&rq=${arg('--q', 'low')}`); await p.waitForFunction(() => document.body.dataset.state === 'ready');
await p.evaluate(async (n) => { const T = window.__TC3D; for (let i = 0; i < n; i += 60) { T.stepOnly(60); T.render(); await new Promise((r) => setTimeout(r, 150)); } }, +arg('--steps', 600));
await p.waitForTimeout(4000);
await c.send('HeapProfiler.enable'); await c.send('HeapProfiler.collectGarbage'); await c.send('HeapProfiler.collectGarbage'); const H = await c.send('Runtime.getHeapUsage');
const ev = async (expr) => { const r = await c.send('Runtime.evaluate', { expression: expr }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result.objectId; };
const all = async (expr) => (await c.send('Runtime.queryObjects', { prototypeObjectId: await ev(expr) })).objects.objectId;
const pb = "(()=>{let o=null;__TC3D.api('render').scene().traverse(x=>{if(!o&&x.isMesh&&x.geometry.attributes.position.isBufferAttribute)o=x;});return o;})()";
const up = (e, k) => `(()=>{let q=${e};while(Object.getPrototypeOf(q)&&!Object.prototype.hasOwnProperty.call(q,'${k}'))q=Object.getPrototypeOf(q);return q;})()`;
const geo = await all(up(`Object.getPrototypeOf(${pb}.geometry)`, 'computeBoundingSphere'));
const r = (await c.send('Runtime.callFunctionOn', { objectId: geo, returnByValue: true, arguments: [{ objectId: geo }, { value: TOP }], functionDeclaration: `function(geos, TOP) {
  const MB = 1048576, T = window.__TC3D, R = T.api('render'), ren = R.renderer(), sc = R.scene(), own = new Map(), nm = new Map(), M = window.__m, inScene = new Set();
  const path = (o) => { const a = []; for (let q = o; q && a.length < 4; q = q.parent) if (q.name) a.push(q.name); return a.slice(0, 2).join(' < ') || o.type; };
  const tnames = new Map(), put = (t, n) => { if (t && t.isTexture) { if (ren.properties.has(t)) { const g = ren.properties.get(t).__webglTexture; if (g && !tnames.has(g)) tnames.set(g, (t.name ? t.name + ' · ' : '') + n); } for (const im of [].concat(t.image || [])) if (im && im.data && im.data.buffer) own.set(im.data.buffer, 'טקסטורת נתונים · ' + n + ' ' + im.width + '×' + im.height); } };
  sc.traverse((o) => { if (o.geometry) { nm.set(o.geometry, path(o)); inScene.add(o.geometry); } if (o.instanceMatrix) own.set(o.instanceMatrix.array.buffer, 'מופעים · ' + path(o)); for (const m of [].concat(o.material || [])) { for (const k in m) put(m[k], path(o) + '.' + k); for (const k in m.uniforms || {}) put(m.uniforms[k].value, path(o) + '.' + k); const u = ren.properties.has(m) && ren.properties.get(m).uniforms; for (const k in u || {}) put(u[k].value, path(o) + '.' + k); } });
  for (const g of geos) { if (!g.attributes) continue; const n = (inScene.has(g) ? 'גאומטריה · ' + nm.get(g) : 'גאומטריה לא בסצנה · ' + (g.name || g.type)); for (const a of [...Object.values(g.attributes), g.index]) { const q = a && (a.array || (a.data && a.data.array)); if (q && q.buffer && !own.has(q.buffer)) own.set(q.buffer, n); } const bt = g.boundsTree; if (bt) { for (const x of bt._roots || []) own.set(x.buffer || x, 'BVH · ' + (nm.get(g) || g.name || g.type)); if (bt._indirectBuffer) own.set(bt._indirectBuffer.buffer, 'BVH · ' + (nm.get(g) || g.type)); } }
  const grp = {}, kind = {}; let abMB = 0; for (const [b, n] of own) { const mb = b.byteLength / MB; abMB += mb; const e = (grp[n] ||= { mb: 0, n: 0 }); e.mb += mb; e.n++; const k = (kind[n.split(' · ')[0]] ||= { mb: 0, n: 0 }); k.mb += mb; k.n++; }
  const top = (o, k) => Object.entries(o).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.mb - a.mb).slice(0, k), sum = (a) => a.reduce((s, x) => s + x.mb, 0);
  const tex = [...M.tex].map(([g, t]) => ({ ...t, n: (tnames.get(g) || '?') + ' ' + t.w + '×' + t.h + (t.d > 1 ? '×' + t.d : '') + ' רמות ' + t.lv })), canv = M.canv.map((w) => w.deref()).filter(Boolean).map((q) => ({ n: q.width + '×' + q.height, mb: q.width * q.height * 4 / MB })), img = M.img.map((w) => w.deref()).filter((q) => q && (q.naturalWidth || q.width)).map((q) => ({ n: (q.naturalWidth || q.width) + '×' + (q.naturalHeight || q.height) + ' ' + String(q.src || 'bitmap').slice(-40), mb: (q.naturalWidth || q.width) * (q.naturalHeight || q.height) * 4 / MB })), rb = [...M.rb.values()].map((x) => ({ n: x.w + '×' + x.h + '×' + x.s, mb: x.mb })), aud = M.aud.map((w) => w.deref()).filter(Boolean);
  return { ab: { mb: abMB, n: own.size }, kind: top(kind, 12), grp: top(grp, TOP), tex: { mb: sum(tex), n: tex.length, top: top(Object.fromEntries(tex.map((t, i) => [t.n + ' #' + i, { mb: t.mb, n: 1 }])), TOP) }, rb: { mb: sum(rb), l: rb }, buf: { mb: [...M.buf.values()].reduce((a, b) => a + b, 0) / MB, n: M.buf.size }, canv: { mb: sum(canv), n: canv.length, top: canv.sort((a, b) => b.mb - a.mb).slice(0, 12) }, img: { mb: sum(img), n: img.length, top: img.sort((a, b) => b.mb - a.mb).slice(0, 8) }, aud: { mb: aud.reduce((s, b) => s + b.length * b.numberOfChannels * 4, 0) / MB, n: aud.length }, work: M.work.map((w) => w.__u.slice(-40) + (w.__live ? '' : ' (נסגר)')), prog: ren.info.programs.length, geos: ren.info.memory.geometries, px: ren.getPixelRatio() };
}` })).result.value;
const wk = []; for (const [s, u] of WS) { await wsend(s, 'HeapProfiler.collectGarbage'); const h = await wsend(s, 'Runtime.getHeapUsage'); wk.push({ u: u.split('/').pop(), used: (h.usedSize || 0) / 1048576, total: (h.totalSize || 0) / 1048576, back: (h.backingStorageSize || 0) / 1048576 }); }
if (arg('--snap', '')) { const fd = fs.openSync(arg('--snap'), 'w'); c.on('HeapProfiler.addHeapSnapshotChunk', (e) => fs.writeSync(fd, e.chunk)); await c.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }); fs.closeSync(fd); }
if (!r) throw new Error('אין תוצאה');
r.heap = { used: H.usedSize / 1048576, total: H.totalSize / 1048576, backing: (H.backingStorageSize || 0) / 1048576, embedder: (H.embedderHeapUsedSize || 0) / 1048576 };
const f = (x) => x.toFixed(1).padStart(7);
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} שנ' · ערימת JS ${f(r.heap.used)} (תפוס ${f(r.heap.total)}) · backing ${f(r.heap.backing)} · ArrayBuffers ${f(r.ab.mb)} (${r.ab.n}) · טקסטורות ${f(r.tex.mb)} (${r.tex.n}) · חוצצים בכרטיס ${f(r.buf.mb)} (${r.buf.n}) · renderbuffers ${f(r.rb.mb)} · קנבסים ${f(r.canv.mb)} (${r.canv.n}) · תמונות ${f(r.img.mb)} (${r.img.n}) · קול ${f(r.aud.mb)} (${r.aud.n}) · תוכניות ${r.prog}`);
r.wk = wk; console.log('Workers חיים (ערימה בשימוש / תפוסה / backing):'); for (const w of wk) console.log(f(w.used), f(w.total), f(w.back), w.u); console.log('סוגי ArrayBuffer:'); for (const k of r.kind) console.log(f(k.mb), k.n, k.name);
for (const [k, l] of [['בעלים', r.grp], ['טקסטורות', r.tex.top], ['קנבסים', r.canv.top]]) { console.log(k + ':'); for (const x of l.slice(0, 14)) console.log(f(x.mb), x.n0 || '', x.name || x.n); }
fs.writeFileSync(arg('--json', '/dev/null'), JSON.stringify(r)); await br.close(); process.exit(0);
