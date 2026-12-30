#!/usr/bin/env node
// הפריים הארוך סביב כל חיתוך בסרט הפתיחה (חוט ראשי בלבד: הציור עצמו מבוטל, כמו מחשב עם כרטיס). מדידה, לבד — בלי בדיקות אחרות במקביל.
//   node tests/opening/film_cuts.mjs [<בנייה>] [--rate 4]    ("סביב": משנייה לפני החיתוך ועד 1.2 שנ' אחריו)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2);
const rate = av.includes('--rate') ? Number(av[av.indexOf('--rate') + 1]) : 1;
const s = await serve(path.resolve(av[0] && !av[0].startsWith('--') ? av[0] : path.join(ROOT, 'dist')), 0);
const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 320, height: 180 } });
p.setDefaultTimeout(300000);
await p.addInitScript(() => {
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) WebGL2RenderingContext.prototype[k] = function () {};
  const F = (window.__f = { cuts: [], fr: [] }); let cur = '', last = 0;
  const loop = (t) => { const d = document.querySelector('[data-shot]'), v = d ? d.dataset.shot : ''; if (v !== cur) { cur = v; F.cuts.push([t, v]); } if (last) F.fr.push([t, t - last]); last = t; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
});
// כמו שחקן: כתובת רגילה (ב-‎?test האביזרים לא מוכנים מראש), "משחק חדש" ומשבצת
await p.goto(s.url + '?nosave&rq=low');
await p.waitForFunction(() => document.body.dataset.state === 'ready');
const click = async (re) => {
  await p.waitForFunction((q) => [...document.querySelectorAll('button')].some((x) => new RegExp(q).test(x.textContent) && x.offsetParent !== null), re, { polling: 30 });
  await p.evaluate((q) => [...document.querySelectorAll('button')].find((x) => new RegExp(q).test(x.textContent) && x.offsetParent !== null).click(), re);
};
await p.waitForTimeout(4000);
if (rate > 1) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate });
await click('משחק חדש'); await click('משבצת ריקה');
await p.waitForFunction(() => window.__f.cuts.length && window.__f.cuts.at(-1)[1] === 'finale');
await p.waitForTimeout(2500);
const f = await p.evaluate(() => window.__f);
const cuts = f.cuts.filter((c) => c[1]), fr = f.fr.filter((x) => x[0] >= cuts[0][0]);
const worst = cuts.slice(1).map(([t, id]) => [id, Math.max(...fr.filter((x) => x[0] > t - 1000 && x[0] < t + 1200).map((x) => x[1]))]);
const all = fr.map((x) => x[1]).sort((a, b) => a - b), q = (k) => all[Math.floor(all.length * k)].toFixed(0);
console.log(`פריימים ${all.length} · חציון ${q(0.5)} · p95 ${q(0.95)} · p99 ${q(0.99)} · הארוך ${q(0.9999)} מ"ש · מעל 50 מ"ש: ${all.filter((x) => x > 50).length} · מעל 100: ${all.filter((x) => x > 100).length}`);
const per = cuts.map(([t, id], i) => { const a = fr.filter((x) => x[0] >= t && x[0] < (cuts[i + 1] ? cuts[i + 1][0] : 1e12)).map((x) => x[1]).sort((x, y) => x - y); return `${id} ${a[a.length >> 1].toFixed(0)}/${a[Math.floor(a.length * 0.95)].toFixed(0)}`; });
console.log('חציון/p95 בכל שוט: ' + per.join(' · '));
console.log('הפריים הארוך ליד כל חיתוך: ' + worst.map((x) => `${x[0]} ${x[1].toFixed(0)}`).join(' · '));
await br.close(); await s.close();
