#!/usr/bin/env node
// טיפול בחיות ב-F אמיתי: להאכיל, להשקות, ביצים, חליבה, גז, הברשה, ברווזים; הפסקה באמצע, תיק ומכירה, שמירה וטעינה, לילה ברחוק.
// --no-build [--part=1|2] [--shots=<תיקייה>] — גם צילום מאמצע כל פעולה
import path from 'node:path';
import fs from 'node:fs';
import { start, ok, arg, shop, clickShop } from './lib.mjs';
const part = Number(arg('part', 0)), dir = arg('shots', null); if (dir) fs.mkdirSync(dir, { recursive: true });
const S = await start({ query: 'quality=low&tod=11', viewport: dir ? { width: 1280, height: 720 } : { width: 960, height: 540 } }), { page, step, key } = S, E = (f, a) => page.evaluate(f, a);
const prompt = () => E(() => { const e = document.querySelector('.actprompt'); return e && e.classList.contains('on') ? e.textContent : ''; });
const bag = () => E(() => __F.A('farm').info().bag);
await E(() => { __F.go(28, 150); __TC3D.step(30); const H = __F.H = __F.A('farm').herd(); __F.by = (k, i = 0) => H.sim.list.filter((a) => a.k === k)[i];
  // עומדים ליד חיה, מהצד שלה
  __F.beside = (id, d) => { const a = H.sim.byId.get(id); a.st = 0; a.t = 60; a.eat = 0; const u = a.u + Math.cos(a.h) * d, v = a.v - Math.sin(a.h) * d; __F.go(u, v); return [u, v]; }; });
// מפעילים ב-F, מצלמים באמצע, וגומרים
async function act(name, side = 1) {
  const p = await prompt(); await key(page, 'KeyF'); await step(page, 100);
  const mid = await E(() => ({ w: __F.H.work(), a: __F.A('player').action(), q: document.querySelector('.actprompt').textContent }));
  if (dir) { await E((s) => { const P = __F.A('player').position(), W = __F.A('world'), H = P.heading, c = Math.cos(H), q = Math.sin(H), x = P.x + (c * 2.1) * s - q * 0.9 + q * 0.8, z = P.z + (q * 2.1) * s + c * 0.9 - c * 0.8; __F.A('render').setCameraOverride({ x: P.x + c * 2.3 * s - q * 0.7, y: P.y + 1.75, z: P.z + q * 2.3 * s + c * 0.7, lx: P.x + q * 0.6, ly: P.y + 0.85, lz: P.z - c * 0.6, fov: 52 }); void x; void z; for (let i = 0; i < 4; i++) { __TC3D.stepOnly(1); __TC3D.render(); } }, side); await page.screenshot({ path: path.join(dir, name + '.png') }); await E(() => __F.A('render').setCameraOverride(null)); }
  await step(page, 420); return { p, ...mid, end: await E(() => __F.H.work()) };
}
if (part !== 2) {
  await E(() => __F.go(39.5, 155.9)); await step(page, 20); let r = await act('food'); ok('F ליד האבוס: ממלאים חציר, והאבוס מתמלא', /להאכיל/.test(r.p) && r.w && r.w.kind === 'food' && r.a === 'custom' && !r.end && await E(() => __F.H.rules.S.pens.sheep.food > 0.95), JSON.stringify(r));
  await E(() => { for (let i = 0; i < 40; i++) __F.H.sim.step(0.1, null); }); ok('הכבשים והעיזים ניגשות לאבוס', await E(() => __F.H.sim.list.filter((a) => a.K.pen === 'sheep' && (a.next === 4 || a.st === 4)).length >= 2));
  await E(() => __F.go(47.5, 155.6)); await step(page, 20); r = await act('water'); ok('F ליד השוקת: ממלאים מים', /להשקות/.test(r.p) && r.w.kind === 'water' && await E(() => __F.H.rules.S.pens.sheep.water > 0.95), JSON.stringify(r));
  await E(() => __F.go(10, 163.2)); await step(page, 20); const n = await E(() => __F.H.rules.eggs()); r = await act('eggs'); ok('F ליד הקנים: אוספים ביצים לתיק', n > 0 && /לאסוף ביצים/.test(r.p) && (await bag()).egg === n && await E(() => __F.H.rules.eggs()) === 0, `${n} · ${JSON.stringify(await bag())}`);
  await E(() => { __TC3D.render(); }); ok('והקנים ריקים', await E(() => { const s = __F.A('farm').site().stock; for (let i = 0; i < 40; i++) __TC3D.render(); return [0, 1, 2, 3, 4, 5].every((i) => s.value('egg:' + i) === 0); }));
  await E(() => __F.go(14, 160.4)); await step(page, 20); r = await act('grain'); ok('F ליד האבוס של הלול: מפזרים גרגירים', /התרנגולות/.test(r.p) && r.w.kind === 'grain', JSON.stringify(r));
  await E(() => __F.go(35.6, 188)); await step(page, 20); r = await act('ducks'); ok('F ליד הבריכה: מאכילים ברווזים', /הברווזים/.test(r.p) && r.w && r.w.kind === 'grain', JSON.stringify(r));
}
if (part !== 1) {
  await E(() => __F.beside('cow0', 1.3)); await step(page, 20); let r = await act('milk'); const m = await bag(); ok('F ליד פרה: חולבים, והחלב בתיק', /לחלוב את/.test(r.p) && r.w && r.w.kind === 'milk' && m.milk >= 1, JSON.stringify(r) + JSON.stringify(m));
  await step(page, 10); ok('אחרי החליבה: רואים מתי יהיה עוד', /חלב בעוד/.test(await prompt()), await prompt());
  await E(() => __F.beside('sheep0', 1.1)); await step(page, 20); const sid = await E(() => __F.A('farm').near().herd); r = await act('shear'); ok('F ליד כבשה: גוזזים, והכבשה נראית גזוזה', /לגזוז את/.test(r.p) && r.w && r.w.kind === 'shear' && (await bag()).wool >= 1 && await E((id) => __F.H.sim.byId.get(id).shorn, sid), JSON.stringify({ ...r, sid, bag: await bag(), shorn: await E(() => __F.H.sim.list.filter((a) => a.shorn).map((a) => a.id)) }));
  await E(() => { __F.A('farm').grow(500); for (let i = 0; i < 40; i++) __TC3D.render(); }); ok('הצמר גדל בחזרה', await E((id) => !__F.H.sim.byId.get(id).shorn, sid));
  await E(() => __F.beside('horse0', 1.3)); await step(page, 20); r = await act('brush'); ok('F ליד סוס: מברישים', /להבריש את/.test(r.p) && r.w && r.w.kind === 'brush' && await E(() => __F.H.rules.brushed(__F.H.rules.S.list.find((a) => a.id === 'horse0'))), JSON.stringify(r));
  await E(() => __F.beside('goat0', 1.1)); await step(page, 20); const p0 = await prompt(), g0 = (await bag()).goatmilk || 0; await key(page, 'KeyF'); await step(page, 110); await page.keyboard.down('KeyW'); await step(page, 6); await page.keyboard.up('KeyW'); await step(page, 4);
  ok('זזים באמצע: נעצר, ושום דבר לא נלקח', /לחלוב/.test(p0) && await E(() => !__F.H.work() && !__F.A('player').action()) && ((await bag()).goatmilk || 0) === g0, p0);
  await E(() => __F.beside('goat0', 1.1)); await step(page, 20); r = await act('goat', -1); ok('ואפשר שוב, עם העז', (await bag()).goatmilk > g0, JSON.stringify(r));
  // שמירה וטעינה
  const b1 = JSON.stringify(await bag()), s1 = await E(() => { const s = __TC3D.engine.systems ? null : null; void s; const F = __F.A('farm').herd(); const d = JSON.parse(JSON.stringify(F.save())); F.rules.S.list[0].t = 3; F.load(d); return JSON.stringify(F.save()) === JSON.stringify(d); }); ok('שמירה וטעינה של החיות', s1);
  // מכירה במסך הגדול
  await E(() => __F.go(22, 25.5)); await step(page, 30); const m0 = await E(() => __F.A('economy').money()); await key(page, 'KeyF'); await page.waitForFunction(() => { const s = __TC3D.state().ui.shop; return !!s && s.items.every((q) => q.pic); }, null, { timeout: 30000, polling: 100 }).catch(() => {});
  const sh = await shop(page); ok('התוצרת במסך הקנייה, עם תמונה', !!sh && ['כדי חלב', 'כדי חלב עיזים', 'שקי צמר'].every((q) => sh.items.some((i) => i.name === q && i.pic)), JSON.stringify(sh && sh.items.map((i) => i.name)) + b1);
  if (dir) await page.screenshot({ path: path.join(dir, 'shop.png') });
  await clickShop(page, step, 'שקי צמר'); ok('מכרנו צמר', await E(() => __F.A('economy').money()) > m0 && !(await bag()).wool);
}
ok('בלי שגיאות', !S.errors.length, S.errors.slice(0, 3).join(' | '));
await S.end();
