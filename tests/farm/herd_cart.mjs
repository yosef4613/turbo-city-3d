#!/usr/bin/env node
// קניית חיות במסך הגדול (צילום של הדגם עצמו), ועגלה: לקנות, לרתום חיה אחת, לנסוע במקשים, לרדת, להתיר; ומה שבאפליקציה. --no-build [--part=1|2] [--shots=]
import path from 'node:path';
import fs from 'node:fs';
import { start, ok, arg, shop, clickShop } from './lib.mjs';
const part = Number(arg('part', 0)), dir = arg('shots', null); if (dir) fs.mkdirSync(dir, { recursive: true });
const S = await start({ query: 'quality=low&tod=11', viewport: { width: 1280, height: 720 } }), { page, step, key } = S, E = (f, a) => page.evaluate(f, a);
const prompt = () => E(() => { const e = document.querySelector('.actprompt'); return e && e.classList.contains('on') ? e.textContent : ''; }), snap = async (n) => { if (dir) await page.screenshot({ path: path.join(dir, n + '.png') }); };
const cart = () => E(() => __F.A('farm').herd().cart.state());
await E(() => { __F.go(22, 25.5); __TC3D.step(30); __F.A('economy').add(5000, 'test'); });
const openShop = async () => { await E(() => __F.go(22, 25.5)); await step(page, 30); await key(page, 'KeyF'); await page.waitForFunction(() => { const s = __TC3D.state().ui.shop; return !!s && s.items.every((q) => q.pic); }, null, { timeout: 15000, polling: 100 }).catch(() => {}); };
await openShop();
if (part !== 2) {
  const it = (await shop(page)).items.filter((q) => q.group === 'חיות לחווה'); ok('במסך הגדול: שמונה מינים ועגלה', it.length === 9 && ['פרה', 'כבשה', 'עז', 'סוס', 'סוס עבודה', 'חמור', 'תרנגולת', 'ברווז', 'עגלה'].every((n) => it.some((q) => q.name === n)), it.map((q) => q.name).join());
  for (const n of ['עז', 'חמור', 'ברווז']) { await page.locator('.sh-card').filter({ has: page.locator('.nm').getByText(n, { exact: true }) }).scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await E(() => { for (let i = 0; i < 4; i++) __TC3D.render(); }); } // כרטיס מצטלם רק כשרואים אותו
  const P = await E(() => { const H = __F.A('farm').herd(); return ['cow', 'sheep', 'goat', 'horse', 'draft', 'donkey', 'hen', 'duck'].map((k) => { const c = H.photo.blob(k, Math.min(H.rules.of(k).length, 13)); if (!c) return k + ' אין'; const d = c.getContext('2d').getImageData(120, 80, 240, 200).data, s = new Set(); for (let i = 0; i < d.length; i += 40) s.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return s.size; }); });
  ok('לכל חיה צילום אמיתי של הדגם', P.every((n) => n > 25), P.join());
  const m0 = await E(() => __F.A('economy').money()); await clickShop(page, step, 'כבשה'); await snap('shop_animals');
  ok('קנינו כבשה: הכסף ירד, והיא במכלאה', await E(() => __F.A('economy').money()) === m0 - 420 && await E(() => { const H = __F.A('farm').herd(); return H.sim.list.filter((a) => a.k === 'sheep').length === 5 && H.rules.of('sheep').length === 5; }));
  for (let i = 0; i < 3; i++) await clickShop(page, step, 'כבשה'); ok('עד שמונה, ואז אין מקום', (await shop(page)).items.find((q) => q.name === 'כבשה').state === 'המכלאה מלאה');
  await key(page, 'KeyE'); await page.waitForTimeout(150);
  // האפליקציה
  await E(() => { __F.go(0, 95); __F.A('ui').openPhone('farm'); }); await step(page, 5); await page.waitForTimeout(400); const t = await E(() => __F.A('farm').herdTodo()); ok('מה מחכה לטיפול', t.length >= 3 && t.every((q) => q.title && q.sub && Number.isFinite(q.x)), t.map((q) => q.title + ': ' + q.sub).join(' | '));
  ok('וזה כתוב באפליקציה', await page.locator('text=ביצים לאסוף').count() > 0); await snap('app');
}
if (part !== 1) {
  await clickShop(page, step, 'עגלה'); ok('קנינו עגלה', (await cart()).owned && (await shop(page)).items.find((q) => q.name === 'עגלה').state === 'כבר שלך'); await key(page, 'KeyE'); await page.waitForTimeout(150);
  await E(() => { __F.go(29.4, 171.5, 1.57); for (let i = 0; i < 6; i++) __TC3D.step(3); }); ok('F ליד העגלה: לרתום', /לרתום את העגלה/.test(await prompt()), await prompt()); await snap('cart_empty');
  await key(page, 'KeyF'); await page.waitForTimeout(500); await E(() => { for (let i = 0; i < 4; i++) __TC3D.render(); }); const c = await shop(page); ok('בוחרים את מי, עם תמונות', !!c && c.side && c.items.length === 4, JSON.stringify(c && c.items.map((q) => q.name + ' ' + q.note))); await snap('cart_pick');
  await key(page, 'Enter'); await step(page, 30); ok('הסוס יוצא מהחצר והולך לעגלה', (await cart()).coming); await E(() => { for (let i = 0; i < 3; i++) __TC3D.render(); }); await snap('cart_come');
  for (let i = 0; i < 16 && (await cart()).coming; i++) await step(page, 90); const y = await cart(); ok('רתום. חיה אחת בלבד', !y.coming && y.yoke && await E(() => __F.A('farm').herd().sim.list.filter((a) => a.st === 7).length) === 1, JSON.stringify(y));
  await step(page, 10); await key(page, 'KeyF'); await page.waitForTimeout(200); await key(page, 'Enter'); await step(page, 70); ok('עלינו', (await cart()).riding && /לרדת/.test(await prompt()) && await page.locator('text=לנהוג בעגלה').count() > 0, await prompt());
  await page.keyboard.down('KeyW'); await step(page, 200); await E(() => { for (let i = 0; i < 30; i++) __TC3D.render(); }); await snap('cart_ride'); const r1 = await cart(); ok('נוסעים קדימה, מהשביל אל הדרך', r1.v < 163 && r1.s > 3, JSON.stringify(r1));
  await page.keyboard.down('KeyA'); await step(page, 100); await page.keyboard.up('KeyA'); const r2 = await cart(); ok('פונים שמאלה (מערבה)', r2.h > r1.h + 0.3 || r2.h < r1.h - 5, JSON.stringify(r2)); await E(() => { for (let i = 0; i < 40; i++) __TC3D.render(); }); await snap('cart_turn');
  { const g = await E(() => { const k = __F.A('farm').site().stock, C = __F.A('farm').herd().cart.C, P = [['sheep', 33, 164, 0], ['horses', 18, 171, 1], ['hens', 12, 151, 1]]; return P.map(([id, u, v, n]) => [id, +k.value('gate:' + id).toFixed(2), n ? C.v < v : C.u < u]); }); ok('שום שער לא נפתח אל תוך הדרך של העגלה', g.every(([, v, out]) => (out ? v > -0.02 : v < 0.02)), JSON.stringify(g)); ok('למטה כתוב "בעגלה", ובלי "כניסה לרכב"', await E(() => document.querySelector('.footbox').textContent.includes('בעגלה')) && !(await page.locator('text=כניסה לרכב').isVisible().catch(() => false))); }
  await step(page, 700); await page.keyboard.up('KeyW'); const r3 = await cart(); ok('לא עוברים גדר ולא יוצאים מהחווה', r3.u > -156 && r3.u < 158 && r3.v > 14.5 && r3.v < 206, JSON.stringify(r3)); const calls = await E(() => { __TC3D.render(); return __F.A('farm').herd().sim.calls; }); ok('עם העגלה: עד 5 קריאות לחיות', calls <= 5, String(calls));
  await page.keyboard.down('KeyS'); await step(page, 120); await page.keyboard.up('KeyS'); await step(page, 60); await key(page, 'KeyE'); await step(page, 30); const p = await E(() => { const q = __F.A('player').position(), c = __F.A('farm').herd().cart.C, [x, z] = __F.W(c.u, c.v); return { d: Math.hypot(q.x - x, q.z - z), foot: __F.A('player').mode(), pup: __F.A('player').puppetOn(), ctl: __F.A('player').controlEnabled() }; }); ok('E — יורדים, ועומדים ליד העגלה', !(await cart()).riding && p.d < 2.5 && p.foot === 'foot' && !p.pup && p.ctl, JSON.stringify(p));
  const x0 = await E(() => __F.A('player').position().x + __F.A('player').position().z); await page.keyboard.down('KeyW'); await step(page, 60); await page.keyboard.up('KeyW'); ok('והולכים כרגיל', Math.abs(await E(() => __F.A('player').position().x + __F.A('player').position().z) - x0) > 0.5);
  await E(() => { __F.go(0, 20); }); await step(page, 200); await E(() => { __F.go(0, 95); }); await step(page, 30); const z = await cart(); ok('התרחקנו: החיה חוזרת לחצר והעגלה למקום', !z.yoke && z.u === 31.2, JSON.stringify(z));
  { // סוס עבודה (3.5): קונים, רותמים אותו, והוא מושך
    const id = await E(() => { const H = __F.A('farm').herd(), a = H.rules.add('draft'); a.look = 0; H.sim.add('draft', { id: a.id, name: 'ענק', look: 0, seed: 0.4 }); return a.id; }); await E(() => { __F.go(29.4, 171.5, 1.57); for (let i = 0; i < 6; i++) __TC3D.step(3); }); await key(page, 'KeyF'); await page.waitForTimeout(500); await E(() => { for (let i = 0; i < 4; i++) __TC3D.render(); });
    const c5 = await shop(page), nm = c5 && c5.items.find((q) => /סוס עבודה/.test(q.note)); ok('גם סוס העבודה ברשימה לרתימה', !!nm, c5 && c5.items.map((q) => q.name + ' ' + q.note).join()); await key(page, 'KeyE'); await page.waitForTimeout(150); await E((i) => __F.A('farm').herd().cart.harness(i), id);
    for (let i = 0; i < 16 && (await cart()).coming; i++) await step(page, 90); const y5 = await cart(); ok('הוא רתום לעגלה', !y5.coming && y5.yoke === id, JSON.stringify(y5)); await step(page, 10); await key(page, 'KeyF'); await page.waitForTimeout(200); await key(page, 'Enter'); await step(page, 70); await page.keyboard.down('KeyW'); await step(page, 160); await E(() => { for (let i = 0; i < 20; i++) __TC3D.render(); }); await snap('cart_draft'); await page.keyboard.up('KeyW'); const s5 = await cart(); ok('ומושך אותה', s5.riding && Math.hypot(s5.u - y5.u, s5.v - y5.v) > 5, JSON.stringify(s5)); await step(page, 200); await key(page, 'KeyE'); await step(page, 30); await E(() => { __F.go(0, 20); }); await step(page, 200); }
  const sv = await E(() => { const H = __F.A('farm').herd(), d = JSON.parse(JSON.stringify(H.save())); H.load(d); return H.cart.C.owned && JSON.stringify(H.save()) === JSON.stringify(d); }); ok('נשמר', sv);
}
ok('בלי שגיאות', !S.errors.length, S.errors.slice(0, 3).join(' | '));
await S.end();
