#!/usr/bin/env node
// מסך הקנייה הגדול (src/systems/ui/shop): נפתח ב-F ליד הדלפק, תמונה לכל מוצר, מקשים ועכבר אמיתיים, קנייה כשהמסך נשאר פתוח, ויציאה.
// node tests/ui/shop.mjs [--part=1|2|3] [--shots=<תיקייה>] [--no-build] · TC3D_DIST — בנייה אחרת
//   1 — חנות דיג ומאפייה ברחוב: המסך עצמו · 2 — הקניון, בגדים ותיקים · 3 — כל סוגי החנויות ברחוב: לכל מוצר תמונה והסבר
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { kindOf } from '../../src/systems/ui/shop/art.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1];
const PART = arg('part'), SHOTS = arg('shots'), want = (n) => !PART || PART === String(n);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
if (!process.argv.includes('--no-build') && !process.env.TC3D_DIST && spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }).status) process.exit(1);
let bad = 0; const t0 = Date.now(), ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } }), errors = [], ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms);
  page.setDefaultTimeout(240000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (/תמונת מוצר/.test(m.text())) errors.push(m.text()); });
  await page.goto(server.url + '?test&keys&nosave&nomenu&quality=low&blur=0&tod=12&seed=5');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  await ev(() => { const T = window.__TC3D; T.step(10); T.api('economy').add(20000, 'test'); try { T.api('traffic').setDensity(0); } catch { /* */ } });
  const step = async (n = 4) => { await ev((k) => window.__TC3D.step(k), n); await wait(60); };
  const key = async (k) => { await page.keyboard.press(k); await step(4); };
  const shop = () => ev(() => window.__TC3D.state().ui.shop), money = () => ev(() => window.__TC3D.api('economy').money());
  const pics = async () => { for (let i = 0; i < 80; i++) { const s = await shop(); if (s && s.items.length && s.items.every((q) => q.pic)) return s; await wait(60); } return shop(); };
  const shot = async (n, size) => { if (!SHOTS) return; if (size) await page.setViewportSize(size); await pics(); await ev(() => { window.__TC3D.step(1); window.__TC3D.render(); }); await wait(350); await page.screenshot({ path: `${SHOTS}/${n}.png` }); if (size) await page.setViewportSize({ width: 1366, height: 768 }); };
  const enter = (b) => ev(async (brand) => { const T = window.__TC3D, I = T.api('city').inside(); if (I.inside()) { I.exit(); for (let i = 0; i < 300 && I.state() !== 'out'; i++) { T.step(2); await new Promise((r) => setTimeout(r, 15)); } } await I.enter(brand); for (let i = 0; i < 500 && !I.inside(); i++) { T.step(2); await new Promise((r) => setTimeout(r, 15)); } T.step(6); return I.inside(); }, b);
  const counter = async () => { await ev(() => { const T = window.__TC3D, I = T.api('city').inside(), a = I.actions()[0]; T.api('ui').closeChoice(); I.walkTo(a.x, a.z); T.step(4); }); await key('KeyF'); };
  // כל המוצרים: תמונה שמתאימה לשם (לא שקית כללית), ושם
  const full = (s) => s.items.filter((q) => !q.pic || !q.name);
  const fits = async () => ev(() => { const L = [...document.querySelectorAll('.tcui .sh-card')], P = document.querySelector('.tcui .sh-panel').getBoundingClientRect(); return { cards: L.length, cut: L.filter((e) => e.querySelector('.nm').scrollWidth > e.clientWidth + 1).length, in: P.left >= 0 && P.top >= 0 && P.right <= innerWidth + 1 && P.bottom <= innerHeight + 1, buy: document.querySelector('.tcui .sh-buy').getBoundingClientRect().bottom <= innerHeight, w: Math.round((P.width / innerWidth) * 100), h: Math.round((P.height / innerHeight) * 100) }; });

  if (want(1)) {
    await ev(() => { const F = window.__TC3D.api('fishing'); return F.load ? F.load().then(() => 1) : 0; }); await step(20);
    await ev(() => { const F = window.__TC3D.api('fishing'); for (const [id, name] of [['FS-SE-03', 'דניס'], ['FS-SE-03', 'דניס']]) F.land({ id, name, size: 1, len: 40, kg: 1, value: 58, keep: true }, { water: 'shore' }); });
    ok('נכנסים לחנות דיג', await enter('coastfishing')); await counter(); let s = await pics();
    ok('F ליד הדלפק פותח מסך קנייה גדול', !!s && s.items.length > 15, s && `${s.items.length} כרטיסים`);
    const f = await fits(); ok('המסך גדול, ונכנס כולו ב-1366×768', f.in && f.buy && f.w > 70 && f.h > 75 && !f.cut, JSON.stringify(f)); await shot('1_fishing');
    ok('הכול במסך אחד: מכירת הדגים, חכות, פיתיונות, ציוד ורישיונות', ['הדגים שלך', 'חכות', 'פיתיונות', 'ציוד', 'רישיונות'].every((g) => s.items.some((q) => q.group === g)), [...new Set(s.items.map((q) => q.group))].join(' | '));
    ok('לכל מוצר תמונה, מחיר או מצב, והסבר', !full(s).length && s.items.every((q) => (q.price != null || q.state) && (q.note || q.state || q.group === 'הדגים שלך' || q.group === 'רישיונות')), s.items.filter((q) => !q.note).map((q) => q.name).join(', '));
    ok('מתחילים על מכירת הדגים', /למכור את הדגים/.test(s.cur) && /למכור את כולם/.test(s.buy), `${s.cur} / ${s.buy}`);
    let m = await money(); const c0 = s.cur; await key('ArrowDown'); await key('ArrowDown'); s = await shop(); ok('החצים מזיזים את הבחירה, והפרטים מתחלפים', s.cur !== c0 && (await money()) === m, s.cur);
    await key('KeyA'); const s2 = await shop(); ok('גם A מזיז', s2.cur !== s.cur, s2.cur);
    const wi = s2.items.findIndex((q) => q.name === 'תולעת ים'), card = page.locator('.tcui .sh-card').nth(wi); await card.click(); await step(); s = await shop();
    ok('לחיצת עכבר בוחרת בלי לקנות', s.cur === 'תולעת ים' && (await money()) === m, s.say + ' / ' + s.items[wi].note); await shot('2_worm');
    await key('KeyF'); s = await shop(); ok('F קונה, המסך נשאר פתוח על אותו מוצר', !!s && s.cur === 'תולעת ים' && (await money()) === m - s.items[wi].price && s.items[wi].count > 0, s && `₪${m - (await money())} · יש ${s.items[wi].count} · ${s.msg}`);
    ok('הודעה על הקנייה בתוך המסך', !!s && /תולעת ים/.test(s.msg), s && s.msg); m = await money();
    await page.locator('.tcui .sh-buy').click(); await step(); ok('כפתור הקנייה בעכבר', (await money()) === m - s.items[wi].price); await shot('3_bought');
    m = await money(); await key('Digit3'); s = await shop(); ok('מספר רק בוחר: הבחירה זזה, ולא שולם כלום', (await money()) === m && s.cur === s.items.find((q) => q.i === 2)?.name, s.cur);
    await key('Digit1'); ok('מקש 1 בוחר את מכירת הדגים', (await money()) === m); await key('KeyF'); await step(20); ok('ו-F מוכר, והמסך נסגר כדי לראות', (await money()) > m && !(await shop()), `+₪${(await money()) - m}`); await step(400);
    await counter(); s = await shop(); await key('KeyM'); const mo = await ev(() => window.__TC3D.state().ui.open); ok('M לא פותח מפה מתחת למסך', !!(await shop()) && !mo); await key('KeyE'); ok('E יוצא', !(await shop()) && (await ev(() => window.__TC3D.api('city').inside().menu())) === null);
    const p0 = await ev(() => window.__TC3D.api('city').inside().pos()); await page.keyboard.down('KeyS'); await step(40); await page.keyboard.up('KeyS'); const p1 = await ev(() => window.__TC3D.api('city').inside().pos()); ok('אחרי היציאה הולכים כרגיל', Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.3);
    await counter(); await key('Escape'); ok('גם Esc יוצא, בלי לעצור את המשחק', !(await shop()) && (await ev(() => window.__TC3D.state().ui.menu !== true && !window.__TC3D.state().ui.menuKind)));
    ok('נכנסים למאפייה', await enter('bakery')); await counter(); s = await pics(); ok('מאפייה: כל המוצרים בתמונות', !full(s).length && s.items.length >= 6, s.items.map((q) => q.name).join(', ')); await shot('4_bakery', { width: 1280, height: 720 });
    await ev(() => { const E = window.__TC3D.api('economy'); E.spend(E.money() - 5, 'test'); window.__TC3D.step(8); }); await wait(60); s = await shop(); ok('אין מספיק כסף: כתוב כמה חסר', /חסרים לך/.test(s.buy), s.buy);
    m = await money(); await key('Enter'); ok('Enter בלי כסף: לא קונים, והמסך נשאר', (await money()) === m && !!(await shop()), (await shop() || {}).msg);
  }
  if (want(2)) {
    await ev(() => window.__TC3D.api('economy').add(20000, 'test')); // חלק 1 נגמר עם ₪5 בארנק
    ok('נכנסים לקניון', await ev(async () => { const T = window.__TC3D, M = T.api('city').mall(); await M.enter(); for (let i = 0; i < 500 && !M.inside(); i++) { T.step(2); await new Promise((r) => setTimeout(r, 20)); } T.step(10); return M.inside(); }));
    const at = async (re) => { await ev((q) => { const T = window.__TC3D, M = T.api('city').mall(), a = M.actions().find((x) => new RegExp(q).test(x.id)); T.api('ui').closeChoice(); M.walkTo(a.x, a.z, 0, a.lv || 0); T.step(4); }, re); await key('KeyF'); return pics(); };
    const ids = await ev(() => window.__TC3D.api('city').mall().actions().filter((a) => /^(shop|food|dept)-|^super/.test(a.id) && !a.lv).map((a) => a.id)); let miss = [], n = 0, off = [];
    for (const id of ids) { const s = await at('^' + id + '$'); if (!s) { off.push(id); continue; } n += s.items.length; miss.push(...full(s).map((q) => q.name)); if (/fishing|dept-clothes|haircut|eyes|sole/.test(id)) await shot('5_mall_' + id, id === 'dept-clothes' ? { width: 1920, height: 1080 } : null); }
    ok('בכל חנויות הקניון נפתח המסך הגדול', !off.length && ids.length > 14, `${ids.length} דלפקים, ${n} מוצרים${off.length ? ' · בלי: ' + off : ''}`); ok('בקניון: לכל מוצר תמונה', !miss.length, miss.join(', '));
    let s = await at('^dept-clothes$'); const i = s.items.findIndex((q) => q.price != null && q.state == null && q.name !== s.cur), m = await money(); await page.locator('.tcui .sh-card').nth(i).click(); await step(); s = await shop(); ok('בגד: "לקנות וללבוש"', /לקנות וללבוש/.test(s.buy), `${s.cur} / ${s.buy}`);
    await key('KeyF'); await step(20); ok('קונים בגד: שולם, המסך נסגר, ויוסף נראה במראה', (await money()) < m && !(await shop())); for (let k = 0; k < 60; k++) { await step(6); if (!(await ev(() => window.__TC3D.api('player').wardrobe.busy()))) break; }
    s = await at('^food-icecream$'); await key('KeyF'); s = await pics(); ok('אוכל: אחרי הקנייה שואלים איפה לאכול, גם זה בתמונות', !!s && /איפה/.test(s.title) && s.items.length === 2, s && s.title); await shot('6_eat');
  }
  if (want(3)) {
    const brands = (process.env.BRANDS || '').split(',').filter(Boolean), L = brands.length ? brands : [...new Set(await ev(() => window.__TC3D.api('city').inside().doors().map((d) => d.brand)))]; const gen = [], none = [], off = []; let n = 0;
    for (const b of L) { if (!(await enter(b))) { off.push(b); continue; } await counter(); const s = await pics(); if (!s) { off.push(b); continue; } n += s.items.length; for (const q of s.items) { if (!q.pic) none.push(q.name); if (!q.group && !kindOf(q.name)) gen.push(q.name); } if (/bags|hats|homeware|judaica|toys|taxi/.test(b)) await shot('7_' + b); }
    ok('בכל חנות ברחוב נפתח המסך הגדול', !off.length && L.length > 5, `${L.length} חנויות, ${n} מוצרים${off.length ? ' · בלי: ' + off : ''}`); ok('לכל מוצר תמונה', !none.length, none.join(', ')); ok('התמונה לפי המוצר, לא שקית כללית', !gen.length, gen.join(', '));
  }
  ok('אין שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
await browser.close(); server.close?.(); console.log(`${bad ? `נכשלו ${bad}` : 'הכול עבר.'} (${((Date.now() - t0) / 1000).toFixed(0)} שנ׳)`); process.exit(bad ? 1 : 0);
