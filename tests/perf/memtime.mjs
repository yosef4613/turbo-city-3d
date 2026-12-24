#!/usr/bin/env node
// זיכרון לאורך הטעינה ואחריה, לכל תהליך של הדפדפן (הדף / הכרטיס / שאר), כל 250 מ"ש. השיא חשוב לא פחות מהמצב היציב. r4-stall-gc
// node tests/perf/memtime.mjs [--q medium] [--sec 40] [--url params] · ‏TC3D_DIST
import fs from 'node:fs'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d), SEC = +arg('--sec', 40);
const srv = await serve(process.env.TC3D_DIST || 'dist', 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 }); p.setDefaultTimeout(600000);
const rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
function sample() {
  const P = {}; for (const d of fs.readdirSync('/proc')) if (/^\d+$/.test(d)) { const s = rd(`/proc/${d}/stat`); if (s) P[d] = { pp: s.slice(s.lastIndexOf(')') + 2).split(' ')[1] }; }
  const out = { page: 0, gpu: 0, rest: 0 };
  for (const d in P) { let q = d, ok = false; for (let i = 0; i < 9 && P[q]; i++) { q = P[q].pp; if (+q === process.pid) ok = true; } if (!ok) continue; const c = rd(`/proc/${d}/cmdline`), m = /RssAnon:\s+(\d+)/.exec(rd(`/proc/${d}/status`)); const mb = m ? m[1] / 1024 : 0; out[c.includes('--type=renderer') ? 'page' : c.includes('--type=gpu-process') ? 'gpu' : 'rest'] += mb; }
  return out;
}
const t0 = Date.now(), S = []; let ready = 0; const iv = setInterval(() => S.push({ t: (Date.now() - t0) / 1000, ...sample() }), 250);
await p.goto(`${srv.url}?${arg('--url', 'test&realidle&nosave&nomenu&seed=3&tod=12')}&rq=${arg('--q', 'medium')}`); await p.waitForFunction(() => document.body.dataset.state === 'ready'); ready = (Date.now() - t0) / 1000;
const e = Date.now() + SEC * 1000; while (Date.now() < e) { await p.evaluate(() => { const T = window.__TC3D; T.stepOnly(12); T.render(); }); await p.waitForTimeout(100); }
clearInterval(iv); const sum = (s) => s.page + s.gpu, f = (x) => x.toFixed(0).padStart(5), pk = S.reduce((a, s) => (sum(s) > sum(a) ? s : a)), pp = S.reduce((a, s) => (s.page > a.page ? s : a)), last = S.slice(-12), avg = (k) => last.reduce((a, s) => a + s[k], 0) / last.length;
console.log(`מוכן ב-${ready.toFixed(1)} שנ' · שיא יחד ${f(sum(pk))} מ"ב (ב-${pk.t.toFixed(1)}: דף ${f(pk.page)}, כרטיס ${f(pk.gpu)}) · שיא הדף ${f(pp.page)} (ב-${pp.t.toFixed(1)}) · יציב: דף ${f(avg('page'))}, כרטיס ${f(avg('gpu'))}`);
if (av.includes('--line')) for (let i = 0; i < S.length; i += 8) console.log(`${S[i].t.toFixed(0).padStart(4)}  דף ${f(S[i].page)}  כרטיס ${f(S[i].gpu)}`);
await br.close(); process.exit(0);
