#!/usr/bin/env node
// הטרמינל — שלב 2: החיבור לעבודת המונית. כשטיסה נחתה לאחרונה (city.terminal().recentArrival), נסיעת מונית יכולה להתחיל בתחנת
// המוניות של הטרמינל: הנוסע יוצא מדלתות "יציאה · מוניות" של אולם הנחיתות, הולך לתחנה, ועולה למונית שעוצרת לידו.
// שימוש: node tests/airport/terminal_taxi.mjs [--no-build]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test=missions&nosave&nomenu&quality=low');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), EC = T.api('economy'), N = T.api('npc');
    const tm = T.api('city').terminal();
    const out = {};
    const until = (fn, max = 3000, chunk = 5) => { let n = 0; while (!fn() && n < max) { T.step(chunk); n += chunk; } return fn(); };
    T.api('traffic').setDensity(0); const PO = T.api('police'); if (PO && PO.setEnabled) PO.setEnabled(false);
    // שעה שבה יש טיסה שנחתה לאחרונה
    for (let h = 12; h < 20 && !tm.recentArrival(); h += 0.25) { T.setTime(h); T.step(2); }
    // הלוח מראה רק נחיתות אמיתיות: בפתיחה עוד לא נחת אף אחד, ומחכים לנחיתה הראשונה (עד 5 דקות משחק, כמו שחקן)
    until(() => tm.recentArrival(), 18000, 60);
    out.flight = tm.recentArrival();
    out.waited = Math.round(T.state().t);
    const st = tm.taxiStand();
    out.stand = st;
    // ברכב ליד הטרמינל
    if (P.vehicle()) { P.exit(); T.step(40); }
    const vid = V.spawn('sedan', { x: st.x + 40, z: st.z - 8, heading: -Math.PI / 2 }, { driver: 'none' });
    P.teleport(st.x + 41, st.z - 8, 0); T.step(1); P.enter(vid); T.step(60);
    EC.unlock('jobs:taxi');
    // הנסיעה מהשדה נבחרת בהסתברות — מנסים עד שהיא יוצאת
    for (let k = 0; k < 30; k++) {
      if (M.active()) { M.abort(); T.step(5); }
      if (!M.startJob('taxi')) continue;
      until(() => !M.active() || !M.active().intro, 2000, 10);
      const px = N.get('taxi_pax');
      if (px && Math.hypot(px.x - st.door.x, px.z - st.door.z) < 3) { out.tries = k + 1; break; }
    }
    const p0 = N.get('taxi_pax');
    out.atDoor = p0 ? Math.round(Math.hypot(p0.x - st.door.x, p0.z - st.door.z) * 10) / 10 : null;
    out.objective = M.active() ? M.active().objective : null;
    T.step(60 * 4);
    const p1 = N.get('taxi_pax');
    out.walking = p1 ? { state: p1.state, d: Math.round(Math.hypot(p1.x - st.x, p1.z - st.z) * 10) / 10 } : null;
    T.step(60 * 34);   // מהדלתות לסככה כ-38 מ' (‎1.25 מ'/ש')
    const p2 = N.get('taxi_pax');
    out.atStand = p2 ? { state: p2.state, d: Math.round(Math.hypot(p2.x - st.x, p2.z - st.z) * 10) / 10 } : null;
    // עוצרים ליד התחנה
    V.teleport(P.vehicle(), { x: st.road.x + 2, z: st.road.z, heading: st.road.heading }); T.input.clear(); T.step(30);   // בנתיב המוניות מול הסככה
    out.board = until(() => M.active() && (M.active().phase === 'board' || M.active().phase === 'drop'), 600, 5);
    out.drop = until(() => M.active() && M.active().phase === 'drop', 900, 5);
    out.phase = M.active() && M.active().phase;
    return out;
  });
  ok('יש טיסה שנחתה לאחרונה (לוח הנחיתות של הטרמינל)', !!r.flight, JSON.stringify(r.flight) + ' · אחרי ' + r.waited + ' שנ׳');
  ok('נסיעה מהשדה: הנוסע יוצא מדלתות אולם הנחיתות', r.atDoor != null && r.atDoor < 3, `${r.tries} ניסיונות · ${r.atDoor} מ' מהדלת · ${r.objective}`);
  ok('הנוסע הולך מהדלתות אל תחנת המוניות', r.walking && r.walking.state === 'walk', JSON.stringify(r.walking));
  ok('הנוסע מחכה בתחנה', r.atStand && r.atStand.d < 1.5, JSON.stringify(r.atStand));
  ok('עוצרים ליד התחנה — הנוסע עולה והנסיעה מתחילה', r.drop, `${r.phase}`);
  // הדלת לתחנת המוניות באולם הנחיתות (מכונה 55: קו הסף היה מאחורי הקיר): הולכים אליה מבפנים — ויוצאים
  const w = await page.evaluate(async () => {
    const T = window.__TC3D, tm = T.api('city').terminal(), P = T.api('player'); T.input.clear();
    if (P.mode() === 'drive') { P.exit(); T.step(90); }
    const s = tm.sills().find((q) => q.id === 'terminal-taxi'), st = tm.taxiStand();
    const d = tm.door(); P.teleport(d.x, d.z, Math.PI); T.step(5); await tm.enter(); T.step(20); const inside = tm.state();
    tm.walkTo(s.inside.at[0], 9, 0, 0, 1); T.step(3); T.input.hold('up'); let n = 0;
    for (; n < 420 && tm.state() !== 'out'; n += 3) { T.step(3); if (n % 30 === 0) await new Promise((r) => setTimeout(r, 0)); }
    T.input.clear(); T.step(10); const p = P.position();
    return { inside, state: tm.state(), n, d: +Math.hypot(p.x - st.door.x, p.z - st.door.z).toFixed(1), ctl: P.controlEnabled() };
  });
  ok('מאולם הנחיתות הולכים אל דלת המוניות — ויוצאים, ליד התחנה', w.inside === 'in' && w.state === 'out' && w.d < 6 && w.ctl, JSON.stringify(w));
  const errs = errors.filter((e) => !/GL Driver|GPU stall|ReadPixels/.test(e));
  const sys = await page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k]) => k));
  ok('אין שגיאות', !errs.length && !sys.length, errs.slice(0, 3).join(' | ') + ' ' + sys.join(','));
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e && e.stack);
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((x) => !x.pass);
console.log(`\n${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);
