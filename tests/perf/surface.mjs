#!/usr/bin/env node
// המשטח המצויר (city/surface.js) בנסיעה: כמה עולה surface.detail (העברת מערך הקודקודים ל-Worker), כמה עולים המדידה מחדש של הגבהים
// והתשובות, וכמה זיכרון ה-Worker מחזיק. node tests/perf/surface.mjs [תיקיית בנייה] [--sec 90] [--q low]
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d), dir = av[0] && !av[0].startsWith('--') ? av[0] : 'dist', SEC = +arg('--sec', 90);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const srv = await serve(dir, 0), page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(900000);
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  const G = WebGL2RenderingContext.prototype; for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) G[n] = function () {};
  const S = window.__SF = { detail: [], ask: [], ans: [], lift: 0, liftN: 0 }, pm = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (m, t) {
    if (!m || !m.surf) return pm.apply(this, arguments);
    if (!this.__sf) { this.__sf = 1; this.addEventListener('message', (e) => { const d = e.data; if (d && d.surf && d.tri) S.ans.push([d.start.byteLength + d.idx.byteLength + d.tri.byteLength, d.tris]); }); }
    const cap = m.p ? m.p.byteLength : 0, a = performance.now(), r = pm.apply(this, arguments), ms = performance.now() - a;
    (m.surf === -1 ? S.detail : S.ask).push([ms, cap, m.count ? m.count * 12 : 0]); return r;
  };
});
const cdp = await page.context().newCDPSession(page), kids = new Map(); let id = 0; const wait = new Map();
cdp.on('Target.attachedToTarget', (e) => kids.set(e.sessionId, e.targetInfo.url)); cdp.on('Target.detachedFromTarget', (e) => kids.delete(e.sessionId));
cdp.on('Target.receivedMessageFromTarget', (e) => { const m = JSON.parse(e.message); if (wait.has(m.id)) { wait.get(m.id)(m.result); wait.delete(m.id); } });
await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: false });
const ask = (s, method) => new Promise((r) => { const n = ++id; wait.set(n, r); setTimeout(() => { if (wait.delete(n)) r(null); }, 20000); cdp.send('Target.sendMessageToTarget', { sessionId: s, message: JSON.stringify({ id: n, method }) }).catch(() => r(null)); });
const heap = async (t) => { for (const [s, url] of kids) { await ask(s, 'HeapProfiler.collectGarbage'); const h = await ask(s, 'Runtime.getHeapUsage'); if (h) console.log(`${t} · Worker ${url.split('/').pop()}: ערימה ${(h.usedSize / 1048576).toFixed(1)} מ"ב, מערכים ${((h.backingStorageSize || 0) / 1048576).toFixed(1)} מ"ב`); } };
await page.goto(`${srv.url}?test&realidle&rstill&nomenu&nosave&rq=${arg('--q', 'low')}&seed=3`); await page.waitForFunction(() => document.body.dataset.state === 'ready');
await heap('אחרי הטעינה');
await page.evaluate(() => {
  const T = window.__TC3D, A = (i) => T.api(i), P = A('player'), V = A('vehicles'), C = A('city'), W = A('world'), pts = [];
  const C0 = C.standLift, S = window.__SF; S.per = [];
  try { C.standLift = function (x, z) { const a = performance.now(), r = C0.call(C, x, z); S.lift += performance.now() - a; S.liftN++; return r; }; S.wrapped = A('city').standLift !== C0; } catch { S.wrapped = false; }
  const ids = ['garage_turbo', 'old_town_market', 'city_square', 'mall', 'hospital', 'gas_station_3', 'airport_terminal', 'port_gate', 'promenade', 'marina', 'hills_lookout'].map((i) => W.poi(i)).filter(Boolean);
  for (let i = 0; i + 1 < ids.length; i++) for (const q of C.route({ x: ids[i].x, z: ids[i].z }, { x: ids[i + 1].x, z: ids[i + 1].z }) || []) pts.push([q[0], q[1]]);
  const p0 = P.position(), v = V.get(V.nearest(p0.x, p0.z, 300)); P.teleport(v.x + 1.2, v.z, v.heading); T.stepOnly(5); P.enter(v.id); T.stepOnly(200);
  let pi = 0; const pos = pts[0].slice();
  window.__go = (frames) => { let rev = 0; for (let f = 0; f < frames; f++) {
    let rem = 25 / 30; for (let g = 0; rem > 0 && g < 500 && pi + 1 < pts.length; g++) { const n = pts[pi + 1], d = Math.hypot(n[0] - pos[0], n[1] - pos[1]); if (d <= rem) { rem -= d; pi++; pos[0] = n[0]; pos[1] = n[1]; } else { pos[0] += (n[0] - pos[0]) * rem / d; pos[1] += (n[1] - pos[1]) * rem / d; rem = 0; } }
    const n = pts[Math.min(pts.length - 1, pi + 1)]; V.teleport(P.vehicle() || v.id, { x: pos[0], z: pos[1], heading: Math.atan2(n[0] - pos[0], -(n[1] - pos[1])) });
    const l = S.lift, k = S.liftN; T.stepOnly(2); T.render(); const r = C.surfaceRev ? C.surfaceRev() : 0; S.per.push([r !== rev ? 1 : 0, S.lift - l, S.liftN - k]); rev = r; } };
});
for (let i = 0; i < SEC * 30; i += 15) { await page.evaluate(() => window.__go(15)); await page.waitForTimeout(5); }
const r = await page.evaluate(() => window.__SF);
await heap('אחרי הנסיעה');
// מחיר מדידה אחת של גובה (הרכבים במצב בדיקה לא מודדים, ולכן בנפרד): נקודות סביב השחקן
const one = await page.evaluate(() => { const T = window.__TC3D, C = T.api('city'), p = T.api('player').position(); let s = 0; const a = performance.now(); for (let i = 0; i < 4000; i++) s += C.standLift(p.x + (i % 63) - 31, p.z + (i % 61) - 30) || 0; return (performance.now() - a) / 4000 * 1000; });
console.log(`מדידת גובה אחת: ${one.toFixed(1)} מיקרו-שניות`);
const st = (a) => { const b = [...a].sort((x, y) => x - y), q = (k) => b[Math.min(b.length - 1, Math.floor(k * b.length))] || 0; return `n=${b.length} חציון ${q(0.5).toFixed(3)} p95 ${q(0.95).toFixed(3)} מרבי ${q(1).toFixed(3)}`; }, mb = (n) => (n / 1048576).toFixed(2);
console.log('surface.detail, מ"ש:', st(r.detail.map((x) => x[0])), `· הועבר ${mb(r.detail.reduce((a, x) => a + x[1], 0))} מ"ב, בשימוש ${mb(r.detail.reduce((a, x) => a + x[2], 0))}, הגדול ${mb(Math.max(0, ...r.detail.map((x) => x[1])))}`);
console.log('בקשה, מ"ש:', st(r.ask.map((x) => x[0])), '· תשובה, ק"ב:', st(r.ans.map((x) => x[0] / 1024)), '· משולשים ב-Worker:', r.ans.length ? r.ans.at(-1)[1] : '-');
const on = r.per.filter((x) => x[0]), off = r.per.filter((x) => !x[0]);
console.log('standLift לפריים, מ"ש (עטוף: ' + r.wrapped + '): עם משטח חדש', st(on.map((x) => x[1])), '| בלי', st(off.map((x) => x[1])), '| קריאות', st(on.map((x) => x[2])));
if (errs.length) console.log('✗ שגיאות:', errs.slice(0, 3)); await browser.close(); process.exit(errs.length ? 1 : 0);
