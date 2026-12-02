#!/usr/bin/env node
// [סוכן D] m09 "ההצעה של גדעון" — שיחת הפתיחה, הסמן למגה־מוטורס, גדעון פנים אל פנים (12 שורות), שיחת ריבי בדרך למוסך,
// הרדיו של מרדכי בסוף, הצלחה. בנוסף: הגיעו ברגל (לא ברכב) — איך נראית השיחה.
// שימוש: npx vite build && R_OUT=/tmp/ch2/D node tests/chapters/ch2/look/m09.mjs
import { open, talkShots, approach } from './lib.mjs';

const g = await open('?test&rstill&keys', { w: 960, h: 540 });
const { page, moment, step, evs, key, burst } = g;
const E = (fn, a) => page.evaluate(fn, a);
const all = [];
const grab = async () => { const e = await evs(); all.push(...e); return e; };
const act = () => E(() => window.__TC3D.api('missions').active());
const arrive = async (d = 4) => approach(g, d);
try {
  console.log('prep:', await E(() => window.__h.prepCh1('m09')));
  const gp = await E(() => window.__h.poi('garage_turbo'));
  await E((gp) => { const h = window.__h; h.car('pickup_old'); h.tp(1440, 2175, 1.42); }, gp);
  for (let i = 0; i < 8; i++) { const av = await E(() => window.__TC3D.api('missions').available().map((a) => a.id)); if (av.includes('m09')) break; await step(600, 300); }
  await step(30);
  await moment('m09_00_offer', 'ההצעה של גדעון');
  await key('KeyG');
  await burst('m09_01_banner_call', 'G — הכרזה + שיחה', 12);
  await step(240);
  await moment('m09_02_call', 'שיחת גדעון');
  for (let i = 0; i < 30; i++) { await step(60); if (!(await E(() => window.__TC3D.state().ui.call))) break; }
  await moment('m09_03_after_call', 'אחרי השיחה — מטרה: מגה־מוטורס');
  const a1 = await act();
  console.log('target:', JSON.stringify(a1 && a1.target));
  await approach(g, 80, a1.target);
  await E(() => window.__TC3D.setTime(16));
  await step(30);
  await moment('m09_04_marker_world', 'הסמן במגה־מוטורס מ-80 מ\'');
  await arrive(5);
  await step(10);
  const rows = await talkShots(g, 'm09_1', 'gideon', { all });
  console.log('talk rows:', JSON.stringify(rows));
  await step(60);
  await moment('m09_20_after_talk', 'אחרי השיחה — שיחת ריבי + "חזור למוסך"');
  await step(300);
  await moment('m09_21_rivi_call', 'שיחת ריבי +5 שנ\'');
  // הדמות נעלמת כשמתרחקים?
  await arrive(170);
  await step(120, 60);
  const gone = await E(() => ({ list: window.__TC3D.api('npc').list(), g: window.__h.npcCheck('gideon') }));
  console.log('gideon after 170m:', JSON.stringify(gone));
  await arrive(3);
  for (let i = 0; i < 20 * 5; i++) { await step(6, 6); const e = await grab(); if (e.some((x) => x.type === 'mission:completed')) break; }
  await burst('m09_30_success', 'הצלחה במוסך', 2);
  await step(150);
  await moment('m09_31_radio', 'הרדיו של מרדכי — כתובית "ברדיו" + טיקר');
  await step(400);
  await moment('m09_32_radio2', 'הרדיו +9 שנ\'');
  // ---- שוב, ברגל: יוסף יוצא מהרכב ליד מגה־מוטורס ----
  await E(() => { const M = window.__TC3D.api('missions'); M.start('m09', { force: true, from: 0 }); });
  await step(30);
  for (let i = 0; i < 30; i++) { await step(60); if (!(await E(() => window.__TC3D.state().ui.call))) break; }
  const a2 = await act();
  await approach(g, 25, a2.target);
  await step(10);
  await key('KeyF'); await step(90);
  await E((t) => { const P = window.__TC3D.api('player'); P.teleport(t.x, t.z + 6, 0); }, a2.target);
  await step(10);
  const rows2 = await talkShots(g, 'm09_4', 'gideon', { all, maxIter: 6 });
  console.log('foot rows:', JSON.stringify(rows2));
  await grab();
} catch (e) {
  console.log('שגיאה בתסריט:', e.stack || e);
}
console.log('\nאירועים:');
for (const x of all.filter((x) => /audio:voice|npc:line|ui:phone|mission:|race:/.test(x.type))) console.log(x.tick, x.type, JSON.stringify(x.p));
console.log('לוג:', g.log.slice(0, 20));
g.report.push({ events: all });
g.save('m09.json');
await g.close();
process.exit(0);
