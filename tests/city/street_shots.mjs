#!/usr/bin/env node
// (r4-gfx-streets) 14 נקודות קבועות בגובה העיניים: נהג והולך רגל — לפני/אחרי.
// node tests/city/street_shots.mjs <תיקייה> [--q low,high] [--cond day,night,rain] [--only id,id] [--w 1280 --h 720] [--jpg]
//   ‏TC3D_DIST — בנייה אחרת. ‏rain = לילה עם גשם; ‏dayrain = יום עם גשם. טעינה אחת לכל איכות×תנאי, וכל הנקודות בה.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || '/tmp/street_shots');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const QS = arg('--q', 'low').split(','), CONDS = arg('--cond', 'day').split(',');
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const W = +arg('--w', 1280), H = +arg('--h', 720), JPG = process.argv.includes('--jpg');
const BUS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world/world.json'), 'utf8')).bus.loops.flatMap((l) => l.stops);
const COND = { day: [12, ''], night: [22, ''], rain: [22, 'rain'], dayrain: [13, 'rain'], dusk: [18.6, ''] };
// at — ליד איזו נקודה; right — מטרים ימינה ממרכז הכביש (או edge — מהשפה פנימה אל המדרכה); up — גובה; flip — הכיוון ההפוך;
// ahead/look — לאן מביטים; shop — הצילום מול חזית של חנות (המותג; dist, along); cam — מפורש
export const SHOTS = [
  { id: '01_avenue_drive', at: [2003, 1660], right: 3, up: 1.45, ahead: 60, look: 2.2 },
  { id: '02_avenue_walk', at: [2005, 1850], edge: 1.6, up: 1.65, ahead: 40, look: 1.6, yaw: -0.12 },
  { id: '03_alley', at: [1300, 1955], right: 0.5, up: 1.65, ahead: 40, look: 1.8 },
  { id: '04_square', cam: [1990, 1.65, 1752, 1945, 3, 1712] },
  { id: '05_highway', at: [2200, 390], right: 4, up: 1.45, ahead: 80, look: 1.6 },
  { id: '06_promenade', at: [937, 1600], edge: 2.4, up: 1.65, ahead: 40, look: 1.4 },
  { id: '07_shop_street', shop: ['bistro', 'cafe', 'books'], dist: 7.5, along: -11, up: 1.65 },
  { id: '08_shop_front', shop: ['corner', 'haircut', 'vine'], dist: 6.5, along: 2, up: 1.6 },
  { id: '09_shop_old', shop: ['flowers', 'market', 'shibolet'], dist: 6, along: 5, up: 1.6, d: 'oldtown' },
  { id: '10_parking', at: [3280, 3390], right: 0, up: 1.6, ahead: 40, look: 1.2 },
  { id: '11_busstop', bus: 1, up: 1.65 },
  { id: '12_junction', signal: [2005, 1828], up: 1.45 },
  { id: '13_suburb', at: [2105, 2290], right: 2, up: 1.45, ahead: 60, look: 1.8 },
  { id: '14_road_close', at: [1640, 1850], right: 2, up: 1.45, ahead: 14, look: 0.1 },
];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0;
  for (const q of QS) for (const cd of CONDS) {
    const [tod, wx] = COND[cd];
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 600)); });
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${server.url}?test&tod=${tod}&rq=${q}${wx ? '&weather=' + wx : ''}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
    await page.evaluate((b) => { window.__TC3D_BUS = b; }, BUS);
    await page.addStyleTag({ content: '#ui, #hud, #app > *:not(canvas):not(#game), .hud { visibility: hidden !important; }' });
    for (const s of SHOTS.filter((x) => !only.length || only.some((o) => x.id.includes(o)))) {
      const res = await page.evaluate(async (s) => {
        const T = window.__TC3D, C = T.api('city'), Wd = T.api('world');
        const gy = (x, z) => { const a = Wd.heightAt(x, z) || 0, b = C.heightOnRoad ? C.heightOnRoad(x, z) : null; return Number.isFinite(b) ? Math.max(a, b) : a; };
        const G = C.roadGraph(), wOf = (r) => { const e = r && G.edges.find((q) => q.id === r.edgeId); return (e && G.classes[e.cls] && G.classes[e.cls].width) || 10; };
        let c;
        if (s.cam) { const [x, y, z, lx, ly, lz] = s.cam; c = { x, y: gy(x, z) + y, z, lx, ly: gy(lx, lz) + ly, lz }; }
        else if (s.shop) {
          const L = C.shops().filter((r) => r.sign && (!s.d || r.district === s.d));
          const r = s.shop.map((b) => L.find((q) => q.brand === b)).find(Boolean) || L[0];
          const { x, z, nx, nz } = r.sign, tx = -nz, tz = nx;
          const cx = x + nx * s.dist + tx * s.along, cz = z + nz * s.dist + tz * s.along;
          c = { x: cx, y: gy(cx, cz) + s.up, z: cz, lx: x, ly: gy(x + nx, z + nz) + 1.9, lz: z, brand: r.brand };
        } else if (s.bus != null) {
          const b = window.__TC3D_BUS[s.bus];
          const r = C.nearestRoad(b.x, b.z, 60), fx = Math.sin(b.heading), fz = -Math.cos(b.heading), rx = -fz, rz = fx;
          const e = (wOf(r) / 2) + 1.4;
          const x = r.x + rx * e - fx * 11, z = r.z + rz * e - fz * 11;
          c = { x, y: gy(x, z) + s.up, z, lx: r.x + rx * e, ly: gy(b.x, b.z) + 1.5, lz: r.z + rz * e };
        } else {
          const p = s.signal || s.at, r = C.nearestRoad(p[0], p[1], 90);
          const h = r.heading + (s.flip ? Math.PI : 0), fx = Math.sin(h), fz = -Math.cos(h), rx = -fz, rz = fx;
          const o = s.edge != null ? wOf(r) / 2 + s.edge : s.right != null ? s.right : 3;
          const x = r.x + rx * o, z = r.z + rz * o, h2 = h + (s.yaw || 0), A = s.ahead || 45;
          const lx = x + Math.sin(h2) * A, lz = z - Math.cos(h2) * A;
          c = { x, y: gy(x, z) + s.up, z, lx, ly: gy(lx, lz) + (s.look ?? 1.6), lz };
        }
        const dl = Math.hypot(c.lx - c.x, c.lz - c.z) || 1, ux = (c.lx - c.x) / dl, uz = (c.lz - c.z) / dl;
        T.api('player').teleport(c.x - ux * 14, c.z - uz * 14, Math.atan2(ux, -uz));
        T.api('render').setCameraOverride({ x: c.x, y: c.y, z: c.z, lx: c.lx, ly: c.ly, lz: c.lz, fov: s.fov || 62 });
        for (let i = 0; i < 10; i++) { T.step(4); await new Promise((r) => setTimeout(r, 10)); }
        T.render();
        const st = T.api('render').stats();
        return { calls: st.calls, tris: st.triangles, x: Math.round(c.x), z: Math.round(c.z), brand: c.brand };
      }, s).catch((e) => ({ err: e.message.slice(0, 300) }));
      const f = path.join(OUT, `${s.id}_${q}_${cd}.${JPG ? 'jpg' : 'png'}`);
      await page.screenshot(JPG ? { path: f, type: 'jpeg', quality: 80 } : { path: f });
      if (res.err) bad++;
      console.log(s.id, q, cd, JSON.stringify(res));
    }
    if (errs.length) { bad++; console.log('שגיאות:', [...new Set(errs)].slice(0, 4).join('\n')); }
    await page.close();
  }
  await browser.close(); await server.close();
  process.exit(bad ? 1 : 0);
}
