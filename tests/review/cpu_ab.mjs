#!/usr/bin/env node
// השוואת מעבד בין בניות, לסירוגין באותו דפדפן ובלי נעילה לקצב המסך (מכונה 91): מ"ש לפריים בנסיעה במרכז, מעבד מואט.
//   node tests/review/cpu_ab.mjs <בנייה1> <בנייה2> … [--rate 5.2] [--sec 5] [--rounds 5]
// speed.mjs מעגל כל פריים לכפולה של 16.7 מ"ש, ושיפור של 5 מ"ש נעלם שם או נראה כפול. כאן רואים אותו. כל דף קפוא כשאחר נמדד.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const dists = []; for (const a of argv) { if (a.startsWith('--')) break; dists.push(a); }
const RATE = Number(arg('--rate', 5.2)), SEC = Number(arg('--sec', 5)), ROUNDS = Number(arg('--rounds', 5)); void fileURLToPath;
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
const P = [];
for (const d of dists) {
  const [dir, extra = ''] = d.split('::'), server = await serve(path.resolve(dir), 0), cx = await b.newContext({ viewport: { width: 640, height: 360 } }), page = await cx.newPage(), cdp = await cx.newCDPSession(page);
  page.on('pageerror', (e) => console.log('שגיאה', e.message));
  await page.addInitScript(() => { const Q = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) Q[k] = function () {}; const ge = Q.getExtension; Q.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) e[k] = function () {}; } return e; }; });
  await page.goto(server.url + '?test&run&realidle&keys&kt&nomenu&nosave&rsoft=0&rq=low&tod=12&seed=3' + extra);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 600000 });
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
      const t = performance.now(), dt = t - last; last = t; window.__N++; window.__D.push(dt); let rem = 25 * Math.min(0.25, dt / 1000);
      for (let g = 0; rem > 0 && g < 500; g++) { const n = pts[(pi + 1) % pts.length], d = Math.hypot(n[0] - pos[0], n[1] - pos[1]); if (d <= rem) { rem -= d; pi = (pi + 1) % pts.length; pos = n.slice(); } else { pos[0] += (n[0] - pos[0]) * rem / d; pos[1] += (n[1] - pos[1]) * rem / d; rem = 0; } }
      const n = pts[(pi + 1) % pts.length]; if (P.vehicle()) V.teleport(P.vehicle(), { x: pos[0], z: pos[1], heading: Math.atan2(n[0] - pos[0], -(n[1] - pos[1])) });
      requestAnimationFrame(f);
    }; f();
  });
  await page.waitForTimeout(6000);
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  P.push({ d, page, cdp, ms: [], all: [] });
}
for (let r = 0; r < ROUNDS; r++) for (const p of P) {
  await p.cdp.send('Page.setWebLifecycleState', { state: 'active' }); await p.page.bringToFront();
  await p.cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await p.page.waitForTimeout(700); await p.page.evaluate(() => { window.__D.length = 0; });
  await p.page.waitForTimeout(SEC * 1000);
  const D = await p.page.evaluate(() => window.__D.slice()); p.all.push(...D); p.ms.push(D.reduce((a, x) => a + x, 0) / D.length);
  await p.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await p.cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
}
for (const p of P) { const s = p.all.sort((a, x) => a - x), q = (f) => s[Math.floor(f * s.length)].toFixed(0); console.log(`${p.d.split('/').pop().padEnd(16)} ממוצע ${(p.ms.reduce((a, x) => a + x, 0) / p.ms.length).toFixed(1)} · חציון ${q(0.5)} · p95 ${q(0.95)} · מעל 100: ${(100 * s.filter((x) => x > 100).length / s.length).toFixed(1)}% · [${p.ms.map((x) => x.toFixed(0)).join(' ')}]`); }
await b.close(); process.exit(0);
