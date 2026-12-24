#!/usr/bin/env node
// מסוף המעבורת (2.3): אולם הטיילת ואולם ההגעה באי — כרטיס (כסף, פעם אחת, בלי כסף), נקודת החיבור להפלגה (ferry_link: אירוע, ticketOf, useTicket דרך mem), לוח ההפלגות,
// תיקון רשתות (ארבעה קרעים, 45 דקות, 75 ש"ח, פעם ביום), ושמירה וטעינה. ההפלגה עצמה — במעבורת שבים, ולא נבדקת כאן.
// שימוש: TC3D_DIST=<בנייה> node tests/city/places23_ferry.mjs
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs'; import { sailings, SIDES, FARE } from '../../src/systems/city/rooms/ferry_link.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); let pass = 0, fail = 0; const ok = (n, c, i = '') => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
{ let bad = ''; for (const from of ['city', 'isle']) for (let t = 0; t < 1440; t += 7) { const L = sailings(from, t / 60); if (L.length !== 4 || L.some((s, i) => s.eta <= 0 || (s.min >= 30 && s.min < 330) || (i && s.eta <= L[i - 1].eta))) bad = `${from} ${t} ${JSON.stringify(L)}`; } ok('לוח ההפלגות: ארבע הבאות בכל שעה, ובלילה לא מפליגים', !bad, bad); ok('הצדדים מצביעים זה על זה', SIDES[SIDES.city.to].to === 'city' && FARE === 40); }
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(200000); const errs = [];
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || (m.type() === 'warning' && /חדרים|\[rooms\]/.test(t))) errs.push(t); }); page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=10&ferryhall'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  const r = await page.evaluate(async () => {
    const T = window.__TC3D, RM = T.api('city').rooms(), E = T.api('economy'), money = () => E.money(), abs = () => { const c = T.state(); return c.day * 1440 + c.tod * 60; }, o = {}, act = (id) => { const a = RM.actions().find((q) => q.id === id); RM.walkTo(a.x, a.z, 0, a.storey); T.stepOnly(3); const n = RM.near(); RM.run(id); T.stepOnly(3); return n && (n.id || n); }, tickets = () => T.events(400).filter((e) => (e.type || e[0]) === 'ferry:ticket').length;
    o.has = [RM.has('ferry'), RM.has('ferry_isle')]; E.add(500, 'test');
    await RM.enter('ferry', { force: true }); T.stepOnly(5); let m = money(); act('buy'); o.pay1 = m - money(); o.t1 = { ...RM.mem('ferry').ticket }; o.ev = tickets(); m = money(); act('buy'); o.twice = m - money(); const x0 = RM.R().props.mini.position.x; T.stepOnly(240); o.mini = Math.abs(RM.R().props.mini.position.x - x0); RM.exit(); T.stepOnly(5);
    // הכרטיס נשמר, גם מהצד השני רואים אותו
    T.save('p23f'); delete RM.mem('ferry').ticket; T.load('p23f'); T.step(4); o.saved = RM.mem('ferry').ticket; await RM.enter('ferry_isle', { force: true }); T.stepOnly(5); m = money(); act('back'); o.seen = m - money();
    delete RM.mem('ferry').ticket; act('back'); o.pay2 = m - money(); o.t2 = { ...RM.mem('ferry').ticket }; delete RM.mem('ferry').ticket; const cash = money(); E.spend(cash, 'test'); act('back'); o.poor = !!RM.mem('ferry').ticket; E.add(cash, 'test');
    // המעבורת של 82: ferry:fare מנצל כרטיס מתאים פעם אחת, והלוח והקופה מדברים לפי המצב החי (כאן — מצב מדומה)
    const fare = (from, car) => { const e = { from, car, paid: 0 }; T.emit('ferry:fare', e); return e.paid; }; o.noTicket = fare('city', false); RM.mem('ferry').ticket = { from: 'city', to: 'isle', price: 40 }; o.wrong = fare('isle', false); o.fare = fare('city', true); o.after = [fare('city', false), RM.mem('ferry').trips];
    const TR = T.api('traffic'), real = TR.ferry; const text = () => { const a = RM.actions().find((q) => q.id === 'back'); RM.walkTo(a.x, a.z, 0, a.storey); T.stepOnly(3); return RM.R().people.get('clerk').d.lines(RM.R()).join(' '); };
    TR.ferry = () => ({ side: 'isle', docked: true, leavesIn: 75, arrivesIn: { city: 200, isle: 420 }, night: false }); o.here = text(); TR.ferry = () => ({ side: null, docked: false, leavesIn: null, arrivesIn: { city: 90, isle: 40 }, night: false }); o.sail = text(); if (real) TR.ferry = real; else delete TR.ferry; o.plain = text();
    // הרשתות
    m = money(); const t0 = abs(), near = []; for (let i = 0; i < 4; i++) { near.push(act('net' + i)); if (i === 2) o.mid = money() - m; T.stepOnly(150); } o.near = near; o.net = money() - m; o.mins = abs() - t0; o.day = RM.mem('ferry_isle').net === T.state().day; act('net0'); T.stepOnly(150); o.again = money() - m; o.when = RM.near() && RM.near().id;
    RM.exit(); T.stepOnly(5); T.save('p23g'); RM.mem('ferry_isle').net = 0; T.load('p23g'); T.step(4); o.netSaved = RM.mem('ferry_isle').net === T.state().day;
    T.api('core').setTime(9, T.state().day + 1); T.stepOnly(3); await RM.enter('ferry_isle', { force: true }); T.stepOnly(5); m = money(); for (let i = 0; i < 4; i++) { act('net' + i); T.stepOnly(150); } o.next = money() - m; RM.exit(); T.stepOnly(5); return o;
  });
  ok('שני האולמות קיימים', r.has[0] && r.has[1]); ok('כרטיס בטיילת: 40, פעם אחת, עם אירוע', r.pay1 === 40 && r.twice === 0 && r.t1.to === 'isle' && r.ev === 1, JSON.stringify([r.pay1, r.twice, r.t1, r.ev])); ok('דגם המעבורת שט', r.mini > 0.05, r.mini.toFixed(2)); ok('הכרטיס נשמר ונטען, והאי מכיר אותו', r.saved && r.saved.to === 'isle' && r.seen === 0);
  ok('כרטיס חזרה מהאי: 40', r.pay2 === 40 && r.t2.from === 'isle' && r.t2.to === 'city', JSON.stringify(r.t2)); ok('בלי כסף אין כרטיס', r.poor === false); ok('תיקון רשתות: 75 בסוף, לא לפני, 45 דקות', r.net === 75 && r.mid === 0 && r.mins >= 45 && r.mins < 60, JSON.stringify([r.near, r.net, r.mid, r.mins])); ok('פעם ביום, ונשמר', r.day && r.again === 75 && r.netSaved); ok('למחרת שוב', r.next === 75);
  ok('ferry:fare: בלי כרטיס ומהצד הלא נכון — כלום; כרטיס מתאים — 40, פעם אחת', r.noTicket === 0 && r.wrong === 0 && r.fare === 40 && r.after[0] === 0 && r.after[1] >= 1, JSON.stringify([r.noTicket, r.wrong, r.fare, r.after]));
  ok('הזמנים לפי המעבורת החיה: עוגנת / בדרך / בלי מעבורת — לפי השעון', r.here.includes('בעוד דקה ו-15 שניות') && r.sail.includes('כשתגיע, בעוד 40 שניות') && /ב-\d\d:40/.test(r.plain), JSON.stringify([r.here, r.sail, r.plain]));
  ok('בלי שגיאות', !errs.length, errs.slice(0, 4).join(' | ').slice(0, 500));
} finally { await browser.close(); server.close && server.close(); }
console.log(`\n${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
