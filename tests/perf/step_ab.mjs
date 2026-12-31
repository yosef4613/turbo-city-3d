#!/usr/bin/env node
// צעד הסימולציה בלבד (בלי פריים ובלי ציור), לפי מערכת: כמה בניות באותו דפדפן, לסירוגין, במנות קצרות באותן נקודות. עומס על
// המכונה פוגע בכולן באותה מידה. המספר: הרבעון התחתון של המנות (הפרעות של המכונה רק
// מוסיפות זמן), מיקרו-שניות לצעד, אחרי חימום בכל נקודה. בדיקת הכלי: אותה בנייה פעמיים צריכה לתת הפרש קטן מהסף.
//   node tests/perf/step_ab.mjs שם=תיקייה שם=תיקייה … [--only square,market,farmyard] [--rounds 160] [--n 90] [--prof שם] [--top 40] [--mode drive]
// ‏--prof — פרופיל לפי פונקציה לבנייה אחת בכל הנקודות יחד (לבנות עם ‎--minify false); ‏--gate 5 — נכשל אם האחרונה מעל הראשונה ביותר מ-5%
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d);
const B = av.filter((a) => /^[^-].*=/.test(a)).map((a) => a.split('=')), ROUNDS = +arg('--rounds', 160), N = +arg('--n', 90), PROF = arg('--prof', ''), TOP = +arg('--top', 40), GATE = arg('--gate', null);
const SPOTS = { square: [1961, 1720.6, 6.224], market: [1335, 1832, 0.151], farmyard: [1882.9, 133.5, 3.07], port: [1190, 2780, 0], mall: [2260.1, 1142.8, 3.083], gate: [1400, 2790, 0], airport: [1900, 3425, 0] };
const ONLY = arg('--only', 'square,market,farmyard').split(',');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const P = await Promise.all(B.map(async ([name, dir]) => {
  const srv = await serve(dir, 0), ctx = await browser.newContext({ viewport: { width: 320, height: 180 } }), page = await ctx.newPage(), errs = []; page.setDefaultTimeout(400000); page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${srv.url}?test&realidle&nosave&nomenu&rq=low&tod=12&seed=7`); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  await page.evaluate(() => {
    const T = window.__TC3D;
    window.__go = async (at) => { T.input.clear(); T.api('player').teleport(at[0], at[1], at[2]); for (let i = 0; i < 700; i++) { T.engine.loop.step(1, false); if (i % 60 === 0) { if (i % 240 === 0) T.render(); await new Promise((r) => setTimeout(r, 5)); } } };
    window.__run = (n) => { T.timing(true); T.takeTiming(); const t = performance.now(); for (let i = 0; i < n; i++) T.engine.loop.step(1, false); const all = (performance.now() - t) / n, q = T.takeTiming(), o = { all }; T.timing(false); for (const k in q) o[k] = q[k].u / n; return o; };
  });
  return { name, page, ctx, srv, errs, cdp: PROF.split(',').includes(name) ? await ctx.newCDPSession(page) : null };
}));
const med = (v) => v.slice().sort((x, y) => x - y)[Math.floor((v.length - 1) / 4)], us = (v) => Math.round(v * 1000);
const PR = new Map(); let bad = 0;
for (const id of ONLY) {
  for (const p of P) await p.page.evaluate((a) => window.__go(a), SPOTS[id]);
  for (const p of P) await p.page.evaluate((n) => window.__run(n), 1200); // חימום
  const R = P.map(() => []);
  for (let r = 0; r < ROUNDS; r++) for (let k = 0; k < P.length; k++) { const i = r % 2 ? P.length - 1 - k : k; R[i].push(await P[i].page.evaluate((n) => window.__run(n), N)); }
  const keys = [...new Set(R.flat().flatMap((o) => Object.keys(o)))], T = keys.map((k) => [k, ...R.map((l) => us(med(l.map((o) => o[k] || 0))))]);
  // ההפרש: חציון היחס בין שתי מנות צמודות (כל סיבוב — זוג, והסדר מתחלף), כך שהפרעה פוגעת בשתיהן
  const a = T.find((t) => t[0] === 'all'), last = P.length - 1, mid = (v) => v.slice().sort((x, y) => x - y)[v.length >> 1], q = (v, f) => v.slice().sort((x, y) => x - y)[Math.floor((v.length - 1) * f)];
  const rt = last ? R[0].map((o, i) => R[last][i].all / o.all) : [1], ratio = mid(rt), pc = () => (last ? `  הפרש ${((ratio - 1) * 100).toFixed(1)}% [${((q(rt, 0.25) - 1) * 100).toFixed(0)}…${((q(rt, 0.75) - 1) * 100).toFixed(0)}]` : '');
  console.log(`${id}: צעד ${a.slice(1).join(' → ')} מיקרו-שנ'${pc()}`);
  console.log('   ' + T.filter((t) => t[0] !== 'all' && Math.max(...t.slice(1)) >= 4).sort((x, y) => (y[y.length - 1] - y[1]) - (x[x.length - 1] - x[1]) || y[1] - x[1]).map((t) => `${t[0]} ${t.slice(1).join('→')}`).join(' · '));
  if (GATE != null && ratio > 1 + GATE / 100) bad++;
  for (const p of P) if (p.cdp) {
    await p.cdp.send('Profiler.enable'); await p.cdp.send('Profiler.setSamplingInterval', { interval: 150 }); await p.cdp.send('Profiler.start'); await p.page.evaluate((n) => window.__run(n), 4000); const { profile: f } = await p.cdp.send('Profiler.stop'); if (arg('--save', '')) fs.writeFileSync(`${arg('--save')}_${p.name}_${id}.json`, JSON.stringify(f));
    if (!PR.has(p.name)) PR.set(p.name, [new Map(), new Map()]); const [self, incl] = PR.get(p.name);
    const by = new Map(f.nodes.map((n) => [n.id, n])), par = new Map(); for (const n of f.nodes) for (const c of n.children || []) par.set(c, n.id);
    const nm = (n) => `${n.callFrame.functionName || '(anon)'}  ${n.callFrame.url.split('/').pop().replace(/-[\w-]{8}\.js.*/, '')}:${n.callFrame.lineNumber + 1}`;
    f.samples.forEach((s, i) => { const d = (f.timeDeltas[i] || 0) / 4000 / ONLY.length, seen = new Set(); let first = true; for (let x = s; x != null; x = par.get(x)) { const q = nm(by.get(x)); if (first) { self.set(q, (self.get(q) || 0) + d); first = false; } if (!seen.has(q)) { seen.add(q); incl.set(q, (incl.get(q) || 0) + d); } } });
  }
}
// פרופיל אחד — הטבלה שלו; שניים — ההפרש לפי שם הפונקציה (בלי מספרי שורות, שזזים בין בניות)
{ const L = [...PR.values()], sort = (m) => [...m].sort((x, y) => y[1] - x[1]).slice(0, TOP).map(([k, v]) => `  ${v.toFixed(1).padStart(7)}  ${k}`).join('\n');
  if (L.length === 1) for (const [t, m] of [['עצמי', L[0][0]], ['כולל', L[0][1]]]) console.log(`\n${t} (מיקרו-שנ' לצעד):\n` + sort(m));
  if (L.length === 2) for (const [t, q] of [['עצמי', 0], ['כולל', 1]]) { const g = (m) => { const o = new Map(); for (const [k, v] of m) { const n = k.split('  ')[0]; o.set(n, (o.get(n) || 0) + v); } return o; }, a = g(L[0][q]), b = g(L[1][q]), d = new Map(); for (const k of new Set([...a.keys(), ...b.keys()])) d.set(`${k}  (${(a.get(k) || 0).toFixed(1)}→${(b.get(k) || 0).toFixed(1)})`, (b.get(k) || 0) - (a.get(k) || 0)); console.log(`\nהפרש, ${t}:\n` + sort(d)); } }
for (const p of P) if (p.errs.length) console.log('שגיאות', p.name, p.errs.slice(0, 2));
await browser.close(); process.exit(bad ? 1 : 0);
