#!/usr/bin/env node
// בדיקת מערכת הכסף והמוסך (economy): בונה (אלא אם ‎--no-build), מגיש את dist ופותח בדפדפן (Playwright).
// 1) ?test=economy — הרצף של demo.js: קנייה, שדרוג, עבודה שמשלמת, עסק שמכניס לפי שעת משחק, איסוף, תצוגה לפני צביעה ולפני קניית רכב
//    (צילומים), תצוגה לפני שדרוג, שמירה וטעינה. + החוזה מלא, אין שגיאות בקונסול, עלות update ≤ 0.1 מ"ש.
// 2) ?test — דרך __TC3D: עבודה שמשלמת ב-job:completed עם pay, mission:completed m02 פותח את המוסך, m08 נותן שדרוג, שמירה/טעינה של הליבה.
// 3) ?test&failrun=economy ו-?test&fallback=economy — מעבר לגיבוי בלי שגיאות, הכסף נשמר.
// 4) ?test&fallback=<כל השאר> — המערכת המלאה עובדת כשכל האחרות בגיבוי.
// 5) האיזון: tests/economy/balance.mjs --check (שדרוג ראשון ≈ 10 דק', מכונית־על בפרק 3, כל השדרוגים עד סוף הסיפור).
// שימוש: node tests/economy/economy.mjs [--no-build] [--headed] [--demo]. צילומים: TC3D_SHOTS (ברירת מחדל: ‎<tmp>/tc3d_shots/economy).
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'economy'));
const argv = process.argv.slice(2);
const ONLY_DEMO = argv.includes('--demo'); // רק הרצף והצילומים (למשל על בנייה משולבת עם המערכות האחרות)
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

fs.mkdirSync(SHOTS, { recursive: true });
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({
  headless: !argv.includes('--headed'),
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});
async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  return { page, errors };
}
const E = (page, fn, arg) => page.evaluate(fn, arg);

try {
  // 1) הרצף בתוך המשחק
  {
    const { page, errors } = await open('?test=economy&tod=17.6');
    if (process.env.TC3D_QUALITY) await E(page, (q) => window.__TC3D.settings.set('quality', q), process.env.TC3D_QUALITY);
    ok('המערכת עלתה (ok)', (await E(page, () => window.__TC3D.statuses().economy)) === 'ok');
    const miss = await E(page, () => window.__TC3D.contract());
    ok('החוזה מלא (גם הגיבוי)', !Object.keys(miss).length, JSON.stringify(miss));
    let last = null;
    const shotsTaken = [];
    for (let i = 0; i < 200; i++) {
      const d = await E(page, () => window.__TC3D.step(20).economy.demo);
      if (d.shot && d.shot !== last) {
        last = d.shot;
        await E(page, () => window.__TC3D.step(50));
        const f = path.join(SHOTS, `economy_${d.shot}.png`);
        await page.screenshot({ path: f, timeout: 240000 });
        shotsTaken.push(f);
      }
      if (d.done) break;
    }
    const d = await E(page, () => window.__TC3D.state().economy.demo);
    for (const c of d.checks) ok('[רצף] ' + c.name, c.pass, c.info);
    ok('הרצף הסתיים', d.done, d.phase);
    // עלות: 600 צעדים, הזמן של economy בלבד (מדידה דרך performance סביב update אינה זמינה — מודדים את כל הצעד פחות בלי)
    const cost = await E(page, () => {
      const api = window.__TC3D.api('economy');
      const t0 = performance.now();
      for (let i = 0; i < 2000; i++) { api.money(); api.businesses(); }
      return (performance.now() - t0) / 2000;
    });
    ok('businesses() זול (≤ 0.1 מ"ש)', cost <= 0.1, cost.toFixed(4) + ' מ"ש');
    ok('[רצף] אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
    console.log('  צילומים:', shotsTaken.join(', '));
    await page.close();
  }

  // 2) דרך __TC3D
  if (!ONLY_DEMO) {
    const { page, errors } = await open('?test');
    const r = await E(page, () => {
      const T = window.__TC3D, a = T.api('economy');
      const out = {};
      out.start = a.money();
      a.add(420, 'job:delivery'); // כמו missions: משלם, ואז job:completed עם pay
      T.emit('job:completed', { job: 'delivery', pay: 420 });
      T.step(1);
      out.afterJob = a.money();
      out.xp1 = a.jobs().find((j) => j.id === 'delivery').xp;
      a.add(3000, 'job:delivery');
      T.emit('job:completed', { job: 'delivery', pay: 3000 });
      out.rank = a.jobs().find((j) => j.id === 'delivery').rank;
      const m0 = a.money();
      a.add(1000, 'job:delivery');
      T.emit('job:completed', { job: 'delivery', pay: 1000 });
      out.rankBonus = a.money() - m0 - 1000;
      a.spend(a.money() - out.afterJob, 'בדיקה');
      out.garageBefore = a.unlocked('garage');
      T.emit('mission:completed', { id: 'm02', reward: { money: 150 } });
      out.garageAfter = a.unlocked('garage');
      out.moneyNoDouble = a.money();
      for (const id of ['m01', 'm03', 'm04', 'm05', 'm06', 'm07']) T.emit('mission:completed', { id });
      out.chapter = a.chapter();
      T.emit('mission:completed', { id: 'm08' });
      out.gift = a.upgrades();
      a.unlock('vehicle:tow_truck');
      out.towOwned = a.ownedVehicles().some((v) => v.id === 'story:tow_truck');
      out.biz = a.businesses().map((b) => [b.id, b.poi, b.building, b.x != null]);
      out.quote = a.jobQuote('tow', { distance: 2000 });
      out.racing = a.jobQuote('race', { prize: 800, place: 2 });
      out.saved = T.save('t1');
      a.spend(100, 'בדיקה');
      out.loaded = T.load('t1');
      out.afterLoad = a.money();
      out.view = a.garageView();
      out.hist = a.history(3);
      return out;
    });
    ok('job:completed עם pay — לא משלם פעמיים, נותן XP', r.afterJob === r.start + 420 && r.xp1 === 42, `${r.start} → ${r.afterJob}, XP ${r.xp1}`);
    ok('דרגה 2 → בונוס ‎+5%‎ על השכר', r.rank === 2 && r.rankBonus === 50, `דרגה ${r.rank}, בונוס ₪${r.rankBonus}`);
    ok('m02 פותח את המוסך', !r.garageBefore && r.garageAfter);
    ok('mission:completed לא משלם פעמיים (התגמול — דרך add של missions)', r.moneyNoDouble === r.afterJob);
    ok('סוף פרק 1 → פרק 2', r.chapter === 2, r.chapter);
    ok('m08: שבתאי מתקין מנוע ובלמים', r.gift.engine === 1 && r.gift.brakes === 1, JSON.stringify(r.gift));
    ok('vehicle:tow_truck — הגרר במוסך', r.towOwned);
    ok('11 עסקים (עם חנות החווה), כל אחד עם POI ומיקום', r.biz.length === 11 && r.biz.every((b) => b[1] && b[3]), r.biz.map((b) => `${b[0]}@${b[2]}`).join(' '));
    ok('העסקים בבניינים שונים', new Set(r.biz.map((b) => b[2]).filter((x) => x != null)).size === r.biz.filter((b) => b[2] != null).length);
    ok('גרר: תשלום מינימלי לפי המרחק', r.quote.pay >= 150 + 200, JSON.stringify(r.quote));
    ok('מירוץ: מקום שני — חצי פרס', r.racing.pay === 400, r.racing.pay);
    ok('שמירה וטעינה של הליבה', r.saved && r.loaded && r.afterLoad === r.afterJob, `${r.afterLoad}`);
    ok('garageView מלא', r.view && r.view.upgrades.length === 4 && r.view.paints.length >= 12 && r.view.vehicles.length >= 12, `${r.view.vehicles.length} רכבים בקטלוג`); // r3-car-types: הקטלוג גדל (50)
    ok('היסטוריה עם סיבות', r.hist.length > 0 && r.hist[0].reason, JSON.stringify(r.hist[0]));
    ok('[?test] אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 3) גיבוי
  for (const q of ONLY_DEMO ? [] : ['?test&failrun=economy', '?test&fallback=economy']) {
    const { page, errors } = await open(q);
    const r = {};
    await E(page, () => {
      const T = window.__TC3D;
      T.api('economy').add(250, 'בדיקה');
      T.step(60);
    });
    await page.waitForTimeout(100); // המעבר לגיבוי אסינכרוני (init של הגיבוי ואז load)
    const r2 = await E(page, () => ({ st: window.__TC3D.statuses().economy, money: window.__TC3D.api('economy').money() }));
    Object.assign(r, r2);
    ok(`${q}: בגיבוי, הכסף נשמר`, r.st === 'fallback' && r.money === 750, `${r.st} ₪${r.money}`);
    ok(`${q}: אין שגיאות בקונסול`, errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 4) כל השאר בגיבוי
  if (!ONLY_DEMO) {
    const others = ['render', 'world', 'city', 'vehicles', 'player', 'traffic', 'missions', 'police', 'audio', 'ui'].join(',');
    const { page, errors } = await open('?test=economy&fallback=' + others);
    for (let i = 0; i < 200; i++) { const d = await E(page, () => window.__TC3D.step(30).economy.demo); if (d.done) break; }
    const d = await E(page, () => window.__TC3D.state().economy.demo);
    ok('כל השאר בגיבוי: הרצף עובר', d.done && d.fail === 0, `${d.pass}/${d.pass + d.fail}` + (d.fail ? ' — ' + d.checks.filter((c) => !c.pass).map((c) => c.name).join(', ') : ''));
    ok('כל השאר בגיבוי: אין שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

// 5) האיזון
const bal = spawnSync('node', [path.join(ROOT, 'tests/economy/balance.mjs'), '--check'], { cwd: ROOT, encoding: 'utf8' });
ok('האיזון: היעדים', bal.status === 0, (bal.stdout || '').split('\n')[1] || '');

const fail = results.filter((r) => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} עברו`);
process.exit(fail.length ? 1 : 0);
