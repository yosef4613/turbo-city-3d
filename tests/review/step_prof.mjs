#!/usr/bin/env node
// פרופיל של צעד הסימולציה לבדו, בלי ציור (מכונה 91): node tests/review/step_prof.mjs <בנייה בלי מזעור> [--n 6000] [--json קובץ] [--top 40]
// במחשב חלש רצים 4–5 צעדים בכל פריים, ולכן 0.1 מ"ש בצעד שווה יותר מ-0.25 מ"ש בפריים. אותה נסיעה במרכז, צעד קבוע, זרע קבוע.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), DIST = path.resolve(argv[0]), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d), N = Number(arg('--n', 4000)), TOP = Number(arg('--top', 40));
const marks = new Map();
for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js') && !x.startsWith('pack_'))) { const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\s*\/\/(?:#region)? (?:\S*?\/)??((?:src|node_modules)\/\S+)/.exec(l); if (r) m.push([i, r[1]]); }); marks.set(f, m); }
const srcOf = (cf) => { const f = (cf.url || '').split('/').pop().split('?')[0], m = marks.get(f); let s = f || '(מנוע)'; if (m) for (const [i, p] of m) { if (i <= cf.lineNumber) s = p; else break; } return s.replace(/^src\/(systems\/)?/, '').replace(/^node_modules\//, 'nm/'); };
const server = await serve(DIST, 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), page = await b.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('שגיאה', e.message));
await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window), held = []; let stop = false; window.requestAnimationFrame = (f) => (stop ? held.push(f) : raf((t) => { if (stop) held.push(f); else f(t); })); window.__HOLD = (on) => { stop = on; if (!on) for (const f of held.splice(0)) raf(f); }; });
await page.goto(server.url + '?test&run&realidle&keys&kt&nomenu&nosave&rsoft=0&rq=low&tod=12&seed=3');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 600000 });
await page.evaluate(async () => {
  const T = window.__TC3D, A = (i) => T.api(i), P = A('player'), V = A('vehicles'), C = A('city'), W = A('world'), posOf = P.position.bind(P);
  const ids = ['city_square', 'old_town_market', 'mall', 'hospital', 'city_square'].map((i) => W.poi(i)), pts = [];
  for (let i = 0; i + 1 < ids.length; i++) for (const q of C.route({ x: ids[i].x, z: ids[i].z }, { x: ids[i + 1].x, z: ids[i + 1].z }) || []) pts.push([q[0], q[1]]);
  const a = P.position(), vid = V.nearest(a.x, a.z, 150), v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading); await new Promise((r) => setTimeout(r, 500)); P.enter(vid);
  while (P.mode() !== 'drive') await new Promise((r) => setTimeout(r, 50));
  P.position = (...x) => { const o = posOf(...x); if (o && P.mode() === 'drive') { o.speed = 25; o.kmh = 90; } return o; };
  await new Promise((r) => setTimeout(r, 4000)); window.__HOLD(true); T.input.hold('up'); A('render').renderer().render = () => {}; // stepOnly מצייר בסוף כל צעד: רק הצעד עצמו נמדד
  let pi = 0, pos = pts[0].slice();
  window.__RUN = (n) => { const t0 = performance.now(); for (let k = 0; k < n; k++) {
    let rem = 25 / 60; for (let g = 0; rem > 0 && g < 500; g++) { const q = pts[(pi + 1) % pts.length], d = Math.hypot(q[0] - pos[0], q[1] - pos[1]); if (d <= rem) { rem -= d; pi = (pi + 1) % pts.length; pos = q.slice(); } else { pos[0] += (q[0] - pos[0]) * rem / d; pos[1] += (q[1] - pos[1]) * rem / d; rem = 0; } }
    const q = pts[(pi + 1) % pts.length]; if (P.vehicle()) V.teleport(P.vehicle(), { x: pos[0], z: pos[1], heading: Math.atan2(q[0] - pos[0], -(q[1] - pos[1])) });
    T.stepOnly(1); } return (performance.now() - t0) / n; };
});
await page.evaluate(() => window.__RUN(1500));
const cdp = await page.context().newCDPSession(page), plain = await page.evaluate((n) => window.__RUN(n), N);
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
await page.evaluate((n) => window.__RUN(n), N); const { profile } = await cdp.send('Profiler.stop'); await b.close(); await server.close();
const by = new Map(profile.nodes.map((n) => [n.id, n])), par = new Map(); for (const n of profile.nodes) for (const c of n.children || []) par.set(c, n.id);
let total = 0; const self = new Map(), incl = new Map(), file = new Map(), add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
profile.samples.forEach((id, i) => { const d = (profile.timeDeltas[i] || 0) / N; const seen = new Set(); let first = true, inStep = false; for (let x = id; x != null; x = par.get(x)) if (by.get(x).callFrame.functionName === 'stepOnce') { inStep = true; break; } if (!inStep) return; total += d; for (let x = id; x != null; x = par.get(x)) { const cf = by.get(x).callFrame, fn = cf.functionName; if (!cf.url && first) { if (fn[0] === '(') { add(self, fn, d); break; } } const k = `${srcOf(cf)} · ${fn || '(anon)'}`; if (first) { add(self, k, d); add(file, srcOf(cf), d); first = false; } if (!seen.has(k)) { seen.add(k); add(incl, k, d); } } });
const top = (m) => [...m].sort((x, y) => y[1] - x[1]);
if (arg('--json', null)) fs.writeFileSync(arg('--json'), JSON.stringify({ total, self: top(self).slice(0, 400), incl: top(incl).slice(0, 600), file: top(file) }));
void plain; console.log(`צעד: ${total.toFixed(0)} מיקרו-שנייה`); for (const [n, m] of [['קבצים', file], ['פונקציות', self], ['כולל', incl]]) console.log(`${n}: ` + top(m).slice(0, TOP).map(([k, v]) => `${v.toFixed(0)} ${k}`).join(' | '));
process.exit(0);
