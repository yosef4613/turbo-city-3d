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
await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(arg('--rate', 0)) || 5.2 });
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
  window.__N = 0; const tick = (t) => { window.__N++; if (last && t - last > 100) window.__LONG.push([last, t - last]); last = t; requestAnimationFrame(tick); };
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
  return { nframes: window.__N, progs: fresh.map((p) => ({ name: p.name, type: p.type, who: who.get(p.cacheKey) || '(לא זוהה)' })), link: window.__LINK, long: window.__LONG, stalls: bb ? bb.data().stalls : [] };
});
await browser.close(); await server.close();

// ---- מה רץ בתוך הפריימים הארוכים ----
const by = new Map(profile.nodes.map((n) => [n.id, n])), par = new Map();
for (const n of profile.nodes) for (const c of n.children || []) par.set(c, n.id);
// לכל דגימה: "בעל הבית" — הפונקציה של המשחק (src/) הקרובה ביותר לעלה, חוץ מהלולאה עצמה
const SKIP = /core\/(loop|main|systems|idle)\.js|three|node_modules/;
const owner = (id) => {
  const leaf = by.get(id).callFrame;
  if (leaf.functionName === '(garbage collector)') return 'איסוף זבל (GC)';
  if (leaf.functionName === '(program)') return 'מחוץ ל-JS (program: דפדפן / GL / המתנה)';
  for (let i = id; i != null; i = par.get(i)) { const c = by.get(i).callFrame; if (!c.url) continue; const f = srcOf(c); if (!SKIP.test(f) && !/\.js$/.test(f) === false && !/^(game|three|micro)-/.test(f)) return `${f} · ${c.functionName || '(anon)'}${leaf.url ? '' : ' → ' + leaf.functionName}`; }
  return `${srcOf(leaf)} · ${leaf.functionName || '(anon)'}`;
};
const per = R.long.map(() => new Map());
let t = profile.startTime;
for (let i = 0; i < profile.samples.length; i++) {
  const d = profile.timeDeltas[i] || 0; t += d;
  const ms = (t - nav) / 1000, k = R.long.findIndex(([s, len]) => ms >= s && ms <= s + len);
  if (k < 0 || ['(idle)', '(program)'].includes(by.get(profile.samples[i]).callFrame.functionName)) continue; // (program) — גם זמן ההאטה עצמה
  const o = owner(profile.samples[i]); per[k].set(o, (per[k].get(o) || 0) + d / 1000);
}
const frames = R.long.map(([s, len], i) => ({ t: Math.round((s - t0) / 1000), ms: Math.round(len), links: R.link.filter((l) => l.t >= s && l.t <= s + len).length, top: [...per[i]].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => [k, Math.round(v)]) }));
const out = { dist: DIST, sec: SEC, frames, programs: R.progs };
const sum = (list, title) => {
  const by2 = new Map();
  for (const f of list) { const k = f.top[0] ? f.top[0][0] : '?'; const b = by2.get(k) || { n: 0, ms: 0, max: 0, t: [] }; b.n++; b.ms += f.ms; b.max = Math.max(b.max, f.ms); b.t.push(f.t); by2.set(k, b); }
  console.log(`${title}: ${list.length} פריימים >100 (${list.reduce((a, f) => a + f.ms, 0)} מ"ש), לפי מה שרץ הכי הרבה בפריים:`);
  for (const [k, b] of [...by2].sort((a, b2) => b2[1].n - a[1].n).slice(0, 10)) console.log(`   ${b.n}× · מרבי ${b.max} · ${k} · t=${b.t.slice(0, 5).join(',')}`);
};
sum(frames.filter((f) => f.t < 60), '60 השניות הראשונות');
sum(frames.filter((f) => f.t >= 60), 'אחר כך');
console.log(`תוכניות שיידר חדשות בנסיעה: ${R.progs.length}`);
// עלות לפריים לפי קובץ ופונקציה (self, כל הריצה) — להשוואה בין בניות
const perFile = new Map(), perFn = new Map();
for (let i = 0; i < profile.samples.length; i++) {
  const c = by.get(profile.samples[i]).callFrame, d = (profile.timeDeltas[i] || 0) / 1000;
  if (c.functionName === '(idle)' || c.functionName === '(program)') continue;
  const f = c.functionName === '(garbage collector)' ? 'GC' : c.url ? srcOf(c) : 'מנוע';
  perFile.set(f, (perFile.get(f) || 0) + d); perFn.set(`${f}·${c.functionName}`, (perFn.get(`${f}·${c.functionName}`) || 0) + d);
}
out.nframes = R.nframes;
out.perFrameFile = Object.fromEntries([...perFile].map(([k, v]) => [k, +(v / R.nframes).toFixed(3)]));
out.perFrameFn = Object.fromEntries([...perFn].sort((a, b) => b[1] - a[1]).slice(0, 80).map(([k, v]) => [k, +(v / R.nframes).toFixed(3)]));
console.log(`פריימים ${R.nframes} · מ"ש JS לפריים ${([...perFile.values()].reduce((a, b) => a + b, 0) / R.nframes).toFixed(1)}`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
process.exit(0);
