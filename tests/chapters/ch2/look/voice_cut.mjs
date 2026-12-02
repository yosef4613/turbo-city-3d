#!/usr/bin/env node
// [סוכן D] הוכחה דטרמיניסטית: בשיחה פנים אל פנים השורה הבאה מתחילה לפי lineDuration (זמן משחק), לא לפי סוף הקול —
// ולכן הקלטה ארוכה מ-0.075·תווים+0.4 שנ' נקטעת (converse.js next() → stopVoice).
// ?test&rstill&keys, חלון קטן. m06 משלב השיחה; מחכים שההקלטה של m06.03 (5.99 שנ') תתחיל לנגן (voice-start, recorded:true),
// ואז מקדמים את המשחק בדיוק עד lineDuration (5.28 שנ' משחק — כמו במחשב שרץ ב-60 fps בזמן אמת), ובודקים: מתי הקול נעצר
// (audio:voice-end) בזמן הקיר, ומה הכתובית.
// שימוש: npx vite build && node tests/chapters/ch2/look/voice_cut.mjs
import { open } from './lib.mjs';

const g = await open('?test&rstill&keys', { w: 480, h: 270 });
const { page, sleep } = g;
const E = (fn, a) => page.evaluate(fn, a);
try {
  await page.keyboard.press('KeyH'); // השמע נפתח אחרי מגע
  await E(() => window.__TC3D.step(2));
  console.log('prep:', await E(() => window.__h.prepCh1()));
  // מחכים שהתור של הקולות יתרוקן (השורות של סוף פרק 1)
  for (let i = 0; i < 60; i++) { const busy = await E(() => { window.__TC3D.step(30); return window.__TC3D.api('audio').speaking() || window.__TC3D.state().missions.comms > 0; }); if (!busy) break; await sleep(400); }
  await E(() => { window.__h.take(); const h = window.__h; h.car('pickup_old'); const M = window.__TC3D.api('missions'); M.start('m06', { force: true, from: 0 }); });
  const tg = await E(() => window.__TC3D.api('missions').active().target);
  await E((t) => window.__h.facing(t.x, t.z, 4, 0), tg);
  // עד ש-m06.03 מתחיל לנגן (פענוח החבילה בזמן הקיר) — צעד אחד בכל פעם
  let start = null, line = null;
  const wall0 = Date.now();
  for (let i = 0; i < 400 && !start; i++) {
    await E(() => window.__TC3D.step(1));
    await sleep(25);
    const ev = await E(() => { window.__h.pull(); return window.__h.evlog.slice(); });
    line = line || ev.find((e) => e.type === 'npc:line' && e.p.lineId === 'm06.03');
    start = ev.find((e) => e.type === 'audio:voice-start' && e.p.lineId === 'm06.03');
  }
  if (!start) throw new Error('m06.03 לא התחיל');
  console.log(`השורה m06.03 בטיק ${line.tick}; הקול התחיל בטיק ${start.tick} (+${start.tick - line.tick} צעדים, ${start.wall - line.wall} מ"ש קיר אחרי הכתובית) · מוקלט=${start.p.recorded} · משך ${start.p.duration} שנ'`);
  // lineDuration(65 תווים) = 5.275 שנ' → 317 צעדים מתחילת השורה
  const left = Math.max(1, 317 - (start.tick - line.tick) + 2);
  const tA = Date.now();
  await E((n) => window.__TC3D.step(n), left);
  await sleep(150);
  const ev = await E(() => { window.__h.pull(); return window.__h.evlog.slice(); });
  const end = ev.find((e) => e.type === 'audio:voice-end' && e.p.id === start.p.id);
  const next = ev.find((e) => e.type === 'npc:line' && e.p.lineId === 'm06.04');
  const sub = await E(() => { const s = document.querySelector('.sub'); return s ? s.innerText.replace(/\s+/g, ' ') : ''; });
  console.log(`אחרי ${left} צעדים (${(left / 60).toFixed(2)} שנ' משחק, ${Date.now() - tA} מ"ש קיר):`);
  console.log(`  השורה הבאה (m06.04): ${next ? 'התחילה בטיק ' + next.tick : 'לא'}`);
  console.log(`  הקול של m06.03: ${end ? 'נעצר אחרי ' + ((end.wall - start.wall) / 1000).toFixed(2) + " שנ' קיר מתוך " + start.p.duration : 'עדיין מנגן'}`);
  console.log(`  הכתובית: ${sub}`);
  g.report.push({ line, start, end, next, sub });
} catch (e) {
  console.log('שגיאה בתסריט:', e.stack || e);
}
console.log('לוג:', g.log.slice(0, 10));
g.save('voice_cut.json');
await g.close();
process.exit(0);
