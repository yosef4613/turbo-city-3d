#!/usr/bin/env node
// מרדפים (מכונה 61, w61-chase): מה שמבדיל את ★5, סירות משטרה, וניידות שלא נתקעות. בונה (אלא אם ‎--no-build), מגיש את dist.
// 1) דוקרנים: ב-★4 אין; ב-★5 — מונחים רחוק ולא מול העיניים, עם מעבר פתוח. דרך המעבר — כלום; דריכה — צמיגים מפונצ'רים
//    (פחות אחיזה ומהירות מרבית), ו-respawnNear (R) / repair מתקנים.
// 2) סירת משטרה: ב-★1 אין; מ-★2 באה (לא נולדת מול העיניים), מתקרבת, נעמדת ליד שחקן שעצר ועוצרת אותו; כשהמרדף נגמר — נעלמת.
//    ושחקן שבורח בסירה במהירות מלאה — נעלם לה.
// 3) ניידת רודפת לא עומדת במקום (עיגול של 3.5 מ') יותר מ-4 שנ' — במקומות שבהם נתקעו.
// שימוש: node tests/police/chase5.mjs [--no-build] [--only=1,3]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { installBot } from '../qa/world/police_bot.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean).map(Number);
const want = (n) => !ONLY.length || ONLY.includes(n);
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(seed) {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test&keys&nosave&quality=low&tod=13&seed=${seed}`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  await page.evaluate(installBot);
  await page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    window.__C = {
      // השחקן ברכב חדש במקום pose
      seat(type, p) { T.api('police').clear('test'); if (P.mode() === 'drive') { P.exit(); T.stepOnly(150); } P.teleport(p.x, p.z, p.heading); T.stepOnly(30); const id = V.spawn(type, p, { driver: 'none' }); P.enter(id); T.stepOnly(150); return P.vehicle() === id ? id : null; },
      road(x, z) { const r = T.api('city').nearestRoad(x, z); return { x: r.x, z: r.z, heading: r.heading }; },
    };
    T.stepOnly(60);
  });
  return { page, errors };
}

try {
  if (want(1)) {
    const { page, errors } = await open(2);
    const r = await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), PO = T.api('police'), B = window.__BOT, C = window.__C, out = { strips: [] };
      const sq = T.api('world').poi('city_square');
      const vid = C.seat('sedan', C.road(sq.x, sq.z));
      out.seat = !!vid;
      const ride = (lv, sec, stop) => { B.reset(); B.begin(); let n = 0, last = 0; for (let i = 0; i < sec * 10; i++) { if (i % 50 === 0 && PO.wanted() !== lv) { PO.clear('test'); PO.setWanted(lv, 'test'); } B.drive(20); T.stepOnly(6); const s = T.state().police.spikes; if (s) { n++; if (s.x !== last) { last = s.x; const p = P.position(); out.strips.push({ lv, d: Math.round(Math.hypot(s.x - p.x, s.z - p.z)), scr: Math.round(B.onScreen(s.x, s.z)), gap: +(Math.hypot(s.gx - s.x, s.gz - s.z)).toFixed(1) }); } if (stop) break; } } B.up(); return n; };
      out.four = ride(4, 30, false);
      out.five = ride(5, 60, true);
      const a = T.state().police.spikes;
      if (!a) return out;
      const fx = Math.sin(a.h), fz = -Math.cos(a.h), rx = Math.cos(a.h), rz = Math.sin(a.h);
      const pass = (u) => {
        PO.clear('test'); PO.setWanted(5, 'test'); T.api('traffic').clearArea(a.x, a.z, 90);
        P.teleport(a.x - fx * 30 + rx * u, a.z - fz * 30 + rz * u, a.h); T.stepOnly(10);
        B.key('KeyW', true); let i = 0; for (; i < 40; i++) { T.stepOnly(6); const p = P.position(); if ((p.x - a.x) * fx + (p.z - a.z) * fz > 5) break; } B.up();
        return { flat: V.telemetry(vid).flat, dmg: V.telemetry(vid).damage, i };
      };
      out.gap = pass((a.gx - a.x) * rx + (a.gz - a.z) * rz);
      out.hit = pass((a.u0 + a.u1) / 2);
      out.fix = V.respawnNear(vid) ? V.telemetry(vid).flat : -1;
      V.setFlat(vid, 1); out.repairCost = T.api('economy').repairCost(vid); V.repair(vid);
      return out;
    });
    ok('השחקן ברכב', r.seat);
    ok('★4: אין דוקרנים (30 שנ\' מרדף)', r.four === 0, `${r.four}`);
    ok('★5: דוקרנים תוך דקה', r.five > 0, JSON.stringify(r.strips));
    ok('הונחו רחוק ולא על המסך, עם מעבר פתוח', r.strips.length > 0 && r.strips.every((s) => s.d >= 150 && (!s.scr || s.scr > 180) && s.gap > 1), JSON.stringify(r.strips));
    ok('נסיעה במעבר הפתוח → הצמיגים תקינים', r.gap && r.gap.flat === 0 && r.gap.i < 40, JSON.stringify(r.gap));
    ok('דריכה → צמיגים מפונצ\'רים, נזק קטן', r.hit && r.hit.flat === 1 && r.hit.dmg > 0 && r.hit.dmg < 0.25, JSON.stringify(r.hit));
    ok('R (respawnNear) מתקן, והמוסך מציע תיקון', r.fix === 0 && r.repairCost > 0, `flat ${r.fix} · ₪${r.repairCost}`);
    // כביש מהיר ישר: מהירות מרבית עם צמיגים תקינים ומפונצ'רים
    const v = await page.evaluate(() => {
      const T = window.__TC3D, V = T.api('vehicles'), rg = T.api('city').roadGraph();
      T.api('police').clear('test');
      let best = null;
      for (const e of rg.edges) { if (!e.pts || e.cls === 'lane' || e.bridge) continue; const a = e.pts[0], b = e.pts.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]); let len = 0; for (let i = 1; i < e.pts.length; i++) len += Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]); if (L / len > 0.9995 && (!best || L > best.L)) best = { L, a, h: Math.atan2(b[0] - a[0], -(b[1] - a[1])) }; }
      const run = (flat) => {
        const p = { x: best.a[0] + Math.cos(best.h) * 3, z: best.a[1] + Math.sin(best.h) * 3, heading: best.h }, id = V.spawn('sport', p, { driver: 'ai' });
        V.physicsMode(id, 'full'); T.api('traffic').clearArea(p.x, p.z, 500); if (flat) V.setFlat(id, 1);
        let top = 0;
        for (let i = 0; i < 720; i++) { const q = V.get(id); if (Math.hypot(q.x - p.x, q.z - p.z) > best.L - 30) break; let e = best.h - q.heading; e = Math.atan2(Math.sin(e), Math.cos(e)); V.setControls(id, { throttle: 1, steer: Math.max(-1, Math.min(1, e * 3)) }); T.stepOnly(1); top = Math.max(top, q.speed); }
        V.despawn(id); return Math.round(top * 3.6);
      };
      return { L: Math.round(best.L), ok: run(false), flat: run(true) };
    });
    ok('צמיגים מפונצ\'רים: מהירות נמוכה בהרבה', v.flat < v.ok * 0.88, `תקין ${v.ok} קמ"ש, מפונצ'ר ${v.flat} (${v.L} מ')`);
    ok('אין שגיאות בקונסול (דוקרנים)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  if (want(2)) {
    const { page, errors } = await open(3);
    const r = await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('player'), PO = T.api('police'), W = T.api('world'), B = window.__BOT, out = {};
      let q = null; for (let x = 800; x > 300 && !q; x -= 20) if (W.isWater(x, 1350) && W.heightAt(x, 1350) < -2) q = { x: x - 80, z: 1350, heading: Math.PI };
      out.at = q; out.seat = !!window.__C.seat('motorboat', q);
      const boats = () => T.state().police.list.filter((u) => u.boat && u.role !== 'leave');
      const near = () => { const p = P.position(); return Math.min(999, ...boats().map((u) => Math.hypot(u.x - p.x, u.z - p.z))); };
      PO.setWanted(1, 'test'); T.stepOnly(480); out.one = boats().length;
      // ★2: השחקן שט לאט, ואז עוצר
      PO.clear('test'); PO.setWanted(2, 'test'); out.first = null; out.min = 999; out.scr = [];
      const seen = new Set();
      for (let i = 0; i < 700; i++) {
        B.key('KeyW', i < 200 && P.position().speed < 9); T.stepOnly(6);
        for (const u of boats()) if (!seen.has(u.vid)) { seen.add(u.vid); out.scr.push(Math.round(B.onScreen(u.x, u.z))); if (out.first == null) out.first = i / 10; }
        const d = near(); if (d < out.min) out.min = +d.toFixed(1); if (d < 45 && out.reach == null) out.reach = i / 10;
        if (T.state().police.releasing) { out.bust = i / 10; break; }
        if (!PO.wanted()) break;
      }
      B.up(); out.n = seen.size; T.stepOnly(300); out.after = boats().length;
      // בריחה: סירת מנוע במהירות מלאה, דרומה לאורך החוף הפתוח
      window.__C.seat('motorboat', q); PO.setWanted(2, 'test'); out.esc = null;
      for (let i = 0; i < 1500; i++) { B.key('KeyW', true); T.stepOnly(6); if (!PO.wanted()) { out.esc = T.state().police.releasing ? 'נתפס' : i / 10; break; } }
      B.up(); T.stepOnly(1500); out.gone = T.state().police.list.filter((u) => u.boat).length;
      return out;
    });
    ok('השחקן בסירה בים', r.seat, JSON.stringify(r.at));
    ok('★1: אין סירות משטרה', r.one === 0);
    ok('★2: סירת משטרה באה תוך 10 שנ\', לא נולדת קרוב על המסך', r.first != null && r.first <= 10 && r.scr.every((s) => !s || s > 180), `אחרי ${r.first} שנ' · על המסך ${r.scr} · ${r.n} סירות`);
    ok('מגיעה עד השחקן ועוצרת אותו כשהוא עומד', r.reach != null && r.min < 14 && r.bust != null, `קרובה אחרי ${r.reach} שנ', מינימום ${r.min} מ', מעצר ${r.bust}`);
    ok('סירת מנוע במהירות מלאה — בורחת מ-★2', typeof r.esc === 'number', `${r.esc}`);
    ok('אחרי המרדף הסירות נעלמות', r.after === 0 && r.gone === 0, `${r.after} · ${r.gone}`);
    ok('אין שגיאות בקונסול (סירה)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (err) {
  ok('הבדיקה רצה עד הסוף', false, String(err && err.stack ? err.stack : err));
} finally {
  await browser.close();
  await server.close();
}
if (want(3)) {
  const b = spawnSync(process.execPath, ['tests/qa/world/chase_stuck.mjs', '--n=3', '--sec=12', '1817,1881', '1289,1819', '2043,2106'], { cwd: ROOT, encoding: 'utf8', timeout: 150000 });
  const m = /הארוכה ([\d.]+)/.exec(b.stdout || '');
  ok('ניידת רודפת לא תקועה יותר מ-4 שנ\' (3 המקומות שנתקעו בהם, 9 מרדפים)', m && +m[1] <= 4, (b.stdout || b.stderr || '').trim().split('\n').slice(-4).join(' | '));
}
const failed = results.filter((r) => !r.pass);
console.log(failed.length ? `\nנכשלו ${failed.length} מתוך ${results.length}` : `\nהכול עבר (${results.length} בדיקות)`);
process.exit(failed.length ? 1 : 0);
