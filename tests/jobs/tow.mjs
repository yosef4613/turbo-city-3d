#!/usr/bin/env node
// בדיקת עבודת הגרר (src/systems/missions/jobs/tow.js). שימוש: node tests/jobs/tow.mjs [--no-build] [--headed] [--no-shots] [--truck turbo_tow — אותה עבודה בגרר אחר]
//  1) ההגעה: הרכב התקוע נראה תקוע — מכסה מנוע פתוח, משולש אזהרה, פנסי חירום מהבהבים, והבעלים מחכה (דמות).
//  2) החיבור: בלי יישור — אין חיבור; בגב הגרר מול החזית — F מחבר, הרמפות נפתחות, הכבל מושך, והרכב עולה בלי קפיצה אל המשטח.
//  3) הנסיעה: הרכב יושב על המשטח וקשור כל הדרך, גם בפניות ובבלימה (הבעלים, 30.12: "עולה על הגרר ואז כשעולים הוא נגרר מאחורה");
//     פנייה חדה במהירות מורידה את המצב שלו.
//  4) ביעד: E במוסך מוריד את הרכב, העבודה הושלמה ושולם (שכר + בונוס זמן). כישלון: הזמן נגמר לפני החיבור.
//  5) "שחקן הבדיקה" (tests/missions/solver.js) פותר את העבודה בלי כפייה.
// צילומים (deviceScaleFactor 2) ל-TC3D_SHOTS (ברירת מחדל: <tmp>/tc3d_shots/jobs): tow_hook, tow_towing, tow_stuck.
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'jobs'));
const TRUCK = argv.includes('--truck') ? argv[argv.indexOf('--truck') + 1] : null;
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
fs.mkdirSync(SHOTS, { recursive: true });
const solverSrc = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');
const helperSrc = fs.readFileSync(path.join(ROOT, 'tests/jobs/helpers.js'), 'utf8');
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function open(query, vp, dsf = 1) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: dsf });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  await page.addScriptTag({ content: solverSrc });
  await page.addScriptTag({ content: helperSrc });
  return { page, errors };
}
const sysErrors = (page) => page.evaluate(() => { const e = window.__TC3D.errors(); return Object.entries(e).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')); });

try {
  // ---------- 1–4: זרימה מלאה כמו שחקן ----------
  {
    const shots = !argv.includes('--no-shots');
    const { page, errors } = await open('?test=missions', shots ? { width: 1280, height: 720 } : { width: 192, height: 108 }, shots ? 2 : 1);
    const r0 = await page.evaluate(async (truck) => {
      const H = window.__jobs;
      H.prepare();
      const st = H.startJob('tow', truck);
      if (!st.ok) return st;
      const a = window.__TC3D.api('missions').active();
      // מה רואים ליד הרכב התקוע
      const look = await H.towLook();
      return { ok: true, type: a.type, phase: a.phase, obj: a.objective, look, truck: (window.__TC3D.api('vehicles').get(window.__TC3D.api('player').vehicle()) || {}).type };
    }, TRUCK);
    if (TRUCK) ok('העבודה רצה בגרר שביקשנו', r0.truck === TRUCK, r0.truck);
    ok('גרר: העבודה התחילה — שלב מסוג tow', r0.ok && r0.type === 'tow' && r0.phase === 'drive', JSON.stringify(r0).slice(0, 200));
    const lk = r0.look || {};
    const left = /הקניון|מטה המשטרה/.test(String(r0.obj)); // side.tow.05/06: הבעלים לא שם, והמנוע לא התקלקל
    ok('הרכב התקוע: מכסה מנוע פתוח', lk.hoodOpen > 0.5, 'זווית ' + lk.hoodOpen);
    ok('הרכב התקוע: משולש אזהרה מאחוריו', lk.triangle && lk.triDist > 8 && lk.triDist < 20, 'מרחק ' + lk.triDist);
    ok('הרכב התקוע: 4 פנסי חירום מהבהבים', lk.lamps === 4 && lk.blinks, JSON.stringify({ lamps: lk.lamps, blinks: lk.blinks }));
    ok('הבעלים מחכה ליד הרכב (מערכת הדמויות) — חוץ מרכב נטוש / חוסם', left ? !lk.owner : lk.owner && lk.ownerDist < 6, 'מרחק ' + lk.ownerDist);
    if (shots) { await page.evaluate(() => window.__jobs.camAt('stuck')); await page.screenshot({ path: path.join(SHOTS, 'tow_stuck.png') }); await page.evaluate(() => window.__jobs.camOff()); }

    // 2) החיבור
    const r1 = await page.evaluate(() => window.__jobs.towHook());
    ok('בלי יישור (הגרר לרוחב) — אין חיבור', r1.crossPhase === 'drive' && !r1.crossHooked, JSON.stringify(r1.cross));
    ok('גב הגרר מול חזית הרכב — "F — חבר"', r1.alignedPhase === 'hook', r1.alignedObj);
    ok('F — מעלה: הרמפות והכבל נראים', r1.hookingPhase === 'hooking' && r1.rampVisible && r1.wireVisible, JSON.stringify({ ramp: r1.rampVisible, wire: r1.wireVisible }));
    ok('הרכב עולה ברמפות בלי קפיצה', r1.climb > 10 && r1.climb < 32 && r1.jump < 0.3, `${r1.climb}° · צעד ${r1.jump} מ'`);
    ok('הרכב על המשטח, ישר וקשור, והרמפות סגורות', r1.deck > 1 && r1.deck < 1.6 && r1.flat < 2 && r1.straps && !r1.rampAfter, JSON.stringify({ deck: r1.deck, flat: r1.flat, straps: r1.straps }));
    ok('אחרי החיבור — שלב הגרירה, הבעלים עלה לתא', r1.phaseAfter === 'tow' && !r1.ownerAfter, r1.objAfter);
    if (shots) { await page.evaluate(() => window.__jobs.camAt('hook')); await page.screenshot({ path: path.join(SHOTS, 'tow_hook.png') }); await page.evaluate(() => window.__jobs.camOff()); }

    // 3) הגרירה (צילום — בקטע ישר בכביש, בנסיעה)
    if (shots) {
      await page.evaluate(() => { const T = window.__TC3D; T.input.hold('up'); T.step(100); T.input.release('up'); T.step(6); window.__jobs.camAt('towing'); });
      await page.screenshot({ path: path.join(SHOTS, 'tow_towing.png') });
      await page.evaluate(() => window.__jobs.camOff());
    }
    const r2 = await page.evaluate(() => window.__jobs.towDrive());
    ok('בנסיעה הרכב על המשטח ולא מאחור', r2.straight.behind < 3 && r2.straight.lat < 0.2 && r2.straight.up > 1, JSON.stringify(r2.straight));
    ok('הגרר באמת נוסע (לא עומד)', r2.moved > 40, r2.moved + ' מ\'');
    ok('גם בפניות הוא נשאר על המשטח', r2.maxArt < 4 && r2.far < 3.2 && r2.low > 0.7, JSON.stringify({ art: r2.maxArt, far: r2.far, low: r2.low }));
    ok('פנייה חדה במהירות מורידה את מצב הרכב', r2.condAfterTurn < r2.condBefore, `${r2.condBefore}% → ${r2.condAfterTurn}%`);

    // 4) ביעד
    const r3 = await page.evaluate(() => window.__jobs.towDrop());
    ok('במוסך: "F — הורד את הרכב"', r3.dropPhase === 'drop', r3.dropObj);
    ok('הרכב הורד, העבודה הושלמה ושולם', r3.done && r3.pay > 0, '₪' + r3.pay + (r3.bonus ? ` (בונוס זמן ₪${r3.bonus})` : ''));
    ok('הרכב ירד ברמפות ועומד על הקרקע מאחורי הגרר', r3.carFlat && r3.midPitch && Math.abs(r3.midPitch.deg) > 5 && r3.gap > 6, JSON.stringify({ mid: r3.midPitch, end: r3.carPitch, gap: r3.gap }));
    ok('בלי שגיאות', !errors.length && !(await sysErrors(page)).length, errors.slice(0, 3).join(' | '));
    await page.close();
  }
  // ---------- כישלון בזמן + שחקן הבדיקה ----------
  {
    const { page, errors } = await open('?test=missions', { width: 192, height: 108 });
    const r = await page.evaluate(() => {
      const H = window.__jobs, T = window.__TC3D, M = T.api('missions');
      H.prepare();
      const out = {};
      if (T.api('police').setEnabled) T.api('police').setEnabled(false); // רק השעון — בלי מרדף באמצע ההמתנה
      H.startJob('tow');
      H.enterRole();
      // מחכים עד שנגמר הזמן (בלי לנסוע)
      let g = 0;
      while (M.active() && g++ < 800) T.step(120);
      if (T.api('police').setEnabled) T.api('police').setEnabled(true);
      out.failed = T.events(300).filter((e) => e.type === 'mission:failed' && e.payload.id === 'job:tow').map((e) => e.payload.code);
      // שחקן הבדיקה
      const before = T.api('economy').money();
      M.startJob('tow');
      const res = window.__solveMission(M.active().id, { noStart: true });
      out.solver = { ok: res.ok, forced: res.forced, why: res.why, steps: res.steps, pay: T.api('economy').money() - before };
      return out;
    });
    ok('הזמן נגמר לפני החיבור — נכשלה ("נגמר הזמן")', r.failed.includes('time'), r.failed.join(','));
    ok('שחקן הבדיקה פותר את הגרירה בלי כפייה', r.solver.ok && !r.solver.forced.length && r.solver.pay > 0, `${r.solver.why || ''} ₪${r.solver.pay} ${r.solver.steps.slice(-8).join(' > ')}`);
    ok('בלי שגיאות (כישלון ושחקן הבדיקה)', !errors.length && !(await sysErrors(page)).length, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e.stack || String(e));
} finally {
  await browser.close();
  server.close();
}
const fail = results.filter((r) => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} עברו${fs.existsSync(path.join(SHOTS, 'tow_hook.png')) ? ' · צילומים: ' + SHOTS : ''}`);
process.exit(fail.length ? 1 : 0);
