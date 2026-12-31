#!/usr/bin/env node
// עמידה במקום: כמה בניות פתוחות יחד באותו מחשב, מנות קצרות לסירוגין באותן נקודות. עומס של המכונה פוגע בכולן באותה מידה,
// ולכן זה יציב יותר מריצה נפרדת לכל בנייה (spots.mjs). כל בנייה פעמיים (שם אחר, אותה תיקייה) = ביקורת: ההפרש בין השתיים הוא הרעש.
//   node tests/perf/still_ab.mjs a1=תיקייה b1=תיקייה b2=תיקייה a2=תיקייה [--q low] [--at square,x/z/heading=שם,…] [--rounds 40] [--qs '&season=winter&weather=rain']
// המספר: מ"ש לפריים, חוט ראשי בלבד (קריאות הציור מבוטלות). קריאות ומשולשים — מ-render.stats(), המרבי של 4 פריימים.
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d), Q = arg('--q', 'low'), ROUNDS = +arg('--rounds', 40), QS = arg('--qs', '');
const B = av.filter((a, i) => /^[^-&].*=/.test(a) && !/^--/.test(av[i - 1] || '')).map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]);
const NAMED = { square: '1964/1764/0', square2: '1961/1736/6.224', square3: '1930/1700/1.2', market: '1335/1832/0.151', portgate: '1406/2804/3.3', importlot: '1393/2866/2.9', trucks: '1044/2489/0', truckroad: '1044/2503/0' };
const AT = arg('--at', 'square').split(',').map((s) => { const [p, n] = s.split('='), q = (NAMED[p] || p).split('/').map(Number); if (q.length < 3 || q.some((v) => !Number.isFinite(v))) throw new Error('נקודה לא מוכרת: ' + s); return { name: n || p, q }; });
const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] }), P = [];
for (const [name, dir0] of B) {
  const [dir, own = ''] = dir0.split('@'); // תיקייה@off=sky — פרמטרים לכתובת של הבנייה הזאת בלבד
  const srv = await serve(dir, 0), c = await br.newContext({ viewport: { width: 640, height: 360 } }), page = await c.newPage(), errs = []; page.setDefaultTimeout(400000); page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(() => { const G = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) G[k] = function () {}; const ge = G.getExtension; G.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k in Object.getPrototypeOf(e)) if (/^multiDraw/.test(k)) e[k] = function () {}; } return e; }; });
  await page.goto(`${srv.url}?test&realidle&nosave&nomenu&rq=${Q}&tod=12&seed=${arg('--seed', 7)}${QS}${own ? '&' + own : ''}`); await page.waitForFunction(() => document.body.dataset.state === 'ready'); P.push({ name, page, errs });
}
const pct = (v, f) => v.slice().sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * f))], med = (v) => pct(v, 0.5);
// --warm 360 — שניות משחק לפני המדידה, בנקודה הראשונה (תופס מה שמצטבר עם הזמן)
const WARM = +arg('--warm', 0); if (WARM) await Promise.all(P.map((p) => p.page.evaluate(async ([at, sec]) => { const T = window.__TC3D; T.api('player').teleport(at[0], at[1], at[2]); for (let i = 0; i < sec; i++) { T.engine.loop.step(59, false); T.stepOnly(1); await new Promise((r) => setTimeout(r, 1)); } }, [AT[0].q, WARM])));
for (const { name, q } of AT) {
  for (const p of P) p.info = await p.page.evaluate(async (at) => {
    const T = window.__TC3D, R = T.api('render'); T.input.clear(); T.api('player').teleport(at[0], at[1], at[2]); for (let i = 0; i < 700; i++) { T.stepOnly(2); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); }
    let c = 0, t = 0; for (let i = 0; i < 4; i++) { T.render(); const s = R.stats(); if (s.calls > c) { c = s.calls; t = s.triangles; } } const o = T.api('player').position(); const x = o.x, z = o.z; T.stepOnly(60); const w = T.api('player').position(); return { calls: c, tris: t, x, z, jig: Math.hypot(w.x - x, w.z - z) };
  }, q);
  for (const p of P) { p.v = []; p.sys = []; p.f = []; }
  for (let r = 0; r < ROUNDS; r++) for (let i = 0; i < P.length; i++) { const p = P[(i + r) % P.length], o = await p.page.evaluate(() => {
    const T = window.__TC3D; for (let j = 0; j < 6; j++) T.stepOnly(1); T.timing(true); T.takeTiming(); const f = []; for (let j = 0; j < 45; j++) { const t = performance.now(); T.stepOnly(j % 3 ? 1 : 2); f.push(performance.now() - t); } const ms = f.reduce((a, b) => a + b, 0) / 45, s = T.takeTiming(), y = {}; T.timing(false); for (const k in s) y[k] = (s[k].u + s[k].f) / 45; return { ms, y, f };
  }); p.v.push(o.ms); p.f.push(...o.f); p.sys.push(o.y); }
  console.log(`\n${Q}${QS} · ${name} (${q.join(', ')})`);
  for (const p of P) { const top = [...new Set(p.sys.flatMap(Object.keys))].map((k) => [k, med(p.sys.map((s) => s[k] || 0))]).sort((a, b) => b[1] - a[1]).slice(0, 7); console.log(`  ${p.name.padEnd(6)} ממוצע ${(p.f.reduce((a, b) => a + b, 0) / p.f.length).toFixed(2)} · חציון ${med(p.v).toFixed(2)} (רבעונים ${pct(p.v, 0.25).toFixed(2)}–${pct(p.v, 0.75).toFixed(2)}) · p99 ${pct(p.f, 0.99).toFixed(1)} · קריאות ${p.info.calls} · משולשים ${Math.round(p.info.tris / 1000)}k · ${top.map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' ')}${Math.hypot(p.info.x - q[0], p.info.z - q[1]) > 3 ? ` · זז ל-(${p.info.x.toFixed(0)},${p.info.z.toFixed(0)})` : ''}${p.info.jig > 0.05 ? ` · לא עומד: זז ${p.info.jig.toFixed(2)} מ' ב-60 צעדים` : ''}${p.errs.length ? ' · שגיאות: ' + p.errs[0] : ''}`); }
}
await br.close(); process.exit(0);
