#!/usr/bin/env node
// [סוכן D] m08 "השדרוג של שבתאי" — שיחת הפתיחה, שני משלוחים (שיחה בדיבורית בנסיעה), המוסך (אפליקציה / שיחה / הודעות),
// ההתקנה במוסך (שבתאי ויוני — רואים אותם?), מסלול המירוצים: G לקפיצה, שערים ביום ובלילה, HUD זמן, הצלחה, כישלון (איטי).
// שימוש: npx vite build && R_OUT=/tmp/ch2/D node tests/chapters/ch2/look/m08.mjs
import { open, roadPath, straightOn, approach } from './lib.mjs';

const g = await open('?test&rstill&keys', { w: 960, h: 540 });
const { page, moment, step, evs, key, sleep, burst } = g;
const E = (fn, a) => page.evaluate(fn, a);
const all = [];
const grab = async () => { const e = await evs(); all.push(...e); return e; };
const act = () => E(() => window.__TC3D.api('missions').active());
const drive = async (steps) => { await page.keyboard.down('KeyW'); await step(steps); await page.keyboard.up('KeyW'); };
const arrive = async (d = 4) => approach(g, d);
try {
  console.log('prep:', await E(() => window.__h.prepCh1('m08')));
  const gp = await E(() => window.__h.poi('garage_turbo'));
  await E((gp) => { const h = window.__h; h.car('pickup_old'); h.tp(1440, 2175, 1.42); }, gp);
  for (let i = 0; i < 6; i++) { const av = await E(() => window.__TC3D.api('missions').available().map((a) => a.id)); if (av.includes('m08')) break; await step(600, 300); }
  await step(30);
  await moment('m08_00_offer', 'ההצעה של שבתאי');
  await key('KeyG');
  await burst('m08_01_banner_call', 'G — הכרזה + שיחה', 12);
  await step(240);
  await moment('m08_02_call', 'שיחת שבתאי — כרטיס השיחה');
  for (let i = 0; i < 30; i++) { await step(60); if (!(await E(() => window.__TC3D.state().ui.call))) break; }
  await moment('m08_03_after_call', 'אחרי השיחה — מטרה 1 (תחנת הדלק)');
  console.log('car dmg at start:', JSON.stringify(await E(() => window.__h.pos())));
  // משלוח 1 — איסוף בתחנת הדלק
  await arrive(4);
  for (let i = 0; i < 10; i++) { await step(30); const a = await act(); if (a && a.phase === 'drop') break; }
  await step(40);
  await moment('m08_04_pickup1', 'נאסף — שיחת onPickup (עמידה)');
  // נסיעה עם השיחה (דיבורית?) לכיוון המוסך
  const gs = await E(() => window.__h.poi('gas_station_3'));
  const seg = straightOn(await roadPath(gs, gp), 40);
  console.log('seg:', JSON.stringify(seg));
  await E((s) => window.__h.tp(s.x, s.z, s.heading), seg);
  await E(() => { const M = window.__TC3D.api('missions'); });
  await step(5);
  await drive(140);
  await moment('m08_05_drive_cargo', 'נסיעה עם ערכת המנוע — HUD');
  // מגיעים למוסך
  await arrive(20);
  await step(10);
  await moment('m08_06_garage_approach', 'מתקרבים למוסך — הסמן');
  await arrive(3);
  for (let i = 0; i < 8; i++) { await step(30); const e = await grab(); if (e.some((x) => x.type === 'mission:step' && /שער הנמל|בלמים/.test(x.p.objective || ''))) break; }
  await step(60);
  await moment('m08_07_garage_drop1', 'המשלוח הראשון במוסך — חלונות (אפליקציית המוסך?)');
  await step(180);
  await moment('m08_08_garage_drop1b', 'במוסך +3 שנ\'');
  // משלוח 2 — שער הנמל
  await arrive(4);
  for (let i = 0; i < 10; i++) { await step(30); const a = await act(); if (a && a.phase === 'drop') break; }
  await step(40);
  await moment('m08_09_pickup2', 'בלמים — שיחת onPickup');
  const pg = await E(() => window.__h.poi('port_gate'));
  const seg2 = straightOn(await roadPath(pg, gp), 40);
  await E((s) => window.__h.tp(s.x, s.z, s.heading), seg2);
  await step(5);
  await page.keyboard.down('KeyW'); await step(60);
  await moment('m08_10_handsfree_drive', 'בנסיעה מהירה — השיחה בדיבורית / כרטיס (מכסה את מד המהירות?)');
  await step(80); await page.keyboard.up('KeyW');
  await arrive(3);
  for (let i = 0; i < 10; i++) { await step(30); const a = await act(); if (a && a.type === 'wait_time') break; }
  await step(30);
  await moment('m08_11_install_go', 'ההתקנה — שלב wait_time במוסך');
  // ההתקנה (say scene): צילום בכל שורה — שבתאי ויוני נראים?
  let n = 0;
  for (let i = 0; i < 40; i++) {
    await step(30);
    const e = await grab();
    const vs = e.filter((x) => x.type === 'audio:voice-start');
    for (const v of vs) {
      n++;
      await step(40);
      const npcs = await E(() => { const N = window.__TC3D.api('npc'); return N.list().map((id) => window.__h.npcCheck(id)); });
      console.log('   install line', v.p.lineId, v.p.who, 'npcs:', JSON.stringify(npcs));
      await moment('m08_12_install_' + String(n).padStart(2, '0') + '_' + (v.p.lineId || ''), 'ההתקנה — ' + v.p.lineId + ' (' + v.p.who + ')');
    }
    const a = await act();
    if (a && a.type === 'race') break;
  }
  await step(30);
  await moment('m08_20_race_gather', 'אחרי ההתקנה — "G — קפיצה לקו הזינוק" + שיחת m08.12');
  // G — קפיצה לקו הזינוק
  for (let i = 0; i < 20; i++) { await step(30); if (!(await E(() => window.__TC3D.state().ui.call))) break; }
  await key('KeyG');
  await step(60);
  await moment('m08_21_race_travel', 'אחרי G — ליד קו הזינוק');
  await arrive(6);
  for (let i = 0; i < 6; i++) { await step(20); const a = await act(); if (a && a.phase === 'count') break; }
  await step(20);
  await moment('m08_22_race_count', 'ספירה לאחור במסלול המירוצים');
  for (let i = 0; i < 8; i++) { await step(20); const a = await act(); if (a && a.phase === 'run') break; }
  await moment('m08_23_race_go', '"צא!" — השער הראשון והבא');
  const gateShots = async (tag) => {
    const a = await act(); if (!a || !a.target) return;
    const p = await E(() => window.__h.pos());
    const ang = Math.atan2(a.target.x - p.x, -(a.target.z - p.z));
    await E(([t, ang]) => window.__h.facing(t.x, t.z, 110, ang), [a.target, ang]);
    await step(20);
    await moment('m08_' + tag + '_far', 'שער מ-110 מ\'');
    await E(([t, ang]) => window.__h.facing(t.x, t.z, 35, ang), [a.target, ang]);
    await step(15);
    await moment('m08_' + tag + '_near', 'שער מ-35 מ\'');
  };
  await gateShots('24_gate_day');
  const cps = [];
  for (let k = 0; k < 40; k++) {
    const a = await act();
    if (!a || a.id !== 'm08' || a.type !== 'race') break;
    if (k === 3) { await E(() => window.__TC3D.setTime(22.5)); await gateShots('25_gate_night'); await E(() => window.__TC3D.setTime(13)); }
    if (k === 5) await moment('m08_26_race_hud', 'HUD במירוץ — זמן היעד');
    cps.push(a.target);
    await approach(g, 3, a.target);
    await step(20);
    const e = await grab();
    if (e.some((x) => x.type === 'mission:completed' || x.type === 'mission:failed')) break;
  }
  console.log('cps:', cps.length);
  await burst('m08_30_success', 'הצלחה — באנר', 2);
  await step(150);
  await moment('m08_31_success_call', 'הצלחה +2.5 שנ\' — שבתאי "תשעים ושתיים שניות"');
  await step(600, 120);
  await moment('m08_32_success_after', 'הצלחה +12 שנ\' — נפתחו השדרוגים');
  // ---- כישלון: לא מספיק מהר ----
  await E(() => { const M = window.__TC3D.api('missions'); M.start('m08', { force: true, from: 3 }); });
  await step(30);
  await key('KeyG'); await step(60);
  await arrive(6);
  for (let i = 0; i < 10; i++) { await step(20); const a = await act(); if (a && a.phase === 'run') break; }
  await step(60 * 96, 300);
  await moment('m08_40_race_overtime', 'מעל 95 שנ\' — מה ה-HUD מראה');
  for (let k = 0; k < 40; k++) {
    const a = await act();
    if (!a || a.type !== 'race') break;
    await approach(g, 3, a.target);
    await step(10);
  }
  await burst('m08_41_fail', 'כישלון — לא מספיק מהר', 2);
  await step(150);
  await moment('m08_42_fail2', 'כישלון +2.5 שנ\' — שיחת שבתאי + "לנסות שוב?"');
  await step(300);
  await moment('m08_43_fail3', 'כישלון +7.5 שנ\'');
  await grab();
} catch (e) {
  console.log('שגיאה בתסריט:', e.stack || e);
}
console.log('\nאירועים:');
for (const x of all.filter((x) => /audio:voice|npc:line|ui:phone|mission:|race:/.test(x.type))) console.log(x.tick, x.type, JSON.stringify(x.p));
console.log('לוג:', g.log.slice(0, 20));
g.report.push({ events: all });
g.save('m08.json');
await g.close();
process.exit(0);
