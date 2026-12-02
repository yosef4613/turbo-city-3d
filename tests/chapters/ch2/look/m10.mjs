#!/usr/bin/env node
// [סוכן D] m10 "האגדה" — שיחת שמואל, בית החולים, מנשה ושמואל פנים אל פנים (11 שורות), "חכה ללילה" (G לדלג),
// התצפית בלילה (הסמן, המגדלור הכבוי מעל המפרץ), השיחה בסוף, הרדיו וסוף הפרק.
// שימוש: npx vite build && R_OUT=/tmp/ch2/D node tests/chapters/ch2/look/m10.mjs
import { open, talkShots, approach } from './lib.mjs';

const g = await open('?test&rstill&keys', { w: 960, h: 540 });
const { page, moment, step, evs, key, burst } = g;
const E = (fn, a) => page.evaluate(fn, a);
const all = [];
const grab = async () => { const e = await evs(); all.push(...e); return e; };
const act = () => E(() => window.__TC3D.api('missions').active());
const arrive = async (d = 4) => approach(g, d);
try {
  console.log('prep:', await E(() => window.__h.prepCh1('m10')));
  await E(() => window.__TC3D.setTime(10));
  const gp = await E(() => window.__h.poi('garage_turbo'));
  await E((gp) => { const h = window.__h; h.car('pickup_old'); h.tp(1440, 2175, 1.42); }, gp);
  for (let i = 0; i < 8; i++) { const av = await E(() => window.__TC3D.api('missions').available().map((a) => a.id)); if (av.includes('m10')) break; await step(600, 300); }
  await step(30);
  await moment('m10_00_offer', 'ההצעה של שמואל');
  await key('KeyG');
  await burst('m10_01_banner_call', 'G — הכרזה + שיחה', 12);
  await step(240);
  await moment('m10_02_call', 'שיחת שמואל — "הג׳לי"');
  for (let i = 0; i < 30; i++) { await step(60); if (!(await E(() => window.__TC3D.state().ui.call))) break; }
  await moment('m10_03_after_call', 'אחרי השיחה — מטרה: בית החולים');
  const a1 = await act();
  await approach(g, 70, a1.target);
  await step(30);
  await moment('m10_04_marker_world', 'הסמן בבית החולים מ-70 מ\'');
  await arrive(4);
  await step(10);
  const rows = await talkShots(g, 'm10_1', 'shmuel', { all });
  console.log('talk rows:', JSON.stringify(rows));
  await step(40);
  await moment('m10_20_wait_night', '"חכה ללילה · G — לדלג"');
  await key('KeyG');
  await step(30);
  await moment('m10_21_after_skip', 'אחרי G — לילה');
  await step(60);
  const a2 = await act();
  console.log('lookout target:', JSON.stringify(a2 && a2.target), JSON.stringify(await E(() => window.__TC3D.state().tod)));
  await approach(g, 90, a2.target);
  await step(30);
  await moment('m10_22_lookout_marker_night', 'הסמן בתצפית בלילה מ-90 מ\'');
  // המבט מהתצפית אל המגדלור
  const lh = await E(() => window.__h.poi('lighthouse'));
  const ang = Math.atan2(lh.x - a2.target.x, -(lh.z - a2.target.z));
  await E(([t, ang]) => window.__h.tp(t.x, t.z, ang), [a2.target, ang]);
  for (let i = 0; i < 10; i++) { await step(20); const e = await grab(); if (e.some((x) => x.type === 'mission:step' || x.type === 'mission:completed')) break; }
  await step(30);
  await moment('m10_23_lookout_view', 'בתצפית — מבט אל המגדלור הכבוי (שיחת יוסף/ריבי)');
  await step(240);
  await moment('m10_24_lookout_call', 'בתצפית +4 שנ\'');
  for (let i = 0; i < 20 * 5; i++) { await step(6, 6); const e = await grab(); if (e.some((x) => x.type === 'mission:completed')) break; }
  await burst('m10_30_success', 'הצלחה — סוף פרק 2', 2);
  await step(200);
  await moment('m10_31_radio', 'הרדיו של מרדכי');
  await step(500);
  await moment('m10_32_radio2', 'הרדיו +12 שנ\'');
  await step(900, 300);
  await moment('m10_33_after', 'אחרי 27 שנ\' — פרק 3?');
  await grab();
} catch (e) {
  console.log('שגיאה בתסריט:', e.stack || e);
}
console.log('\nאירועים:');
for (const x of all.filter((x) => /audio:voice|npc:line|ui:phone|mission:|race:|story:/.test(x.type))) console.log(x.tick, x.type, JSON.stringify(x.p));
console.log('לוג:', g.log.slice(0, 20));
g.report.push({ events: all });
g.save('m10.json');
await g.close();
process.exit(0);
