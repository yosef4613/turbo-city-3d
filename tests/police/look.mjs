#!/usr/bin/env node
// כלי עזר לעיצוב: מריץ את ?test=police עד שיש מסוק, ומצלם את המסוק והזרקור מקרוב ומרחוק (לא חלק מהבדיקה).
// שימוש: node tests/police/look.mjs <outDir> [tod=22]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2]);
if (OUT.startsWith(ROOT + path.sep)) throw new Error('מחוץ למאגר בלבד');
fs.mkdirSync(OUT, { recursive: true });
const TOD = Number(process.argv[3] || 22);
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`${server.url}?test=police&tod=${TOD}&seed=1`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 60000 });
await page.evaluate(() => {
  const T = window.__TC3D;
  for (let i = 0; i < 40; i++) { const s = T.step(60).police; if (s.heli && s.scenario.phase === 'hold5') break; }
  T.step(200);
});
const cams = {
  heli_side: (h, p) => ({ x: h.x + 16, y: h.y + 2, z: h.z + 14, lx: h.x, ly: h.y - 1, lz: h.z, fov: 50 }),
  heli_wide: (h, p) => {
    const mx = (h.x + p.x) / 2, mz = (h.z + p.z) / 2;
    let dx = h.x - p.x, dz = h.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    return { x: mx - dz * 120, y: h.y * 0.75, z: mz + dx * 120, lx: mx, ly: h.y * 0.45, lz: mz, fov: 55 };
  },
  street: (h, p) => {
    let dx = p.x - h.x, dz = p.z - h.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    return { x: p.x + dx * 30, y: (p.y || 0) + 4, z: p.z + dz * 30, lx: h.x, ly: h.y * 0.6, lz: h.z, fov: 70 };
  },
};
for (const [name, f] of Object.entries(cams)) {
  await page.evaluate((src) => {
    const T = window.__TC3D;
    const s = T.state().police;
    const p = T.api('player').position();
    const fn = new Function('h', 'p', 'return (' + src + ')(h, p)');
    T.api('render').setCameraOverride(fn(s.heli, p));
    T.render();
  }, f.toString());
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(OUT, `look_${name}_${TOD}.png`) });
  console.log('✓', name);
}
await browser.close();
await server.close();
