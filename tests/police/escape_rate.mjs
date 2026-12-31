#!/usr/bin/env node
// בריחה מ-4–5 כוכבים מ-24 צמתים בעיר (r8-bikes): מתחילים ישר עם הכוכבים, 15 שנ' נסיעה, ואז בורחים עד 200 שנ'.
// נהג המדידה שנתקע בלי שניידת נגעה בו חוזר לכביש ונספרת תאונה. "נהיגה סבירה" — עד 3 תאונות: היעד 50–65% בריחה.
//   node tests/police/escape_rate.mjs <בנייה> [--q low|high] [--level 5] [--seed 3] [--from 0 --to 24] [--gate]
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const a = process.argv.slice(2), arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d), q = arg('--q', 'low'), level = +arg('--level', 5), from = +arg('--from', 0);
const STARTS = [[1918, 1855], [2231, 3260], [3257, 2236], [540, 2037], [2264, 550], [911, 944], [1300, 2802], [2993, 1240], [2463, 2472], [1691, 1167], [2370, 1391], [1026, 1636], [1908, 2714], [1142, 2230], [2849, 1832], [2669, 868], [2663, 3035], [2406, 2001], [1591, 2362], [3253, 1606], [3007, 2603], [2029, 906], [2050, 2252], [1238, 1307]].slice(from, +arg('--to', 24));
const s = await serve(a[0], 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const seeds = a.includes('--gate') ? [3, 4, 5, 6] : [+arg('--seed', 3)]; // --gate: ארבעה זרעים קבועים, 96 הרצות, שני דפים במקביל
const one = async (seed) => {
  const c = await b.newContext({ viewport: { width: 160, height: 90 } }), p = await c.newPage(); p.setDefaultTimeout(0);
  await p.addInitScript((x) => { window.__ESC = x; }, { starts: STARTS, level });
  await p.goto(s.url + `?test=police&tod=22&seed=${seed}&rq=${q}`); await p.waitForFunction(() => document.body.dataset.state === 'ready');
  for (let i = 0; i < 4000; i++) if (await p.evaluate(() => { const T = window.__TC3D; for (let k = 0; k < 10; k++) { T.step(30); if (window.__ESC.done) return true; } return false; })) break;
  const r = await p.evaluate(() => window.__ESC.runs); await c.close(); return r.map((x) => ({ ...x, seed }));
};
const R = []; for (let i = 0; i < seeds.length; i += 2) R.push(...(await Promise.all(seeds.slice(i, i + 2).map(one))).flat());
await b.close();
for (const r of R) console.log(`${r.seed}/${r.k + from}: ${r.res} אחרי ${r.sec} שנ' · רואות ${(r.us / Math.max(1, r.n)).toFixed(1)} · הניידת השנייה ב-${Math.round(r.d2 / Math.max(1, r.n))} מ' · תאונות ${r.crash}`);
const G = R.filter((r) => r.n), F = R.filter((r) => r.crash <= 3), won = (L) => L.filter((r) => r.res === 'ברח').length, avg = (f) => G.reduce((x, r) => x + f(r) / r.n, 0) / Math.max(1, G.length);
const rate = won(F) / Math.max(1, F.length);
console.log(`סיכום ${a[0].split('/').pop()} ${q} ${level}★: ברח ${won(R)} מ-${R.length} · נהיגה סבירה ${won(F)} מ-${F.length} (${Math.round(rate * 100)}%) · רואות ${avg((r) => r.us).toFixed(1)} · השנייה ב-${Math.round(avg((r) => r.d2))} מ'`);
const good = rate >= 0.4 && rate <= 0.8, steps = R.every((r) => r.res !== 'ברח' || r.low === 1), clean = R.filter((r) => r.crash === 0 && r.n), cl = won(clean) / Math.max(1, clean.length);
console.log(`${good ? '✓' : '✗'} שיעור הבריחה בנהיגה סבירה בין 40% ל-80%\n${steps ? '✓' : '✗'} הכוכבים יורדים אחד אחד\n${clean.length >= 12 && cl >= 0.7 ? '✓' : '✗'} מי שלא התנגש בכלל בורח (70%, לפחות 12 הרצות) — ${won(clean)} מ-${clean.length}`);
process.exit(a.includes('--gate') && !(good && steps && clean.length >= 12 && cl >= 0.7) ? 1 : 0);
