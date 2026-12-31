#!/usr/bin/env node
// צילומי הטרמינל מבפנים (deviceScaleFactor 2): הכניסה, הצ'ק-אין, לוח הטיסות, החנויות, השער עם המטוס בחלון, מתחם המזון,
// חדר התפילה, ובלילה; ושלב 2 — המדרגות הנעות, ביקורת הגבולות, השערים האוטומטיים, אולם הכבודה, המכס, מקבלי הפנים, היציאה למוניות,
// חדר הצוות וחדר העובדים. צריך dist בנוי (או בלי ‎--no-build — בונה). התיקייה: TC3D_SHOTS או ‎<tmp>/tc3d_shots/terminal
// שימוש: node tests/airport/terminal_shots.mjs [--no-build]
// משתני סביבה: TC3D_DIST (תיקיית בנייה), TC3D_ONLY (שמות או מספרים, מופרדים בפסיק), TC3D_Q (low|medium|high), TC3D_DSF, TC3D_TOD (שעה אחת לכולם), TC3D_NOUI (בלי ממשק)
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
  // שלב 2 — צד הנחיתה (העמודה האחרונה: המפלס — 1 = מפלס הנחיתות)
  ['9_escalator_top', 12, 16.5, 38.0, Math.PI / 2, -0.28, 0],
  ['10_escalator_ride', 12, 31, 38.0, Math.PI / 2, -0.18, 0],
  ['11_border', 12, 50, 46, 0.72, 0.04, 1],
  ['12_egates', 12, 59.5, 44.2, Math.PI / 2 - 0.15, -0.06, 1],
  ['13_baggage_hall', 12, 76, 46.5, 0.95, -0.1, 1],
  ['14_belt_close', 12, 104.2, 36.5, Math.PI / 2 + 0.25, -0.38, 1],
  ['15_customs', 12, 146, 47, 0.78, 0.02, 1],
  ['16_greeters', 12, 160, 15.5, -1.33, 0.0, 1],
  ['17_hall_taxi', 12, 141, 12.5, -1.01, 0.04, 1],
  ['18_crew_room', 12, 41.5, 16.2, -1.24, -0.12, 1],
  ['19_staff_room', 12, 46.6, 16.2, 1.23, -0.1, 1],
  // r9-terminal — עוד מקומות: הבידוק מקרוב, חנות מבפנים, דלפק מזון, שער מול החלון, אולם ההמראות בלילה, אולם הכבודה בלילה
  ['20_security', 12, 1.2, 19.4, Math.PI + 0.42, -0.02, 0],
  ['21_shop_inside', 12, 44, 32.6, 0.3, 0.02, 0],
  ['22_counter', 12, 125, 33.6, 0.12, 0.02, 0],
  ['23_window', 12, -52, 49.6, 2.3, 0.1, 0],
  ['24_night_hall', 21.5, 6, 6, Math.PI + 0.5, 0.1, 0],
  ['25_night_gate', 21.5, 20, 41, 2.5, 0.05, 0],
];
const ONLY = (process.env.TC3D_ONLY || '').split(',').filter(Boolean);
// TC3D_CORNERS — הפינות והצדדים: מכל נקודה ארבעה כיוונים, מעט למעלה (מה חסר: קיר, תקרה, גב של שלט). [שם, x, z, מפלס]
const CORNERS = [['west_wall', -201, 38, 0], ['west_bay', -186, 36.5, 0], ['prayer_side', -149, 36, 0], ['kids_side', -129, 36.2, 0], ['alley', -77, 35.4, 0], ['corner_w', -28, 31, 0], ['corner_e', 28, 31, 0], ['bakery_side', 101, 36.4, 0], ['food_side', 175, 36, 0], ['lounge_side', 204, 40, 0], ['behind_checkin', -56.5, 19.6, 0], ['west_land', -143, 18.4, 0], ['east_land', 143, 18.4, 0], ['cafe_back', -102, 3, 0], ['east_wc', 148, 6, 0],
  ['landing_back', 21.6, 34, 1], ['under_a', 21.6, 44, 1], ['corridor_w', 24, 4.2, 1], ['corridor_e', 66, 4.2, 1], ['under_b', 86, 13, 1], ['wc_arr', 72, 4, 1], ['belt_back', 97, 47.5, 1], ['bag_corner', 72, 48.5, 1], ['customs_red', 169, 42, 1], ['customs_green', 154, 22, 1], ['hall_east', 173, 9, 1]];
const LIST = process.env.TC3D_CORNERS ? CORNERS.filter((q) => process.env.TC3D_CORNERS === '1' || process.env.TC3D_CORNERS.split(',').includes(q[0])).flatMap(([n, x, z, lv]) => [0, 1, 2, 3].map((k) => [n + '_' + 'nesw'[k], 12, x, z, k * Math.PI / 2, 0.14, lv])) : SHOTS.filter((q) => !ONLY.length || ONLY.some((o) => q[0] === o || q[0].split('_')[0] === o));
const TOD = process.env.TC3D_TOD ? Number(process.env.TC3D_TOD) : null;
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const files = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: Number(process.env.TC3D_DSF || 2) });
  page.setDefaultTimeout(300000);
  page.on('console', (m) => { if (m.type() === 'error' || /טרמינל/.test(m.text())) console.log('· ' + m.text().slice(0, 400)); }); page.on('pageerror', (e) => console.log('· ' + e.message + '\n' + String(e.stack).split('\n').slice(0, 4).join('\n')));
  await page.goto(server.url + '?test&nosave&nomenu&quality=' + (process.env.TC3D_Q || 'high') + '&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 240000 });
  await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player');
    T.step(5);
    if (P.mode() === 'drive') { P.exit(); T.step(40); }
    const tm = T.api('city').terminal(), d = tm.door();
    P.teleport(d.x, d.z, Math.PI); T.step(5);
    tm.enter();
  });
  await page.waitForFunction(() => { const T = window.__TC3D; T.step(1); return T.api('city').terminal().inside(); }, null, { timeout: 45000, polling: 400 });
  await page.waitForTimeout(1800);
  if (process.env.TC3D_NOUI) await page.addStyleTag({ content: '.tcui{display:none!important}' });
  for (const [name, tod0, x, z, yaw, pitch, lv] of LIST) {
    const tod = TOD ?? tod0;
    await page.evaluate(([tod, x, z, yaw, pitch, lv, steps]) => {
      const T = window.__TC3D, tm = T.api('city').terminal();
      T.setTime(tod);
      tm.walkTo(x, z, yaw, pitch, lv);
      T.step(steps); // האנשים משובצים לנקודות הקרובות, הלוח מתעדכן (במפלס הנחיתות — גם המזוודות נעות)
      tm.walkTo(x, z, yaw, pitch, lv);
      T.step(2);
    }, [tod, x, z, yaw, pitch, lv == null ? null : lv, process.env.TC3D_CORNERS ? 8 : lv === 1 ? 420 : 60]);
    await page.waitForTimeout(process.env.TC3D_CORNERS ? 60 : 600);
    await page.evaluate(() => { window.__TC3D.render(); });
    const f = path.join(OUT, name + '.jpg');
    await page.screenshot({ path: f, type: 'jpeg', quality: 84 });
    files.push(f);
    console.log('צולם: ' + f);
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(`${files.length} צילומים ב-${OUT}`);
