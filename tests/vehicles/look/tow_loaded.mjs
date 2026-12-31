#!/usr/bin/env node
// גרר טעון, במשחק עצמו: שורה לכל זוג גרר:רכב — מהצד ומאחור (¾), ותקריב של הרווח שבין הרכב לארגזים ולכננת. המיקום על המשטח הוא של המשחק (attachTow).
// TC3D_DIST=<בנייה> node tests/vehicles/look/tow_loaded.mjs [--p tow:sedan,turbo_tow:maint] [--out docs/v2/r9-cars-b/85/tow_loaded.jpg]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), argv = process.argv.slice(2), arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const OUT = path.resolve(arg('out', path.join(ROOT, 'docs/v2/r9-cars-b/85/tow_loaded.jpg'))), W = 800, H = 500, pairs = arg('p', 'tow:sedan,turbo_tow:maint').split(',').map((s) => s.split(':'));
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(300000);
await p.goto(`${server.url}?test&nosave&nomenu&nohud&seed=7&weather=clear&tod=11&rq=high`);
await p.waitForFunction(() => document.body.dataset.state === 'ready');
await p.addStyleTag({ content: '#app > *:not(#game), body > *:not(#app) { visibility: hidden !important }' });
const S = await p.evaluate(async () => {
  const T = window.__TC3D, n = T.api('city').nearestRoad(985, 1180, 300), h = n.heading || 0;
  T.api('traffic').setDensity(0); if (T.api('player').mode() === 'drive') T.api('player').exit(true); T.api('player').teleport(n.x, n.z, h);
  for (let i = 0; i < 40; i++) { T.step(20); await new Promise((r) => setTimeout(r, 60)); }
  T.api('traffic').clearArea(n.x, n.z, 200); return { x: n.x + Math.cos(h) * 2.6, z: n.z + Math.sin(h) * 2.6, h };
});
const cells = [];
for (const [tow, car] of pairs) for (const cam of ['side', 'rear', 'gap']) {
  const got = await p.evaluate(async ([tow, car, cam, S]) => {
    const T = window.__TC3D, V = T.api('vehicles'), R = T.api('render'), P = T.api('player'), f = [Math.sin(S.h), -Math.cos(S.h)], r = [-f[1], f[0]];
    for (const v of V.list()) V.despawn(v.id);
    P.teleport(S.x - f[0] * 26 + r[0] * 9, S.z - f[1] * 26 + r[1] * 9, S.h);
    const a = V.spawn(tow, { x: S.x, z: S.z, heading: S.h }, { driver: 'none' }), b = V.spawn(car, { x: S.x - f[0] * 9, z: S.z - f[1] * 9, heading: S.h }, { driver: 'none' });
    const ok = V.attachTow(a, b), y = T.api('world').raycastGround(S.x, S.z), at = (F, X, up, lF, up2, fov) => ({ x: S.x + f[0] * F + r[0] * X, y: y + up, z: S.z + f[1] * F + r[1] * X, lx: S.x + f[0] * lF, ly: y + up2, lz: S.z + f[1] * lF, fov });
    const L = V.spec(tow).len, c = { side: at(-0.4, -L * 1.75, 1.7, -0.4, 1.3, 34), rear: at(-L * 1.35, -L * 0.62, 2.9, -0.6, 1.2, 34), gap: at(L * 0.12, -4.6, 2.5, L * 0.12, 1.75, 34) }[cam];
    for (let k = 0; k < 12; k++) { R.setCameraOverride(c); T.step(4); await new Promise((q) => setTimeout(q, 50)); }
    T.render(); return ok;
  }, [tow, car, cam, S]);
  if (!got) errs.push(`${tow} לא העמיס ${car}`);
  cells.push((await p.screenshot({ type: 'png' })).toString('base64'));
}
const c = await browser.newPage();
const b = await c.evaluate(async ([s, W, H]) => { const c = document.createElement('canvas'); c.width = W * 3; c.height = H * (s.length / 3); const x = c.getContext('2d'); for (let k = 0; k < s.length; k++) { const m = new Image(); m.src = 'data:image/png;base64,' + s[k]; await m.decode(); x.drawImage(m, (k % 3) * W, ((k / 3) | 0) * H); } return c.toDataURL('image/jpeg', 0.88).split(',')[1]; }, [cells, W, H]);
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, Buffer.from(b, 'base64')); console.log(errs.length ? '✗ ' + errs.slice(0, 3).join(' | ') : '✓ ' + OUT);
await browser.close(); server.close && server.close(); process.exit(errs.length ? 1 : 0);
