#!/usr/bin/env node
// העצירה ביציאה מהרכב (r7-fast): נוסעים אל בית, עוצרים ויוצאים עם E כמו שחקן, בלולאה האמיתית, מעבד מואט ובלי רסטור.
// לכל מקום: הפריימים הארוכים אחרי היציאה, ומה רץ בתוכם — פונקציות (‎--prof, בנייה בלי מזעור), קומפילציות, העלאות וציורים ראשונים.
//   node tests/perf/exit_car.mjs [--dist dir] [--q low] [--cpu 4] [--at neighbor,home,down,villa] [--rep 2] [--prof] [--sec 5] [--th 120]
// --multi — ציורי האצווה (הרכבים הרחוקים) מתבצעים באמת: בענן זה מה שמראה את הציור הראשון. --first — כל צירוף שמצויר לראשונה (first_draw.mjs)
// --th — נכשל (קוד 1) אם פריים אחרי יציאה ארוך מזה. מריצים לבד.
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { installFirstDraw } from './first_draw.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low'), CPU = Number(arg('--cpu', 4)), REP = Number(arg('--rep', 2)), PROF = argv.includes('--prof'), SEC = Number(arg('--sec', 5)), TH = Number(arg('--th', 0));
const AT = arg('--at', 'neighbor,home,down').split(',');
const server = await serve(arg('--dist', process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(400000);
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(({ DRAW, MULTI }) => {
  const X = window.__X = { fr: [], gl: [] }, P = WebGL2RenderingContext.prototype;
  let last = 0; const tick = (t) => { const n = performance.now(); if (last) X.fr.push([last, n - last]); last = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  const size = (a) => { for (const v of a) { if (v && v.byteLength) return v.byteLength; if (v && v.width && v.height) return v.width * v.height * 4; } return 0; };
  for (const k of ['linkProgram', 'compileShader', 'getProgramParameter', 'getProgramInfoLog', 'getActiveUniform', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'texImage3D', 'texSubImage3D', 'texStorage3D', 'bufferData', 'bufferSubData', 'generateMipmap', 'readPixels', 'getParameter', 'renderbufferStorageMultisample', 'checkFramebufferStatus']) {
    const o = P[k]; P[k] = function (...a) { const t = performance.now(), r = o.apply(this, a), d = performance.now() - t, b = size(a); if (d > 1 || b > 200000 || k === 'linkProgram') X.gl.push([t, d, k, b]); return r; };
  }
  if (!DRAW) for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) P[k] = function () {};
  if (!DRAW && !MULTI) { const ge = P.getExtension; P.getExtension = function (n) { const e = ge.call(this, n); if (e && /multi_draw/i.test(n) && !e.__off) { e.__off = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) e[k] = function () {}; } return e; }; }
}, { DRAW: argv.includes('--draw'), MULTI: argv.includes('--multi') });
if (argv.includes('--first')) await page.addInitScript(installFirstDraw, { stub: argv.includes('--draw') ? '' : argv.includes('--multi') ? 'plain' : 'all' });
await page.goto(server.url + `?test&run&realidle&nosave&nomenu&rq=${Q}&rsoft=0&rweak=1&tod=12&seed=3${arg('--params', '')}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready');
const ready = await page.evaluate(() => performance.now());
const cdp = await page.context().newCDPSession(page);
if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
await cdp.send('Performance.enable'); if (PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); }
if (!argv.includes('--mute')) { await page.keyboard.press('KeyC', { delay: 80 }); await page.mouse.click(300, 200); } // הקלט הראשון פותח את השמע; --mute — E הוא הקלט הראשון
await page.waitForTimeout(4000);
// --trace: מה הדפדפן עצמו עושה במשימות הארוכות (פריסה, סגנון, איסוף זבל, פענוח) — לא רואים בפרופיל של JS
const TR = argv.includes('--trace'), tev = [];
if (TR) {
  cdp.on('Tracing.dataCollected', (e) => { for (const x of e.value) if (x.dur > 8000 || x.name === 'thread_name') tev.push(x); });
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'toplevel', 'blink', 'cc', 'gpu', 'v8', 'disabled-by-default-v8.gc', 'webaudio', 'disabled-by-default-devtools.timeline.stack', 'blink.user_timing', 'gpu.angle', 'gpu.service', 'disabled-by-default-gpu.service', 'gpu.decoder', 'disabled-by-default-gpu.decoder'] } });
  await page.evaluate(() => { window.__t0 = performance.now(); console.timeStamp('x'); });
}
const spot = (n) => page.evaluate((n) => {
  const T = window.__TC3D, H = T.api('home');
  const d = n === 'neighbor' ? H.neighbor.poi().door : n === 'home' ? H.info().door : n === 'down' ? { x: 1874, z: 1767 } : { x: Number(n.split(':')[0]), z: Number(n.split(':')[1]) };
  const r = (T.api('city').nearestRoad || (() => null))(d.x, d.z); return { x: d.x, z: d.z, r };
}, n);
const SKIP = /^(\(root|tick@|now@|runFrame|frame@game|lm\.|stepOnce|WebGLRenderer|render(er\.|Object|Scene)|osc@|create[A-Z]\w+@:0)/;
// מה רץ בחוט הראשי בפריים אחד, לפי הפרופיל
function inFrame(prof, base, t, d) {
    const nodes = new Map(prof.nodes.map((x) => [x.id, x])), par = new Map(); for (const x of prof.nodes) for (const c of x.children || []) par.set(c, x.id);
    const nm = (id) => { const c = nodes.get(id).callFrame; return `${c.functionName || '(anon)'}@${(c.url || '').split('/').pop().replace(/-[\w-]{8}\.js.*$/, '')}:${c.lineNumber + 1}`; };
    let q = prof.startTime; const tot = new Map(), self = new Map(), a = base + t * 1000, z = a + d * 1000;
    for (let k = 0; k < prof.samples.length; k++) { q += prof.timeDeltas[k]; if (q < a || q > z) continue; const dt = (prof.timeDeltas[k + 1] || 0) / 1000; let id = prof.samples[k]; self.set(nm(id), (self.get(nm(id)) || 0) + dt); const seen = new Set(); while (id) { const w = nm(id); if (!seen.has(w)) { seen.add(w); tot.set(w, (tot.get(w) || 0) + dt); } id = par.get(id); } }
    const f = (m, c) => [...m].sort((x, y) => y[1] - x[1]).filter(([k, v]) => v > 2 && !SKIP.test(k)).slice(0, c).map(([k, v]) => `${v.toFixed(0)} ${k}`).join(' · ');
    console.log(`      כולל: ${f(tot, 26)}\n      עצמי: ${f(self, 10)}`);
}
// --walk bakery,cafe — הליכה בעיר: עומדים 39 מ' מול הדלת 6 שנ', הולכים אליה (W) ועומדים מולה, ואז 40 מ' לאורך המדרכה
const WALK = arg('--walk', '').split(',').filter(Boolean);
for (const br of WALK) {
  const w = await page.evaluate(async (br) => { const T = window.__TC3D, P = T.api('player'), D = T.api('city').inside().doors(), s = D.find((q) => q.brand === br) || D[Number(br) || 0]; if (P.mode() === 'drive') P.exit(); P.teleport(s.x + s.nx * 39, s.z + s.nz * 39, Math.atan2(-s.nx, s.nz)); return { x: s.x, z: s.z, brand: s.brand }; }, br);
  await page.waitForTimeout(6000);
  await page.evaluate(() => { window.__X.fr.length = 0; window.__X.gl.length = 0; window.__tw = performance.now(); window.__TC3D.input.hold('up'); });
  if (PROF) await cdp.send('Profiler.start');
  await page.waitForTimeout(15000);
  const r = await page.evaluate(() => { const T = window.__TC3D, p = T.api('player').position(); T.input.clear(); return { fr: window.__X.fr.filter((f) => f[1] > 80).map((f) => [Math.round(f[0] - window.__tw), Math.round(f[1])]), tw: window.__tw, n: window.__X.fr.length, mx: Math.max(...window.__X.fr.map((f) => f[1])), p: [p.x, p.z], pg: T.api('render').renderer().info.programs.length, first: window.__FD ? window.__FD.take(window.__tw).filter((e) => e.kind !== 'מצב').map((e) => `${Math.round(e.t - window.__tw)}:${e.prog}`) : [] }; });
  console.log(`הליכה אל ${w.brand}: נשארו ${Math.hypot(r.p[0] - w.x, r.p[1] - w.z).toFixed(0)} מ' · ${r.n} פריימים · מרבי ${r.mx.toFixed(0)} · מעל 80: ${JSON.stringify(r.fr)} · ציורים ראשונים: ${r.first.join(' ') || 'אין'}`);
  if (PROF) { const pr = (await cdp.send('Profiler.stop')).profile, base = (await cdp.send('Performance.getMetrics')).metrics.find((x) => x.name === 'NavigationStart').value * 1e6; for (const [t, d] of r.fr.sort((a, c) => c[1] - a[1]).slice(0, 5)) { console.log(`   @${t}: ${d} מ"ש`); inFrame(pr, base, t + r.tw, d); } }
}
let worst = 0;
for (const n of WALK.length ? [] : AT) for (let i = 0; i < REP; i++) {
  const s = await spot(n);
  // רכב של השחקן, 60 מ' מהדלת על הכביש: נוסע קצת, עומד 2 שנ' (הנהג ברכב), ואז ליד הבית
  await page.evaluate(([s]) => {
    const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player');
    let id = P.vehicle && P.vehicle(); if (id && id.id) id = id.id;
    if (P.mode() !== 'drive') { if (!window.__car) window.__car = V.spawn('sedan', { x: s.x + 60, z: s.z + 60, heading: 0 }); P.enter(window.__car, true); }
    P.teleport(s.x + 60, s.z + 60, 0);
  }, [s]);
  await page.waitForTimeout(2500);
  await page.evaluate(([s]) => { const T = window.__TC3D; T.api('player').teleport(s.r ? (s.r.x ?? s.x + 9) : s.x + 9, s.r ? (s.r.z ?? s.z + 9) : s.z + 9, 0); }, [s]);
  await page.waitForTimeout(3000);
  if (PROF) await cdp.send('Profiler.start');
  const b = await page.evaluate(() => { const T = window.__TC3D, i = T.api('render').renderer().info; const q = { t: performance.now(), pg: i.programs.length, tx: i.memory.textures, ge: i.memory.geometries, mode: T.api('player').mode() }; window.__X.fr.length = 0; window.__X.gl.length = 0; return q; });
  await page.keyboard.press('KeyE'); // במצב בדיקה המשחק לא שומע את המקלדת: זו המחווה לשמע, והפעולה עצמה בקלט הווירטואלי
  await page.evaluate(() => { const I = window.__TC3D.input; I.hold('use'); setTimeout(() => I.release('use'), 150); });
  await page.waitForTimeout(SEC * 1000);
  const e = await page.evaluate(() => { const T = window.__TC3D, i = T.api('render').renderer().info, p = T.api('player').position(); return { fr: window.__X.fr.slice(), gl: window.__X.gl.slice(), pg: i.programs.length, tx: i.memory.textures, ge: i.memory.geometries, mode: T.api('player').mode(), p: [p.x | 0, p.z | 0], names: i.programs.slice(-6).map((x) => x.name || x.type), now: performance.now() }; });
  const top = e.fr.filter((f) => f[1] > 50).sort((a, c) => c[1] - a[1]).slice(0, 6);
  const mx = top.length ? top[0][1] : 0; worst = Math.max(worst, mx);
  console.log(`\n@${b.t.toFixed(0)} ${n} #${i + 1} (${s.x | 0},${s.z | 0}) ${b.mode}→${e.mode} [${e.p}]: מרבי ${mx.toFixed(0)} מ"ש · תוכניות ${b.pg}→${e.pg} · טקסטורות ${b.tx}→${e.tx} · גאומטריות ${b.ge}→${e.ge}`);
  if (argv.includes('--first')) for (const x of await page.evaluate((t) => window.__FD.take(t), i || n !== AT[0] ? b.t - 5600 : 0)) if (x.t > ready) console.log(`   ציור ראשון (${x.kind}) @${(x.t - b.t).toFixed(0)} ${x.prog}${x.multi ? ' [multi]' : ''} ${x.sig} · ${x.lay} · ${x.state}`);
  let prof = null, base = 0;
  if (PROF) { prof = (await cdp.send('Profiler.stop')).profile; const m = (await cdp.send('Performance.getMetrics')).metrics.find((x) => x.name === 'NavigationStart').value * 1e6; base = m; }
  for (const [t, d] of top.slice(0, Number(arg('--show', 2)))) {
    const g = e.gl.filter((x) => x[0] >= t && x[0] <= t + d), by = {}; for (const [, ms, k, by2] of g) { const q = by[k] || (by[k] = [0, 0, 0]); q[0]++; q[1] += ms; q[2] += by2; }
    console.log(`   @${(t - b.t).toFixed(0)}: ${d.toFixed(0)} מ"ש  GL: ${Object.entries(by).map(([k, v]) => `${k}×${v[0]} ${v[1].toFixed(0)}ms ${(v[2] / 1e6).toFixed(1)}MB`).join(' · ') || '-'}`);
    if (!prof) continue;
    inFrame(prof, base, t, d);
  }
}
if (TR) {
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); await done;
  const main = tev.filter((x) => x.name === 'thread_name' && x.args.name === 'CrRendererMain').map((x) => `${x.pid}/${x.tid}`);
  const nav = (await cdp.send('Performance.getMetrics').catch(() => ({ metrics: [] }))).metrics.find((x) => x.name === 'NavigationStart');
  const M = tev.filter((x) => x.dur && main.includes(`${x.pid}/${x.tid}`)), big = M.filter((x) => /RunTask|ThreadControllerImpl::RunTask/.test(x.name) && x.dur > 150000 && !/ThreadController/.test(x.name) || (x.name === 'ThreadControllerImpl::RunTask' && x.dur > 150000)).sort((a, b) => b.dur - a.dur).slice(0, 8);
  for (const b of big) { console.log(`\nמשימה ${(b.dur / 1000).toFixed(0)} מ"ש @${nav ? ((b.ts - nav.value * 1e6) / 1000).toFixed(0) : b.ts}`); for (const x of M.filter((y) => y !== b && y.ts >= b.ts && y.ts + y.dur <= b.ts + b.dur + 10).sort((a, c) => c.dur - a.dur).slice(0, 14)) console.log(`    ${(x.dur / 1000).toFixed(0)} ${x.name} ${JSON.stringify(x.args || {}).slice(0, 160)}`);
    // מה רץ באותו זמן בתהליך הכרטיס
    const th = new Map(tev.filter((x) => x.name === 'thread_name').map((x) => [`${x.pid}/${x.tid}`, x.args.name]));
    for (const x of tev.filter((y) => y.dur && y.ts < b.ts + b.dur && y.ts + y.dur > b.ts && /Gpu|GPU|Viz/.test(th.get(`${y.pid}/${y.tid}`) || '')).sort((a, c) => c.dur - a.dur).slice(0, 24)) console.log(`    [${th.get(`${x.pid}/${x.tid}`)}] ${(x.dur / 1000).toFixed(0)} ${x.name} ${JSON.stringify(x.args || {}).slice(0, 200)}`);
  }
}
if (errs.length) console.log('שגיאות:', errs.slice(0, 5));
await browser.close(); await server.close();
if (TH && worst > TH) { console.log(`✗ ${worst.toFixed(0)} > ${TH}`); process.exit(1); }
process.exit(0);
