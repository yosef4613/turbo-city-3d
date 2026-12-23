#!/usr/bin/env node
// בדיקת הבית של יוסף (home): בונה, מגיש את dist, פותח ?test ובודק דרך __TC3D:
// הבית עולה (סטטוס ok, POI ‏player_home, חוזה), רמות פירוט (רחוק ≤ 5 אלף משולשים ורשת אחת; קרוב עד ~150 מ'),
// כניסה בהליכה דרך הדלת (F ו-E לא עושים כלום) → הפנים נבנה, מצלמה פנימית, שליטת השחקן כבויה; הליכה: קיר חוסם, מדרגות לקומת הקרקע;
// שינה במיטה → 07:00 ושמירה; יציאה בהליכה → הפנים משוחרר והשחקן בדלת; גיבוי (?fallback=home, ?failrun=home); אין שגיאות.
// --shots: צילומים לתיקייה מחוץ למאגר (TC3D_SHOTS או <tmp>/tc3d_shots/home) — מבחוץ ביום, בשעת זהב ובלילה, ומבפנים.
// שימוש: node tests/home/home.mjs [--no-build] [--shots]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'home'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר'); process.exit(1); }
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  return { page, errors };
}

// מצלמה ביחס לבית (קואורדינטות מקומיות: x מזרחה בתוכנית, z = ‎-y של המודל)
const camAt = (page, e, l, fov = 55) => page.evaluate(([e, l, fov]) => {
  const T = window.__TC3D, i = T.api('home').neighbor.info();
  const c = Math.cos(i.rotY), s = Math.sin(i.rotY), o = [i.x - (-4) * c, i.z + (-4) * s];
  const w = (x, y, z) => ({ x: o[0] + x * c + z * s, y: i.base + y, z: o[1] - x * s + z * c });
  const E = w(...e), L = w(...l);
  T.api('player').teleport(E.x + 2, E.z + 2, 0);
  T.api('render').setCameraOverride({ x: E.x, y: E.y, z: E.z, lx: L.x, ly: L.y, lz: L.z, fov });
  T.step(20);
}, [e, l, fov]);

try {
  const { page, errors } = await open('?test&nosave&nomenu&quality=low');
  const s0 = await page.evaluate(() => {
    const T = window.__TC3D; T.step(3);
    const H = T.api('home');
    return { status: T.statuses().home, contract: T.contract(), snap: T.state().home, poi: H.poi(), pois: H.pois(), info: H.neighbor.info(), stats: H.neighbor.stats() };
  });
  ok('המערכת עלתה (ok)', s0.status === 'ok', s0.status);
  ok('החוזה מלא', !s0.contract.home, JSON.stringify(s0.contract.home || ''));
  ok('POI ‏player_home (בית השחקן) + ‏neighbor_home (בית השכן)', s0.poi && s0.poi.id === 'player_home' && Number.isFinite(s0.poi.x) && s0.pois.length === 2 && s0.pois[1].id === 'neighbor_home', JSON.stringify(s0.pois.map((p) => p.id)));
  ok('ברובע הגבעות', await page.evaluate(([x, z]) => { const d = window.__TC3D.api('world').district(x, z); return d && d.id === 'hills'; }, [s0.info.x, s0.info.z]));
  ok('רחוק: ≤ 5000 משולשים, קריאה אחת', s0.stats.far <= 5000 && s0.snap.lod === 'far', `far=${s0.stats.far}`);
  ok('קרוב: המעטפת ≤ 20 אלף משולשים', s0.stats.near > 1000 && s0.stats.near <= 20000, `near=${s0.stats.near}`);
  ok('הפנים לא נטען מראש', s0.stats.interior === 0 && !s0.snap.inside);

  // מתקרבים: רמת הפירוט עוברת לקרובה; ברחוק — חוזרת
  await camAt(page, [-30, 9, 22], [-5, 2, 0]);
  const lodNear = await page.evaluate(() => window.__TC3D.state().home.lod);
  await camAt(page, [-260, 80, 200], [-5, 2, 0]);
  const lodFar = await page.evaluate(() => window.__TC3D.state().home.lod);
  ok('מעבר רמות פירוט (קרוב/רחוק)', lodNear === 'near' && lodFar === 'far', `${lodNear}/${lodFar}`);
  await page.evaluate(() => window.__TC3D.api('render').setCameraOverride(null));

  // כניסה: השחקן ליד הדלת — F ו-E לא עושים כלום; נכנסים בהליכה דרך הדלת (core/walkdoor.js)
  await page.evaluate(() => {
    const T = window.__TC3D, nap = (ms) => new Promise((r) => setTimeout(r, ms));
    const W = (window.__W = { nap });
    W.walkUntil = async (done) => {
      T.input.hold('up');
      for (let i = 0; i < 80 && !done(); i++) { T.step(4); await nap(16); }
      T.input.release('up'); T.step(4);
      return done();
    };
    W.keys = async () => {
      const H = T.api('home'), was = H.inside(), out = {};
      for (const k of ['action', 'use']) { T.input.tap(k); T.step(12); await nap(120); out[k] = H.inside() === was; try { T.api('ui').closePhone(); } catch { /* */ } }
      return out;
    };
  });
  const enter = await page.evaluate(async () => {
    const T = window.__TC3D, H = T.api('home'), d = H.neighbor.info().door;
    const h = d.heading + Math.PI; // פנימה; עומדים 0.8 מ' לפני נקודת הדלת, כדי שתהיה חצייה
    if (T.api('player').vehicle()) { T.api('player').exit(); T.step(60); } // משחק חדש מתחיל ברכב
    T.api('player').teleport(d.x - Math.sin(h) * 0.8, d.z + Math.cos(h) * 0.8, h); T.step(15);
    const near = H.neighbor.nearDoor();
    const pr = JSON.stringify(T.state().ui.prompt || '');
    const keys = await window.__W.keys();
    const stillOut = !H.inside() && T.api('player').mode() === 'foot';
    await window.__W.walkUntil(() => H.inside());
    return { near, pr, keys, stillOut, inside: H.inside(), snap: T.state().home, ctrl: T.api('player').controlEnabled(), stats: H.neighbor.stats(), ev: T.events(30).map((e) => e.type) };
  });
  ok('ליד הדלת: בלי כפתור כניסה, F ו-E לא עושים כלום', enter.near && !/לבקר|להיכנס/.test(enter.pr) && enter.keys.action && enter.keys.use && enter.stillOut, JSON.stringify({ pr: enter.pr, ...enter.keys }));
  ok('הולכים דרך הדלת — נכנסים', enter.inside && enter.ev.includes('home:entered'));
  ok('הפנים נבנה (≤ 80 אלף משולשים)', enter.stats.interior > 5000 && enter.stats.interior <= 80000, `interior=${enter.stats.interior}`);
  ok('שליטת השחקן כבויה בפנים', enter.ctrl === false);

  // הליכה: קדימה מהמבואה (מזרחה) — זז; קיר חוסם
  const walk = await page.evaluate(() => {
    const T = window.__TC3D;
    const a = T.state().home.walker;
    T.input.hold('up'); T.step(90); T.input.release('up');
    const b = T.state().home.walker;
    // לכיוון הקיר המערבי (פונים מערבה) — לא עוברים אותו
    T.api('home').walkTo(-7.3, 0.89, -Math.PI / 2, 'basement');
    T.input.hold('up'); T.step(120); T.input.release('up');
    const c = T.state().home.walker;
    return { a, b, c };
  });
  ok('הולכים בפנים', Math.hypot(walk.b.x - walk.a.x, walk.b.z - walk.a.z) > 1, JSON.stringify(walk.b));
  ok('הקיר חוסם', walk.c.x > -7.93 + 0.1, JSON.stringify(walk.c));

  // מדרגות: מתחילים בתחתית המהלך הראשון, עולים מזרחה עד הפודסט, ואז מערבה עד קומת הקרקע
  const st = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home');
    H.walkTo(-3.9, 0.35, Math.PI / 2, 'basement');
    T.input.hold('up'); T.step(170); T.input.release('up');
    const mid = T.state().home.walker;
    H.walkTo(-0.4, 1.2, -Math.PI / 2);
    T.input.hold('up'); T.step(150); T.input.release('up');
    const top = T.state().home.walker;
    return { mid, top };
  });
  ok('עולים במדרגות לפודסט', st.mid.h > 1.4, JSON.stringify(st.mid));
  ok('מגיעים לקומת הקרקע', Math.abs(st.top.h - 2.9) < 0.01, JSON.stringify(st.top));

  // בית השכן (r3-home8): ליד המיטה E לא משכיב לישון — השינה והשמירה רק בבית השחקן
  const sl = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home');
    T.setTime(23.5); T.step(1);
    const bed = H.neighbor.info().bed;
    // נעמדים ליד המיטה הגדולה (קומת הקרקע)
    const i = H.neighbor.info(), c = Math.cos(i.rotY), s = Math.sin(i.rotY);
    const dx = bed.x - (i.x - (-4) * c), dz = bed.z - (i.z + (-4) * s);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    let placed = false;
    for (const [ox, oz] of [[-1.3, 0], [0, -1.3], [0, 1.3], [-1.3, -1], [-1.3, 1]]) if (H.walkTo(lx + ox, lz + oz, 0, 'ground')) { placed = true; break; }
    T.step(2);
    T.input.tap('action'); T.step(3);
    return { placed, tod: T.state().tod, ev: T.events(20).map((e) => e.type) };
  });
  ok('בית השכן: E ליד המיטה — בלי שינה', sl.placed && Math.abs(sl.tod - 23.5) < 0.2 && !sl.ev.includes('home:slept'), `tod=${sl.tod}`);
  ok('saveHere', await page.evaluate(() => window.__TC3D.api('home').saveHere()));

  if (argv.includes('--shots')) {
    fs.mkdirSync(SHOTS, { recursive: true });
    for (const [name, x, z, yaw, lvl, tod] of [['in_living', -3.5, -2.0, 3.6, 'basement', 11], ['in_kitchen', -4.6, 3.0, -2.3, 'basement', 19], ['in_master', -2.5, 4.4, 2.4, 'ground', 11], ['in_stairs', -4.4, 0.9, 1.57, 'basement', 21]]) {
      await page.evaluate(([x, z, yaw, lvl, tod]) => { const T = window.__TC3D; T.setTime(tod); T.api('home').walkTo(x, z, yaw, lvl); T.step(10); }, [x, z, yaw, lvl, tod]);
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.evaluate(() => window.__TC3D.render());
      await page.screenshot({ path: path.join(SHOTS, name + '.png') });
    }
  }

  // יציאה: ליד הדלת מבפנים F ו-E לא מוציאים; יוצאים בהליכה
  const ex = await page.evaluate(async () => {
    const T = window.__TC3D, H = T.api('home');
    H.walkTo(-5.6, 0.89, -Math.PI / 2, 'basement'); T.step(4); // מעל 1.5 מ' מהסף — הדלת דרוכה (walkdoor REARM_R)
    const pr = JSON.stringify(T.state().ui.prompt || '');
    const keys = await window.__W.keys();
    const stillIn = H.inside();
    const r = await window.__W.walkUntil(() => !H.inside()); T.step(3);
    const p = T.api('player').position(), d = H.neighbor.info().door;
    return { pr, keys, stillIn, r, inside: H.inside(), stats: H.neighbor.stats(), ctrl: T.api('player').controlEnabled(), dist: Math.hypot(p.x - d.x, p.z - d.z) };
  });
  ok('ליד הדלת מבפנים: בלי כפתור יציאה, F ו-E לא מוציאים', !/לצאת/.test(ex.pr) && ex.keys.action && ex.keys.use && ex.stillIn, JSON.stringify({ pr: ex.pr, ...ex.keys }));
  ok('יציאה בהליכה: הפנים משוחרר, השחקן בדלת עם שליטה', ex.r && !ex.inside && ex.stats.interior === 0 && ex.ctrl && ex.dist < 1.5, JSON.stringify(ex));

  if (argv.includes('--shots')) {
    for (const [name, tod, e, l] of [['ext_day', 11, [-28, 4, 4], [-8, 1.5, 0]], ['ext_gold', 18.3, [-22, 8, -22], [-4, 2, 0]], ['ext_night', 22, [-22, 8, -22], [-4, 2, 0]], ['ext_south', 15, [-8, 7, 30], [-4, 2, 0]]]) {
      await page.evaluate((tod) => window.__TC3D.setTime(tod), tod);
      await camAt(page, e, l);
      await page.evaluate(() => window.__TC3D.render());
      await page.screenshot({ path: path.join(SHOTS, name + '.png') });
    }
    console.log('צילומים: ' + SHOTS);
  }
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();

  // גיבוי
  for (const q of ['?test&nosave&nomenu&quality=low&fallback=home', '?test&nosave&nomenu&quality=low&failrun=home']) {
    const { page: p2, errors: e2 } = await open(q);
    await p2.evaluate(() => window.__TC3D.step(30));
    await p2.waitForTimeout(800);
    const r = await p2.evaluate(() => { const T = window.__TC3D; T.step(5); const H = T.api('home'); return { status: T.statuses().home, poi: H.poi(), contract: T.contract(), sleep: H.sleep(7), tod: T.state().tod }; });
    ok(`גיבוי (${q.split('&').pop()})`, r.status === 'fallback' && r.poi && r.poi.id === 'player_home' && !r.contract.home && r.sleep, JSON.stringify({ s: r.status, tod: r.tod }));
    ok(`גיבוי — בלי שגיאות (${q.split('&').pop()})`, e2.length === 0, e2.slice(0, 2).join(' | '));
    await p2.close();
  }
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e && e.message);
}
await browser.close();
server.close && server.close();
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו`);
process.exit(fail ? 1 : 0);
