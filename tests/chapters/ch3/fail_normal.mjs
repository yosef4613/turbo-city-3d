#!/usr/bin/env node
// שימוש: node tests/chapters/ch3/fail_normal.mjs [--shots] [--only=m13,m14,m11]
// המשחק הרגיל (בלי ?test, בלי __TC3D): שמירה שתולה ב-localStorage (קיצור כדי להגיע לפרק 3) → "המשך" בעכבר → מקלדת ועכבר בלבד.
//  m13: G ליד השוק → עומדים → "איבדת אותו" → עכבר על "נסה שוב" → שוב איבוד → G.
//  m14: G (שבתאי) ליד הרמפה → W דרך הרמפה (איטי) → איזו הודעה? (צפוי: אף אחת — CH3-F-01)
//  m11: G (ריבי) בתצפית → עומדים עד "נגמר הזמן" (180 שנ' משחק — בהילוך איטי זה ארוך) → "1".
// הכול נקרא מהמסך (DOM): המטרה, הטוסטים, הכתוביות, החלון. צילומים ל-/tmp/ch3/fail/normal_*.png
import { open, checker, plantedSave, OUT } from './fail_lib.mjs';

const SHOTS = process.argv.includes('--shots');
const only = ((process.argv.find((a) => a.startsWith('--only=')) || '').slice(7) || 'm13,m14,m11').split(',');
const C = checker('רגיל ');
const MX = { id: 'normal', rows: {} };

const read = (page) => page.evaluate(() => {
  const t = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent || getComputedStyle(e).position === 'fixed').map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const ch = document.querySelector('.choice.on');
  return { obj: t('.objective').join(' | '), toasts: t('.toast'), subs: t('.subs'), choice: ch ? ch.innerText.replace(/\s+/g, ' ').trim() : null, hud: (document.getElementById('hud') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 300) };
});
async function boot(upto, pose, tod = 10) {
  const save = plantedSave(upto, { pose, tod });
  const g = await open('', { w: 640, h: 360, normal: true, save });
  const { page } = g;
  await page.waitForTimeout(1500);
  await page.getByText('המשך', { exact: false }).first().click();
  await page.waitForTimeout(4000);
  await page.keyboard.press('Escape').catch(() => {}); // אם הדרכה/חלון
  await page.waitForTimeout(1000);
  return g;
}
// מחכה (בזמן אמת) לתנאי על המסך; כל 2 שנ' רושם טוסטים וכתוביות חדשים
async function waitScreen(g, cond, maxSec, seen) {
  const t0 = Date.now();
  while ((Date.now() - t0) / 1000 < maxSec) {
    const r = await read(g.page);
    for (const x of [...r.toasts, ...r.subs]) if (!seen.includes(x)) seen.push(x);
    if (cond(r)) return r;
    await g.page.waitForTimeout(2000);
  }
  return read(g.page);
}
const shot = async (g, n) => { if (SHOTS) await g.page.screenshot({ path: `${OUT}/normal_${n}.png` }); };

try {
  if (only.includes('m13')) {
    // השוק בעיר העתיקה — הסמן של m13
    const g = await boot('m13', { x: 1335, z: 1810, heading: 0 });
    try {
      const seen = [];
      let r = await read(g.page);
      console.log('   אחרי "המשך":', r.obj, '|', r.toasts.join(' / '));
      await g.page.keyboard.press('KeyG');
      r = await waitScreen(g, (r) => /עצור את הרכב האפור/.test(r.obj), 120, seen);
      C.ok('m13: G ליד השוק מתחיל את המרדף', /עצור את הרכב האפור/.test(r.obj), r.obj);
      r = await waitScreen(g, (r) => !!r.choice, 900, seen);
      await shot(g, 'm13_lost');
      console.log('   נראה על המסך:', JSON.stringify(seen));
      const ok1 = /איבדת אותו/.test(seen.join(' ')) && /מישהו עוקב — לנסות שוב/.test(r.choice || '');
      C.ok('m13: "איבדת אותו" + חלון', ok1, r.choice);
      C.ok('m13: ההודעה של ריבי "הוא מתרחק" הופיעה לפני הכישלון', seen.findIndex((x) => /מתרחק/.test(x)) >= 0 && seen.findIndex((x) => /מתרחק/.test(x)) < seen.findIndex((x) => /איבדת אותו/.test(x)));
      // עכבר: "נסה שוב"
      await g.page.locator('.choice.on button').first().click();
      r = await waitScreen(g, (r) => /עצור את הרכב האפור/.test(r.obj), 60, seen);
      await g.page.waitForTimeout(3000);
      await shot(g, 'm13_retry_mouse');
      C.ok('m13: עכבר על "נסה שוב" — המרדף מתחיל שוב', /עצור את הרכב האפור/.test(r.obj) && !r.choice, r.obj);
      r = await waitScreen(g, (r) => !!r.choice, 900, seen);
      await g.page.keyboard.press('KeyG');
      r = await waitScreen(g, (r) => /עצור את הרכב האפור/.test(r.obj), 60, seen);
      await g.page.waitForTimeout(3000);
      await shot(g, 'm13_retry_g');
      C.ok('m13: שוב איבוד → G — נסה שוב פעמיים ברצף', /עצור את הרכב האפור/.test(r.obj) && !r.choice, r.obj);
      MX.rows.m13_lost = { msg: ok1, place: true, twice: /עצור/.test(r.obj), note: 'משחק רגיל: עכבר + G' };
      C.ok('m13: אין שגיאות בקונסול', !g.log.filter((x) => !/מותגים: wraps/.test(x)).length, g.log.slice(0, 3).join(' | '));
    } finally { await g.close(); }
  }
  if (only.includes('m14')) {
    // אחרי הסיבוב החד: 3300,668 כיוון מזרח (הרמפה ב-3390) — בטווח של m14.s1
    const g = await boot('m14', { x: 3296, z: 668, heading: 1.579 });
    try {
      const seen = [];
      await g.page.keyboard.press('KeyG');
      let r = await waitScreen(g, (r) => /קפוץ מהרמפה/.test(r.obj), 180, seen);
      C.ok('m14: G עונה לשבתאי ומגיעים לשלב הקפיצה', /קפוץ מהרמפה/.test(r.obj), r.obj);
      await g.page.keyboard.down('KeyW');
      await g.page.keyboard.down('ShiftLeft');
      let maxK = 0;
      for (let k = 0; k < 30; k++) { await g.page.waitForTimeout(1000); r = await read(g.page); const m = /(\d+)\/120/.exec(r.obj); if (m) maxK = Math.max(maxK, +m[1]); for (const x of [...r.toasts, ...r.subs]) if (!seen.includes(x)) seen.push(x); }
      await g.page.keyboard.up('ShiftLeft');
      await g.page.keyboard.up('KeyW');
      await g.page.waitForTimeout(4000);
      r = await read(g.page);
      await shot(g, 'm14_slow');
      console.log(`   m14: שיא ${maxK} קמ"ש (מהמטרה) · נראה: ${JSON.stringify(seen)} · ${r.obj}`);
      const fb = seen.some((x) => /מהירות לא מספיקה|מהר יותר|קפיצה/.test(x));
      C.ok(`m14: מעבר ב-${maxK} קמ"ש — יש משוב על קפיצה שנכשלה`, fb, 'אין הודעה (CH3-F-01)');
      MX.rows.m14_jump = { msg: fb, note: `משחק רגיל: W+Shift מ-3296 → שיא ${maxK} קמ"ש` };
      C.ok('m14: אין שגיאות בקונסול', !g.log.filter((x) => !/מותגים: wraps/.test(x)).length, g.log.slice(0, 3).join(' | '));
    } finally { await g.close(); }
  }
  if (only.includes('m11')) {
    const g = await boot('m11', { x: 3420, z: 576, heading: 3.1 });
    try {
      const seen = [];
      await g.page.keyboard.press('KeyG');
      let r = await waitScreen(g, (r) => /הגע לארכיון/.test(r.obj), 120, seen);
      C.ok('m11: G עונה לריבי — "הגע לארכיון" עם שעון', /הגע לארכיון.*\d:\d\d/.test(r.obj), r.obj);
      r = await waitScreen(g, (r) => !!r.choice, 1800, seen);
      await shot(g, 'm11_time');
      const ok1 = /נגמר הזמן/.test(seen.join(' ')) && /הארכיון — לנסות שוב/.test(r.choice || '');
      C.ok('m11: "נגמר הזמן" + חלון', ok1, r.choice);
      await g.page.keyboard.press('Digit1');
      r = await waitScreen(g, (r) => /הגע לארכיון/.test(r.obj), 60, seen);
      await g.page.waitForTimeout(3000);
      await shot(g, 'm11_retry');
      C.ok('m11: "1" — נסה שוב', /הגע לארכיון.*3:00|2:5\d/.test(r.obj), r.obj);
      MX.rows.m11_time = { msg: ok1, twice: null, note: 'משחק רגיל: מקלדת' };
    } finally { await g.close(); }
  }
} catch (e) {
  console.error(e);
  C.ok('בלי חריגה', false, e.message);
}
console.log('MATRIX ' + JSON.stringify(MX));
process.exit(C.summary() ? 1 : 0);
