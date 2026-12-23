#!/usr/bin/env node
// אבחון נסיעה: אילו שיידרים מתקמפלים (חומר, עצם, קריאה) ומה רץ בתוך הפריימים שמעל 100 מ"ש.
//   node tests/review/diag.mjs <תיקיית בנייה בלי מזעור> [--sec 180] [--json קובץ]
//   בנייה: npx vite build --minify false --outDir dist-diag
// אותה נסיעה ואותה האטה כמו speed.mjs (תחנה center). הפרופיילר מוסיף עומס: המספרים להשוואה בין בניות באבחון בלבד.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), DIST = path.resolve(argv[0]);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const SEC = Number(arg('--sec', 180)), jsonOut = arg('--json', null);
const REF = (JSON.parse(fs.readFileSync(path.join(ROOT, 'data/perf/budget.json'), 'utf8')).calib || {}).refMs || 0;
const marks = new Map();
for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js'))) {
  const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\/\/ ((src|node_modules)\/\S+)/.exec(l); if (r) m.push([i, r[1]]); }); marks.set(f, m);
}
const srcOf = (cf) => { const f = (cf.url || '').split('/').pop(); const m = marks.get(f); if (!m || !m.length) return f || '(מנוע)'; let s = f; for (const [i, p] of m) { if (i <= cf.lineNumber) s = p; else break; } return s.replace(/^src\/(systems\/)?/, '').replace(/^node_modules\//, ''); };

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype;
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {};
  const ge = P.getExtension;
  P.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) e[k] = function () {}; } return e; };
  window.__LINK = []; window.__CUR = '';
  const lp = P.linkProgram;
  P.linkProgram = function (x) { window.__LINK.push({ t: performance.now(), via: window.__CUR }); return lp.call(this, x); };
});
const cdp = await page.context().newCDPSession(page);
const calib = await page.evaluate(() => {
  const run = () => { const t0 = performance.now(), a = new Float64Array(4096); let s = 0; for (let k = 0; k < 400; k++) for (let i = 0; i < 4096; i++) { a[i] = Math.sin(i * 0.01 + k) * a[(i * 7) & 4095] + 1; s += a[i]; } return [performance.now() - t0, s]; };
  const r = []; for (let i = 0; i < 7; i++) r.push(run()[0]);
  return r.sort((x, y) => x - y)[3];
});
await cdp.send('Emulation.setCPUThrottlingRate', { rate: Math.min(10, Math.max(1.5, REF ? 4 * REF / calib : 4)) });
await page.goto(server.url + '?test&run&realidle&keys&kt&nomenu&nosave&rsoft=0&rq=low&tod=12&seed=3');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 600000 });
await page.mouse.click(320, 180);
await page.waitForTimeout(3000);
await page.evaluate(() => {
  const T = window.__TC3D, A = (i) => T.api(i), P = A('player'), V = A('vehicles'), C = A('city'), W = A('world');
  const ren = A('render').renderer(), seen = window.__MATS = new Map();
  const pathOf = (o) => { const n = []; for (let x = o; x && n.length < 4; x = x.parent) if (x.name) n.push(x.name); return n.join(' < '); };
  const note = (o) => { if (!o || !o.material) return; for (const m of [].concat(o.material, o.customDepthMaterial || [])) if (!seen.has(m)) seen.set(m, pathOf(o) || o.type); };
  const oc = ren.compile.bind(ren);
  ren.compile = function (s, c, t) { if (s && s.traverse) s.traverse(note); window.__CUR = 'compile'; try { return oc(s, c, t); } finally { window.__CUR = ''; } };
  const rb = ren.renderBufferDirect.bind(ren);
  ren.renderBufferDirect = function (c, s, g, m, o, gr) { if (!seen.has(m)) seen.set(m, pathOf(o) || o.type); window.__CUR = 'draw'; try { return rb(c, s, g, m, o, gr); } finally { window.__CUR = ''; } };
  // נסיעה בקפיצות מאפסת את המהירות — בלי זה המשחק חושב שהשחקן עומד (ראו speed.mjs)
  const posOf = P.position.bind(P); P.position = (...x) => { const o = posOf(...x); if (o && P.mode() === 'drive') { o.speed = 25; o.kmh = 90; } return o; };
  window.__OLD = new Set(ren.info.programs.map((p) => p.cacheKey));
  window.__LINK.length = 0;
  window.__LONG = []; let last = 0;
  const tick = (t) => { if (last && t - last > 100) window.__LONG.push([last, t - last]); last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const ids = ['city_square', 'old_town_market', 'mall', 'hospital', 'city_square'].map((i) => W.poi(i)).filter(Boolean), pts = [];
  for (let i = 0; i + 1 < ids.length; i++) for (const q of C.route({ x: ids[i].x, z: ids[i].z }, { x: ids[i + 1].x, z: ids[i + 1].z }) || []) pts.push([q[0], q[1]]);
  const a = P.position(), vid = V.nearest(a.x, a.z, 150), v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading);
  setTimeout(() => {
    P.enter(vid); let pi = 0, pos = pts[0].slice(), lt = performance.now(); T.input.hold('up');
    const f = () => {
      const t = performance.now(); let rem = 25 * Math.min(0.25, (t - lt) / 1000); lt = t;
      for (let g = 0; rem > 0 && g < 500; g++) { const n = pts[(pi + 1) % pts.length], d = Math.hypot(n[0] - pos[0], n[1] - pos[1]); if (d <= rem) { rem -= d; pi = (pi + 1) % pts.length; pos = n.slice(); } else { pos[0] += (n[0] - pos[0]) * rem / d; pos[1] += (n[1] - pos[1]) * rem / d; rem = 0; } }
      const n = pts[(pi + 1) % pts.length]; if (P.vehicle()) V.teleport(P.vehicle(), { x: pos[0], z: pos[1], heading: Math.atan2(n[0] - pos[0], -(n[1] - pos[1])) });
      requestAnimationFrame(f);
    };
    f();
  }, 500);
});
await cdp.send('Performance.enable');
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 2000 });
const t0 = await page.evaluate(() => performance.now());
await cdp.send('Profiler.start');
await page.waitForTimeout(SEC * 1000);
const { profile } = await cdp.send('Profiler.stop');
const nav = (await cdp.send('Performance.getMetrics')).metrics.find((x) => x.name === 'NavigationStart').value * 1e6;
const R = await page.evaluate(() => {
  const ren = window.__TC3D.api('render').renderer();
  const fresh = ren.info.programs.filter((p) => !window.__OLD.has(p.cacheKey));
  const who = new Map();
  for (const [m, where] of window.__MATS) {
    const pr = ren.properties.has(m) ? ren.properties.get(m).programs : null; if (!pr) continue;
    for (const k of pr.keys()) if (!who.has(k)) who.set(k, `${m.type} "${m.name}" על ${where}`);
  }
  const bb = window.__TC3D.blackbox;
  return { progs: fresh.map((p) => ({ name: p.name, type: p.type, who: who.get(p.cacheKey) || '(לא זוהה)' })), link: window.__LINK, long: window.__LONG, stalls: bb ? bb.data().stalls : [] };
});
await browser.close(); await server.close();

// ---- מה רץ בתוך הפריימים הארוכים ----
const by = new Map(profile.nodes.map((n) => [n.id, n])), par = new Map();
for (const n of profile.nodes) for (const c of n.children || []) par.set(c, n.id);
const self = new Map(), incl = new Map(), perFrame = R.long.map(() => new Map());
let t = profile.startTime;
for (let i = 0; i < profile.samples.length; i++) {
  const d = profile.timeDeltas[i] || 0; t += d;
  const ms = (t - nav) / 1000, k = R.long.findIndex(([s, len]) => ms >= s && ms <= s + len);
  if (k < 0) continue;
  const n = by.get(profile.samples[i]), fn = n.callFrame.functionName;
  if (fn === '(idle)') continue;
  const me = fn === '(garbage collector)' || fn === '(program)' ? fn : `${srcOf(n.callFrame)} · ${fn || '(anon)'}`;
  self.set(me, (self.get(me) || 0) + d / 1000);
  const files = new Set();
  for (let id = profile.samples[i]; id != null; id = par.get(id)) { const q = by.get(id); if (q.callFrame.url) files.add(srcOf(q.callFrame)); }
  for (const f of files) { incl.set(f, (incl.get(f) || 0) + d / 1000); perFrame[k].set(f, (perFrame[k].get(f) || 0) + d / 1000); }
}
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, Math.round(v)]);
const out = {
  dist: DIST, sec: SEC, long100: R.long.length, longMs: Math.round(R.long.reduce((a, l) => a + l[1], 0)),
  programs: R.progs, links: R.link.length, linkVia: R.link.reduce((a, l) => (a[l.via || 'אחר'] = (a[l.via || 'אחר'] || 0) + 1, a), {}),
  linkTimes: [...new Set(R.link.map((l) => Math.round((l.t - t0) / 1000)))],
  self: top(self, 25), incl: top(incl, 30),
  frames: R.long.map(([s, len], i) => ({ t: Math.round((s - t0) / 1000), ms: Math.round(len), links: R.link.filter((l) => l.t >= s && l.t <= s + len).length, top: top(perFrame[i], 6) })).sort((a, b) => b.ms - a.ms),
  stalls: R.stalls.filter((s) => s.ms > 100).map((s) => ({ ms: s.ms, cause: s.cause, what: s.what, sys: s.sys, idle: s.idle, idleKey: s.idleKey, gap: s.gap, dProg: s.dProg })),
};
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
console.log(`פריימים >100: ${out.long100} (${out.longMs} מ"ש) · תוכניות חדשות ${out.programs.length} · link ${out.links} ${JSON.stringify(out.linkVia)} בשניות ${out.linkTimes.join(',')}`);
console.log('קבצים בתוך הפריימים הארוכים (כולל, מ"ש):', out.incl.map((x) => x.join(' ')).join(' | '));
process.exit(0);
