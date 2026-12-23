// ביקורת כסף (מכונה 61) 2: כסף אינסופי? (קנייה־מכירה, שינה חוזרת, טעינה מיום אחר), שמירה וטעינה (צבע, רכב, מכירה), הבית: כניסה, קנייה, שינה.
import { start } from './lib.mjs';
const g = await start({ view: [1280, 720] });
const log = (n, x) => console.log(n, JSON.stringify(x));
const A = (id, fn, ...a) => g.ev(([i, f, b]) => window.__TC3D.api(i)[f](...b), [id, fn, a]);
const E = (fn, ...a) => A('economy', fn, ...a);
const all = () => g.ev(() => { const s = window.__TC3D.state(); return { day: s.day, tod: s.tod, money: s.economy.money, till: s.economy.biz.till, up: s.economy.up, cars: s.economy.cars, owned: s.economy.biz.owned.length }; });
try {
  await g.ev(() => { const T = window.__TC3D; for (const id of ['m01', 'm02']) T.emit('mission:completed', { id }); T.emit('story:chapter', { chapter: 5 }); T.api('economy').unlock('garage_upgrades'); });
  // קנייה־מכירה
  await E('add', 40000, 'בדיקה');
  const m0 = await E('money'); for (let i = 0; i < 5; i++) { await E('buyBusiness', 'cafe'); await E('sellBusiness', 'cafe'); } log('5 × קנייה־מכירה של קפה', [m0, await E('money')]);
  for (const b of await E('businesses')) await E('buyBusiness', b.id);
  await g.ev(() => window.__TC3D.api('growth').setStage(5));
  // שינה חוזרת 5 פעמים, דקה של משחק בין שינה לשינה
  await g.step(30); let a = await all(); log('לפני שינה', a);
  const s0 = a; for (let i = 0; i < 4; i++) { await A('home', 'sleepFor', 'morning'); await g.step(3660); }
  a = await all(); log('אחרי 4 שינות (4 דקות משחק)', a); log('רווח מ-4 דקות: כסף+קופה', a.money + a.till - s0.money - s0.till);
  // טעינה: שמירה, שינה 3 ימים, טעינה של הישנה, ואז של החדשה
  await A('core', 'save', 'qa1'); await A('home', 'sleepFor', 'morning'); await A('home', 'sleepFor', 'morning'); await A('core', 'save', 'qa2');
  await A('core', 'load', 'qa1'); const l1 = await all(); await A('core', 'load', 'qa2'); const l2 = await all(); await g.step(3660); const l3 = await all(); log('טעינה ושעה', [l1.money, l2.money, l3.money, l3.till]);
  // רכב, צבע, שמירה, מכירה, טעינה באותו סשן
  await E('add', 60000, 'בדיקה');
  await E('buyVehicle', 'wedge'); const vid = (await E('ownedVehicles')).find((v) => v.id === 'wedge').vid;
  log('צבע', await E('paint', vid, 'turbo_gold')); log('אותו צבע שוב (משלם?)', await E('paint', vid, 'turbo_gold'));
  for (const p of ['engine', 'engine', 'brakes']) await E('buyUpgrade', p);
  await A('home', 'buyLevel', 'ext'); await A('home', 'buyLevel', 'int');
  await A('core', 'save', 'qa3'); const sv = await all(); log('נשמר', [sv, await A('home', 'levels')]);
  await E('buyVehicle', 'polo'); await E('buyUpgrade', 'engine'); await A('home', 'buyLevel', 'ext'); await E('sellBusiness', 'cafe');
  await A('core', 'load', 'qa3'); await g.step(20); log('נטען', [await all(), await A('home', 'levels'), (await E('ownedVehicles')).map((v) => [v.id, v.vid])]);
  log('רכבי polo בעולם', await g.ev(() => window.__TC3D.api('vehicles').list().filter((v) => v.type === 'polo' && v.driver === 'none').length));
  // רענון הדף
  await g.open(''); await A('core', 'load', 'qa3'); await g.step(20); log('אחרי רענון', [await all(), await A('home', 'levels'), (await E('ownedVehicles')).map((v) => [v.id, v.vid])]);
  const v2 = await E('takeVehicle', 'wedge'); await g.step(2); log('הצבע של ה"טריז" אחרי רענון', await g.ev((v) => { const o = window.__TC3D.api('vehicles').object3d(v); return o && o.children[0].material.color.getHexString(); }, v2));
  log('שגיאות', g.errors.slice(0, 5));
} catch (e) { console.log('נפל', e.stack); }
await g.end();
