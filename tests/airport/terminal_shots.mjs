#!/usr/bin/env node
// צילומי הטרמינל מבפנים (deviceScaleFactor 2): הכניסה, הצ'ק-אין, לוח הטיסות, החנויות, השער עם המטוס בחלון, מתחם המזון,
// חדר התפילה, ובלילה. צריך dist בנוי (או בלי ‎--no-build — בונה). התיקייה: TC3D_SHOTS או ‎<tmp>/tc3d_shots/terminal
// שימוש: node tests/airport/terminal_shots.mjs [--no-build]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'terminal'));
fs.mkdirSync(OUT, { recursive: true });
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
// [שם, שעה, x, z, yaw, pitch, פעולה מקומית (אופציונלי: לעמוד ליד — ההנחיה מופיעה)]
const SHOTS = [
  ['1_entrance', 12, -5, 2.6, Math.PI - 0.22, 0.12],
  ['2_checkin', 12, -40, 12, 2.6, 0.05],
  ['3_board', 12, -1.5, 10.6, Math.PI - 0.08, 0.3],
  ['4_shops', 12, -62, 40.5, -0.42, 0.1],
  ['5_gate_plane', 12, -20, 41, 2.4, 0.05],
  ['6_food', 12, 124, 40.5, 0.25, 0.08],
  ['7_prayer', 12, -163, 32.6, 0, 0.1],
  ['8_night', 21.5, 30, 40.8, 2.75, 0.06],
];
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const files = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(300000);
  await page.goto(server.url + '?test&nosave&nomenu&quality=high&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 240000 });
  await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player');
    T.step(5);
    if (P.mode() === 'drive') { P.exit(); T.step(40); }
    const tm = T.api('city').terminal(), d = tm.door();
    P.teleport(d.x, d.z, Math.PI); T.step(5);
    tm.enter();
  });
  await page.waitForFunction(() => { const T = window.__TC3D; T.step(1); return T.api('city').terminal().inside(); }, null, { timeout: 180000, polling: 400 });
  await page.waitForTimeout(1800);
  for (const [name, tod, x, z, yaw, pitch] of SHOTS) {
    await page.evaluate(([tod, x, z, yaw, pitch]) => {
      const T = window.__TC3D, tm = T.api('city').terminal();
      T.setTime(tod);
      tm.walkTo(x, z, yaw, pitch);
      T.step(60); // האנשים משובצים לנקודות הקרובות, הלוח מתעדכן
      tm.walkTo(x, z, yaw, pitch);
      T.step(2);
    }, [tod, x, z, yaw, pitch]);
    await page.waitForTimeout(600);
    await page.evaluate(() => { window.__TC3D.render(); });
    const f = path.join(OUT, name + '.png');
    await page.screenshot({ path: f });
    files.push(f);
    console.log('צולם: ' + f);
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(`${files.length} צילומים ב-${OUT}`);
