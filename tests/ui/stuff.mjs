#!/usr/bin/env node
// "הדברים שלי" (apps/stuff.js): משחק חדש, ואחרי קנייה בקניון (דיג — פיתיון ורישיון, בגד), בחנות ברחוב, עסק ורכב — במקשים ובעכבר
// אמיתיים; אחרי שמירה ורענון; ושמירה ישנה (tests/save/fixtures). צילומים ב-1366×768 וב-1920×1080.
// node tests/ui/stuff.mjs [--no-build] · TC3D_DIST — בנייה אחרת · TC3D_SHOTS — תיקיית הצילומים
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'stuff'));
fs.mkdirSync(SHOTS, { recursive: true });
if (!process.argv.includes('--no-build') && spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }).status) process.exit(1);
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const Q = '?test&keys&persist&nosave&nomenu&quality=low&blur=0&tod=12&seed=5';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  let page, ev;
  const open = async () => {
    page = await context.newPage();
    page.setDefaultTimeout(240000);
    page.on('pageerror', (e) => errors.push(e.message));
    ev = (f, a) => page.evaluate(f, a);
    await page.goto(server.url + Q);
    await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
    await ev(() => {
      window.__toasts = [];
      new MutationObserver((L) => { for (const m of L) for (const n of m.addedNodes) if (n.classList && n.classList.contains('toast')) window.__toasts.push(n.textContent); }).observe(document.body, { childList: true, subtree: true });
      window.__TC3D.step(10);
    });
  };
  const tick = async (n = 6) => { await ev((k) => { window.__TC3D.step(k); window.__TC3D.render(); }, n); await sleep(150); };
  const key = async (k) => { await page.keyboard.press(k); await ev(() => { const T = window.__TC3D; T.input.tap('_'); T.step(7); }); await sleep(120); };
  const click = async (sel) => { await page.locator(sel).first().click(); await tick(); };
  const app = () => ev(() => { const u = window.__TC3D.state().ui; return u.open === 'phone' ? u.phoneApp : null; });
  const body = () => ev(() => (document.querySelector('.tcui .phone .pbody') || {}).textContent || '');
  const focused = () => ev(() => { const e = document.querySelector('.tcui .phone .pbody .focus'); return e ? e.dataset.id || e.textContent : null; });
  const rows = () => ev(() => [...document.querySelectorAll('.tcui .phone .pbody .st-item')].map((e) => ({ id: e.dataset.id, text: e.textContent })));
  const counts = () => ev(() => Object.fromEntries([...document.querySelectorAll('.tcui .phone .pbody .st-cat')].map((e) => [e.dataset.id.slice(3), e.querySelector('.st-n').textContent])));
  const shot = async (name) => {
    for (const [w, h] of [[1366, 768], [1920, 1080]]) {
      await page.setViewportSize({ width: w, height: h }); await tick(); await sleep(350);
      await page.screenshot({ path: path.join(SHOTS, `${name}_${w}.png`) });
    }
    await page.setViewportSize({ width: 1366, height: 768 }); await tick();
  };
  // פתיחה מה-HUD בעכבר: שורת הנכסים בכרטיס הכסף
  const openStuff = async () => { if (await app()) await key('KeyP'); await sleep(200); await click('.w-assets'); await sleep(400); await tick(); };
  const openCat = async (c) => { await openStuff(); await click(`[data-id="st_${c}"]`); };
  // בחירה בתפריט של חנות במקש ספרה
  const pick = async (getMenu, re) => {
    const m = await ev(getMenu); const i = m ? m.options.findIndex((o) => new RegExp(re).test(o)) : -1;
    if (i < 0) return null;
    if (i < 9) await page.keyboard.press('Digit' + (i + 1));
    else { const c = page.locator(`.tcui .sh-card[data-opt="${i}"]`); if (!(await c.evaluate((e) => e.classList.contains('focus')))) await c.click(); await c.click(); } // מהמוצר העשירי — בעכבר
    await tick(4);
    return m.options[i];
  };

  // ===== 1. משחק חדש =====
  await open();
  await ev(() => localStorage.clear());
  await openStuff();
  ok('לחיצת עכבר על שורת הנכסים ב-HUD פותחת את "הדברים שלי"', (await app()) === 'stuff', String(await app()));
  const c0 = await counts();
  ok('משחק חדש: כל הקטגוריות מוצגות', ['biz', 'home', 'vehicles', 'licences', 'clothes', 'gear', 'shops', 'prizes'].every((k) => k in c0), JSON.stringify(c0));
  ok('משחק חדש: אין נכסים, רישיונות, בגדים, ציוד, קניות ופרסים', ['biz', 'licences', 'clothes', 'gear', 'shops', 'prizes'].every((k) => c0[k] === '0'), JSON.stringify(c0));
  await shot('1_new');
  for (const k of ['biz', 'licences', 'clothes', 'gear', 'shops', 'prizes']) {
    await openCat(k);
    const t = await body();
    ok(`קטגוריה ריקה (${k}) — שורה שאומרת איפה משיגים`, (await app()) === 'stuffcat' && !!(await ev(() => document.querySelector('.tcui .st-empty'))) && t.length > 20, t.slice(0, 90));
    if (k === 'licences') await shot('2_no_licences');
  }
  // מקלדת: P → חצים אל האייקון → Enter → חצים → Enter → Backspace
  if (await app()) await key('KeyP');
  await key('KeyP');
  // שורה אחרי שורה (↓), ובכל שורה — ימינה עד הקצה ואז שמאלה
  for (let row = 0; row < 5 && (await focused()) !== 'stuff'; row++) {
    for (let i = 0; i < 3 && (await focused()) !== 'stuff'; i++) await key('ArrowRight');
    for (let i = 0; i < 3 && (await focused()) !== 'stuff'; i++) await key('ArrowLeft');
    if ((await focused()) !== 'stuff') await key('ArrowDown');
  }
  ok('מקלדת: מגיעים בחצים לאייקון "הדברים שלי"', (await focused()) === 'stuff', String(await focused()));
  await key('Enter');
  ok('מקלדת: Enter פותח', (await app()) === 'stuff');
  await key('ArrowDown'); await key('ArrowDown');
  const f1 = await focused();
  await key('Enter');
  ok('מקלדת: Enter על קטגוריה', (await app()) === 'stuffcat', String(f1));
  await key('Backspace');
  ok('מקלדת: Backspace — חזרה, והמיקוד על אותה קטגוריה', (await app()) === 'stuff' && (await focused()) === f1, `${f1} / ${await focused()}`);
  await key('KeyP');
  await key('F1');
  ok('F1: שורה על "הדברים שלי"', /הדברים שלי/.test(await ev(() => (document.querySelector('.tcui .hs-pan') || {}).textContent || '')));
  await key('F1');

  // כל שמונה הקטגוריות נראות בלי גלילה, בשני הגדלים
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h }); await openStuff(); await sleep(400);
    const hid = await ev(() => { const b = document.querySelector('.tcui .phone .pbody').getBoundingClientRect(); return [...document.querySelectorAll('.tcui .st-cat')].filter((e) => e.getBoundingClientRect().bottom > b.bottom + 1).length; });
    ok(`${w}×${h}: כל הקטגוריות נראות בלי גלילה`, hid === 0, 'חתוכות: ' + hid);
  }
  await page.setViewportSize({ width: 1366, height: 768 }); await tick();

  // ===== 2. קניון: חנות הדיג (פיתיון ורישיון) ובגד =====
  await ev(() => { window.__TC3D.api('economy').add(2000000, 'test'); window.__TC3D.step(5); });
  const enterMall = () => ev(async () => { const T = window.__TC3D, m = T.api('city').mall(); if (!m.inside()) await m.enter(); for (let i = 0; i < 400 && !m.inside(); i++) { T.step(2); await new Promise((r) => setTimeout(r, 20)); } T.step(10); return m.inside(); });
  ok('נכנסו לקניון', await enterMall());
  const MALL = () => window.__TC3D.api('city').mall().menu();
  const atFish = () => ev(() => { const T = window.__TC3D, m = T.api('city').mall(), s = m.plan().shops.find((q) => q.id === 'fishing'); m.walkTo(s.counter.x, s.counter.z, 0); T.step(3); T.input.tap('action'); T.step(2); });
  const buyFish = async (re) => {
    await ev(() => window.__TC3D.api('ui').closeChoice()); await atFish(); return pick(MALL, re); // מסך הקנייה נשאר פתוח אחרי קנייה
  };
  const bait = await buyFish('^(פיתיון|תולע|דמוי)');
  ok('קנינו פיתיון בחנות הדיג (מקשים)', !!bait, String(bait));
  await sleep(2500); await tick(); await sleep(2500);
  const toasts1 = await ev(() => window.__toasts.filter((t) => t.includes('הדברים שלי')).length);
  ok('אחרי הקנייה הראשונה: הודעה "כל מה שקנית נמצא בטלפון"', toasts1 === 1, String(toasts1));
  await ev(() => window.__TC3D.api('ui').closeChoice());
  const lic = await buyFish('רישיון');
  ok('קנינו רישיון דיג בחנות הדיג (מקשים)', !!lic, String(lic));
  await ev(() => window.__TC3D.api('ui').closeChoice());
  await ev(() => { const T = window.__TC3D, m = T.api('city').mall(), a = m.actions().find((q) => q.id === 'dept-clothes'); m.walkTo(a.x, a.z, 0); T.step(3); T.input.tap('action'); T.step(2); });
  const bought = () => ev(() => window.__TC3D.api('player').wardrobe.bought());
  let path_ = [];
  for (let d = 0; d < 6 && !(await bought()).length; d++) {
    const m = await ev(MALL); if (!m) break;
    const got = (await pick(MALL, '₪[1-9]')) || (await pick(MALL, 'כובע|חולצ|עניב'));
    path_.push(got || m.options.join('/'));
    if (!got) break;
    await sleep(300); await tick();
  }
  ok('קנינו בגד בכלבו (מקשים)', (await bought()).length >= 1, path_.join(' → '));
  await ev(() => window.__TC3D.api('ui').closeChoice());
  await ev(async () => { const T = window.__TC3D, m = T.api('city').mall(); m.exit(); for (let i = 0; i < 200 && m.inside(); i++) { T.step(2); await new Promise((r) => setTimeout(r, 20)); } T.step(20); });

  // ===== 3. חנות ברחוב =====
  const brand = await ev(async () => {
    const T = window.__TC3D, I = T.api('city').inside();
    for (const b of I.kinds()) {
      if (!(await I.enter(b))) continue;
      for (let i = 0; i < 400 && !I.inside(); i++) { T.step(2); await new Promise((r) => setTimeout(r, 20)); }
      T.step(10);
      if (I.openShop()) { const m = I.menu(); if (m && m.options.some((o) => /₪/.test(o) && !/בבעלות/.test(o)) && !/fishing|haircut|cloth|fashion/.test(b)) return b; }
      window.__TC3D.api('ui').closeChoice(); I.exit(); for (let i = 0; i < 100 && I.inside(); i++) { T.step(2); await new Promise((r) => setTimeout(r, 20)); }
    }
    return null;
  });
  const IN = () => window.__TC3D.api('city').inside().menu();
  const n0 = await ev(() => window.__TC3D.api('city').inside().bag().length);
  const goods = await pick(IN, '₪[1-9]');
  ok('קנינו בחנות ברחוב (מקשים)', !!brand && !!goods && (await ev(() => window.__TC3D.api('city').inside().bag().length)) === n0 + 1, `${brand}: ${goods}`);
  await ev(() => window.__TC3D.api('ui').closeChoice());
  await ev(async () => { const T = window.__TC3D, I = T.api('city').inside(); I.exit(); for (let i = 0; i < 200 && I.inside(); i++) { T.step(2); await new Promise((r) => setTimeout(r, 20)); } T.step(20); });

  // ===== 4. עסק ורכב (בטלפון, בעכבר) =====
  await openCat('biz'); await click('[data-id="st_more"]');
  ok('"עסקים למכירה" — אל אפליקציית הנכסים', (await app()) === 'business');
  // ב-2.3 קונים ליד הדלת של העסק או בסניף של בנק המפרץ: רחוק משם רואים "נווט", ובמקום עצמו "קנה"
  const biz = await ev(() => { const E = window.__TC3D.api('economy'), b = E.businesses().filter((x) => !x.owned && x.available && x.group === 'biz').sort((p, q) => p.price - q.price)[0]; return b && { id: b.id, x: b.door ? b.door[0] : b.x, z: b.door ? b.door[1] : b.z, name: b.name }; });
  ok('רחוק מהעסק — אין כפתור קנייה', !(await ev((id) => window.__TC3D.api('economy').canBuyHere(id), biz.id)), JSON.stringify(biz));
  await key('KeyP');
  await ev((b) => { const T = window.__TC3D, P = T.api('player'); if (P.vehicle()) { P.exit(); T.step(150); } P.teleport(b.x, b.z, 0); T.step(60); }, biz);
  await openCat('biz'); await click('[data-id="st_more"]');
  await ev((id) => { const e = document.querySelector(`.tcui [data-id="${id}"]`) || document.querySelector(`.tcui [data-id$="${id}"]`); if (e) e.scrollIntoView({ block: 'center' }); }, biz.id);
  await click(`.bz-card[data-id$="${biz.id}"]`); await click('.bz-buy');
  ok('קנינו עסק', (await ev(() => window.__TC3D.api('economy').businesses().filter((b) => b.owned).length)) === 1);
  await ev(() => { window.__TC3D.api('economy').unlock('garage'); window.__TC3D.api('economy').unlock('garage_upgrades'); window.__TC3D.step(5); });
  await openCat('vehicles');
  const cars0 = await ev(() => window.__TC3D.api('economy').ownedVehicles().length);
  await click('.st-item');
  ok('שורת רכב — אל המוסך', (await app()) === 'garage', String(await app()));
  await click('[data-id="g_dealer"]'); if (!(await ev(() => window.__TC3D.state().ui.hall))) await ev(() => window.__TC3D.api('ui').carHall({})); // הקנייה במסך הרכבים
  await click('.ch-card:not(.own):not(.lock):not(.poor)'); await click('.ch-buy'); await key('KeyE');
  ok('קנינו רכב', (await ev(() => window.__TC3D.api('economy').ownedVehicles().length)) === cars0 + 1);
  const toasts2 = await ev(() => window.__toasts.filter((t) => t.includes('הדברים שלי')).length);
  ok('ההודעה הגיעה פעם אחת בלבד', toasts2 === 1, String(toasts2));

  // ===== 5. מה רואים אחרי כל הקניות =====
  await openStuff();
  const c1 = await counts();
  ok('המספרים בקטגוריות עלו', Number(c1.biz) >= 2 && Number(c1.vehicles) >= 1 && Number(c1.licences) >= 1 && Number(c1.clothes) >= 1 && Number(c1.gear) >= 1 && Number(c1.shops) >= 3, JSON.stringify(c1));
  const worth = await ev(() => document.querySelector('.tcui .st-stats .bz-stat.gold b').textContent);
  ok('השווי הכולל גדול מאפס', Number(worth.replace(/[^\d]/g, '')) > 0, worth);
  await shot('3_full');
  for (const k of ['biz', 'home', 'vehicles', 'licences', 'clothes', 'gear', 'shops', 'prizes']) {
    await openCat(k);
    const r = await rows();
    if (k !== 'prizes') ok(`${k}: יש שורות`, r.length > 0, r.slice(0, 3).map((x) => x.text).join(' | ').slice(0, 160));
    await shot('4_' + k);
  }
  const fit = await ev(() => [...document.querySelectorAll('.tcui .phone .pbody .st-item, .tcui .phone .pbody .st-side')].filter((e) => e.scrollWidth > e.clientWidth + 1).length);
  ok('שום שורה לא גולשת לרוחב', fit === 0, String(fit));
  // פעולות מהשורות
  await openCat('biz');
  const bizRow = (await rows()).find((r) => r.id.startsWith('st_b_'));
  await click(`[data-id="${bizRow.id}"]`);
  ok('שורת עסק — מסך העסק', (await app()) === 'bizinfo');
  await key('Backspace');
  ok('חזרה מהעסק — אל הקטגוריה', (await app()) === 'stuffcat');
  await openCat('clothes');
  const worn = () => ev(() => JSON.stringify(window.__TC3D.api('player').wardrobe.worn()));
  const w0 = await worn(); await click('.st-item'); const w1 = await worn(); await click('.st-item'); const w2 = await worn();
  ok('בגד: לחיצה מורידה / לובשת', w0 !== w1 && w1 !== w2, `${w0} → ${w1}`);
  await openCat('licences');
  await click('[data-id="st_l_BOAT-B"]');
  ok('רישיון שאין — ה-GPS אל המקום שמשיגים אותו', !!(await ev(() => window.__TC3D.api('ui').gps())), JSON.stringify(await ev(() => { const g = window.__TC3D.api('ui').gps(); return g && g.label; })));
  await click('[data-id="st_l_FISH-A"]');
  ok('רישיון שיש — יומן הדגים, בלשונית הרישיונות', (await app()) === 'fish' && /רישיונות/.test(await body()) && !!(await ev(() => document.querySelector('.tcui .fj-lic'))));
  await openCat('gear'); await click('.st-item');
  ok('ציוד דיג — יומן הדגים', (await app()) === 'fish');
  // "תביאו לי": עומדים במוסך
  await key('KeyP');
  await ev(() => { const T = window.__TC3D, p = T.api('world').poi('garage_turbo'), P = T.api('player'); if (P.vehicle()) { P.exit(); T.step(150); } P.teleport(p.x, p.z, 0); T.step(120); });
  await openCat('vehicles');
  const side = await ev(() => [...document.querySelectorAll('.tcui .st-side')].map((e) => e.textContent));
  await page.locator('.st-side', { hasText: 'תביאו לי' }).last().click(); await tick(30);
  ok('"תביאו לי" — יוצאים ברכב', !!(await ev(() => window.__TC3D.api('player').vehicle())), side.join(' | '));

  // ===== 6. שמירה, רענון, טעינה =====
  if (await app()) await key('KeyP');
  await ev(() => { window.__TC3D.save("slot3"); });
  await openStuff(); const c2 = await counts();
  await page.close();
  await open();
  await ev(() => { window.__TC3D.load('slot3'); window.__TC3D.step(60); });
  await openStuff();
  const c3 = await counts();
  ok('אחרי שמירה, רענון וטעינה — אותם מספרים', JSON.stringify(c2) === JSON.stringify(c3), `${JSON.stringify(c2)} / ${JSON.stringify(c3)}`);
  await openCat('shops');
  ok('הקניות נשמרו עם שם החנות', (await rows()).length >= 2, (await rows()).map((r) => r.text).join(' | ').slice(0, 200));

  // ===== 7. שמירות ישנות =====
  for (const f of ['v203_start', 'v204_middle', 'v204_end']) {
    const x = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'save', 'fixtures', f + '.json'), 'utf8'));
    if (await app()) await key('KeyP');
    await ev((raw) => { localStorage['tc3d.save.old'] = raw; window.__TC3D.load('old'); window.__TC3D.step(40); }, x.raw);
    await openStuff();
    const c = await counts();
    let fine = Object.keys(c).length === 8;
    for (const k of Object.keys(c)) { await openCat(k); fine = fine && (await app()) === 'stuffcat'; }
    ok(`שמירה ישנה ${f} נטענת, וכל הקטגוריות נפתחות`, fine, JSON.stringify(c));
    const st = JSON.parse(x.raw).systems.city || {}, want = ['mall', 'inside', 'terminal'].reduce((a, k) => a + ((st[k] && st[k].bag) || []).length, 0);
    ok(`${f}: רק הקניות שבשמירה (לא מהמשחק שלפני הטעינה)`, Number(c.shops) === want, `${c.shops} / ${want}`);
  }
  await openStuff(); await shot('5_old_save');
  ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 600)); }
await browser.close(); server.close();
console.log(`צילומים: ${SHOTS}`);
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר');
process.exit(bad ? 1 : 0);
