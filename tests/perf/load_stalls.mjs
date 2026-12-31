#!/usr/bin/env node
// עצירות אחרי הטעינה (r8-light): כל משימה מעל 50 מ"ש ב-15 השניות שאחרי הכניסה, ומה רץ בתוכה. פתיחה קרה ואחריה חמות, באותו פרופיל של דפדפן.
// taskset -c 0,1 node tests/perf/load_stalls.mjs <בנייה בלי מזעור> [--warm 2] [--save קובץ.json] [--sec 15]   — שתי ליבות, כמו מחשב חלש
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const [dist, ...a] = process.argv.slice(2), arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d), SEC = +arg('--sec', 15), save = arg('--save') ? JSON.parse(fs.readFileSync(arg('--save'), 'utf8')) : null;
const marks = new Map(); for (const f of fs.readdirSync(path.join(dist, 'assets')).filter((x) => x.endsWith('.js') && !x.startsWith('pack_'))) { const m = []; fs.readFileSync(path.join(dist, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\s*\/\/(?:#region)? ?(src\/\S+|node_modules\/\S+)/.exec(l); if (r) m.push([i, r[1]]); }); marks.set(f, m); }
const src = (c) => { const f = (c.url || '').split('/').pop().split('?')[0]; let s = f; for (const [i, p] of marks.get(f) || []) { if (i <= c.lineNumber) s = p; else break; } return s.replace(/^src\/(systems\/)?/, '').replace(/^node_modules\/(three)\/.*/, '$1'); };
const server = await serve(dist, 0), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc3d-st-'));
for (let run = 0; run <= +arg('--warm', 2); run++) {
  const br = await chromium.launchPersistentContext(dir, { viewport: { width: 640, height: 360 }, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = br.pages()[0], cdp = await br.newCDPSession(p);
  await p.addInitScript((s) => { const P = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {}; if (s && !localStorage.getItem('__seed')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); localStorage.setItem('__seed', '1'); }
    window.__LT = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__LT.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); }, save);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await p.goto(server.url, { waitUntil: 'commit' }); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000, polling: 20 });
  await cdp.send('Profiler.start'); const t0 = await p.evaluate(() => performance.now()); await p.waitForTimeout(SEC * 1000);
  const lt = await p.evaluate(() => window.__LT), { profile: P } = await cdp.send('Profiler.stop'); await br.close();
  const by = new Map(P.nodes.map((n) => [n.id, n])); for (const n of P.nodes) for (const c of n.children || []) by.get(c).p = n;
  const L = lt.filter((e) => e[0] > t0); console.log(`== ${run ? 'חמה' : 'קרה'}: ${L.length} עצירות אחרי הכניסה${L.length ? ', עד ' + Math.round(Math.max(...L.map((e) => e[1]))) + ' מ"ש' : ''}`);
  const T = []; let t = t0; for (let i = 0; i < P.samples.length; i++) { t += P.timeDeltas[i] / 1000; T.push([t, P.samples[i], P.timeDeltas[i] / 1000]); }
  for (const [s, d] of L) { const inc = new Map(); for (const [at, id, dt] of T) { if (at < s || at > s + d + 1) continue; const seen = new Set(); for (let q = by.get(id); q && q.p; q = q.p) { const k = (q.callFrame.functionName || '(בלי שם)').replace(/\$\d+$/, '') + ' @' + src(q.callFrame); if (!seen.has(k)) { seen.add(k); inc.set(k, (inc.get(k) || 0) + dt); } } }
    console.log(`  +${((s - t0) / 1000).toFixed(1)} שנ' · ${Math.round(d)} מ"ש: ` + [...inc].sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => `${k} ${Math.round(v)}`).join(' | ')); }
}
fs.rmSync(dir, { recursive: true, force: true }); await server.close(); process.exit(0);
