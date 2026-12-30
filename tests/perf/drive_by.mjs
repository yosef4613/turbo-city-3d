#!/usr/bin/env node
// נסיעה ליד המקומות שיש להם פנים: אף שיידר לא מתקמפל תוך כדי נסיעה (סבב 4, מכונה 46; נמצא אצל מכונה 70).
//   node tests/perf/drive_by.mjs [--dist <dir>] [--sec 180] [--seg mall,terminal,garage,house8,neighbor,skytower, או כל מקום מ-city/rooms: bakery,choco…]
// הלולאה האמיתית רצה, הרכב נוסע הלוך וחזור על הכביש הקרוב לדלת. קומפילציה (linkProgram) נספרת "בנסיעה" כשהרכב זז ב-0.7 השניות
// האחרונות. בסוף: עוצרים ויורדים ליד הקניון — והבנייה ברקע כן מתקדמת. הציור עצמו מנוטרל (SwiftShader).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const DIST = path.resolve(arg('--dist', path.join(ROOT, 'dist'))), SEC = Number(arg('--sec', 180)), SEGS = arg('--seg', 'mall,terminal,garage,house8,neighbor,skytower').split(',');
let fail = 0; const ok = (n, c, x) => { console.log((c ? '✓ ' : '✗ ') + n + ' — ' + x); if (!c) fail++; };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  const D = window.__DB = { links: [], moveAt: -1e9, dist: 0, on: false }, P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  P.linkProgram = function (p) { if (D.on) D.links.push({ moving: performance.now() - D.moveAt < 700, at: (this.getAttachedShaders(p) || []).map((h) => { const q = this.getShaderSource(h) || ''; return (/#define SHADER_NAME (.*)/.exec(q) || [])[1] + ':' + ((q.match(/#define (USE_\w+|TC\w*)/g) || []).map((x) => x.slice(8)).join(',')); }).join(' / ').slice(0, 500) + ' ← ' + (new Error().stack || '').split('\n').slice(2, 14).map((s) => (/at (\S+)/.exec(s) || [])[1]).join('<') }); return link.call(this, p); };
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) P[n] = function () {};
});
await page.goto(server.url + '?test&run&realidle&nosave&nomenu&rq=low&rsoft=0&rweak=1&tod=12&seed=3');
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 600000 });
await page.waitForTimeout(3000);
const each = SEC / SEGS.length;
for (const seg of SEGS) {
  const r = await page.evaluate(async ([seg, sec]) => {
    const T = window.__TC3D, P = T.api('player'), C = T.api('city'), D = window.__DB;
    const d = { mall: () => C.mall().door(), terminal: () => C.terminal().door(), garage: () => T.api('growth').interior().places()[0].door, house8: () => T.api('home').info().door, neighbor: () => T.api('home').neighbor.info().door, skytower: () => C.skytower().door() }[seg] ? { mall: () => C.mall().door(), terminal: () => C.terminal().door(), garage: () => T.api('growth').interior().places()[0].door, house8: () => T.api('home').info().door, neighbor: () => T.api('home').neighbor.info().door, skytower: () => C.skytower().door() }[seg]() : C.rooms().door(seg); // שם אחר — מקום של ערכת החדרים
    const near = T.api('world').nearestRoad(d.x, d.z, 200) || C.nearestRoad(d.x, d.z, 200);
    if (P.mode() !== 'drive') return { err: 'לא ברכב' };
    const h = near && near.heading != null ? near.heading : near && near.tx != null ? Math.atan2(near.tx, -near.tz) : 0;
    const x = near ? near.x : d.x, z = near ? near.z : d.z;
    const work = () => { const I = T.interiors ? T.interiors() : { places: {}, offload: {} }; return Object.values(I.places).reduce((a, q) => a + (q.steps || 0), 0) + (I.offload.jobs || 0) + performance.getEntriesByType('resource').filter((e) => /\/room-[^/]*\.js/.test(e.name)).length; }; // גם קובץ של מבנה שנטען
    let w0 = work(), wMove = 0, since = 1e12; // since — מתי התחיל לזוז (הצעד שכבר רץ באותו פריים לא נספר)
    D.links = []; D.on = true; D.dist = 0; let max = 0, still = 0, frames = 0, last = performance.now();
    const t0 = performance.now(); let dir = 0, tNext = 0, px = NaN, pz = NaN;
    T.input.hold('up');
    while (performance.now() - t0 < sec * 1000) {
      const t = performance.now(), p = P.position(), v = Math.abs(p.speed || 0);
      if (v > 1) { if (t - D.moveAt > 700) since = t; D.moveAt = t; } else still += t - last;
      const w1 = work(); if (t - D.moveAt < 650 && t - since > 100) wMove += Math.max(0, w1 - w0); w0 = w1;
      last = t; frames++; if (v > max) max = v; const q = Math.hypot(p.x - px, p.z - pz); if (q < 5) D.dist += q; px = p.x; pz = p.z;
      if (t > tNext) { const hh = h + (dir ? Math.PI : 0); P.teleport(x - Math.sin(hh) * 45, z + Math.cos(hh) * 45, hh); dir ^= 1; tNext = t + 6000; }
      await new Promise((r) => requestAnimationFrame(r));
    }
    T.input.release('up'); D.on = false;
    const mv = D.links.filter((l) => l.moving);
    return { moving: mv.length, steps: wMove, stopped: D.links.length - mv.length, max: +max.toFixed(1), dist: Math.round(D.dist), stillSec: +(still / 1000).toFixed(1), frames, doorToRoad: Math.round(Math.hypot(x - d.x, z - d.z)), who: [...new Set(mv.map((l) => l.at))].slice(0, 3) };
  }, [seg, each]);
  ok(`נסיעה ליד ${seg}, ${Math.round(each)} שנ׳: 0 קומפילציות ו-0 צעדי טעינה תוך כדי נסיעה`, !r.err && r.moving === 0 && r.steps === 0 && r.dist > each * 2, JSON.stringify(r));
}
const st = await page.evaluate(async () => {
  const T = window.__TC3D, P = T.api('player'), d = T.api('city').mall().door(); if (P.mode() === 'drive') P.exit(); await new Promise((r) => setTimeout(r, 2500));
  P.teleport(d.x + 15, d.z + 15, 0); const t0 = performance.now(); const q = () => (T.interiors ? T.interiors().places.mall : {});
  while (performance.now() - t0 < 60000 && q().state !== 'ready') await new Promise((r) => setTimeout(r, 200));
  return { state: q().state, sec: +((performance.now() - t0) / 1000).toFixed(1), mode: P.mode() };
});
ok('יורדים מהרכב ליד הקניון — הוא נבנה ברקע', st.state === 'ready' && st.mode === 'foot', JSON.stringify(st));
ok('בלי שגיאות', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close(); await server.close(); process.exit(fail ? 1 : 0);
