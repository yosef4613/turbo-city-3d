#!/usr/bin/env node
// הגלגלים של הרכב שהשחקן נוהג בו עומדים על המשטח המצויר גם בעלייה על מדרכה: הכניסה לחניון הרכבל, הלוך וחזור.
//   node tests/vehicles/curb_lift.mjs   (dist בנוי, או TC3D_DIST)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }), errs = []; page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  for (const [type, back] of [['minivan', false], ['minivan', true], ['muscle', false]]) {
    const r = await page.evaluate(async ({ type, back }) => {
      const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), C = T.api('city'), W = T.api('world'); C.cablecar();
      if (P.vehicle()) { P.exit(); T.step(30); }
      let A = [3408, 577], B = [3436, 586]; if (back) [A, B] = [B, A];
      const h = Math.atan2(B[0] - A[0], -(B[1] - A[1])), L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      P.teleport(A[0], A[1] + 3, 0); const id = V.spawn(type, { x: A[0], z: A[1], heading: h }, { driver: 'none' }); T.step(5); P.enter(id); T.step(90);
      for (let k = 0; k < 60; k++) { T.step(1); T.render(); await new Promise((q) => setTimeout(q, 20)); } // המשטח שליד השחקן מגיע מה-Worker
      const wb = (V.get(id).wb || V.spec && V.spec(type).wb || 2.8), o = V.object3d(id), v3 = o.position.clone(), out = { n: 0, sink: 0, float: 0, up: 0, log: [] };
      for (let k = 0; k < 900; k++) { // נוסעים באמת, ישר, עד 6 מ' לשנייה, פריים אחד לצעד
        const g0 = V.get(id), s = (g0.x - A[0]) * Math.sin(h) - (g0.z - A[1]) * Math.cos(h); if (s > L) { out.end = true; break; }
        if (Math.abs(g0.speed) < 6) T.input.hold('up'); else T.input.release('up'); T.step(1); T.render(); if (k % 12 === 0) await new Promise((q) => setTimeout(q, 5));
        o.updateMatrixWorld(true); if (s < 1) continue;
        for (const e of [-1, 1]) {
          v3.set(0, 0, (e * wb) / 2).applyMatrix4(o.matrixWorld); const g = W.raycastGround(v3.x, v3.z) + Math.max(C.onRoad(v3.x, v3.z) ? 0.1 : 0, C.standLift(v3.x, v3.z)), d = v3.y - g; out.n++;
          out.up = Math.max(out.up, C.standLift(v3.x, v3.z)); if (-d > out.sink) out.sink = -d; if (d > out.float) out.float = d; if (Math.abs(d) > 0.08) out.log.push([+s.toFixed(1), e, +d.toFixed(2)]);
        }
      }
      T.input.clear(); P.exit(); T.step(20); V.despawn(id); out.bad = out.log.length; out.log = out.log.slice(0, 14); return out;
    }, { type, back });
    ok(`${type}${back ? ' ביציאה' : ''}: הסרנים על המשטח המצויר`, r.end && r.up > 0.2 && r.sink < 0.09 && r.float < 0.09, JSON.stringify({ ...r, sink: +r.sink.toFixed(3), float: +r.float.toFixed(3), up: +r.up.toFixed(2) }));
  }
  ok('בלי שגיאות', !errs.length, errs[0] || '');
} finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} נכשלו` : 'הכול עבר'); process.exit(bad ? 1 : 0);
