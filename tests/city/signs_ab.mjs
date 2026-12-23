#!/usr/bin/env node
// שלטי העיר מקרוב, לפני ואחרי (r4-stall-gc): אותן מצלמות בשתי בניות, מול שלטי חנויות, תחנות, חוצות ובנייני ציון.
// node tests/city/signs_ab.mjs <distA> <distB> <outDir> [--q low] [--tod 12] — PNG: שמאל לפני, ימין אחרי
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const [A, B, OUT] = argv, Q = arg('--q', 'low'), TOD = arg('--tod', '12');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let cams = null;
async function shoot(dist) {
  const server = await serve(path.resolve(dist), 0), page = await browser.newPage({ viewport: { width: 1230, height: 692 } });
  page.setDefaultTimeout(600000);
  await page.goto(server.url + `?test&nosave&rstill&rq=${Q}&tod=${TOD}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready');
  await page.waitForTimeout(4000); // המותגים
  cams = cams || await page.evaluate(() => {
    let m = null; window.__TC3D.api('render').scene().traverse((o) => { if (o.name === 'city-signs') m = o; });
    const b = m.userData.board, P = m.geometry.attributes.position.array, N = m.geometry.attributes.normal.array, out = [];
    const cam = (name, c, n, d, up = 0) => out.push({ name, x: c[0] + n[0] * d + n[2] * d * 0.25, y: c[1] + up, z: c[2] + n[2] * d - n[0] * d * 0.25, lx: c[0], ly: c[1], lz: c[2], fov: 60 });
    const quad = (it, k) => { const s = it.start + k * 6, c = [0, 0, 0]; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) c[j] += P[(s + i) * 3 + j] / 6; return [c, [N[s * 3], 0, N[s * 3 + 2]]]; };
    const L = b.items.length, shops = b.items[L - 1], bills = b.items[L - 2];
    for (const k of [0, 24, 60]) { const [c, n] = quad(shops, k); cam('shop' + k, c, n, 6, -1.4); }
    { const [c, n] = quad(bills, 4); cam('billboard', c, n, 16, -5); }
    const by = (i) => b.items.find((x) => x.cell === i);
    for (const [name, i, d, u] of [['station_board', 6, 3, 0], ['station_name', 5, 7, -1.5], ['bus_stop', 0, 4, 0], ['landmark23', 23, 12, -5], ['landmark43', 43, 10, -4]]) { const it = by(i); if (it) cam(name, it.c, it.n, d, u); }
    return out;
  });
  const shots = {};
  for (const c of cams) shots[c.name] = await page.evaluate((c) => { const T = window.__TC3D, R = T.api('render'); T.api('player').teleport(c.x, c.z, 0); R.setCameraOverride(c); (T.stepOnly || T.step)(3); T.render(); return R.canvas().toDataURL('image/png'); }, c);
  await page.close(); await server.close();
  return shots;
}
const a = await shoot(A), b = await shoot(B), pg = await browser.newPage();
for (const k of Object.keys(a)) {
  const u = await pg.evaluate(async ([p, q]) => { const im = async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; }; const x = await im(p), y = await im(q), w = 640, h = 420, c = document.createElement('canvas'); c.width = w * 2 + 6; c.height = h; const g = c.getContext('2d'); g.drawImage(x, (x.width - w) / 2, (x.height - h) / 2, w, h, 0, 0, w, h); g.drawImage(y, (y.width - w) / 2, (y.height - h) / 2, w, h, w + 6, 0, w, h); return c.toDataURL('image/png'); }, [a[k], b[k]]);
  fs.writeFileSync(path.join(OUT, `${k}_${Q}_${TOD}.png`), Buffer.from(u.split(',')[1], 'base64'));
  console.log(k);
}
await browser.close();
