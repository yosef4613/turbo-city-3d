#!/usr/bin/env node
// מגדל המטה (rooms/hq.js) — המטרה מההתחלה עד הסוף: הלוח מציג את כל העבודות של missions.jobs עם הסיבה לסגירה, השכר והמקום; בחירה מסמנת על המפה או מתחילה;
// היועץ ממליץ, הקפה נקנה, מענק הוותק לפי עבודות אמיתיות ופעם אחת, המעלית, הסניף השני עם אותו זיכרון.   TC3D_DIST=<בנייה> node tests/city/places23_hq.mjs
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); let pass = 0, fail = 0;
const ok = (n, c, i = '') => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗'} ${n} — ${typeof i === 'string' ? i : JSON.stringify(i)}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }), errs = []; page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /חדרים|\[rooms\]/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=10'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  const ev = (f, a) => page.evaluate(f, a);
  await ev(async () => {
    const T = window.__TC3D, RM = T.api('city').rooms(), H = (window.__H = { RM, T, money: () => T.api('economy').money(), s: (n) => T.stepOnly(n), M: () => T.api('missions'), wait: (n) => new Promise((r) => setTimeout(r, n)) });
    H.enter = async (id) => { const r = await RM.enter(id, { force: true }); H.s(10); return r; };
    H.act = (id) => { const a = RM.actions().find((q) => q.id === id); RM.walkTo(a.x, a.z, 0, a.storey); H.s(3); const n = RM.near(); T.input.tap('action'); H.s(8); return n; };
    H.pick = (re) => { const c = RM.choose(re); H.s(10); return c; }; H.close = () => { T.api('ui').closeChoice(); H.s(4); };
    await H.enter('hq');
  });
  let r = await ev(() => { const H = window.__H, jobs = H.M().jobs(), L = H.RM.R().hq.list(); return { jobs: jobs.map((j) => j.id), list: L.map((j) => j.id), closed: L.filter((j) => !j.avail).map((j) => j.reason), pay: L.filter((j) => j.hi > 0).length, place: L.every((j) => !!j.place) }; });
  ok('הלוח = כל העבודות של missions.jobs, עם שכר ומקום', r.list.join() === r.jobs.join() && r.pay >= 5 && r.place, r.list.join(' ')); ok('עבודה סגורה — כתוב למה', r.closed.length > 0 && r.closed.every((q) => q.length > 8), r.closed.slice(0, 2));
  r = await ev(() => { const H = window.__H, n = H.act('board'), m = H.RM.menu(), c = H.pick(/גרירה/), m2 = H.RM.menu(), g = H.pick(/לסמן על המפה/), gps = H.T.api('ui').gps(); return { n, title: m && m.title, rows: m && m.options.length, c, locked: m2 && m2.title, g, gps: gps && gps.label }; });
  ok('F בלוח פותח רשימה; עבודה סגורה מסבירה ומסמנת על המפה', r.n === 'board' && r.rows >= 6 && /נפתחת אחרי/.test(r.locked || '') && r.gps === 'גרירה', r);
  r = await ev(() => { const H = window.__H, n = H.act('advise'), m = H.RM.menu(); H.close(); return { n, t: m && m.title, a: H.RM.R().hq.advise().text }; }); ok('היועץ בלי עבודות פתוחות: שולח לסיפור', r.n === 'advise' && r.t === 'מה עושים קודם?' && /סיפור/.test(r.a), r);
  r = await ev(() => { const H = window.__H, E = H.T.api('economy'); for (const j of ['delivery', 'taxi', 'tow']) E.unlock('jobs:' + j); H.s(260); const a = H.RM.R().hq.advise(); E.add(5000, 'test'); const b = H.RM.R().hq.advise(); E.spend(5000, 'test'); return { open: H.RM.R().hq.list().filter((j) => j.avail).map((j) => j.id), poor: a.job.id, rich: b.job.id, ta: a.text, tb: b.text }; });
  ok('נפתחו עבודות: הלוח מתעדכן, והיועץ משנה המלצה לפי הכסף', r.open.length === 3 && r.poor && r.rich && r.ta !== r.tb, r);
  r = await ev(() => { const H = window.__H, m = H.money(); H.act('coffee'); H.s(40); const a = m - H.money(); H.act('cake'); H.s(40); return { coffee: a, both: m - H.money(), cups: H.RM.mem('hq').cups }; }); ok('קפה ₪12 ורוגלך ₪9 — מכירה אמיתית', r.coffee === 12 && r.both === 21 && r.cups === 2, r);
  r = await ev(() => { const H = window.__H; H.act('lift1'); const m = H.RM.menu(), c = H.pick(/קומה 9/); H.s(70); return { m: m && m.options, c, pos: H.RM.pos(), views: H.RM.views().shots() }; }); ok('מעלית לקומת ההנהלה, והנוף האמיתי צולם', r.pos.storey === 1 && r.pos.room === 'salon' && r.views.some((v) => v.id === 'hq'), { room: r.pos.room, views: r.views });
  r = await ev(() => { const H = window.__H, m = H.money(); H.act('grant'); H.s(20); const no = H.money() - m; for (let i = 0; i < 5; i++) H.T.emit('job:completed', { id: 'job:taxi', job: 'taxi', distance: 700, timeUsed: 60 }); H.s(5); const n = H.T.api('economy').jobs().reduce((a, j) => a + j.count, 0), m1 = H.money(); H.act('grant'); H.s(20); const g = H.money() - m1; H.act('grant'); H.s(20); return { no, n, g, again: H.money() - m1 - g, k: H.RM.mem('hq').grant }; });
  ok('מענק ותק: אחרי 5 עבודות ₪150, פעם אחת', r.no === 0 && r.n >= 5 && r.g === 150 && r.again === 0 && r.k === 1, r);
  r = await ev(async () => { const H = window.__H; H.RM.exit(); H.s(5); await H.wait(300); H.s(5); const a = await H.enter('hq2'); H.act('month'); H.s(260); const k = H.RM.mem('hq').grant, c = H.act('card'), sh = !!H.RM.R()._sheet; H.s(30); H.T.input.tap('action'); H.s(10); return { a, b: H.RM.building(), k, c, sh, free: !H.RM.R().locked }; }); ok('הסניף (1343): אותם פנים ואותו זיכרון, וכרטיס העובד נפתח ונסגר', r.a && r.b === 'hq2' && r.k === 1 && r.sh && r.free, r);
  r = await ev(async () => { const H = window.__H; H.act('board'); const c = H.pick(/^משלוחים/), s = H.pick(/להתחיל עכשיו/); H.s(80); await H.wait(300); H.s(10); const a = H.M().active(); return { c, s, active: a && a.id, inside: H.RM.inside() }; }); ok('בוחרים עבודה פתוחה: היא מתחילה, ויוצאים לרחוב', r.active === 'job:delivery' && !r.inside, r);
  r = await ev(async () => { const H = window.__H; await H.enter('hq'); H.act('board'); H.pick(/^מונית/); const s = H.pick(/להתחיל עכשיו/); H.s(80); return { s, active: H.M().active().id, inside: H.RM.inside() }; }); ok('כשעבודה פעילה — לא מתחילה שנייה', r.active === 'job:delivery' && r.inside, r);
  ok('בלי שגיאות', !errs.length, errs.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close && server.close(); }
console.log(`\n${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
