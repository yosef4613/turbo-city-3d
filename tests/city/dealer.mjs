#!/usr/bin/env node
// סוכנות הרכב (r7-dealer): מגיעים ברכב, חונים, נכנסים בהליכה, קונים ליד רכב ואצל המוכר, יוצאים אל הרכב ונוסעים, נסיעת מבחן, שמירה וטעינה, תקציב הציור.
// node tests/city/dealer.mjs [--no-build] (TC3D_DIST — בנייה אחרת) [--shots=תיקייה]
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
import { toWorld, headingOf, lineup, LINEUPS, DEALER, LOT_CARS, GUEST, PICKUP, inLot, toLocal } from '../../src/shared/dealer.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), shots = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? '✓ ' : '✗ ') + n + (c || x === '' ? '' : ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)))); if (!c) bad++; };
// ---------- הנתונים ----------
for (let n = 0; n < LINEUPS; n++) { const L = lineup(n); ok(`תצוגה ${n + 1}: 9 רכבים ו-3 דו־גלגליים, בלי דגם כפול`, L.length === 12 && new Set(L.map((s) => s.type)).size === 12); }
ok('התצוגה מתחלפת כל יום', lineup(1)[4].type !== lineup(2)[4].type && lineup(1)[4].type === lineup(1 + LINEUPS)[4].type);
ok('כל הרכבים, החניות והמסירה בתוך המגרש', [...LOT_CARS, ...GUEST, ...PICKUP].every((q) => inLot(...toWorld(q.x, q.d), -1.5)));

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(240000); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /חדרים|dealer|landmarks/.test(m.text()))) errs.push(m.text().slice(0, 200)); });
  await page.goto(server.url + '?test&persist&nosave&nomenu&rstill&quality=low&rq=low&tod=11'); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  const ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms), snap = async (n) => { if (shots) await page.screenshot({ path: path.join(shots, n + '.jpg'), type: 'jpeg', quality: 80 }); };
  await ev(() => { const T = window.__TC3D; window.H = { T, E: T.api('economy'), P: T.api('player'), V: T.api('vehicles'), R: T.api('city').rooms() }; H.st = () => ({ room: H.R.state(), money: H.E.money(), cars: H.E.ownedVehicles().map((v) => v.id), mode: H.P.mode(), pos: H.P.position() }); H.E.unlock('garage'); T.step(20); });
  const go = async (until, n = 30) => { for (let i = 0; i < n; i++) { await ev(() => { H.T.input.hold('up'); H.T.step(12); }); if (await ev(until)) break; } await ev(() => H.T.input.release('up')); };
  const inside = async () => { for (let i = 0; i < 60; i++) { await ev(() => H.T.step(4)); if (await ev(() => H.R.state() === 'in')) return true; await wait(150); } return false; };
  const at = (x, z, yaw = 0) => ev(([x, z, yaw]) => { H.R.walkTo(x, z, yaw, 0); H.T.step(8); return H.R.near(); }, [x, z, yaw]);
  const press = async (k) => { await page.keyboard.press(k); await ev(() => H.T.step(12)); await wait(250); };

  // ---------- המפה והדרך ----------
  const w = await ev(() => { const W = H.T.api('world'), p = W.poi('car_dealer'), r = p && W.nearestRoad(p.x, p.z, 80); return { p, r, cars: H.E.vehicleCatalog().length }; });
  ok('הסוכנות במפה, ליד שדרה', !!w.p && !!w.r, w); ok('כל 12 הרכבים שבתצוגה בקטלוג', await ev((t) => t.every((x) => H.E.vehicleCatalog().some((c) => c.id === x)), [...new Set([0, 1, 2, 3].flatMap((n) => lineup(n).map((s) => s.type)))]));
  // ---------- זאב מפנה לסוכנות, פעם אחת, כשיש כסף לרכב ראשון ----------
  const hi = await ev(() => { const n = () => H.T.events(400).filter((e) => (e.type || e[0]) === 'dealer:hint').length; H.T.step(330); const a = n(); H.E.add(1000, 'test'); H.T.step(330); const b = n(), g = H.T.api('ui').gps(), p = H.T.api('world').poi('car_dealer'); H.T.step(660); return { a, b, c: n(), gps: !!g && Math.hypot(g.x - p.x, g.z - p.z) < 5 }; });
  ok('עם מספיק כסף: הודעה אחת מזאב, והסוכנות מסומנת במפה', hi.a === 0 && hi.b === 1 && hi.c <= 1 && hi.gps, hi);
  // ---------- מגיעים ברכב, נכנסים מהשדרה וחונים ----------
  const D = DEALER, [ax, az] = toWorld(D.drive.x, -32), h0 = headingOf(0);
  await ev(([x, z, h]) => { if (H.P.mode() !== 'drive') H.P.enter(H.V.spawn('sedan', { x, z, heading: h }, { driver: 'none' })); H.V.teleport(H.P.vehicle(), { x, z, heading: h }); H.T.step(20); }, [ax, az, h0]);
  await ev(() => { H.T.input.hold('up'); H.T.step(110); H.T.input.clear(); H.T.input.hold('down'); H.T.step(60); H.T.input.clear(); H.T.step(20); });
  const drv = await ev(() => { const v = H.V.get(H.P.vehicle()); return { x: v.x, z: v.z, dmg: v.damage }; });
  ok('נכנסים ברכב מהשדרה בלי להיתקע', inLot(drv.x, drv.z, -2) && !(drv.dmg > 0.01), drv);
  await ev(() => { H.V.teleport(H.P.vehicle(), { ...H.P.position() }); H.P.exit(); H.T.step(60); });
  // רכב שלמכירה עוצר רכב נוסע
  const [tx, tz] = toWorld(LOT_CARS[4].x, -12), hit = await ev(([x, z, h]) => { const v = H.V.spawn('sedan', { x, z, heading: h }, { driver: 'none' }); H.P.enter(v); H.T.step(60); H.V.teleport(v, { x, z, heading: h }); H.T.input.hold('up'); H.T.step(150); H.T.input.clear(); const q = H.V.get(v), o = { x: q.x, z: q.z }; H.P.exit(); H.T.step(40); H.V.despawn(v); return o; }, [tx, tz, headingOf(Math.PI)]);
  ok('רכב שלמכירה עוצר רכב נוסע', toLocal(hit.x, hit.z)[1] > -23.2 && toLocal(hit.x, hit.z)[1] < -13, toLocal(hit.x, hit.z));
  // ---------- נכנסים בהליכה ----------
  await ev(([x, z, h]) => { H.P.teleport(x, z, h); H.T.step(20); }, [...toWorld(0, -7), h0]); await snap('1_door');
  await go(() => H.R.state() !== 'out'); ok('נכנסים בהליכה, בלי מקש', await inside(), await ev(() => H.R.err()));
  const st = await ev(() => { H.T.step(5); const i = H.T.api('render').renderer().info.render; return { calls: i.calls, tris: i.triangles, acts: H.R.actions().length }; });
  ok(`האולם: ${st.calls} קריאות ציור (עד 60)`, st.calls <= 60, st); await snap('2_hall');
  const way = await ev((P) => P.filter(([x, z]) => { const p = H.R.path(x, z); return !p || !p.length; }), [[-16.4, -10.8], [-3.4, -17.5], [-11.2, -19.7], [-13.8, -17.4], [10.9, -8.9], [3.6, -16.4], [-17, -13.6]]);
  ok('יש דרך פנויה מהכניסה אל הדלת הצדדית, זלמן, הקפה, הדו־גלגליים והיוקרה', !way.length, way);
  // ---------- קונים ליד רכב ----------
  const L = lineup(1), w1 = L[0], m0 = await ev(() => H.E.money());
  ok('ליד הרכב: F עם השם והמחיר', (await at(-10.9, -5.2)) === 'car:w1');
  await ev(() => H.T.input.tap('action')); await wait(500); ok('F פותח כרטיס עם קנייה ונסיעת מבחן', await ev(() => document.querySelectorAll('.tcui .choice .sh-card').length === 2), await ev(() => document.querySelectorAll('.tcui .choice .sh-card').length)); await snap('3_card');
  await press('KeyF'); ok('בלי מספיק כסף לא קונים', await ev(([id, m]) => !H.E.ownedVehicles().some((v) => v.id === id) && H.E.money() === m, [w1.type, m0]));
  await ev(() => H.E.add(20000, 'test')); const m1 = await ev(() => H.E.money());
  await at(-10.9, -5.2); await ev(() => H.T.input.tap('action')); await wait(500); await press('KeyF');
  const b1 = await ev((id) => { const c = H.E.vehicleCatalog().find((v) => v.id === id), v = c.vid && H.V.get(c.vid); return { owned: c.owned, price: c.price, money: H.E.money(), v: v && { x: v.x, z: v.z, color: H.V.saveState(c.vid).color } }; }, w1.type);
  ok('קונים ליד הרכב: המחיר ירד והרכב שלך', b1.owned && m1 - b1.money === b1.price, b1); ok('הרכב מחכה בסככת המסירה, בצבע שהיה בתצוגה', !!b1.v && Math.hypot(b1.v.x - toWorld(-21, 6.2)[0], b1.v.z - toWorld(-21, 6.2)[1]) < 1.5 && String(b1.v.color).toLowerCase() === w1.color.toLowerCase(), b1);
  // ---------- אצל המוכר: המסך הגדול ----------
  ok('ליד זלמן: F פותח את כל הקטלוג', (await at(-3.4, -17.5, Math.PI)) === 'seller'); await ev(() => H.T.input.tap('action')); await wait(1200); await ev(() => H.T.step(6));
  const hall = await ev(() => H.T.state().ui.hall); ok(`מסך הרכבים: ${hall && hall.n} רכבים`, !!hall && hall.n >= 55, hall); await wait(2500); await ev(() => H.T.step(20)); await snap('4_catalog');
  const pickd = await ev(() => { const h = H.T.state().ui.hall; return h.cur && h.cur.id; }), have = await ev(() => H.E.ownedVehicles().length); await press('KeyF'); await wait(300);
  const b2 = await ev(() => ({ n: H.E.ownedVehicles().length, hall: H.T.state().ui.hall })); ok('קונים גם מהמסך, והוא נסגר', b2.n === have + 1 && !b2.hall, { pickd, b2 });
  // ---------- יוצאים אל הרכב ----------
  await at(-16, -10.8, -Math.PI / 2); await go(() => H.R.state() === 'out', 20); await wait(500); await ev(() => H.T.step(30)); await snap('5_delivery');
  const o = await ev((id) => { const c = H.E.vehicleCatalog().find((v) => v.id === id), v = H.V.get(c.vid), p = H.P.position(); return { state: H.R.state(), d: Math.hypot(v.x - p.x, v.z - p.z) }; }, w1.type);
  ok('יוצאים בהליכה מהדלת הצדדית, ליד הרכב החדש', o.state === 'out' && o.d < 7, o);
  await ev((id) => { const c = H.E.vehicleCatalog().find((v) => v.id === id); H.P.enter(c.vid); H.T.step(60); H.p0 = H.P.position(); H.T.input.hold('up'); H.T.step(230); H.T.input.clear(); }, w1.type);
  const dv = await ev(() => { const p = H.P.position(), v = H.V.get(H.P.vehicle()); return { d: Math.hypot(p.x - H.p0.x, p.z - H.p0.z), dmg: v.damage, type: v.type }; }); ok('נוסעים ברכב החדש ישר מהסככה', dv.type === w1.type && dv.d > 5 && dv.dmg < 0.01, dv);
  await ev(() => { for (let i = 0; i < 25; i++) { H.T.step(1); H.T.render(); } }); await wait(300); await snap('6_drive_out');
  // ---------- שמירה וטעינה ----------
  const sv = await ev(() => { H.T.save('dealer'); const c = H.E.ownedVehicles().map((v) => v.id), m = H.E.money(); H.E.spend(100, 'x'); H.T.load('dealer'); H.T.step(30); return { a: c.join(), b: H.E.ownedVehicles().map((v) => v.id).join(), m, m2: H.E.money() }; });
  ok('שמירה וטעינה: הרכבים והכסף נשארים', sv.a === sv.b && sv.m === sv.m2, sv);
  // ---------- נסיעת מבחן ----------
  await ev(async () => { if (H.P.mode() === 'drive') H.P.exit(); H.T.step(40); await H.R.enter('dealer', { force: true }); H.T.step(10); });
  const m2 = await ev(() => H.E.money()); await at(10.9, -5.2); const nr = await ev(() => H.R.near()); await ev(() => H.T.input.tap('action')); await wait(500); await press('Digit2'); await press('KeyF'); for (let i = 0; i < 12; i++) { await wait(150); await ev(() => H.T.step(12)); }
  const t1 = await ev(() => ({ ...H.st(), v: H.P.vehicle() && H.V.get(H.P.vehicle()).type })); ok('נסיעת מבחן: יושבים ברכב בחוץ, בלי תשלום', t1.mode === 'drive' && t1.room === 'out' && t1.money === m2, { nr, t1 });
  // שומרים באמצע נסיעת מבחן (או סוגרים את הדף): אחרי הטעינה — ברגל ליד הדלת, בלי רכב הסוכנות
  const mid = await ev(() => { H.T.save('testdrive'); const d = JSON.parse(localStorage['tc3d.save.testdrive']).systems.player; return { d, still: H.P.mode() }; });
  ok('שמירה באמצע נסיעת מבחן: הרכב של הסוכנות לא נשמר כרכב שלך', mid.still === 'drive' && mid.d.mode === 'foot' && !mid.d.car && Math.hypot(mid.d.x - toWorld(0, -4.2)[0], mid.d.z - toWorld(0, -4.2)[1]) < 1, mid.d);
  await ev(() => { H.tv = H.P.vehicle(); H.T.step(60 * 78); }); const t2 = await ev(() => ({ mode: H.P.mode(), gone: !H.V.get(H.tv), money: H.E.money() })); ok('אחרי הזמן: הרכב חוזר לסוכנות ויוסף ליד הדלת', t2.mode === 'foot' && t2.gone && t2.money === m2, t2);
  // ---------- הליכה בכל הסוכנות ----------
  ok('אין שגיאות', errs.length === 0, errs.slice(0, 4));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e && e.stack)); } finally { await browser.close(); if (server.close) server.close(); }
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
