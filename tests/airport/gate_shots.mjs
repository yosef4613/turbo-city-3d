#!/usr/bin/env node
// r10-airport (188): הנוסעים ליד השער — תור לעלייה, יורדים, הטיילת והמדרגות הנעות. צילום וספירה, מול אותם מקומות בלי נוסעים.
// node tests/airport/gate_shots.mjs <dist> [תיקייה] [--q low|high] [--only שם]   (הטיסות מוזמנות באירוע, כדי לא לחכות עשר דקות לטיסה הבאה)
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes('--' + k) ? av[av.indexOf('--' + k) + 1] : d), OUT = av[1] && !av[1].startsWith('--') ? av[1] : 'shots_gate', Q = arg('q', 'low'), ONLY = arg('only', '');
fs.mkdirSync(OUT, { recursive: true });
const srv = await serve(av[0] || 'dist', 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +arg('dsf', 1) }); p.setDefaultTimeout(120000); let bad = 0;
p.on('console', (m) => { if (m.type() === 'error' || /טרמינל:/.test(m.text())) { bad++; console.log('· ' + m.text().slice(0, 300)); } }); p.on('pageerror', (e) => { bad++; console.log('· ' + e.message); });
await p.goto(`${srv.url}?test&nosave&nomenu&quality=${Q}&tod=12&seed=3`); await p.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error');
await p.evaluate(() => { const T = window.__TC3D, P = T.api('player'); T.step(5); if (P.mode() === 'drive') { P.exit(); T.step(40); } const t = T.api('city').terminal(), d = t.door(); P.teleport(d.x, d.z, Math.PI); T.step(5); t.enter(); });
await p.waitForFunction(() => { const T = window.__TC3D; T.step(1); return T.api('city').terminal().inside(); }, null, { polling: 300 });
// [שם, x מהדלת של שער 4, z, כיוון, גובה מבט, הטיסה: dir, at (שלילי — כבר באמצע)]
const S = [['queue', 9, 41.2, Math.PI + 0.75, 0.04, 'out', -14], ['queue_head', 3.6, 45.4, Math.PI + 0.62, 0.02, 'out', -14], ['wait', 14, 42.2, Math.PI - 0.25, -0.02, 'out', 8], ['crew', -5.5, 42.0, Math.PI - 0.85, 0.02, 'crewOn', 4], ['arrive', -11, 41.5, Math.PI - 0.9, 0.02, 'in', -40], ['promenade', 8, 43, Math.PI / 2 - 0.02, 0, 'in', -62]];
try {
  for (const [name, dx, z, yaw, pitch, dir, at] of S) {
    if (ONLY && ONLY !== name) continue;
    const r = await p.evaluate(([dx, z, yaw, pitch, dir, at, name]) => {
      const T = window.__TC3D, tm = T.api('city').terminal(), V = tm._internal(), g = V.crowd.gate(4);
      V.crowd.clear(); T.emit('airport:pax', { plane: 'T' + name, stand: 'G4', gate: 4, type: 'AC-NB-01', dir, n: dir === 'crewOn' ? 6 : 66, gap: 1, at, airline: 'coral' }); tm.walkTo(g.x + dx, z, yaw, pitch, 0); T.step(90); tm.walkTo(g.x + dx, z, yaw, pitch, 0); T.step(2); T.render();
      const i = T.api('render').renderer().info.render; return { ...V.crowd.stats(), held: V.held.mesh.count, calls: i.calls, tris: i.triangles };
    }, [dx, z, yaw, pitch, dir, at, name]);
    await p.waitForTimeout(300); await p.evaluate(() => window.__TC3D.render()); await p.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 84 }); console.log(name, JSON.stringify(r));
  }
} finally { await br.close(); await srv.close(); }
process.exitCode = bad ? 1 : 0;
