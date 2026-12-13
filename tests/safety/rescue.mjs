#!/usr/bin/env node
// "לא נתקעים אף פעם" (r9-wasted) — player/rescue.js: בכל תרחיש מגיעים לבית החולים / "נסה שוב" / הכביש, והשליטה עובדת אחר כך.
// 1) נסיעה לים במפרץ (ליד החוף) → בית החולים, חשבון, השעה +2, הרכב מתוקן מול הכניסה, נוסעים.
// 2) יוסף ברגל בנהר → הכביש הקרוב (r2-unstuck; קודם: בית החולים), הולכים.
// 3) בתוך משימה (m04) — הרכב של השחקן נכנס לנהר → כישלון עם "נסה שוב" → G → המשימה חוזרת מחוץ למים, נוסעים.
// 4) רכב תקוע במעקה של גשר האי > 5 שנ' → "R — להחזיר את הרכב לכביש" → R → על הכביש (התחנה לא התחלפה), נוסעים.
// שימוש: node tests/safety/rescue.mjs [--no-build]. ‏TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist).
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function open() {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  // עזרים בדף: נקודת מים ליד יבשה, נסיעה, הליכה
  await page.evaluate(() => {
    const T = window.__TC3D;
    window.__R = {
      bank(cx, cz, deep = -1.5) {
        const W = T.api('world');
        for (let d = 20; d < 500; d += 10) for (let i = 0; i < 64; i++) {
          const a = (i / 64) * Math.PI * 2, x = cx + Math.sin(a) * d, z = cz - Math.cos(a) * d;
          if (!W.isWater(x, z) || W.heightAt(x, z) > deep || W.raycastGround(x, z) > 0) continue; // לא מתחת לסיפון של גשר
          for (let j = 0; j < 32; j++) {
            const h = (j / 32) * Math.PI * 2, x0 = x - Math.sin(h) * 30, z0 = z + Math.cos(h) * 30;
            if (!W.isWater(x0, z0) && W.heightAt(x0, z0) > 0.5) return { x0, z0, h, x, z };
          }
        }
        return null;
      },
      driveInto(b) { const P = T.api('player'), V = T.api('vehicles'); V.teleport(P.vehicle(), { x: b.x0, z: b.z0, heading: b.h }); T.step(20); T.input.hold('up'); T.step(300); T.input.release('up'); },
      // עד n צעדים, עד שהתנאי מתקיים
      until(fn, n = 1800) { for (let k = 0; k < n; k += 15) { T.step(15); if (fn()) return true; } return false; },
      moved(action = 'up', n = 180) { const P = T.api('player'), a = P.position(); T.input.hold(action); T.step(n); T.input.release(action); const b = P.position(); return Math.hypot(b.x - a.x, b.z - a.z); },
      rs: () => T.state().player.rescue,
    };
    T.step(5);
  });
  return { page, errors };
}

try {
  // ---------- 1) לים במפרץ ----------
  {
    const { page, errors } = await open();
    const r = await page.evaluate(() => {
      const T = window.__TC3D, R = window.__R, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), E = T.api('economy');
      const beach = W.poi('beach');
      const b = R.bank(beach.x, beach.z);
      const vid = P.vehicle(), m0 = E.money(), tod0 = T.state().tod;
      R.driveInto(b);
      const v1 = V.get(vid), tm1 = V.telemetry(vid);
      const inSea = !!tm1.inWater && v1.y < -0.3;
      const done = R.until(() => R.rs().count > 0 && !R.rs().busy, 900);
      const hosp = W.poi('hospital'), p = P.position(), v2 = V.get(vid);
      const out = { inSea, done, rs: R.rs(), mode: P.mode(), ctl: P.controlEnabled(), dHosp: Math.round(Math.hypot(p.x - hosp.x, p.z - hosp.z)), dCar: v2 ? Math.round(Math.hypot(v2.x - hosp.x, v2.z - hosp.z)) : null, carDmg: v2 ? v2.damage : null, carWet: v2 ? V.telemetry(vid).inWater : null, paid: m0 - E.money(), dTod: Math.round(((T.state().tod - tod0 + 24) % 24) * 10) / 10, walk: R.moved('up', 180) };
      // ונכנסים לרכב ונוסעים
      T.input.tap('use'); R.until(() => P.mode() === 'drive' && T.state().player.state === 'drive', 600);
      out.inCar = P.vehicle() === vid;
      const a = V.get(vid); T.input.hold('up'); T.step(180); T.input.release('up'); const c = V.get(vid);
      out.drove = Math.round(Math.hypot(c.x - a.x, c.z - a.z));
      return out;
    });
    ok('ים: הרכב נכנס למים ונעצר', r.inSea, JSON.stringify(r.rs));
    ok('ים: פינוי לבית החולים (בלי להיתקע)', r.done && r.rs.last && r.rs.last.reason === 'car-water');
    ok('ים: יוסף ברגל ליד בית החולים, השליטה חזרה', r.mode === 'foot' && r.ctl && r.dHosp < 80, `מרחק ${r.dHosp} מ'`);
    ok('ים: חשבון דרך economy, השעה +2 (ועוד הזמן שעבר)', r.paid > 0 && r.paid === r.rs.last.bill && r.dTod >= 2 && r.dTod < 2.6, `₪${r.paid}, ‏+${r.dTod} שע'`);
    ok('ים: הרכב תוקן ומחכה מול בית החולים', r.dCar != null && r.dCar < 200 && r.carDmg < 0.01 && !r.carWet, `מרחק ${r.dCar} מ'`);
    ok('ים: הולכים אחרי הפינוי', r.walk > 2, `${r.walk.toFixed(1)} מ' ב-3 שנ'`);
    ok('ים: נכנסים לרכב ונוסעים', r.inCar && r.drove > 10, `${r.drove} מ' ב-3 שנ'`);
    // 2) ברגל לנהר (באותו דף)
    const f = await page.evaluate(() => {
      const T = window.__TC3D, R = window.__R, P = T.api('player'), W = T.api('world');
      const br = W.poi('river_bridge_suspension');
      const b = R.bank(br.x, br.z);
      P.exit(); R.until(() => P.mode() === 'foot' && T.state().player.state !== 'exit', 300);
      const n0 = R.rs().unstuck, h0 = R.rs().count;
      P.teleport(b.x, b.z, b.h); T.step(10);
      const p = P.position(), stuckWalk = R.moved('up', 60);
      const done = R.until(() => R.rs().unstuck > n0, 900);
      const q = P.position(), rd = W.nearestRoad(q.x, q.z, 100);
      return { inRiver: W.isWater(p.x, p.z) && p.y < 0, stuckWalk, done, rs: R.rs(), hosp: R.rs().count - h0, road: rd ? rd.dist : null, ctl: P.controlEnabled(), walk: R.moved('up', 180) };
    });
    ok('ברגל: יוסף בנהר (בלי יציאה לפני התיקון)', f.inRiver, `זז ${f.stuckWalk.toFixed(2)} מ'`);
    // r2-unstuck: ברגל במים — לכביש הקרוב, בחינם (כמו במשחק הקודם), לא לבית החולים
    ok('ברגל: חזרה לכביש הקרוב (בלי בית חולים)', f.done && f.rs.lastUnstuck && f.rs.lastUnstuck.reason === 'foot-water' && f.hosp === 0 && f.road != null && f.road < 8, JSON.stringify({ u: f.rs.lastUnstuck, hosp: f.hosp, road: f.road }));
    ok('ברגל: השליטה חזרה, הולכים', f.ctl && f.walk > 2, `${f.walk.toFixed(1)} מ'`);
    ok('בלי שגיאות קונסול (1–2)', !errors.length, errors.slice(0, 2).join(' | '));
    await page.close();
  }

  // ---------- 3) בתוך משימה ----------
  {
    const { page, errors } = await open();
    const r = await page.evaluate(() => {
      const T = window.__TC3D, R = window.__R, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), M = T.api('missions');
      M.start('m04', { force: true, from: 1 });
      T.step(60);
      const a0 = M.active();
      const br = W.poi('river_bridge_suspension');
      const b = R.bank(br.x, br.z);
      R.driveInto(b);
      const failed = R.until(() => !M.active(), 900);
      const fails = T.events(200).filter((e) => e.type === 'mission:failed').map((e) => e.payload);
      const retry = T.state().missions.retry;
      const noHosp = R.rs().count === 0;
      T.input.tap('mission'); // G — נסה שוב
      T.step(60);
      const a1 = M.active();
      const vid = P.vehicle(), v = vid && V.get(vid), tm = vid && V.telemetry(vid);
      const out = { a0: a0 && a0.id, failed, fails, retry, noHosp, a1: a1 && a1.id, wet: tm ? tm.inWater : null, mode: P.mode(), ctl: P.controlEnabled() };
      if (vid) { const s = V.get(vid); T.input.hold('up'); T.step(180); T.input.release('up'); const e = V.get(vid); out.drove = Math.round(Math.hypot(e.x - s.x, e.z - s.z)); }
      else out.drove = Math.round(R.moved('up', 180));
      out.hospAfter = R.rs().count;
      return out;
    });
    ok('משימה: m04 פעילה', r.a0 === 'm04');
    ok('משימה: רכב השחקן במים → כישלון רגיל עם "נסה שוב" (לא בית חולים)', r.failed && r.fails.some((f) => f.id === 'm04' && f.code === 'wrecked') && r.retry === 'm04' && r.noHosp, JSON.stringify(r.fails));
    ok('משימה: G — המשימה חוזרת, מחוץ למים, עם שליטה', r.a1 === 'm04' && !r.wet && r.ctl, JSON.stringify({ a1: r.a1, wet: r.wet, mode: r.mode }));
    ok('משימה: נוסעים אחרי "נסה שוב"', r.drove > 5 && r.hospAfter === 0, `${r.drove} מ'`);
    ok('בלי שגיאות קונסול (3)', !errors.length, errors.slice(0, 2).join(' | '));
    await page.close();
  }

  // ---------- 4) רכב תקוע → R ----------
  {
    const { page, errors } = await open();
    const r = await page.evaluate(() => {
      const T = window.__TC3D, R = window.__R, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), C = T.api('city'), A = T.api('audio');
      const ib = W.poi('island_bridge'), nr = C.nearestRoad(ib.x, ib.z, 50);
      const vid = P.vehicle();
      V.teleport(vid, { x: nr.x, z: nr.z, heading: nr.heading + Math.PI / 2 }); // בניצב לכביש — אל המעקה
      T.step(20);
      T.input.hold('up');
      const shown = R.until(() => R.rs().hint === 'stuck', 900);
      const hint = document.querySelector('.tcr-hint.on');
      const txt = hint ? hint.textContent : null;
      const st0 = A.station && A.station();
      const v0 = V.get(vid);
      T.input.release('up');
      T.input.tap('radio'); // R
      T.step(5);
      const v1 = V.get(vid), road = C.nearestRoad(v1.x, v1.z, 50), st1 = A.station && A.station();
      const out = { shown, txt, moved: Math.round(Math.hypot(v1.x - v0.x, v1.z - v0.z) * 10) / 10, onRoad: road ? Math.round(road.dist * 10) / 10 : null, sameStation: JSON.stringify(st0) === JSON.stringify(st1), hint: R.rs().hint, rec: R.rs().recovered };
      // נוסעים לאורך הכביש
      const a = V.get(vid); T.input.hold('up'); T.step(180); T.input.release('up'); const b = V.get(vid);
      out.drove = Math.round(Math.hypot(b.x - a.x, b.z - a.z));
      return out;
    });
    ok('תקוע: ההנחיה "R — להחזיר את הרכב לכביש" אחרי 5 שנ\'', r.shown && /R — להחזיר את הרכב לכביש/.test(r.txt || ''), r.txt || '');
    ok('תקוע: R — הרכב על הכביש, ההנחיה נעלמה, התחנה לא התחלפה', r.rec === 1 && r.onRoad != null && r.onRoad < 4 && !r.hint && r.sameStation, JSON.stringify(r));
    ok('תקוע: נוסעים אחרי R', r.drove > 10, `${r.drove} מ' ב-3 שנ'`);
    ok('בלי שגיאות קונסול (4)', !errors.length, errors.slice(0, 2).join(' | '));
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
const fail = results.filter((x) => !x.pass);
console.log(`\n${results.length - fail.length}/${results.length} עברו`);
process.exit(fail.length ? 1 : 0);
