#!/usr/bin/env node
// צילומי הטבע (סבב 4, r4-gfx-nature): 16 נקודות קבועות — פארק, שדרת עצים, גבעות, שדות, חוף, צוקים, יער, רכבל, שולי כביש, נהר.
// טעינה אחת לכל איכות, וכל הצילומים באותו עמוד. צריך בנייה מוכנה.
// ‏node tests/world/nature_shots.mjs <תיקיית פלט> [--dist <בנייה>] [--q low] [--tod 12,18.3,22] [--only park,beach] [--w 1280 --h 720] [--q-jpg 80]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(process.argv[2] || '/tmp/nature_shots');
fs.mkdirSync(OUT, { recursive: true });
const Q = arg('--q', 'low');
const TODS = arg('--tod', '12').split(',').map(Number);
const only = arg('--only', '').split(',').filter(Boolean);
const W = Number(arg('--w', 1280)), H = Number(arg('--h', 720));
// cam: [x, גובה מעל הקרקע, z, אל x, גובה מעל הקרקע, אל z]
export const SHOTS = [
  { id: 'park', cam: [2640, 1.8, 1560, 2700, 2, 1700], fov: 62 },
  { id: 'park_air', cam: [2580, 42, 1520, 2720, 0, 1760], fov: 55 },
  { id: 'lake', cam: [2716, 2.6, 1788, 2733, 0.5, 1757], fov: 62 },
  { id: 'playground', cam: [2745, 2.4, 1658, 2756, 1, 1638], fov: 62 },
  { id: 'avenue', road: [2150, 2250], up: 1.8, side: 3, ahead: 90, look: 5, fov: 62 },
  { id: 'hills', cam: [2560, 6, 720, 3200, 30, 430], fov: 50 },
  { id: 'cablecar', cam: [3300, 45, 790, 2700, -40, 1650], fov: 60 },
  { id: 'cliffs', cam: [3690, 3, 520, 3720, 6, 380], fov: 60 },
  { id: 'fields', cam: [3790, 14, 1900, 3900, 0, 2150], fov: 60 },
  { id: 'rural', road: [1480, 230], up: 1.8, side: 6, ahead: 90, look: 3, fov: 62 },
  { id: 'beach', cam: [893, 1.8, 1560, 868, 0.5, 1700], fov: 62 },
  { id: 'coast', cam: [900, 22, 1730, 868, 0, 1480], fov: 60 },
  { id: 'forest', cam: [1700, 1.8, 600, 1720, 4, 760], fov: 62 },
  { id: 'roadside', road: [3300, 1172], up: 1.8, side: 5, ahead: 90, look: 5, fov: 62 },
  { id: 'river', cam: [2700, 3, 1880, 2950, 1, 1965], fov: 60 },
  { id: 'chase', road: [3480, 900], up: 3, side: 0, ahead: 60, look: 2, fov: 60 },
];
const server = await serve(path.resolve(arg('--dist', path.join(ROOT, 'dist'))), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`${server.url}?test&tod=${TODS[0]}&q=${Q}&rq=${Q}${arg('--qs', '')}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
await page.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' }).catch(() => {});
for (const s of SHOTS.filter((x) => !only.length || only.includes(x.id))) {
  for (const tod of TODS) {
    const r = await page.evaluate(({ s, tod }) => {
      const T = window.__TC3D, W = T.api('world');
      T.setTime(tod);
      let c;
      if (s.road) {
        const n = T.api('city').nearestRoad(s.road[0], s.road[1], 300);
        const h = n.heading, x = n.x + Math.cos(h) * s.side, z = n.z + Math.sin(h) * s.side; // heading: 0 צפון, עם השעון
        const lx = n.x + Math.sin(h) * s.ahead, lz = n.z - Math.cos(h) * s.ahead;
        c = [x, s.up, z, lx, s.look, lz];
      } else c = s.cam;
      const [x, y, z, lx, ly, lz] = c, d = Math.hypot(lx - x, lz - z) || 1;
      T.api('player').teleport(x - (lx - x) / d * 30, z - (lz - z) / d * 30, 0);
      T.api('render').setCameraOverride({ x, y: Math.max(0, W.heightAt(x, z)) + y, z, lx, ly: Math.max(0, W.heightAt(lx, lz)) + ly, lz, fov: s.fov });
      T.step(12); T.step(1); T.step(1);
      const st = T.api('render').stats(), w = T.state().world;
      return { calls: st.calls, tris: Math.round(st.triangles / 1000), near: w.treesNear, far: w.treesFar, shrubs: w.shrubs, grass: w.grass, decor: w.decor };
    }, { s, tod });
    await page.screenshot({ path: path.join(OUT, `${s.id}_${Q}_${tod}.jpg`), type: 'jpeg', quality: Number(arg('--q-jpg', 80)) });
    console.log(s.id, Q, tod, JSON.stringify(r));
  }
}
if (errs.length) console.log('שגיאות:', errs.slice(0, 4));
await browser.close(); await server.close();
process.exit(errs.length ? 1 : 0);
