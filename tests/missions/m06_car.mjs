#!/usr/bin/env node
// m05 → m06 במעבר האמיתי: הרכב של השחקן כבר חונה ליד המוסך, והקופה המכוסה של זאב מופיעה שם. הם לא חופפים, ודלת הנהג פנויה.
//   node tests/missions/m06_car.mjs   (dist בנוי, או TC3D_DIST)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  { // בלי המעבר (שמירה, המשך משימה): רכב גדול כבר עומד בדיוק על המקום
    const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
    await page.goto(server.url + '?test=missions&nosave&nomenu&quality=low');
    await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
    for (const type of ['citivan', 'truck', 'minivan']) {
      const r = await page.evaluate((type) => {
        const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
        if (M.active()) M.abort(); if (P.vehicle()) { P.exit(); T.step(60); }
        P.teleport(1414, 2185.4, 0); T.step(30);
        const big = V.spawn(type, { x: 1405, z: 2181, heading: -1.6 }, { driver: 'none' }); if (!big) return { why: 'אין ' + type }; T.step(30);
        M.start('m06', { force: true }); T.step(200);
        const car = V.list().find((v) => v.id !== big && /muscle|sport/.test(v.type) && Math.hypot(v.x - 1404, v.z - 2181.3) < 2.5), b = V.get(big);
        const o = { car: !!car, d: car && +Math.hypot(b.x - car.x, b.z - car.z).toFixed(1) }; M.abort(); V.despawn(big); T.step(10); return o;
      }, type);
      ok(`${type} עומד על המקום: זז הצידה`, r.why || (r.car && r.d >= 6), JSON.stringify(r));
    }
    // שתי הדרישות: רכב עם נוסע לא זז, ורכב שרואים מקרוב זז רק מאחורי החשכה
    const q = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), N = T.api('npc'), U = T.api('ui'), out = {};
      const at = { x: 1404, z: 2181.3 }, set = (rider) => {
        if (M.active()) M.abort(); T.step(60); P.teleport(1404, 2191, 0); const v = V.spawn('minivan', { x: at.x + 1, z: at.z, heading: -1.6 }, { driver: 'none' }); T.step(40);
        if (rider) { N.spawn('nahum', { x: at.x, z: at.z + 3, heading: 0 }); T.step(5); N.board('nahum', { vid: v, seat: ['front'], instant: true }); T.step(200); }
        return v;
      };
      const v1 = set(true), r = N.riding('nahum'); out.rides = !!(r && r.vid === v1);
      M.start('m06', { force: true }); T.step(30); { const g = V.get(v1); out.rider = +Math.hypot(g.x - at.x - 1, g.z - at.z).toFixed(1); } M.abort(); N.despawn('nahum'); V.despawn(v1); T.step(60);
      const v2 = set(false), g0 = V.get(v2); let dark = null, prev = { x: g0.x, z: g0.z };
      M.start('m06', { force: true });
      for (let k = 0; k < 120; k++) { T.step(1); const g = V.get(v2); if (Math.hypot(g.x - prev.x, g.z - prev.z) > 3) { dark = U.faded(); break; } prev = { x: g.x, z: g.z }; }
      { const g = V.get(v2); out.moved = +Math.hypot(g.x - at.x, g.z - at.z).toFixed(1); } out.dark = dark; T.step(60); out.back = !U.faded(); M.abort(); V.despawn(v2);
      return out;
    });
    // רכב תפקיד רגיל (הרכב של שוקי בקו הזינוק) מופיע בשוליים: המקום תפוס — הוא מופיע על ידו, והרכב שעמד שם לא זז
    const w = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), S = { x: 960, z: 2227 };
      const near = (skip) => V.list().filter((v) => v.id !== skip && v.driver === 'none' && Math.hypot(v.x - S.x, v.z - S.z) < 45).sort((a, b) => Math.hypot(a.x - S.x, a.z - S.z) - Math.hypot(b.x - S.x, b.z - S.z))[0];
      const go = () => { if (M.active()) M.abort(); T.step(60); if (P.vehicle()) { P.exit(); T.step(60); } P.teleport(S.x + 25, S.z, 0); T.step(30); for (let q; (q = near()); ) V.despawn(q.id); };
      go(); M.start('m06', { force: true, from: 1 }); T.step(5); const t0 = near(); if (!t0) return { why: 'אין רכב תפקיד' };
      const at = { x: t0.x, z: t0.z, heading: t0.heading }; go(); const b = V.spawn('minivan', at, { driver: 'none' }); T.step(30); const b0 = V.get(b);
      M.start('m06', { force: true, from: 1 }); T.step(5); const t1 = near(b), b1 = V.get(b); const o = { at: [Math.round(at.x), Math.round(at.z)], d: t1 && +Math.hypot(t1.x - b1.x, t1.z - b1.z).toFixed(1), stay: +Math.hypot(b1.x - b0.x, b1.z - b0.z).toFixed(2) }; M.abort(); V.despawn(b); return o;
    });
    ok('רכב תפקיד מופיע על מקום פנוי, והחונה לא זז', w.d >= 5.3 && w.stay < 0.5, JSON.stringify(w));
    ok('רכב עם נוסע לא זז', q.rides && q.rider < 2.6, JSON.stringify(q));
    ok('רכב שרואים מקרוב זז רק מאחורי החשכה, והמסך חוזר', q.moved >= 6 && q.dark !== false && q.back, JSON.stringify(q));
    await page.close();
  }
  for (const type of ['minivan', 'muscle', 'oldpickup']) {
    const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(server.url + '?test=missions&flow&nosave&nomenu&quality=low');
    await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
    const r = await page.evaluate(async (type) => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), Z = () => new Promise((q) => setTimeout(q, 4)), act = () => M.active();
      T.step(60);
      for (const id of ['m01', 'm02', 'm03', 'm04', 'h1']) for (let k = 0; k < 40 && !M.isDone(id); k++) { const a = act(); if (!a) M.start(id, { force: true }); else if (a.id !== id) M.abort(); T.step(10); if (act() && act().id === id) M.complete(); T.step(20); }
      if (act()) M.abort();
      if (P.vehicle()) { P.exit(); T.step(60); }
      const p = P.position(), mine = V.spawn(type, { x: p.x + 3, z: p.z }); T.step(2); P.enter(mine); T.step(60); V.teleport(mine, { x: 1902, z: 3350, heading: 0 }); T.step(30);
      M.start('m05', { force: true, from: 9 });
      for (let k = 0; k < 900 && !(act() && act().stepId === 'm06.s1'); k++) { T.step(20); if (k % 10 === 0) await Z(); if (act() && act().id === 'h1') M.complete(); }
      if (!act() || act().stepId !== 'm06.s1') return { why: 'לא הגענו ל-m06', a: act() };
      T.step(3);
      const car = V.list().find((v) => v.id !== mine && Math.hypot(v.x - 1404, v.z - 2181.3) < 2.5), m = V.get(mine);
      const d0 = Math.hypot(m.x - car.x, m.z - car.z);
      T.step(300);
      const door = V.doors(car.id).find((q) => q.role === 'driver'), c2 = V.get(car.id), m2 = V.get(mine);
      return { d0: +d0.toFixed(1), moved: +Math.hypot(c2.x - 1404, c2.z - 2181.3).toFixed(2), door: +Math.hypot(m2.x - door.x, m2.z - door.z).toFixed(1), far: Math.round(Math.hypot(m2.x - P.position().x, m2.z - P.position().z)) };
    }, type);
    ok(`${type}: הרכב של השחקן לא על המקום של הקופה`, r.d0 >= 5.5 && r.moved < 0.6, JSON.stringify(r));
    ok(`${type}: … וחונה קרוב`, r.far < 45, r.far + ' מ׳');
    ok(`${type}: בלי שגיאות`, !errors.length, errors[0] || '');
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} נכשלו` : 'הכול עבר');
process.exit(bad ? 1 : 0);
