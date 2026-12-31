#!/usr/bin/env node
// הרצף של police.mjs (עבירה ← 5 כוכבים ← בריחה) בכמה זרעים: הצליח לברוח או נעצר, ותוך כמה זמן (r8-fast). להשוואת בניות או איכויות.
//   node tests/police/escape_rate.mjs <בנייה> [--q low|high] [--seeds 1,2,3]
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const a = process.argv.slice(2), arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d), q = arg('--q', 'low');
const s = await serve(a[0], 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), out = [];
for (const seed of arg('--seeds', '1,2,3,4,5,6').split(',')) {
  const p = await b.newPage({ viewport: { width: 160, height: 90 } });
  await p.goto(s.url + `?test=police&tod=22&seed=${seed}&rq=${q}`); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  out.push(await p.evaluate(() => { const T = window.__TC3D; let t0 = 0, sc = null;
    for (let i = 0; i < 1200; i++) { sc = T.step(30).police.scenario; if (!t0 && sc.phase === 'escape') t0 = sc.t; if (t0 && sc.phase !== 'escape') break; }
    return !t0 ? 'לא הגיע לבריחה' : sc.escaped && sc.escaped.t >= t0 ? 'ברח ' + Math.round(sc.escaped.t - t0) : sc.busted ? 'נעצר ' + Math.round(sc.t - t0) : 'לא נגמר ' + Math.round(sc.t - t0); })); await p.close();
}
console.log(`${a[0].split('/').pop()} ${q}: ברח ${out.filter((x) => /^ברח/.test(x)).length}/${out.length} · ${out.join(', ')}`); await b.close(); process.exit(0);
