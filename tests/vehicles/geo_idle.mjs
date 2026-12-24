#!/usr/bin/env node
// ה-Worker של דגמי הרכב נסגר כשאין לו עבודה (הזיכרון שלו משתחרר), ובקשה מאוחרת לדגם נדיר פותחת אותו שוב — בלי בנייה בחוט הראשי.
// node tests/vehicles/geo_idle.mjs · ‏TC3D_DIST
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const srv = await serve(process.env.TC3D_DIST || 'dist', 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 320, height: 180 } }); p.setDefaultTimeout(300000); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`${srv.url}?test&realidle&nosave&nomenu&rq=low&seed=3&tod=12`); await p.waitForFunction(() => document.body.dataset.state === 'ready');
let bad = 0; const ok = (n, c, d) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} — ${d}`); };
const geo = () => p.evaluate(() => window.__TC3D.api('vehicles').perf().geo);
const live = () => p.workers().filter((w) => /geo_worker/.test(w.url())).length;
await p.waitForFunction(() => window.__TC3D.api('vehicles').perf().geo.done); const a = await geo();
ok('כל הדגמים שמוכנים מראש הגיעו', a.failed === 0 && a.worker > 20, JSON.stringify({ worker: a.worker, failed: a.failed }));
await p.waitForTimeout(17000); const b = await geo(); ok('אחרי 15 שנ\' בלי עבודה ה-Worker סגור', !b.open && live() === 0, `חיים ${live()}`);
const r = await p.evaluate(async () => {
  const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player').position(), S = new Set(['']), out = [];
  const types = V.types ? V.types() : []; const g0 = V.perf().geo;
  for (const t of types.map((x) => x.id || x)) { const n = V.perf().geo.worker, id = V.spawn(t, { x: P.x + 8, z: P.z + 8, heading: 0 }); T.stepOnly(2); T.render(); let ms = 0; while (V.perf().geo.queue + (V.perf().geo.done ? 0 : 1) > 0 && ms < 15000) { await new Promise((q) => setTimeout(q, 50)); ms += 50; } const got = V.perf().geo.worker - n; V.despawn(id); if (got) { out.push([t, ms]); if (out.length > 2) break; } }
  return { out, n: types.length, g0, g: V.perf().geo };
});
ok('דגם שלא היה מוכן: ה-Worker נפתח שוב ומחזיר אותו', r.out.length > 0 && r.g.opened === 2 && r.g.failed === 0 && r.g.sync === r.g0.sync, JSON.stringify([r.n, r.out, r.g.opened, r.g.sync - r.g0.sync]));
await p.waitForTimeout(17000); ok('ונסגר שוב', live() === 0, `חיים ${live()}`);
ok('בלי שגיאות', !errs.length, errs.slice(0, 2).join(' | ')); await br.close(); process.exit(bad ? 1 : 0);
