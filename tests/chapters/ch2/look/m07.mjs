#!/usr/bin/env node
// [סוכן D] m07 "שמואל באמבולנס" — שיחת הפתיחה (כרטיס שיחה), הסמן לשוק, האמבולנס התקוע, שמואל ומנשה פנים אל פנים,
// ה-HUD במשלוח (זמן, נוחות) בנסיעה אמיתית במקלדת, מכה (onDamage), לילה, הצלחה בבית החולים, כישלון בזמן ובנוחות.
// שימוש: npx vite build && R_OUT=/tmp/ch2/D node tests/chapters/ch2/look/m07.mjs
import { open, talkShots, roadPath, straightOn, approach } from './lib.mjs';

const g = await open('?test&rstill&keys', { w: 960, h: 540 });
const { page, moment, step, evs, key, sleep, burst } = g;
const E = (fn, a) => page.evaluate(fn, a);
const all = [];
const grab = async () => { const e = await evs(); all.push(...e); return e; };
const drive = async (steps, { left = false, right = false } = {}) => {
  await page.keyboard.down('KeyW');
  if (left) await page.keyboard.down('KeyA');
  if (right) await page.keyboard.down('KeyD');
  await step(steps);
  await page.keyboard.up('KeyW');
  if (left) await page.keyboard.up('KeyA');
  if (right) await page.keyboard.up('KeyD');
};
try {
  console.log('prep:', await E(() => window.__h.prepCh1('m07')));
  await grab();
  const gp = await E(() => window.__h.poi('garage_turbo'));
  await E((gp) => { const h = window.__h; h.car('pickup_old'); h.tp(1440, 2175, 1.42); }, gp);
  for (let i = 0; i < 6; i++) { const av = await E(() => window.__TC3D.api('missions').available().map((a) => a.id)); if (av.includes('m07')) break; await step(600, 120); }
  await step(30);
  await moment('m07_00_offer', 'ההצעה של שמואל ("לחץ G כדי לענות")');
  await key('KeyG');
  await burst('m07_01_banner_call', 'G — הכרזה + שיחה נכנסת (צלצול)', 12);
  await step(150);
  await moment('m07_02_call_card', 'כרטיס השיחה — שורה 1/2');
  await step(300);
  await moment('m07_03_call_pssst', 'השורה עם "פססס"');
  for (let i = 0; i < 20; i++) { await step(60); const e = await grab(); const a = await E(() => window.__TC3D.api('missions').active()); if (a && !a.intro && !(await E(() => window.__TC3D.state().ui.call))) break; }
  await moment('m07_04_after_call', 'אחרי השיחה — המטרה והסמן');
  await key('KeyM'); await sleep(400);
  await moment('m07_05_map', 'המפה — השוק');
  await key('Escape'); await step(5);
  const tg = await E(() => window.__TC3D.api('missions').active().target);
  console.log('target s1:', JSON.stringify(tg));
  await approach(g, 70, tg);
  await E(() => window.__TC3D.setTime(11));
  await step(30);
  await moment('m07_06_marker_world', 'הסמן ליד השוק מ-70 מ\' — יש אמבולנס תקוע?');
  const amb = await E(() => { const V = window.__TC3D.api('vehicles'); const p = window.__h.pos(); return (V.list ? V.list() : []).filter((v) => /amb|AM-01/.test(v.type) || /amb/.test(v.id)).map((v) => ({ id: v.id, type: v.type, d: Math.round(Math.hypot(v.x - p.x, v.z - p.z)) })); });
  console.log('ambulances:', JSON.stringify(amb));
  // מגיעים
  await approach(g, 6, tg);
  await step(20);
  const rows = await talkShots(g, 'm07_1', 'shmuel', { all });
  console.log('talk rows:', JSON.stringify(rows));
  const amb2 = await E(() => { const N = window.__TC3D.api('npc'); const s = N.get('shmuel'); const V = window.__TC3D.api('vehicles'); const v = s && s.vid && V.get(s.vid); const p = window.__h.pos(); return { shmuel: s && { x: s.x, z: s.z, poi: s.poi, prop: s.prop, d: Math.round(Math.hypot(s.x - p.x, s.z - p.z)) }, amb: v && { type: v.type, x: Math.round(v.x), z: Math.round(v.z) } }; });
  console.log('shmuel/amb after talk:', JSON.stringify(amb2));
  await step(30);
  await moment('m07_20_pickup_phase', 'אחרי השיחה — "עצור לידו" / איסוף');
  for (let i = 0; i < 10; i++) { await step(30); const a = await E(() => window.__TC3D.api('missions').active()); if (a && a.phase === 'drop') break; }
  await step(30);
  await moment('m07_21_pickup_scene', 'המטופל עלה — שורת onPickup (scene) + HUD זמן/נוחות');
  // נסיעה במקלדת על קטע ישר לכיוון בית החולים
  const mk = await E(() => window.__h.poi('old_town_market'));
  const hp = await E(() => window.__h.poi('hospital'));
  const path = await roadPath(mk, hp);
  const seg = straightOn(path, 60);
  console.log('straight:', JSON.stringify(seg));
  await E((s) => window.__h.tp(s.x, s.z, s.heading), seg);
  await step(10);
  await drive(150);
  await moment('m07_22_drive_hud', 'בנסיעה — זמן, נוחות, כתובית של מנשה, מד מהירות');
  await drive(120);
  await moment('m07_23_drive_hud2', 'בנסיעה +2 שנ\'');
  // מכה: נוסעים ישר אל בניין (פונים 90° מהכביש)
  await E((s) => window.__h.tp(s.x + Math.cos(s.heading) * 2, s.z + Math.sin(s.heading) * 2, s.heading + Math.PI / 2), seg);
  await drive(160);
  await step(30);
  await grab();
  await moment('m07_24_bump', 'אחרי מכה — onDamage + נוחות יורדת');
  await step(200);
  await moment('m07_25_bump2', 'אחרי מכה +3 שנ\'');
  // לילה
  await E((s) => window.__h.tp(s.x, s.z, s.heading), seg);
  await E(() => window.__TC3D.setTime(22));
  await step(20);
  await drive(120);
  await moment('m07_26_night_drive', 'נסיעה בלילה עם המטופל');
  await E(() => window.__TC3D.setTime(13));
  // בית החולים — הצלחה
  const dt = await E(() => window.__TC3D.api('missions').active().target);
  await approach(g, 50, dt);
  await step(20);
  await moment('m07_27_hospital_marker', 'הסמן בבית החולים מ-50 מ\'');
  await approach(g, 4, dt);
  for (let i = 0; i < 10 * 5; i++) { await step(6, 6); const e = await grab(); if (e.some((x) => x.type === 'mission:completed')) break; }
  await burst('m07_30_success', 'הצלחה — באנר, פרס', 2);
  await step(120);
  await moment('m07_31_success_call', 'הצלחה +2 שנ\' — שיחת שמואל');
  await step(400);
  await moment('m07_32_success_call2', 'הצלחה +9 שנ\'');
  await step(600, 120);
  await moment('m07_33_after', 'הצלחה +19 שנ\'');
  // ---- כישלון בזמן ----
  await E(() => { const M = window.__TC3D.api('missions'); M.start('m07', { force: true, from: 2 }); });
  await step(20);
  const pk = await E(() => window.__TC3D.api('missions').active());
  console.log('retry s3:', JSON.stringify(pk));
  if (pk && pk.target) await approach(g, 4, pk.target);
  for (let i = 0; i < 10; i++) { await step(30); const a = await E(() => window.__TC3D.api('missions').active()); if (a && a.phase === 'drop') break; }
  await step(60 * 76, 300);
  await moment('m07_40_halftime', 'חצי זמן — onHalfTime');
  await step(60 * 74, 300);
  for (let i = 0; i < 10 * 5; i++) { await step(6, 6); const e = await grab(); if (e.some((x) => x.type === 'mission:failed')) break; }
  await burst('m07_41_fail_time', 'כישלון בזמן — באנר + "לנסות שוב?" + שיחה', 2);
  await step(150);
  await moment('m07_42_fail_time2', 'כישלון +2.5 שנ\'');
  await step(300);
  await moment('m07_43_fail_time3', 'כישלון +7.5 שנ\'');
  // ---- כישלון בנוחות: מכות ----
  await E(() => { const M = window.__TC3D.api('missions'); M.start('m07', { force: true, from: 2 }); });
  await step(20);
  const pk2 = await E(() => window.__TC3D.api('missions').active());
  if (pk2 && pk2.target) await approach(g, 4, pk2.target);
  for (let i = 0; i < 10; i++) { await step(30); const a = await E(() => window.__TC3D.api('missions').active()); if (a && a.phase === 'drop') break; }
  for (let k = 0; k < 6; k++) {
    await E((s) => window.__h.tp(s.x + Math.cos(s.heading) * 2, s.z + Math.sin(s.heading) * 2, s.heading + Math.PI / 2), seg);
    await drive(150);
    const e = await grab();
    const a = await E(() => window.__TC3D.api('missions').active());
    console.log('  bump', k, a && a.objective);
    if (k === 1) await moment('m07_44_comfort_low', 'נוחות יורדת — מה השחקן רואה לפני הכישלון');
    if (e.some((x) => x.type === 'mission:failed') || !a) break;
  }
  await burst('m07_45_fail_damage', 'כישלון בנוחות', 2);
  await grab();
} catch (e) {
  console.log('שגיאה בתסריט:', e.stack || e);
}
console.log('\nאירועים:');
for (const x of all.filter((x) => /audio:voice|npc:line|ui:phone|mission:|race:/.test(x.type))) console.log(x.tick, x.type, JSON.stringify(x.p));
console.log('לוג:', g.log.slice(0, 20));
g.report.push({ events: all });
g.save('m07.json');
await g.close();
process.exit(0);
