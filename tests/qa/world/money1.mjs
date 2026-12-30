// ביקורת כסף (מכונה 61) 1: המוסך במקשים אמיתיים — קנייה, קנייה כפולה, בלי כסף, ביטול באמצע תצוגה, הוצאת רכב רחוק / הרוס / במים, מהטלפון מרחוק.
import { start } from './lib.mjs';
const g = await start({ view: [1280, 720] });
const log = (n, x) => console.log(n, JSON.stringify(x));
const A = (id, fn, ...a) => g.ev(([i, f, b]) => window.__TC3D.api(i)[f](...b), [id, fn, a]);
const E = (fn, ...a) => A('economy', fn, ...a);
const click = async (id) => { const r = await g.ev((i) => { const e = document.querySelector(`[data-id="${i}"]`); if (!e) return false; e.click(); return true; }, id); await g.step(6); if (!r) console.log('  אין כפתור', id); return r; };
const st = async () => { const p = await g.pos(); return { mode: p.player.mode, x: p.player.x, z: p.player.z, veh: p.veh && p.veh.type, money: await E('money') }; };
const toasts = () => g.ev(() => [...document.querySelectorAll('[class*=toast]')].map((e) => e.innerText).filter(Boolean).slice(-3));
try {
  log('התחלה', await st());
  await g.ev(() => { const T = window.__TC3D; T.emit('mission:completed', { id: 'm01' }); T.emit('mission:completed', { id: 'm02' }); });
  const poi = await A('world', 'poi', 'garage_turbo'); log('poi', poi);
  await A('player', 'teleport', poi.x, poi.z, poi.heading); await g.step(90);
  await g.shot('m1_a_garage'); log('ליד המוסך', await st());
  await g.tap('KeyF', 30); await g.shot('m1_b_open');
  await click('tab_cars'); await g.shot('m1_c_cars');
  // הקנייה במסך הרכבים (ui.carHall): "לקנות רכב" במוסך — או הסוכנות עצמה
  const hall = (k) => g.ev((k) => { window.__TC3D.api('ui').carHall({}); const c = document.querySelector(`.ch-card[data-car="${k}"]`); c.click(); return document.querySelector('.ch-buy').innerText; }, k), press = async () => { await g.ev(() => document.querySelector('.ch-buy').click()); await g.step(20); }, shut = () => g.ev(() => window.__TC3D.api('ui').closeCarHall());
  log('תצוגה', await hall('bicycle')); await g.step(60); await g.shot('m1_d_preview'); await shut(); log('ביטול', await st());


  // בלי כסף
  await hall('polo'); await press(); log('polo בלי כסף', [await st(), await g.ev(() => document.querySelector('.ch-msg').innerText)]); await shut();
  await hall('bicycle'); await press(); log('קנה אופניים', [await st(), await toasts()]); await g.shot('m1_e_bought'); await shut();
  log('קנייה כפולה', [await E('buyVehicle', 'bicycle'), await st()]);
  await A('ui', 'openPhone', 'garage'); await g.step(10); await click('tab_cars'); await click('v_bicycle'); await g.step(120); log('הוצאה בזמן שיושבים ברכב', [await st(), await toasts()]); await g.shot('m1_f_take');
  // עכשיו ברגל
  await E('add', 50000, 'בדיקה'); 
  await g.ev(() => window.__TC3D.api('player').exit()); await g.step(120);
  log('buy polo', await E('buyVehicle', 'polo')); await g.step(30);
  const vid = (await E('ownedVehicles')).find((v) => v.id === 'polo').vid; log('polo vid', [vid, await A('vehicles', 'get', vid) && 1]);
  await g.shot('m1_g_lot');
  // רכב רחוק
  await A('vehicles', 'teleport', vid, { x: poi.x + 1500, z: poi.z + 300, heading: 0 }); await g.step(60);
  log('עדיין קיים?', !!(await A('vehicles', 'get', vid)));
  const before = await st(); const r = await E('takeVehicle', 'polo', { enter: true }); await g.step(60); log('רכב רחוק: לפני/אחרי', [before, r, await st()]);
  await g.ev(() => window.__TC3D.api('player').exit(true)); await g.step(60);
  // הרוס
  await A('player', 'teleport', poi.x, poi.z, poi.heading); await g.step(60);
  const v2 = (await E('ownedVehicles')).find((v) => v.id === 'polo').vid;
  if (v2) { await A('vehicles', 'setDamage', v2, 1).catch((e) => console.log('אין setDamage', Object.keys({}))); await g.step(60); }
  log('damage', v2 && (await A('vehicles', 'get', v2))?.damage);
  const r3 = await E('takeVehicle', 'polo', { enter: true }); await g.step(60); const p3 = await g.pos(); log('הרוס', [r3, p3.player.mode, p3.veh && p3.veh.damage]);
  await g.ev(() => window.__TC3D.api('player').exit(true)); await g.step(60);
  // מהטלפון, רחוק מהמוסך: תצוגה, "נווט למוסך" במקום קפיצה
  await A('player', 'teleport', poi.x + 900, poi.z + 200, 0); await g.step(90); const b4 = await st();
  await g.tap('KeyP', 20); await A('ui', 'openPhone', 'garage'); await g.step(10); await click('tab_cars'); await g.shot('m1_h_far_cars');
  await click('v_bicycle'); await g.step(60); log('מהטלפון מרחוק', [b4, await st(), await toasts(), await g.ev(() => JSON.stringify(window.__TC3D.state().ui.gps || null))]);
  log('שגיאות', g.errors.slice(0, 5));
} catch (e) { console.log('נפל', e.stack); }
await g.end();
