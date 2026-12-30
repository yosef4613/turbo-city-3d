#!/usr/bin/env node
// "בלי תקיעות" (r2-unstuck) — השומר הכללי של השחקן (player/rescue.js) ו"נסה שוב" קרוב (missions/engine.js).
// 1) יוסף ברגל נופל לבור מתחת לקרקע → אחרי ~שנייה חוזר לכביש הקרוב, עם הודעה, והולך.
// 2) הרכב מתחת לכביש → חוזר לכביש. 3) הרכב הפוך → אחרי ~4 שנ' חוזר לכביש, עומד, ונוסעים.
// 4) יוסף ברגל במים עמוקים → לכביש הקרוב (בלי בית חולים, בלי חשבון).
// 5) "תקוע? R ארוך": החזקת R שנייה וחצי → לכביש; לחיצה קצרה על R ברכב עדיין מחליפה תחנה, וההחזקה לא.
// 6) שליטה נעולה: בלי סיבה → חוזרת אחרי ~6 שנ'; משימה שהושלמה / נכשלה באמצע שיחה פנים אל פנים → השליטה חוזרת.
// 7) מסך שחור שלא נפתח → נפתח אחרי ~5 שנ'.
// 8) "נסה שוב" בכל 30 המשימות, בכל שלב: נכשלים (חלק מהם "נתפסת" + מעבר לתחנת המשטרה, חלק אחרי התרחקות 350 מ'),
//    "נסה שוב" → חוזרים למשימה, לאותו שלב, פחות מ-150 מ' מתחילת השלב, והרכב של השלב לידנו (עד 120 מ' — סירה מחכה
//    על המים הקרובים; נבדק כשהשלב הקודם נגמר ביעד ידוע).
// 9) רכב במים — כל גוף מים (המפרץ: חוף, טיילת, מרינה, נמל; הנהר; הים סביב האי): נכנסים מהחוף בגז, בלי גז, נפילה ישר
//    למים, יציאה מהרכב במים, ובתוך משימה. תוך 8 שנ' מהכניסה: השליטה חוזרת, על כביש ביבשה, הפריימים ממשיכים, בלי שגיאות.
// שימוש: node tests/player/unstuck.mjs [--no-build] [--ids=m14,m11] · ‏TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
// מספר השלבים בכל משימה — מהנתונים
const STEPS = {};
for (let c = 1; c <= 6; c++) {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, `data/story/missions_ch${c}.json`), 'utf8'));
  for (const m of j.missions) STEPS[m.id] = m.steps.length;
}
const IDS = (argv.find((a) => a.startsWith('--ids=')) || '').slice(6).split(',').filter(Boolean);

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function open() {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(300000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text() + ' ' + ((m.location() || {}).url || '')); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  await page.evaluate(() => {
    const T = window.__TC3D;
    const A = (id) => T.api(id);
    A('traffic').setDensity(0);
    const PO = A('police'); if (PO && PO.setEnabled) PO.setEnabled(false);
    window.__U = {
      A,
      rs: () => T.state().player.rescue,
      onRoad(x, z) { const r = A('world').nearestRoad(x, z, 100); return r ? Math.round(r.dist * 10) / 10 : null; },
      toFoot() {
        const P = A('player');
        if (P.vehicle()) { T.input.tap('use'); T.step(150); }
        return P.mode() === 'foot';
      },
      toCar() {
        const P = A('player'), V = A('vehicles');
        if (P.vehicle()) return P.vehicle();
        const p = P.position();
        const vid = V.spawn('sedan', { x: p.x + 3, z: p.z, heading: p.heading }, { driver: 'none' });
        P.enter(vid); T.step(180);
        return P.vehicle();
      },
      // הפתיח (שיחה) — מבטלים את השיחה ומחכים שהשלב הראשון יתחיל
      skipIntro() {
        const M = A('missions'), N = A('npc');
        for (let i = 0; i < 80 && M.active() && M.active().intro; i++) { if (N.conversing && N.conversing()) N.converse(null); M.trigger('skip'); T.step(30); }
      },
      // נקודה על כביש (מרכז) ליד x,z
      road(x, z) { const r = A('world').nearestRoad(x, z, 400); return r ? { x: r.x, z: r.z, heading: r.heading } : { x, z, heading: 0 }; },
      walk(sec) {
        const P = A('player'), p0 = P.position();
        T.input.hold('up'); T.step(Math.round(sec * 60)); T.input.release('up');
        const p1 = P.position();
        return Math.hypot(p1.x - p0.x, p1.z - p0.z);
      },
      drive(sec) {
        const P = A('player'), p0 = P.position();
        T.input.hold('up'); T.step(Math.round(sec * 60)); T.input.release('up');
        const p1 = P.position();
        return Math.hypot(p1.x - p0.x, p1.z - p0.z);
      },
      // נקודת מים עמוקים ליד חוף
      water(cx, cz) {
        const W = A('world');
        for (let d = 20; d < 800; d += 10) for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2, x = cx + Math.sin(a) * d, z = cz - Math.cos(a) * d;
          if (!W.isWater(x, z) || W.heightAt(x, z) > -1.5 || W.raycastGround(x, z) > 0) continue;
          return { x, z };
        }
        return null;
      },
    };
  });
  return { page, errors };
}

try {
  const { page, errors } = await open();

  // ---------- 1) ברגל מתחת לקרקע ----------
  {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, U = window.__U, P = U.A('player'), W = U.A('world');
      const n0 = U.rs().unstuck;
      const q = U.road(2300, 2000);
      P.teleport(q.x + 30, q.z + 30, 0); T.step(10);
      const foot = U.toFoot();
      const hole = P._testHole ? P._testHole(8) : false;
      T.step(20);
      const yIn = P.position().y, gIn = W.heightAt(P.position().x, P.position().z);
      T.step(120);
      P._testHole(0);
      const p = P.position(), rs = U.rs();
      return { foot, hole, under: yIn < gIn - 1.5, n: rs.unstuck - n0, reason: rs.lastUnstuck && rs.lastUnstuck.reason, y: p.y, g: W.heightAt(p.x, p.z), road: U.onRoad(p.x, p.z), ctl: P.controlEnabled(), walk: U.walk(2) };
    });
    ok('מתחת לקרקע: יוסף ברגל נפל לבור (מתחת לשטח)', r.foot && r.hole && r.under, JSON.stringify({ foot: r.foot, hole: r.hole, under: r.under }));
    ok('מתחת לקרקע: חזר לכביש הקרוב תוך 2.5 שנ\', מעל הקרקע', r.n === 1 && r.reason === 'underground' && r.road != null && r.road < 12 && r.y > r.g - 0.5, JSON.stringify(r));
    ok('מתחת לקרקע: השליטה עובדת, הולכים', r.ctl && r.walk > 2, `${r.walk.toFixed(1)} מ' ב-2 שנ'`);
  }

  // ---------- 2) רכב מתחת לכביש ----------
  {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, U = window.__U, P = U.A('player'), V = U.A('vehicles'), W = U.A('world');
      const q = U.road(2400, 1700);
      P.teleport(q.x, q.z, q.heading); T.step(10);
      const vid = U.toCar();
      P.teleport(q.x, q.z, q.heading); T.step(30);
      const n0 = U.rs().unstuck;
      V._testPose(vid, { hole: 8 });
      T.step(150);
      V._testPose(vid, { hole: 0 });
      T.step(5);
      const v = V.get(vid), rs = U.rs();
      return { vid: !!vid, n: rs.unstuck - n0, reason: rs.lastUnstuck && rs.lastUnstuck.reason, y: v.y, g: W.heightAt(v.x, v.z), road: U.onRoad(v.x, v.z), inCar: P.vehicle() === vid, drove: U.drive(3) };
    });
    ok('מתחת לכביש: הרכב חזר לכביש, מעל הקרקע', r.vid && r.n === 1 && r.reason === 'car-underground' && r.road != null && r.road < 6 && r.y > r.g - 1, JSON.stringify(r));
    ok('מתחת לכביש: נוסעים אחרי', r.inCar && r.drove > 8, `${r.drove.toFixed(1)} מ' ב-3 שנ'`);
  }

  // ---------- 3) רכב הפוך ----------
  {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, U = window.__U, P = U.A('player'), V = U.A('vehicles');
      const vid = P.vehicle();
      const q = U.road(2500, 1600);
      P.teleport(q.x, q.z, q.heading); T.step(30);
      const n0 = U.rs().unstuck;
      V._testPose(vid, { roll: 180 });
      T.step(40);
      const up1 = V.telemetry(vid).upY;
      let t = 0.67, up = up1;
      while (up < 0.9 && t < 6) { T.step(15); t += 0.25; up = V.telemetry(vid).upY; }
      T.step(30);
      const tm = V.telemetry(vid), v = V.get(vid), rs = U.rs();
      return { up1, t: Math.round(t * 100) / 100, n: rs.unstuck - n0, reason: rs.lastUnstuck && rs.lastUnstuck.reason, upY: tm.upY, road: U.onRoad(v.x, v.z), ctl: P.controlEnabled(), drove: U.drive(3) };
    });
    ok('הפוך: הרכב על הגג (upY < 0)', r.up1 < 0, `upY ${r.up1}`);
    // הפיזיקה מיישרת אחרי 2 שנ' כשהוא עומד; השומר — אחרי 4 שנ' אם זה לא קרה. כך או כך — ישר תוך 5 שנ', על הכביש
    ok('הפוך: חוזר לגלגלים לבד תוך 5 שנ\' (בלי מקש), על הכביש', r.upY > 0.9 && r.t <= 5 && r.road != null && r.road < 8 && r.ctl, JSON.stringify(r));
    ok('הפוך: נוסעים אחרי', r.drove > 8, `${r.drove.toFixed(1)} מ'`);
  }

  // ---------- 4) ברגל במים ----------
  {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, U = window.__U, P = U.A('player'), W = U.A('world'), E = U.A('economy');
      U.toFoot();
      const w = U.water(1400, 2600) || U.water(2600, 2600);
      if (!w) return { w: null };
      const n0 = U.rs().unstuck, h0 = U.rs().count, m0 = E.money();
      P.teleport(w.x, w.z, 0); T.step(10);
      const wet0 = W.isWater(P.position().x, P.position().z);
      T.step(270);
      const p = P.position(), rs = U.rs();
      return { w, wet0, n: rs.unstuck - n0, reason: rs.lastUnstuck && rs.lastUnstuck.reason, hosp: rs.count - h0, paid: m0 - E.money(), wet: W.isWater(p.x, p.z) && W.heightAt(p.x, p.z) < -0.45, road: U.onRoad(p.x, p.z), walk: U.walk(2) };
    });
    ok('מים: יוסף ברגל במים עמוקים', r.w && r.wet0, JSON.stringify(r.w));
    ok('מים: חזר לכביש הקרוב (בלי בית חולים, בחינם)', r.n === 1 && r.reason === 'foot-water' && !r.wet && r.road != null && r.road < 12 && r.hosp === 0 && r.paid === 0, JSON.stringify(r));
    ok('מים: הולכים אחרי', r.walk > 2, `${r.walk && r.walk.toFixed(1)} מ'`);
    // הרצועה הרדודה שצמודה לקיר הרציף במרינה: הולכים אל הקיר — ועולים עליו (קודם: כלואים בין העומק לקיר)
    const q = await page.evaluate(() => {
      const T = window.__TC3D, U = window.__U, P = U.A('player'), W = U.A('world'), out = [];
      U.toFoot();
      for (const z of [1190, 1197, 1205]) for (const h of [90, 60]) {
        P.teleport(929, z, (h * Math.PI) / 180); T.step(6);
        const y0 = P.position().y, sea = W.isWater(929, z);
        T.input.hold('up'); let t = 0; for (; t < 60 * 6 && P.position().y < 1.5; t += 6) T.step(6); T.input.release('up'); T.step(20);
        const p = P.position(); out.push({ z, h, sea, y0: +y0.toFixed(2), y: +p.y.toFixed(2), sec: +(t / 60).toFixed(1), d: Math.round(Math.hypot(p.x - 929, p.z - z)) });
      }
      // ליד המזח של "הדולפין": היעד לאורך הקיר, והעומק עוצר (m20)
      { P.teleport(929, 1182, -1.82); T.step(6); const y0 = P.position().y; T.input.hold('up'); let t = 0; for (; t < 60 * 6 && P.position().y < 1.5; t += 6) T.step(6); T.input.release('up'); T.step(20); const p = P.position(); out.push({ z: 1182, h: 'west', sea: W.isWater(929, 1182), y0: +y0.toFixed(2), y: +p.y.toFixed(2), sec: +(t / 60).toFixed(1), d: Math.round(Math.hypot(p.x - 929, p.z - 1182)) }); }
      return out;
    });
    ok('מים: מהרצועה הרדודה ליד הרציף עולים אל הרציף', q.every((o) => o.sea && o.y0 < 0.2 && o.y > 1.5 && o.sec <= 4 && o.d < 14), JSON.stringify(q));
  }

  // ---------- 5) R ארוך ----------
  {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, U = window.__U, P = U.A('player'), Au = U.A('audio');
      // ברגל, 40 מ' מהכביש
      const q = U.road(2200, 2200);
      U.toFoot();
      let spot = null;
      for (let d = 30; d < 90 && !spot; d += 10) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = q.x + dx * d, z = q.z + dz * d;
        if (!U.A('world').isWater(x, z) && U.onRoad(x, z) > 25) { spot = { x, z }; break; }
      }
      if (!spot) spot = { x: q.x + 40, z: q.z };
      P.teleport(spot.x, spot.z, 0); T.step(10);
      const d0 = U.onRoad(spot.x, spot.z);
      const n0 = U.rs().unstuck;
      T.input.hold('radio'); T.step(40);
      const holdTxt = (document.querySelector('.tcr-hint.on') || {}).textContent || '';
      T.step(70); T.input.release('radio'); T.step(5);
      const p = P.position(), rs = U.rs();
      const foot = { d0, n: rs.unstuck - n0, reason: rs.lastUnstuck && rs.lastUnstuck.reason, road: U.onRoad(p.x, p.z), holdTxt };
      // ברכב: קצר מחליף תחנה, ארוך לא
      U.toCar(); T.step(120);
      const st0 = Au.station();
      T.input.tap('radio'); T.step(3);
      const st1 = Au.station();
      const n1 = U.rs().unstuck;
      T.input.hold('radio'); T.step(100); T.input.release('radio'); T.step(5);
      const st2 = Au.station(), rs2 = U.rs();
      return { foot, st0, st1, st2, car: { n: rs2.unstuck - n1, reason: rs2.lastUnstuck && rs2.lastUnstuck.reason } };
    });
    ok('R ארוך ברגל: הודעת "ממשיכים להחזיק R" ואז לשולי הכביש', r.foot.d0 > 20 && r.foot.n === 1 && r.foot.reason === 'manual' && r.foot.road < 12 && /להחזיק R/.test(r.foot.holdTxt), JSON.stringify(r.foot));
    ok('R קצר ברכב — מחליף תחנה', r.st0 !== r.st1, `${r.st0} → ${r.st1}`);
    ok('R ארוך ברכב — הרכב לכביש, התחנה לא התחלפה', r.car.n === 1 && r.car.reason === 'manual-car' && r.st2 === r.st1, JSON.stringify(r));
  }

  // ---------- 6) שליטה נעולה ----------
  {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, U = window.__U, P = U.A('player'), M = U.A('missions'), N = U.A('npc');
      const out = {};
      // בלי סיבה
      P.setControlEnabled(false); T.step(300);
      out.bare5 = P.controlEnabled();
      T.step(120);
      out.bare7 = P.controlEnabled();
      out.reason = U.rs().lastUnstuck && U.rs().lastUnstuck.reason;
      // משימה הושלמה / נכשלה באמצע שיחה פנים אל פנים
      const midTalk = (id, end) => {
        if (M.active()) M.abort();
        T.step(5);
        M.start(id, { force: true });
        // שיחה פנים אל פנים מתחילה רק ברגל וליד הדמות
        if (P.vehicle()) { P.exit(); T.step(60); }
        { const a = M.active(), g = a && a.target; if (g && Number.isFinite(g.x)) { P.teleport(g.x + 1.6, g.z, 0); T.step(5); } }
        let talk = false;
        for (let i = 0; i < 60 && !talk; i++) {
          const a = M.active(); // ניגשים אל הדמות, כמו שחקן
          if (a && a.phase === 'walk' && a.target) { if (P.vehicle()) { P.exit(); T.step(40); } P.teleport(a.target.x + 1.6, a.target.z, 0); }
          T.step(10); talk = !!(N.conversing && N.conversing());
        }
        const locked = !P.controlEnabled();
        if (end === 'complete') M.complete(); else M.fail('fail');
        T.step(12);
        const now = P.controlEnabled();
        let back = now, t = 0.2;
        while (!back && t < 4) { T.step(15); t += 0.25; back = P.controlEnabled(); }
        const drv = U.drive(1.5);
        if (M.active()) M.abort();
        return { talk, locked, now, back, t, drv: Math.round(drv * 10) / 10 };
      };
      out.complete = midTalk('m02', 'complete');
      out.fail = midTalk('m02', 'fail');
      return out;
    });
    ok('שליטה נעולה בלי סיבה — עדיין נעולה אחרי 5 שנ\', חוזרת עד 7', !r.bare5 && r.bare7 && r.reason === 'control', JSON.stringify({ b5: r.bare5, b7: r.bare7, reason: r.reason }));
    ok('משימה הושלמה באמצע שיחה — השליטה חוזרת (עד 3 שנ\'), ונוסעים', r.complete.talk && r.complete.locked && r.complete.back && r.complete.t <= 3 && r.complete.drv > 1, JSON.stringify(r.complete));
    ok('משימה נכשלה באמצע שיחה — השליטה חוזרת (עד 3 שנ\'), ונוסעים', r.fail.talk && r.fail.locked && r.fail.back && r.fail.t <= 3 && r.fail.drv > 1, JSON.stringify(r.fail));
  }

  // ---------- 7) מסך שחור ----------
  {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, U = window.__U, UI = U.A('ui');
      UI.fade(true, 0); T.step(240);
      const at4 = UI.faded();
      T.step(120);
      return { at4, at6: UI.faded(), reason: U.rs().lastUnstuck && U.rs().lastUnstuck.reason };
    });
    ok('מסך שחור שנתקע — נפתח לבד אחרי ~5 שנ\'', r.at4 && !r.at6 && r.reason === 'fade', JSON.stringify(r));
  }
  ok('בלי שגיאות קונסול (1–7)', !errors.length, errors.slice(0, 3).join(' | '));

  // ---------- 9) רכב במים — כל גוף מים ----------
  {
    const CASES = [
      { name: 'המפרץ — החוף', poi: 'beach', how: 'gas' },
      { name: 'המפרץ — הטיילת', poi: 'promenade', how: 'gas' },
      { name: 'המפרץ — המרינה, בלי גז', poi: 'marina', how: 'nogas' },
      { name: 'המפרץ — הנמל', poi: 'port_containers', how: 'gas' },
      { name: 'הנהר — מהגדה', poi: 'river_bridge_suspension', how: 'gas' },
      { name: 'הנהר — נפילה מהגשר', poi: 'river_bridge_suspension', how: 'drop' },
      { name: 'הים סביב האי', poi: 'island_harbor', how: 'gas' },
      { name: 'הים סביב האי — נפילה', poi: 'island_bridge', how: 'drop' },
      { name: 'המפרץ — יציאה מהרכב במים', poi: 'beach', how: 'exit' },
      { name: 'הנהר — בתוך משימה', poi: 'river_bridge_suspension', how: 'mission' },
    ];
    for (const c of CASES) {
      const r = await page.evaluate((c) => {
        const T = window.__TC3D, U = window.__U, P = U.A('player'), V = U.A('vehicles'), W = U.A('world'), M = U.A('missions');
        try {
          if (M.active()) M.abort();
          T.step(3);
          const deep = (x, z) => W.isWater(x, z) && W.heightAt(x, z) < -0.9 && W.raycastGround(x, z) < 0.05;
          const poi = W.poi(c.poi);
          const w = U.water(poi.x, poi.z);
          if (!w) return { err: 'אין מים' };
          // נקודת היבשה בקו מהמים אל ה-POI, ועוד 22 מ' פנימה
          const dx = poi.x - w.x, dz = poi.z - w.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
          let land = null;
          for (let s = 0; s < 600; s += 3) { const x = w.x + ux * s, z = w.z + uz * s; if (!W.isWater(x, z)) { land = { x, z }; break; } }
          if (!land && c.how !== 'drop') return { err: 'אין חוף' };
          const vid = U.toCar();
          const n0 = U.rs().unstuck, h0 = U.rs().count;
          const hd = Math.atan2(-ux, uz); // heading אל המים: atan2(dx, -dz) עם (dx,dz) = ‎-u
          if (c.how === 'mission') { M.start('m05', { force: true }); T.step(10); const N = U.A('npc'); if (N.conversing && N.conversing()) N.converse(null); U.skipIntro(); P.setControlEnabled(true); T.step(5); }
          let tIn = null, t = 0;
          if (c.how === 'drop') {
            P.teleport(w.x, w.z, hd); T.step(2); tIn = 0;
          } else {
            // הנמל חי (r5-port): גורר שחוצה את הדרך למים מסיט את הרכב — ממתינים שיעבור
            const port = U.A('traffic').port && U.A('traffic').port(), mx = land.x + ux * 11, mz = land.z + uz * 11;
            for (let k = 0; port && port.sim && k < 240 && port.sim.S.tractors.some((q) => Math.hypot(q.x - mx, q.z - mz) < 42); k++) T.step(15);
            P.teleport(land.x + ux * 22, land.z + uz * 22, hd); T.step(10);
            T.input.hold('up');
            while (t < 10 && tIn == null) { T.step(15); t += 0.25; const v = V.get(P.vehicle() || vid); if (v && deep(v.x, v.z)) tIn = t; }
            if (tIn == null) { T.input.release('up'); return { err: 'הרכב לא נכנס למים', t }; }
            if (c.how !== 'gas' && c.how !== 'mission') T.input.release('up');
            if (c.how === 'exit') { T.step(30); T.input.release('up'); T.input.tap('use'); }
          }
          const t0 = t;
          let back = false, wet = true, road = null;
          while (t - t0 < 8 && !back) {
            T.step(15); t += 0.25;
            const p = P.position(), rs = U.rs();
            wet = deep(p.x, p.z);
            road = U.onRoad(p.x, p.z);
            back = rs.unstuck > n0 && P.controlEnabled() && !wet && road != null && road < 12 && !U.A('ui').faded();
          }
          T.input.release('up');
          const rs = U.rs(), sec = Math.round((t - t0) * 100) / 100;
          const failed = c.how === 'mission' ? { retry: T.state().missions.retry } : null;
          const inCar = !!P.vehicle();
          const drove = U.drive(2.5);
          return { back, sec, wet, road, reason: rs.lastUnstuck && rs.lastUnstuck.reason, hosp: rs.count - h0, inCar, drove: Math.round(drove), failed };
        } catch (e) { T.input.release('up'); return { err: e && e.message }; }
      }, c);
      const want = c.how === 'exit' ? r.reason === 'foot-water' : r.reason === 'car-water' && r.inCar;
      const mis = c.how !== 'mission' || (r.failed && r.failed.retry === 'm05');
      ok(`מים — ${c.name}: חוזרים לכביש תוך 8 שנ', השליטה חוזרת, נוסעים/הולכים`, !r.err && r.back && want && mis && r.hosp === 0 && r.drove > 2, JSON.stringify(r));
    }
  }
  ok('בלי שגיאות קונסול (מים)', !errors.length, errors.slice(0, 3).join(' | '));

  // ---------- 8) "נסה שוב" בכל המשימות ----------
  {
    const ids = IDS.length ? IDS : Object.keys(STEPS).sort();
    const rows = [];
    let n = 0;
    for (const id of ids) {
      for (let k = 0; k < STEPS[id]; k++) {
        const mode = (n++ % 2) ? 'busted' : 'far';
        const r = await page.evaluate(([id, k, mode]) => {
          const T = window.__TC3D, U = window.__U, P = U.A('player'), M = U.A('missions'), W = U.A('world'), V = U.A('vehicles');
          try {
            if (M.active()) M.abort();
            T.step(3);
            P.setControlEnabled(true);
            let known = k === 0;
            // מגיעים לשלב k כמו בשחקן: מתחילים בשלב k-1, נוסעים ליעד שלו, ומסיימים אותו
            if (k > 0) {
              if (!M.start(id, { force: true, from: k - 1 })) return { err: 'start' };
              T.step(5);
              U.skipIntro();
              const a = M.active();
              const tg = a && a.target;
              // משלוח (deliver): היעד הראשון הוא נקודת האיסוף, לא סוף השלב — שם לא בודקים את מקום הרכב הבא
              known = !!(tg && Number.isFinite(tg.x)) && a.type !== 'deliver';
              if (tg && Number.isFinite(tg.x)) {
                const q = U.road(tg.x, tg.z);
                const far = Math.hypot(q.x - tg.x, q.z - tg.z) > 60;
                P.teleport(far ? tg.x : q.x, far ? tg.z : q.z, q.heading); T.step(5);
              }
              M.advance(); T.step(5);
            } else {
              if (!M.start(id, { force: true, from: 0 })) return { err: 'start' };
              T.step(5);
              U.skipIntro();
            }
            const a0 = M.active();
            if (!a0 || a0.id !== id || a0.index !== k) return { skip: true, why: a0 ? a0.id + ':' + a0.index : 'done' };
            T.step(a0.type === 'scene' ? 120 : 20); // סצנה מעבירה את השחקן למקום שלה אחרי ההחשכה (m30: מהכיכר לצוק) — מודדים מהמקום שלה
            const p0 = P.position();
            M.fail(mode === 'busted' ? 'busted' : 'time');
            T.step(10);
            // המשטרה מעבירה לתחנה / השחקן מתרחק
            let q;
            if (mode === 'busted') { const hq = W.poi('police_hq'); q = U.road(hq.x, hq.z); } else for (const [ax, az] of [[220, 90], [90, 220], [220, -90], [90, -220], [-90, 220], [-90, -220], [-220, 90]]) { q = U.road(p0.x + ax, p0.z + az); const w = Math.hypot(q.x - p0.x, q.z - p0.z); if (w > 155 && w < 390) break; } // מעבר ל-150 מ' (חלון הבחירה נסגר) ובתוך 400 (ההצעה בתוקף)
            P.teleport(q.x, q.z, q.heading); T.step(30);
            const away = Math.round(Math.hypot(q.x - p0.x, q.z - p0.z));
            const offer = T.state().missions.retry;
            const ok = M.trigger('retry');
            T.step(90);
            const a = M.active(), p = P.position();
            let veh = null;
            if (a && a.need === 'role') { const v = a.needVid && V.get(a.needVid); veh = v ? Math.round(Math.hypot(v.x - p.x, v.z - p.z)) : 999; }
            const d = Math.round(Math.hypot(p.x - p0.x, p.z - p0.z));
            if (M.active()) M.abort();
            T.step(3);
            return { offer, ok: !!ok, active: a ? a.id + ':' + a.index : null, d, away, veh: known ? veh : null, off: U.onRoad(p0.x, p0.z) == null, at: [Math.round(p0.x), Math.round(p0.z)], dock: !known && !!a && a.type === 'boat_to' };
          } catch (e) { return { err: e && e.message }; }
        }, [id, k, mode]);
        rows.push({ id, k, mode, ...r });
      }
    }
    const ran = rows.filter((r) => !r.skip && !r.err);
    const bad = ran.filter((r) => !(r.ok && r.active === `${r.id}:${r.k}` && (r.d < 150 || r.dock) && // dock: הבדיקה מתחילה את שלב הסירה מנקודת האיסוף, ומי שברגל חוזר נכון לרציף (m23)
       (r.veh == null || r.off /* הבדיקה התחילה את המשימה בלב ים, אחרי m20: אין כביש ב-100 מ' להעמיד עליו רכב */ || r.veh < (r.id === 'm20' ? 140 : 120) /* הסירה קשורה לרציף שלה, 126 מ' מהכביש */)));
    const busted = ran.filter((r) => r.mode === 'busted');
    const m14 = ran.filter((r) => r.id === 'm14');
    const maxD = ran.reduce((m, r) => Math.max(m, r.d || 0), 0);
    const missions = new Set(ran.map((r) => r.id));
    console.log(`  נבדקו ${ran.length} שלבים ב-${missions.size} משימות (דולגו ${rows.filter((r) => r.skip).length}, שגיאות ${rows.filter((r) => r.err).length}); המרחק הגדול ביותר: ${maxD} מ'`);
    for (const r of bad.slice(0, 10)) console.log('    ✗ ' + JSON.stringify(r));
    for (const r of ran.filter((q) => q.off)) console.log('    · רחוק מכביש: ' + JSON.stringify(r));
    for (const r of rows.filter((x) => x.err).slice(0, 5)) console.log('    ! ' + JSON.stringify(r));
    ok('"נסה שוב": כל המשימות נבדקו', missions.size === (IDS.length || 30), `${missions.size} משימות`);
    ok('"נסה שוב" בכל השלבים: חוזרים לאותו שלב, פחות מ-150 מ\' מתחילת השלב, הרכב לידנו', ran.length > 0 && !bad.length, `${ran.length - bad.length}/${ran.length} · המרבי ${maxD} מ'`);
    ok('"נסה שוב" אחרי "נתפסת" (מעבר לתחנת המשטרה, ~1.5 ק"מ) — ההצעה לא נעלמת וחוזרים קרוב', busted.length > 0 && busted.every((r) => r.offer === r.id && (r.d < 150 || r.dock)), `${busted.length} מקרים, המרחק מהתחנה עד ${busted.reduce((m, r) => Math.max(m, r.away), 0)} מ'`);
    if (!IDS.length || IDS.includes('m14')) ok('m14 (הרמפה): "נסה שוב" קרוב בכל שלב', m14.length > 0 && m14.every((r) => r.d < 150 && r.ok), JSON.stringify(m14.map((r) => [r.k, r.mode, r.d])));
  }
  ok('בלי שגיאות קונסול (הכול)', !errors.length, errors.slice(0, 3).join(' | '));
  await page.close();
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e && e.stack);
} finally {
  await browser.close();
  await server.close();
}
const fails = results.filter((r) => !r.pass).length;
console.log(fails ? `נכשלו ${fails} מתוך ${results.length}` : `הכול עבר (${results.length} בדיקות)`);
process.exit(fails ? 1 : 0);
