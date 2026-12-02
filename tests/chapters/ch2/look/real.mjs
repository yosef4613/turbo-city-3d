#!/usr/bin/env node
// [סוכן D] המשחק הרגיל (בלי ?test): שמירה מוזרקת של "סוף פרק 1", "המשך" בעכבר, G במקלדת, נסיעה ב-W אל הקצה הצפוני
// של הטיילת, והשיחה עם שוקי — מה שהשחקן באמת רואה (רזולוציה דינמית, איכות אוטומטית, זמן אמת).
// שימוש: npx vite build && R_OUT=/tmp/ch2/D node tests/chapters/ch2/look/real.mjs
import { open } from './lib.mjs';

const save = {
  v: 1, at: Date.now(), clock: { t: 17 * 60, tod: 17, day: 2, scale: 60 },
  systems: {
    missions: { v: 1, done: ['m01', 'm02', 'm03', 'm04', 'm05'], flags: { team_named: true, chapter_done: 1 }, chapter: 1, readyIn: { m06: 999 }, resume: {}, announced: ['m01', 'm02', 'm03', 'm04', 'm05'] },
    player: { mode: 'drive', x: 906.9, z: 1482, heading: 6.217, vtype: 'pickup_old', cam: 0 },
  },
};
const g = await open('', { w: 1280, h: 720, save });
const { page, sleep, shot } = g;
const ov = () => page.evaluate(() => window.__ov().map((o) => o.k + ': ' + o.text.slice(0, 110)));
const log = async (name, note) => { await shot(name, note); console.log('   ', JSON.stringify(await ov())); };
try {
  await sleep(3000);
  await log('real_00_title', 'מסך הפתיחה');
  await page.getByText('המשך').first().click();
  await sleep(6000);
  await log('real_01_loaded', 'אחרי "המשך" — המשחק נטען');
  await sleep(6000);
  await log('real_02_offer', 'ההצעה של שוקי (לחץ G)');
  await page.keyboard.press('KeyG');
  await sleep(700);
  await log('real_03_g_banner', 'G — ההכרזה');
  await sleep(2500);
  await log('real_04_g_after', 'G +3 שנ\'');
  // נסיעה צפונה עד הקצה
  await page.keyboard.down('KeyW');
  await sleep(5000);
  await log('real_05_driving', 'בנסיעה אל הקצה הצפוני');
  for (let i = 0; i < 10; i++) {
    await sleep(1500);
    const sub = await page.evaluate(() => { const s = document.querySelector('.sub'); return s && s.classList.contains('on') ? s.innerText : ''; });
    if (sub) break;
  }
  await page.keyboard.up('KeyW');
  await sleep(800);
  await log('real_06_talk1', 'השיחה עם שוקי (זמן אמת)');
  await sleep(4000);
  await log('real_07_talk2', 'השיחה +4 שנ\'');
  await sleep(5000);
  await log('real_08_talk3', 'השיחה +9 שנ\'');
  await sleep(8000);
  await log('real_09_after_talk', 'אחרי השיחה — קו הזינוק');
  const q = await page.evaluate(() => ({ dpr: window.devicePixelRatio, canvas: (() => { const c = document.querySelector('canvas'); return c ? c.width + 'x' + c.height + ' css ' + c.clientWidth + 'x' + c.clientHeight : null; })(), fps: (document.querySelector('.fps') || {}).textContent || null }));
  console.log('quality:', JSON.stringify(q));
} catch (e) {
  console.log('שגיאה בתסריט:', e.stack || e);
}
console.log('לוג:', g.log.slice(0, 15));
g.save('real.json');
await g.close();
process.exit(0);
