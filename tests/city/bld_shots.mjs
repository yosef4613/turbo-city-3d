#!/usr/bin/env node
// 12 הנקודות הקבועות של הבניינים (סבב 4, r4-gfx-buildings): אותה מצלמה בדיוק לפני ואחרי, יום ולילה, low ו-high.
// node tests/city/bld_shots.mjs <פלט> [--q low,high] [--t day,night] [--only id,id] [--cams קובץ.json — מצלמות אחרות]   ‏TC3D_DIST — הבנייה
// cam — [x, גובה מעל הקרקע, z, xמטרה, גובה, zמטרה] מוחלט (לא תלוי בכביש הקרוב). דפדפן אחד, דף לכל איכות×שעה.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || '/tmp/bld_shots');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const QS = arg('--q', 'low').split(','), TS = arg('--t', 'day,night').split(',');
const only = (arg('--only', '') || '').split(',').filter(Boolean);
const TOD = { day: 11, noon: 16, eve: 18.2, night: 21.5 };
const SHOTS = [
  { id: '01_center_street', cam: [2004, 1.7, 1690, 2016, 24, 1830], fov: 66 },
  { id: '02_center_square', cam: [1985, 2.2, 1745, 2090, 34, 1640], fov: 62 },
  { id: '03_center_above', cam: [2150, 95, 1900, 1990, 25, 1700], fov: 55 },
  { id: '04_apartments', cam: [2912, 2.0, 1692, 2856, 11, 1690], fov: 66 },
  { id: '05_houses', cam: [1587, 2.0, 2569, 1612, 4.5, 2622], fov: 64 },
  { id: '06_oldtown', cam: [1300, 1.7, 1955, 1355, 7, 1928], fov: 62 },
  { id: '07_fishers', cam: [458, 2.0, 2095, 505, 3.5, 2117], fov: 64 },
  { id: '08_port', cam: [1395, 5, 2801, 1500, 7, 2806], fov: 64 },
  { id: '09_industry', cam: [3314, 2.2, 3215, 3318, 6, 3290], fov: 66 },
  { id: '10_promenade', cam: [915, 2.0, 1560, 960, 16, 1400], fov: 62 },
  { id: '11_villas', cam: [3173, 2.2, 788, 3222, 5, 815], fov: 64 },
  { id: '12_skyline_hills', cam: [3427, 30, 572, 1961, 40, 1721], fov: 36 },
];

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const q of QS) for (const tn of TS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&tod=${TOD[tn]}&rq=${q}&weather=clear`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  await page.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' });
  for (const s of (arg('--cams', '') ? JSON.parse(fs.readFileSync(arg('--cams', ''), 'utf8')) : SHOTS).filter((x) => !only.length || only.some((o) => x.id.includes(o)))) {
    const t0 = Date.now();
    const st = await page.evaluate(async (s) => {
      const T = window.__TC3D, W = T.api('world'), H = (x, z) => W.heightAt(x, z) || 0;
      const c = s.cam;
      const [x, y, z, lx, ly, lz] = c, dl = Math.hypot(lx - x, lz - z) || 1;
      T.api('player').teleport(x - (lx - x) / dl * 25, z - (lz - z) / dl * 25, Math.atan2(lz - z, lx - x));
      T.api('render').setCameraOverride({ x, y: H(x, z) + y, z, lx, ly: H(lx, lz) + ly, lz, fov: s.fov });
      for (let i = 0; i < 6; i++) { T.step(8); await new Promise((r) => setTimeout(r, 10)); }
      const r = T.api('render').stats();
      return { calls: r.calls, tris: r.triangles, cam: c.map((v) => Math.round(v)) };
    }, s);
    await page.waitForTimeout(700); // טקסט של שלטים נטען אחרי הבנייה
    await page.screenshot({ path: path.join(OUT, `${s.id}_${q}_${tn}.jpg`), type: 'jpeg', quality: 88 });
    console.log(`${s.id} ${q} ${tn} ${JSON.stringify(st)} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  if (errs.length) { bad++; console.log('✗ ' + errs[0]); }
  await page.close();
}
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
