#!/usr/bin/env node
// צילומי הרגעים המרכזיים של פרקים 1–2 במשחק המשולב — ביום ובלילה (לבדיקה בעין; הקבצים מחוץ למאגר).
// כל רגע: start(force) של המשימה, טלפורט אל השלב, כמה שניות משחק, צילום 1280×720.
// שימוש: node tests/missions/story_shots.mjs [--no-build]   (התיקייה: TC3D_SHOTS או /tmp/tc3d_shots/story)
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';

const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'story'));
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(server.url + '?test&rstill');
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });

// {name, id, step (אינדקס), hour, before(T) — הכנה}
const MOMENTS = [
  { name: 'm01_terminal_morning', id: 'm01', step: 0, hour: 8 },
  { name: 'm01_drive_pickup', id: 'm01', step: 2, hour: 9, drive: 4 },
  { name: 'm03_market_delivery', id: 'm03', step: 0, hour: 11, drive: 3 },
  { name: 'm04_tow_ring', id: 'm04', step: 2, hour: 17, atTarget: true },
  { name: 'm06_race_start', id: 'm06', step: 2, hour: 18, atStart: true },
  { name: 'm07_ambulance_night', id: 'm07', step: 2, hour: 22, drive: 3 },
  { name: 'm08_racetrack', id: 'm08', step: 3, hour: 13, atStart: true },
  { name: 'm10_lookout_night', id: 'm10', step: 3, hour: 23, nearTarget: 60 },
];
for (const mo of MOMENTS) {
  const r = await page.evaluate(async (mo) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
    if (M.active()) M.abort();
    T.step(10);
    M.start(mo.id, { force: true, from: mo.step });
    T.setTime(mo.hour);
    T.step(30);
    let a = M.active();
    let g = 0;
    while (a && a.need && g++ < 5) {
      if (a.needVid) { const V = T.api('vehicles'); const v = V.get(a.needVid); if (P.vehicle()) P.exit(); T.step(30); P.teleport(v.x + 2, v.z, 0); T.step(5); P.enter(a.needVid); }
      else if (a.need === 'vehicle') { const V = T.api('vehicles'); const p = P.position(); const vid = V.spawn('sedan', { x: p.x + 4, z: p.z, heading: p.heading }); T.step(5); P.enter(vid); }
      T.step(60);
      a = M.active();
    }
    a = M.active();
    const tg = a && a.target;
    if (tg && (mo.atTarget || mo.atStart || mo.nearTarget)) {
      const d = mo.nearTarget || (mo.atStart ? 25 : 12);
      const vid = P.vehicle();
      if (vid) T.api('vehicles').teleport(vid, { x: tg.x, z: tg.z + d, heading: 0 });
      else P.teleport(tg.x, tg.z + d, 0);
    }
    if (mo.drive) { T.input.hold('up'); T.step(60 * mo.drive); T.input.release('up'); }
    T.step(90);
    T.render(); T.render();
    a = M.active();
    return { a: a && { id: a.id, step: a.stepId, obj: a.objective }, ui: T.state().ui.objective, tod: T.state().tod };
  }, mo);
  const f = path.join(OUT, mo.name + '.png');
  await page.screenshot({ path: f });
  console.log(`📷 ${mo.name}: ${JSON.stringify(r)}`);
}
console.log(errors.length ? 'שגיאות: ' + errors.slice(0, 3).join(' | ') : 'בלי שגיאות');
console.log('התיקייה: ' + OUT);
await browser.close();
await server.close?.();
process.exit(0);
