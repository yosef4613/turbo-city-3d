#!/usr/bin/env node
// הנכסים (r5-econ): הרשימה, ההחזר, קנייה במקום ובבנק, רמות ועובד, שלט הבעלות, אירועים שקורים ליד העסק, ושמירות.
// שימוש: node tests/economy/assets.mjs [--node] (‎--node — רק הבדיקות בלי דפדפן). TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSETS } from '../../src/systems/economy/assets.js';
import { priceOf, incomeOf, upgradeOf, candidatesOf } from '../../src/systems/economy/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', p), 'utf8'));
const cfg = json('economy/econ.json'), EV = json('economy/events.json');
let bad = 0;
const ok = (name, cond, info = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

// ---------- בלי דפדפן ----------
const n = (g) => ASSETS.filter((a) => a.group === g).length;
ok('122 עסקים, 8 דירות, 4 משרדים, 5 חברות', [n('biz'), n('apt'), n('office'), n('company')].join() === '122,8,4,5');
ok('מזהים ייחודיים', new Set(ASSETS.map((a) => a.id)).size === ASSETS.length);
ok('10 המזהים הוותיקים קיימים', ['icecream', 'cafe', 'antenna', 'fishing', 'table', 'market', 'books', 'fuel', 'hotel', 'mall'].every((id) => ASSETS.some((a) => a.id === id)));
const pb = ASSETS.map((a) => priceOf(cfg, a) / a.income);
ok('כל נכס מחזיר את עצמו ב-60, 75 או 90 דקות', pb.every((x) => [60, 75, 90].includes(x)), [...new Set(pb)].join(' / '));
ok('גם שדרוג ועובד', ASSETS.every((a) => [2, 3].every((l) => { const u = upgradeOf(cfg, a, l); return [60, 75, 90].includes(u.price / u.add); }) && candidatesOf(cfg, a).every((c) => c.fee / c.add === 60)));
ok('רמה 3 ועובד מעלים את ההכנסה', ASSETS.every((a) => incomeOf(cfg, a, { lv: 3, w: a.group === 'biz' ? 'fast' : null }) > a.income));
ok('בכל פרק נפתח משהו לקנות', [1, 2, 3, 4, 5, 6].every((c) => ASSETS.some((a) => a.chapter === c)));
ok('בלי קולנוע ותאטרון', !ASSETS.some((a) => /קולנוע|תאטרון|תיאטרון/.test(a.name + a.type + a.note) || ['cinema', 'theatre'].includes(a.brand)));
ok('לכל עסק יש תוכן לאירועים', ASSETS.filter((a) => a.group === 'biz').every((a) => { const s = EV.shops[a.id]; return s && s.goods && s.order && ['box', 'leak'].includes(s.fault[1]); }));
if (process.argv.includes('--node')) process.exit(bad ? 1 : 0);

// ---------- בדפדפן ----------
const { chromium } = await import('playwright');
const { serve } = await import('../../tools/serve.mjs');
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
try {
  await page.goto(server.url + '?test&tod=12');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const T = window.__TC3D, E = T.api('economy'), P = T.api('player'), C = T.api('city'), o = {};
    const go = (x, z) => { P.teleport(x, z, 0); T.step(20); };
    const door = (id, k = 2) => { const d = E.asset(id).door; go(d[0] + d[2] * k, d[1] + d[3] * k); };
    const spot = () => { const s = T.state().economy.live.spot; go(s.x + 0.4, s.z + 0.4); };
    const F = () => { T.input.tap('action'); T.step(18); };
    T.step(5); T.settings.set('quality', 'low');
    P.exit(); T.step(120);
    o.foot = P.mode();
    // הדלתות: הנתונים מול הדלתות שבנויות בעיר (חנות החווה — בשער החווה, ושדה הכדורים — אין להם בניין בעיר)
    const D = new Map(C.inside().doors().map((d) => [d.bid, d]));
    o.doors = E.businesses('biz').filter((b) => !['mall', 'fuel', 'farmshop', 'safari', 'balloons', 'trawler'].includes(b.id)).filter((b) => { const d = D.get(b.building); return !d || Math.hypot(d.x - b.x, d.z - b.z) > 0.3 || d.biz !== b.id; }).map((b) => b.id);
    // מקום ובנק
    E.add(3000, 'test');
    o.gate = [E.whyNot('corner'), E.businesses().some((b) => b.available)]; E.unlock('garage'); // סוף משימה 2
    door('cafe'); o.far = [E.canBuyHere('corner'), E.whyNot('corner')];
    door('corner'); const m0 = E.money(); o.here = [E.canBuyHere('corner'), E.buy('corner').ok, m0 - E.money() === E.price('corner') - 100, E.own('corner'), E.buy('corner').ok];
    o.rank = E.standing(); E.sellBusiness('corner'); const mm = E.money(); E.buyBusiness('corner'); o.again = mm - E.money() === E.price('corner'); T.step(200);
    E.add(3000, 'test'); o.far.push(E.canBuyHere('antenna'), E.buy('antenna').ok, E.own('antenna')); E.sellBusiness('antenna'); // מהטלפון, רחוק מהעסק
    o.locked = [E.buy('mall').ok, E.whyNot('mall')];
    o.xp0 = [E.whyNot('sole'), E.whyNot('co_port')]; for (let i = 0; i < 12; i++) T.emit('job:completed', { job: 'taxi', pay: 5000 }); o.xp1 = [E.career().xp, E.whyNot('sole'), E.whyNot('co_port')];
    const bk = E.nearestBank(); go(bk.x, bk.z); o.bank = [E.atBank(), E.buy('bakery').ok, E.own('bakery')];
    T.step(30); o.signs = T.state().economy.signs;
    // רמה ועובד
    const inc = () => E.businesses().find((b) => b.id === 'corner').income, i0 = inc();
    E.upgradeBusiness('corner'); const i1 = inc(); E.hire('corner', 'careful'); o.grow = [i0, i1, inc(), E.level('corner'), E.worker('corner').name];
    // משלוח: מרימים ארגז, נכנסים לרכב? לא — מניחים שלושה
    door('corner'); o.start = E.startBusinessEvent('corner', 'delivery'); T.step(20);
    const m1 = E.money(); spot(); F(); o.lift = [T.state().economy.live.carry, P.action()];
    go(E.asset('cafe').door[0], E.asset('cafe').door[1]); o.away = [T.state().economy.live.carry, T.state().economy.live.ev, P.action()];
    for (let i = 0; i < 3; i++) { spot(); F(); spot(); F(); }
    o.delivery = [T.state().economy.live.ev, E.money() - m1, P.action()];
    // תקלה: חצי הכנסה, ותיקון ביד
    E.collect('corner', { remote: true }); const h = () => { const s = T.state(); T.setTime(Math.min(20, s.tod + 1)); T.emit('clock:hour', {}); };
    E.startBusinessEvent('corner', 'fault'); T.step(20); h(); o.slow = [E.till('corner'), inc()];
    const m2 = E.money(); spot(); F(); o.work = [T.state().economy.live.work, P.controlEnabled()]; T.step(330); o.fixed = [T.state().economy.live.ev, E.money() > m2, P.controlEnabled(), P.action()];
    // טכנאי מהטלפון
    E.startBusinessEvent('bakery', 'fault'); const t = E.businessEvent().technician, m3 = E.money(); o.tech = [E.callTechnician(), m3 - E.money() === t, E.businessEvent()];
    // לקוח גדול: שמירה וטעינה באמצע, ואז סוגרים מחיר
    door('bakery'); E.startBusinessEvent('bakery', 'customer'); T.step(20); T.save('t2'); E.sellBusiness('bakery'); T.step(20); o.sold = [E.own('bakery'), T.state().economy.live.ev];
    T.load('t2'); T.step(30); o.loaded = [E.own('bakery'), E.level('corner'), E.worker('corner') && E.worker('corner').id, T.state().economy.live.ev];
    P.exit(); T.step(60); spot(); const m4 = E.money(); F(); const id = T.state().economy.live.choice; o.choice = id;
    T.emit('ui:choice', { id, choice: 'deal' }); T.step(5); o.deal = [T.state().economy.live.ev, E.money() - m4];
    return o;
  });
  ok('הדלתות ברשימה הן הדלתות שבעיר', r.doors.length === 0, r.doors.join());
  ok('רחוק מהנכס — קונים מהטלפון', !r.far[0] && r.far[1] === null && !r.far[2] && r.far[3] && r.far[4], r.far.join());
  ok('לפני משימה 2 לא קונים, עם הסבר', /קודם תכיר את העיר/.test(r.gate[0]) && !r.gate[1], r.gate[0]);
  ok('ליד הדלת — קונים פעם אחת, במחיר הנכון', r.here.join() === 'true,true,true,true,false', r.here.join());
  ok('אבן דרך: תואר ומענק פעם אחת', r.rank.title === 'בעל עסק' && r.rank.next.n === 5 && r.again, JSON.stringify(r.rank));
  ok('נכס של פרק מאוחר נעול', !r.locked[0] && /פרק/.test(r.locked[1]), r.locked[1]);
  ok('דרגת הנהג פותחת נכסים בלי הסיפור, חוץ מנכסי הסיפור', /5,000 XP בעבודות/.test(r.xp0[0]) && !/נפתח/.test(r.xp1[1]) && /^נפתח בפרק 5$/.test(r.xp1[2]), JSON.stringify([r.xp0, r.xp1]));
  ok('בבנק המפרץ קונים נכס אחר', r.bank.every(Boolean), r.bank.join());
  ok('השלט "בבעלות טורבו" בעולם', r.signs === 2, r.signs + ' שלטים');
  ok('רמה ועובד מעלים את ההכנסה', r.grow[1] > r.grow[0] && r.grow[2] > r.grow[1] && r.grow[3] === 2 && !!r.grow[4], r.grow.join());
  ok('משלוח: מרימים ארגז ביד', r.start && r.lift[0] && r.lift[1] === 'carryHeavy', r.lift.join());
  ok('מתרחקים — הארגז חוזר לערימה', !r.away[0] && r.away[1] === 'corner:delivery:3' && !r.away[2], r.away.join());
  ok('שלושה ארגזים בפנים — תשלום, והידיים ריקות', !r.delivery[0] && r.delivery[1] >= 120 && !r.delivery[2], r.delivery.join());
  ok('בתקלה נכנסת חצי מההכנסה', r.slow[0] === Math.floor(r.slow[1] / 2), r.slow.join(' מתוך '));
  ok('מתקנים ביד: השליטה חוזרת', r.work[0] && !r.work[1] && !r.fixed[0] && r.fixed[1] && r.fixed[2] && !r.fixed[3], JSON.stringify([r.work, r.fixed]));
  ok('טכנאי מהטלפון', r.tech[0] && r.tech[1] && !r.tech[2]);
  ok('מכרו את העסק באמצע אירוע — האירוע נעלם', !r.sold[0] && !r.sold[1], r.sold.join());
  ok('שמירה וטעינה: רמה, עובד ואירוע', r.loaded.join() === 'true,2,careful,bakery:customer:0', r.loaded.join());
  ok('לקוח גדול: מתמקחים וסוגרים מחיר', !!r.choice && !r.deal[0] && r.deal[1] >= 140, `${r.choice} · ₪${r.deal[1]}`);
  // שמירות ישנות: 10 העסקים הוותיקים (וגם המזהה הישן שהוחלף), בלי רמות ובלי עובדים
  await page.goto(server.url + '?test&persist&nosave&tod=12');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  const fx = JSON.parse(JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/save/fixtures/v204_middle.json'), 'utf8')).raw);
  const old = await page.evaluate((f) => {
    const T = window.__TC3D, E = T.api('economy'), d = f, biz = {};
    const real = Object.keys(d.systems.economy.biz || {}).filter((k) => d.systems.economy.biz[k].owned);
    for (const id of ['icecream', 'cafe', 'antenna', 'fishing', 'table', 'market', 'cinema', 'fuel', 'hotel', 'mall']) biz[id] = { owned: true, till: 50, earned: 700 };
    localStorage['tc3d.save.old0'] = JSON.stringify(d); const ok0 = T.load('old0'); T.step(20); const own0 = E.businesses().filter((b) => b.owned).map((b) => b.id);
    d.systems.economy.biz = biz; localStorage['tc3d.save.old1'] = JSON.stringify(d); const ok1 = T.load('old1'); T.step(20);
    return { ok0, real, own0, ok1, own: E.businesses().filter((b) => b.owned).map((b) => b.id), till: E.till('mall'), lv: E.level('mall'), books: E.own('books') };
  }, fx);
  ok('שמירה אמיתית של v2.0.4 נטענת עם העסקים שלה', old.ok0 && old.real.sort().join() === old.own0.sort().join(), JSON.stringify([old.real, old.own0]));
  ok('שמירה ישנה עם 10 העסקים נטענת', old.own && old.own.length === 10 && old.books && old.till === 50 && old.lv === 1, JSON.stringify(old));
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close(); }
console.log(bad ? `\n${bad} נכשלו` : '\nהכול עבר');
process.exit(bad ? 1 : 0);
