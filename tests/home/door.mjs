#!/usr/bin/env node
// הדלת של הבית (r2-unstuck): סימון הכניסה ו-GPS לתחילת השביל.
// בודק: ה-POI של הבית = תחילת השביל מול הרחוב (על הכביש או צמוד אליו, עד 25 מ' מהדלת), והדלת עצמה ב-poi.door;
// "הבית שלי" בטלפון → מסלול ה-GPS נגמר בתחילת השביל (עד 6 מ'), לא בנקודה אחרת ליד הבניין; השלט, הלוחית וההילות קיימים,
// ההילות דולקות רק בלילה; אין שגיאות. צילומים (deviceScaleFactor 2) של הדלת ביום ובלילה, ומהרחוב אל השלט.
// הצילומים — מחוץ למאגר: TC3D_SHOTS, או <tmp>/tc3d_shots/door.
// שימוש: node tests/home/door.mjs [--no-build]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'door'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר'); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

// מצלמה ביחס לבית (קואורדינטות מקומיות של הבית; y מעל הבסיס)
const camAt = (page, e, l, fov = 55) => page.evaluate(([e, l, fov]) => {
  const T = window.__TC3D, i = T.api('home').neighbor.info();
  const c = Math.cos(i.rotY), s = Math.sin(i.rotY), o = [i.x - (-4) * c, i.z + (-4) * s];
  const w = (x, y, z) => ({ x: o[0] + x * c + z * s, y: i.base + y, z: o[1] - x * s + z * c });
  const E = w(...e), L = w(...l);
  T.api('render').setCameraOverride({ x: E.x, y: E.y, z: E.z, lx: L.x, ly: L.y, lz: L.z, fov });
  T.step(20);
}, [e, l, fov]);

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 240000 });

  const s = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home'), W = T.api('world');
    T.step(3);
    // r3-home8: הבית הזה הוא עכשיו בית השכן (neighbor_home); "הבית שלי" — בית השחקן במגרש הסמוך
    const poi = H.neighbor.poi(), info = H.neighbor.info(), wp = (H.pois() || []).find((q) => q.id === 'neighbor_home');
    const road = W.nearestRoad(poi.x, poi.z, 100);
    // השלט/ההילות בסצנה
    let ent = null;
    T.api('render').scene().traverse((o) => { if (o.name === 'home-entrance') ent = o; });
    return {
      poi, info, wp: wp ? { x: wp.x, z: wp.z } : null,
      roadD: road ? road.dist : null,
      doorD: Math.hypot(poi.x - info.door.x, poi.z - info.door.z),
      ent: ent ? { sign: !!ent.userData.sign, door: !!ent.userData.door, halo: !!ent.userData.halo, pool: !!ent.userData.pool, kids: ent.children.length } : null,
    };
  });
  ok('POI הבית = תחילת השביל: צמוד לכביש, עד 25 מ\' מהדלת', s.roadD != null && s.roadD < 6 && s.doorD > 8 && s.doorD < 25, `כביש ${s.roadD && s.roadD.toFixed(1)} מ', דלת ${s.doorD.toFixed(1)} מ'`);
  ok('הדלת עצמה — ב-poi.door (כמו info().door)', s.poi.door && Math.abs(s.poi.door.x - s.info.door.x) < 0.1 && Math.abs(s.poi.door.z - s.info.door.z) < 0.1, JSON.stringify(s.poi.door));
  ok('pois() כולל את בית השכן — אותה נקודה', s.wp && Math.hypot(s.wp.x - s.poi.x, s.wp.z - s.poi.z) < 0.5, JSON.stringify(s.wp));
  ok('סימון הכניסה: שלט בשביל, לוחית בדלת, הילות ואור על המפתן', s.ent && s.ent.sign && s.ent.door && s.ent.halo && s.ent.pool, JSON.stringify(s.ent));

  // "הבית שלי" בטלפון → GPS
  const g = await page.evaluate(() => {
    const T = window.__TC3D, U = T.api('ui'), H = T.api('home');
    T.api('player').teleport(2400, 1860, 0); T.step(5);
    const p = H.neighbor.poi();
    U.setGps({ x: p.x, z: p.z }, { user: true }); T.step(3);
    const r = U.gps();
    const end = r && r.pts && r.pts[r.pts.length - 1];
    return { n: r && r.pts ? r.pts.length : 0, endD: end ? Math.hypot(end[0] - p.x, end[1] - p.z) : null, doorD: end ? Math.hypot(end[0] - p.door.x, end[1] - p.door.z) : null };
  });
  ok('GPS: המסלול נגמר בתחילת השביל (עד 6 מ\')', g.n > 5 && g.endD != null && g.endD < 6, `${g.n} נק', סוף ${g.endD && g.endD.toFixed(1)} מ' מתחילת השביל, ${g.doorD && g.doorD.toFixed(1)} מ' מהדלת`);

  // צילומים: יום ולילה
  const halo = {};
  for (const [name, tod] of [['door_day', 11], ['door_night', 22]]) {
    await page.evaluate((tod) => { const T = window.__TC3D; T.setTime(tod); const H = T.api('home'), d = H.neighbor.info().door; T.api('player').teleport(d.x - 14, d.z - 20, 0); T.step(5); }, tod);
    // מהשביל אל הדלת
    await camAt(page, [-13.2, 1.9, 3.6], [-7.9, 1.25, 0.9], 50);
    await page.evaluate(() => window.__TC3D.render());
    const f1 = path.join(SHOTS, name + '.png');
    await page.screenshot({ path: f1 });
    // מהרחוב: השלט ותחילת השביל
    await camAt(page, [-13.0, 1.8, 29.5], [-16.5, 1.4, 18.5], 55);
    await page.evaluate(() => window.__TC3D.render());
    const f2 = path.join(SHOTS, name.replace('door', 'street') + '.png');
    await page.screenshot({ path: f2 });
    halo[name] = await page.evaluate(() => { let o = null; window.__TC3D.api('render').scene().traverse((x) => { if (x.name === 'home-entrance') o = x; }); return o && o.userData.halo ? o.userData.halo.opacity : null; });
    console.log('  צילום: ' + f1 + '\n  צילום: ' + f2);
  }
  ok('ההילות דולקות בלילה ולא ביום', halo.door_day != null && halo.door_day < 0.05 && halo.door_night > 0.5, JSON.stringify(halo));
  ok('בלי שגיאות קונסול', !errors.length, errors.slice(0, 2).join(' | '));
  await page.close();
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e && e.message);
} finally {
  await browser.close();
  server.close();
}
const fails = results.filter((r) => !r.pass).length;
console.log(fails ? `נכשלו ${fails} מתוך ${results.length}` : `הכול עבר (${results.length} בדיקות)`);
process.exit(fails ? 1 : 0);
