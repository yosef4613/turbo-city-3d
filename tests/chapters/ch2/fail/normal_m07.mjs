// משחק רגיל (בלי ?test, זמן אמת, בלי __TC3D): שמירה מוזרקת — פרק 1 ו-m06 הושלמו, השחקן ברכב ליד השוק.
// "המשך" בעכבר → G → m07 (שיחה, שיחה בשוק, איסוף) → עומדים עד שהזמן נגמר (150 שנ' משחק) → ההודעה, החלון →
// "1" (מקלדת) → איפה, השעון מתחיל מחדש → שוב נגמר הזמן → "2" (לא עכשיו) → G → המשימה חוזרת.
// הכול דרך page.keyboard / page.mouse; המצב נקרא מה-DOM (מטרה, חלון, הודעות). צילומים ב-/tmp/ch2/B.
// שימוש: node tests/chapters/ch2/fail/normal_m07.mjs
import { open, fmt, OUT } from './lib.mjs';

const R = [];
const ok = (name, cond, info = '') => { R.push({ name, ok: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const SAVE = {
  v: 1, at: Date.now() - 60000,
  clock: { t: 30000, tod: 11.5, day: 2, scale: 1 },
  systems: {
    missions: { v: 1, done: ['m01', 'm02', 'm03', 'm04', 'm05', 'm06'], flags: { team_named: true, chapter_done: 1, shuki_joined: true }, chapter: 2, readyIn: { m07: 120 }, resume: {}, announced: ['m06'] },
    player: { mode: 'drive', x: 1336.5, z: 1840, heading: 0.15, vtype: 'minivan', cam: 0 },
    economy: { v: 1, money: 2600, unlocked: ['jobs:races'], done: ['m01', 'm02', 'm03', 'm04', 'm05', 'm06'], chapter: 2 },
  },
};
const g = await open('?', { w: 640, h: 360, init: { fn: (s) => { try { if (!sessionStorage.getItem('ch2b')) { localStorage.setItem('tc3d.save.auto', s); sessionStorage.setItem('ch2b', '1'); } } catch { /* */ } }, arg: JSON.stringify(SAVE) } });
const { page } = g;
const sleep = (ms) => page.waitForTimeout(ms);
const dom = () => page.evaluate(() => {
  const t = (sel) => { const e = document.querySelector(sel); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; };
  return { objective: t('.objective.on'), choice: t('.choice.on'), menu: !!document.querySelector('.menu.on'), banner: t('.banner'), notif: t('.notif.on'), hud: t('.hud') ? t('.hud').slice(0, 160) : null };
});
const seen = async () => (await page.evaluate(() => window.__seen.splice(0))).map((x) => `${x.k}: ${x.s}`);
const t0 = Date.now();
const el = () => Math.round((Date.now() - t0) / 1000) + 'ש';
async function until(pred, maxMs, every = 2000, label = '') {
  const tEnd = Date.now() + maxMs;
  let d = null;
  while (Date.now() < tEnd) { d = await dom(); if (pred(d)) return d; await sleep(every); }
  console.log(`   (${label}: לא התקיים אחרי ${Math.round(maxMs / 1000)} שנ׳)`, fmt(d));
  return null;
}
const clockOf = (o) => { const m = /(\d+):(\d\d)/.exec(o || ''); return m ? +m[1] * 60 + +m[2] : null; };

try {
  // מסך הפתיחה → "המשך"
  await until((d) => d.menu, 60000, 1000, 'מסך פתיחה');
  await page.screenshot({ path: `${OUT}/normal_0_title.png` });
  await page.getByText('המשך').first().click();
  const d0 = await until((d) => !d.menu, 60000, 1000, 'המשחק');
  await sleep(4000);
  console.log(el(), 'במשחק', fmt(await dom()));
  await page.screenshot({ path: `${OUT}/normal_1_loaded.png` });
  console.log('   הודעות:', (await seen()).join(' | '));
  // G → m07
  await page.keyboard.press('KeyG');
  const d1 = await until((d) => d.objective && !/^לחץ G/.test(d.objective), 30000, 1000, 'G');
  console.log(el(), 'אחרי G', fmt(d1));
  ok('משחק רגיל: G מתחיל את m07', !!d1, fmt(d1));
  // עד שלב ההסעה (המטרה עם "נוחות")
  const d2 = await until((d) => /נוחות/.test(d.objective || ''), 240000, 2000, 'איסוף');
  console.log(el(), 'הסעה', fmt(d2));
  ok('משחק רגיל: האיסוף בשוק — שעון ונוחות', !!d2, d2 && d2.objective);
  await page.screenshot({ path: `${OUT}/normal_2_drop.png` });
  const c0 = clockOf(d2 && d2.objective);
  const tDrop = Date.now();
  // עומדים עד שהזמן נגמר
  const d3 = await until((d) => !!d.choice, 900000, 5000, 'כישלון');
  const realS = Math.round((Date.now() - tDrop) / 1000);
  const msgs = await seen();
  console.log(el(), `כישלון אחרי ${realS} שנ׳ אמת`, fmt(d3), '\n   הודעות:', msgs.join(' | '));
  ok('משחק רגיל: "שמואל באמבולנס — נכשלה: נגמר הזמן"', msgs.some((m) => /שמואל באמבולנס — נכשלה: נגמר הזמן/.test(m)), msgs.filter((m) => /נכשל/.test(m)).join(' | '));
  ok('משחק רגיל: שורת שמואל (סוערת) על המסך', msgs.some((m) => /הכי סוערת/.test(m)), msgs.filter((m) => /שמואל|סוער/.test(m)).join(' | '));
  ok('משחק רגיל: החלון "לנסות שוב?"', /לנסות שוב/.test((d3 && d3.choice) || ''), d3 && d3.choice);
  await page.screenshot({ path: `${OUT}/normal_3_fail.png` });
  // "1"
  await page.keyboard.press('Digit1');
  await sleep(4000);
  const d4 = await until((d) => /נוחות|עצור|הבא את/.test(d.objective || ''), 60000, 1500, 'אחרי 1');
  console.log(el(), 'אחרי 1', fmt(d4));
  await page.screenshot({ path: `${OUT}/normal_4_retry.png` });
  const d5 = await until((d) => /נוחות/.test(d.objective || ''), 60000, 1500, 'איסוף שני');
  const c1 = clockOf(d5 && d5.objective);
  ok('משחק רגיל "1": חוזרים להסעה, החלון סגור, השעון מתחיל מחדש', d4 && !d4.choice && c1 != null && c1 >= 140, fmt({ d4, c1 }));
  await page.screenshot({ path: `${OUT}/normal_5_drop2.png` });
  console.log('   הודעות:', (await seen()).join(' | '));
  // שוב נגמר הזמן → "2" → G
  const d6 = await until((d) => !!d.choice, 900000, 5000, 'כישלון 2');
  ok('משחק רגיל: כישלון שני → החלון שוב', !!d6, d6 && d6.choice);
  await page.keyboard.press('Digit2');
  await sleep(3000);
  const d7 = await dom();
  console.log(el(), 'אחרי 2', fmt(d7));
  ok('משחק רגיל "2": החלון נסגר, אין משימה פעילה', !d7.choice && !/נוחות/.test(d7.objective || ''), fmt(d7));
  await page.keyboard.press('KeyG');
  const d8 = await until((d) => /נוחות|הבא את/.test(d.objective || ''), 60000, 1500, 'G אחרי 2');
  console.log(el(), 'G אחרי 2', fmt(d8));
  ok('משחק רגיל "2" → G: המשימה חוזרת מההסעה', !!d8, fmt(d8));
  await page.screenshot({ path: `${OUT}/normal_6_g.png` });
  console.log('   הודעות:', (await seen()).join(' | '));
} catch (e) {
  console.error(e);
  ok('בלי חריגה', false, e.message);
}
ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 3).join(' | '));
await g.close();
console.log(`\n${R.filter((r) => r.ok).length}/${R.length} עברו · צילומים ב-${OUT}`);
