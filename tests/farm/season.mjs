#!/usr/bin/env node
// עונת גידול אחת שלמה, רק במקשים (גם בטלפון: חצים ו-Enter): לקנות זרעים → לחרוש → לזרוע → להשקות → לנסוע ולישון בבית עד שגדל → לקצור → למכור.
// ובסוף החשבון: כמה הרווחנו בעונה, מול עסק באותו זמן. המעבר בין מקומות רחוקים — בקפיצה. --no-build · --shots=<תיקייה> (ארבע תמונות)
import path from 'node:path';
import fs from 'node:fs';
import { start, ok, arg, shop, keyShop } from './lib.mjs';
const OUT = arg('shots', null); if (OUT) fs.mkdirSync(OUT, { recursive: true });
const S = await start({ query: `quality=${arg('q', 'low')}&tod=9`, viewport: OUT ? { width: 1280, height: 720 } : { width: 960, height: 540 } }), { page, step, key } = S, E = (f, a) => page.evaluate(f, a);
const ID = 'D1-F4', prompt = () => E(() => { const e = document.querySelector('.actprompt'); return e && e.classList.contains('on') ? e.textContent : ''; });
const money = () => E(() => __F.A('economy').money()), plot = () => E((k) => __F.pl(k), ID), abs = () => E(() => { const s = __TC3D.state(); return (s.day - 1) * 1440 + s.tod * 60; });
// בטלפון: חץ למטה עד הכפתור, ו-Enter
const pick = async (id) => { for (let i = 0; i < 40; i++) { await page.waitForTimeout(40); if (await E(() => { const f = document.querySelector('.phone .focus'); return f && f.dataset.id; }) === id) { await key(page, 'Enter'); await page.waitForTimeout(120); return true; } await key(page, 'ArrowDown'); } return false; };
const work = async (n) => { await key(page, 'KeyF'); await step(page, n); };
const at = (u, v, h = 0) => E(([a, b, c]) => { __F.go(a, b, c); __F.st(30); }, [u, v, h]);
const m0 = await money(), t0 = await abs();
await at(22, 25.5); await key(page, 'KeyF'); await page.waitForTimeout(400); ok('זרעי בצל, במקלדת בלבד', await keyShop(page, key, 'זרעי בצל') && await money() === m0 - 40, `${m0} → ${await money()}`); await key(page, 'KeyE'); await page.waitForTimeout(200);
await at(110, 97); await work(620); ok('חרשנו', (await plot()).phase === 'plowed'); await step(page, 10);
await key(page, 'KeyF'); await page.waitForTimeout(400); ok('בחרנו בצל במקלדת', await pick('sow_onion')); await step(page, 480); ok('זרענו', (await plot()).phase === 'sown'); await step(page, 10);
await work(420); ok('השקינו', (await plot()).phase === 'growing', 'עוד ' + (await plot()).left + ' שנ׳');
// נוסעים ברכב על דרך החורש
const l0 = (await plot()).left; await E(() => { const [x, z] = [1960, 88.2]; const v = __F.A('vehicles').spawn('pickup', { x, z, heading: -Math.PI / 2 - 0.06 }, { driver: 'none' }); __F.A('player').teleport(x, z + 3, 0); __F.st(20); __F.A('player').enter(v); __F.st(260); });
await page.keyboard.down('KeyW'); await step(page, 360); await page.keyboard.up('KeyW'); const l1 = (await plot()).left; ok('נוסעים, וזה גדל בינתיים', l0 - l1 >= 9, `${l0} → ${l1}`);
await E(() => { __F.A('player').exit(); __F.st(200); });
// ישנים 4 שעות בבית: F ליד המיטה, חצים ו-Enter
await E(() => { const H = __F.A('home'), i = H.info ? H.info() : null, d = i && i.door; if (d) __F.A('player').teleport(d.x, d.z, 0); __F.st(20); H.enter(); }); await page.waitForTimeout(600); await step(page, 60);
const bed = await E(() => { const H = __F.A('home'); const r = H.goToAction('sleep'); __F.st(5); return { r: !!r, in: H.inside() }; });
await key(page, 'KeyF'); await page.waitForTimeout(250); const opts = await E(() => [...document.querySelectorAll('.choice button')].map((b) => b.textContent)); const i4 = opts.findIndex((t) => /4 שעות/.test(t));
await key(page, 'Digit' + (i4 + 1)); await step(page, 5); await page.waitForTimeout(200);
const p4 = await plot(); ok('ישנו 4 שעות במיטה, והשדה מוכן', p4.phase === 'ready', JSON.stringify({ bed, i4, left: p4.left, phase: p4.phase })); 
await E(() => { __F.A('home').exit(); __F.st(30); });
await at(110, 97); ok('הנחיה לקצור', /לקצור/.test(await prompt()), await prompt()); await work(400); ok('10 שקים', await E(() => __F.A('farm').info().bag.onion) === 10);
await at(-128, 10.5); await key(page, 'KeyF'); await page.waitForTimeout(400); const m1 = await money(); await keyShop(page, key, 'שקי בצל'); await key(page, 'KeyE'); const m2 = await money(), t1 = await abs();
// ישנו 4 שעות במיטה, ולכן "יום טוב" (home/mine/days.js): עוד 6% — 220 ועוד 13
ok('מכרנו במחיר מלא, ועם התוספת של יום טוב', m2 - m1 === 220 + 13, `${m2 - m1} ₪`);
const net = m2 - m0, game = t1 - t0, grow = 210, biz = await E(() => __F.A('economy').businesses().filter((b) => b.id !== 'farmshop').map((b) => b.income));
const per = net / (game / 60), top = Math.max(...biz);
ok('העונה משתלמת', net === 180 + 13, `רווח ${net} ₪ בעונה (${Math.round(game)} דקות משחק; הגידול עצמו ${grow})`);
ok('חלקה אחת מרוויחה פחות מהעסק הגדול לאותה שעה', per > 5 && per < top, `${per.toFixed(0)} ₪ לשעת משחק, מול ${top} בעסק הגדול`);
ok('בלי שגיאות', !S.errors.length, S.errors.slice(0, 2).join('|')); ok('בלי גיבוי', await E(() => __TC3D.statuses().farm) === 'ok');
await S.end();
