#!/usr/bin/env node
// זמן החוט הראשי כולו לפריים (JS, סגנון, פריסה, ציור הדף, GC) בעבודה קבועה: צעד אחד ב-rAF, אותו מסלול ומספר פריימים.
//   TC3D_DIST=… node tests/review/mainthread.mjs [--frames 1800] [--json קובץ]
// ממוצע: TaskDuration של הדפדפן (כל משימות החוט הראשי) חלקי הפריימים. p50/p99: מתחילת ה-rAF ועד משימה שרצה אחרי ציור הדף.
// קריאות הציור מבוטלות (כמו ב-cpu_drive --nodraw); clear נשאר, כך שהקנבס עדיין מתעדכן. זמן ה-GPU לא נמדד.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const N = Number(arg('--frames', 1800)), jsonOut = arg('--json', null);
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.addInitScript(() => { const P = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {}; const ge = P.getExtension; P.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) e[k] = function () {}; } return e; }; });
await page.goto(server.url + '?test&realidle&nosave&nomenu&rq=low&tod=12&seed=3');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 600000 });
// הכנה: ברכב, בתחילת המסלול, ו-200 פריימים חימום
await page.evaluate(() => {
  const T = window.__TC3D, A = (i) => T.api(i), P = A('player'), V = A('vehicles'), C = A('city'), W = A('world');
  const posOf = P.position.bind(P); P.position = (...x) => { const o = posOf(...x); if (o && P.mode() === 'drive') { o.speed = 25; o.kmh = 90; } return o; };
  const ids = ['garage_turbo', 'old_town_market', 'city_square', 'mall', 'hospital', 'airport_terminal', 'port_gate', 'port_containers', 'promenade'].map((i) => W.poi(i)).filter(Boolean), pts = [];
  for (let i = 0; i + 1 < ids.length; i++) for (const q of C.route({ x: ids[i].x, z: ids[i].z }, { x: ids[i + 1].x, z: ids[i + 1].z }) || []) pts.push([q[0], q[1]]);
  if (P.mode() !== 'drive') { const a = P.position(), vid = V.nearest(a.x, a.z, 150), v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading); T.step(1); P.enter(vid); T.step(60); }
  let pi = 0, pos = pts[0].slice();
  const move = () => {
    let rem = 25 / 45;
    for (let g = 0; rem > 0 && g < 100; g++) { const n = pts[(pi + 1) % pts.length], d = Math.hypot(n[0] - pos[0], n[1] - pos[1]); if (d <= rem) { rem -= d; pi = (pi + 1) % pts.length; pos = n.slice(); } else { pos[0] += (n[0] - pos[0]) * rem / d; pos[1] += (n[1] - pos[1]) * rem / d; rem = 0; } }
    const n = pts[(pi + 1) % pts.length]; if (P.vehicle()) V.teleport(P.vehicle(), { x: pos[0], z: pos[1], heading: Math.atan2(n[0] - pos[0], -(n[1] - pos[1])) });
  };
  V.teleport(P.vehicle(), { x: pos[0], z: pos[1], heading: 0 }); T.step(60);
  T.input.hold('up');
  window.__RUN = (count) => new Promise((done) => {
    const times = [], ch = new MessageChannel(); let t0 = 0, i = 0;
    ch.port1.onmessage = () => { times.push(performance.now() - t0); if (++i < count) requestAnimationFrame(frame); else done(times); };
    const frame = () => { t0 = performance.now(); move(); T.stepOnly(1); requestAnimationFrame(() => {}); setTimeout(() => ch.port2.postMessage(0), 0); };
    requestAnimationFrame(frame);
  });
});
await page.evaluate(() => window.__RUN(200));
const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable');
const get = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
const a = await get();
const times = await page.evaluate((n) => window.__RUN(n), N);
const b = await get();
await browser.close(); await server.close();
const s = times.slice().sort((x, y) => x - y), pct = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
const per = (k) => +(((b[k] - a[k]) * 1000) / N).toFixed(3);
const out = { frames: N, task: per('TaskDuration'), script: per('ScriptDuration'), layout: per('LayoutDuration'), style: per('RecalcStyleDuration'), p50: +pct(0.5).toFixed(2), p99: +pct(0.99).toFixed(2) };
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out));
console.log('MT ' + JSON.stringify(out));
process.exit(0);
