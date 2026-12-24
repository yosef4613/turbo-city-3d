#!/usr/bin/env node
// (r6-bikes) צילומים של המתקן ושל הרוכב (מהצד, מאחור, בנסיעה ובעמידה) ← docs/v2/bicycle/
// שימוש: node tests/vehicles/bicycle_shots.mjs  (אחרי vite build)
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { palmXZ, palmHeading } from '../../src/shared/palm.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'docs/v2/bicycle');
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(server.url + '?test&keys&nosave&nomenu&seed=3&tod=12&weather=clear&rq=low');
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 180000 });
  const ev = (fn, a) => page.evaluate(fn, a);
  // צעדים עם פריים כל 3 — התנוחה של הרוכב מתמזגת לפי פריימים, לא לפי צעדי סימולציה
  const run = (n) => ev((n) => { for (let i = 0; i < n; i += 3) window.__TC3D.step(3); }, n);
  const shot = async (name) => {
    await ev(() => window.__TC3D.step(1));
    await page.waitForTimeout(600);
    await ev(() => window.__TC3D.step(1));
    await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 78 });
  };
  // מתקן בטיילת, עם ההנחיה
  const r = await ev(() => {
    const T = window.__TC3D, C = T.api('city'), W = T.api('world'), P = T.api('player');
    const l = C.bikeRacks().filter((q) => (W.district(q.x, q.z) || {}).id === 'marina'), r = l[Math.floor(l.length / 2)];
    const c = [[r.x + Math.cos(r.heading) * 1.3, r.z + Math.sin(r.heading) * 1.3], [r.x - Math.cos(r.heading) * 1.3, r.z - Math.sin(r.heading) * 1.3]];
    const d = c.map(([x, z]) => { const q = W.nearestRoad(x, z, 60); return q ? Math.hypot(q.x - x, q.z - z) : 1e9; });
    const s = d[0] <= d[1] ? c[0] : c[1];
    if (P.mode() === 'drive') P.exit(true);
    P.teleport(s[0], s[1], Math.atan2(r.x - s[0], -(r.z - s[1])));
    T.step(150);
    return { ...r, sx: s[0], sz: s[1] };
  });
  await shot('1-rack');
  await page.keyboard.down('KeyE'); await ev(() => window.__TC3D.step(2)); await page.keyboard.up('KeyE');
  await run(60);
  await shot('2-taken');
  // על שדרת הדקל: מצלמת המשחק ומצלמות צד
  const h = palmHeading(1, 0), [px, pz] = palmXZ(-190, 0), x = px + Math.cos(h) * 5.5, z = pz + Math.sin(h) * 5.5;
  await ev(({ x, z, h }) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    P.exit(true); T.step(5); P.teleport(x + 3, z, h); T.step(60);
    for (const v of V.list()) if (v.driver !== 'player' && Math.hypot(v.x - x, v.z - z) < 40) V.despawn(v.id);
    P.enter(V.spawn('bicycle', { x, z, heading: h }, { driver: 'none', color: '#C9261F' })); T.step(30);
  }, { x, z, h });
  await run(90);
  // מצלמה יחסית לאופניים: fwd — קדימה, right — ימינה
  const cam = (fwd, right, up, ly = 0.9, fov = 40) => ev(({ fwd, right, up, ly, fov }) => {
    const T = window.__TC3D, V = T.api('vehicles'), v = V.get(T.api('player').vehicle()), s = Math.sin(v.heading), c = Math.cos(v.heading);
    T.api('render').setCameraOverride({ x: v.x + s * fwd + c * right, y: v.y + up, z: v.z - c * fwd + s * right, lx: v.x, ly: v.y + ly, lz: v.z, fov });
  }, { fwd, right, up, ly, fov });
  const free = () => ev(() => window.__TC3D.api('render').setCameraOverride(null));
  await cam(0, -3.4, 1.2); await shot('3-stand-left');
  await cam(0, 3.4, 1.2); await shot('4-stand-right');
  await cam(-3.6, -0.8, 1.7); await shot('5-stand-back');
  await free(); await run(60); await shot('6-chase-stand');
  await page.keyboard.down('KeyW'); await run(180);
  await shot('7-chase-ride');
  await cam(0.2, 3.4, 1.2); await shot('8-ride-right-a');
  await run(12); await cam(0.2, 3.4, 1.2); await shot('9-ride-right-b');
  await cam(-3.6, -0.8, 1.7); await shot('10-ride-back');
  await page.keyboard.down('ShiftLeft'); await run(150); await cam(0.2, 3.4, 1.2); await shot('11-ride-fast'); await page.keyboard.up('ShiftLeft');
  await free(); await page.keyboard.down('KeyA'); await run(36); await cam(-4, 0, 1.6); await shot('12-turn-back'); await page.keyboard.up('KeyA');
  await page.keyboard.up('KeyW');
  console.log('מתקן', Math.round(r.x), Math.round(r.z), 'שגיאות:', errors.length, errors.slice(0, 3).join(' | '));
} finally {
  await browser.close();
  server.close && server.close();
}
