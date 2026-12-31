#!/usr/bin/env node
// r9-cars-a (3.6): לוח של שמונה זוויות לכל דגם, במשחק עצמו, ברחוב ביום: חזית ישרה, 36°, 62°, צד מלא, 118°, 146°, אחור ישר, ומלמעלה. 1600×2000. עם --drive 1 גם שורה מ-10 מטר בנסיעה.
// TC3D_DIST=<בנייה> node tests/vehicles/look/city4.mjs --m a,b [--out docs/v2/r9-cars-a/85] [--c '#24476B'] [--tod 11] [--q high] [--jq 84] [--az '146,10;180,5' — רק הזוויות האלה]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
import { mkInfo } from '../../../src/systems/vehicles/specs.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), argv = process.argv.slice(2), arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const OUT = path.resolve(arg('out', path.join(ROOT, 'docs/v2/r9-cars-a/85'))), list = arg('m', 'sedan').split(','), W = 800, H = 500; fs.mkdirSync(OUT, { recursive: true });
const COLOR = { sedan: '#24476B', hothatch: '#2F7FD1', mpv: '#F1F1EE', compact: '#7FB2E5', sedan3: '#F1F1EE', ev: '#C8312B', micro: '#E06A1A', allroad: '#1F8A70', jogger: '#AEB4BA', grandmpv: '#4A4F55', minipickup: '#2F7FD1', workpickup: '#AEB4BA', offpickup: '#8C3B22' };
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(300000);
await p.goto(`${server.url}?test&nosave&nomenu&nohud&seed=7&weather=clear&tod=${arg('tod', 11)}&rq=${arg('q', 'high')}`);
await p.waitForFunction(() => document.body.dataset.state === 'ready');
await p.addStyleTag({ content: '#app > *:not(#game), body > *:not(#app) { visibility: hidden !important }' });
const S = await p.evaluate(async () => {
  const T = window.__TC3D, n = T.api('city').nearestRoad(985, 1180, 300);
  T.api('traffic').setDensity(0); if (T.api('player').mode() === 'drive') T.api('player').exit(true); T.api('player').teleport(n.x, n.z, n.heading || 0);
  for (let i = 0; i < 40; i++) { T.step(20); await new Promise((r) => setTimeout(r, 60)); }
  T.api('traffic').clearArea(n.x, n.z, 200); const h = n.heading || 0; return { x: n.x + Math.cos(h) * 2.6, z: n.z + Math.sin(h) * 2.6, h };
});
const sp = await browser.newPage({ viewport: { width: W * 2, height: H * (arg('az', '') ? Math.ceil(arg('az').split(';').length / 2) : +arg('drive', 0) ? 5 : 4) } });
for (const t of list) {
  const i = mkInfo(t), cells = [];
  for (const [az, el, far] of arg('az', '') ? arg('az').split(';').map((v) => v.split(',').map(Number)) : [[0, 3], [36, 9], [62, 6], [90, 3], [118, 8], [146, 10], [180, 5], [35, 38], ...(+arg('drive', 0) ? [[150, 14, 10], [32, 12, 10]] : [])]) { // השלישי בזוג: 10 מטר מהרכב, בנסיעה
    await p.evaluate(async ([t, c, S, g, az, el, far]) => {
      const T = window.__TC3D, V = T.api('vehicles'), R = T.api('render'), P = T.api('player');
      for (const v of V.list()) V.despawn(v.id);
      const f = [Math.sin(S.h), -Math.cos(S.h)], r = [-f[1], f[0]]; P.teleport(S.x - f[0] * 26 + r[0] * 9, S.z - f[1] * 26 + r[1] * 9, S.h);
      const id = V.spawn(t, { x: S.x, z: S.z, heading: S.h }, { driver: far ? 'ai' : 'none', color: c });
      const th = Math.tan((34 * Math.PI) / 360), a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, sn = Math.abs(Math.sin(a)), cs = Math.abs(Math.cos(a)), q = g.len * sn + g.w * cs, d = far ? far + g.len / 2 : Math.max((q * 0.56) / (th * 1.6), (g.h * 0.85) / th) + (g.len / 2) * cs * 0.9 + (g.w / 2) * sn;
      for (let k = 0; k < 10; k++) {
        if (far && V.control) V.control(id, { throttle: 0.5, steer: 0 }); T.step(4);
        const v = V.get(id) || S, y0 = T.api('world').raycastGround(v.x, v.z), F = Math.cos(a) * Math.cos(e) * d, X = Math.sin(a) * Math.cos(e) * d;
        R.setCameraOverride({ x: v.x + f[0] * F - r[0] * X, y: y0 + g.h * 0.42 + Math.sin(e) * d, z: v.z + f[1] * F - r[1] * X, lx: v.x, ly: y0 + g.h * 0.46, lz: v.z, fov: 34 }); await new Promise((z) => setTimeout(z, 50));
      }
      T.step(1); T.render();
    }, [t, arg('c', COLOR[t] || i.colors[0]), S, { len: i.len, w: i.w, h: i.h }, az, el, far || 0]);
    cells.push((await p.screenshot({ type: 'png' })).toString('base64'));
  }
  await sp.setContent(`<body style="margin:0;display:grid;grid-template-columns:${W}px ${W}px">${cells.map((b) => `<img style="display:block" src="data:image/png;base64,${b}">`).join('')}</body>`);
  await sp.screenshot({ path: path.join(OUT, t + '.jpg'), type: 'jpeg', quality: +arg('jq', 84) }); console.log(t);
}
console.log(errs.length ? '✗ ' + errs.slice(0, 3).join(' | ') : '✓ בלי שגיאות'); await browser.close(); server.close && server.close(); process.exit(errs.length ? 1 : 0);
