#!/usr/bin/env node
// פרופיל מעבד לנסיעה (מכונה 91): עלות קבועה לפריים מול תקיעות, 60 השניות הראשונות מול אחר כך, לפי מערכת ולפי פונקציה.
//   node tests/review/cpu_prof.mjs <בנייה בלי מזעור> [--sec 150] [--split 60] [--json קובץ] [--heap קובץ.heapsnapshot] [--q low] [--extra "&x=1"] [--rate 5.2 — האטה קבועה, להשוואה בין בניות]
//   בנייה: npx vite build --minify false --outDir <תיקייה>
// אותה נסיעה ואותה האטה כמו speed.mjs (center). הדגימה מוסיפה עומס: להשוואה בין בניות באותו כלי בלבד.
// "עצמי לפי קובץ" כולל את זמן המנוע (three וכו') אצל הקובץ שלנו שקרא לו (--own), כך שהמחיר נרשם אצל מי שגרם לו.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), DIST = path.resolve(argv[0]);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const SEC = Number(arg('--sec', 150)), SPLIT = Number(arg('--split', 60)), jsonOut = arg('--json', null), Q = arg('--q', 'low'), EXTRA = arg('--extra', '');
const REF = (JSON.parse(fs.readFileSync(path.join(ROOT, 'data/perf/budget.json'), 'utf8')).calib || {}).refMs || 0;
const marks = new Map();
for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js') && !x.startsWith('pack_'))) {
  const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\s*\/\/(?:#region)? (?:\S*?\/)??((?:src|node_modules)\/\S+)/.exec(l); if (r) m.push([i, r[1]]); }); marks.set(f, m);
}
const cache = new Map();
const srcOf = (cf) => {
  const k = cf.url + ':' + cf.lineNumber; if (cache.has(k)) return cache.get(k);
  const f = (cf.url || '').split('/').pop().split('?')[0]; const m = marks.get(f); let s = f || '';
  if (m) for (const [i, p] of m) { if (i <= cf.lineNumber) s = p; else break; }
  s = s.replace(/^src\/(systems\/)?/, '').replace(/^node_modules\//, 'nm/'); cache.set(k, s); return s;
};

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('שגיאה:', e.message));
await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype;
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {};
  const ge = P.getExtension;
  P.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) e[k] = function () {}; } return e; };
});
const cdp = await page.context().newCDPSession(page);
const calib = await page.evaluate(() => {
  const run = () => { const t0 = performance.now(), a = new Float64Array(4096); let s = 0; for (let k = 0; k < 400; k++) for (let i = 0; i < 4096; i++) { a[i] = Math.sin(i * 0.01 + k) * a[(i * 7) & 4095] + 1; s += a[i]; } return [performance.now() - t0, s]; };
  const r = []; for (let i = 0; i < 7; i++) r.push(run()[0]);
  return r.sort((x, y) => x - y)[3];
});
const RATE = arg('--rate', null) ? Number(arg('--rate', 0)) : Math.min(10, Math.max(1.5, REF ? 4 * REF / calib : 4));
await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
const tl = Date.now();
await page.goto(server.url + `?test&run&realidle&keys&kt&nomenu&nosave&rsoft=0&rq=${Q}&tod=12&seed=3${EXTRA}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 600000 });
const loadMs = Date.now() - tl;
await page.mouse.click(320, 180);
await page.waitForTimeout(3000);
await page.evaluate(() => {
  const T = window.__TC3D, A = (i) => T.api(i), P = A('player'), V = A('vehicles'), C = A('city'), W = A('world');
  const posOf = P.position.bind(P); let driving = false;
  P.position = (...x) => { const o = posOf(...x); if (driving && o && P.mode() === 'drive') { o.speed = 25; o.kmh = 90; } return o; };
  const F = window.__F = { at: [], dt: [], heap: [] }; let last = 0;
  const tick = (t) => { if (last) { F.at.push(last); F.dt.push(t - last); F.heap.push(performance.memory ? performance.memory.usedJSHeapSize : 0); } last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const ids = ['city_square', 'old_town_market', 'mall', 'hospital', 'city_square'].map((i) => W.poi(i)).filter(Boolean), pts = [];
  for (let i = 0; i + 1 < ids.length; i++) for (const q of C.route({ x: ids[i].x, z: ids[i].z }, { x: ids[i + 1].x, z: ids[i + 1].z }) || []) pts.push([q[0], q[1]]);
  const a = P.position(), vid = V.nearest(a.x, a.z, 150), v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading);
  window.__GO = new Promise((res) => setTimeout(() => {
    P.enter(vid);
    const go = () => {
      if (P.mode() !== 'drive') return setTimeout(go, 50);
      driving = true; res(); let pi = 0, pos = pts[0].slice(), lt = performance.now(); T.input.hold('up');
      const f = () => {
        const t = performance.now(); let rem = 25 * Math.min(0.25, (t - lt) / 1000); lt = t;
        for (let g = 0; rem > 0 && g < 500; g++) { const n = pts[(pi + 1) % pts.length], d = Math.hypot(n[0] - pos[0], n[1] - pos[1]); if (d <= rem) { rem -= d; pi = (pi + 1) % pts.length; pos = n.slice(); } else { pos[0] += (n[0] - pos[0]) * rem / d; pos[1] += (n[1] - pos[1]) * rem / d; rem = 0; } }
        const n = pts[(pi + 1) % pts.length]; if (P.vehicle()) V.teleport(P.vehicle(), { x: pos[0], z: pos[1], heading: Math.atan2(n[0] - pos[0], -(n[1] - pos[1])) });
        requestAnimationFrame(f);
      };
      f();
    }; go();
  }, 500));
});
await page.evaluate(() => window.__GO);
await cdp.send('Performance.enable');
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: Number(arg('--us', 1000)) });
const t0 = await page.evaluate(() => performance.now());
// --trace: כמה מהזמן הוא דפדפן (סגנון, פריסה, ציור הדף, העברה לקומפוזיטור) ולא קוד שלנו — לכל פריים, בלי הפרופיילר
if (argv.includes('--trace')) {
  const ev = []; cdp.on('Tracing.dataCollected', (e) => { for (const x of e.value) if (x.ph === 'X' && x.dur > 0) ev.push(x); });
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r)), n0 = await page.evaluate(() => window.__F.at.length);
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', categories: 'devtools.timeline,disabled-by-default-devtools.timeline,toplevel,blink,cc,v8,gpu' });
  await page.waitForTimeout(SEC * 1000); const n1 = await page.evaluate(() => window.__F.at.length); await cdp.send('Tracing.end'); await done;
  const main = ev.filter((x) => x.name === 'FireAnimationFrame')[0], M = ev.filter((x) => x.pid === main.pid && x.tid === main.tid).sort((a, b) => a.ts - b.ts || b.dur - a.dur), self = new Map(), st = [];
  for (const x of M) { while (st.length && st[st.length - 1].ts + st[st.length - 1].dur <= x.ts) st.pop(); if (st.length) st[st.length - 1].kid += x.dur; x.kid = 0; st.push(x); }
  for (const x of M) self.set(x.name, (self.get(x.name) || 0) + (x.dur - x.kid) / 1000);
  console.log(`דפדפן, מ"ש לפריים (${n1 - n0} פריימים):`); for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log('  ', (v / (n1 - n0)).toFixed(2), k);
  await browser.close(); await server.close(); process.exit(0);
}
await cdp.send('Profiler.start');
await page.waitForTimeout(SEC * 1000);
const { profile } = await cdp.send('Profiler.stop');
const nav = (await cdp.send('Performance.getMetrics')).metrics.find((x) => x.name === 'NavigationStart').value * 1e6;
const F = await page.evaluate(() => window.__F);
const bb = await page.evaluate(() => { const b = window.__TC3D.blackbox; return b ? b.data().stalls : []; }).catch(() => []);
await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
const heapLive = await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1048576));
if (arg('--heap', null)) { // תמונת זיכרון מלאה, לניתוח ב-heap_by.mjs
  const f = fs.createWriteStream(arg('--heap')); cdp.on('HeapProfiler.addHeapSnapshotChunk', (e) => f.write(e.chunk));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }); await new Promise((r) => f.end(r));
}
await browser.close(); await server.close();

// ---- שיוך כל דגימה לפריים, ולקבוצה: רגיל/ארוך × התחלה/אחר כך ----
const by = new Map(profile.nodes.map((n) => [n.id, n])), par = new Map();
for (const n of profile.nodes) for (const c of n.children || []) par.set(c, n.id);
const info = new Map(); // מזהה צומת → { self, own, sys, chain }
const special = (fn) => fn === '(garbage collector)' || fn === '(program)' || fn === '(idle)' || fn === '(root)';
for (const n of profile.nodes) {
  const cf = n.callFrame, fn = cf.functionName;
  if (special(fn)) { info.set(n.id, { self: fn, own: fn, sys: fn, chain: [] }); continue; }
  let own = null; const chain = [], seen = new Set();
  for (let id = n.id; id != null; id = par.get(id)) {
    const q = by.get(id).callFrame; if (special(q.functionName) || !q.url) continue;
    const s = srcOf(q), key = `${s} · ${q.functionName || '(anon)'}:${q.lineNumber + 1}`;
    if (!own && !s.startsWith('nm/') && !/^(three|vendor)/.test(s)) own = key;
    if (!seen.has(key)) { seen.add(key); chain.push(key); }
  }
  const s = cf.url ? srcOf(cf) : '(מנוע)';
  own = own || s; info.set(n.id, { self: `${s} · ${fn || '(anon)'}`, own, sys: own.split(' ')[0].split('/').slice(0, own.startsWith('core') || own.startsWith('shared') ? 2 : 1).join('/'), chain });
}
const N = F.at.length, grp = (k) => (F.dt[k] > 100 ? 'ארוך' : 'רגיל') + (F.at[k] - t0 < SPLIT * 1000 ? '1' : '2');
const G = {}; for (const g of ['רגיל1', 'רגיל2', 'ארוך1', 'ארוך2']) G[g] = { n: 0, ms: 0, sys: new Map(), own: new Map(), self: new Map(), incl: new Map(), step: new Map(), frame: new Map(), stepF: new Map(), frameF: new Map() };
for (let k = 0; k < N; k++) if (F.at[k] >= t0) { const g = G[grp(k)]; g.n++; g.ms += F.dt[k]; }
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
const per = new Map(); let t = profile.startTime, k = 0;
for (let i = 0; i < profile.samples.length; i++) {
  const d = (profile.timeDeltas[i] || 0) / 1000; t += profile.timeDeltas[i] || 0;
  const ms = (t - nav) / 1000; while (k + 1 < N && ms > F.at[k] + F.dt[k]) k++;
  if (ms < F.at[k] || ms > F.at[k] + F.dt[k]) continue;
  const g = G[grp(k)], x = info.get(profile.samples[i]);
  add(g.sys, x.sys, d); add(g.own, x.own, d); add(g.self, x.self, d); for (const c of x.chain) add(g.incl, c, d); { const ph = x.chain.some((c) => c.includes('· stepOnce')) ? 'step' : x.chain.some((c) => c.includes('core/loop.js · tick')) ? 'frame' : null; if (ph) { add(g[ph], x.own, d); add(g[ph + 'F'], x.own.split(' ')[0], d); } }
  if (F.dt[k] > 100) { let p = per.get(k); if (!p) per.set(k, p = new Map()); add(p, x.own, d); }
}
const top = (m, n, div) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([a, v]) => [a, +(v / div).toFixed(2)]);
const out = { dist: DIST, sec: SEC, rate: RATE, loadMs, heapLive, heapMax: Math.round(Math.max(...F.heap) / 1048576), groups: {}, long: [], stalls: bb.filter((s) => s.ms > 100) };
let gc = 0; for (let i = 1; i < N; i++) if (F.heap[i] < F.heap[i - 1] - 1e6) gc++;
let alloc = 0; for (let i = 1; i < N; i++) if (F.heap[i] > F.heap[i - 1]) alloc += F.heap[i] - F.heap[i - 1];
out.gc = gc; out.allocKBf = Math.round(alloc / 1024 / N);
for (const [n, g] of Object.entries(G)) out.groups[n] = { n: g.n, msAvg: +(g.ms / Math.max(1, g.n)).toFixed(1), sys: top(g.sys, 40, g.n || 1), own: top(g.own, 80, g.n || 1), self: top(g.self, 80, g.n || 1), incl: top(g.incl, 250, g.n || 1), ...Object.fromEntries(['step', 'frame', 'stepF', 'frameF'].map((k) => [k, top(g[k], 70, g.n || 1)])) };
out.long = [...per].map(([i, m]) => ({ t: +((F.at[i] - t0) / 1000).toFixed(1), ms: Math.round(F.dt[i]), top: top(m, 6, 1) })).sort((a, b) => b.ms - a.ms);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out));
console.log(`פי ${RATE.toFixed(2)} · עלייה ${(loadMs / 1000).toFixed(1)} · זיכרון חי ${heapLive} שיא ${out.heapMax} · הקצאות ${out.allocKBf} ק"ב/פריים · GC ${gc}`);
for (const [n, g] of Object.entries(out.groups)) console.log(`${n}: ${g.n} פריימים, ממוצע ${g.msAvg} מ"ש · ` + g.sys.slice(0, 16).map((x) => x.join(' ')).join(' | '));
process.exit(0);
