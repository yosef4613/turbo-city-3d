#!/usr/bin/env node
// [סוכן D] חלונות שמתנגשים: ההכרזות, ההודעות, כרטיס השיחה, "לנסות שוב?" — מתוזמנים בזמן הקיר (setTimeout/אנימציית CSS),
// ולכן מצלמים מיד אחרי האירוע, בגודל מלא, בצעדים קטנים (burst). רגעים:
//  A. G ל-m06 — מעבר לפרק 2: "פרק 2 · הצוות מתחבר" מול הכרזת המשימה
//  B. ניצחון ב-m06 — באנר + התראה + שיחת שוקי + הודעת ריבי + "נפתח"
//  C. הפסד ב-m06 — באנר + התראה + "לנסות שוב?" + הודעת שוקי
//  D. כישלון m07 (שיחה) — "לנסות שוב?" מול כרטיס השיחה של שמואל
// שימוש: npx vite build && R_OUT=/tmp/ch2/D node tests/chapters/ch2/look/ui_windows.mjs
import { open } from './lib.mjs';

process.env.R_SMALL = '0';
const g = await open('?test&rstill&keys', { w: 1280, h: 720 });
const { page, step, evs, key, burst, moment } = g;
const E = (fn, a) => page.evaluate(fn, a);
const act = () => E(() => window.__TC3D.api('missions').active());
const all = [];
const grab = async () => { const e = await evs(); all.push(...e); return e; };
// עוברים את השערים בטלפורט (רק כדי להגיע לסוף המירוץ)
const runGates = async (ev) => {
  for (let k = 0; k < 40; k++) {
    const a = await act();
    if (!a || a.type !== 'race') return;
    await E((t) => { const h = window.__h; const p = h.pos(); const ang = Math.atan2(t.x - p.x, -(t.z - p.z)); h.tp(t.x - Math.sin(ang) * 2, t.z + Math.cos(ang) * 2, ang); }, a.target);
    for (let i = 0; i < 3; i++) { await E(() => window.__TC3D.step(2)); const e = await grab(); if (e.some((x) => x.type === ev)) return; }
  }
};
const ladder = async (prefix, label) => {
  await burst(prefix + '_a', label + ' — מיד', 2);
  await burst(prefix + '_b', label + ' +1 שנ\'', 60);
  await burst(prefix + '_c', label + ' +3 שנ\'', 120);
  await burst(prefix + '_d', label + ' +6 שנ\'', 180);
};
try {
  console.log('prep:', await E(() => window.__h.prepCh1()));
  await E(() => { const h = window.__h; h.car('pickup_old'); h.tp(1440, 2175, 1.42); });
  await step(120, 60);
  await grab();
  // A — G
  await key('KeyG');
  await burst('ui_A1_g_chapter', 'G — פרק 2 / הכרזת המשימה (מיד)', 1);
  await burst('ui_A2_g_chapter', 'G +0.5 שנ\'', 30);
  const ev = await grab();
  console.log('A events:', JSON.stringify(ev.filter((x) => /story:|mission:started|ui:phone/.test(x.type)).map((x) => [x.tick, x.type, x.p.title || x.p.text])));
  // B — ניצחון
  await E(() => { const M = window.__TC3D.api('missions'); M.start('m06', { force: true, from: 2 }); });
  await step(10, 10);
  const a0 = await act();
  await E((t) => window.__h.tp(t.x, t.z + 3, 0), a0.target);
  for (let i = 0; i < 20; i++) { await step(15, 15); const a = await act(); if (a && a.phase === 'run') break; }
  await runGates('mission:completed');
  await ladder('ui_B_win', 'ניצחון m06');
  await step(240, 60);
  await burst('ui_B_win_e', 'ניצחון m06 +10 שנ\'', 2);
  await step(300, 60);
  await burst('ui_B_win_f', 'ניצחון m06 +15 שנ\'', 2);
  // C — הפסד
  await E(() => { const M = window.__TC3D.api('missions'); M.start('m06', { force: true, from: 2 }); });
  await step(10, 10);
  const a1 = await act();
  await E((t) => window.__h.tp(t.x, t.z + 3, 0), a1.target);
  for (let i = 0; i < 20; i++) { await step(15, 15); const a = await act(); if (a && a.phase === 'run') break; }
  // היריב מסיים (השחקן עומד) — עד 130 שנ'
  for (let i = 0; i < 26; i++) { await step(300, 300); const o = (await act() || {}).objective || ''; if (i % 6 === 0) console.log('  ', o); }
  await runGates('mission:failed');
  await ladder('ui_C_lose', 'הפסד m06');
  await burst('ui_C_lose_e', 'הפסד m06 +9 שנ\'', 180);
  // D — כישלון m07 עם שיחה
  await E(() => { const M = window.__TC3D.api('missions'); M.start('m07', { force: true, from: 2 }); });
  await step(10, 10);
  const a2 = await act();
  await E((t) => window.__h.tp(t.x, t.z + 3, 0), a2.target);
  for (let i = 0; i < 10; i++) { await step(20, 20); const a = await act(); if (a && a.phase === 'drop') break; }
  await step(600, 60);
  await burst('ui_D0_m07_drop', 'm07 בדרך (לפני הכישלון)', 2);
  await E(() => window.__TC3D.api('missions').fail('time'));
  await ladder('ui_D_m07_fail', 'כישלון m07 (נגמר הזמן)');
  await burst('ui_D_m07_fail_e', 'כישלון m07 +9 שנ\'', 180);
  await burst('ui_D_m07_fail_f', 'כישלון m07 +12 שנ\'', 180);
  await grab();
} catch (e) {
  console.log('שגיאה בתסריט:', e.stack || e);
}
for (const x of all.filter((x) => /audio:voice|ui:phone|mission:|race:|story:|economy:/.test(x.type))) console.log(x.tick, x.type, JSON.stringify(x.p));
console.log('לוג:', g.log.slice(0, 20));
g.report.push({ events: all });
g.save('ui_windows.json');
await g.close();
process.exit(0);
