#!/usr/bin/env node
// הרשת נתקעת בזמן הכניסה (הקובץ לא מגיע, ואין שגיאה) — בכל מקום שנטען דרך core/interior_loader.js: הקניון, הטרמינל, עסק,
// בית הכנסת, מגדל הרקיע והמוסך. אחרי ~25 שנ' השליטה והמסך חוזרים עם הודעה, וכשהרשת חוזרת הכניסה הבאה עובדת.
// (מבני city/rooms — ‏rooms_stall.mjs.) צריך dist בנוי (או TC3D_DIST).
//   node tests/city/enter_stall.mjs [--ids=mall,terminal,shop,synagogue,skytower,garage] [--max=75]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const IDS = opt('ids', 'mall,terminal,shop,synagogue,skytower,garage').split(','), MAX = Number(opt('max', 75));
let fails = 0;
const ok = (name, cond, info = '') => { if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const id of IDS) {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 180 } }), page = await ctx.newPage();
    const errs = [], held = [];
    let hold = false;
    page.on('pageerror', (e) => errs.push(e.message));
    await ctx.route(/\/assets\//, (r) => { if (hold) held.push(r); else r.continue(); }); // גם מה שה-Worker מבקש
    await page.goto(`${server.url}?test&realidle&nosave&nomenu&quality=low&tod=12`);
    await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
    await page.evaluate((id) => {
      const T = window.__TC3D, C = T.api('city'), G = T.api('growth').interior;
      const P = { mall: () => C.mall(), terminal: () => C.terminal(), shop: () => C.inside(), synagogue: () => C.synagogue(), skytower: () => C.skytower(), garage: () => G() }[id];
      window.IN = () => { const I = P(); return !!(I.inside && I.inside()) || (typeof I.state === 'function' && I.state() === 'in'); };
      window.GO = async () => { const I = P(); return id === 'shop' ? I.enter(window.SHOP || (window.SHOP = I.doors ? I.doors()[0] : 'sunbeak')) : I.enter(); };
      window.TOASTS = [];
      new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.textContent) window.TOASTS.push(n.textContent.trim().slice(0, 90)); }).observe(document.body, { childList: true, subtree: true });
      window.ST = () => ({ in: window.IN(), ctl: T.api('player').controlEnabled() });
      // בית הכנסת: הקוד של הפנים נטען כבר מ-260 מ' — כאן נבדקת הבנייה עצמה
      if (id === 'synagogue') { const c = P().curb ? P().curb() : null; if (c) T.api('player').teleport(c.x, c.z, 0); T.step(60); }
    }, id);
    await page.waitForTimeout(id === 'synagogue' ? 2500 : 200);
    hold = true;
    const t0 = Date.now(), sec = () => (Date.now() - t0) / 1000;
    await page.evaluate(() => { window.RES = 'pending'; window.TOASTS.length = 0; window.GO().then((v) => { window.RES = v; }, (e) => { window.RES = 'נזרק: ' + e.message; }); });
    let s;
    do { await page.waitForTimeout(400); s = await page.evaluate(() => ({ ...window.ST(), res: window.RES })); } while (s.res === 'pending' && sec() < MAX);
    const t = sec().toFixed(1), n = held.length;
    if (!n && s.in) { ok(`${id}: אין מה להיתקע — הכול כבר נטען`, true, t + ' שנ׳'); await ctx.close(); continue; }
    await page.waitForTimeout(700);
    const say = await page.evaluate(() => window.TOASTS.filter((x) => /להיכנס|נתקעה/.test(x)));
    ok(`${id}: השליטה חוזרת לבד בתוך 35 שנ׳`, s.res === false && s.ctl && !s.in && t < 35, `${t} שנ׳ · ${n} קבצים תקועים · ${JSON.stringify(s)}`);
    ok(`${id}: יש הודעה לשחקן`, say.length > 0, say[0] || '');
    hold = false;
    for (const r of held.splice(0)) await r.continue().catch(() => {});
    await page.waitForTimeout(1500);
    const c = await page.evaluate(async () => { const v = window.RES === 'pending' ? 'עוד מחכה' : await window.GO(); return { v, ...window.ST() }; });
    ok(`${id}: הרשת חזרה — הכניסה הבאה עובדת`, c.v === true && c.in, JSON.stringify(c));
    ok(`${id}: בלי שגיאות`, !errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
} finally { await browser.close(); await server.close(); }
console.log(fails ? `${fails} נכשלו` : 'הכול עבר');
process.exit(fails ? 1 : 0);
