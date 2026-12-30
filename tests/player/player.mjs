#!/usr/bin/env node
// בדיקת השחקן והמצלמה (?test=player): צעדים דטרמיניסטיים — יציאה מהרכב, הליכה, ריצה, קפיצה ונחיתה, התנגשות בבניין,
// כניסה לרכב (גישה לדלת + ישיבה), נהיגה, יציאה תוך כדי נסיעה, מצבי מצלמה (C), קטע מצולם ומעוף; שתי ריצות זהות.
// צילומים (--shots): הדמות מקרוב מכמה זוויות (יום, שעת זהב, ערב), תנוחות, ורצף מצלמה מאחורי הרכב.
// שימוש: node tests/player/player.mjs [--no-build] [--shots] — הצילומים ל-TC3D_SHOTS (מחוץ למאגר).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'player'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר'); process.exit(1); }
const argv = process.argv.slice(2);
const WANT_SHOTS = argv.includes('--shots');
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function open(query, small = false) {
  const page = await browser.newPage({ viewport: small ? { width: 480, height: 270 } : { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 60000 });
  // עזרים בדף: מקום פתוח ליד נקודת ההתחלה (בלי בניינים, בלי מים, ולא על רכב — 6 מ' לפחות מכל רכב)
  await page.evaluate(() => {
    const T = window.__TC3D;
    window.__open = (x0, z0, r = 14) => {
      const city = T.api('city');
      const cars = T.state().vehicles.list || [];
      const nearCar = (x, z) => cars.some((v) => Math.hypot(v.x - x, v.z - z) < 6);
      for (let ring = 0; ring < 40; ring++) for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2, d = ring * 9;
        const x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
        if (!(city.collidersNear(x, z, r) || []).length && !T.api('world').isWater(x, z) && !nearCar(x, z)) return { x, z };
      }
      return { x: x0, z: z0 };
    };
  });
  return { page, errors };
}

// הרצף הדטרמיניסטי — מחזיר תמונות מצב
const SCRIPT = () => {
  const T = window.__TC3D, P = T.api('player');
  const out = {};
  const snap = () => T.state().player;
  T.step(2);
  out.start = snap();
  // F (action) לא מוציא מהרכב (B11) — F הוא תפריט המקום / פעולה במשימה
  T.input.tap('action'); T.step(30);
  out.afterE = snap();
  // יציאה (E — use, כמו במשחק הקודם; ‏F = תפריט המקום / פעולה בלבד)
  T.input.tap('use');
  out.exit1 = T.step(10).player;
  T.step(100); // EXIT.done — 1.42 שנ'
  out.exited = snap();
  // למקום פתוח, ליד הרכב שנשאר
  const car = T.state().vehicles.list.find((v) => v.id === out.start.vehicle);
  const spot = window.__open(car.x, car.z, 12);
  P.teleport(spot.x, spot.z, 0);
  T.step(2);
  out.spot = snap();
  // הליכה
  T.input.hold('up'); T.step(120);
  out.walk = snap();
  // ריצה
  T.input.hold('boost'); T.step(120);
  out.run = snap();
  T.input.release('boost'); T.input.release('up'); T.step(60);
  out.stop = snap();
  // קפיצה במקום
  const y0 = out.stop.y;
  T.input.tap('handbrake');
  let maxY = -1e9, airSeen = false;
  for (let i = 0; i < 25; i++) { const s = T.step(2).player; maxY = Math.max(maxY, s.y); if (s.state === 'air') airSeen = true; }
  out.jump = { maxY: +(maxY - y0).toFixed(3), airSeen, after: snap() };
  // קפיצה בריצה
  T.input.hold('up'); T.input.hold('boost'); T.step(40); T.input.tap('handbrake'); T.step(60); T.input.clear(); T.step(30);
  out.runJump = snap();
  // סיבוב במקום (A)
  T.input.hold('left'); T.step(40); T.input.clear(); T.step(10);
  out.turned = snap();
  // חזרה לרכב: 3 מ' מצד הנוסע (צריך להקיף), כניסה
  const c2 = T.state().vehicles.list.find((v) => v.id === out.start.vehicle);
  P.teleport(c2.x + Math.cos(c2.heading) * 3, c2.z + Math.sin(c2.heading) * 3, 0);
  T.step(2);
  T.input.tap('use');
  out.enter1 = T.step(3).player;
  let entered = null;
  for (let i = 0; i < 120; i++) { const s = T.step(5).player; if (s.state === 'drive') { entered = i * 5; break; } }
  out.entered = { steps: entered, s: snap() };
  // נהיגה + מצלמות
  const cams = [P.cameraMode()];
  for (let i = 0; i < 4; i++) { T.input.tap('camera'); T.step(1); cams.push(P.cameraMode()); }
  out.cams = cams;
  T.input.hold('up'); T.step(150);
  out.drive = snap();
  // יציאה תוך כדי נסיעה: בולמים ואז יוצאים
  T.input.release('up'); T.input.tap('use');
  let outAt = null;
  for (let i = 0; i < 80; i++) { const s = T.step(5).player; if (s.mode === 'foot') { outAt = i * 5; break; } }
  T.step(90);
  out.exitMoving = { steps: outAt, s: snap() };
  // קטע מצולם
  const p = P.position();
  out.cut = P.cameraCut({ x: p.x + 20, y: p.y + 10, z: p.z + 20, lx: p.x, ly: p.y + 1, lz: p.z, duration: 1, then: 'back' });
  out.cutMode = P.cameraMode();
  T.step(70);
  out.cutAfter = P.cameraMode();
  out.fly = typeof P.flyover === 'function' ? P.flyover(true) : false;
  out.flyMode = P.cameraMode();
  T.step(5);
  if (out.fly) P.flyover(false);
  out.flyOff = P.cameraMode();
  out.final = snap();
  out.events = T.events(400).map((e) => e.type).filter((t) => t.startsWith('player:'));
  return out;
};

try {
  const runs = [];
  for (let r = 0; r < 2; r++) {
    const { page, errors } = await open('?test=player&seed=5&tod=11', true);
    const o = await page.evaluate(SCRIPT);
    const extra = await page.evaluate(() => {
      const T = window.__TC3D;
      const m = T.api('render').scene().getObjectByName('yosef');
      const groups = m ? m.geometry.groups.length : 0;
      const n = m ? m.geometry.index.count : 0, bare = m && m.geometry.userData.bare ? m.geometry.userData.bare : n, tris = bare / 3, phones = (n - bare) / 3; // האוזניות מוסתרות (setDrawRange) ונספרות לחוד
      // זמן update של השחקן (בערך): צעדים ברגל
      const t0 = performance.now(); T.input.hold('up'); T.step(300); T.input.clear();
      const ms = (performance.now() - t0) / 300;
      return { groups, tris, phones, ms, statuses: T.statuses(), contract: T.contract() };
    });
    runs.push({ o, extra, errors });
    await page.close();
  }
  const [A, B] = runs;
  const o = A.o;
  ok('מתחילים ברכב', o.start.mode === 'drive' && !!o.start.vehicle);
  ok('F (פעולה) לא מוציא מהרכב', o.afterE.mode === 'drive' && o.afterE.state === 'drive', `${o.afterE.mode}/${o.afterE.state}`);
  ok('F: יציאה — אנימציה (exit) ואז ברגל', o.exit1.state === 'exit' && o.exit1.mode === 'foot' && o.exited.state === 'idle', `${o.exit1.state} → ${o.exited.state}`);
  const dW = Math.hypot(o.walk.x - o.spot.x, o.walk.z - o.spot.z);
  ok('הליכה (2 שניות)', o.walk.state === 'walk' && dW > 3.5 && dW < 5, `${dW.toFixed(2)} מ', ${o.walk.speed} מ"ש`);
  ok('ריצה ב-Shift', o.run.state === 'run' && o.run.speed > 6, `${o.run.speed} מ"ש`);
  ok('עצירה', o.stop.state === 'idle');
  ok('קפיצה ונחיתה', o.jump.airSeen && o.jump.maxY > 0.6 && o.jump.maxY < 1.1 && o.jump.after.grounded, `גובה ${o.jump.maxY} מ'`);
  ok('קפיצה בריצה — נוחתים וממשיכים', o.runJump.grounded && o.runJump.state === 'idle');
  ok('A מסובב את הדמות', Math.abs(o.turned.heading - o.runJump.heading) > 0.5, `${o.runJump.heading} → ${o.turned.heading}`);
  ok('כניסה לרכב: מיד mode=drive, ואז גישה לדלת וישיבה', o.enter1.mode === 'drive' && o.enter1.state === 'enter' && o.entered.steps > 60 && o.entered.steps < 500, `${o.entered.steps} צעדים`);
  ok('C: ארבע מצלמות ברכב', JSON.stringify(o.cams) === JSON.stringify(['chase', 'far', 'near', 'hood', 'chase']), o.cams.join(','));
  ok('נהיגה אחרי כניסה', o.drive.speed > 8, `${o.drive.speed} מ"ש`);
  ok('יציאה בנסיעה: בולמים ואז יוצאים', o.exitMoving.steps > 10 && o.exitMoving.s.mode === 'foot', `${o.exitMoving.steps} צעדים`);
  ok('cameraCut → cut → חוזר', o.cut === true && o.cutMode === 'cut' && o.cutAfter === 'foot');
  ok('flyover → cut → כבוי', o.fly === true && o.flyMode === 'cut' && o.flyOff === 'foot');
  for (const ev of ['player:exit-vehicle', 'player:enter-vehicle', 'player:jump', 'player:camera']) ok('אירוע ' + ev, o.events.includes(ev));
  ok('דטרמיניסטי (שתי ריצות זהות)', JSON.stringify(A.o) === JSON.stringify(B.o));
  ok('הדמות: ≤ 10 אלף משולשים, ≤ 4 חומרים; האוזניות עד 400', A.extra.tris > 0 && A.extra.tris <= 10000 && A.extra.phones > 0 && A.extra.phones <= 400 && A.extra.groups <= 4, `${A.extra.tris} משולשים, אוזניות ${A.extra.phones}, ${A.extra.groups} חומרים`);
  ok('המערכת במצב ok והחוזה מלא', A.extra.statuses.player === 'ok' && Object.keys(A.extra.contract).length === 0, JSON.stringify(A.extra.contract));
  console.log(`  (צעד סימולציה מלא ברגל — כל המערכות: ${A.extra.ms.toFixed(3)} מ"ש)`);
  ok('אין שגיאות בקונסול', A.errors.length + B.errors.length === 0, A.errors.concat(B.errors).slice(0, 3).join(' | '));

  // התנגשות בבניין
  {
    const { page, errors } = await open('?test=player&seed=5', true);
    const r = await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('player');
      T.input.tap('use'); T.step(80);
      const p = P.position();
      // הבניין הקרוב: הולכים אליו
      const boxes = T.api('city').collidersNear(p.x, p.z, 120) || [];
      if (!boxes.length) return { skip: true };
      const b = boxes.sort((a, c) => Math.hypot((a.minX + a.maxX) / 2 - p.x, (a.minZ + a.maxZ) / 2 - p.z) - Math.hypot((c.minX + c.maxX) / 2 - p.x, (c.minZ + c.maxZ) / 2 - p.z))[0];
      const cz = (b.minZ + b.maxZ) / 2;
      P.teleport(b.minX - 3, cz, Math.PI / 2); // מערבית לבניין, פונים מזרחה
      T.step(2);
      T.input.hold('up'); T.input.hold('boost'); T.step(150); T.input.clear(); T.step(5);
      const s = T.state().player;
      return { x: s.x, minX: b.minX, inside: s.x > b.minX && s.x < b.maxX && s.z > b.minZ && s.z < b.maxZ };
    });
    ok('התנגשות בבניין: נעצרים בקיר', r.skip || (!r.inside && r.x < r.minX && r.x > r.minX - 0.6), r.skip ? 'אין בניינים' : `x=${r.x.toFixed(2)} קיר=${r.minX}`);
    ok('אין שגיאות בקונסול (התנגשות)', errors.length === 0, errors.slice(0, 2).join(' | '));
    await page.close();
  }

  if (WANT_SHOTS) await shots();
} catch (err) {
  ok('הבדיקה רצה עד הסוף', false, String(err && err.stack ? err.stack : err));
} finally {
  await browser.close();
  await server.close();
}

async function shots() {
  // דיוקנאות: הדמות במקום פתוח, פונה אל השמש; המצלמה (עקיפה) סביבה
  const views = [
    ['front', 0, 1.25, -3.1, 0.95, 36], ['q34', 2.1, 1.35, -2.4, 0.95, 36], ['side', 3.2, 1.2, 0, 0.95, 36], ['back', -1.3, 1.5, 2.9, 0.95, 36],
    ['face', 0.25, 1.69, -0.95, 1.66, 22], ['face34', -0.62, 1.7, -0.68, 1.665, 22],
    // פנים מקרוב (הראש ממלא את התמונה) — לבדיקת העיניים, השפתיים והזקן
    ['faceclose', 0.12, 1.69, -1.15, 1.668, 11], ['faceclose34', -0.78, 1.7, -0.84, 1.668, 11],
    ['hands', -0.55, 1.05, -0.75, 0.86, 30],
  ];
  for (const tod of [11, 17.5, 21]) {
    const { page } = await open(`?test=player&seed=5&tod=${tod}`);
    await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('player');
      T.input.tap('use'); T.step(80);
      const car = T.state().vehicles.list[0];
      const spot = window.__open(car.x, car.z, 10);
      // פונים אל השמש (בערב — אל הפנס/השמיים המערביים)
      const sd = T.api('render').sunDirection();
      P.teleport(spot.x, spot.z, Math.atan2(sd.x, -sd.z) + 0.35);
      T.step(200); // נשימה, עמידה
    });
    for (const [n, dx, dy, dz, ly, fov] of views) {
      await page.evaluate(([dx, dy, dz, ly, fov]) => {
        const T = window.__TC3D, p = T.api('player').position();
        const s = Math.sin(p.heading), c = Math.cos(p.heading);
        const wx = p.x + dx * c - dz * s, wz = p.z + dx * s + dz * c;
        T.api('render').setCameraOverride({ x: wx, y: p.y + dy, z: wz, lx: p.x, ly: p.y + ly, lz: p.z, fov });
        T.render();
      }, [dx, dy, dz, ly, fov]);
      await page.screenshot({ path: path.join(SHOTS, `char_${n}_${String(tod).replace('.', '')}.png`) });
    }
    await page.close();
  }
  // תנוחות: הליכה, ריצה, קפיצה (מהצד), כניסה/יציאה
  {
    const { page } = await open('?test=player&seed=5&tod=16.5');
    const side = async (name, setup) => {
      await page.evaluate(setup);
      await page.evaluate(() => {
        const T = window.__TC3D, p = T.api('player').position();
        const s = Math.sin(p.heading), c = Math.cos(p.heading);
        T.api('render').setCameraOverride({ x: p.x + 4.2 * c - 0.6 * s, y: p.y + 1.1, z: p.z + 4.2 * s + 0.6 * c, lx: p.x, ly: p.y + 0.9, lz: p.z, fov: 38 });
        T.render();
      });
      await page.screenshot({ path: path.join(SHOTS, `pose_${name}.png`) });
    };
    await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('player');
      window.__carId = P.vehicle();
      T.input.tap('use'); T.step(80);
      const car = T.state().vehicles.list.find((v) => v.id === window.__carId) || T.state().vehicles.list[0];
      const spot = window.__open(car.x, car.z, 25);
      P.teleport(spot.x, spot.z, 0); T.step(2);
    });
    await side('walk_a', () => { const T = window.__TC3D; T.input.hold('up'); T.step(90); });
    await side('walk_b', () => { window.__TC3D.step(13); });
    await side('run_a', () => { const T = window.__TC3D; T.input.hold('boost'); T.step(80); });
    await side('run_b', () => { window.__TC3D.step(9); });
    await side('jump_up', () => { const T = window.__TC3D; T.input.tap('handbrake'); T.step(12); });
    await side('jump_top', () => { window.__TC3D.step(14); });
    await side('land', () => { const T = window.__TC3D; for (let i = 0; i < 30; i++) { if (T.step(2).player.grounded) break; } T.step(3); });
    await page.evaluate(() => { const T = window.__TC3D; T.input.clear(); T.step(60); });
    // כניסה לרכב: מצלמה קבועה מצד הנהג
    const seq = async (name, n) => {
      await page.evaluate((n) => {
        const T = window.__TC3D;
        T.step(n);
        const v = T.api('vehicles').get(window.__carId) || T.state().vehicles.list[0];
        const gy = Number.isFinite(v.y) ? v.y : 0;
        const s = Math.sin(v.heading), c = Math.cos(v.heading);
        // שמאל הרכב ומעט מלפנים (הגובה — יחסית לרכב, לא לאפס)
        const lx = -4.6, lz = -1.6;
        T.api('render').setCameraOverride({ x: v.x + lx * c - lz * s, y: gy + 1.55, z: v.z + lx * s + lz * c, lx: v.x - 1.0 * c, ly: gy + 0.95, lz: v.z - 1.0 * s, fov: 42 });
        T.render();
      }, n);
      await page.screenshot({ path: path.join(SHOTS, `pose_${name}.png`) });
    };
    await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('player');
      const v = T.api('vehicles').get(window.__carId) || T.state().vehicles.list[0];
      const s = Math.sin(v.heading), c = Math.cos(v.heading);
      P.teleport(v.x - 3.2 * c - 1.5 * -s, v.z - 3.2 * s - 1.5 * c, v.heading); T.step(2);
      T.input.tap('use');
    });
    await seq('enter_a', 30); await seq('enter_b', 40); await seq('enter_c', 25); await seq('enter_d', 30); await seq('enter_e', 60);
    // יציאה — רק אחרי שהכניסה הסתיימה (הדלת נסגרה)
    await page.evaluate(() => { const T = window.__TC3D; for (let i = 0; i < 60 && T.state().player.state !== 'drive'; i++) T.step(2); T.step(20); T.input.tap('use'); });
    await seq('exit_a', 12); await seq('exit_b', 16); await seq('exit_c', 30);
    await page.close();
  }
  // רצף מצלמה מאחורי הרכב: האצה, פנייה, ניטרו, מצבי C ומבט ברגל
  for (const tod of [15, 21]) {
    const { page } = await open(`?test=player&seed=5&tod=${tod}`);
    const shot = async (name, fn, arg) => { await page.evaluate(fn, arg); await page.screenshot({ path: path.join(SHOTS, `cam_${name}_${tod}.png`) }); };
    await page.evaluate(() => {
      const T = window.__TC3D;
      const p = T.api('world').poi('ring_road_north');
      if (p) T.api('player').teleport(p.x, p.z, Math.PI / 2);
      T.step(5);
    });
    await shot('0_still', () => window.__TC3D.step(1));
    await shot('1_accel', () => { const T = window.__TC3D; T.input.hold('up'); T.step(45); });
    await shot('2_speed', () => window.__TC3D.step(90));
    await shot('3_turn', () => { const T = window.__TC3D; T.input.hold('right'); T.step(40); });
    await shot('4_nitro', () => { const T = window.__TC3D; T.input.release('right'); T.input.hold('boost'); T.step(60); });
    await shot('5_far', () => { const T = window.__TC3D; T.input.release('boost'); T.input.tap('camera'); T.step(40); });
    await shot('6_near', () => { const T = window.__TC3D; T.input.tap('camera'); T.step(40); });
    await shot('7_hood', () => { const T = window.__TC3D; T.input.tap('camera'); T.step(40); });
    await shot('8_back', () => { const T = window.__TC3D; T.input.tap('camera'); T.input.clear(); T.input.hold('down'); T.step(150); T.input.clear(); T.input.tap('use'); T.step(30); });
    await shot('9_foot', () => { const T = window.__TC3D; T.step(60); T.input.hold('up'); T.step(70); });
    await page.close();
  }
  // מעוף קולנועי (מסך הפתיחה) בשעת זהב
  {
    const { page } = await open('?test=player&seed=5&tod=18.2');
    for (let k = 0; k < 3; k++) {
      await page.evaluate((k) => { const T = window.__TC3D; T.api('player').flyover(true, { start: k / 3 }); T.render(); T.render(); }, k);
      await page.screenshot({ path: path.join(SHOTS, `fly_${k}.png`) });
    }
    await page.close();
  }
  console.log('צילומים: ' + SHOTS);
}

const failed = results.filter((r) => !r.pass);
console.log(failed.length ? `נכשלו ${failed.length} מתוך ${results.length}` : `הכול עבר (${results.length} בדיקות)`);
process.exit(failed.length ? 1 : 0);
