#!/usr/bin/env node
// בדיקת אפליקציות הטלפון בקבצים נפרדים: "נכסים" (apps/business.js, הלוגואים — apps/brands.js) וצוות טורבו (apps/team.js).
// ב-1920×1080 וב-1280×720: רשימת העסקים עם הלוגואים, פרטי עסק, קנייה, צבירה בקופה (שעות משחק) → איסוף מרחוק (פחות 10%),
// "אסוף הכול", מכירה באישור כפול, ניווט; צוות טורבו — 5 העבודות עם תשלום צפוי, דרגות, והתחלת עבודה מהטלפון (job:started).
// נכשל על שגיאה בקונסול, על גלישה אופקית בטלפון או על תוצאה לא צפויה.
// הבנייה: TC3D_DIST (ברירת מחדל ROOT/dist; בלי --no-build — בונה לשם). הצילומים — מחוץ למאגר: TC3D_SHOTS, או <tmp>/tc3d_shots/apps.
// שימוש: node tests/ui/apps.mjs [--no-build]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'apps'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר: ' + SHOTS); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function open(query, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  return { page, errors };
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);
async function shot(page, name, wait = 380) {
  await page.evaluate(() => window.__TC3D.render());
  await page.waitForTimeout(wait + 600);
  await page.screenshot({ path: path.join(SHOTS, name + '.png'), timeout: 120000 });
}
// גלישה בתוך הטלפון: אלמנט שיוצא מגבולות המסך לרוחב, או טקסט שנחתך בלי "…"
const overflow = (page) => ev(page, () => {
  const body = document.querySelector('.phone .pcont');
  const r = body.getBoundingClientRect();
  const bad = [];
  if (body.scrollWidth > body.clientWidth + 1) bad.push('pcont scrollWidth ' + body.scrollWidth + '>' + body.clientWidth);
  for (const e of body.querySelectorAll('*')) {
    const b = e.getBoundingClientRect();
    if (!b.width) continue;
    if (b.left < r.left - 1 || b.right > r.right + 1) bad.push((e.className || e.tagName) + ' ' + Math.round(b.left) + '..' + Math.round(b.right));
  }
  const ph = document.querySelector('.phone').getBoundingClientRect();
  if (ph.top < 0 || ph.bottom > innerHeight) bad.push('phone ' + Math.round(ph.top) + '..' + Math.round(ph.bottom) + ' / ' + innerHeight);
  return bad.slice(0, 5);
});
// לחיצה דרך ה-DOM (page.click נתקע לפעמים ב-swiftshader על "scheduled navigations")
const click = (page, sel) => ev(page, (q) => { const e = document.querySelector(q); if (!e) throw new Error('אין ' + q); e.click(); }, sel);
const app = (page) => ev(page, () => window.__TC3D.state().ui.phoneApp);
const money = (page) => ev(page, () => window.__TC3D.api('economy').money());
const biz = (page, id) => ev(page, (i) => window.__TC3D.api('economy').businesses().find((b) => b.id === i), id);
// צבירה: מקדמים את השעון n שעות, שעה אחרי שעה (setTime לא פולט clock:hour — פולטים ביד, כמו המעבר הטבעי).
// שעה בכל פעם: העסקים מכניסים שעה אחת לכל clock:hour — קפיצת שעון (שינה) היא לא זמן משחק (economy.onHour). בלי hour באירוע — שעה מלאה (הקפיצה כאן היא של הבדיקה)
const hours = (page, n) => ev(page, (k) => {
  const T = window.__TC3D;
  for (let i = 0; i < k; i++) {
    const s = T.state();
    const tod = s.tod + 1;
    if (tod >= 24) T.api('core').setTime(tod - 24, s.day + 1); else T.setTime(tod);
    T.emit('clock:hour', {});
  }
  T.step(1);
}, n).then(() => page.waitForFunction(() => new Promise((r) => requestAnimationFrame(() => r(true))), null, { timeout: 120000 }));

async function run(vp, tag) {
  const { page, errors } = await open('?test=ui&seed=5&tod=8', vp);
  const P = (n) => tag + '_' + n;
  // השחקן רחוק מהעסקים (כדי שהאיסוף יהיה "מרחוק"), כסף, העבודות פתוחות
  const setup = await ev(page, () => {
    const T = window.__TC3D;
    T.step(2);
    const E = T.api('economy');
    E.add(6000, 'test');
    for (const f of ['garage', 'jobs:delivery', 'jobs:taxi', 'jobs:tow']) E.unlock(f);
    const pos = T.api('player').position();
    const list = E.businesses();
    const d = list.map((b) => ({ id: b.id, d: pos && b.x != null ? Math.round(Math.hypot(pos.x - b.x, pos.z - b.z)) : null, avail: b.available }));
    T.step(1);
    return { money: E.money(), d, n: list.length, brands: list.filter((b) => b.brand && b.colors).length };
  });
  ok(tag + ': 46 נכסים ו-4 חברות עם מותג וצבעים', setup.n === 50 && setup.brands === 50, JSON.stringify({ n: setup.n, brands: setup.brands }));
  const far = setup.d.filter((x) => x.avail && x.d != null && x.d > 60).map((x) => x.id);
  ok(tag + ': יש עסקים זמינים רחוקים מהשחקן', far.length >= 2, JSON.stringify(setup.d));
  const [A, B] = far;

  // רשימת העסקים
  await ev(page, () => { window.__TC3D.api('ui').openPhone('business'); window.__TC3D.step(1); });
  await page.waitForFunction(() => document.querySelectorAll('.bz-card').length >= 34 && !document.querySelector('.bz-card canvas.bz-logo.plate'), null, { timeout: 20000 }).catch(() => {});
  const L = await ev(page, () => ({ cards: document.querySelectorAll('.bz-card').length, logos: document.querySelectorAll('.bz-card canvas.bz-logo:not(.plate)').length, sum: !!document.querySelector('.bz-sum') }));
  // hats, bags, homeware — הלוגו שלהם מגיע ממכונה 83 (city/marks.js); עד אז לוחית בצבעי המותג
  ok(tag + ': לשונית העסקים — 34 כרטיסים עם לוגו וסיכום', (await app(page)) === 'business' && L.cards === 34 && L.logos >= 30 && L.sum, JSON.stringify(L));
  const tabs = await ev(page, () => ['apt', 'office', 'company', 'own', 'biz'].map((t) => { document.querySelector(`[data-tab=${t}]`).click(); return document.querySelectorAll('.bz-card').length; }));
  ok(tag + ': לשוניות — 8 דירות, 4 משרדים, 4 חברות, 0 שלי', tabs.join() === '8,4,4,0,34', tabs.join());
  // הלוגו מצויר באמת (לא ריק): פיקסלים בצבעים שונים
  const px = await ev(page, () => {
    const c = document.querySelector('.bz-card canvas.bz-logo');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const set = new Set();
    for (let i = 0; i < d.length; i += 4 * 7) set.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
    return set.size;
  });
  ok(tag + ': הלוגו מצויר (צבעים רבים)', px > 6, 'צבעים: ' + px);
  // הטלפון עולה באנימציה: מודדים כשהוא במקום (במכונה עמוסה המדידה תפסה אותו באמצע הדרך)
  await page.waitForFunction(() => { const p = document.querySelector('.phone').getBoundingClientRect(); return p.bottom <= innerHeight && !document.querySelector('.phone .view').getAnimations().some((a) => a.playState === 'running'); }, null, { timeout: 8000 }).catch(() => {});
  ok(tag + ': רשימה — בלי גלישה', !(await overflow(page)).length, JSON.stringify(await overflow(page)));
  await shot(page, P('01_business_list'));

  // מטמון: render חוזר לא מצייר מחדש — אותו קנבס בדיוק
  const cache = await ev(page, () => {
    const a = document.querySelector('.bz-card canvas.bz-logo');
    window.__TC3D.api('ui').openPhone('business');
    const b = document.querySelector('.bz-card canvas.bz-logo');
    return a === b;
  });
  ok(tag + ': הלוגו במטמון (אותו קנבס אחרי render)', cache);

  // פרטי עסק → קנייה
  await click(page, `.bz-card[data-biz="${A}"]`);
  const bT = (await biz(page, A)).total;
  const inf = await ev(page, () => ({ app: window.__TC3D.state().ui.phoneApp, big: !!document.querySelector('.bz-hero canvas.bz-logo.big:not(.plate)'), buy: !!document.querySelector('.bz-buy'), all: !!document.querySelector('[data-offer="all"]') }));
  ok(tag + ': פרטי עסק מרחוק — לוגו גדול, וקונים מכאן: הסניף הקרוב או כל הרשת', inf.app === 'bizinfo' && inf.big && inf.buy && inf.all === (bT > 1), JSON.stringify(inf));
  ok(tag + ': פרטי עסק — בלי גלישה', !(await overflow(page)).length, JSON.stringify(await overflow(page)));
  await shot(page, P('02_business_info'));
  // קונים (כאן — ליד הדלת)
  await ev(page, (id) => { const T = window.__TC3D, d = T.api('economy').asset(id).door; window.__home = T.api('player').position(); T.api('player').teleport(d[0] + d[2] * 3, d[1] + d[3] * 3, 0); T.step(2); T.api('ui').openPhone('bizinfo', { id }); }, A);
  await page.waitForTimeout(150);
  const m0 = await money(page);
  const bA = await biz(page, A);
  await click(page, '.bz-buy');
  await page.waitForTimeout(150);
  await ev(page, () => { const T = window.__TC3D, h = window.__home; T.api('player').teleport(h.x, h.z, 0); T.step(2); });
  const bA1 = await biz(page, A);
  const m1 = await money(page);
  ok(tag + ': קנה → owned, הכסף ירד במחיר (פחות מענק הנכס הראשון, ₪100)', bA1.owned && m0 - m1 === bA.price - 100, `${m0} → ${m1} (מחיר ${bA.price})`);
  // עסק נעול — עם סיבה
  const locked = await ev(page, () => window.__TC3D.api('economy').businesses().find((b) => !b.available && !b.owned));
  if (locked) {
    await ev(page, (id) => { const U = window.__TC3D.api('ui'); U.openPhone('business'); }, locked.id);
    await page.waitForTimeout(100);
    await click(page, `.bz-card[data-biz="${locked.id}"]`);
    const lk = await ev(page, () => ({ dis: !!document.querySelector('.bz-buy.dis[disabled], .bz-buy.off'), reason: (document.querySelector('.bz-reason') || document.querySelector('.bz-buy .bz-offer-p small') || {}).textContent || '' }));
    ok(tag + ': עסק נעול — "קנה" חסום עם סיבה', lk.dis && lk.reason.length > 3, JSON.stringify(lk));
    await shot(page, P('03_business_locked'), 250);
    await page.keyboard.press('Backspace');
    const bk = await app(page);
    ok(tag + ': Backspace מפרטי עסק — חזרה לרשימה', bk === 'business', bk);
  }
  // עוד עסק (ל"אסוף הכול")
  await ev(page, (id) => window.__TC3D.api('economy').buyBusiness(id), B);

  // צבירה 6 שעות → איסוף מרחוק של A מפרטי העסק
  await hours(page, 6);
  const tA = await biz(page, A);
  ok(tag + ': הקופה התמלאה לפי השעות', tA.till === tA.income * 6, `till ${tA.till}, income ${tA.income}`);
  await ev(page, () => window.__TC3D.api('ui').openPhone('business'));
  await page.waitForTimeout(150);
  await shot(page, P('04_business_owned'));
  await click(page, `.bz-card[data-biz="${A}"]`);
  await page.waitForTimeout(100);
  const label = await ev(page, () => (document.querySelector('.bz-collect') || {}).textContent || '');
  ok(tag + ': "אסוף" מראה את הסכום אחרי עמלה', label.includes(new Intl.NumberFormat('he-IL').format(Math.floor(tA.till * 0.9))), label);
  await shot(page, P('05_business_till'));
  const c0 = await money(page);
  await click(page, '.bz-collect');
  await page.waitForTimeout(150);
  const c1 = await money(page);
  const tA2 = await biz(page, A);
  ok(tag + ': אסוף מרחוק → הכסף עלה ב-90% מהקופה', c1 - c0 === Math.floor(tA.till * 0.9) && c1 - c0 < tA.till && tA2.till === 0, `+${c1 - c0} מתוך ${tA.till}`);

  // "אסוף הכול מרחוק"
  await hours(page, 3);
  const all0 = await ev(page, () => window.__TC3D.api('economy').businesses().filter((b) => b.owned).reduce((a, b) => a + b.till, 0));
  await ev(page, () => window.__TC3D.api('ui').openPhone('business'));
  await page.waitForTimeout(150);
  await shot(page, P('06_business_collect_all'));
  const a0 = await money(page);
  await click(page, '.bz-collect-all');
  await page.waitForTimeout(150);
  const a1 = await money(page);
  ok(tag + ': אסוף הכול מרחוק — פחות 10%', a1 > a0 && a1 - a0 < all0 && a1 - a0 >= Math.floor(all0 * 0.9) - 2, `+${a1 - a0} מתוך ${all0}`);

  // מכירה באישור כפול
  await click(page, `.bz-card[data-biz="${A}"]`);
  await page.waitForTimeout(100);
  const s0 = await money(page);
  await click(page, '.bz-sell');
  await page.waitForTimeout(120);
  const arm = await ev(page, (id) => ({ armed: !!document.querySelector('.bz-sell.armed'), owned: window.__TC3D.api('economy').businesses().find((b) => b.id === id).owned }), A);
  ok(tag + ': מכור — לחיצה ראשונה מבקשת אישור', arm.armed && arm.owned, JSON.stringify(arm));
  await click(page, '.bz-sell');
  await page.waitForTimeout(120);
  const sA = await biz(page, A);
  const s1 = await money(page);
  ok(tag + ': מכור — לחיצה שנייה מוכרת', !sA.owned && s1 - s0 === sA.sell, `+${s1 - s0} (sell ${sA.sell})`);
  // צילום של מצב האישור — על העסק השני (נשאר שלך: האישור פג מעצמו)
  await ev(page, () => window.__TC3D.api('ui').openPhone('business'));
  await page.waitForTimeout(100);
  await click(page, `.bz-card[data-biz="${B}"]`);
  await page.waitForTimeout(100);
  await click(page, '.bz-sell');
  const arm2 = await ev(page, () => !!document.querySelector('.bz-sell.armed'));
  ok(tag + ': מכור — מצב "בטוח?" מוצג', arm2);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS, P('07_business_sell_confirm') + '.png'), timeout: 120000 });
  // נווט
  if (await ev(page, () => !!document.querySelector('.bz-nav'))) await click(page, '.bz-nav'); else { await click(page, '.bz-list'); await page.waitForTimeout(100); await click(page, '.bz-br-a .btn:last-child'); } // לרשת — ברשימת הסניפים
  const gps = await ev(page, () => window.__TC3D.state().ui.gps);
  ok(tag + ': נווט — GPS לעסק', !!gps, JSON.stringify(gps));

  // צוות טורבו
  await ev(page, () => { window.__TC3D.api('ui').openPhone('team'); window.__TC3D.step(1); });
  await page.waitForTimeout(150);
  const tm = await ev(page, () => {
    const cards = [...document.querySelectorAll('.jb-card')];
    return {
      app: window.__TC3D.state().ui.phoneApp, rivi: !!document.querySelector('.tm-rivi canvas.avatar'),
      jobs: cards.map((c) => ({ id: c.dataset.job, pay: (c.querySelector('.jb-pay b') || {}).textContent || '', rank: !!c.querySelector('.jb-rank'), locked: c.classList.contains('locked') })),
    };
  });
  const paid = tm.jobs.filter((j) => /₪\d/.test(j.pay.replace(/[‎‏]/g, '')));
  ok(tag + ': צוות טורבו — ריבי ו-5 העבודות עם דרגה', tm.app === 'team' && tm.rivi && tm.jobs.filter((j) => j.rank).length >= 5, JSON.stringify(tm));
  ok(tag + ': תשלום צפוי לכל עבודה (₪)', paid.length >= 5, paid.map((j) => j.id + ':' + j.pay).join(' '));
  ok(tag + ': צוות טורבו — בלי גלישה', !(await overflow(page)).length, JSON.stringify(await overflow(page)));
  await shot(page, P('08_team'));
  await ev(page, () => { document.querySelector('.phone .pcont').scrollTop = 9999; });
  await shot(page, P('09_team_bottom'), 200);
  const open1 = tm.jobs.find((j) => !j.locked && j.id === 'delivery') || tm.jobs.find((j) => !j.locked);
  ok(tag + ': יש עבודה פתוחה', !!open1, JSON.stringify(tm.jobs));
  if (open1) {
    await ev(page, () => { document.querySelector('.phone .pcont').scrollTop = 0; });
    await click(page, `.jb-card[data-job="${open1.id}"]`);
    await page.waitForTimeout(200);
    const st = await ev(page, () => { const T = window.__TC3D; T.step(2); return { act: T.api('missions').active(), open: T.state().ui.open, ev: T.events(60).filter((e) => e.type === 'job:started').map((e) => e.payload) }; });
    ok(tag + ': התחלת עבודה מהטלפון → missions.active + job:started + הטלפון נסגר', st.act && String(st.act.id).startsWith('job:') && st.ev.length > 0 && st.open === null, JSON.stringify({ act: st.act && st.act.id, ev: st.ev, open: st.open }));
    await ev(page, () => { window.__TC3D.api('ui').openPhone('team'); window.__TC3D.step(1); });
    await page.waitForTimeout(150);
    await shot(page, P('10_team_active'));
    await ev(page, () => { window.__TC3D.api('missions').abort(); window.__TC3D.step(1); });
  }
  ok(tag + ': אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
}

try {
  await run({ width: 1920, height: 1080 }, '1080p');
  await run({ width: 1280, height: 720 }, '720p');
  // שאר המערכות בגיבוי — האפליקציות עדיין עולות (בלי עסקים/עבודות)
  {
    const { page, errors } = await open('?test&fallback=core,render,world,city,vehicles,player,traffic,missions,economy,police,audio', { width: 1280, height: 720 });
    const r = await ev(page, () => {
      const T = window.__TC3D; T.step(5);
      const U = T.api('ui');
      U.openPhone('business'); T.step(1);
      const a = T.state().ui.phoneApp;
      U.openPhone('team'); T.step(1);
      return { a, b: T.state().ui.phoneApp, ui: T.state().systems.ui };
    });
    ok('גיבוי: נכסים וצוות טורבו נפתחים', r.a === 'business' && r.b === 'team' && r.ui === 'ok', JSON.stringify(r));
    await shot(page, 'fb_team', 250);
    ok('גיבוי: אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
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
