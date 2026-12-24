#!/usr/bin/env node
// מטען ביד והרכב חונה רחוק (r5-player-fix): מעל 45 מ' המשחק לא מצא את הרכב, וההנחיה הייתה "F — העמס לרכב" בלי חץ ובלי תגובה (m05, העוגה).
// חונים 88 מ' מהקניון, מרימים את העוגה — והחץ מוביל אל הרכב; לידו F מעמיס. שימוש: node tests/missions/far_car.mjs [--no-build] (TC3D_DIST)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 192, height: 108 } });
  page.setDefaultTimeout(180000);
  await page.goto(server.url + '?test=missions&nosave&tod=11');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), q = { x: 2262, z: 1085 };
    const alone = (id) => { for (const v of V.list()) if (v.id !== id) V.despawn(v.id); };
    T.api('traffic').setDensity(0);
    if (P.mode() === 'drive') P.exit(true);
    T.step(20); alone(null);
    const id = V.spawn('oldpickup', { ...q, heading: 0 });
    P.teleport(q.x + 3, q.z, 0); T.step(5); P.enter(id, true); T.step(20); P.exit(true); T.step(20);
    P.teleport(2262, 1150, 3); T.step(20);
    M.start('m05', { force: true, from: 5 }); T.step(20);
    for (let k = 0; k < 30; k++) {
      const a = M.active(); if (a.phase === 'load') break;
      alone(id);
      if (a.target) { P.teleport(a.target.x, a.target.z + 0.6, 3); T.step(10); }
      M.trigger('interact'); T.step(20);
    }
    T.step(30);
    const a = M.active(), p = P.position(), v = V.get(id), out = { phase: a.phase, obj: a.objective, target: a.target, far: Math.round(Math.hypot(v.x - p.x, v.z - p.z)) };
    if (a.target) { P.teleport(a.target.x, a.target.z, 0); T.step(20); M.trigger('interact'); T.step(20); out.after = M.active().phase; }
    return out;
  });
  ok('מרימים את העוגה כשהרכב רחוק', r.phase === 'load' && r.far > 45, `${r.far} מ'`);
  ok('החץ מוביל אל הרכב', !!r.target, r.obj);
  ok('ליד הרכב F מעמיס', r.after === 'drop', r.after || 'אין יעד');
} finally { await browser.close(); server.close && server.close(); }
process.exit(bad ? 1 : 0);
