#!/usr/bin/env node
// דלתות החנויות ברחוב, כולן: משני צידי הפתח הקיר מוצק (לא נכנסים לתוך הבניין), ודרך הפתח — באמצע ובשוליים — מגיעים לסף.
// שימוש: node tests/inside/walls.mjs [--no-build] [--every N] [--from K]   (‎TC3D_DIST=<בנייה>). בלי כניסה לחנויות: inside().testLock.
// ‎--glide — רק הגלישה, ‎--no-glide — בלעדיה, ‎--alleys — רק הסמטאות: 2.2 מ' הצידה מהדלת, W עד הקיר, ואז W עם D/A לאורך החזית אל מול הפתח. חייבים להיכנס (testLock('count') סופר, ולא נכנס).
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
  if (!av.includes('--no-glide')) {
    const g = await page.evaluate(([every, from, only, side]) => { const av = { only, side };
      const T = window.__TC3D, A = (i) => T.api(i), P = A('player'), I = A('city').inside(); A('traffic').setDensity(0); T.step(5); if (P.mode() === 'drive') { P.exit(); T.step(40); } A('police').setEnabled(false); I.testLock('count');
      const D = I.doors(), miss = [], pass = [], farL = [], turned = []; let n = 0, inn = 0, far = 0, alleys = 0;
      for (let i = from; i < D.length; i += every) { T.setTime(12, 1); /* הסריקה ארוכה: בלי זה השעון מגיע לכניסת שבת, והכרטיס נועל את השליטה באמצע הליכה */ const d = D[i], sx = d.x - d.nx * 0.35, sz = d.z - d.nz * 0.35, h = Math.atan2(-d.nx, d.nz), rx = Math.cos(h), rz = Math.sin(h), at = () => { const q = P.position(), X = q.x - sx, Z = q.z - sz; return [X * rx + Z * rz, X * d.nx + Z * d.nz]; };
        // בסמטה צרה: מתחילים מאמצע הסמטה (outAt). ‎--side 1 — צמוד לפתח; ברירת המחדל 2.2, כי עד 1.5 מ' הדלת עוד לא דרוכה והכלל הישן מכניס ממילא
        const oo = I.outAt(d), nar = oo.narrow, w = nar ? av.side : 2.2, f = nar ? Math.min(1.6, Math.hypot(oo.x - d.x + d.nx * 1.1, oo.z - d.z + d.nz * 1.1)) - 0.75 : 1.6; if (av.only && !nar) continue; n++; if (nar) alleys++;
        for (const s of [-1, 1]) {
          P.teleport(sx + d.nx * f - rx * s * w, sz + d.nz * f - rz * s * w, h); T.stepOnly(9); let h0 = I.testHits(), front = 0, beside = 0; T.input.hold('up'); T.stepOnly(75); T.input.hold(s > 0 ? 'right' : 'left');
          // front — פונה אל הדלת (DOOR.FACE); beside — הגיע אל מולה כשכבר הסתובב במקביל לקיר
          for (let k = 0; k < 34 && I.testHits() === h0; k++) { T.stepOnly(5); const q = at(); const hd = P.position().heading - h; if (Math.abs(q[0]) < 0.9 && q[1] <= 0) { if (Math.cos(hd) > 0.35) front++; else beside = 1; } } T.input.clear();
          if (I.testHits() > h0) inn++; else if (front > 1) miss.push(`${d.brand}/${d.bid} ${s > 0 ? 'D' : 'A'}${nar ? ' סמטה' : ''} ${at().map((v) => v.toFixed(2))}`); else if (beside) turned.push(`${d.brand}/${d.bid} ${s > 0 ? 'D' : 'A'}`); else { far++; farL.push(`${d.brand}/${d.bid} ${s > 0 ? 'D' : 'A'} ${at().map((v) => v.toFixed(2))}`); }
          // עובר על המדרכה צמוד לחזית, במקביל אליה: לא נכנס
          P.teleport(sx - d.nx * 0.3 - rx * s * (s > 0 ? 2.2 : 3.6), sz - d.nz * 0.3 - rz * s * (s > 0 ? 2.2 : 3.6), h + s * Math.PI / 2); T.stepOnly(9); h0 = I.testHits(); T.input.hold('up'); T.stepOnly(210); T.input.clear(); if (I.testHits() > h0) pass.push(`${d.brand}/${d.bid} ${s}`);
        } }
      I.testLock(false); return { n, inn, miss, far, pass, alleys, farL, turned };
    }, [every, from, av.includes('--alleys'), arg('--side', 2.2)]);
    ok('גלישה לאורך החזית אל מול הדלת — נכנסים', g.inn > 0 && !g.miss.length, `${g.n} דלתות (${g.alleys} בסמטה), משני הצדדים: נכנס ${g.inn}, פנה אל הדלת ולא נכנס ${g.miss.length}, הגיע כבר מקביל לקיר ${g.turned.length} ${g.turned.slice(0, 4).join(' ')}, לא הגיע אל מולה ${g.far} (משהו בדרך) ${g.miss.slice(0, 6).join(' | ')} ${g.farL.slice(0, 6).join(' | ')}`);
    ok('עוברים לאורך החזית בלי לפנות אל הדלת — לא נכנסים', !g.pass.length, `נכנסו: ${g.pass.length} ${g.pass.slice(0, 6).join(' | ')}`);
    if (av.includes('--glide')) { await browser.close(); await server.close(); process.exit(bad ? 1 : 0); }
  }
  const r = await page.evaluate(([every, from]) => {
    const T = window.__TC3D, A = (i) => T.api(i), P = A('player'); A('traffic').setDensity(0); T.step(5); if (P.mode() === 'drive') { P.exit(); T.step(40); }
    A('police').setEnabled(false); A('city').inside().testLock(true);
    const D = A('city').inside().doors(), side = [], open = []; let n = 0;
    // o — כמה מ' הצידה מאמצע הדלת; מחזיר כמה מ' מעבר לקו החזית (חיובי = בתוך הבניין)
    const walk = (d, o, from, steps) => { const fx = d.x - d.nx * 1.1, fz = d.z - d.nz * 1.1, x = fx - d.nz * o + d.nx * from, z = fz + d.nx * o + d.nz * from; P.teleport(x, z, Math.atan2(-d.nx, d.nz)); T.step(1); T.input.hold('up'); T.step(steps); T.input.release('up'); const q = P.position(); return -((q.x - fx) * d.nx + (q.z - fz) * d.nz); };
    for (let i = from; i < D.length; i += every) { T.setTime(12, 1); const d = D[i]; n++; const oo = A('city').inside().outAt(d), S = Math.min(1.6, Math.hypot(oo.x - d.x + d.nx * 1.1, oo.z - d.z + d.nz * 1.1)); // בסמטה מתחילים מאמצעה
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
