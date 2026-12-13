#!/usr/bin/env node
// צילומי לפני/אחרי של הבניינים והגרפיקה (r3-buildings-gfx): 4 נקודות קבועות — מרכז, שכונה, נמל, לילה (+ עיר עתיקה בלילה).
// צריך dist בנוי. ‏node tests/city/gfx_shots.mjs <תיקיית פלט> [--q low|medium|high] [--only center,night]
// המצלמה בגובה עיניים על כביש (city.nearestRoad) ומביטה לאורכו — כך רואים חזיתות, כניסות, מדרכות ופנסים.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || '/tmp/gfx_shots');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const Q = arg('--q', 'medium');
const WX = arg('--weather', '');
const only = (arg('--only', '') || '').split(',').filter(Boolean);
// at — נקודה על הכביש; ahead — כמה מטרים קדימה מביטים; side — היסט מהמרכז; up — גובה המצלמה; tod — שעה
const SHOTS = [
  { id: 'center', at: [2013, 1800], h: 1.5708, side: 3, up: 1.7, ahead: 120, lookUp: 22, fov: 66, tod: 12 },
  { id: 'hood', at: [2105, 2290], h: 0, side: 3, up: 1.7, ahead: 80, lookUp: 6, fov: 66, tod: 16.5 },
  { id: 'port', at: [1850, 3285], h: 0, side: 3, up: 3.2, ahead: 140, lookUp: 4, fov: 62, tod: 13 },
  { id: 'night', at: [2105, 2290], h: 0, side: 3, up: 1.7, ahead: 80, lookUp: 6, fov: 66, tod: 22 },
  { id: 'night_center', at: [2013, 1800], h: 1.5708, side: 3, up: 1.7, ahead: 120, lookUp: 22, fov: 66, tod: 22 },
  { id: 'sunset', at: [2013, 1800], h: 1.5708, side: 3, up: 1.7, ahead: 120, lookUp: 22, fov: 66, tod: 19.2 },
];

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const s of SHOTS.filter((x) => !only.length || only.includes(x.id))) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&tod=${s.tod}&q=${Q}${WX ? '&weather=' + WX : ''}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 120000 });
  const res = await page.evaluate(async (s) => {
    const T = window.__TC3D;
    const nr = T.api('city').nearestRoad(s.at[0], s.at[1], 80);
    let x = s.at[0], z = s.at[1], h = s.h;
    if (nr) {
      let rh = nr.heading; const dd = Math.atan2(Math.sin(h - rh), Math.cos(h - rh));
      if (Math.abs(dd) > Math.PI / 2) rh += Math.PI;
      h = rh; x = nr.x - Math.sin(h) * s.side; z = nr.z + Math.cos(h) * s.side;
    }
    T.api('player').teleport(x - Math.cos(h) * 25, z - Math.sin(h) * 25, h);   // הרכב מאחורי המצלמה — לא בתמונה
    const y = (T.api('world').heightAt(x, z) || 0) + s.up;
    const lx = x + Math.cos(h) * s.ahead, lz = z + Math.sin(h) * s.ahead;
    const ly = (T.api('world').heightAt(lx, lz) || 0) + s.lookUp;
    T.api('render').setCameraOverride({ x, y, z, lx, ly, lz, fov: s.fov });
    for (let i = 0; i < 40; i++) { T.step(2); await new Promise((r) => setTimeout(r, 30)); }
    return { x: Math.round(x), z: Math.round(z), h: +h.toFixed(2) };
  }, s);
  await page.waitForTimeout(400);
  await page.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' }).catch(() => {});
  await page.screenshot({ path: path.join(OUT, `${s.id}${WX ? '_' + WX : ''}.png`) });
  if (errs.length) bad++;
  console.log(`${errs.length ? '✗' : '✓'} ${s.id} ${JSON.stringify(res)}${errs.length ? ' — ' + errs[0] : ''}`);
  await page.close();
}
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
