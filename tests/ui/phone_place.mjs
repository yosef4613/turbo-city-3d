#!/usr/bin/env node
// בקשת הבעלים 23.12: ליד מקום (המוסך, עסק, הבית, הטרמינל…) — P פותח תמיד את הטלפון, ותפריט המקום נפתח רק ב-F.
// node tests/ui/phone_place.mjs [--no-build] · TC3D_DIST — בנייה אחרת
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if (!process.argv.includes('--no-build') && spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }).status) process.exit(1);
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${server.url}?test=ui&keys&nosave&nomenu&seed=5&tod=12&rq=low&blur=0`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
  const key = async (k) => { await page.keyboard.press(k); await page.evaluate(() => { const T = window.__TC3D; T.input.tap('_'); T.step(7); }); };
  const S = () => page.evaluate(() => { const u = window.__TC3D.state().ui; return { open: u.open, app: u.phoneApp, place: u.place, menu: u.placeOpen, mode: document.querySelector('.tcui .phone') && document.querySelector('.tcui .phone').parentElement.dataset.mode }; });
  const list = await page.evaluate(() => {
    const T = window.__TC3D, W = T.api('world'), E = T.api('economy'), P = T.api('player');
    if (E.unlock) for (const k of ['garage', 'garage_upgrades', 'business']) { try { E.unlock(k); } catch { /* */ } }
    if (P.vehicle()) { P.exit(); T.step(120); }
    const out = [], poi = (id, n) => { const p = W.poi(id); if (p) out.push([n, p.x, p.z]); };
    poi('garage_turbo', 'המוסך של טורבו');
    for (const b of E.businesses() || []) if (Number.isFinite(b.x)) out.push(['עסק: ' + b.name, b.x, b.z]);
    const h = (W.data().pois || []).filter((p) => /home|terminal|mall|hospital|police|radio|tower|market/.test(p.id)); for (const p of h) out.push([p.name || p.id, p.x, p.z]);
    return out;
  });
  let menus = 0, wrong = [], noClose = [], street = []; // street — הנחיית F ברחוב ליד עסק שנכנסים אליו בהליכה (הבעלים: לא צריך כפתור)
  for (const [name, x, z] of list) {
    await page.evaluate(([x, z]) => { const T = window.__TC3D, q = T.api('city').nearestRoad(x, z, 60) || { x, z }; const d = Math.hypot(q.x - x, q.z - z) || 1, k = Math.min(1, 14 / d); T.api('player').teleport(x + (q.x - x) * k, z + (q.z - z) * k, 0); T.step(40); }, [x, z]);
    const s0 = await S();
    await key('KeyP');
    const s1 = await S();
    if (s1.open !== 'phone' || s1.app !== 'home') wrong.push(`${name}: ${JSON.stringify(s1)}`);
    await key('KeyP');
    if ((await S()).open) noClose.push(name);
    if (s0.place) {
      menus++; if (String(s0.place).startsWith('biz:') && !['biz:safari', 'biz:balloons'].includes(s0.place)) street.push(`${name} (${s0.place})`); // המוסך של טורבו מגיע 40 מ׳, גם אל חנות שכנה; הספארי והכדור הפורח — מקומות פתוחים בלי פנים, קונים במקום
      await key('KeyF');
      const s2 = await S();
      const isPhone = s2.open === 'phone';
      if (name.startsWith('המוסך')) ok('F ליד המוסך — תפריט המוסך', isPhone && s2.app === 'garage' && s2.menu === 'garage', JSON.stringify(s2));
      if (isPhone && s2.menu) {
        await key('KeyP');
        const s3 = await S();
        if (s3.open !== 'phone' || s3.app !== 'home' || s3.menu) wrong.push(`${name}, כשהתפריט פתוח: ${JSON.stringify(s3)}`);
        await key('KeyP');
        if ((await S()).open) noClose.push(name + ' (אחרי תפריט)');
        await key('KeyF'); await key('KeyE');
        if ((await S()).open) noClose.push(name + ' (E)');
      } else if (s2.open) await key('Escape');
    }
  }
  ok(`P ליד ${list.length} מקומות — תמיד הטלפון, במסך הבית`, list.length > 3 && !wrong.length, wrong.slice(0, 4).join(' | '));
  ok('P שוב — סוגר את הטלפון; E — סוגר את תפריט המקום', !noClose.length, noClose.slice(0, 4).join(' | '));
  ok('תפריט F ברחוב רק במקום בלי פנים (מ-2.3: לכל הנכסים יש פנים, ונשאר המוסך)', menus >= 1 && !street.length, menus + (street.length ? ' · ' + street.slice(0, 4).join(' | ') : ''));
  // חנות התוצרת של החווה: יש לה פנים. ליד הדלפק F פותח את מסך הקנייה הגדול, ושם גם קונים את החנות (farm/shop.js)
  const farm = await page.evaluate(() => {
    const T = window.__TC3D, F = T.api('farm'), M = F.markets && F.markets().find((m) => m.id === 'A6-MARKET'); if (!M) return null;
    if (T.api('player').vehicle()) { T.api('player').exit(true); T.step(20); } T.api('player').teleport(M.x, M.z, 0); T.step(40); return { prompt: (document.querySelector('.tcui .actprompt.on') || {}).textContent || '', place: T.state().ui.place };
  });
  await key('KeyF'); const fs = await page.evaluate(() => { const e = document.querySelector('.tcui .choice.on'); return { text: e ? e.textContent.replace(/\s+/g, ' ') : '', open: window.__TC3D.state().ui.open }; });
  ok('ליד הדלפק של חנות התוצרת: F פותח את החנות (לא את הטלפון), ואפשר לקנות אותה', !!farm && !farm.place && /לקנות את החנות/.test(fs.text) && fs.open !== 'phone', JSON.stringify({ ...farm, ...fs, text: fs.text.slice(0, 60) }));
  await key('KeyE'); ok('E סוגר את החנות', !(await S()).open && !(await page.evaluate(() => !!document.querySelector('.tcui .choice.on'))));
  // מתוך הטלפון, ליד המוסך: אפליקציית המוסך נפתחת, ו-P סוגר
  const [, gx, gz] = list[0];
  await page.evaluate(([x, z]) => { const T = window.__TC3D; T.api('player').teleport(x, z, 0); T.step(40); T.api('ui').openPhone('garage'); T.step(6); }, [gx, gz]);
  ok('אפליקציית המוסך מתוך הטלפון', (await S()).app === 'garage');
  await key('KeyP');
  ok('P סוגר אותה', !(await S()).open);
  ok('אין שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 300)); }
await browser.close(); server.close();
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר');
process.exit(bad ? 1 : 0);
