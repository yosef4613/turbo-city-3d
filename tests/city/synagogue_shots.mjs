#!/usr/bin/env node
// צילומי בית הכנסת הגדול מבחוץ. node tests/city/synagogue_shots.mjs --out <dir> [--q low,high] [--only 01,03] [--tod 12]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { toWorld, F, G0 } from '../../src/systems/city/synagogue/layout.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', '/tmp/syn'), QS = arg('--q', 'low').split(','), only = arg('--only', '').split(',').filter(Boolean), T1 = arg('--tod', '');
fs.mkdirSync(OUT, { recursive: true });
const cam = (v, s, y, lv, ls, ly) => { const a = toWorld(v, s), b = toWorld(lv, ls); return { x: a[0], y, z: a[1], lx: b[0], ly, lz: b[1] }; };
const V = [
  { id: '01_front', tod: 11, c: cam(-9, 111, G0 + 2.4, 0, 40, F + 15), fov: 68 },
  { id: '02_corner', tod: 15.5, c: cam(-62, 118, G0 + 9, 4, 20, F + 13), fov: 60 },
  { id: '03_plaza', tod: 9.5, c: cam(16, 92, G0 + 1.7, 0, 46, F + 14), fov: 74 },
  { id: '04_portico', tod: 13, c: cam(5, 54, F + 1.7, -4, 36, F + 6), fov: 72 },
  { id: '05_sunset', tod: 18.3, c: cam(-62, 112, G0 + 9, 4, 20, F + 13), fov: 60 },
  { id: '06_night', tod: 21, c: cam(-9, 111, G0 + 2.4, 0, 40, F + 15), fov: 68 },
  { id: '07_night_corner', tod: 21, c: cam(27, 116, G0 + 7, -6, 30, F + 14), fov: 60 },
  { id: '08_far_south', tod: 16, c: cam(-1, 300, G0 + 7, 0, 40, F + 17), fov: 45 },
  { id: '09_far_north', tod: 12, c: cam(-190, -330, G0 + 40, 0, 0, F + 18), fov: 50 },
  { id: '10_aerial', tod: 14, c: cam(95, 120, G0 + 62, 0, 14, F + 8), fov: 52 },
  { id: '11_night_far', tod: 21.5, c: cam(-250, -120, G0 + 34, 0, 0, F + 16), fov: 45 },
  { id: '13_doors', tod: 19.8, c: cam(3, 47, F + 1.8, 0, 36, F + 3.4), fov: 62 },
  { id: '12_detail', tod: 10, c: cam(-14, 66, F + 8, -20, 34, F + 18), fov: 60 },
];
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const q of QS) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error' || /בית הכנסת/.test(m.text())) errs.push(m.text().slice(0, 600)); });
    page.on('pageerror', (e) => { errs.push(e.message); console.log('שגיאת דף:', e.message); });
    await page.goto(`${server.url}?test&rq=${q}&tod=12`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 60000 });
    for (const c of V.filter((x) => !only.length || only.some((o) => x.id.startsWith(o)))) {
      const tod = T1 ? +T1 : c.tod;
      await page.evaluate(([c, tod]) => { const T = window.__TC3D, R = T.api('render'); T.api('core').setTime(tod); R.setCameraOverride({ ...c.c, fov: c.fov }); T.step(2); T.render(); }, [c, tod]);
      const far = /far/.test(c.id);
      if (!far) for (let i = 0; i < 60; i++) { const ok = await page.evaluate(() => { const T = window.__TC3D; T.step(2); const n = T.api('city').synagogue().info(); return n.near && n.exterior.crowd ? 1 : n.loading === 'fail' ? 2 : 0; }); if (ok) break; await page.waitForTimeout(80); }
      const r = await page.evaluate(([secs]) => { const T = window.__TC3D, R = T.api('render'); T.step(secs); for (let i = 0; i < 8; i++) { T.step(1); T.render(); } const url = R.canvas().toDataURL('image/jpeg', 0.82); const i = T.api('city').synagogue().info(); return { url, st: R.stats(), i }; }, [far ? 4 : 30]);
      fs.writeFileSync(path.join(OUT, `${c.id}_${q}.jpg`), Buffer.from(r.url.split(',')[1], 'base64'));
      console.log(c.id, q, 'tod', tod, `קריאות ${r.st.calls} משולשים ${r.st.triangles}`, JSON.stringify({ near: r.i.near, mass: r.i.massTris, ext: r.i.exterior, dist: r.i.dist }));
    }
    if (errs.length) console.log('שגיאות:', [...new Set(errs)].slice(0, 6).join('\n'));
    await page.close();
  }
} finally { await browser.close(); server.close(); }
