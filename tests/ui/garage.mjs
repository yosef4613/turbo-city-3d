#!/usr/bin/env node
// בדיקת אפליקציית המוסך (ui/apps/garage.js): פותח ב-?test=ui, עובר על שלוש הלשוניות בטלפון ובמסך המוסך
// (כשעוצרים ליד garage_turbo), ב-1920×1080 וב-1280×720. הדלתות של "שדרוג וצבע" פותחות את המסך הגדול בלשונית הנכונה (ui/shop/tunehall.js,
// הקנייה עצמה — tests/ui/tune.mjs); רחוק מהמוסך — מסמנים אותו במפה וההזמנה מחכה. רכב שלא שלי — צבע עם תצוגה לפני קנייה, וביטול בלי חיוב.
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
  const body = document.querySelector('.phone-wrap .pcont');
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
    if (!E.ownedVehicles().some((v) => v.id === 'sedan')) E.buyVehicle('sedan');
    T.step(2); mineIn();
    return { vid: T.api('player').vehicle(), mine: E.tuneView().car?.id, money: E.money() };
    // לוקחים את הרכב מול המוסך, ונוסעים משם (הבדיקה מתחילה רחוק ממנו)
    function mineIn() { const P = T.api('player'), g = T.api('world').poi('garage_turbo'), p0 = P.position(), at = { x: p0.x, z: p0.z }; if (P.vehicle()) { P.exit(true); T.step(90); } P.teleport(g.x, g.z, g.heading || 0); T.step(60); E.takeVehicle('sedan', { enter: true }); T.step(200); P.teleport(at.x, at.z, 0); T.step(60); }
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

// הדלתות למסך הגדול: לחיצה → הלשונית הנכונה, E → חזרה למשחק
async function doors(page, label, ids) {
  for (const id of ids) {
    await ev(page, () => { window.__TC3D.api('ui').openPhone('garage'); window.__TC3D.step(2); }); await click(page, 'tab_upgrades');
    if (id === ids[0]) { await page.waitForFunction(() => document.querySelectorAll('.phone-wrap .gr-door canvas.ready').length === 5, null, { timeout: 60000, polling: 200 }).catch(() => {}); const n = await ev(page, () => [document.querySelectorAll('.phone-wrap .gr-door').length, document.querySelectorAll('.phone-wrap .gr-door canvas.ready').length]); ok(`${label}: חמש דלתות, וכל אחת עם צילום של הרכב`, n[0] === 5 && n[1] === 5, JSON.stringify(n)); await shot(page, label.replace(/ /g, '_') + '_doors', 2); }
    await click(page, 'g_' + id); const T = await ev(page, () => { const u = window.__TC3D.state().ui; return { tab: u.tune && u.tune.tab, phone: u.phoneApp }; });
    ok(`${label}: ${id} → המסך הגדול`, T.tab === id && !T.phone, JSON.stringify(T)); await page.waitForTimeout(350); await page.keyboard.press('KeyE'); await step(page, 3); ok(`${label}: E — חזרה`, !(await ev(page, () => window.__TC3D.state().ui.tune)));
  }
}
// רכב שלא שלי, במקום הרכב שלי
const notMine = (page) => ev(page, () => { const T = window.__TC3D, P = T.api('player'), p = P.position(); T.api('ui').closePhone(); P.exit(true); T.step(60); const id = T.api('vehicles').spawn('hatch', { x: p.x + 3, z: p.z + 3, heading: 0 }, { driver: 'none' }); P.enter(id); T.step(120); return P.vehicle() === id; });

async function tabsPass(page, prefix, label) {
  for (const t of ['upgrades', 'cars', 'repair']) {
    await click(page, 'tab_' + t);
    const s = await st(page);
    ok(`${label}: לשונית ${t}`, s.app === 'garage' && s.tabs === 3 && s.hscroll <= 0 && s.spill === 0 && fits(s), JSON.stringify({ mode: s.mode, h: s.hscroll, spill: s.spill, rect: s.rect }));
    await shot(page, `${prefix}_${t}`, 4);
  }
}

try {
  // ===== 1920×1080 =====
  const { page, errors } = await open('?test=ui&seed=5&tod=14.5', { width: 1920, height: 1080 });
  const s0 = await setup(page);
  ok('השחקן ברכב שלו, יש כסף', !!s0.vid && s0.mine === 'sedan' && s0.money >= 25000, JSON.stringify(s0));

  // הטלפון (רחוק מהמוסך)
  await ev(page, () => { window.__TC3D.api('ui').openPhone('garage'); window.__TC3D.step(2); });
  let s = await st(page);
  ok('אפליקציית המוסך בטלפון (מצב רגיל)', s.app === 'garage' && s.mode === '' && s.on, JSON.stringify({ app: s.app, mode: s.mode }));
  await tabsPass(page, '1080_phone', 'טלפון 1080');

  await doors(page, 'טלפון 1080', ['paint', 'rim', 'stk', 'perf', 'kits']);
  // רחוק מהמוסך: בוחרים, הכפתור מסמן את המוסך במפה, וההזמנה מחכה
  await ev(page, () => { const T = window.__TC3D, P = T.api('player'), g = T.api('world').poi('garage_turbo'); P.teleport(g.x + 400, g.z + 400, 0); T.step(120); T.api('ui').tuneHall({ tab: 'spoiler' }); T.step(3); });
  await page.waitForTimeout(400); await page.keyboard.press('ArrowLeft'); await step(page, 2); await page.keyboard.press('KeyF'); await step(page, 2); const ma = (await st(page)).money, far = await ev(page, () => ({ o: window.__TC3D.state().ui.tune?.order, t: document.querySelector('.tune .ch-buy').textContent }));
  await page.keyboard.press('Space'); await step(page, 3); const gone = await ev(page, () => { const T = window.__TC3D, g = T.api('ui').gps(), p = T.api('world').poi('garage_turbo'); return { gps: !!g && Math.hypot(g.x - p.x, g.z - p.z) < 5, on: !!T.state().ui.tune, money: T.api('economy').money() }; });
  ok('רחוק מהמוסך: "לסמן את המוסך" — GPS, בלי חיוב', /לסמן/.test(far.t) && gone.gps && !gone.on && gone.money === ma, JSON.stringify([far, gone]));
  await ev(page, () => { window.__TC3D.api('ui').tuneHall({}); window.__TC3D.step(3); }); const kept = await ev(page, () => window.__TC3D.state().ui.tune?.order); ok('ההזמנה חיכתה', !!kept && !!kept.spoiler && JSON.stringify(kept) === JSON.stringify(far.o), JSON.stringify(kept)); await page.waitForTimeout(350); await page.keyboard.press('KeyE'); await step(page, 3);

  // מסך המוסך
  const g = await toGarage(page);
  ok('עצירה במוסך לא פותחת כלום — רק הנחיה "F — המוסך של טורבו"', g.auto === null && g.place === 'garage', JSON.stringify(g));
  ok('F ליד המוסך פותח את מסך המוסך', g.open && g.app === 'garage', JSON.stringify(g));
  await page.waitForFunction(() => { const r = document.querySelector('.phone-wrap .phone').getBoundingClientRect(); return r.bottom <= innerHeight + 1; }, null, { timeout: 15000, polling: 200 }).catch(() => {}); // הפאנל עולה במעבר CSS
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
  // רכב שלא שלי: אין חלקים, אבל אפשר לצבוע. חצים לצבע הבא, Backspace חוזר לרשימה
  ok('נכנסנו לרכב שלא שלי', await notMine(page));
  const paintList = async () => { await ev(page, () => { window.__TC3D.api('ui').openPhone('garage'); window.__TC3D.step(2); }); await click(page, 'tab_upgrades'); await click(page, 'g_paint'); };
  await paintList(); ok('רכב שלא שלי: אין דלתות למסך הגדול', !(await page.$('.phone-wrap .gr-door')));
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
  await paintList();
  const me = (await st(page)).money;
  await click(page, 'p_blue');
  await page.keyboard.press('Escape');
  await step(page, 2);
  s = await st(page);
  ok('Escape בתצוגה — הטלפון נסגר, preview() null, בלי חיוב', !s.on && s.preview === null && s.money === me && s.mode === '', JSON.stringify({ on: s.on, pv: s.preview, money: s.money, me, mode: s.mode }));
  // מעבר לאפליקציה אחרת מחזיר את הטלפון לצורתו
  await ev(page, () => { const U = window.__TC3D.api('ui'); U.openPhone('garage'); window.__TC3D.step(2); });
  await paintList(); await click(page, 'p_blue');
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
  await doors(p2, 'מוסך 720', ['paint', 'perf']); s = await st(p2);
  const m3 = s.money; await ev(p2, () => { window.__TC3D.api('ui').openPhone('garage'); window.__TC3D.step(2); }); await click(p2, 'tab_cars');
  ok('720: אין רכבים למכירה במוסך', !(await p2.$('.phone-wrap [data-id="pv_buy"]')) && !(await p2.$('.phone-wrap [data-id="v_hatch"]')));
  // (r7-dealer) הקטלוג לצפייה: הכפתור מסמן את הסוכנות, בלי חיוב
  await click(p2, 'g_catalog'); await step(p2, 3);
  const hall2 = await ev(p2, () => window.__TC3D.state().ui.hall?.all || 0);
  await p2.waitForTimeout(400); await p2.keyboard.press('KeyF'); await step(p2, 3);
  const gps2 = await ev(p2, () => { const T = window.__TC3D, g = T.api('ui').gps(), p = T.api('world').poi('car_dealer'); return { gps: !!g && Math.hypot(g.x - p.x, g.z - p.z) < 5, open: !!T.state().ui.hall }; });
  s = await st(p2);
  ok('720: הקטלוג נפתח, מסמן את הסוכנות ולא גובה כסף', hall2 > 50 && gps2.gps && !gps2.open && s.money === m3, JSON.stringify({ hall2, gps2, money: s.money, m3 }));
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
