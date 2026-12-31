#!/usr/bin/env node
// הצעד הגס של החצר (port/index.js, r8-light): מ-100 מ' מהחצר ומעלה הגוררים והמנופים מחושבים 10 פעמים בשנייה ומוחלקים. בודק שהמצויר לא קופץ:
// בכל צעד אף אחד לא זז יותר ממה שהמהירות שלו מאפשרת, ואין צעדים שבהם כולם עומדים ואז קופצים; גם במעבר לקצב המלא (השחקן מתקרב) ובחזרה.
// TC3D_DIST=<dist> node tests/port/smooth.mjs
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 320, height: 180 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(server.url + '?test&nosave&nomenu&rq=low&tod=12&seed=7'); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
const R = await p.evaluate(() => {
  const T = window.__TC3D, P = T.api('traffic').port(), S = P.sim.S, loop = T.engine.loop, out = {}, near = S.tractors[0];
  const go = (x, z) => { T.api('player').teleport(x, z, 0); loop.step(2, false); };
  const watch = (n) => {
    const all = () => [...S.tractors.map((t) => [t.x, t.z, t.th, t.v, 0]), ...S.cranes.map((c) => [c.x, c.z, c.y, Math.hypot(c.va, c.vb, c.vy), 1])];
    let was = all(), jump = 0, moved = 0, stall = 0, last = was.map(() => 0), box = 0; const t0 = S.t;
    for (let i = 0; i < n; i++) {
      loop.step(1, false); const now = all();
      now.forEach((a, k) => { const b = was[k], d = Math.hypot(a[0] - b[0], a[1] - b[1], a[4] ? a[2] - b[2] : 0); jump = Math.max(jump, d); if (d > 1e-4) moved++; if (d < 1e-6 && last[k] > 0.05) stall++; last[k] = d; });
      for (const t of S.tractors) if (t.cargo) box = Math.max(box, Math.abs(Math.hypot(t.cargo.x - t.x, t.cargo.z - t.z) - 5.55));
      was = now;
    }
    return { jump: +jump.toFixed(3), moved, stall, box: +box.toFixed(3), sim: +((S.t - t0) / (n / 60)).toFixed(3) };
  };
  go(1400, 2640); loop.step(600, false); out.far = watch(1800); // ~150 מ' מהחצר
  out.dist = Math.round(Math.min(...S.tractors.map((t) => Math.hypot(t.x - 1400, t.z - 2640))));
  go(1215, 2700); out.close = watch(900); go(1400, 2640); out.back = watch(900); void near;
  return out;
});
await br.close(); await server.close();
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
console.log(JSON.stringify(R));
ok(R.dist > 74, `השחקן מחוץ לטווח הקצב המלא (${R.dist} מ')`);
for (const [k, n] of [['far', 'רחוק, 30 שנ\''], ['close', 'קרוב'], ['back', 'חזרה לרחוק']]) { ok(R[k].jump <= 0.17, `${n}: הצעד הגדול ביותר ${R[k].jump} מ' (גורר ב-9 מ' לשנייה — 0.15)`); ok(R[k].moved > 500 && R[k].stall === 0, `${n}: התנועה רציפה (${R[k].moved} תזוזות, ${R[k].stall} עצירות פתאום)`); ok(R[k].box < 0.02, `${n}: המכולה צמודה לגורר (${R[k].box})`); ok(Math.abs(R[k].sim - 1) < 0.02, `${n}: שעון החצר בקצב הנכון (${R[k].sim})`); }
ok(!errs.length, 'בלי שגיאות ' + errs.slice(0, 2)); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
