#!/usr/bin/env node
// בדיקת עלייה (smoke): בונה, מגיש את dist, פותח בדפדפן (Playwright), מחכה לעלייה, בודק שאין שגיאות בקונסול,
// ובודק את מצב ?test: צעד דטרמיניסטי, נהיגה, יציאה וכניסה לרכב, שמירה וטעינה, ומעבר לגרסאות גיבוי.
// צילומי המסך — לתיקייה מחוץ למאגר: TC3D_SHOTS, או <tmp>/tc3d_shots/smoke.
// שימוש: node tests/smoke/smoke.mjs [--no-build] [--headed] · TC3D_GPU=1 — על כרטיס המסך האמיתי (במקום swiftshader)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'smoke'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) {
  console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS);
  process.exit(1);
}
fs.mkdirSync(SHOTS, { recursive: true });
const argv = process.argv.slice(2);

if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) {
    console.error('הבנייה נכשלה');
    process.exit(1);
  }
}

const results = [];
const ok = (name, cond, info = '') => {
  results.push({ name, pass: !!cond, info });
  console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`);
};

const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({
  headless: !argv.includes('--headed'),
  args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']),
});

async function open(query, { viewport = { width: 1280, height: 720 } } = {}) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: +process.env.TC3D_WAIT || 60000 });
  const state = await page.evaluate(() => document.body.dataset.state);
  return { page, errors, state };
}

try {
  // 1) עלייה רגילה + נהיגה קצרה במקלדת אמיתית
  {
    // &nomenu — בלי תפריט הפתיחה (אחרת המקלדת מנווטת בתפריט והרכב לא זז)
    const { page, errors, state } = await open('?nosave&nomenu');
    ok('המשחק עולה (מצב רגיל)', state === 'ready');
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOTS, '01_start.png') });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1500);
    // המהירות נקראת בזמן שהגז לחוץ: מסבב 4 יש בלימת מנוע, והרכב נעצר בזמן הצילום האיטי (swiftshader) אחרי שעוזבים את W
    const hudSpeed = await page.evaluate(() => document.querySelector('.hudfb .speed')?.textContent);
    await page.keyboard.up('KeyW');
    await page.screenshot({ path: path.join(SHOTS, '02_drive.png') });
    ok('ה-HUD מציג מהירות', hudSpeed != null, `מהירות: ${hudSpeed}`);
    const speedNum = Number(String(hudSpeed || '').replace(/[^\d.]/g, '')) || 0;
    ok('הרכב באמת נוסע במקלדת (מהירות > 0)', speedNum > 0, `מהירות: ${speedNum}`);
    ok('אין שגיאות בקונסול (מצב רגיל)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 2) ?test — צעד דטרמיניסטי: אותה סדרת קלט פעמיים → אותו מצב בדיוק
  const runDrive = async () => {
    const { page, errors } = await open('?test&seed=7');
    const r = await page.evaluate(() => {
      const T = window.__TC3D;
      const s0 = T.state();
      T.input.hold('up');
      T.step(240);
      T.input.hold('right');
      T.step(90);
      T.input.clear();
      const s1 = T.step(30);
      return { s0, s1, statuses: T.statuses(), contract: T.contract() };
    });
    await page.screenshot({ path: path.join(SHOTS, '03_test_drive.png') });
    await page.close();
    return { r, errors };
  };
  const a = await runDrive();
  const b = await runDrive();
  const moved = Math.hypot(a.r.s1.player.x - a.r.s0.player.x, a.r.s1.player.z - a.r.s0.player.z);
  ok('?test: הרכב נוסע במקשים (step)', moved > 20, `זז ${moved.toFixed(1)} מ'`);
  ok('?test: דטרמיניסטי (שתי ריצות זהות)', JSON.stringify(a.r.s1.player) === JSON.stringify(b.r.s1.player) && JSON.stringify(a.r.s1.vehicles) === JSON.stringify(b.r.s1.vehicles));
  ok('?test: tick ו-t מתקדמים', a.r.s1.tick === 360 && Math.abs(a.r.s1.t - 6) < 1e-6, `tick=${a.r.s1.tick} t=${a.r.s1.t}`);
  ok('?test: 12 מערכות עלו', Object.keys(a.r.statuses).length >= 12 && Object.values(a.r.statuses).every((s) => s === 'ok' || s === 'stub'), JSON.stringify(a.r.statuses));
  ok('ה-api של כל המערכות לפי החוזה', Object.keys(a.r.contract).length === 0, JSON.stringify(a.r.contract));
  ok('אין שגיאות בקונסול (?test)', a.errors.length + b.errors.length === 0, a.errors.concat(b.errors).slice(0, 3).join(' | '));

  // 3) יציאה וכניסה לרכב, שמירה וטעינה, אירועי POI
  {
    const { page, errors } = await open('?test&seed=3');
    const r = await page.evaluate(() => {
      const T = window.__TC3D;
      T.step(5);
      T.input.tap('use');
      const out = T.step(5).player;
      T.input.hold('up');
      T.step(60);
      T.input.clear();
      const walked = T.step(1).player;
      T.save('smoke');
      T.input.hold('up');
      T.step(120);
      T.input.clear();
      T.load('smoke');
      const back = T.step(1).player;
      T.api('player').teleport(walked.x, walked.z, walked.heading);
      T.step(1);
      // חזרה לרכב: מחפשים את הרכב שנשאר וחוזרים אליו
      const v = T.state().vehicles.list[0];
      T.api('player').teleport(v.x + 2, v.z, 0);
      T.step(1);
      T.input.tap('use');
      const inCar = T.step(2).player;
      const poi = T.api('world').poi('city_square');
      T.api('player').teleport(poi.x, poi.z, 0);
      T.step(13);
      const ev = T.events(30).map((e) => e.type);
      return { out, walked, back, inCar, ev };
    });
    // הקוד של סיפורי הצד נטען ברקע — מחכים לו, ואז: כל סוג שלב שבנתונים רשום באמת בבנייה (גם בסיפור הראשי)
    await page.waitForFunction(() => window.__TC3D.api('missions')._stepGaps().ready, null, { timeout: 60000 }).catch(() => {});
    const gaps = await page.evaluate(() => window.__TC3D.api('missions')._stepGaps());
    ok('כל סוגי השלבים והסימנים שבנתונים רשומים בבנייה', gaps.ready && gaps.steps > 200 && gaps.side > 0 && gaps.miss.length === 0, `${gaps.stories} סיפורים, ${gaps.steps} שלבים${gaps.ready ? '' : ' — הקוד של סיפורי הצד לא נטען'}${gaps.miss.length ? ' — חסר: ' + gaps.miss.slice(0, 6).join(', ') : ''}`);
    ok('F: יציאה מהרכב', r.out.mode === 'foot');
    ok('ברגל: הליכה', Math.hypot(r.walked.x - r.out.x, r.walked.z - r.out.z) > 2);
    ok('שמירה וטעינה מחזירות מיקום', Math.hypot(r.back.x - r.walked.x, r.back.z - r.walked.z) < 0.5);
    ok('F: כניסה לרכב', r.inCar.mode === 'drive' && !!r.inCar.vehicle);
    ok('אירוע player:poi-enter', r.ev.includes('player:poi-enter'));
    ok('אין שגיאות בקונסול (יציאה/כניסה)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 4) לילה — צילום
  {
    const { page, errors } = await open('?test&tod=22');
    await page.evaluate(() => window.__TC3D.step(2));
    await page.screenshot({ path: path.join(SHOTS, '04_night.png') });
    ok('אין שגיאות בקונסול (לילה)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 5) כל גרסאות הגיבוי בכוח
  {
    const { page, errors, state } = await open('?test&fallback=all');
    const r = await page.evaluate(() => {
      const T = window.__TC3D;
      T.input.hold('up');
      const s = T.step(120);
      return { statuses: s.systems, z: s.player.z, contract: T.contract() };
    });
    await page.screenshot({ path: path.join(SHOTS, '05_fallback_all.png') });
    ok('?fallback=all: עולה, כל המערכות בגיבוי', state === 'ready' && Object.values(r.statuses).every((s) => s === 'fallback'), JSON.stringify(r.statuses));
    ok('?fallback=all: ה-api של הגיבויים לפי החוזה', Object.keys(r.contract).length === 0, JSON.stringify(r.contract));
    ok('אין שגיאות בקונסול (גיבוי בכוח)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 6) כשל מכוון: ב-init (vehicles) ובזמן ריצה (player) → מעבר אוטומטי לגיבוי, בלי שגיאות
  {
    const { page, errors } = await open('?test&fail=vehicles&failrun=player');
    const r = await page.evaluate(async () => {
      const T = window.__TC3D;
      const before = T.statuses();
      T.input.hold('up');
      T.step(40);
      await new Promise((res) => setTimeout(res, 50));
      const s = T.step(60);
      return { before, after: s.systems, ev: T.events(200).filter((e) => e.type === 'core:system-fallback').map((e) => e.payload.id), speed: s.player.speed };
    });
    ok('כשל ב-init → גיבוי (vehicles)', r.before.vehicles === 'fallback', JSON.stringify(r.before));
    ok('כשל בריצה → גיבוי (player)', r.after.player === 'fallback' && r.ev.includes('player'), JSON.stringify(r.after));
    ok('אחרי המעבר המשחק ממשיך (נוסעים)', r.speed > 1, `מהירות ${r.speed}`);
    ok('אין שגיאות בקונסול (כשל מכוון)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (err) {
  ok('הבדיקה רצה עד הסוף', false, String(err && err.stack ? err.stack : err));
} finally {
  await browser.close();
  await server.close();
}

const failed = results.filter((r) => !r.pass);
console.log(`\nצילומים: ${SHOTS}`);
console.log(failed.length ? `נכשלו ${failed.length} מתוך ${results.length}` : `הכול עבר (${results.length} בדיקות)`);
process.exit(failed.length ? 1 : 0);
