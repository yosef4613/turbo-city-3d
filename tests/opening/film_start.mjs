#!/usr/bin/env node
// מהלחיצה על "משבצת ריקה" ועד השוט הראשון של הסרט — כמו שחקן שלוחץ מיד כשהתפריט עולה (כתובת רגילה, לא ‎?test).
//   node tests/opening/film_start.mjs [<בנייה>] [--rate 4 — האטת מעבד]
// בודק: השוט הראשון תוך פחות משנייה · השורה הראשונה מהתחלתה ובזמנה · אף שוט לא נדחה, ובאף אחד (חוץ מהראשון) אין הידור
// (תוכנית שמתהדרת כשהמטוס כבר על המסך = פריים של חצי שנייה במחשב אמיתי) · אין שגיאות.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { emulateParallel } from '../perf/r6-flow/proghook.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2);
const rate = av.includes('--rate') ? Number(av[av.indexOf('--rate') + 1]) : 1;
const s = await serve(path.resolve(av[0] && !av[0].startsWith('--') ? av[0] : path.join(ROOT, 'dist')), 0);
const film = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/opening/film.json'), 'utf8')), [s0, s1] = film.shots, end = film.shots.at(-1);
const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 320, height: 180 } }), errs = [];
p.setDefaultTimeout(300000);
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /opening/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await emulateParallel(p, 400);
await p.addInitScript(() => {
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) WebGL2RenderingContext.prototype[k] = function () {};
  const F = (window.__f = { shots: [], voice: [], links: [] }), lp = WebGL2RenderingContext.prototype.linkProgram, start = AudioBufferSourceNode.prototype.start; let cur = '';
  AudioBufferSourceNode.prototype.start = function (w, o, ...r) { if (this.buffer) F.voice.push([performance.now(), this.buffer.duration, o || 0]); return start.call(this, w, o, ...r); };
  WebGL2RenderingContext.prototype.linkProgram = function (x) { F.links.push([performance.now(), cur]); return lp.call(this, x); };
  const loop = () => { const d = document.querySelector('[data-shot]'), v = d ? d.dataset.shot : ''; if (v !== cur) { cur = v; F.shots.push([performance.now(), v]); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
});
if (rate > 1) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate });
await p.goto(s.url + '?nosave&rq=low');
await p.waitForFunction(() => document.body.dataset.state === 'ready');
const click = async (re) => {
  await p.waitForFunction((q) => [...document.querySelectorAll('button')].some((x) => new RegExp(q).test(x.textContent) && x.offsetParent !== null), re, { polling: 30 });
  return p.evaluate((q) => { const t = performance.now(); [...document.querySelectorAll('button')].find((x) => new RegExp(q).test(x.textContent) && x.offsetParent !== null).click(); return t; }, re);
};
await p.keyboard.press('Shift'); // מחווה אמיתית — הקשר השמע נפתח, כמו בלחיצה של שחקן
await click('משחק חדש');
const t0 = await click('משבצת ריקה');
await p.waitForFunction((id) => window.__f.shots.some((x) => x[1] === id), end.id);
const f = await p.evaluate(() => window.__f), at = (id) => (f.shots.find((x) => x[1] === id) || [NaN])[0];
const first = (at(s0.id) - t0) / 1000, second = (at(s1.id) - at(s0.id)) / 1000;
// השורה: ההקלטה הראשונה שמתחילה בזמן שלה או אחריו (אורך לא עגול — המוזיקה בנויה ממאגרים של 3/9/27 שנ׳)
const line = f.voice.filter((x) => x[0] >= at(s0.id) + s0.lines[0].at * 1000 - 100 && x[1] > 4 && Math.abs(x[1] - Math.round(x[1])) > 0.005)[0];
const late = f.links.filter((x) => x[1] && x[1] !== s0.id);
const durs = film.shots.slice(0, -1).map((s, i) => [s.id, (at(film.shots[i + 1].id) - at(s.id)) / 1000 - s.dur]), slow = durs.filter((x) => !(Math.abs(x[1]) < 1));
const res = [
  ['השוט הראשון תוך פחות משנייה מהלחיצה', first < 1, first.toFixed(2) + ' שנ׳'],
  ['השורה הראשונה מתחילתה ובזמנה', !!line && line[2] === 0 && (line[0] - at(s0.id)) / 1000 < s0.lines[0].at + 0.8, line ? `${((line[0] - at(s0.id)) / 1000).toFixed(2)} שנ׳ מתחילת השוט, מהשנייה ${line[2]}` : 'לא נשמעה'],
  ['אף שוט לא נדחה (המטוס, האולפן)', !slow.length && Math.abs(second - s0.dur) < 1, slow.map((x) => `${x[0]} +${x[1].toFixed(1)}`).join() || `הסטייה הגדולה ${Math.max(...durs.map((x) => x[1])).toFixed(2)} שנ׳`],
  ['אחרי השוט הראשון — אף הידור חדש', !late.length, late.length ? `${late.length}: ${late.map((x) => x[1]).join()}` : ''],
  ['בלי שגיאות', !errs.length, errs.slice(0, 3).join(' | ')],
];
for (const [n, c, i] of res) console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`);
await br.close(); await s.close(); process.exit(res.every((r) => r[1]) ? 0 : 1);
