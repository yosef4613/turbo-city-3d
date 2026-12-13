#!/usr/bin/env node
// צילומי תלת־ממד מתוך המשחק (dist בנוי) של צמתים — לבדיקה בעין לפני/אחרי. הצילומים מחוץ למאגר.
// שימוש: TC3D_DIST=<dist> node tests/roads/shots3d.mjs <תיקיית-יעד> [--dsf 2] [--tod 13] [--rq high] name:x,z[,h,dist,yaw] ...
//   h — גובה המצלמה (ברירת מחדל 22), dist — מרחק אופקי מהנקודה (26), yaw — כיוון במעלות (35)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || '/tmp/roadshots3d');
if (OUT.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
fs.mkdirSync(OUT, { recursive: true });
const rest = process.argv.slice(3);
const opt = (k, d) => { const i = rest.indexOf(k); if (i < 0) return d; const v = rest[i + 1]; rest.splice(i, 2); return v; };
const DSF = +opt('--dsf', 1), TOD = opt('--tod', '13'), RQ = opt('--rq', ''); // --rq high — איכות מלאה גם ב-GPU בתוכנה
const views = rest.map((v) => {
  const [name, rest] = v.split(':');
  const [x, z, h, d, yaw] = rest.split(',').map(Number);
  return { name, x, z, h: h || 22, d: d || 26, yaw: ((yaw ?? 35) * Math.PI) / 180 };
});
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 }, deviceScaleFactor: DSF });
  await page.goto(`${server.url}?test&tod=${TOD}${RQ ? '&rq=' + RQ : ''}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
  await page.waitForTimeout(1500);
  for (const v of views) {
    const url = await page.evaluate((v) => {
      const T = window.__TC3D, W = T.api('world');
      const g = W.heightAt(v.x, v.z) || 0;
      const cx = v.x + Math.sin(v.yaw) * v.d, cz = v.z + Math.cos(v.yaw) * v.d;
      T.api('render').setCameraOverride({ x: cx, y: g + v.h, z: cz, lx: v.x, ly: g, lz: v.z, fov: 55 });
      T.step(2); T.render();
      const c = T.api('render').canvas();
      return c ? c.toDataURL('image/png') : null;
    }, v);
    if (url) fs.writeFileSync(path.join(OUT, v.name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    console.log('צולם:', path.join(OUT, v.name + '.png'));
  }
  await page.close();
} finally { await browser.close(); server.close && server.close(); }
