#!/usr/bin/env node
// כלי (r6-flow): מה רץ בפריים חריג — נסיעה בתחנות של השער בקצב 45 fps, Profiler של CDP סביב כל פריים, ולכל פריים
// שה-CPU של המשחק בו (בלי הציור של render) מעל הסף — הפונקציות הכבדות (זמן עצמי) עם קובץ המקור.
// צריך בנייה בלי כיווץ: npx vite build --minify false --outDir /tmp/x ואז TC3D_DIST=/tmp/x
// node tests/perf/r6-flow/spike.mjs [--stop old_town_market,port_containers|start] [--frames 200] [--min 50] [--q low]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const STOPS = arg('--stop', 'old_town_market,port_containers').split(',');
const FR = Number(arg('--frames', 200)), MIN = Number(arg('--min', 50));
const DIST = process.env.TC3D_DIST || path.join(ROOT, 'dist');
const server = await serve(DIST, 0);
const marks = new Map();
for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js'))) {
  const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\/\/ (src\/\S+)/.exec(l); if (r) m.push([i + 1, r[1]]); }); marks.set(f, m);
}
const srcOf = (url, line) => { const f = (url || '').split('/').pop(); const m = marks.get(f); if (!m || !m.length) return f || '(native)'; let s = f; for (const [i, p] of m) { if (i <= line) s = p; else break; } return s.replace(/^src\/systems\//, ''); };
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
await page.goto(server.url + `?test&rq=${arg('--q', 'low')}&tod=${arg('--tod', '12')}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
let acc = 0, nSp = 0;
for (const id of STOPS) {
  await page.evaluate((id) => {
    const T = window.__TC3D; const W = T.api('world'); const C = T.api('city');
    // 'start' — בלי טלפורט ובלי קלט: הפריימים הראשונים אחרי העלייה (כמו במשחק רגיל)
    if (id !== 'start') {
      const p = W.poi(id); const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
      T.input.clear(); T.api('player').teleport(n.x, n.z, n.heading || 0);
      T.step(120); T.input.hold('up'); T.step(30);
    }
    T.timing(true); T.takeTiming();
  }, id);
  for (let f = 0; f < FR; f++) {
    acc += 60 / 45; const k = Math.floor(acc); acc -= k;
    await cdp.send('Profiler.start');
    const r = await page.evaluate((k) => {
      const T = window.__TC3D; T.step(k);
      const tm = T.takeTiming(); let cpu = 0;
      for (const s in tm) cpu += tm[s].u + (s === 'render' ? 0 : tm[s].f);
      return { cpu, top: Object.entries(tm).map(([s, v]) => [s, +(v.u + (s === 'render' ? 0 : v.f)).toFixed(1)]).sort((a, b) => b[1] - a[1]).slice(0, 3) };
    }, k);
    const { profile } = await cdp.send('Profiler.stop');
    if (r.cpu < MIN) continue;
    nSp++;
    const cnt = new Map(); for (const sid of profile.samples) cnt.set(sid, (cnt.get(sid) || 0) + 1);
    const agg = new Map(); let tot = 0;
    for (const n of profile.nodes) {
      const c = cnt.get(n.id) || 0; if (!c || /^\((idle|program|garbage collector)\)$/.test(n.callFrame.functionName) && n.callFrame.functionName !== '(garbage collector)') continue;
      tot += c;
      const k2 = `${n.callFrame.functionName || '(anon)'} @ ${srcOf(n.callFrame.url, n.callFrame.lineNumber + 1)}`;
      agg.set(k2, (agg.get(k2) || 0) + c);
    }
    console.log(`\n${id} פריים ${f}: CPU ${r.cpu.toFixed(1)} מ"ש · ${r.top.map((x) => x.join(' ')).join(', ')}`);
    for (const [k2, v] of [...agg].sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`   ${(100 * v / tot).toFixed(0).padStart(3)}%  ${k2}`);
  }
  await page.evaluate(() => { window.__TC3D.timing(false); window.__TC3D.input.clear(); });
}
console.log(`\nקפיצות מעל ${MIN} מ"ש: ${nSp}`);
await browser.close(); await server.close();
