#!/usr/bin/env node
// בדיקת משמרת האמבולנס (src/systems/missions/jobs/ambulance.js). שימוש: node tests/jobs/ambulance.mjs [--no-build] [--headed] [--no-shots]
//  1) ההגעה: סירנה, פצוע (גבר / בחור / ילד / זקן — לעולם לא אישה או בת) ששוכב ליד הכביש, שני חובשים מוכנים.
//  2) הטעינה: עוצרים — אלונקה, חובשים, הפצוע עולה עליה ונכנס לאמבולנס; זזים באמצע — מתחילים מחדש.
//  3) הנסיעה: זמן קצוב ומצב הפצוע; נסיעה עדינה כמעט לא פוגעת, בלימת חירום מורידה.
//  4) ביעד: כניסת המיון (שלט), האלונקה נכנסת, הפצוע נמסר; המשמרת (3 קריאות) מסתיימת ומשולמת.
//  5) כישלון: הזמן נגמר בדרך; שחקן הבדיקה (tests/missions/solver.js) פותר משמרת שלמה בלי כפייה.
// צילומים (deviceScaleFactor 2) ל-TC3D_SHOTS (ברירת מחדל: <tmp>/tc3d_shots/jobs): amb_load, amb_hospital, amb_patient.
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
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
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
const MALE = ['man', 'youth', 'child', 'elder', 'worker'];

try {
  {
    const shots = !argv.includes('--no-shots');
    const { page, errors } = await open('?test=missions', shots ? { width: 1280, height: 720 } : { width: 192, height: 108 }, shots ? 2 : 1);
    const shot = async (kind, name) => { if (!shots) return; await page.evaluate((k) => window.__jobs.camAt(k), kind); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); await page.evaluate(() => window.__jobs.camOff()); };
    const r0 = await page.evaluate(async () => {
      const H = window.__jobs;
      H.prepare();
      const st = H.startJob('ambulance');
      if (!st.ok) return st;
      const a = window.__TC3D.api('missions').active();
      return { ok: true, type: a.type, phase: a.phase, obj: a.objective, look: await H.ambLook() };
    });
    ok('אמבולנס: המשמרת התחילה — שלב מסוג ambulance', r0.ok && r0.type === 'ambulance' && r0.phase === 'drive', r0.obj);
    const lk = r0.look || {};
    // על המדרכה, לא על הכביש; בשדרה רחבה — 10.1 מ' מהמרכז (חצי כביש + 2.1), והאמבולנס מגיע עד 13 מ'
    ok('הפצוע שוכב ליד הכביש', lk.patient && lk.visible && Math.abs(lk.lying - Math.PI / 2) < 0.05 && lk.dist < 11 && lk.onRoad === false, JSON.stringify(lk));
    ok('הפצוע: גבר / בחור / ילד / זקן — לא אישה', MALE.includes(lk.look), lk.look);
    ok('שני חובשים מוכנים (מערכת הדמויות)', lk.medics === 2, String(lk.medics));
    ok('סירנה ואורות בדרך לפצוע', lk.siren === true);

    // 2) הטעינה — קודם זזים באמצע, ואז טעינה מלאה
    const rf = await page.evaluate(() => window.__jobs.ambFarLane());
    ok('עצירה בנתיב הנגדי, בתוך העיגול המסומן — גם שם הטעינה מתחילה', rf.phase === 'load' && rf.back === 'drive', JSON.stringify(rf));
    const ra = await page.evaluate(() => window.__jobs.ambLoad({ abortAt: 2 }));
    ok('עוצרים ליד הפצוע — מתחילה הטעינה', ra.phase0 === 'load', ra.obj0);
    ok('זזים באמצע הטעינה — מתחילים מחדש', ra.afterAbort === 'reset' || ra.afterAbort === 'start', ra.afterAbort);
    const rl = await page.evaluate((s) => window.__jobs.ambLoad({ shotAt: s ? 6 : 0 }), shots);
    if (rl.paused) { await shot('load', 'amb_load'); await page.evaluate(() => window.__jobs.ambFinishLoad()); }
    const rl2 = await page.evaluate(() => (window.__TC3D.step(3), { phase: window.__jobs.phase(), obj: window.__jobs.objective(), left: (window.__TC3D.api('missions').active() || {}).timeLeft, siren: !!window.__TC3D.api('vehicles').telemetry(window.__TC3D.api('player').vehicle()).siren }));
    ok('בזירה הסירנה כבויה', rl.sirenAtScene === false);
    ok('אלונקה וחובשים יוצאים', rl.seen.stretcher && rl.seen.medicsWalk, JSON.stringify(rl.seen));
    ok('הפצוע עולה על האלונקה', rl.seen.onStretcher);
    ok('אחרי הטעינה — "בדרך למיון" עם זמן ומצב, וסירנה', rl2.phase === 'transport' && /בדרך למיון · מצב הפצוע 100%/.test(rl2.obj) && rl2.left > 0 /* הזמן — בתג של ההנחיה (timeLeft) */ && rl2.siren, JSON.stringify(rl2));

    // 3) הנסיעה
    const rd = await page.evaluate(() => window.__jobs.ambDrive());
    ok('נסיעה עדינה כמעט לא פוגעת במצב הפצוע', rd.gentle >= rd.c0 - 3, `${rd.c0}% → ${rd.gentle}%`);
    ok('בלימת חירום מורידה את מצב הפצוע', rd.braked < rd.gentle - 1 && !rd.hits, `${rd.gentle}% → ${rd.braked}% (מ-${rd.kmh} קמ"ש, התנגשויות: ${rd.hits})`);

    // 4) המסירה
    const ru = await page.evaluate((s) => window.__jobs.ambUnload({ shot: s }), shots);
    if (ru.paused) { await shot('hospital', 'amb_hospital'); await page.evaluate(() => window.__jobs.ambContinue()); }
    const ru2 = await page.evaluate(() => { const T = window.__TC3D; const ev = T.events(300).filter((e) => e.type === 'job:patient-delivered'); return { delivered: ev.length ? ev[ev.length - 1].payload : null, next: T.api('missions').active() ? T.api('missions').active().stepId : null }; });
    // r4-inside-kit: דלת המיון היא הדלת האמיתית של בית החולים (city/rooms); העמוד הזמני נשאר רק כשאין פנים
    const erDoor = await page.evaluate(() => { const RM = window.__TC3D.api('city').rooms && window.__TC3D.api('city').rooms(); return !!(RM && RM.door('hospital', 'er')); });
    ok('עוצרים בכניסת המיון, האלונקה בדרך לדלת', ru.phase0 === 'unload' && (ru.sign || erDoor) && ru.seen.towardDoor, JSON.stringify({ p: ru.phase0, sign: ru.sign, door: ru.seen.towardDoor }));
    ok('הפצוע נמסר, ועוברים לקריאה הבאה', ru2.delivered && ru2.delivered.call === 1 && ru2.next === 'job.ambulance.s2', JSON.stringify(ru2));

    // שאר המשמרת — שחקן הבדיקה ממשיך מהמקום
    const rs = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions'), EC = T.api('economy');
      const before = EC.money();
      const res = window.__solveMission(M.active().id, { noStart: true });
      const ev = T.events(300).filter((e) => e.type === 'job:patient-delivered').map((e) => e.payload.call);
      return { ok: res.ok, forced: res.forced, why: res.why, pay: EC.money() - before, calls: ev };
    });
    ok('המשמרת הושלמה (3 קריאות) ושולמה', rs.ok && !rs.forced.length && rs.pay > 0 && rs.calls.includes(3), `₪${rs.pay} · קריאות ${rs.calls.join(',')} ${rs.why || ''}`);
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
      H.startJob('ambulance');
      H.ambLoad();
      out.phase = H.phase();
      let g = 0;
      while (M.active() && g++ < 300) T.step(120);
      if (T.api('police').setEnabled) T.api('police').setEnabled(true);
      out.failed = T.events(300).filter((e) => e.type === 'mission:failed' && e.payload.id === 'job:ambulance').map((e) => e.payload.code);
      const before = T.api('economy').money();
      M.startJob('ambulance');
      const res = window.__solveMission(M.active().id, { noStart: true });
      out.solver = { ok: res.ok, forced: res.forced, why: res.why, pay: T.api('economy').money() - before, steps: res.steps.slice(-6) };
      return out;
    });
    ok('הזמן נגמר בדרך למיון — נכשלה ("נגמר הזמן")', r.phase === 'transport' && r.failed.includes('time'), r.phase + ' ' + r.failed.join(','));
    ok('שחקן הבדיקה פותר משמרת שלמה בלי כפייה', r.solver.ok && !r.solver.forced.length && r.solver.pay > 0, `₪${r.solver.pay} ${r.solver.why || ''} ${r.solver.steps.join(' > ')}`);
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
console.log(`\n${results.length - fail.length}/${results.length} עברו${fs.existsSync(path.join(SHOTS, 'amb_load.png')) ? ' · צילומים: ' + SHOTS : ''}`);
process.exit(fail.length ? 1 : 0);
