#!/usr/bin/env node
// צילומי מרדף (לבקרת העיצוב): מריץ את ?test=police עד שלב ההחזקה ב-5 כוכבים ומצלם — מצלמת המשחק,
// מבט קולנועי מאחור־למעלה (מסוק וזרקור) ומבט צד על הניידות. צריך dist בנוי.
// הצילומים — מחוץ למאגר: TC3D_SHOTS, או <tmp>/tc3d_shots/police.
// שימוש: node tests/police/shots.mjs [tod=22] [--w 1600 --h 900]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'police'));
if (OUT === ROOT || OUT.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const TOD = process.argv[2] && !process.argv[2].startsWith('--') ? Number(process.argv[2]) : 22;
const W = Number(arg('--w', 1600)), H = Number(arg('--h', 900));

const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${server.url}?test=police&tod=${TOD}&seed=1`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 60000 });
// עד שלב ההחזקה ב-5 כוכבים ועוד קצת, כדי שיהיו מסוק ומחסום
await page.evaluate(() => {
  const T = window.__TC3D;
  for (let i = 0; i < 400; i++) {
    const s = T.step(30).police;
    if (s.scenario.phase === 'hold5' && s.heli && s.total >= 7) break;
    if (s.scenario.phase === 'escape') break;
  }
});
const tag = TOD >= 19 || TOD < 6 ? 'night' : 'day';
const shoot = async (name) => { await page.waitForTimeout(120); await page.screenshot({ path: path.join(OUT, `${name}_${tag}.png`) }); console.log('✓', name); };
await page.evaluate(() => window.__TC3D.step(1));
await shoot('p1_game_cam');
// מבט קולנועי: מאחורי השחקן ולמעלה, אל השחקן — רואים את הניידות, המסוק והזרקור
await page.evaluate(() => {
  const T = window.__TC3D;
  const p = T.api('player').position();
  const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
  const y = T.api('world').heightAt(p.x, p.z) || 0;
  T.api('render').setCameraOverride({ x: p.x - fx * 34 + fz * 10, y: y + 16, z: p.z - fz * 34 - fx * 10, lx: p.x + fx * 6, ly: y + 6, lz: p.z + fz * 6, fov: 58 });
  T.step(1);
});
await shoot('p2_cinematic');
// מבט צד נמוך על הניידת הקרובה
await page.evaluate(() => {
  const T = window.__TC3D;
  const s = T.state().police;
  const p = T.api('player').position();
  let u = null, bd = Infinity;
  for (const c of s.list) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (c.role !== 'leave' && d < bd) { bd = d; u = c; } }
  if (!u) return;
  const v = T.api('vehicles').get(u.vid);
  const rx = Math.cos(v.heading), rz = Math.sin(v.heading);
  const y = T.api('world').heightAt(v.x, v.z) || 0;
  T.api('render').setCameraOverride({ x: v.x + rx * 9 + Math.sin(v.heading) * 5, y: y + 2.2, z: v.z + rz * 9 - Math.cos(v.heading) * 5, lx: v.x, ly: y + 1.0, lz: v.z, fov: 50 });
  T.step(1);
});
await shoot('p3_unit_close');
// המסוק מלמעלה־מאחור — רואים את המסוק, את אלומת הזרקור ואת הרחוב שהיא מאירה
await page.evaluate(() => {
  const T = window.__TC3D;
  const s = T.state().police;
  if (!s.heli) return;
  const p = T.api('player').position();
  const y = T.api('world').heightAt(p.x, p.z) || 0;
  const dx = s.heli.x - p.x, dz = s.heli.z - p.z, d = Math.hypot(dx, dz) || 1;
  // מעבר למסוק (מהצד שלו), גבוה ממנו, ומביטים אל השחקן — המסוק בין המצלמה לרחוב
  const cx = s.heli.x + (dx / d) * 38 + (-dz / d) * 14, cz = s.heli.z + (dz / d) * 38 + (dx / d) * 14;
  T.api('render').setCameraOverride({ x: cx, y: s.heli.y + 22, z: cz, lx: p.x, ly: y, lz: p.z, fov: 62 });
  T.step(1);
});
await shoot('p4_heli');
await page.evaluate(() => { window.__TC3D.api('render').setCameraOverride(null); });
console.log(errors.length ? '✗ שגיאות: ' + errors.slice(0, 3).join(' | ') : '✓ אין שגיאות בקונסול');
console.log('צילומים: ' + OUT);
await browser.close();
await server.close();
process.exit(errors.length ? 1 : 0);
