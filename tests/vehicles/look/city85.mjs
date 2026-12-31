#!/usr/bin/env node
// סבב 8.5: תמונה אחת לכל דגם, 3×3, מהמשחק עצמו בעיר ביום — שמונה זוויות סביב הרכב (חזית, ¾, צד, ¾ אחורי, אחור, מלמעלה) ונסיעה מ-10 מ'.
// node tests/vehicles/look/city85.mjs --m bus,tow [--out docs/v2/r9-cars-b/85] [--color '#fff'] [--tod 11] [--q high] [--load] · TC3D_DIST
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
import { mkInfo } from '../../../src/systems/vehicles/specs.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const OUT = path.resolve(arg('out', path.join(ROOT, 'docs/v2/r9-cars-b/85'))), W = 800, H = 500;
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(300000);
await p.goto(`${server.url}?test&nosave&nomenu&nohud&seed=7&weather=clear&tod=${arg('tod', 11)}&rq=${arg('q', 'high')}`);
await p.waitForFunction(() => document.body.dataset.state === 'ready');
await p.addStyleTag({ content: '#app > *:not(#game), body > *:not(#app) { visibility: hidden !important }' });
const spot = arg('spot', '985,1180').split(',').map(Number);
const S = await p.evaluate(async (at) => {
  const T = window.__TC3D, n = T.api('city').nearestRoad(at[0], at[1], 300);
  T.api('traffic').setDensity(0); if (T.api('player').mode() === 'drive') T.api('player').exit(true); T.api('player').teleport(n.x, n.z, n.heading || 0);
  for (let i = 0; i < 40; i++) { T.step(20); await new Promise((r) => setTimeout(r, 60)); }
  T.api('traffic').clearArea(n.x, n.z, 200); const h = n.heading || 0, off = 2.6; return { x: n.x + Math.cos(h) * off, z: n.z + Math.sin(h) * off, h };
}, spot);
const R = Math.PI / 180, conv = await browser.newPage();
const LOAD = argv.includes('--load'); // --load — מכולת 20 רגל מהנמל על משאית המכולות, כמו שהמשחק מעמיס (port · road.rigs). הקובץ: <דגם>_load.jpg
for (const t of arg('m', '').split(',')) {
  const i = mkInfo(t), g = { len: i.len, w: i.w, h: LOAD ? Math.max(i.h, 3.75) : i.h }, shots = [];
  for (const [az, el, fit] of [[0, 3, 1], [36, 9, 1], [i.kind === 'bus' ? -62 : 62, 6, 1], [90, 3, 0.97], [118, 8, 1], [146, 10, 1], [180, 5, 1], [35, 38, 1.05], ['drive']]) {
    await p.evaluate(async ([t, c, S, g, az, el, fit, load]) => {
      const T = window.__TC3D, V = T.api('vehicles'), R = T.api('render'), P = T.api('player'), f = [Math.sin(S.h), -Math.cos(S.h)], r = [-f[1], f[0]];
      const wait = () => new Promise((q) => setTimeout(q, 50)), y = (x, z) => T.api('world').raycastGround(x, z);
      for (const v of V.list()) V.despawn(v.id);
      const put = async (id) => { // המכולה רשומה בפנקס הנמל, ומצוירת לפי התנוחה של המשאית
        if (!load) return; const at = () => T.api('traffic').port(); for (let k = 0; k < 200 && !at(); k++) { T.step(4); await wait(); }
        const q = at(), u = q && q.sim.takeNow('20'); if (!u) throw new Error('אין מכולה'); const m = q.road.rigs.add(id && id.id ? id.id : id, t); u.truck = { id: 'shot' }; m.cargo = u; for (let k = 0; k < 24; k++) { T.step(2); T.render(); await wait(); }
      };
      P.teleport(S.x - f[0] * 26 + r[0] * 9, S.z - f[1] * 26 + r[1] * 9, S.h);
      if (az === 'drive') { // נוסע באמת: 10 מ' מהמצלמה עד הפגוש האחורי, בגובה מצלמת הרדיפה
        const id = V.spawn(t, { x: S.x - f[0] * 22, z: S.z - f[1] * 22, heading: S.h }, { driver: 'ai', color: c }); await put(id);
        let v = null;
        const aim = () => { v = V.get ? V.get(id) : V.list().find((q) => q.id === id); const q = v.pos || v, b = g.len / 2 + (g.len < 3 ? 5.5 : 10) /* דו־גלגלי: קרוב יותר */; const cx = q.x - f[0] * b - r[0] * 3.2, cz = q.z - f[1] * b - r[1] * 3.2;
          R.setCameraOverride({ x: cx, y: y(cx, cz) + 2.3 + g.h * 0.25, z: cz, lx: q.x, ly: y(q.x, q.z) + g.h * 0.45, lz: q.z, fov: 36 }); };
        for (let k = 0; k < 26; k++) { V.setControls(id, { throttle: 0.55, brake: 0, steer: 0, handbrake: 0 }); T.step(4); aim(); if (k % 3 === 0) await wait(); }
        aim(); T.render(); return;
      }
      await put(V.spawn(t, { x: S.x, z: S.z, heading: S.h }, { driver: 'none', color: c }));
      const th = Math.tan((34 * Math.PI) / 360), sp = g.len * Math.abs(Math.sin(az)) + g.w * Math.abs(Math.cos(az)), d = (Math.max((sp * 0.56) / (th * 1.6), (g.h * 0.85) / th) + (g.len / 2) * Math.abs(Math.cos(az)) * 0.9 + (g.w / 2) * Math.abs(Math.sin(az))) * fit;
      const y0 = y(S.x, S.z), F = Math.cos(az) * Math.cos(el) * d, X = Math.sin(az) * Math.cos(el) * d;
      const cam = { x: S.x + f[0] * F - r[0] * X, y: y0 + g.h * 0.42 + Math.sin(el) * d, z: S.z + f[1] * F - r[1] * X, lx: S.x, ly: y0 + g.h * 0.46, lz: S.z, fov: 34 };
      for (let k = 0; k < 10; k++) { R.setCameraOverride(cam); T.step(4); await wait(); }
      T.render();
    }, [t, arg('color', i.colors[0]), S, g, az === 'drive' ? az : az * R, (el || 0) * R, fit, LOAD]);
    shots.push((await p.screenshot({ type: 'png' })).toString('base64'));
  }
  const b = await conv.evaluate(async ([s, W, H]) => {
    const c = document.createElement('canvas'); c.width = W * 3; c.height = H * 3; const x = c.getContext('2d');
    for (let k = 0; k < 9; k++) { const m = new Image(); m.src = 'data:image/png;base64,' + s[k]; await m.decode(); x.drawImage(m, (k % 3) * W, ((k / 3) | 0) * H); }
    x.fillStyle = '#fff'; for (const k of [1, 2]) { x.fillRect(k * W - 2, 0, 4, H * 3); x.fillRect(0, k * H - 2, W * 3, 4); }
    return c.toDataURL('image/jpeg', 0.88).split(',')[1];
  }, [shots, W, H]);
  fs.writeFileSync(path.join(OUT, t + (LOAD ? '_load' : '') + '.jpg'), Buffer.from(b, 'base64')); console.log(t, '✓');
}
if (errs.length) console.log('✗', errs.slice(0, 3).join(' | '));
await browser.close(); server.close && server.close(); process.exit(errs.length ? 1 : 0);
