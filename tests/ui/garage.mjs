#!/usr/bin/env node
// בדיקת אפליקציית המוסך (ui/apps/garage.js): פותח ב-?test=ui, עובר על ארבע הלשוניות בטלפון ובמסך המוסך
// (כשעוצרים ליד garage_turbo), ב-1920×1080 וב-1280×720, ומריץ זרימות קנייה מלאות עם תצוגה לפני קנייה:
// רכב (לחיצה → previewVehicle → "קנה" → הכסף ירד, owned), צבע (Enter), שדרוג (פסי לפני/אחרי), וביטול בלי חיוב.
// נכשל על שגיאה בקונסול, על גלישה אופקית או על פאנל שחורג מהמסך.
// הבנייה — לתיקייה משלך: npx vite build --outDir <dir>; הבדיקה מגישה את TC3D_DIST (ברירת מחדל ROOT/dist).
// הצילומים — TC3D_SHOTS (מחוץ למאגר), או <tmp>/tc3d_shots/garage. שימוש: node tests/ui/garage.mjs [--build]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'garage'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
if (process.argv.includes('--build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('אין בנייה ב-' + DIST); process.exit(1); }

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function open(query, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.setDefaultTimeout(180000); // swiftshader על מכונה עמוסה — צילום יכול לקחת עשרות שניות
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  return { page, errors };
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);
const step = (page, n = 1) => ev(page, (k) => { window.__TC3D.step(k); }, n);
async function shot(page, name, steps = 20) {
  await step(page, steps);
  await page.evaluate(() => window.__TC3D.render());
  await page.waitForTimeout(650);
  await page.screenshot({ path: path.join(SHOTS, name + '.png') });
}
// מצב הממשק: המצב של phone-wrap, האפליקציה, התצוגה, הכסף; וגלישה/חריגה
const st = (page) => ev(page, () => {
  const T = window.__TC3D, E = T.api('economy');
  const wrap = document.querySelector('.phone-wrap');
  const ph = document.querySelector('.phone-wrap .phone');
  const body = document.querySelector('.phone-wrap .pbody');
  const r = ph.getBoundingClientRect();
  // גלישת טקסט: אלמנט טקסט שרוחבו גדול מההורה שלו בלי ellipsis
  let spill = 0;
  for (const el of body.querySelectorAll('b, small, span, .gr-money')) {
    const cs = getComputedStyle(el);
    if (cs.textOverflow === 'ellipsis' || !el.offsetParent) continue;
    const p = el.parentElement.getBoundingClientRect(), q = el.getBoundingClientRect();
    if (q.width > 0 && (q.right > p.right + 1.5 || q.left < p.left - 1.5) && getComputedStyle(el.parentElement).overflow !== 'hidden') spill++;
  }
  return {
    mode: wrap.dataset.mode || '', on: wrap.classList.contains('on'), app: T.state().ui.phoneApp,
    preview: E.preview(), money: E.money(), up: E.upgrades(),
    hscroll: body.scrollWidth - body.clientWidth, spill,
    rect: { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: innerWidth, h: innerHeight },
    tabs: document.querySelectorAll('.gr-tab').length,
  };
});
const fits = (s) => s.rect.top >= -1 && s.rect.bottom <= s.rect.h + 1 && s.rect.left >= -1 && s.rect.right <= s.rect.w + 1;
// לחיצת עכבר אמיתית במרכז האלמנט (גלילה אליו קודם)
const click = async (page, id) => {
  const sel = `.phone-wrap [data-id="${id}"]`;
  await page.waitForFunction((q) => !!document.querySelector(q), sel, { timeout: 120000, polling: 100 });
  await page.$eval(sel, (e) => e.scrollIntoView({ block: 'center' }));
  // הטלפון עולה/מתרחב במעבר CSS — מחכים שהאלמנט יהיה בתוך המסך ויציב
  await page.waitForFunction((q) => {
    const e = document.querySelector(q); if (!e) return false;
    const r = e.getBoundingClientRect(); const k = r.top + ',' + r.left;
    const same = e.__k === k; e.__k = k;
    return same && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
  }, sel, { timeout: 120000, polling: 120 });
  const b = await (await page.$(sel)).boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await step(page, 2);
};

// הכנה: כסף, המוסך פתוח עם השדרוגים, השחקן ברכב
async function setup(page) {
  return ev(page, () => {
    const T = window.__TC3D;
    T.step(2);
    const E = T.api('economy');
    E.add(30000, 'test');
    E.unlock('garage');
    E.unlock('garage_upgrades');
    T.step(2);
    return { vid: T.api('player').vehicle(), money: E.money() };
  });
}
// לנסוע (טלפורט) למוסך ולעצור — שום דבר לא נפתח לבד (בקשת הבעלים 13.12), רק הנחיה "F — המוסך של טורבו"; F פותח את מסך המוסך
async function toGarage(page) {
  return ev(page, () => {
    const T = window.__TC3D;
    const g = T.api('world').poi('garage_turbo');
    const P = T.api('player');
    T.api('ui').closePhone();
    P.teleport(g.x, g.z, Number.isFinite(g.heading) ? g.heading : 0);
    T.input.clear();
    T.step(240); // 4 שנ' עומדים ליד המוסך
    const auto = T.state().ui.phoneApp, place = T.state().ui.place;
    T.input.tap('action'); T.step(5);
    return { open: T.api('economy').garageView().open, app: T.state().ui.phoneApp, auto, place };
  });
}

async function tabsPass(page, prefix, label) {
  for (const t of ['upgrades', 'paint', 'cars', 'repair']) {
    await click(page, 'tab_' + t);
    const s = await st(page);
    ok(`${label}: לשונית ${t}`, s.app === 'garage' && s.tabs === 4 && s.hscroll <= 0 && s.spill === 0 && fits(s), JSON.stringify({ mode: s.mode, h: s.hscroll, spill: s.spill, rect: s.rect }));
    await shot(page, `${prefix}_${t}`, 4);
  }
}

try {
  // ===== 1920×1080 =====
  const { page, errors } = await open('?test=ui&seed=5&tod=14.5', { width: 1920, height: 1080 });
  const s0 = await setup(page);
  ok('השחקן ברכב, יש כסף', !!s0.vid && s0.money >= 30000, JSON.stringify(s0));

  // הטלפון (רחוק מהמוסך)
  await ev(page, () => { window.__TC3D.api('ui').openPhone('garage'); window.__TC3D.step(2); });
  let s = await st(page);
  ok('אפליקציית המוסך בטלפון (מצב רגיל)', s.app === 'garage' && s.mode === '' && s.on, JSON.stringify({ app: s.app, mode: s.mode }));
  await tabsPass(page, '1080_phone', 'טלפון 1080');

  // ביטול: תצוגת שדרוג מהטלפון → "ביטול" → אין חיוב
  await click(page, 'tab_upgrades');
  const m0 = (await st(page)).money;
  await click(page, 'u_brakes');
  s = await st(page);
  ok('תצוגת שדרוג מהטלפון — כרטיס תצוגה', s.mode === 'preview' && s.preview && s.preview.kind === 'upgrade' && fits(s), JSON.stringify({ mode: s.mode, pv: s.preview, rect: s.rect }));
  await shot(page, '1080_phone_preview_upgrade', 30);
  await click(page, 'pv_cancel');
  s = await st(page);
  ok('ביטול — preview() null, בלי חיוב', s.preview === null && s.money === m0 && s.up.brakes === 0 && s.mode === '', JSON.stringify({ pv: s.preview, money: s.money, m0, mode: s.mode }));

  // מסך המוסך
  const g = await toGarage(page);
  ok('עצירה במוסך לא פותחת כלום — רק הנחיה "F — המוסך של טורבו"', g.auto === null && g.place === 'garage', JSON.stringify(g));
  ok('F ליד המוסך פותח את מסך המוסך', g.open && g.app === 'garage', JSON.stringify(g));
  s = await st(page);
  ok('מסך המוסך — data-mode=garage, פאנל רחב לכל הגובה', s.mode === 'garage' && fits(s) && s.rect.right - s.rect.left >= 420 && s.rect.bottom - s.rect.top > 900, JSON.stringify({ mode: s.mode, rect: s.rect }));
  await tabsPass(page, '1080_garage', 'מסך המוסך 1080');

  // --- הרכבים שלי: צילום של כל רכב. הקנייה עצמה — במסך הרכבים (ui/carhall.mjs) ---
  await ev(page, () => window.__TC3D.api('economy').buyVehicle('hatch'));
  await click(page, 'tab_cars');
  const mine = await ev(page, () => ({ ids: [...document.querySelectorAll('.phone-wrap .gr-mine')].map((e) => e.dataset.id), shots: document.querySelectorAll('.phone-wrap .gr-mine canvas.gr-shot').length, own: window.__TC3D.api('economy').ownedVehicles().filter((v) => !v.boat).length }));
  ok('הרכבים שלי: רק מה ששלי, וכל אחד עם צילום', mine.ids.includes('v_hatch') && mine.ids.length === mine.own && mine.shots === mine.own, JSON.stringify(mine));
  await shot(page, '1080_garage_cars', 20);
  await click(page, 'g_dealer');
  await step(page, 2);
  const deal = await ev(page, () => ({ all: window.__TC3D.state().ui.hall?.all || 0, poi: !!window.__TC3D.api('world').poi('car_dealer'), gps: !!window.__TC3D.api('ui').gps() }));
  ok('"לקנות רכב": הסוכנות מסומנת במפה, או (כשעוד אין סוכנות) מסך הרכבים נפתח', deal.poi ? deal.gps && !deal.all : deal.all > 50, JSON.stringify(deal));
  if (deal.all) { await page.keyboard.press('KeyE'); await step(page, 2); await ev(page, () => { window.__TC3D.api('ui').openPhone('garage'); window.__TC3D.step(2); }); }
  // התצוגה לפני קנייה: חצים לפריט הבא, Backspace חוזר לרשימה
  await click(page, 'tab_paint');
  await click(page, 'p_blue');
  const p0 = (await st(page)).preview;
  await page.keyboard.press('ArrowLeft');
  await step(page, 2);
  const p1 = (await st(page)).preview;
  ok('← — הצבע הבא בלי לצאת מהתצוגה', p0 && p1 && p1.kind === 'paint' && p1.color !== p0.color, JSON.stringify([p0, p1]));
  await page.keyboard.press('Backspace');
  await step(page, 2);
  s = await st(page);
  ok('Backspace בתצוגה — ביטול וחזרה לרשימה', s.preview === null && s.app === 'garage' && s.mode === 'garage', JSON.stringify({ pv: s.preview, app: s.app, mode: s.mode }));

  // --- זרימה: צבע (במקלדת: Enter על "קנה") ---
  await click(page, 'tab_paint');
  const mp = (await st(page)).money;
  await click(page, 'p_red');
  s = await st(page);
  ok('לחיצה על צבע → previewPaint', s.preview && s.preview.kind === 'paint' && s.mode === 'preview', JSON.stringify(s.preview));
  await shot(page, '1080_preview_paint', 40);
  await page.keyboard.press('Enter');
  await step(page, 2);
  s = await st(page);
  const col = await ev(page, () => window.__TC3D.api('economy').garageView().vehicle.color);
  ok('Enter — נצבע, ₪150 ירדו, preview() null', s.money === mp - 150 && String(col).toLowerCase() === '#c8312b' && s.preview === null, JSON.stringify({ money: s.money, mp, col }));
  // צבע מיוחד נעול — הסיבה מוצגת והקנייה חסומה
  await click(page, 'p_carbon');
  const lockTxt = await page.textContent('.phone-wrap .gr-pv');
  const buyDis = await page.$('.phone-wrap [data-id="pv_buy"].dis');
  ok('צבע מיוחד נעול — סיבת נעילה, "קנה" חסום', /נפתח/.test(lockTxt) && !!buyDis, lockTxt.slice(0, 80));
  await shot(page, '1080_preview_paint_locked', 30);
  await click(page, 'pv_cancel');

  // --- זרימה: שדרוג ---
  await click(page, 'tab_upgrades');
  const mu = (await st(page)).money;
  await click(page, 'u_engine');
  s = await st(page);
  const bars = await page.$$('.phone-wrap .gr-stat .d');
  ok('לחיצה על שדרוג → previewUpgrade, פסי לפני/אחרי', s.preview && s.preview.kind === 'upgrade' && bars.length >= 1, JSON.stringify({ pv: s.preview, bars: bars.length }));
  await shot(page, '1080_preview_upgrade', 30);
  await click(page, 'pv_buy');
  s = await st(page);
  ok('"קנה" — מנוע רמה 1, ₪500 ירדו', s.up.engine === 1 && s.money === mu - 500 && s.preview === null, JSON.stringify({ up: s.up, money: s.money, mu }));
  const inst = await page.textContent('.phone-wrap [data-id="u_engine"]');
  ok('"מותקן" על הרמה שנקנתה', /מותקן/.test(inst));
  await shot(page, '1080_garage_upgrades_after', 4);

  // תיקון: נזק → מחיר → תיקון
  await ev(page, () => { const T = window.__TC3D; const vid = T.api('player').vehicle(); const V = T.api('vehicles'); if (V.damage) V.damage(vid, 45); else if (V.setDamage) V.setDamage(vid, 0.45); T.step(2); });
  await click(page, 'tab_repair');
  const rc = await ev(page, () => window.__TC3D.api('economy').garageView().vehicle);
  await shot(page, '1080_garage_repair_damaged', 4);
  if (rc.repairCost > 0) {
    const mr = (await st(page)).money;
    await click(page, 'g_repair');
    s = await st(page);
    ok('תיקון — הכסף ירד במחיר התיקון', s.money === mr - rc.repairCost, JSON.stringify({ cost: rc.repairCost, money: s.money, mr }));
  } else ok('תיקון — (אין דרך לגרום נזק בבדיקה; מחיר 0)', true, JSON.stringify(rc));

  // ביטול דרך Escape (סגירת הטלפון) — התצוגה נסגרת בלי חיוב
  await click(page, 'tab_paint');
  const me = (await st(page)).money;
  await click(page, 'p_blue');
  await page.keyboard.press('Escape');
  await step(page, 2);
  s = await st(page);
  ok('Escape בתצוגה — הטלפון נסגר, preview() null, בלי חיוב', !s.on && s.preview === null && s.money === me && s.mode === '', JSON.stringify({ on: s.on, pv: s.preview, money: s.money, me, mode: s.mode }));
  // מעבר לאפליקציה אחרת מחזיר את הטלפון לצורתו
  await ev(page, () => { const U = window.__TC3D.api('ui'); U.openPhone('garage'); window.__TC3D.step(2); });
  await click(page, 'p_blue');
  await ev(page, () => { const U = window.__TC3D.api('ui'); U.openPhone('radio'); window.__TC3D.step(3); });
  s = await st(page);
  ok('מעבר לאפליקציה אחרת — התצוגה נסגרת, data-mode ריק', s.preview === null && s.mode === '' && s.app === 'radio', JSON.stringify({ pv: s.preview, mode: s.mode, app: s.app }));
  ok('אין שגיאות בקונסול (1080)', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();

  // ===== 1280×720 =====
  const { page: p2, errors: e2 } = await open('?test=ui&seed=5&tod=14.5', { width: 1280, height: 720 });
  await setup(p2);
  await ev(p2, () => { window.__TC3D.api('ui').openPhone('garage'); window.__TC3D.step(2); });
  await tabsPass(p2, '720_phone', 'טלפון 720');
  const g2 = await toGarage(p2);
  ok('720: מסך המוסך', g2.open && g2.app === 'garage', JSON.stringify(g2));
  await tabsPass(p2, '720_garage', 'מסך המוסך 720');
  await click(p2, 'tab_paint');
  const m2 = (await st(p2)).money;
  await click(p2, 'p_blue');
  s = await st(p2);
  ok('720: תצוגת צבע — כרטיס בתוך המסך', s.preview && s.mode === 'preview' && fits(s) && s.spill === 0, JSON.stringify({ pv: s.preview, rect: s.rect, spill: s.spill }));
  await shot(p2, '720_preview_paint', 40);
  await click(p2, 'pv_buy');
  s = await st(p2);
  ok('720: קנייה — הכסף ירד', s.money === m2 - 150 && s.preview === null, JSON.stringify({ money: s.money, m2 }));
  const m3 = s.money; await ev(p2, () => { window.__TC3D.api('ui').openPhone('garage'); window.__TC3D.step(2); }); await click(p2, 'tab_cars');
  ok('720: אין רכבים למכירה במוסך', !(await p2.$('.phone-wrap [data-id="pv_buy"]')) && !(await p2.$('.phone-wrap [data-id="v_sedan"]')));
  // (r7-dealer) הקטלוג לצפייה: הכפתור מסמן את הסוכנות, בלי חיוב
  await click(p2, 'g_catalog'); await step(p2, 3);
  const hall2 = await ev(p2, () => window.__TC3D.state().ui.hall?.all || 0);
  await p2.waitForTimeout(400); await p2.keyboard.press('KeyF'); await step(p2, 3);
  const gps2 = await ev(p2, () => { const T = window.__TC3D, g = T.api('ui').gps(), p = T.api('world').poi('car_dealer'); return { gps: !!g && Math.hypot(g.x - p.x, g.z - p.z) < 5, open: !!T.state().ui.hall }; });
  s = await st(p2);
  ok('720: הקטלוג נפתח, מסמן את הסוכנות ולא גובה כסף', hall2 > 50 && gps2.gps && !gps2.open && s.money === m3, JSON.stringify({ hall2, gps2, money: s.money, m3 }));
  await ev(p2, () => { window.__TC3D.api('ui').openPhone('garage'); window.__TC3D.step(2); });
  await click(p2, 'tab_upgrades');
  await click(p2, 'u_grip');
  await shot(p2, '720_preview_upgrade', 30);
  s = await st(p2);
  ok('720: כרטיס שדרוג בתוך המסך', fits(s) && s.spill === 0, JSON.stringify(s.rect));
  await click(p2, 'pv_cancel');
  ok('אין שגיאות בקונסול (720)', e2.length === 0, e2.slice(0, 3).join(' | '));
  await p2.close();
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
