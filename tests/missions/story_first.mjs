#!/usr/bin/env node
// מקש G כשעומדים על סמן של עבודה והסיפור מחכה: הסיפור קודם, העבודה ב-G שוב (או מהטלפון), ומה שכתוב על המסך הוא מה ש-G עושה.
// המקום: סמן הגרירה ליד המוסך; הסיפור: m07 (שיחה משמואל) אחרי m06, ו-m06 עצמה (סמן באותו מקום).
//   node tests/missions/story_first.mjs   (dist בנוי, או TC3D_DIST)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + q);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8') });
  await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
    // שמירה שבה בדיוק המשימות האלה גמורות
    window.at = (done) => {
      if (M.active()) M.abort();
      T.save('x'); const P0 = JSON.parse; let used = false;
      JSON.parse = (t, ...a) => { const v = P0(t, ...a); if (!used) { used = true; const { guard, active, ...m } = v.systems.missions; v.systems.missions = { ...m, done, resume: {}, readyIn: {} }; } return v; };
      T.load('x'); JSON.parse = P0; T.step(2);
      if (P.vehicle()) { P.exit(); T.step(30); }
      const j = M.available().find((x) => x.id === 'job:tow') || { x: 1414, z: 2185.4 };
      P.teleport(j.x, j.z, 0); T.step(10);
    };
    window.G = () => { T.input.tap('mission'); T.step(6); return M.active() && M.active().id; };
    window.see = () => ({ on: M.active() && M.active().id, obj: T.state().ui.objective, n: M.storyNext() && [M.storyNext().id, M.storyNext().state] });
    window.until = (f, max) => { let n = 0; while (!f() && n < max) { T.step(10); n += 10; } return Math.round(n / 60); };
    window.line = () => (M.storyNext() || {}).text || '';
  });
  return page;
}
const D6 = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'h1'];
try {
  // כל מקרה בדף חדש — בלי טלפון פתוח או שורות שנשארו מהמקרה הקודם
  const r = {};
  const run = async (fn) => { const page = await open('?test=missions&flow&nosave&nomenu&quality=low'); Object.assign(r, await page.evaluate(fn, D6)); await page.close(); };
  await run(async (D6) => { // עוד רגע ממשיכים · באמצע עבודה · סיום רגיל של הגרירה, ואחריה הסיפור
    const T = window.__TC3D, M = T.api('missions'), o = {};
    window.at(D6); T.step(200); o.soon0 = window.see(); o.soonG1 = window.G(); o.soonTxt = window.see().obj; T.step(50); o.soonG2 = window.G();
    T.step(60 * 60); o.mid = window.see();
    const s = await window.__solveMission('job:tow', { noStart: true }); o.tow = { ok: s.ok, why: s.why, forced: s.forced, done: !M.active() };
    o.afterWait = window.until(() => M.storyNext() && M.storyNext().state === 'ready', 3600); o.afterG = window.G();
    return o;
  });
  await run((D6) => { const o = {}; window.at(D6); o.ringWait = window.until(() => /על הקו/.test(window.line()), 2400); o.ringLine = window.line(); o.ring = window.see(); o.ringG = window.G(); return o; });
  await run((D6) => { // לא נענתה, ו-G שוב
    const T = window.__TC3D, o = {}; window.at(D6); window.until(() => /שלא נענתה/.test(window.line()), 3600); o.missLine = window.line(); T.step(30); o.miss = window.see(); o.missG = window.G(); T.step(50); o.missG2 = window.G(); T.step(200); window.G(); T.step(20); window.G(); o.cancelled = window.see().on; T.step(200); o.backG = window.G(); return o;
  });
  await run((D6) => { const T = window.__TC3D, M = T.api('missions'), o = {}; window.at(D6); T.step(60 * 30); o.lateG = window.G(); T.step(300); window.G(); o.late = M.active() && M.active().id; return o; });
  ok('עוד רגע ממשיכים: G ראשון רק מודיע', !r.soonG1 && r.soonTxt === 'הסיפור ממשיך עוד רגע · G שוב — גרירה', JSON.stringify([r.soon0, r.soonG1, r.soonTxt]));
  ok('… ו-G שוב מתחיל את העבודה', r.soonG2 === 'job:tow', String(r.soonG2));
  ok('באמצע עבודה: הסיפור לא קוטע ומחכה', r.mid.on === 'job:tow', JSON.stringify(r.mid));
  ok('הגרירה נגמרת כרגיל', r.tow.ok && r.tow.done && !r.tow.forced.length, JSON.stringify(r.tow));
  ok('… ואחריה הסיפור מתחיל ב-G', r.afterG === 'm07', `${r.afterWait} שנ׳ · ${r.afterG}`);
  ok('השיחה מצלצלת: G עונה', r.ringG === 'm07' && /על הקו/.test(r.ringLine), `${r.ringWait} שנ׳ · ${JSON.stringify(r.ring)}`);
  ok('שיחה שלא נענתה: ההנחיה אומרת סיפור, ו-G מתחיל אותו', r.missG === 'm07' && /שלא נענתה/.test(r.missLine) && /ממשיכים את הסיפור/.test(JSON.stringify(r.miss.obj)), JSON.stringify(r.miss));
  ok('… ו-G שוב תוך 4 שנ׳ עובר לעבודה', r.missG2 === 'job:tow', String(r.missG2));
  ok('G מאוחר יותר לא עוצר את הסיפור', r.lateG === 'm07' && r.late === 'm07', `${r.lateG} → ${r.late}`);
  ok('… ביטלו את העבודה, ו-G באותו סמן חוזר לסיפור', r.cancelled !== 'job:tow' && r.backG === 'm07', JSON.stringify([r.cancelled, r.backG]));
  await run((D6) => { const T = window.__TC3D, o = {}; window.at(D6); window.until(() => /שלא נענתה/.test(window.line()), 3600); T.step(30); for (let i = 0; i < 9; i++) { window.G(); T.step(8); } o.mash = window.see().on; return o; });
  ok('G הרבה פעמים מהר: נשארים בסיפור', r.mash === 'm07', String(r.mash));
  const page = await open('?test=missions&nosave&nomenu&quality=low');
  const q = await page.evaluate(() => { window.at(['m01', 'm02', 'm03', 'm04', 'm05', 'h1']); window.__TC3D.step(60 * 8); const s = window.see(); return { s, g: window.G() }; });
  ok('סמן של הסיפור באותו מקום: G מתחיל את הסיפור', q.g === 'm06', JSON.stringify(q));
  ok('אין שגיאות', !errors.length, errors.slice(0, 2).join(' | '));
} finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} נכשלו` : 'הכול עבר');
process.exit(bad ? 1 : 0);
