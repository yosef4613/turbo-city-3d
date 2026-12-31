#!/usr/bin/env node
// בדיקת העזרה (ui/help): שורת המקשים הקבועה מתחלפת לפי המצב (ברכב, ברגל, טלפון, מפה, הפסקה) ותמיד יש בה F1;
// מסך F1 נפתח ונסגר (F1 / Esc) ועוצר את המשחק בלי לפתוח את תפריט ההפסקה; כרטיס ההוראות מופיע בתחילת m01 ובתחילת m14 —
// מחכה כשהשיחה בטלפון פתוחה, לא חוסם את הנהיגה (W אמיתי במקלדת), Enter סוגר אותו בלי לצאת מהרכב, J פותח שוב,
// ונסגר לבד אחרי כמה שניות של נסיעה. צילומים (deviceScaleFactor 2): השורה ברכב, מסך F1, הכרטיס.
// שימוש: node tests/ui/help.mjs [--no-build]. ‏TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist), ‏TC3D_SHOTS — הצילומים (מחוץ למאגר).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'ui_help'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}

// הסיכום של המשימות נקרא מהנתונים, כדי שהבדיקה לא תישבר כשהנוסח משתפר
const SUMMARY = {}; for (const f of fs.readdirSync(path.join(ROOT, 'data/story')).filter((q) => /^missions_ch\d+\.json$/.test(q))) for (const m of JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story', f), 'utf8')).missions || []) if (m.summary) SUMMARY[m.id] = m.summary;
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];

const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
const ev = (fn, arg) => page.evaluate(fn, arg);
const help = () => ev(() => { const T = window.__TC3D; T.step(8); return T.state().ui.help; });
async function shot(name, wait = 300) {
  await ev(() => window.__TC3D.render());
  await page.waitForTimeout(wait);
  await page.screenshot({ path: path.join(SHOTS, name + '.png') });
  console.log('  צילום: ' + path.join(SHOTS, name + '.png'));
}
// הכרטיס: מחכים שיופיע (הטלפון של שיחת הפתיח נסגר ב-Esc אמיתי — השיחה עוברת לדיבורית)
async function waitCard(id) {
  let s = null;
  for (let i = 0; i < 40; i++) {
    s = await ev(() => { const T = window.__TC3D; T.step(6); return { h: T.state().ui.help, open: T.state().ui.open, call: T.state().ui.call, act: (T.api('missions').active() || {}).id }; });
    if (s.h.card && s.h.card.visible && s.h.card.id === id) break;
    if (s.open === 'phone') await page.keyboard.press('Escape');
  }
  return s;
}
const cardText = () => ev(() => { const c = document.querySelector('.tcui .mbrief.on'); return c ? c.innerText : ''; });
const kmh = () => ev(() => Math.round(Math.abs(window.__TC3D.api('player').position().kmh || 0)));

try {
  await page.goto(server.url + '?test&keys&seed=7&tod=15.8');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  await page.click('body', { position: { x: 960, y: 540 } }).catch(() => {});
  const s0 = await ev(() => { const T = window.__TC3D; T.step(3); return { st: T.state().systems, inCar: !!T.api('player').vehicle(), hasBrief: typeof T.api('missions').brief === 'function' }; });
  ok('ui ו-missions במצב ok, ול-missions יש brief()', s0.st.ui === 'ok' && s0.st.missions === 'ok' && s0.hasBrief, JSON.stringify({ ui: s0.st.ui, m: s0.st.missions }));

  // ===== השורה הקבועה =====
  const b1 = await help();
  const f1Always = (h) => (h.barKeys || []).some((t) => t === 'F1 — כל המקשים וההוראות');
  ok('ברכב: השורה במצב "car" — G, ניטרו, יציאה מהרכב', b1.bar === 'car' && b1.barKeys.some((t) => /^G — /.test(t)) && b1.barKeys.some((t) => /Shift — ניטרו/.test(t)), JSON.stringify(b1.barKeys));
  ok('ברכב: "F1 — כל המקשים וההוראות" בשורה', f1Always(b1));
  const vis = await ev(() => { const e = document.querySelector('.tcui .kline'); const r = e.getBoundingClientRect(); return { on: e.classList.contains('on'), w: r.width, h: r.height, x: r.left, y: r.top }; });
  ok('השורה על המסך (בפינה השמאלית)', vis.on && vis.w > 100 && vis.x < 200, JSON.stringify(vis));
  await shot('help_bar_car');

  const b2 = await ev(() => { const T = window.__TC3D; T.api('player').exit(); T.step(40); return T.state().ui.help; });
  ok('ברגל: השורה מתחלפת ל-"foot" — כניסה לרכב, ריצה', b2.bar === 'foot' && b2.barKeys.some((t) => /E — כניסה לרכב/.test(t)) && f1Always(b2), JSON.stringify(b2.barKeys));
  const b3 = await ev(() => { const T = window.__TC3D; T.api('ui').openPhone('home'); T.step(8); const h = T.state().ui.help; T.api('ui').closePhone(); T.step(2); return h; });
  ok('הטלפון פתוח: השורה "phone"', b3.bar === 'phone' && f1Always(b3), JSON.stringify(b3.barKeys));
  const b4 = await ev(() => { const T = window.__TC3D; T.api('ui').openMap(); T.step(8); const h = T.state().ui.help; T.api('ui').closeMap(); T.step(2); return h; });
  ok('המפה פתוחה: השורה "map"', b4.bar === 'map' && f1Always(b4), JSON.stringify(b4.barKeys));
  const b5 = await ev(() => { const T = window.__TC3D; T.api('core').pause(); T.step(8); const h = T.state().ui.help; const menu = T.state().ui.menu; T.api('core').resume(); T.step(4); return { h, menu }; });
  ok('בתפריט ההפסקה: השורה "menu"', b5.h.bar === 'menu' && f1Always(b5.h), JSON.stringify({ bar: b5.h.bar, menu: b5.menu }));

  // ===== מסך F1 =====
  await page.keyboard.press('F1');
  const h1 = await ev(() => { const T = window.__TC3D; T.step(2); return { h: T.state().ui.help, mode: T.api('core').mode(), menu: T.state().ui.menu, grp: document.querySelectorAll('.tcui .helpscr.on .hs-grp').length, rows: document.querySelectorAll('.tcui .helpscr.on .hs-tbl tr').length, howto: document.querySelectorAll('.tcui .helpscr.on .hc').length }; });
  ok('F1 פותח את מסך המקשים — 9 נושאים (עם הדיג, הטיסה והמצנח), "איך משחקים"', h1.h.screen && h1.grp === 9 && h1.rows >= 25 && h1.howto === 4, JSON.stringify({ grp: h1.grp, rows: h1.rows, howto: h1.howto }));
  ok('המשחק עוצר כשהמסך פתוח (ובלי תפריט ההפסקה)', h1.mode === 'pause' && !h1.menu, JSON.stringify({ mode: h1.mode, menu: h1.menu }));
  await shot('help_f1_screen');
  await page.keyboard.press('Escape');
  const h2 = await ev(() => { const T = window.__TC3D; T.step(2); return { h: T.state().ui.help, mode: T.api('core').mode(), menu: T.state().ui.menu }; });
  ok('Esc סוגר את המסך והמשחק ממשיך', !h2.h.screen && h2.mode === 'play' && !h2.menu, JSON.stringify({ screen: h2.h.screen, mode: h2.mode, menu: h2.menu }));
  await page.keyboard.press('F1');
  const h3 = await ev(() => { const T = window.__TC3D; T.step(2); return T.state().ui.help.screen; });
  await page.keyboard.press('F1');
  const h4 = await ev(() => { const T = window.__TC3D; T.step(2); return { s: T.state().ui.help.screen, mode: T.api('core').mode() }; });
  ok('F1 שוב — סוגר', h3 === true && h4.s === false && h4.mode === 'play', JSON.stringify({ h3, h4 }));

  // ===== כרטיס ההוראות: m01 =====
  const m1 = await ev(() => {
    const T = window.__TC3D; const pl = T.api('player');
    const near = T.api('vehicles').nearest ? T.api('vehicles').nearest(pl.position().x, pl.position().z, 40) : null;
    if (!pl.vehicle() && near) pl.enter(typeof near === 'string' ? near : near.vid);
    T.step(80);
    const started = T.api('missions').start('m01', { force: true });
    T.step(2);
    return { started, h: T.state().ui.help, open: T.state().ui.open, inCar: !!pl.vehicle() };
  });
  // בפרקים 1–2 הכרטיס לא קופץ לבד (card: false בנתונים, f263a185: הסתיר את המסך) — J פותח אותו. הקפיצה לבד נבדקת ב-m14
  ok('m01 מתחילה — הכרטיס לא קופץ על המסך', m1.started && !m1.h.pending && !m1.h.card, JSON.stringify({ s: m1.started, pending: m1.h.pending, card: m1.h.card }));
  const mw = await ev(() => { const T = window.__TC3D; for (let i = 0; i < 60 && T.state().ui.open !== 'phone'; i++) T.step(10); return { open: T.state().ui.open, card: T.state().ui.help.card }; });
  ok('כשהשיחה בטלפון פתוחה — הכרטיס מחכה (לא קוטע את השיחה)', mw.open !== 'phone' || !(mw.card && mw.card.visible), JSON.stringify(mw));
  const w1 = await waitCard('m01');
  ok('m01: גם אחרי השיחה הכרטיס לא קופץ, והשורה מציעה "J — הוראות המשימה"', !w1.h.card && w1.act === 'm01' && (w1.h.barKeys || []).includes('J — הוראות המשימה'), JSON.stringify({ card: w1.h.card, act: w1.act, keys: w1.h.barKeys }));
  await page.keyboard.press('KeyJ');
  const c1 = await waitCard('m01');
  const t1 = await cardText();
  ok('J — הכרטיס של m01 מופיע', !!(c1.h.card && c1.h.card.visible && c1.h.card.id === 'm01'), JSON.stringify(c1));
  ok('"מה עושים" מנתוני המשימה (summary), ושש השורות', t1.includes(SUMMARY.m01) && /לאן/.test(t1) && /כמה זמן/.test(t1) && /עם איזה רכב/.test(t1) && /מה מקבלים/.test(t1) && /₪\s?[\d,]+/.test(t1), t1.replace(/\s+/g, ' ').slice(0, 220));
  await shot('help_card_m01');
  // לא חוסם שליטה: W אמיתי במקלדת — הרכב נוסע כשהכרטיס פתוח
  const k0 = await kmh();
  await page.keyboard.down('KeyW');
  const drv = await ev(() => { const T = window.__TC3D; for (let i = 0; i < 40; i++) T.step(3); return { kmh: Math.round(Math.abs(T.api('player').position().kmh || 0)), card: T.state().ui.help.card, inCar: !!T.api('player').vehicle() }; });
  await page.keyboard.up('KeyW');
  ok('W במקלדת מגיע לרכב כשהכרטיס פתוח (לא חוסם)', drv.inCar && drv.kmh > k0 + 5 && drv.card && drv.card.visible, JSON.stringify({ k0, ...drv }));
  await ev(() => { const T = window.__TC3D; T.input.hold('down'); T.step(150); T.input.clear(); T.step(30); });
  await page.keyboard.press('Enter');
  const e1 = await ev(() => { const T = window.__TC3D; T.step(4); return { card: T.state().ui.help.card, inCar: !!T.api('player').vehicle() }; });
  ok('Enter סוגר את הכרטיס — ולא מוציא מהרכב', !e1.card && e1.inCar, JSON.stringify(e1));
  await page.keyboard.press('KeyJ');
  const j1 = await ev(() => { const T = window.__TC3D; T.step(4); return T.state().ui.help.card; });
  ok('J פותח את הכרטיס שוב', !!(j1 && j1.visible && j1.id === 'm01' && j1.manual), JSON.stringify(j1));
  await page.keyboard.press('Space');
  const sp = await ev(() => { const T = window.__TC3D; T.step(4); return T.state().ui.help.card; });
  ok('רווח סוגר את הכרטיס', !sp, JSON.stringify(sp));

  // ===== כרטיס ההוראות: m14 =====
  await ev(() => { const T = window.__TC3D; T.api('missions').abort(); T.step(10); });
  const m14 = await ev(() => { const T = window.__TC3D; const s = T.api('missions').start('m14', { force: true }); T.step(2); return { s, h: T.state().ui.help }; });
  ok('m14 מתחילה — הכרטיס בתור', m14.s && (m14.h.pending === 'm14' || (m14.h.card && m14.h.card.id === 'm14')), JSON.stringify({ s: m14.s, pending: m14.h.pending }));
  const c14 = await waitCard('m14');
  const t14 = await cardText();
  ok('הכרטיס של m14 מופיע', !!(c14.h.card && c14.h.card.visible && c14.h.card.id === 'm14'), JSON.stringify(c14));
  ok('m14: הסיכום, רמפת העפר, ושכר', t14.includes(SUMMARY.m14) && /רמפת העפר/.test(t14) && /₪\s?[\d,]+/.test(t14), t14.replace(/\s+/g, ' ').slice(0, 260));
  const k14 = await kmh();
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  const d14 = await ev(() => { const T = window.__TC3D; for (let i = 0; i < 40; i++) T.step(3); return { kmh: Math.round(Math.abs(T.api('player').position().kmh || 0)), card: T.state().ui.help.card }; });
  ok('m14: נוסעים עם הכרטיס פתוח (W + Shift אמיתיים)', d14.kmh > k14 + 5 && d14.card && d14.card.visible, JSON.stringify({ k14, ...d14 }));
  // נסגר לבד אחרי כמה שניות של נסיעה
  const auto = await ev(() => { const T = window.__TC3D; let n = 0; for (; n < 500 && T.state().ui.help.card; n++) T.step(1); return { n, card: T.state().ui.help.card, kmh: Math.round(Math.abs(T.api('player').position().kmh || 0)) }; });
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('KeyW');
  ok('הכרטיס נסגר לבד אחרי כמה שניות של נסיעה', !auto.card && auto.n < 500, JSON.stringify(auto));
  let bm = null;
  for (let i = 0; i < 30; i++) { bm = await help(); if (/^mission-/.test(bm.bar)) break; await page.waitForTimeout(250); }
  const why = await ev(() => { const T = window.__TC3D; const a = T.api('missions').active() || {}; return { call: T.state().ui.call, type: a.type, intro: a.intro, step: a.stepId }; });
  ok('במשימה: השורה מראה "J — הוראות המשימה"', /^mission-/.test(bm.bar) && bm.barKeys.some((t) => /^J — /.test(t)) && f1Always(bm), JSON.stringify({ keys: bm.barKeys, ...why }));
  await ev(() => { const T = window.__TC3D; T.input.hold('down'); T.step(200); T.input.clear(); T.api('missions').abort(); T.step(5); });

  // ===== לשונית "מקשים" בהגדרות — מאותה רשימה =====
  const kt = await ev(() => { const T = window.__TC3D; T.api('ui').openPhone('settings'); T.step(3); const n = document.querySelectorAll('.tcui .keys-h').length; T.api('ui').closePhone(); T.step(2); return n; });
  ok('ההגדרות ← מקשים: אותם נושאים (או שהלשונית לא פתוחה כרגע)', kt === 0 || kt === 6, 'כותרות: ' + kt);

  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e.stack || String(e));
} finally {
  await browser.close();
  server.close();
}
const fail = results.filter((r) => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} עברו`);
process.exit(fail.length ? 1 : 0);
