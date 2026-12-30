#!/usr/bin/env node
// כלי המעברים (r4-stall-doors, מכונה 46): כל רגע של מעבר במשחק — עליית המשחק, כניסה/יציאה מכל פנים, קפיצת F4,
// תחילת משימה, שינוי איכות — מפורק לזמנים, עם האטת מעבד (ברירת מחדל 4x) ובלי הציור עצמו.
// node tests/perf/doors.mjs [--q low] [--cpu 4] [--seg load,mall,terminal,garage,home,house8,houseup,skytower,warp,warpin,mission,jobs,talk,film,quality]
//                           [--missions m01,m02] [--jobs delivery,taxi]
//                           [--approach 8] [--draw] [--prof] [--json out.json] [--dist dir]
//                           [--stage 1..5] [--place compound|old|showroom|fast|branch] [--home 1..8] [--homeint 1..8]
// · --stage — שלב המוסך (growth.setStage), --place — איזה מקום במוסך; --home — רמות בית השחקן (home.setLevels, חוץ ופנים)
// · הלולאה האמיתית רצה (‏?test&run&realidle), לא צעדים ידניים — כך שהחסימות הן מה שהשחקן מרגיש.
// · בלי --draw: קריאות הציור (draw*/clear/blit) לא מבוצעות — SwiftShader לא מצייר; כל השאר (JS, העלאות, קומפילציה) אמיתי.
// · זמני GL נמדדים בנפרד: comp — קומפילציה והמתנה לתוכנית, up — העלאת מאגרים וטקסטורות, read — קריאה חזרה.
// · חסימה = משימה ארוכה אחת בחוט הראשי (PerformanceObserver longtask, מ-50 מ"ש). blk — החסימה הארוכה; js — בלי זמן GL שבתוכה.
// · --approach N — השחקן עומד N שניות ליד הבניין (~70 מ') לפני הכניסה (כמו נסיעה אליו); 0 — כניסה "קרה" (קפיצת F4).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low'), CPU = Number(arg('--cpu', 4)), APPROACH = Number(arg('--approach', 8)), DRAW = argv.includes('--draw'), PROF = argv.includes('--prof');
const SEGS = arg('--seg', 'load,mall,terminal,garage,home,house8,skytower,warp,mission,quality').split(',');
const DIST = path.resolve(arg('--dist', process.env.TC3D_DIST || path.join(ROOT, 'dist')));
const OUT = arg('--json', null);
const EXTRA = arg('--params', '');
const STAGE = Number(arg('--stage', 0)), HOME = Number(arg('--home', 0)), HOMEINT = Number(arg('--homeint', HOME));
const GPLACE = arg('--place', STAGE >= 4 ? 'compound' : '');

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errs = [], warns = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') warns.push(m.text().slice(0, 160)); });
let reqs = 0, bytes = 0;
page.on('response', async (r) => { reqs++; try { bytes += Number(r.headers()['content-length'] || 0) || (await r.body()).length; } catch { /* */ } });

await page.addInitScript(({ DRAW }) => {
  const D = window.__DOORS = { long: [], gl: { comp: 0, up: 0, read: 0 }, glEv: [], raf: [], marks: [] };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) D.long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch { /* */ }
  let last = 0;
  const tick = (t) => { if (last) { const g = t - last; if (g > 40) D.raf.push([last, g]); } last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const P = WebGL2RenderingContext.prototype;
  const wrap = (names, cat) => { for (const n of names) { const f = P[n]; if (!f) continue; P[n] = function () { const t0 = performance.now(); const r = f.apply(this, arguments); const d = performance.now() - t0; D.gl[cat] += d; if (d > 2) D.glEv.push([t0, d, cat]); return r; }; } };
  wrap(['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation'], 'comp');
  wrap(['bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'texStorage2D', 'texStorage3D', 'generateMipmap', 'copyTexSubImage2D'], 'up');
  wrap(['readPixels', 'getBufferSubData', 'finish', 'clientWaitSync', 'getError', 'checkFramebufferStatus'], 'read');
  // גם multiDraw (BatchedMesh): בלי זה SwiftShader הידר וצייר באמת, והעצירה שלו (170–200 מ"ש) נראתה כמו "קוד של הדפדפן"
  if (!DRAW) { const ge = P.getExtension; P.getExtension = function (n) { const x = ge.call(this, n); if (x && n === 'WEBGL_multi_draw') { const X = Object.getPrototypeOf(x); for (const k of Object.getOwnPropertyNames(X)) if (/^multiDraw/.test(k)) X[k] = function () {}; } return x; }; }
  if (!DRAW) for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'clearBufferfv', 'clearBufferiv', 'clearBufferuiv', 'clearBufferfi', 'blitFramebuffer']) P[n] = function () {};
}, { DRAW });

const cdp = await page.context().newCDPSession(page);
if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
const marks = new Map();
if (PROF) {
  for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js'))) {
    const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\/\/#region (\S+)/.exec(l) || /^\/\/ (src\/\S+|node_modules\/\S+)/.exec(l); if (r) m.push([i + 1, r[1]]); }); marks.set(f, m);
  }
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 });
}
const srcOf = (url, line) => { const f = (url || '').split('/').pop().split('?')[0]; const m = marks.get(f); if (!m || !m.length) return f || '(native)'; let s = f; for (const [i, p] of m) { if (i <= line + 1) s = p; else break; } return s.replace(/^src\/(systems\/)?/, ''); };
let profT0 = 0;
if (PROF) await cdp.send('Performance.enable');
const profStart = async () => { if (PROF) await cdp.send('Profiler.start'); };
// השעון של הפרופיל (מונוטוני) ← performance.now(): לפי NavigationStart של העמוד
const navStart = async () => { const { metrics } = await cdp.send('Performance.getMetrics'); const m = metrics.find((x) => x.name === 'NavigationStart'); return m ? m.value * 1e6 : 0; };
async function profStop() {
  if (!PROF) return null;
  const { profile } = await cdp.send('Profiler.stop');
  profT0 = (profile.startTime - await navStart()) / 1000;
  const by = new Map(profile.nodes.map((n) => [n.id, n])), par = new Map(); for (const n of profile.nodes) for (const c of n.children || []) par.set(c, n.id);
  const self = new Map(), file = new Map(), incl = new Map();
  for (let i = 0; i < profile.samples.length; i++) {
    const dt = (profile.timeDeltas[i] || 0) / 1000; let id = profile.samples[i]; const n = by.get(id);
    const nm = n.callFrame.functionName || '(anon)'; if (nm === '(idle)' || nm === '(program)') continue;
    const k = `${nm} @${srcOf(n.callFrame.url, n.callFrame.lineNumber)}`; self.set(k, (self.get(k) || 0) + dt);
    const fk = srcOf(n.callFrame.url, n.callFrame.lineNumber); file.set(fk, (file.get(fk) || 0) + dt);
    const seen = new Set(); while (id != null) { const q = by.get(id); const kk = `${q.callFrame.functionName || '(anon)'} @${srcOf(q.callFrame.url, q.callFrame.lineNumber)}`; if (!seen.has(kk)) { seen.add(kk); incl.set(kk, (incl.get(kk) || 0) + dt); } id = par.get(id); }
  }
  // מה היה בתוך כל משימה ארוכה: דוגמאות הפרופיל לפי זמן (הסנכרון בין השעונים — לפי תחילת הפרופיל, ±10 מ"ש)
  const longs = await page.evaluate(() => window.__DOORS.long.slice());
  const inLong = [];
  { const ts = []; let t = profile.startTime; for (let i = 0; i < profile.samples.length; i++) { t += profile.timeDeltas[i] || 0; ts.push(profT0 + (t - profile.startTime) / 1000); }
    for (const [s, d] of longs.filter(([a, b]) => a + b > profT0).sort((a, b) => b[1] - a[1]).slice(0, 6)) {
      const m = new Map();
      for (let i = 0; i < ts.length; i++) if (ts[i] >= s && ts[i] <= s + d) { const seen = new Set(); let id = profile.samples[i]; while (id != null) { const q = by.get(id); const k = `${q.callFrame.functionName || '(anon)'} @${srcOf(q.callFrame.url, q.callFrame.lineNumber)}`; if (!seen.has(k) && q.callFrame.functionName !== '(root)') { seen.add(k); m.set(k, (m.get(k) || 0) + (profile.timeDeltas[i] || 0) / 1000); } id = par.get(id); } }
      inLong.push(`${Math.round(d)} מ"ש: ` + [...m].sort((a, b) => b[1] - a[1]).slice(0, Number(arg('--lines', 14))).map(([k, v]) => `${Math.round(v)} ${k}`).join(' · '));
    } }
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round(v)} ${k}`);
  return { self: top(self, 18), file: top(file, 14), incl: top(incl, 40), inLong };
}

// סיכום חלון זמן [t0,t1] בעמוד
const windowStats = (t0, t1) => page.evaluate(([t0, t1]) => {
  const D = window.__DOORS;
  const L = D.long.filter(([s, d]) => s + d > t0 && s < t1).map(([s, d]) => { const g = { comp: 0, up: 0, read: 0 }; for (const [a, b, c] of D.glEv) if (a >= s - 1 && a < s + d) g[c] += b; const glt = g.comp + g.up + g.read; return { at: Math.round(s - t0), ms: Math.round(d), js: Math.round(Math.max(0, d - glt)), comp: Math.round(g.comp), up: Math.round(g.up) }; });
  const gl = { comp: 0, up: 0, read: 0 }; for (const [a, b, c] of D.glEv) if (a >= t0 && a < t1) gl[c] += b;
  const sum = L.reduce((a, l) => a + l.ms, 0);
  return { blk: L.reduce((a, l) => Math.max(a, l.ms), 0), blkJs: L.reduce((a, l) => Math.max(a, l.js), 0), n100: L.filter((l) => l.ms > 100).length, n100js: L.filter((l) => l.js > 100).length, sum, comp: Math.round(gl.comp), up: Math.round(gl.up), read: Math.round(gl.read), top: L.sort((a, b) => b.ms - a.ms).slice(0, 6) };
}, [t0, t1]);

const results = [];
const f1 = (x) => (x == null ? '—' : typeof x === 'number' ? String(Math.round(x)) : String(x));
function row(name, total, s, extra = '') {
  results.push({ name, total: Math.round(total), ...s, extra });
  console.log(`${name.padEnd(22)} ${f1(total).padStart(7)} מ"ש | חסימה ${f1(s.blk).padStart(6)} (js ${f1(s.blkJs)}) | >100: ${s.n100} (js ${s.n100js}) | קומפ' ${f1(s.comp)} העלאה ${f1(s.up)} | ${extra}`);
  if (s.top && s.top[0]) console.log('    ' + s.top.slice(0, 4).map((l) => `@${l.at}: ${l.ms} (js ${l.js}, c ${l.comp}, u ${l.up})`).join(' · '));
}
const showProf = (p) => { if (p) { console.log('  --- בתוך החסימות הארוכות:'); for (const x of p.inLong) console.log('    ' + x); if (argv.includes('--brief')) return; console.log('  --- לפי קובץ (מ"ש):'); for (const x of p.file) console.log('    ' + x); console.log('  --- self:'); for (const x of p.self) console.log('    ' + x); console.log('  --- כולל:'); for (const x of p.incl) console.log('    ' + x); } };

// ================= עליית המשחק =================
await profStart();
await page.goto(server.url + `?test&run&realidle&nosave&nomenu&rq=${Q}&rsoft=0&rweak=1&tod=12&seed=3${EXTRA ? '&' + EXTRA : ''}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 600000 });
const tReady = await page.evaluate(() => performance.now());
{
  const p = await profStop();
  if (SEGS.includes('load')) {
    const s = await windowStats(0, tReady);
    const T = await page.evaluate(() => window.__TC3D && window.__TC3D.loadTimes ? window.__TC3D.loadTimes() : null);
    row('עלייה', tReady, s, `${reqs} קבצים, ${(bytes / 1048576).toFixed(1)} מ"ב` + (T ? ' · ' + JSON.stringify(T) : ''));
    showProf(p);
  }
}
await page.evaluate(([st, h, hi, gp]) => { const T = window.__TC3D; window.__GP = gp || undefined; if (st) T.api('growth').setStage(st); if (h) T.api('home').setLevels(h, hi || h); }, [STAGE, HOME, HOMEINT, GPLACE]);
await page.waitForTimeout(STAGE || HOME ? 8000 : 3000);

// ================= כניסות =================
const DOORS = {
  mall: { door: () => { const d = window.__TC3D.api('city').mall().door(); return [d.x, d.z]; }, enter: () => { window.__TC3D.api('city').mall().enter(); }, inside: () => !!window.__TC3D.api('city').mall().inside(), exit: () => { window.__TC3D.api('city').mall().exit(); } },
  terminal: { door: () => { const d = window.__TC3D.api('city').terminal().door(); return [d.x, d.z]; }, enter: () => { window.__TC3D.api('city').terminal().enter(); }, inside: () => !!window.__TC3D.api('city').terminal().inside(), exit: () => { window.__TC3D.api('city').terminal().exit(); } },
  garage: { door: () => { const L = window.__TC3D.api('growth').interior().places(), d = (L.find((p) => p.id === window.__GP) || L[0]).door; return [d.x, d.z]; }, enter: () => { window.__TC3D.api('growth').interior().enter(window.__GP); }, inside: () => !!window.__TC3D.api('growth').interior().inside(), exit: () => { window.__TC3D.api('growth').interior().exit(); } },
  home: { door: () => { const d = window.__TC3D.api('home').neighbor.poi().door; return [d.x, d.z]; }, enter: () => { window.__TC3D.api('home').neighbor.enter(); }, inside: () => !!window.__TC3D.api('home').inside(), exit: () => { window.__TC3D.api('home').exit(); } },
  house8: { door: () => { const d = window.__TC3D.api('home').info().door; return [d.x, d.z]; }, enter: () => { window.__TC3D.api('home').enter(); }, inside: () => !!window.__TC3D.api('home').inside(), exit: () => { window.__TC3D.api('home').exit(); } },
  synagogue: { door: () => { const d = window.__TC3D.api('city').synagogue().door(); return [d.x, d.z]; }, enter: () => { window.__TC3D.api('city').synagogue().enter(); }, inside: () => window.__TC3D.api('city').synagogue().state() === 'in', exit: () => { window.__TC3D.api('city').synagogue().exit(); } },
  skytower: { door: () => { const d = window.__TC3D.api('city').skytower().door(); return [d.x, d.z]; }, enter: () => { window.__TC3D.api('city').skytower().enter('lobby'); }, inside: () => !!window.__TC3D.api('city').skytower().inside(), exit: () => { window.__TC3D.api('city').skytower().exit(); } },
  hospital: { door: () => { const d = window.__TC3D.api('city').rooms().door('hospital'); return [d.x, d.z]; }, enter: () => { window.__TC3D.api('city').rooms().enter('hospital'); }, inside: () => window.__TC3D.api('city').rooms().state() === 'in', exit: () => { window.__TC3D.api('city').rooms().exit(); } },
  police: { door: () => { const d = window.__TC3D.api('city').rooms().door('police'); return [d.x, d.z]; }, enter: () => { window.__TC3D.api('city').rooms().enter('police'); }, inside: () => window.__TC3D.api('city').rooms().state() === 'in', exit: () => { window.__TC3D.api('city').rooms().exit(); } },
  fire: { door: () => { const d = window.__TC3D.api('city').rooms().door('fire'); return [d.x, d.z]; }, enter: () => { window.__TC3D.api('city').rooms().enter('fire'); }, inside: () => window.__TC3D.api('city').rooms().state() === 'in', exit: () => { window.__TC3D.api('city').rooms().exit(); } },
};
const tp = (x, z) => page.evaluate(([x, z]) => { const P = window.__TC3D.api('player'); try { const PO = window.__TC3D.api('police'); PO.clear && PO.clear('perf'); } catch { /* */ } if (P.mode() === 'drive') P.exit(); P.teleport(x, z, 0); }, [x, z]);
async function until(fn, ms) { try { await page.waitForFunction(fn, null, { timeout: ms, polling: 50 }); return true; } catch { return false; } }
const ovGone = () => !document.querySelector('.tc-term-ov.on,[data-garage-overlay],[data-interior-overlay].on,.tc-door-ov.on');
async function visit(name, label) {
  const D = DOORS[name];
  await profStart();
  const t0 = await page.evaluate(() => performance.now());
  await page.evaluate(D.enter);
  const ok = await until(D.inside, 240000);
  const t1 = await page.evaluate(() => performance.now());
  await until(ovGone, 60000);
  const t2 = await page.evaluate(() => performance.now());
  await page.waitForTimeout(1200);
  const t3 = await page.evaluate(() => performance.now());
  const p = await profStop();
  const s = await windowStats(t0 - 5, t3);
  row(`${name} ${label}`, t2 - t0, s, `${ok ? '' : 'לא נכנס! '}בפנים אחרי ${Math.round(t1 - t0)}`);
  if (argv.includes('--log')) { const I = await page.evaluate(() => (window.__TC3D.interiors ? window.__TC3D.interiors() : null)); if (I) { const q = I.places[name] || I.places[name + ':' + (GPLACE || 'old')] || {}; console.log(`    [טעינה] צעדים ${q.steps}, חוט ראשי ${Math.round(q.ms)}, הצעד הארוך ${q.worst} (${q.worstAt}), קדמת המסך ${q.fgMs}; Worker ${JSON.stringify(I.offload)}`); for (const l of q.log || []) console.log('      ' + l); } }
  showProf(p);
  await profStart();
  const e0 = await page.evaluate(() => performance.now());
  await page.evaluate(D.exit);
  await page.waitForTimeout(2500);
  const e1 = await page.evaluate(() => performance.now());
  const pe = await profStop();
  row(`${name} יציאה ${label}`, 0, await windowStats(e0 - 5, e1));
  showProf(pe);
}
for (const name of SEGS) {
  if (!DOORS[name]) continue;
  let d; try { d = await page.evaluate(DOORS[name].door); } catch (e) { console.log(name, 'אין דלת: ' + e.message.slice(0, 120)); continue; }
  if (APPROACH > 0) {
    // מגיעים לאזור ונשארים: 70 מ' מהדלת APPROACH שניות
    await profStart();
    const a0 = await page.evaluate(() => performance.now());
    await tp(d[0] + 50, d[1] + 50); await page.waitForTimeout(APPROACH * 1000);
    const a1 = await page.evaluate(() => performance.now());
    const p = await profStop();
    row(`${name} התקרבות`, a1 - a0, await windowStats(a0, a1)); showProf(p);
  }
  await tp(d[0], d[1]); await page.waitForTimeout(APPROACH > 0 ? 800 : 100);
  await visit(name, '1');
  await visit(name, '2');
}
// בית השחקן: הצצה וקנייה מרמה 7 לרמה 8 (הבנייה הגדולה ביותר) — כשהשחקן עומד ליד הבית
if (SEGS.includes('houseup')) {
  const d = await page.evaluate(DOORS.house8.door);
  await tp(d[0], d[1]); await page.evaluate(() => { const T = window.__TC3D; T.api('home').setLevels(7, 7); T.api('economy').add && T.api('economy').add(500000, 'perf'); });
  await page.waitForTimeout(6000);
  for (const [label, run, done] of [
    ['הצצה חוץ 8', () => window.__TC3D.api('home').peek('ext', 8), () => !!window.__TC3D.api('home').peeking()],
    ['הצצה פנים 8', () => window.__TC3D.api('home').peek('int', 8), () => !!window.__TC3D.api('home').peeking()],
    ['קנייה חוץ 8', () => window.__TC3D.api('home').buyLevel('ext'), () => window.__TC3D.api('home').info().garage === 12],
    ['קנייה פנים 8', () => window.__TC3D.api('home').buyLevel('int'), () => window.__TC3D.api('home').levels().int === 8],
  ]) {
    await profStart();
    const a0 = await page.evaluate(() => performance.now());
    const r = await page.evaluate(run);
    const ok = await until(done, 60000);
    const a1 = await page.evaluate(() => performance.now());
    await page.waitForTimeout(2500);
    const p = await profStop();
    row(label, a1 - a0, await windowStats(a0 - 5, a1 + 2500), `${r && ok ? '' : 'לא הצליח! '}`);
    showProf(p);
    await page.evaluate(() => window.__TC3D.api('home').endPeek()); await page.waitForTimeout(1500);
  }
}
// --trace קובץ — מה הדפדפן עצמו עשה (פריסה, ציור, פענוח) מכאן ועד הסוף: כל אירוע מעל 40 מ"ש בחוט הראשי
const TRACE = arg('--trace', null);
if (TRACE) await browser.startTracing(page, { path: TRACE, categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-v8.gc', 'blink', 'blink_gc', 'cc', 'gpu', 'v8', 'toplevel', 'media', 'audio'] });
// ================= קפיצות, משימות, עבודות, סרט (r4-stall-warp) =================
// קפיצה דרך התפריט של F4 עצמו (כמו השחקן): פותחים, ולוחצים על השורה לפי תחילת השם
const f4 = (name) => page.evaluate((name) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F4', key: 'F4', bubbles: true }));
  const b = [...document.querySelectorAll('div[dir=rtl] button')].find((x) => x.firstChild && String(x.firstChild.textContent).startsWith(name));
  return new Promise((r) => setTimeout(() => { const t = performance.now(); if (b) b.click(); r(b ? t : -t); }, 400));
}, name);
// מסך המעבר לאורך זמן: כמה פעמים נדלק, וכמה זמן כיסה. ‏gap — מ"ש שבהם העולם נראה בין שני מסכים (הבהוב)
const watchOv = () => page.evaluate(() => { const W = window.__OV = { ev: [], on: false }; const f = () => { if (window.__OV !== W) return; const c = !!(document.querySelector('.tc-term-ov.on,[data-garage-overlay],.tc-door-ov.on')); if (c !== W.on) { W.on = c; W.ev.push([performance.now(), c]); } requestAnimationFrame(f); }; f(); });
const ovStats = (t0) => page.evaluate((t0) => { const e = (window.__OV || { ev: [] }).ev; let n = 0, cov = 0, gap = 0, at = 0, off = 0; for (const [t, c] of e) { if (c) { n++; at = t; if (off) gap += t - off; } else { cov += t - at; off = t; } } window.__OV = null; return { n, cov: Math.round(cov), gap: Math.round(gap), first: e[0] ? Math.round(e[0][0] - t0) : null, off: Math.round((off || t0) - t0) }; }, t0);
// מה מוכן סביב השחקן: תאי הפרטים של העיר, אריחי השטח, רכבי התנועה
const around = () => page.evaluate(() => { const T = window.__TC3D, p = T.api('player').position(); let cars = 0; try { cars = T.api('traffic').near(p.x, p.z, 150).length; } catch { try { cars = T.api('vehicles').list().filter((v) => Math.hypot(v.x - p.x, v.z - p.z) < 150).length; } catch { /* */ } } const C = T.api('city'), W = T.api('world'); return { det: C.nearPending ? C.nearPending(p.x, p.z) : null, terr: W.nearPending ? W.nearPending(p.x, p.z) : null, cars }; });
if (SEGS.includes('warp')) {
  for (const name of ['שער הנמל', 'שדה התעופה', 'כיכר העיר', 'המגדלור', 'מוסך טורבו']) {
    await watchOv(); await profStart();
    const a0 = Math.abs(await f4(name));
    const log = [];
    for (let k = 0; k < 6; k++) { await page.waitForTimeout(700); const q = await around(); log.push(`${q.det}/${q.terr}/${q.cars}`); }
    await page.waitForTimeout(1500);
    const p = await profStop(), o = await ovStats(a0);
    row('F4 ' + name, o.off, await windowStats(a0 - 5, a0 + 5500), `מסך ×${o.n} (${o.cov}) · כל 0.7 שנ' פרטים/שטח/רכבים: ${log.join(' ')}`); showProf(p);
  }
}
if (SEGS.includes('warpin')) {
  const IN = [['הקניון מבפנים', DOORS.mall], ['הטרמינל מבפנים', DOORS.terminal], ['הבית מבפנים', DOORS.house8], ['מגדל הרקיע — הלובי', DOORS.skytower], ['המוסך של זאב', DOORS.garage], ['הקניון מבפנים', DOORS.mall]];
  for (const [name, D] of IN) {
    await watchOv(); await profStart();
    const a0 = await page.evaluate(async (name) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F4', key: 'F4', bubbles: true }));
      const b = [...document.querySelectorAll('div[dir=rtl] button')].find((x) => x.firstChild && String(x.firstChild.textContent).startsWith(name) && /נכנסים/.test(x.textContent));
      await new Promise((r) => setTimeout(r, 400)); const t = performance.now(); if (b) b.click(); return b ? t : -t;
    }, name);
    const ok = a0 > 0 && await until(D.inside, 120000);
    const t1 = await page.evaluate(() => performance.now());
    await until(ovGone, 60000); await page.waitForTimeout(1200);
    const t2 = await page.evaluate(() => performance.now());
    const p = await profStop(), o = await ovStats(Math.abs(a0));
    row('F4→' + name, o.off, await windowStats(Math.abs(a0) - 5, t2), `${ok ? '' : 'לא נכנס! '}בפנים אחרי ${Math.round(t1 - Math.abs(a0))} · מסך אחרי ${o.first} מ"ש, ×${o.n}, חשיפה באמצע ${o.gap}`); showProf(p);
  }
  await page.evaluate(() => { const T = window.__TC3D; for (const f of [() => T.api('city').mall().exit(), () => T.api('home').exit(), () => T.api('city').terminal().exit()]) try { f(); } catch { /* */ } });
  await page.waitForTimeout(2500);
}
// "שחקן" בזמן אמת: מדלג על הפתיח, עולה על הרכב, קופץ אל המטרה ולוחץ F. כל מה שעשה — ביומן (לדעת מה גרם לחסימה)
const playLive = (id, job, sec) => page.evaluate(async ([id, job, sec]) => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), D = window.__DOORS;
  const log = []; const say = (x) => log.push([performance.now(), x]);
  try { T.api('police').clear('perf'); } catch { /* */ }
  if (M.active()) { M.abort(); await new Promise((r) => setTimeout(r, 1500)); }
  const t0 = performance.now();
  say('start');
  const ok = job ? M.startJob(id) : M.start(id, { force: true });
  if (!ok) return { t0, t1: performance.now(), log, ok: false };
  let last = '', since = 0, moved = 0;
  while (performance.now() - t0 < sec * 1000) {
    await new Promise((r) => setTimeout(r, 200));
    const a = M.active(); if (!a) { say('end'); break; }
    const k = a.stepId + '/' + (a.phase || '') + (a.need ? '/need' : '') + (a.intro ? '/intro' : '');
    if (k !== last) { last = k; since = performance.now(); say(k); }
    const age = performance.now() - since, p = P.position();
    if (a.intro) { if (age > 1200) { say('advance'); M.advance(); } continue; }
    if (a.need && a.needVid && V.get(a.needVid)) { if (age > 600) { const v = V.get(a.needVid); if (P.mode() === 'drive') P.exit(); P.teleport(v.x + 1.2, v.z, v.heading); await new Promise((r) => setTimeout(r, 150)); say('enter'); P.enter(a.needVid); since = performance.now(); } continue; }
    if (age > 9000 && !job) { say('force'); M.trigger('force'); since = performance.now(); continue; }
    if (a.target && performance.now() - moved > 1500) {
      const d = Math.hypot(a.target.x - p.x, a.target.z - p.z);
      if (d > Math.max(2, (a.target.radius || 10) * 0.6)) { say('tp ' + Math.round(d)); P.teleport(a.target.x, a.target.z, p.heading); moved = performance.now(); continue; }
    }
    if (age > 1000) M.trigger('interact');
  }
  if (M.active()) { say('abort'); M.abort(); }
  await new Promise((r) => setTimeout(r, 1200));
  return { t0, t1: performance.now(), log, ok: true };
}, [id, job, sec]);
function rowLog(name, r, s) {
  const at = (ms) => { let k = ''; for (const [t, x] of r.log) if (t - r.t0 <= ms) k = x; return k; };
  row(name, r.t1 - r.t0, s, (r.ok ? '' : 'לא התחיל! ') + s.top.filter((l) => l.ms > 90).map((l) => `${l.ms}: ${at(l.at)}`).join(' · '));
}
if (SEGS.includes('mission')) {
  for (const id of arg('--missions', 'm01,m02,m05,m08,m17').split(',')) {
    await profStart(); const r = await playLive(id, false, 16); const p = await profStop();
    rowLog('משימה ' + id, r, await windowStats(r.t0 - 5, r.t1)); showProf(p);
  }
}
if (SEGS.includes('jobs')) {
  await page.evaluate(() => { for (const f of ['delivery', 'taxi', 'tow', 'ambulance', 'ground']) window.__TC3D.api('economy').unlock('jobs:' + f); });
  for (const id of arg('--jobs', 'delivery,taxi,ambulance,tow,ground').split(',')) {
    await profStart(); const r = await playLive(id, true, 22); const p = await profStop();
    rowLog('עבודה ' + id, r, await windowStats(r.t0 - 5, r.t1)); showProf(p);
  }
}
// סצנת דיאלוג: דמות נוצרת, מצלמות השיחה, וסיום
if (SEGS.includes('talk')) {
  for (const [id, poi] of [['zeev', 'airport_terminal'], ['mordechai', 'radio_station']]) {
    await page.evaluate((poi) => { const T = window.__TC3D, p = T.api('world').poi(poi); T.api('player').teleport(p.x + 12, p.z + 12, 0); }, poi);
    await page.waitForTimeout(5000); await profStart();
    const a0 = await page.evaluate((id) => { const t = performance.now(); window.__TC3D.api('npc').converse(id, [{ char: id, text: 'שלום יוסף, מה שלומך היום?' }, { char: 'yosef', text: 'ברוך השם, הכול טוב.' }, { char: id, text: 'אז בוא נצא לדרך.' }], {}); return t; }, id);
    await page.waitForTimeout(9000);
    const p = await profStop();
    row('שיחה ' + id, 9000, await windowStats(a0 - 5, a0 + 9000)); showProf(p);
  }
}
// סרט הפתיחה: כל שוט בנפרד, דילוג, והתחלת המשימה שאחריו
if (SEGS.includes('film')) {
  const status = () => page.evaluate(() => { window.__TC3D.emit('opening:query'); const e = window.__TC3D.events(20).reverse().find((x) => x.type === 'opening:status'); return e && { t: performance.now(), f: e.payload.film }; });
  const run = async (label, skipAt) => {
    await profStart();
    const a0 = await page.evaluate(() => { const T = window.__TC3D; if (T.api('missions').active()) T.api('missions').abort(); const t = performance.now(); T.emit('opening:film', { slot: 'slot1' }); return t; });
    const cuts = [[a0, 'start']]; let last = null;
    for (;;) {
      await page.waitForTimeout(120);
      const s = await status(); if (!s) continue;
      if (s.f.playing && s.f.shot && s.f.shot !== last) { last = s.f.shot; cuts.push([s.t - s.f.t * 1000, last]); }
      if (skipAt && s.f.shot === skipAt && s.f.t > 2) { cuts.push([s.t, 'skip']); await page.evaluate(() => window.__TC3D.emit('opening:skip')); break; }
      if (!s.f.playing && last) { cuts.push([s.t - 200, 'end']); break; }
      if (s.t - a0 > 260000) break;
    }
    await page.waitForTimeout(5000);
    const p = await profStop(); const tE = await page.evaluate(() => performance.now()); cuts.push([tE, '']);
    for (let i = 0; i < cuts.length - 1; i++) row(`${label} ${cuts[i][1]}`, cuts[i + 1][0] - cuts[i][0], await windowStats(cuts[i][0] - 130, cuts[i + 1][0] - 130));
    showProf(p);
  };
  await run('סרט', null);
  await run('דילוג', 'touchdown');
}
if (SEGS.includes('quality')) {
  const setQ = async (q, label) => {
    await watchOv(); await profStart();
    const a0 = await page.evaluate((q) => { const t = performance.now(); window.__TC3D.settings.set('quality', q); return t; }, q);
    // כמה זמן עד שהרמה החדשה באמת מוצגת, ואם נעלם המסך
    await until(`(() => { const s = window.__TC3D.api('render').quality(); return ${q === 'auto' ? 'true' : `s === '${q}'`} && !(window.__TC3D.api('render').switching && window.__TC3D.api('render').switching()); })()`, 60000);
    const t1 = await page.evaluate(() => performance.now());
    await page.waitForTimeout(6000);
    const t2 = await page.evaluate(() => performance.now());
    const p = await profStop(), o = await ovStats(a0);
    row('איכות → ' + (label || q), t1 - a0, await windowStats(a0 - 5, t2), `מסך ×${o.n} (${o.cov})`); showProf(p);
  };
  for (const q of ['medium', 'high', 'low', 'medium', 'low']) await setQ(q, null);
}
if (errs.length) console.log('שגיאות עמוד:', errs.slice(0, 5));
if (argv.includes('--warns')) console.log('אזהרות:', warns.slice(0, 20));
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ q: Q, cpu: CPU, approach: APPROACH, draw: DRAW, results }, null, 1));
if (TRACE) {
  await browser.stopTracing();
  const ev = JSON.parse(fs.readFileSync(TRACE, 'utf8')).traceEvents, mt = ev.find((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain');
  const t0 = ev.reduce((a, e) => (e.ts > 0 && e.ts < a ? e.ts : a), Infinity);
  for (const e of ev.filter((e) => e.ph === 'X' && e.pid === mt.pid && e.tid === mt.tid && e.dur > 40000).sort((a, b) => a.ts - b.ts || b.dur - a.dur)) console.log(`${((e.ts - t0) / 1e6).toFixed(2)}s ${(e.dur / 1000).toFixed(0)} ${e.name} ${JSON.stringify(e.args).slice(0, 160)}`);
}
await browser.close(); await server.close();
process.exit(errs.length ? 1 : 0);
