#!/usr/bin/env node
// השוואת מעבד בין בניות, לסירוגין באותו דפדפן ובלי נעילה לקצב המסך (מכונה 91): מ"ש לפריים בנסיעה במרכז, מעבד מואט.
//   node tests/review/cpu_ab.mjs <בנייה1> <בנייה2> … [--rate 5.2] [--sec 5] [--rounds 5] [--cpu]
//   <בנייה>::&param=0::css — אותה בנייה עם פרמטר או עיצוב אחר (לכבות דבר אחד ולראות כמה הוא עולה)
//   --cpu — הכי יציב: בלי האטה, 60 פריימים בשנייה, ונמדד זמן המעבד נטו של החוט הראשי (schedstat של לינוקס) לפריים, חציון על הסבבים
// speed.mjs מעגל כל פריים לכפולה של 16.7 מ"ש, ושיפור של 5 מ"ש נעלם שם או נראה כפול. כאן רואים אותו. דף שלא נמדד עומד.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const dists = []; for (const a of argv) { if (a.startsWith('--')) break; dists.push(a); }
const RATE = Number(arg('--rate', 5.2)), SEC = Number(arg('--sec', 5)), ROUNDS = Number(arg('--rounds', 5)); void fileURLToPath;
const CPU = argv.includes('--cpu');
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', ...(CPU ? [] : ['--disable-frame-rate-limit', '--disable-gpu-vsync'])] });
const root = await b.newBrowserCDPSession();
const pids = async () => (await root.send('SystemInfo.getProcessInfo')).processInfo.filter((p) => p.type === 'renderer').map((p) => p.id);
const cpuNs = (pid) => Number(fs.readFileSync(`/proc/${pid}/task/${pid}/schedstat`, 'utf8').split(' ')[0]) / 1e6; // החוט הראשי של הדף הזה בלבד
const P = [];
for (const d of dists) {
  const [dir, extra = '', css = ''] = d.split('::'), server = await serve(path.resolve(dir), 0), cx = await b.newContext({ viewport: { width: 640, height: 360 } }), page = await cx.newPage(), cdp = await cx.newCDPSession(page); const was = new Set(P.map((q) => q.pid));
  page.on('pageerror', (e) => console.log('שגיאה', e.message));
  // עצירה אמיתית של דף שלא נמדד: הפריימים שלו מחכים (ב-headless ‏setWebLifecycleState לא עוצר אותם, והדפים מאטים זה את זה)
  await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window), held = []; let stop = false; window.requestAnimationFrame = (f) => (stop ? held.push(f) : raf((t) => { if (stop) held.push(f); else f(t); })); window.__HOLD = (on) => { stop = on; if (!on) for (const f of held.splice(0)) raf(f); }; });
  await page.addInitScript(() => { const Q = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) Q[k] = function () {}; const ge = Q.getExtension; Q.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) e[k] = function () {}; } return e; }; });
  await page.goto(server.url + '?test&run&realidle&keys&kt&nomenu&nosave&rsoft=0&rq=low&tod=12&seed=3' + extra);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 600000 });
  if (css) await page.addStyleTag({ content: css });
  await page.mouse.click(320, 180);
  await page.evaluate(async () => {
    const T = window.__TC3D, A = (i) => T.api(i), P = A('player'), V = A('vehicles'), C = A('city'), W = A('world'), posOf = P.position.bind(P);
    const ids = ['city_square', 'old_town_market', 'mall', 'hospital', 'city_square'].map((i) => W.poi(i)), pts = [];
    for (let i = 0; i + 1 < ids.length; i++) for (const q of C.route({ x: ids[i].x, z: ids[i].z }, { x: ids[i + 1].x, z: ids[i + 1].z }) || []) pts.push([q[0], q[1]]);
    const a = P.position(), vid = V.nearest(a.x, a.z, 150), v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading); await new Promise((r) => setTimeout(r, 500)); P.enter(vid);
    while (P.mode() !== 'drive') await new Promise((r) => setTimeout(r, 50));
    P.position = (...x) => { const o = posOf(...x); if (o && P.mode() === 'drive') { o.speed = 25; o.kmh = 90; } return o; };
    let pi = 0, pos = pts[0].slice(), last = performance.now(); T.input.hold('up'); window.__N = 0; window.__D = [];
    // המסלול לפי זמן המשחק של המדידה, כך שכל הבניות עוברות באותם מקומות
    const f = () => {
      const t = performance.now(), dt = t - last; last = t; window.__N++; window.__D.push(dt); let rem = window.__FIX ? 25 / 60 : 25 * Math.min(0.25, dt / 1000);
      if (window.__STOP === window.__N) { window.__HOLD(true); window.__STOP = 0; if (window.__DONE) window.__DONE(); }
      for (let g = 0; rem > 0 && g < 500; g++) { const n = pts[(pi + 1) % pts.length], d = Math.hypot(n[0] - pos[0], n[1] - pos[1]); if (d <= rem) { rem -= d; pi = (pi + 1) % pts.length; pos = n.slice(); } else { pos[0] += (n[0] - pos[0]) * rem / d; pos[1] += (n[1] - pos[1]) * rem / d; rem = 0; } }
      const n = pts[(pi + 1) % pts.length]; if (P.vehicle()) V.teleport(P.vehicle(), { x: pos[0], z: pos[1], heading: Math.atan2(n[0] - pos[0], -(n[1] - pos[1])) });
      requestAnimationFrame(f);
    }; f();
  });
  await page.waitForTimeout(6000);
  await page.evaluate(() => window.__HOLD(true));
  const pid = (await pids()).filter((x) => !was.has(x)).sort((x, y) => cpuNs(y) - cpuNs(x))[0]; // התהליך החדש שעבד הכי הרבה
  P.push({ d, pid, page, cdp, ms: [], all: [] });
}
// --cpu: כל בנייה נוסעת צעד קבוע לפריים ונעצרת בדיוק באותו פריים, כך שכל סבב הוא אותו קטע של המסלול בכל הבניות — ומשווים קטע מול קטע
if (CPU) {
  const FR = Math.round(SEC * 60), run = (p, n) => p.page.evaluate((n) => new Promise((r) => { window.__DONE = r; window.__STOP = window.__N + n; window.__HOLD(false); }), n);
  const KEYS = ['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration'], met = async (p) => { const m = Object.fromEntries((await p.cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); return KEYS.map((k) => m[k]); };
  for (const p of P) { await p.cdp.send('Performance.enable'); await p.page.evaluate(() => { window.__FIX = true; }); }
  for (const p of P) { const n = await p.page.evaluate(() => window.__N); await run(p, Math.max(2, 900 - n)); }
  for (let r = 0; r < ROUNDS; r++) for (const p of r & 1 ? [...P].reverse() : P) { const m0 = await met(p), c0 = cpuNs(p.pid); await run(p, FR); p.ms.push((cpuNs(p.pid) - c0) / FR); const m1 = await met(p); (p.m ||= []).push(m1.map((x, i) => (x - m0[i]) * 1000 / FR)); }
  const med = (l) => { const s = [...l].sort((a, x) => a - x); return s.length & 1 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
  for (const p of P) console.log(`${p.d.split('/').pop().padEnd(18)} מעבד לפריים, חציון ${med(p.ms).toFixed(2)} מ"ש · יחס לראשונה ${med(p.ms.map((x, i) => x / P[0].ms[i])).toFixed(3)} · משימות ${med(p.m.map((x) => x[0])).toFixed(2)} סקריפט ${med(p.m.map((x) => x[1])).toFixed(2)} דפדפן ${med(p.m.map((x) => x[0] - x[1])).toFixed(2)} פריסה ${med(p.m.map((x) => x[2])).toFixed(2)} סגנון ${med(p.m.map((x) => x[3])).toFixed(2)} · [${p.ms.map((x) => x.toFixed(1)).join(' ')}]`);
  await b.close(); process.exit(0);
}
for (let r = 0; r < ROUNDS; r++) for (const p of P) {
  await p.page.evaluate(() => window.__HOLD(false));
  await p.cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await p.page.waitForTimeout(700); await p.page.evaluate(() => { window.__D.length = 0; });
  await p.page.waitForTimeout(SEC * 1000);
  const D = await p.page.evaluate(() => window.__D.slice()); p.all.push(...D); p.ms.push(D.reduce((a, x) => a + x, 0) / D.length);
  await p.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await p.page.evaluate(() => window.__HOLD(true));
}
for (const p of P) { const s = p.all.sort((a, x) => a - x), q = (f) => s[Math.floor(f * s.length)].toFixed(0); console.log(`${p.d.split('/').pop().padEnd(16)} ממוצע ${(p.ms.reduce((a, x) => a + x, 0) / p.ms.length).toFixed(1)} · חציון ${q(0.5)} · p95 ${q(0.95)} · מעל 100: ${(100 * s.filter((x) => x > 100).length / s.length).toFixed(1)}% · [${p.ms.map((x) => x.toFixed(0)).join(' ')}]`); }
await b.close(); process.exit(0);
