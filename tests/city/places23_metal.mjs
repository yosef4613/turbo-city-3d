#!/usr/bin/env node
// מטרו עבודות מתכת: פחחות לרכב האמיתי של השחקן (מחיר, נזק, רישום, מכה חדשה), והלוחית מהמכבש. TC3D_DIST=<בנייה> node tests/city/places23_metal.mjs [--shots תיקייה]
import { open } from './places23_lib.mjs';
const { ok, ev, shot, done } = await open(); let r;
r = await ev(async () => { const H = window.__H; return { b: await H.walkIn('metal'), calls: 0 }; }); ok('נכנסים ברגל דרך הדלת', r.b === 'metal', r);
r = await ev(() => { const H = window.__H, m0 = H.money(); H.f('tin'); H.s(4); const menu = H.RM.menu(); return { menu, d: H.money() - m0, mine: H.R().mt.car.mine }; }); ok('בלי רכב ליד הדלת: אין עסקה ואין חיוב', !r.menu && r.d === 0 && !r.mine, r);
r = await ev(async () => {
  const H = window.__H, T = H.T, P = T.api('player'), V = T.api('vehicles'), d = H.RM.door('metal'); H.RM.exit('main'); T.step(5); T.api('economy').add(5000, 'test');
  const vid = V.spawn('polo', { x: d.x + d.nx * 9, z: d.z + d.nz * 9, heading: 0 }, { driver: 'none', color: '#2F7FD1' }); H.vid = vid; P.enter(vid); for (let i = 0; i < 60 && P.mode() !== 'drive'; i++) T.step(5); const mode = P.mode(); V.setDamage(vid, 0.6); P.exit(); for (let i = 0; i < 60 && P.mode() !== 'foot'; i++) T.step(5);
  return { mode, last: P.lastVehicle() === vid, full: T.api('economy').repairCost(vid), dmg: V.get(vid).damage, b: await H.walkIn('metal') };
}); ok('רכב פגוע חונה בחוץ, ונכנסים', r.mode === 'drive' && r.last && r.b === 'metal' && Math.abs(r.dmg - 0.6) < 0.01, r); const full = r.full;
r = await ev(() => { const H = window.__H; return { car: { ...H.R().mt.car }, dents: H.R().mt.dents.count }; }); ok('הרכב עצמו עומד בתא, עם שקעים', r.car.mine && r.dents > 2, r);
r = await ev(() => { const H = window.__H, near = H.f('tin'), menu = H.RM.menu(), m0 = H.money(), dents0 = H.R().mt.dents.at(0); void dents0; const t = H.pick(0); return { near, title: menu && menu.title, t, d: H.money() - m0, dmg: H.T.api('vehicles').get(H.vid).damage, job: !!H.R().mt.job }; });
ok('משלמים חצי ממחיר המוסך', r.d === -Math.max(10, Math.round(full / 20) * 10), { ...r, full }); ok('40% מהנזק נשאר למוסך', Math.abs(r.dmg - 0.24) < 0.005 && r.job, r.dmg);
await ev(() => window.__H.s(130)); await shot('metal_tin_work'); r = await ev(() => { const H = window.__H; H.s(340); return { job: H.R().mt.job, show: H.R().mt.car.show, tin: H.R().mem.tin, garage: H.T.api('economy').repairCost(H.vid) }; }); ok('העבודה נגמרת, והמוסך עדיין צריך לתקן את השאר', !r.job && Math.abs(r.show - 0.24) < 0.03 && r.garage > 0 && r.garage < full, r); await shot('metal_tin_done');
r = await ev(() => { const H = window.__H, m0 = H.money(); H.f('tin'); return { menu: H.RM.menu(), d: H.money() - m0 }; }); ok('אי אפשר ליישר שוב ושוב עד אפס', !r.menu && r.d === 0, r);
r = await ev(() => { const H = window.__H; H.T.api('vehicles').setDamage(H.vid, 0.5); const f = H.T.api('economy').repairCost(H.vid); H.f('tin'); const m0 = H.money(); H.pick(0); return { f, d: H.money() - m0, dmg: H.T.api('vehicles').get(H.vid).damage }; }); ok('מכה חדשה: משלמים רק על מה שנוסף', r.d < 0 && -r.d < r.f / 2 && Math.abs(r.dmg - 0.344) < 0.01, r);
r = await ev(() => { const H = window.__H; H.s(420); H.T.api('vehicles').repair(H.vid); const a = !H.RM.mem('metal').tin; H.T.api('vehicles').setDamage(H.vid, 0.3); H.f('tin'); const menu = !!H.RM.menu(); H.T.api('ui').closeChoice(); H.s(3); return { a, menu }; }); ok('תיקון מלא במוסך מנקה את הרישום', r.a && r.menu, r);
r = await ev(() => { const H = window.__H; H.T.api('economy').spend(H.money(), 'test'); H.f('tin'); H.pick(0); return { m: H.money(), dmg: H.T.api('vehicles').get(H.vid).damage, job: !!H.R().mt.job }; }); ok('בלי כסף אין עבודה', r.m === 0 && Math.abs(r.dmg - 0.3) < 0.01 && !r.job, r);
// ---------- הלוחית ----------
r = await ev(() => { const H = window.__H; H.f('press'); const t = H.pick(1); H.s(75); return { t, mine: H.R().mt.press.mine, y: H.R().props.ram.position.y }; }); await shot('metal_press'); ok('המכבש יורד על הלוחית', !!r.mine && r.y < 2, r);
r = await ev(() => { const H = window.__H; H.s(260); return { plate: H.R().mem.plate, sheet: !!H.R()._sheet }; }); await shot('metal_plate'); ok('הלוחית נחתכה ונשמרה', r.plate === 'צוות טורבו' && r.sheet, r);
r = await ev(() => { const H = window.__H; H.s(20); H.T.input.tap('action'); H.s(5); const closed = !H.R()._sheet && !H.R().locked; H.f('press'); const menu = H.RM.menu(); H.s(400); return { closed, menu, plate: H.R().mem.plate, saved: H.RM.save().metal.plate }; }); ok('פעם אחת בלבד, והדף נסגר', r.closed && !r.menu && r.plate === r.saved, r);
r = await ev(async () => { const H = window.__H; H.RM.exit('main'); H.T.step(5); const b = await H.walkIn('metal'); return { b, plate: H.R().mem.plate }; }); ok('יציאה וכניסה: הלוחית עדיין שם', r.b === 'metal' && r.plate === 'צוות טורבו', r);
await done();
