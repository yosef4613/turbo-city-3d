#!/usr/bin/env node
// היכל התערוכות בתוך המשחק: כל הפעולות, בחינת רכב, במה, מכונות, עלונים, קפה, החלפת נושא, יציאה ושמירה.
//   TC3D_DIST=<בנייה> node tests/city/rooms_expo_play.mjs [--shots <תיקייה>]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), i0 = process.argv.indexOf('--shots'), SHOTS = i0 > 0 ? process.argv[i0 + 1] : '';
let fails = 0; const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✔' : '✘'} ${n}${i !== '' ? ' — ' + (typeof i === 'string' ? i : JSON.stringify(i)) : ''}`); };
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 }), errs = [];
page.setDefaultTimeout(240000);
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /חדרים|\[rooms\]|תצוגה|דף —/.test(m.text())) errs.push(m.text().slice(0, 300)); });
const shot = async (n) => { if (SHOTS) { await page.evaluate(() => window.__TC3D.render()); await page.screenshot({ path: path.join(SHOTS, 'play_' + n + '.png') }); } };
await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
await page.evaluate(() => {
  const T = window.__TC3D, RM = T.api('city').rooms(), H = (window.__H = { ev: [] });
  H.RM = RM; H.R = () => RM.R(); H.s = (n) => T.stepOnly(n); H.ex = () => H.R().ex;
  H.tap = (a) => { T.input.tap(a); H.s(2); };
  H.go = (id) => { const a = RM.actions().find((q) => q.id === id); if (!a) return null; RM.walkTo(a.x, a.z, 0, 0); H.s(3); return RM.near(); };
  H.act = (id) => { const n = H.go(id); H.tap('action'); H.s(2); return n; };
  H.close = () => { H.s(30); if (H.R()._sheet) H.tap('action'); H.s(4); return !H.R()._sheet; };
  // במסך הבחירה הגדול לחיצה ראשונה מראה את הרכב ושנייה בוחרת (ui/shop: go); בתפריט רגיל לחיצה אחת בוחרת והתפריט נסגר
  H.pick = (re) => { const one = () => { const b = [...document.querySelectorAll('.tcui .choice.on button, .tcui .choice.on *')].filter((e) => !e.children.length && new RegExp(re).test(e.textContent))[0]; if (!b) return false; (b.closest('button') || b).click(); return true; }, big = () => !!document.querySelector('.tcui .choice.on .sh-card'); if (!one()) return false; if (big()) one(); H.s(3); return true; };
  H.money = () => T.api('economy').money();
});
const ev = (f, a) => page.evaluate(f, a);
ok('נכנסים', await ev(() => window.__H.RM.enter('expo', { force: true })), await ev(() => JSON.stringify(window.__H.RM.stats().ms)));
let r = await ev(() => { const H = window.__H, R = H.R(); R.ctx.on('rooms:action', (e) => { if (e.id) H.ev.push(e.id); }); H.s(30); return { theme: H.ex().day, cars: R.cars.state(), acts: H.RM.actions().length }; });
ok('שמונה רכבים ברשת אחת, ו-24 פעולות', r.cars.tris > 8000 && r.cars.tris < 40000 && r.acts === 24, r);
r = await ev(() => { const H = window.__H; const n = H.act('ticket'), s = !!H.R()._sheet; return { n, s, c: H.close(), t: H.ex().ticket }; }); ok('כרטיס כניסה', r.n === 'ticket' && r.s && r.c && r.t, r);
r = await ev(() => { const H = window.__H; const n = H.act('hall_map'), s = !!H.R()._sheet; return { n, s, c: H.close() }; }); ok('מפת ההיכל', r.s && r.c, r);
// ---------- הבמה ----------
r = await ev(() => { const H = window.__H; const n = H.act('stage'), m = H.R().menuQ && { title: H.R().menuQ.title, options: H.R().menuQ.options.map((o) => o.label).concat('לסגור') }; const rot0 = H.R().props.turntable.rotation.y, p = H.pick('✓') ; return { n, m, p, rot0 }; }); ok('תפריט הבמה: חמישה רכבים ועוד', r.m && r.m.options.length === 7, r.m);
r = await ev(() => { const H = window.__H; H.act('stage'); const name = H.R().menuQ.options[2].label; const p = H.pick('^' + name + '$'); H.s(30); const mid = H.R().props.turntable.children.at(-1).scale.x; H.s(120); const q = H.R().props.turntable; const a = q.rotation.y; H.s(60); return { name, p, mid, pick: H.ex().stage.pick, cars: q.children.length, moved: q.rotation.y !== a, ev: H.ev.includes('stage') }; });
ok('בוחרים רכב: הוא יורד, מתחלף ועולה, והבמה מסתובבת', r.p && r.pick === 2 && r.mid < 0.9 && r.cars === 1 && r.moved && r.ev, r); await shot('stage');
r = await ev(() => { const H = window.__H; H.ex().host = 0; const n = H.act('host'); H.s(5); return { n, i: H.ex().host }; }); ok('המציג אומר משפט', r.n === 'host' && r.i === 1, r);
// ---------- המכונות ----------
r = await ev(() => { const H = window.__H, im = () => H.R().props.turntable.parent.children.find((o) => o.name === 'rooms-expo-dyn-box'), read = () => [...im().instanceMatrix.array.slice(0, 800)].reduce((a, v, i) => a + v * ((i % 7) + 1), 0); const n = H.act('engine_cut'); H.s(90); const a = read(), rpm = H.ex().engine.rpm; H.s(20); const b = read(); for (let i = 0; i < 3; i++) H.act('engine_cut'); H.s(200); return { n, rpm, moved: a !== b, stop: H.ex().engine.rpm, count: im().count }; });
ok('המנוע מופעל, זז, ונעצר', r.n === 'engine_cut' && r.rpm > 2 && r.moved && r.stop < 0.5, r); await shot('engine');
r = await ev(() => { const H = window.__H; const n = H.act('gearbox'); H.s(100); const g = H.ex().gear.gear, o = H.ex().gear.angOut; H.s(30); return { n, g, turns: H.ex().gear.angOut !== o }; }); ok('תיבה: משלב להילוך ראשון, וגל היציאה מסתובב', r.g === '1' && r.turns, r); await shot('gearbox');
r = await ev(() => { const H = window.__H; const n = H.act('suspension'); H.s(100); return { n, m: H.ex().susp.mode }; }); ok('מתלה: מחליף בולם', r.m === 'worn', r); await shot('susp');
r = await ev(() => { const H = window.__H; const n = H.act('chassis'); H.s(100); return { n, s: H.ex().chassis.steer }; }); ok('שלדה: ההגה מסתובב', r.s > 0.3, r); await shot('chassis');
// ---------- בחינת רכב ----------
r = await ev(() => { const H = window.__H; const n = H.go('car_1'); H.s(30); const near = H.R().cars.state().near; H.tap('action'); H.s(10); const I = H.R().insp; return { n, near, insp: !!I, lock: !!H.R().locked, door: I?.cam.dims.door, hid: window.__TC3D.api('player').hidden() }; }); ok('ליד רכב — הרמה המלאה; F פותח בחינה', r.n === 'car_1' && r.near === 0 && r.insp && r.lock && r.hid, r);
r = await ev(() => { const H = window.__H, T = window.__TC3D; H.s(30); const a = H.R().insp.cam.az; T.input.hold('right'); H.s(40); T.input.clear(); const b = H.R().insp.cam.az; const pos = H.RM.pos(); return { d: b - a, pos: [pos.x, pos.z] }; }); ok('מקיפים את הרכב בחצים, ויוסף לא זז', r.d > 0.3, r);
r = await ev(() => { const H = window.__H; H.tap('action'); const m = H.R().menuQ && { title: H.R().menuQ.title, options: H.R().menuQ.options.map((o) => o.label).concat('לסגור') }; const p = H.pick('לעבור אל'); H.s(60); return { m, p, st: H.R().insp.cam.station }; }); ok('תפריט הבחינה ומעבר תחנה', r.m && r.p && r.st === 'front', r); await shot('inspect_front');
r = await ev(() => { const H = window.__H; H.s(30); H.tap('action'); const p = H.pick('פתח את הדלת'); H.s(90); const near = H.R().props.turntable.parent.children.find((o) => o.name === 'rooms-expo-near'); let max = 0; near.traverse((o) => { if (o.isGroup) max = Math.max(max, Math.abs(o.rotation.y)); }); return { p, door: H.R().insp.cam.door, max }; }); ok('הדלת נפתחת', r.p && r.door === 1 && r.max > 1, r); await shot('inspect_door');
r = await ev(() => { const H = window.__H; H.tap('action'); const p = H.pick('מפרט'); H.s(5); const s = !!H.R()._sheet; H.s(30); H.tap('action'); H.s(5); return { p, s, closed: !H.R()._sheet, still: !!H.R().insp, lock: !!H.R().locked }; }); ok('כרטיס מפרט נפתח ונסגר, והבחינה ממשיכה', r.p && r.s && r.closed && r.still && r.lock, r);
r = await ev(() => { const H = window.__H; H.tap('action'); const p = H.pick('מול הרכב'); H.s(5); const s = !!H.R()._sheet; return { p, s }; }); ok('השוואה לרכב שלי', r.p && r.s, r); await shot('compare');
r = await ev(() => { const H = window.__H; H.close(); H.tap('use'); H.s(20); return { insp: !!H.R().insp, lock: !!H.R().locked, hid: window.__TC3D.api('player').hidden(), seen: H.ex().seen.length }; }); ok('E מסיים: יוסף חוזר, והמצלמה משוחררת', !r.insp && !r.lock && !r.hid && r.seen === 1, r);
r = await ev(() => { const H = window.__H, out = []; for (let i = 2; i <= 8; i++) { H.act('car_' + i); H.s(20); out.push(H.R().insp ? H.R().cars.state().near : -9); H.tap('use'); H.s(5); } return out; }); ok('כל שמונת הרכבים נבחנים', r.join() === '1,2,3,4,5,6,7', r);
// ---------- עלונים, מוכרים, קפה ----------
r = await ev(() => { const H = window.__H, m0 = H.money(), got = []; for (let i = 1; i <= 6; i++) { H.act('booth_' + i); got.push(H.pick('קח עלון')); H.close(); } const m1 = H.money(); H.act('booth_1'); H.pick('קח עלון'); H.close(); return { got, n: H.ex().leaflets.got.length, d: m1 - m0, again: H.money() - m1 }; }); ok('ששה עלונים, ופרס ₪300 פעם אחת', r.got.every(Boolean) && r.n === 6 && r.d === 300 && r.again === 0, r);
r = await ev(() => { const H = window.__H; H.act('booth_2'); const p = H.pick('איש המכירות'); H.s(5); return p; }); ok('איש המכירות מדבר', r);
r = await ev(() => { const H = window.__H; H.act('cafe'); const m = H.R().menuQ && { title: H.R().menuQ.title, options: H.R().menuQ.options.map((o) => o.label).concat('לסגור') }, m0 = H.money(); const p = H.pick('אספרסו'); return { m: m?.options, p, d: m0 - H.money() }; }); ok('קפה טורבו: קנייה', r.p && r.d === 22, r);
r = await ev(() => { const H = window.__H, T = window.__TC3D; H.act('cafe_sit'); H.s(20); const s = H.RM.pos().seated; T.input.hold('up'); H.s(20); T.input.clear(); H.s(10); return { s, after: H.RM.pos().seated }; }); ok('יושבים וקמים', r.s && !r.after, r);
// ---------- נושא ויום ----------
r = await ev(async () => { const H = window.__H; const R = H.R(); const t0 = R.cars.state().theme; R.command('theme', (t0 + 1) % 4); for (let i = 0; i < 100 && R.cars.state().theme === t0; i++) await new Promise((q) => setTimeout(q, 20)); H.s(30); return { t0, t1: R.cars.state().theme, pick: H.ex().stage.pick }; }); ok('פקודת theme: הרכבים והשלטים מתחלפים', r.t1 === (r.t0 + 1) % 4 && r.pick === 0, r); await shot('theme2');
r = await ev(() => { const H = window.__H; const an = [...Array(8).keys()].map((i) => 'car_' + (i + 1)).concat(['ticket_desk', 'stage', 'engine_cut'], [1, 2, 3, 4, 5, 6].map((i) => 'booth_' + i)); return an.filter((k) => !H.R().anchor(k)); }); ok('כל העוגנים קיימים', r.length === 0, r);
// ---------- יציאה ושמירה ----------
r = await ev(async () => { const H = window.__H, T = window.__TC3D; H.s(60); H.RM.exit('main'); T.step(5); const out = H.RM.inside(); const e = await H.RM.enter('expo', { force: true }); H.s(30); return { out, e, n: H.ex().leaflets.got.length, paid: H.ex().leaflets.paid, seen: H.ex().seen.length, force: H.ex().force }; }); ok('יוצאים ונכנסים: העלונים והרכבים שנבחנו זכורים', !r.out && r.e && r.n === 6 && r.paid && r.seen === 8 && r.force === null, r);
r = await ev(() => ({ ms: window.__H.RM.stats().ms, people: window.__H.RM.stats().people })); ok('עד 8 דמויות', r.people.total <= 8, r);
// תפריט שנסגר בלי בחירה לא משאיר את השחקן נעול
r = await ev(() => { const H = window.__H; H.act('cafe'); const a = !!H.R().locked; H.RM.walkTo(0, -20, 0, 0); H.s(5); return { a, b: !!H.R().locked, m: !!H.R().menuQ }; }); ok('תפריט שנשאר פתוח נסגר כשזזים, בלי נעילה', r.a && !r.b && !r.m, r);
ok('בלי שגיאות', !errs.length, errs.slice(0, 4).join(' | '));
await browser.close(); server.close && server.close(); console.log(fails ? `נכשלו ${fails}` : 'הכול עבר'); process.exit(fails ? 1 : 0);
