#!/usr/bin/env node
// דלתות החנויות ברחוב, כולן: משני צידי הפתח הקיר מוצק (לא נכנסים לתוך הבניין), ודרך הפתח — באמצע ובשוליים — מגיעים לסף.
// שימוש: node tests/inside/walls.mjs [--no-build] [--every N] [--from K]   (‎TC3D_DIST=<בנייה>). בלי כניסה לחנויות: inside().testLock.
import path from 'node:path'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv, arg = (n, d) => (av.includes(n) ? +av[av.indexOf(n) + 1] : d), every = arg('--every', 1), from = arg('--from', 0);
if (!av.includes('--no-build')) execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; const ok = (t, v, x) => { if (!v) bad++; console.log((v ? '✓ ' : '✗ ') + t + ' — ' + x); };
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(900000);
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12'); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  const r = await page.evaluate(([every, from]) => {
    const T = window.__TC3D, A = (i) => T.api(i), P = A('player'); A('traffic').setDensity(0); T.step(5); if (P.mode() === 'drive') { P.exit(); T.step(40); }
    A('police').setEnabled(false); A('city').inside().testLock(true);
    const D = A('city').inside().doors(), side = [], open = []; let n = 0;
    // o — כמה מ' הצידה מאמצע הדלת; מחזיר כמה מ' מעבר לקו החזית (חיובי = בתוך הבניין)
    const walk = (d, o, from, steps) => { const fx = d.x - d.nx * 1.1, fz = d.z - d.nz * 1.1, x = fx - d.nz * o + d.nx * from, z = fz + d.nx * o + d.nz * from; P.teleport(x, z, Math.atan2(-d.nx, d.nz)); T.step(1); T.input.hold('up'); T.step(steps); T.input.release('up'); const q = P.position(); return -((q.x - fx) * d.nx + (q.z - fz) * d.nz); };
    for (let i = from; i < D.length; i += every) { const d = D[i]; n++; const oo = A('city').inside().outAt(d), S = Math.min(1.6, Math.hypot(oo.x - d.x + d.nx * 1.1, oo.z - d.z + d.nz * 1.1)); // בסמטה מתחילים מאמצעה
      for (const o of [-1.25, 1.25]) { const v = walk(d, o, Math.min(1.1, S), 60); if (v > -0.2) side.push(`${d.brand}/${d.bid} ${o}: ${v.toFixed(2)}`); }
      for (const o of [0, -0.75, 0.75]) { const v = walk(d, o, S, 75); if (v < -0.75) open.push(`${d.brand}/${d.bid} ${o}: ${v.toFixed(2)}`); } }
    // היציאה: מהמקום ומהכיוון שיוסף מונח בהם (outAt) אפשר ללכת קדימה
    const stuck = []; let alleys = 0; for (let i = from; i < D.length; i += every) { const o = A('city').inside().outAt(D[i]); if (!o.narrow) continue; alleys++; P.teleport(o.x, o.z, o.h); T.step(2); const a = P.position(), ax = a.x, az = a.z; T.input.hold('up'); T.step(60); T.input.release('up'); const q = P.position(); if (Math.hypot(q.x - ax, q.z - az) < 0.8) stuck.push(`${D[i].brand}/${D[i].bid}: ${Math.hypot(q.x - ax, q.z - az).toFixed(2)}`); }
    return { stuck, alleys, n, all: D.length, side, open, ctl: P.controlEnabled() };
  }, [every, from]);
  ok('השליטה נשארה אצל השחקן כל הסריקה', r.ctl, String(r.ctl));
  ok('משני צידי כל דלת — קיר מוצק', r.n > 20 && !r.side.length, `${r.n} דלתות מתוך ${r.all}; נכנסו: ${r.side.length} ${r.side.slice(0, 6).join(' | ')}`);
  ok('דרך הפתח, באמצע ובשוליים, מגיעים לסף', !r.open.length, `נעצרו לפני הסף: ${r.open.length} ${r.open.slice(0, 8).join(' | ')}`);
  ok('סמטאות צרות: אחרי היציאה הולכים קדימה, ולא אל הקיר', !r.stuck.length, `${r.alleys} דלתות בסמטה; נתקעו: ${r.stuck.length} ${r.stuck.slice(0, 8).join(' | ')}`);
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 200)); } finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
