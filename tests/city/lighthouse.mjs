#!/usr/bin/env node
// המגדלור כבוי עד שמתקנים אותו בסיפור (m30): בלילה, במשחק חדש — בלי אלומה ובלי נורה; אחרי הדגל lighthouse_lit — דולק.
// הבעלים (23.12): "התאורה במגדל כבוי עד שזה מתוקן בסיפור". ‏node tests/city/lighthouse.mjs [dist] [--shots תיקייה]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const si = process.argv.indexOf('--shots');
const SHOTS = si > 0 ? process.argv[si + 1] : null;
const DIST = process.argv[2] && !process.argv[2].startsWith('--') ? path.resolve(process.argv[2]) : process.env.TC3D_DIST || path.join(ROOT, 'dist');
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (n, c, d = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${d ? ' — ' + d : ''}`); };
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(`${server.url}?test&tod=22.5&q=low`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 180000 });
const look = (lit) => page.evaluate(async (lit) => {
  const T = window.__TC3D;
  if (lit) T.api('missions').setFlag('lighthouse_lit', true);
  const x = 262, z = 2085, gy = T.api('world').heightAt(207.5, 2050) || 0;
  T.api('player').teleport(x + 20, z + 12, Math.PI);
  T.api('render').setCameraOverride({ x, y: gy + 26, z, lx: 207.5, ly: gy + 30, lz: 2050, fov: 42 });
  for (let i = 0; i < 45; i++) { T.step(4); await new Promise((r) => setTimeout(r, 25)); }
  let beam = null;
  T.api('render').scene().traverse((o) => { if (o.name === 'lighthouse_beam') beam = o.visible; });
  return beam;
}, lit);
await page.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' });
for (const lit of [false, true]) {
  const beam = await look(lit);
  ok(lit ? 'אחרי התיקון בסיפור — דולק' : 'משחק חדש, לילה — כבוי', beam === lit, `beam=${beam}`);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `lighthouse_${lit ? 'on' : 'off'}.png`) });
}
ok('0 שגיאות', !errs.length, errs[0] || '');
await browser.close();
process.exit(bad ? 1 : 0);
