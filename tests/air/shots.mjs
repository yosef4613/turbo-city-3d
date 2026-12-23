#!/usr/bin/env node
// צילומי "טורבו אוויר" מבחוץ. TC3D_DIST=<בנייה> node tests/air/shots.mjs [--q low|high] [--tod 12] [--only a,b] [--out תיקייה] [--eval "קוד לפני"]
import path from 'node:path'; import fs from 'node:fs'; import { chromium } from 'playwright'; import { fileURLToPath } from 'node:url'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; };
const out = opt('out', '/tmp/air_shots'), q = opt('q', 'low'), tod = opt('tod', '12'), only = (opt('only', '') || '').split(',').filter(Boolean); fs.mkdirSync(out, { recursive: true });
const CAMS = {
  front: { x: 2318, y: 9, z: 3348, lx: 2318, ly: 8, lz: 3396, fov: 58 }, walk: { x: 2308, y: 4.8, z: 3376, lx: 2319, ly: 6, lz: 3396, fov: 62 }, road: { x: 2262, y: 7, z: 3338, lx: 2300, ly: 6, lz: 3385, fov: 58 },
  apron: { x: 2300, y: 20, z: 3520, lx: 2345, ly: 5, lz: 3440, fov: 60 }, hangar: { x: 2392, y: 5.5, z: 3482, lx: 2392, ly: 7, lz: 3425, fov: 60 }, hangar_in: { x: 2415, y: 6, z: 3446, lx: 2380, ly: 4.5, lz: 3414, fov: 62 }, pads: { x: 2316, y: 12, z: 3500, lx: 2316, ly: 3, lz: 3470, fov: 58 }, air: { x: 2450, y: 90, z: 3560, lx: 2340, ly: 0, lz: 3420, fov: 55 },
};
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }); page.setDefaultTimeout(400000);
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /תעופה|אוויר|air/.test(t)) console.log('  [' + m.type() + ']', t.slice(0, 500)); }); page.on('pageerror', (e) => console.log('  [pageerror]', e.stack.slice(0, 600)));
  await page.goto(server.url + `?test&nosave&nomenu&rstill&quality=${q}&rq=${q}&tod=${tod}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
  await page.addStyleTag({ content: '.tcui{display:none!important}' });
  await page.evaluate(() => { const T = window.__TC3D; T.api('player').teleport(2318, 3380, Math.PI); T.stepOnly(30); });
  if (opt('eval')) { console.log('eval:', JSON.stringify(await page.evaluate(opt('eval')))); }
  await page.waitForTimeout(1500);
  for (const [id, c] of Object.entries(CAMS)) {
    if (only.length && !only.includes(id)) continue;
    await page.evaluate((c) => { const T = window.__TC3D; T.api('render').setCameraOverride(c); for (let i = 0; i < 4; i++) T.stepOnly(4); T.render(); }, c);
    const f = path.join(out, `${id}_${q}${+tod > 19 || +tod < 6 ? '_night' : ''}.jpg`), url = await page.evaluate(() => { const T = window.__TC3D; T.render(); return T.api('render').canvas().toDataURL('image/jpeg', 0.82); }); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
    const s = await page.evaluate(() => window.__TC3D.api('render').stats()); console.log('📷', f, s.calls, s.triangles);
  }
} finally { await browser.close(); server.close && server.close(); }
