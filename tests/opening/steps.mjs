#!/usr/bin/env node
// בדיקת ההדרכה בצעדים (src/ui/opening/steps.js) וכרטיסי הטיפים במסך הטעינה (src/ui/tips.js).
// ההדרכה: משחק חדש (סרט → דילוג) עם ‎&steps‎ — 7 צעדים, כל אחד נגמר במצב אמיתי (הליכה, כניסה לרכב, נסיעה, טלפון,
// מפה, יציאה מהרכב אחרי משימה 1, G — משימה 2); החץ בעולם והמסגרת על המיני־מפה; הטיפים הקצרים מוחזקים בזמן ההדרכה
// ומסומנים כנראו; "דלג על ההדרכה" משחרר אותם. הטיפים: 12 כרטיסים עם איור, מתחלפים, ובלי מקש T (הטלפון ב-3D — P).
// הצילומים — מחוץ למאגר: TC3D_SHOTS, או <tmp>/tc3d_shots/steps. שימוש: node tests/opening/steps.mjs [--no-build]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'steps'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') });

function track(page) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  return errors;
}
async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = track(page);
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  await page.waitForFunction(() => { window.__TC3D.emit('opening:query'); return window.__TC3D.events(4).some((e) => e.type === 'opening:status'); }, null, { timeout: 60000, polling: 400 });
  return { page, errors };
}
const status = (page) => page.evaluate(() => { window.__TC3D.emit('opening:query'); const e = window.__TC3D.events(20).reverse().find((x) => x.type === 'opening:status'); return e && e.payload; });
const waitSteps = (page, src, timeout = 20000) => page.waitForFunction((s0) => {
  window.__TC3D.emit('opening:query');
  const e = window.__TC3D.events(30).reverse().find((x) => x.type === 'opening:status');
  return e && e.payload.steps && new Function('s', 't', 'return ' + s0)(e.payload.steps, e.payload.tutorial);
}, src, { timeout, polling: 250 }).then(() => true, () => false);
// משחק חדש: הסרט ודילוג → משימה 1 (ברגל ליד הטרמינל)
async function newGame(page) {
  await page.evaluate(() => window.__TC3D.emit('opening:film', { slot: 'slot1' }));
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__TC3D.emit('opening:skip'));
  return waitSteps(page, 's.on && s.id === "walk" && s.card', 30000);
}
// תזוזה בצעדים קטנים (ההדרכה לא סופרת קפיצה גדולה — טלפורט)
async function stepMove(page, n, d) {
  for (let k = 0; k < n; k++) {
    await page.evaluate((dd) => { const T = window.__TC3D; const P = T.api('player'); const p = P.position(); P.teleport(p.x + dd, p.z, p.heading || 0); }, d);
    await page.waitForTimeout(260);
  }
}

try {
  // 1) כרטיסי הטיפים במסך הטעינה
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = track(page);
    await page.goto(server.url + '?test&run');
    const got = await page.waitForSelector('#loading .tc-tips .crd.on', { timeout: 30000 }).then(() => true, () => false);
    ok('טעינה: כרטיס טיפ מוצג מתחת לפס', got);
    const info = await page.evaluate(() => {
      const r = document.getElementById('loading');
      const cards = [...r.querySelectorAll('.tc-tips .crd')];
      const a = r.tips && r.tips.state();
      if (r.tips) r.tips.next();
      const b = r.tips && r.tips.state();
      return { n: cards.length, kinds: new Set(cards.map((c) => c.textContent)).size, art: cards.every((c) => c.querySelector('.art svg')), text: cards.map((c) => c.textContent).join(' '), a, b, on: r.querySelectorAll('.tc-tips .crd.on').length };
    });
    ok('טעינה: 12 כרטיסים שונים, לכל אחד איור בקוד', info.n === 12 && info.kinds === 12 && info.art, `${info.n} כרטיסים, ${info.kinds} שונים`);
    ok('טעינה: הכרטיסים מתחלפים', info.a && info.b && info.a.index !== info.b.index && info.on === 1, info.a && info.b ? `${info.a.card} → ${info.b.card}` : '');
    ok('טעינה: המקשים של 3D (P לטלפון, מקש הרכב מהקלט, בלי T)', /הטלפון — P/.test(info.text) && /לצאת מהרכב ולהיכנס — [EF]\b/.test(info.text) && !/— T\b/.test(info.text));
    await page.waitForTimeout(300);
    await shot(page, 'loading_tips');
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 90000 });
    ok('טעינה: בלי שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 2) במצב בדיקה בלי ‎&steps‎ — ההדרכה כבויה (הבדיקות האחרות לא משתנות)
  {
    const { page, errors } = await open('?test&run');
    await page.evaluate(() => window.__TC3D.emit('opening:film', { slot: 'slot1' }));
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.__TC3D.emit('opening:skip'));
    await page.waitForTimeout(3000);
    const st = await status(page);
    ok('בלי ‎&steps‎: ההדרכה בצעדים לא עולה, הטיפים כרגיל', st.steps && !st.steps.on && !(st.tutorial.held || []).length);
    ok('בלי ‎&steps‎: בלי שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 3) 7 הצעדים עד הסוף
  {
    const { page, errors } = await open('?test&run&steps');
    ok('צעד 1 (הולכים): עולה במשחק חדש', await newGame(page));
    let st = await status(page);
    ok('הכרטיס: מספר, כותרת, מקשים, 7 נקודות, דלג', await page.evaluate(() => {
      const c = document.querySelector('.tco-steps');
      return !!c && c.querySelector('.no').textContent === '1' && c.querySelectorAll('.keys .keycap').length === 5 && c.querySelectorAll('.dots i').length === 7 && !!c.querySelector('.skip');
    }));
    ok('הטיפים הקצרים שההדרכה מכסה — מוחזקים', (st.tutorial.held || []).includes('tip.walk') && st.tutorial.current !== 'tip.walk', (st.tutorial.held || []).join(','));
    ok('החץ בעולם מוצג (אל הרכב)', await waitSteps(page, 's.ptr', 4000));
    const ptr = await page.evaluate(() => { const p = document.querySelector('.tco-ptr'); const r = p.querySelector('svg').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, lab: p.querySelector('.lab').textContent }; });
    ok('החץ בתוך המסך, עם תווית ומרחק', ptr.x > 0 && ptr.x < 1280 && ptr.y > 0 && ptr.y < 720 && /מ׳/.test(ptr.lab), `${Math.round(ptr.x)},${Math.round(ptr.y)} ${ptr.lab}`);
    await shot(page, 'step1_walk');

    await stepMove(page, 5, 2.5);
    ok('צעד 1 נגמר בהליכה → צעד 2 (נכנסים)', await waitSteps(page, 's.id === "enter"'));
    ok('צעד 1: טיפ ההליכה מסומן כנראה', (await status(page)).tutorial.seen.includes('tip.walk'));
    const vid = await page.evaluate(() => {
      const T = window.__TC3D; const a = T.api('missions').active(); const t = a && a.target;
      const V = T.api('vehicles'); const p = T.api('player').position();
      return (t && V.nearest(t.x, t.z, 18)) ?? V.nearest(p.x, p.z, 80);
    });
    ok('יש רכב ליד היעד', vid != null, String(vid));
    await page.evaluate((v) => { const T = window.__TC3D; const g = T.api('vehicles').get(v); T.api('player').teleport(g.x + 3, g.z, 0); }, vid);
    await page.waitForTimeout(500);
    await shot(page, 'step2_enter');
    await page.evaluate((v) => window.__TC3D.api('player').enter(v), vid);
    ok('צעד 2 נגמר בכניסה לרכב → צעד 3 (נוסעים)', await waitSteps(page, 's.id === "drive"', 15000));

    await stepMove(page, 7, 4.5);
    ok('צעד 3 נגמר אחרי 25 מ׳ ברכב → צעד 4 (טלפון)', await waitSteps(page, 's.id === "phone"', 15000));
    await page.evaluate(() => window.__TC3D.api('ui').openPhone());
    await page.waitForTimeout(700);
    const phTxt = (await status(page)).steps.text;
    ok('צעד 4: כשהטלפון פתוח — הסבר על הטלפון', /זה הטלפון/.test(phTxt), phTxt);
    await shot(page, 'step4_phone');
    await page.evaluate(() => window.__TC3D.api('ui').closePhone());
    ok('צעד 4 נגמר בסגירת הטלפון → צעד 5 (מפה)', await waitSteps(page, 's.id === "map"'));
    ok('צעד 5: מסגרת על המיני־מפה', await waitSteps(page, 's.ring', 4000));
    await shot(page, 'step5_map');
    await page.evaluate(() => window.__TC3D.api('ui').openMap());
    await page.waitForTimeout(700);
    await page.evaluate(() => window.__TC3D.api('ui').closeMap());
    ok('צעד 5 נגמר בסגירת המפה → צעד 6 (יוצאים)', await waitSteps(page, 's.id === "exit"'));
    await page.waitForTimeout(500);
    st = await status(page);
    ok('צעד 6: מחכה לסוף הנסיעה של משימה 1 (לא מפריע לה)', /^עכשיו —/.test(st.steps.text) && st.steps.id === 'exit', st.steps.text);
    await page.evaluate(() => window.__TC3D.api('missions').complete());
    await page.waitForTimeout(800);
    st = await status(page);
    ok('צעד 6: אחרי משימה 1 — "לחץ E" (E — רכב, מאז שהוחלפו המקשים)', /לחץ E|ואז E/.test(st.steps.text), st.steps.text);
    await page.evaluate(() => window.__TC3D.api('player').exit());
    ok('צעד 6 נגמר ביציאה מהרכב → צעד 7 (G — משימה)', await waitSteps(page, 's.id === "mission"', 15000));
    await page.waitForTimeout(600);
    st = await status(page);
    const av = await page.evaluate(() => (window.__TC3D.api('missions').available() || []).map((a) => a.id));
    ok('צעד 7: משימה 2 זמינה, החץ מצביע לסמן', av.includes('m02') && st.steps.ptr, `${av.join(',')} · ${st.steps.text}`);
    await shot(page, 'step7_mission');
    await page.evaluate(() => window.__TC3D.api('missions').start('m02'));
    ok('צעד 7 נגמר בתחילת משימה → ההדרכה הושלמה', await waitSteps(page, '!s.on && s.saved && s.saved.state === "done"', 15000));
    st = await status(page);
    ok('בסוף: הטיפים שוחררו, וכל מה שההדרכה כיסתה — מסומן כנראה', !(st.tutorial.held || []).length && ['tip.walk', 'tip.enter_vehicle', 'tip.accelerate', 'tip.phone', 'tip.map', 'tip.exit_vehicle', 'tip.mission_g'].every((id) => st.tutorial.seen.includes(id)), st.tutorial.seen.join(','));
    const ev = await page.evaluate(() => window.__TC3D.events(400).filter((e) => e.type === 'opening:steps').map((e) => e.payload.id || e.payload.state));
    ok('אירועי ההדרכה לפי הסדר', ev.join(',') === 'walk,enter,drive,phone,map,exit,mission,done', ev.join(','));
    ok('בסוף: הכרטיס נעלם', await page.waitForFunction(() => !document.querySelector('.tco-steps-layer'), null, { timeout: 3000 }).then(() => true, () => false));
    ok('ההדרכה: בלי שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 4) דילוג
  {
    const { page, errors } = await open('?test&run&steps');
    await newGame(page);
    await page.click('.tco-steps .skip');
    ok('דלג: ההדרכה נסגרת ונשמרת כ"דולגה"', await waitSteps(page, '!s.on && s.saved && s.saved.state === "skipped"', 5000));
    const st = await status(page);
    ok('דלג: הטיפים הקצרים חוזרים (לא מוחזקים)', !(st.tutorial.held || []).length);
    ok('דלג: בלי שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e && e.message);
}
await browser.close();
server.close?.();
const bad = results.filter((r) => !r.pass);
console.log(`\n${results.length - bad.length}/${results.length} עברו`);
process.exit(bad.length ? 1 : 0);
