#!/usr/bin/env node
// ביצועים ב"טורבו אוויר" ב-low: בתוך האולם, ליד ההאנגר עם ארבעה כלים, וברחבה. TC3D_DIST=<בנייה> node tests/perf/air_place.mjs
// קריאות ציור ומשולשים (כל המעברים, כולל צל), תוכניות, וזמן צעד בחציון. בבנייה בלי האולם נמדדים רק המקומות שבחוץ — להשוואה.
import { chromium } from 'playwright'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), s = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(110000);
await p.goto(s.url + '?test&budget&nosave&nomenu&rstill&quality=low&rq=low&tod=12&seed=7'); await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
const rows = await p.evaluate(async () => {
  const T = window.__TC3D, P = T.api('player'), A = (() => { try { return T.api('air'); } catch { return null; } })(), R = T.api('render').renderer(), I = R.info, out = [], has = !!(A && A.catalog && (A.catalog() || []).length), st = (n) => T.engine.loop.step(n, false), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  if (P.mode() === 'drive') P.exit(true); st(30);
  if (has) { T.api('economy').add(500000, 't'); T.emit('story:chapter', { chapter: 6 }); for (const l of ['LIC-14', 'LIC-16']) A.grant(l); await A.prepare(); for (const m of ['ruach', 'ayit', 'dror', 'barak']) A.buy(m, {}); }
  const go = async (x, z, h) => { P.teleport(x, z, h); for (let i = 0; i < 30; i++) { st(4); T.render(); if (i % 6 === 0) await wait(60); } };
  const take = (name) => { let c = 0, t = 0; const auto = I.autoReset; I.autoReset = false; for (let i = 0; i < 6; i++) { st(2); I.reset(); T.render(); c = Math.max(c, I.render.calls); t = Math.max(t, I.render.triangles); } I.autoReset = auto; const q = []; for (let i = 0; i < 240; i++) { const a = performance.now(); st(1); q.push(performance.now() - a); } q.sort((a, b) => a - b); out.push({ name, calls: c, ktris: Math.round(t / 1000), programs: I.programs.length, stepMs: +q[120].toFixed(3), p95: +q[228].toFixed(3) }); };
  for (const [n, x, z, h] of [['רחוק: מרכז העיר', 1961, 1735, 0], ['הטרמינל', 1900, 3345, 1.2], ['הרחבה, אל ההאנגר', 2392, 3500, 0], ['בתוך ההאנגר', 2378, 3438, 0.5]]) { await go(x, z, h); take(n); }
  if (!has) { const C = T.api('city').rooms(), id = C.list ? (C.list().map((q) => q.id || q).find((q) => /mega/.test(q)) || 'mega') : 'mega'; try { await C.enter(id, { force: true }); for (let i = 0; i < 40 && !C.inside(); i++) { st(6); await wait(60); } for (let i = 0; i < 24; i++) { st(4); T.render(); } if (C.inside()) take('להשוואה, חדר: ' + C.building()); } catch { /* אין */ } }
  if (has) { const C = T.api('city').rooms(); await C.enter('airhall', { force: true }); for (let i = 0; i < 40 && !C.inside(); i++) { st(6); await wait(60); } for (const [n, x, z, h] of [['האולם: מהדלת', 0, -1.6, 0], ['האולם: אל המסוקים', -2, -22, -0.9], ['האולם: אל המטוסים', 2, -21, 0.9]]) { C.walkTo(x, z, h, 0); for (let i = 0; i < 24; i++) { st(4); T.render(); } take(n); } }
  return out;
});
for (const r of rows) console.log(`${r.name.padEnd(22)} קריאות ${String(r.calls).padStart(3)} · משולשים ${String(r.ktris).padStart(4)}k · תוכניות ${r.programs} · צעד ${r.stepMs} מ"ש (95%: ${r.p95})`);
await b.close(); process.exit(0);
