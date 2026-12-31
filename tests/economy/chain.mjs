#!/usr/bin/env node
// רשתות סניפים: כל עסק הוא הדלתות שלו בעיר. קונים סניף, חלק מהרשת או את כולה — מהסניף, מהקניון ומהטלפון; קופה, שדרוג, עובד ומכירה לפי מספר
// הסניפים; שלטים ומפה; שמירה ישנה (בלי br) ושמירה חדשה.
// שימוש: node tests/economy/chain.mjs [--node] [--part=a|b] [--shots=<תיקייה>]   TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSETS } from '../../src/systems/economy/assets.js';
import { priceOf, incomeOf, upgradeOf, branchValue, branchPrice, chainIncome, chainPrice, candidatesOf } from '../../src/systems/economy/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/economy/econ.json'), 'utf8')), C = cfg.businesses.chain;
const SHOTS = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
const PART = (process.argv.find((a) => a.startsWith('--part=')) || '').slice(7); // a — סניף, טלפון ורשת · b — קניון ושמירות (אפשר להריץ במקביל)
let bad = 0;
const ok = (name, cond, info = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${info !== '' ? ' — ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''}`); };

// ---------- החישוב, בלי דפדפן ----------
const A = (id) => ASSETS.find((a) => a.id === id), cafe = A('cafe'), one = { lv: 1, w: null };
ok('סניף אחד: המחיר וההכנסה של היום', ASSETS.every((a) => branchPrice(cfg, a, one) === priceOf(cfg, a) && chainIncome(cfg, a, one, 1) === a.income));
ok('כל הרשת: 10% הנחה, בלי תוספת הכנסה (החזר 54, 68 או 81 דקות)', chainPrice(cfg, cafe, one, 40) === Math.round(660 * 40 * 0.9) && chainIncome(cfg, cafe, one, 40) === 440 && ASSETS.every((a) => [54, 68, 81].includes(Math.round(chainPrice(cfg, a, one, 10) / chainIncome(cfg, a, one, 10) + 1e-6))));
ok('מכירה מיד אחרי קנייה בהנחה — תמיד הפסד', cfg.businesses.sell < 1 - C.discount);
{ // אין דרך עוקפת: קודם לשדרג ולגייס בסניף אחד ואז לקנות עוד — אותו מחיר כמו לקנות קודם ואז לשדרג
  const all = ASSETS.filter((a) => a.group === 'biz').every((a) => { const up = upgradeOf(cfg, a, 2).price + upgradeOf(cfg, a, 3).price, w = candidatesOf(cfg, a)[0]; return branchPrice(cfg, a, { lv: 3, w: w.id }) === priceOf(cfg, a) + up + w.fee && branchValue(cfg, a, { lv: 3, w: w.id }) === priceOf(cfg, a) + up; });
  ok('סניף נוסף עולה לפי הרמה והעובד', all);
  const back = ASSETS.map((a) => Math.round(branchPrice(cfg, a, { lv: 3, w: null }) / incomeOf(cfg, a, { lv: 3, w: null })));
  ok('ההחזר של סניף בכל רמה: 60, 75 או 90 דקות', back.every((x) => [60, 75, 90].includes(x)), [...new Set(back)].join(' / '));
}
if (process.argv.includes('--node')) process.exit(bad ? 1 : 0);

// ---------- בדפדפן ----------
const { chromium } = await import('playwright');
const { serve } = await import('../../tools/serve.mjs');
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } }); page.setDefaultTimeout(180000);
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /העסק|הקניון/.test(m.text()))) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const ev = (f, a) => page.evaluate(f, a);
const shot = async (n) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await page.waitForTimeout(900); await page.screenshot({ path: path.join(SHOTS, n + '.png'), timeout: 120000 }); };
const boot = async (q) => {
  await page.goto(server.url + q); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  await ev(() => {
    const T = window.__TC3D, X = T.api, H = window.H = { T, E: X('economy'), P: X('player'), C: X('city'), U: X('ui'), I: () => X('city').inside(), M: () => X('city').mall() };
    try { X('traffic').setDensity(0); X('police').setEnabled(false); } catch { /* */ }
    T.step(5); T.settings.set('quality', 'low'); if (H.P.mode() === 'drive') { H.P.exit(); T.step(60); }
    H.E.unlock('garage'); // כמו אחרי משימה 2: לפניה לא קונים עסקים (econ.json: businesses.firstNeed)
    H.b = (id) => H.E.businesses().find((b) => b.id === id);
    H.go = (x, z) => { H.P.teleport(x, z, 0); T.step(70); };
    H.hour = () => { const s = T.state(); T.setTime(Math.min(20, s.tod + 1)); T.emit('clock:hour', {}); };
    H.menu = (I) => I.menu();
  });
};
const until = (f) => page.waitForFunction(f, null, { polling: 100 });
try {
  if (PART !== 'b') {
  await boot('?test&nosave&nomenu&quality=low&tod=12');

  // --- הסניפים ---
  const r0 = await ev(() => {
    const H = window.H, doors = H.I().open(), n = {};
    for (const b of H.E.businesses()) n[b.id] = b.total;
    const cafe = H.E.branches('cafe'), t = performance.now(); for (let i = 0; i < 500; i++) H.E.businesses();
    return { n, doors: doors.filter((d) => d.brand === 'cafe').length, cafe: cafe.length, mall: cafe.some((q) => q.mall), main: cafe[0].main && cafe[0].bid === H.b('cafe').building, ids: new Set(cafe.map((q) => q.bid)).size, ms: (performance.now() - t) / 500 };
  });
  ok('הסניפים: הדלתות של המותג בעיר ועוד החנות שבקניון, בלי כפילויות, ולא יותר מעשרים', r0.cafe === r0.doors + 1 && r0.mall && r0.main && r0.ids === r0.cafe && r0.cafe >= 6 && r0.cafe <= 20, r0);
  ok('עסקים של סניף אחד, דירות, משרדים וחברות: בלי רשת (לקיוסק ולקפה של האגם יש סניף גם בצפון)', r0.n.lakek === 2 && r0.n.lakec === 2 && ['hotel', 'farmshop', 'mall', 'fuel', 'apt_w12a', 'off_hq5', 'co_taxi'].every((id) => r0.n[id] === 1), r0.n);
  ok('businesses() נשאר זול', r0.ms < 0.3, r0.ms.toFixed(3) + ' מ"ש');

  // --- סניף אחד, מתוך סניף שאינו הראשי, במסך הגדול ---
  const d = await ev(() => { const H = window.H; H.E.add(2000, 'test'); H.d = H.I().open().filter((q) => q.brand === 'cafe' && !q.biz)[3]; H.go(H.d.x + H.d.nx * 2, H.d.z + H.d.nz * 2); H.I().enter(H.d); return H.d.bid; });
  await until(() => { window.H.T.step(1); return window.H.I().inside(); });
  await ev(() => { window.H.I().openShop(); }); await shot('branch_shop');
  // 3.3: הכרטיס "לקנות את העסק" (אין לו צילום) העלים את התמונות של כל המוצרים. ובקניית סניף: ציור לכל אפשרות, והכפתור "לקנות"
  const seen = async () => { for (let i = 0; i < 80; i++) { const q = await ev(() => window.H.T.state().ui.shop); if (q && q.items.length && q.layout) return q; await page.waitForTimeout(150); } return null; };
  const pic1 = await seen(); ok('בתפריט החנות: תמונה לכל מוצר, גם כשיש כרטיס "לקנות את העסק"', !!pic1 && pic1.items.length > 3 && pic1.items.some((q) => /לקנות את העסק/.test(q.name)) && pic1.items.every((q) => q.shot), pic1 && pic1.items.map((q) => [q.name, q.shot]));
  const s1 = await ev(() => { const H = window.H, m0 = H.I().menu(); H.I().choose(/לקנות את העסק/); return { first: m0.options, m: H.I().menu(), one: H.E.branchDeal('cafe', H.d.bid), all: H.E.branchDeal('cafe', 'all') }; });
  const pic2 = await seen(); ok('בקניית סניף: ציור לכל אפשרות, והכפתור "לקנות"', !!pic2 && pic2.items.length >= 2 && pic2.items.every((q) => q.shot) && /לקנות/.test(pic2.buy) && !/להזמין/.test(pic2.buy), pic2 && [pic2.buy, pic2.items.map((q) => [q.name, q.shot])]);
  ok('בתפריט החנות יש שורה "לקנות את העסק"', s1.first.some((o) => /לקנות את העסק/.test(o)), s1.first);
  ok('בסניף: "הסניף הזה" ו"כל הרשת — N סניפים", עם המחירים', s1.m.options[0] === 'הסניף הזה · ₪660' && s1.m.options[1] === `כל הרשת — ${r0.cafe} סניפים · ₪${s1.all.price.toLocaleString('en-US')}`, s1.m);
  ok('המחיר של הרשת: סכום הסניפים פחות 10%', s1.all.price === Math.round(660 * r0.cafe * 0.9) && s1.all.reason === 'אין מספיק כסף' && s1.one.add === 11 && s1.one.back === 60, s1.all.price);
  await shot('branch_choice');
  const dom = await ev(() => [...document.querySelectorAll('.choice .sh-card')].slice(0, 2).map((c) => c.textContent));
  ok('על כל כרטיס כתוב מחיר, הכנסה לשעה וזמן החזר', dom.length === 2 && dom.every((t) => /₪/.test(t) && /לשעה/.test(t) && /חוזר תוך \d+ דקות/.test(t)), dom);
  const s2 = await ev(() => { const H = window.H, m = H.E.money(); H.I().choose(/^כל הרשת/); H.T.step(2); const none = H.E.money() === m; H.I().openShop(); H.I().choose(/לקנות את העסק/); H.I().choose(/^הסניף הזה/); H.T.step(30); return { none, paid: m - H.E.money(), b: H.b('cafe'), here: H.E.own('cafe', H.d.bid), main: H.E.own('cafe', H.b('cafe').building), own: H.I().own() }; });
  ok('אין כסף לרשת — לא נקנה כלום', s2.none);
  ok('הסניף הזה נקנה: ₪660 פחות מענק הנכס הראשון, והסניף הראשי עוד לא', s2.paid === 560 && s2.here && !s2.main && s2.b.have === 1 && s2.b.income === 11 && s2.own.owned, [s2.paid, s2.b.have, s2.b.income]);
  await ev(() => { const H = window.H; H.I().openShop(); H.I().choose(/העסק שלך/); }); await shot('branch_manage');
  const s3 = await ev(() => { const H = window.H, m = H.I().menu(); H.I().choose(/לקנות עוד סניפים/); return { m, more: H.I().menu() }; });
  ok('ניהול מתוך הסניף: קופה, עוד סניפים, שדרוג, עובד ומכירה', s3.m && ['קופה', 'עוד סניפים', 'לשדרג', 'עובד', 'למכור'].every((q) => s3.m.options.some((o) => o.includes(q))) && /יש לך 1 מתוך/.test(s3.m.title), s3.m);
  ok('"כל מה שנשאר" — סניף אחד פחות', s3.more.options[0].startsWith(`כל מה שנשאר — ${r0.cafe - 1} סניפים`), s3.more);
  await ev(() => window.H.I().exit()); await until(() => { window.H.T.step(1); return window.H.I().state() === 'out'; });

  // --- חלק מהרשת, מהטלפון ומרחוק ---
  const p0 = await ev(() => { const H = window.H; H.E.add(9000, 'test'); H.go(1900, 300); H.U.openPhone('bizinfo', { id: 'cafe', title: 'קפה טורבו' }); H.T.step(2); return { offers: [...document.querySelectorAll('[data-offer]')].map((q) => q.textContent), share: (document.querySelector('.bz-share') || {}).textContent, seen: [...document.querySelectorAll('[data-offer]')].every((q) => { const a = q.getBoundingClientRect(), v = document.querySelector('.phone-wrap .pcont').getBoundingClientRect(); return a.top >= v.top && a.bottom <= v.bottom && a.left >= v.left && a.right <= v.right; }) }; });
  await shot('phone_business');
  ok('בטלפון: "יש לך 1 מתוך N", הסניף הקרוב וכל מה שנשאר', /1 מתוך/.test(p0.share) && p0.offers.length === 2 && /הסניף הקרוב/.test(p0.offers[0]) && /כל מה שנשאר/.test(p0.offers[1]), p0);
  ok('ב-1366×768 שתי הבחירות והמחירים נראים בלי גלילה', p0.seen);
  const p1 = await ev(() => { const H = window.H, m = H.E.money(); document.querySelector('[data-offer="one"]').click(); H.T.step(2); const one = [m - H.E.money(), H.b('cafe').have]; document.querySelector('.bz-list').click(); H.T.step(2); const rows = [...document.querySelectorAll('.bz-br')]; const near = rows[0].textContent, n = rows.length; rows[2].querySelector('.btn').click(); H.T.step(2); return { one, near, n, have: H.b('cafe').have, app: H.T.state().ui.phone }; });
  await shot('phone_branches');
  ok('קנייה מרחוק: הסניף הקרוב, ואחר כך סניף מהרשימה', p1.one[0] === 660 && p1.one[1] === 2 && p1.n === r0.cafe - 2 && p1.have === 3 && /במרחק/.test(p1.near), p1);
  const p2 = await ev(() => { const H = window.H; document.querySelector('[data-id="br_own"]').click(); const rows = [...document.querySelectorAll('.bz-br')], b = rows[0].querySelectorAll('.btn'); b[1].click(); const gps = H.T.state().ui; return { n: rows.length, gps: JSON.stringify(gps).includes('gps') }; });
  ok('הסניפים שלי ברשימה, עם ניווט', p2.n === 3, p2);

  // --- קופה, שדרוג ועובד לפי מספר הסניפים ---
  const g = await ev(() => {
    const H = window.H, E = H.E, o = {}, L = E.branches('cafe').filter((q) => q.mine && !q.mall); H.U.closePhone(); E.add(20000, 'test');
    H.go(1900, 300); E.collect('cafe', { remote: true }); H.hour(); o.hour = [E.till('cafe'), H.b('cafe').income, H.b('cafe').cap];
    const mm = E.money(); H.go(L[1].x + L[1].nx * 3, L[1].z + L[1].nz * 3); o.free = [mm, E.money() - mm, E.till('cafe')];
    const u = E.nextUpgrade('cafe'), m1 = E.money(); E.upgradeBusiness('cafe'); o.up = [u.price, u.add, m1 - E.money(), H.b('cafe').income];
    const c = E.candidates('cafe')[0], m2 = E.money(); E.hire('cafe', c.id); o.hire = [c.fee, c.add, m2 - E.money(), H.b('cafe').income];
    const D = E.branchDeal('cafe', E.branches('cafe').find((q) => !q.mine).bid); o.next = [D.price, D.add, D.back];
    o.sellOne = [E.sellPrice('cafe', L[0].bid), E.sellPrice('cafe')];
    const m3 = E.money(); E.sellBusiness('cafe', L[0].bid); o.sold = [E.money() - m3, H.b('cafe').have, E.level('cafe'), E.own('cafe', L[0].bid)];
    return o;
  });
  ok('קופה אחת: שעה של שלושה סניפים, והתקרה גדלה איתם', g.hour[0] === 33 && g.hour[1] === 33 && g.hour[2] === 33 * 16, g.hour);
  ok('איסוף בלי עמלה ליד כל סניף שלך', g.free[1] === 33 && g.free[2] === 0, g.free);
  ok('שדרוג לשלושה סניפים: פי שלושה במחיר ובתוספת', g.up[0] === 3 * 180 && g.up[1] === 9 && g.up[2] === g.up[0] && g.up[3] === 42, g.up);
  ok('עובד: גיוס ותוספת לפי מספר הסניפים', g.hire[0] === 540 && g.hire[2] === 540 && g.hire[3] === 42 + g.hire[1], g.hire);
  ok('סניף נוסף ברמה 2 עם עובד עולה לפי ההכנסה הזאת', g.next[0] === 660 + 180 + 180 && g.next[1] === 17 && g.next[2] === 60, g.next);
  ok('מכירת סניף אחד: 75%, והשאר נשארים ברמה שלהם', g.sold[0] === Math.round(840 * 0.75) && g.sellOne[1] === g.sellOne[0] * 3 && g.sold[1] === 2 && g.sold[2] === 2 && !g.sold[3], [g.sellOne, g.sold]);

  // --- אירוע בסניף, שלטים ומפה ---
  const w = await ev(() => {
    const H = window.H, E = H.E, o = {}, L = E.branches('cafe').filter((q) => q.mine && !q.mall), q = L.find((x) => !x.main) || L[0];
    H.go(q.x + q.nx * 6, q.z + q.nz * 6); E.startBusinessEvent('cafe', 'fault'); H.T.step(20); const e = E.businessEvent(); o.ev = [e.bid === q.bid, Math.hypot(e.x - q.x, e.z - q.z)];
    const sp = H.T.state().economy.live.spot; o.spot = Math.hypot(sp.x - q.x, sp.z - q.z);
    E.collect('cafe', { remote: true }); H.hour(); o.slow = [E.till('cafe'), H.b('cafe').income];
    o.signs = H.T.state().economy.signs; o.n = L.length; H.q = q;
    const board = (() => { let b = null; H.T.api('render').scene().traverse((m) => { if (m.userData && m.userData.board && /city/.test(m.name)) b = b || m; }); return b; })();
    if (board) { const P = board.geometry.attributes.position.array; let n = 0; for (let i = 0; i < P.length; i += 3) if (Math.hypot(P[i] - q.x, P[i + 2] - q.z) < 5 && P[i + 1] - e0() > 1.2 && P[i + 1] - e0() < 3.2) n++; o.verts = n; }
    { const G = board.geometry, roam = board.userData.roam, D = G.drawRange; let k = 0; if (G.index) for (let i = 0; i < Math.min(G.index.count, D.count); i++) { const v = G.index.array[i]; if (v >= roam[0] && v < roam[1]) k++; } o.drawn = !G.index || k === roam[1] - roam[0]; }
    function e0() { return H.T.api('world').heightAt(q.x, q.z); }
    return o;
  });
  ok('תקלה קורית ליד הדלת של הסניף שלך הקרוב', w.ev[0] && w.ev[1] < 0.1 && w.spot < 7, w);
  ok('תקלה בסניף אחד מתוך שניים עוצרת רבע מההכנסה', Math.abs(w.slow[0] - w.slow[1] * 0.75) <= 1, w.slow);
  ok('שלט "בבעלות טורבו" על כל סניף שלך', w.signs === w.n && w.verts >= 100 && w.drawn, [w.signs, w.n, w.verts, w.drawn]);
  await ev(() => { const H = window.H, q = H.q, tx = -q.nz, tz = q.nx, y = H.T.api('world').heightAt(q.x, q.z); H.P.cameraCut({ x: q.x + q.nx * 4.4 + tx * 6.2, y: y + 2.3, z: q.z + q.nz * 4.4 + tz * 6.2, lx: q.x - q.nx + tx * 1.2, ly: y + 2.2, lz: q.z - q.nz + tz * 1.2, fov: 48, duration: 9, then: 'back', blend: 0.1 }); H.T.step(20); }); await shot('street_sign'); await ev(() => window.H.T.step(600));
  const mp = await ev(() => { const H = window.H; H.U.openMap(); H.T.step(3); const L = H.U.places().filter((p) => p.src === 'shop' && p.mine), own = H.E.branches('cafe').filter((q) => q.mine && !q.mall); H.T.step(2); return { mine: L.map((p) => p.ref).sort(), own: own.map((q) => q.bid).sort() }; });
  await shot('map');
  ok('במפה מסומנים הסניפים שלך, ורק הם', mp.mine.join() === mp.own.join(), mp);

  // --- כל הרשת, מהטלפון, עם אישור ---
  const c = await ev(() => {
    const H = window.H, E = H.E, o = {}; if (H.U.closeMap) H.U.closeMap(); H.T.input.tap('cancel'); H.T.step(3); E.add(80000, 'test'); H.U.openPhone('bizinfo', { id: 'cafe', title: 'קפה טורבו' }); H.T.step(2);
    const D = E.branchDeal('cafe', 'all'), m = E.money(), all = () => document.querySelector('[data-offer="all"]'); all().click(); H.T.step(2); o.once = [m === E.money(), all().className.includes('armed'), /יישארו/.test(all().textContent)]; all().click(); H.T.step(2);
    const b = H.b('cafe'); o.all = [m - E.money(), D.price, b.have, b.total, b.full, b.income, b.unit * b.total, E.branchDeal('cafe', 'all'), E.buy('cafe', 'all').reason]; return o;
  });
  await shot('phone_chain');
  ok('רשת שלמה: הלחיצה הראשונה רק מבקשת אישור', c.once.every(Boolean), c.once);
  ok('השנייה קונה את כל מה שנשאר, וההכנסה היא של כולם', c.all[0] === c.all[1] && c.all[2] === c.all[3] && c.all[4] && c.all[5] === c.all[6] && c.all[7] === null && /כבר שלך/.test(c.all[8]), c.all);
  const news = await ev(() => { const n = window.H.U.news(); return n && n.rows ? n.rows().map((r) => r.h) : []; });
  ok('חדשות טורבו: כל הרשת', news.some((h) => /כל הרשת של קפה טורבו/.test(h)), news.slice(0, 5));

  }
  if (PART !== 'a') {
  // --- הקניון ---
  await boot('?test&nosave&nomenu&quality=low&tod=12'); await ev(() => { window.H.T.emit('story:chapter', { chapter: 6 }); window.H.E.add(9000, 'test'); });
  await ev(() => { const H = window.H; H.U.closePhone(); H.T.step(5); const m = H.M().door(); H.go(m.x + m.nx * 3, m.z + m.nz * 3); H.M().enter(); });
  await until(() => { window.H.T.step(1); return window.H.M().inside(); });
  const ml = await ev(() => { const H = window.H, M = H.M(), o = {}; const at = (id) => { const a = M.actions().find((x) => x.id === id); M.walkTo(a.x, a.z); H.T.step(2); H.T.input.tap('action'); H.T.step(2); return M.menu(); }; const pick = (re) => { const m = M.menu(), i = m.options.findIndex((q) => re.test(q)); const el = document.querySelector(`.choice [data-opt="${i}"]`); el.click(); if (document.querySelector('.choice') && M.menu() && M.menu().title === m.title && document.contains(el)) el.click(); H.T.step(2); };
    o.shop = at('shop-books'); pick(/לקנות את העסק/); o.menu = M.menu(); const m = H.E.money(); pick(/^הסניף הזה/); o.own = [H.E.own('books', 'mall'), m - H.E.money(), H.b('books').have]; return o; });
  ok('בקניון: אותן שתי בחירות, והסניף שבקניון נקנה', ml.menu && /^הסניף הזה/.test(ml.menu.options[0]) && /^כל הרשת/.test(ml.menu.options[1]) && ml.own[0] && ml.own[1] === 1700 && ml.own[2] === 1, ml);
  await shot('mall_bought');
  await ev(() => window.H.M().exit()); await until(() => { window.H.T.step(1); return window.H.M().state() === 'out'; });

  // --- שמירה: חדשה, וישנה (בלי br) ---
  await boot('?test&persist&nosave&nomenu&tod=12');
  const fx = JSON.parse(JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/save/fixtures/v204_middle.json'), 'utf8')).raw);
  const sv = await ev((f) => {
    const H = window.H, E = H.E, T = H.T, o = {}; f.systems.economy.biz = { cafe: { owned: true, till: 70, earned: 900, lv: 3, w: 'kind' }, hotel: { owned: true, till: 5, earned: 10 }, farmshop: { owned: true, till: 1, earned: 1 } }; f.systems.economy.money = 90000;
    localStorage['tc3d.save.old2'] = JSON.stringify(f); o.ok = T.load('old2'); T.step(20); const b = H.b('cafe'), unit = b.unit;
    o.old = [b.have, E.own('cafe', b.building), b.level, b.worker, b.till, b.income === unit, E.own('hotel'), E.own('farmshop'), H.b('hotel').have];
    const L = E.branches('cafe'); E.buy('cafe', L[5].bid); E.buy('cafe', 'mall'); T.save('new2'); const s = JSON.parse(localStorage['tc3d.save.new2']).systems.economy.biz; o.raw = [s.cafe.br, s.hotel.br];
    E.sellBusiness('cafe'); T.step(5); o.gone = E.own('cafe'); T.load('new2'); T.step(20); const c = H.b('cafe'); o.back = [c.have, E.own('cafe', L[5].bid), E.own('cafe', 'mall'), c.level, c.worker];
    s.cafe.br = [L[0].bid, 999999]; const j = JSON.parse(localStorage['tc3d.save.new2']); j.systems.economy.biz = s; localStorage['tc3d.save.odd'] = JSON.stringify(j); T.load('odd'); T.step(5); o.odd = [H.b('cafe').have, E.branches('cafe').filter((q) => q.mine).length]; return o;
  }, fx);
  ok('שמירה ישנה: הסניף הראשי שלך, עם הרמה, העובד, הקופה וההכנסה', sv.ok && sv.old.join() === [1, true, 3, 'kind', 70, true, true, true, 1].join(), sv.old);
  ok('שמירה חדשה: הסניפים נשמרים, ועסק של סניף אחד נשאר כמו שהיה', sv.raw[0].length === 3 && !sv.raw[1] && !sv.gone && sv.back.join() === '3,true,true,3,kind', [sv.raw, sv.back]);
  ok('בניין שכבר אינו סניף: מקבלים אחר במקומו', sv.odd.join() === '2,2', sv.odd);
  }
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 4).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String((e && e.stack) || e).slice(0, 900)); } finally { await browser.close(); server.close(); }
console.log(bad ? `\n${bad} נכשלו` : '\nהכול עבר');
process.exit(bad ? 1 : 0);
