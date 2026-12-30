#!/usr/bin/env node
// סירה תקועה על החוף: אחרי "R — להחזיר אותה למים" היא על מים, לא צמודה לרציף או לסירה חונה, ו-W לבדו מוציא אותה.
// 24 מקומות: ליד וילות באי הדקל, במרינה, באי ובטיילת. TC3D_DIST=<build> node tests/sea/recover.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const ok = (t, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${t}${i ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`${server.url}?test&keys&nosave&tod=12&rq=low`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
const run = (f, a) => page.evaluate(f, a), step = (k) => run((q) => { for (let i = 0; i < q; i += 30) window.__TC3D.stepOnly(Math.min(30, q - i)); }, k);

// על החוף, במרחק 12 מ' מסירה חונה — לכיוון היבשה הקרובה; ועוד כמה נקודות קבועות
const spots = await run(() => {
  const T = window.__TC3D, W = T.api('world'), L = T.api('moored').list(), out = [[600, 1350]];
  const dry = (x, z) => !W.isWater(x, z) && W.raycastGround(x, z) > 0.3;
  for (let i = 0; i < L.length && out.length < 24; i += Math.floor(L.length / 24)) {
    const s = L[i]; let best = null;
    for (let r = 4; r < 60 && !best; r += 3) for (let k = 0; k < 24 && !best; k++) { const x = s.x + Math.sin(k * 0.2618) * r, z = s.z - Math.cos(k * 0.2618) * r; if (dry(x, z)) best = [x, z]; }
    if (best) out.push(best);
  }
  return out;
});
await run(() => { const P = window.__TC3D.api('player'); if (P.mode() !== 'foot') P.exit(true); window.__TC3D.stepOnly(120); });
const res = [];
for (const [x, z] of spots) {
  await run(([a, b]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); if (window.__b) { P.exit(true); V.despawn(window.__b); } P.teleport(a, b, 0); T.stepOnly(10);
    window.__b = V.spawn('motorboat', { x: a, z: b, heading: 0 }, { driver: 'none' }); window.__b = window.__b.id || window.__b; P.enter(window.__b, true); T.stepOnly(200); }, [x, z]);
  const p0 = await run(() => { const T = window.__TC3D, p = T.api('vehicles').respawnNear(window.__b); T.stepOnly(30); const q = T.api('vehicles').get(window.__b); return { x: q.x, z: q.z, wet: T.api('world').isWater(q.x, q.z), p }; });
  await page.keyboard.down('KeyW'); await step(480); await page.keyboard.up('KeyW');
  const p1 = await run(() => { const q = window.__TC3D.api('vehicles').get(window.__b); return { x: q.x, z: q.z }; });
  res.push({ at: `${x | 0},${z | 0}`, wet: p0.wet, far: Math.round(Math.hypot(p0.x - x, p0.z - z)), out: Math.round(Math.hypot(p1.x - p0.x, p1.z - p0.z)) });
}
const stuck = res.filter((r) => r.out < 25);
ok(`R מחזיר למים: ${res.filter((r) => r.wet).length}/${res.length}`, res.every((r) => r.wet), JSON.stringify(res.filter((r) => !r.wet)));
ok(`W לבדו מוציא (25 מ' ב-8 שנ'): ${res.length - stuck.length}/${res.length}`, !stuck.length, JSON.stringify(stuck));
ok('לא רחוק מהמקום (עד 90 מ\')', res.every((r) => r.far <= 90), 'הרחוק: ' + Math.max(...res.map((r) => r.far)));
ok('בלי שגיאות', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close(); server.close && server.close();
process.exit(bad ? 1 : 0);
