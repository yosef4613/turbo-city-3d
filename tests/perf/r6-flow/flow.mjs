#!/usr/bin/env node
// כלי הזרימה (סבב 6, r6-flow) — "שהמשחק יזרום": אחוזונים של זמן הפריים, ולכל פריים חריג — הסיבה.
// node tests/perf/r6-flow/flow.mjs [--q low] [--tod 12] [--sec 60] [--real] [--json out.json]
//   ברירת מחדל (מדיד גם ב-SwiftShader): ?test, נסיעה במסלול של השער (4 תחנות) בצעדים ידניים בקצב של 45 fps
//   (1 או 2 צעדי סימולציה לפריים, כמו הלולאה האמיתית). לכל פריים: CPU של המשחק = Σupdate + Σframe בלי ה-frame של
//   render (ב-SwiftShader הוא מחכה ל-GPU בתוכנה), קומפילציות שיידר (תוכניות חדשות), גאומטריות/טקסטורות חדשות
//   (העלאות), ואיסוף זבל (ירידה בערימה). הפלט: p50/p95/p99/מרבי של ה-CPU לפריים, ופירוט הפריימים הכבדים.
//   ‏--real — לולאה אמיתית (?test&run, requestAnimationFrame) ו-T.flow(): זמני פריים אמיתיים. בעל משמעות רק עם
//   כרטיס מסך אמיתי (TC3D_GPU=1) — למחשב של הבעלים. ‏TC3D_DIST — בנייה אחרת.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low'), TOD = Number(arg('--tod', 12)), SEC = Number(arg('--sec', 60)), REAL = argv.includes('--real');
const jsonOut = arg('--json', null);
const STOPS = ['city_square', 'old_town_market', 'river_bridge_suspension', 'port_containers'];

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const gpuArgs = process.env.TC3D_GPU
  ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
  : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args: [...gpuArgs, '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: REAL && process.env.TC3D_GPU ? { width: 1280, height: 720 } : { width: 320, height: 180 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const tLoad = Date.now();
await page.goto(server.url + `?test${REAL ? '&run' : ''}&rq=${Q}&tod=${TOD}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const loadSec = (Date.now() - tLoad) / 1000;

let out;
if (REAL) {
  out = await page.evaluate(async ({ STOPS, SEC }) => {
    const T = window.__TC3D; const W = T.api('world'); const C = T.api('city'); const R = T.api('render');
    const ren = R.renderer();
    const progs0 = ren.info.programs.length;
    const per = SEC / STOPS.length;
    const res = [];
    for (const id of STOPS) {
      const p = W.poi(id); if (!p) continue;
      const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
      T.input.clear(); T.api('player').teleport(n.x, n.z, n.heading || 0);
      await new Promise((r) => setTimeout(r, 1500));
      T.input.hold('up'); T.flowReset();
      const t0 = performance.now();
      while (performance.now() - t0 < per * 1000) {
        await new Promise((r) => setTimeout(r, 1000));
        if (((performance.now() - t0) / 1000 | 0) % 8 === 4) { T.input.hold('left'); await new Promise((r) => setTimeout(r, 300)); T.input.release('left'); }
      }
      res.push({ id, ...T.flow() });
    }
    T.input.clear();
    return { stops: res, programsAfterLoad: progs0, programs: ren.info.programs.length, idle: T.idle() };
  }, { STOPS, SEC });
} else {
  out = await page.evaluate(({ STOPS, SEC }) => {
    const T = window.__TC3D; const W = T.api('world'); const C = T.api('city'); const R = T.api('render');
    const ren = R.renderer(); const info = ren.info;
    const mem = () => (performance.memory ? performance.memory.usedJSHeapSize : 0);
    const progs0 = info.programs.length;
    const frames = []; // [cpu, simU, frF, renderF, newProgs, newGeo, newTex, gc, stop]
    const perStop = Math.round((SEC * 45) / STOPS.length);
    const tops = [];
    let acc = 0, steps = 0;
    for (const id of STOPS) {
      const p = W.poi(id); if (!p) continue;
      const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
      T.input.clear(); T.api('player').teleport(n.x, n.z, n.heading || 0);
      T.step(120); T.input.hold('up'); T.step(30);
      T.timing(true); T.takeTiming();
      let pg = info.programs.length, g = info.memory.geometries, tx = info.memory.textures, h = mem();
      for (let f = 0; f < perStop; f++) {
        acc += 60 / 45; let k = Math.floor(acc); acc -= k; // 1 או 2 צעדים לפריים — כמו ב-45 fps
        if (f % 360 === 180) T.input.hold('left'); else if (f % 360 === 200) T.input.release('left');
        T.step(k); steps += k;
        const tm = T.takeTiming();
        let u = 0, fr = 0, rf = 0;
        for (const s in tm) { u += tm[s].u; if (s === 'render') rf = tm[s].f; else fr += tm[s].f; }
        const pg2 = info.programs.length, g2 = info.memory.geometries, tx2 = info.memory.textures, h2 = mem();
        const rec = [u + fr, u, fr, rf, pg2 - pg, g2 - g, tx2 - tx, h2 < h - 512 * 1024 ? 1 : 0, id];
        frames.push(rec);
        if (u + fr > 6 || pg2 > pg) {
          const top = Object.entries(tm).map(([s, v]) => [s, v.u + (s === 'render' ? 0 : v.f)]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s, v]) => `${s} ${v.toFixed(1)}`).join(', ');
          tops.push({ f: frames.length - 1, stop: id, cpu: +(u + fr).toFixed(2), progs: pg2 - pg, geo: g2 - g, tex: tx2 - tx, top });
        }
        pg = pg2; g = g2; tx = tx2; h = h2;
      }
      T.timing(false);
    }
    T.input.clear();
    return { frames, tops, steps, programsAfterLoad: progs0, programs: info.programs.length, idle: T.idle() };
  }, { STOPS, SEC });
}
await browser.close(); await server.close();

const r1 = (x) => Math.round(x * 100) / 100;
const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0; };
console.log(`זרימה — ${Q}, ${TOD}:00, ${REAL ? 'לולאה אמיתית' : 'צעדים ידניים ב-45 fps'} · טעינה ${loadSec.toFixed(1)} שנ' · תוכניות אחרי הטעינה ${out.programsAfterLoad}, בסוף ${out.programs}`);
if (REAL) {
  for (const s of out.stops) console.log(`  ${s.id.padEnd(24)} ${s.fps} fps · p50 ${s.p50} · p95 ${s.p95} · p99 ${s.p99} · מרבי ${s.max} מ"ש · מעל 33: ${s.over33} (${s.over33PerMin}/דקה) · מעל 50: ${s.over50} · CPU p99 ${s.cpu.p99}`);
} else {
  const cpu = out.frames.map((f) => f[0]);
  const nC = out.frames.reduce((a, f) => a + (f[4] > 0 ? 1 : 0), 0), nP = out.frames.reduce((a, f) => a + f[4], 0);
  const nG = out.frames.reduce((a, f) => a + Math.max(0, f[5]), 0), nT = out.frames.reduce((a, f) => a + Math.max(0, f[6]), 0);
  const gc = out.frames.reduce((a, f) => a + f[7], 0);
  const min = out.frames.length / 45 / 60;
  console.log(`CPU של המשחק לפריים (בלי הציור): p50 ${r1(pct(cpu, 0.5))} · p95 ${r1(pct(cpu, 0.95))} · p99 ${r1(pct(cpu, 0.99))} · מרבי ${r1(Math.max(...cpu))} מ"ש · ${out.frames.length} פריימים (${out.steps} צעדים)`);
  console.log(`פריימים עם CPU > 8 מ"ש: ${cpu.filter((x) => x > 8).length} · > 16: ${cpu.filter((x) => x > 16).length}`);
  console.log(`קומפילציות בנסיעה: ${nP} תוכניות ב-${nC} פריימים · גאומטריות חדשות ${nG}, טקסטורות חדשות ${nT} · איסופי זבל ${gc} (${(gc / Math.max(min, 1e-6)).toFixed(1)} לדקה)`);
  const idle = out.idle || {};
  console.log(`עבודה דחויה: רצו ${idle.ran}, מרבי לפריים ${r1(idle.maxMs || 0)} מ"ש, חרגו מ-2 מ"ש: ${idle.over}${idle.slow ? ` (הכבדה: ${idle.slow} ${r1(idle.slowMs)})` : ''}`);
  console.log('הפריימים הכבדים:');
  for (const t of out.tops.sort((a, b) => b.cpu - a.cpu).slice(0, 12)) console.log(`  #${t.f} ${t.stop} CPU ${t.cpu} מ"ש${t.progs ? ` · +${t.progs} תוכניות` : ''}${t.geo > 0 ? ` · +${t.geo} גאו'` : ''}${t.tex > 0 ? ` · +${t.tex} טקס'` : ''} · ${t.top}`);
}
if (errs.length) console.log('שגיאות בעמוד:', errs.slice(0, 5).join(' | '));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ Q, TOD, REAL, loadSec, ...out }, null, 1));
