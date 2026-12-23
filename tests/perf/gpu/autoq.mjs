#!/usr/bin/env node
// הבקר של הרזולוציה הדינמית (r6-gpu, src/systems/render/autoq.js) — סימולציה ב-node, בלי דפדפן.
// "כרטיס" מדומה: זמן פריים = F + P·scale² (+ רעש, תקיעות). בודקים: מתכנס ל-22 מ"ש, בלי ריצוד, צעדים לכל היותר פעם
// ב-1–2 שנ', עובד גם בפריימים של 300–2500 מ"ש, לא מוריד רזולוציה כשהצוואר הוא CPU, עולה בחזרה כשמתפנה, ותקיעות בודדות
// לא מורידות. node tests/perf/gpu/autoq.mjs
import { createAutoQuality, AQ } from '../../../src/systems/render/autoq.js';

let fails = 0;
const ok = (name, cond, info = '') => { if (!cond) fails++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
// מריץ את הבקר על "כרטיס" ft(scale, t) (מ"ש) למשך sec שניות; מחזיר את רצף הסקאלות והשינויים
function sim(aq, ft, sec, { jitter = 0, seed = 1 } = {}) {
  let t = 0, s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const changes = [];
  const trace = [];
  while (t < sec) {
    let ms = ft(aq.scale, t, aq.level);
    if (jitter) ms *= 1 + (rnd() - 0.5) * 2 * jitter;
    const dt = ms / 1000;
    t += dt;
    const r = aq.feed(dt);
    if (r) changes.push({ t: Math.round(t * 100) / 100, ...r });
    trace.push([t, aq.scale, ms]);
  }
  return { changes, trace, t };
}
const last = (trace, sec) => { const t1 = trace[trace.length - 1][0]; const v = trace.filter((x) => x[0] > t1 - sec); return v.reduce((a, x) => a + x[2], 0) / v.length; };
const minGap = (ch) => { let g = Infinity; for (let i = 1; i < ch.length; i++) if (ch[i].scale !== undefined && ch[i - 1].scale !== undefined) g = Math.min(g, ch[i].t - ch[i - 1].t); return g; };

// 1) HD 620 בנהיגה: 10 מ"ש קבוע + 40 מ"ש פיקסלים ב-100% (‏~20 fps) — מתכנס לסביבת 22 מ"ש
{
  const aq = createAutoQuality({ start: 'low', scale: 0.8, minScale: 0.5 });
  const r = sim(aq, (s) => 10 + 40 * s * s, 60, { jitter: 0.08 });
  const avg = last(r.trace, 15);
  ok('מתכנס ליעד: זמן פריים 18–24.6 מ"ש אחרי 60 שנ\'', avg >= 18 && avg <= AQ.TARGET_MS * AQ.HI, `${avg.toFixed(1)} מ"ש, scale ${aq.scale}`);
  const late = r.changes.filter((c) => c.t > 20);
  ok('בלי ריצוד: לכל היותר 2 שינויים אחרי ההתכנסות', late.length <= 2, JSON.stringify(late));
  ok('שינוי לכל היותר פעם ב-1.5 שנ\'', minGap(r.changes) >= AQ.RES_WINDOW - 0.05, String(minGap(r.changes)));
  ok('נשאר ב-low (אין עלייה ברמה ב-20 fps)', aq.level === 'low');
}
// 2) פריימים של 300–2500 מ"ש (תחילת משחק כבדה): יורד מהר — תוך ~6 שנ' לרזולוציה המינימלית
{
  const aq = createAutoQuality({ start: 'low', scale: 0.8, minScale: 0.5 });
  const r = sim(aq, (s) => 60 + 900 * s * s, 30);
  const hit = r.changes.find((c) => c.scale <= 0.5 + 1e-6);
  ok('פריימים של ~650 מ"ש: לרזולוציה 50% תוך 6 שנ\'', !!hit && hit.t <= 6, JSON.stringify(r.changes.slice(0, 5)));
}
// 3) צוואר CPU: 35 מ"ש קבוע, הפיקסלים כמעט לא משנים — לא נשארים ברזולוציה נמוכה סתם
{
  const aq = createAutoQuality({ start: 'low', scale: 0.8, minScale: 0.5 });
  const r = sim(aq, (s) => 35 + 1 * s * s, 40, { jitter: 0.03 });
  ok('צוואר CPU: לא יורד מתחת ל-70% (ירידה שלא עוזרת — מוחזרת)', aq.scale >= 0.7, `scale ${aq.scale} · ${JSON.stringify(r.changes.slice(0, 6))}`);
  ok('צוואר CPU: מזוהה (cpu-bound)', r.changes.some((c) => c.scale !== undefined) && aq.history().some((h) => h.what === 'cpu-bound'), JSON.stringify(aq.history().map((h) => h.what)));
}
// 4) מהיר (כרטיס חזק / סצנה קלה): עולה ל-100% בצעדים של 5%, ואז רמה על תנאי
{
  const aq = createAutoQuality({ start: 'low', scale: 0.6, minScale: 0.5 });
  const r = sim(aq, (s, t, l) => (l === 'low' ? 5 : 9) + 6 * s * s, 40);
  ok('מהיר: רזולוציה עולה ל-100%', r.changes.some((c) => c.scale === 1), JSON.stringify(r.changes.slice(0, 3)));
  ok('מהיר: ואחר כך רמה למעלה', aq.level !== 'low', aq.level);
}
// 5) עלייה שמחזירה את הזמן מעל הגבול — חוזרים וחוסמים (בלי ריצוד 0.75↔0.8)
{
  const aq = createAutoQuality({ start: 'low', scale: 0.75, minScale: 0.5 });
  // ב-0.75: 18.2 מ"ש (מעט מעל LO — לא עולה); נמוך מעט יותר: 17.9 → עולה ל-0.8: 26 מ"ש → חוזר
  const r = sim(aq, (s) => (s > 0.77 ? 26 : 17.9), 30);
  const ups = r.changes.filter((c) => c.scale === 0.8).length;
  ok('עלייה שנכשלה — חוזרים, ולא מנסים שוב תוך 15 שנ\'', ups <= 2 && aq.scale === 0.75, JSON.stringify(r.changes));
}
// 6) תקיעה בודדת (איסוף זבל 400 מ"ש כל 50 פריימים) — לא מורידה רזולוציה
{
  const aq = createAutoQuality({ start: 'medium', scale: 1 });
  let k = 0;
  const r = sim(aq, () => (++k % 50 === 0 ? 400 : 16.7), 30);
  ok('תקיעות בודדות לא מורידות', aq.scale === 1 && aq.level !== 'low' && !r.changes.some((c) => c.scale < 1), JSON.stringify(r.changes));
}
// 7) חירום: medium ב-8 fps → low ברצפה תוך 2 שנ' (אחרי GRACE); לא מתחת לרצפה (R5-04)
{
  const aq = createAutoQuality({ start: 'medium', minScale: 0.57 });
  const r = sim(aq, () => 125, 4 + AQ.GRACE);
  const em = aq.history().find((h) => h.what === 'emergency');
  ok('חירום: 8 fps → low ברצפה (57%) תוך 2 שנ\' אחרי ההתחלה', !!em && em.t <= 2 + AQ.GRACE && aq.level === 'low' && aq.scale === 0.57, JSON.stringify(r.changes));
}
// 8) דוח GPU v1-r6b: הפריים הראשון אחרי הטעינה 1300 מ"ש, ואחריו 16 מ"ש קבוע — בלי חירום, והרזולוציה עולה ל-100%
{
  const aq = createAutoQuality({ start: 'low', scale: 0.8, minScale: 0.57, maxLevel: 'low' });
  let k = 0;
  const r = sim(aq, () => (k++ === 0 ? 1300 : 16.4), 15);
  ok('פריים ראשון של 1.3 שנ\' — בלי חירום', !aq.history().some((h) => h.what === 'emergency'), JSON.stringify(aq.history()));
  const full = r.changes.find((c) => c.scale === 1);
  ok('...והרזולוציה עולה ל-100% תוך ~8 שנ\'', !!full && full.t <= 8, JSON.stringify(r.changes));
}
// 9) פריים חריג בודד באמצע (קומפילציה, 1.5 שנ') — לא מוריד
{
  const aq = createAutoQuality({ start: 'low', scale: 1, minScale: 0.57, maxLevel: 'low' });
  let t = 0;
  const r = sim(aq, (s, tt) => { t = tt; return Math.abs(tt - 10) < 0.02 ? 1500 : 16.4; }, 20);
  ok('פריים חריג בודד של 1.5 שנ\' — לא מוריד רזולוציה', !r.changes.some((c) => c.scale < 1), JSON.stringify(r.changes));
}
// 10) r4-fast2x: ‏high נעול (lock) על מסך 60Hz — הפריימים מגיעים רק בכפולות של 16.7 מ"ש. הרמה לא זזה, הרזולוציה מתייצבת
//     (לא קופצת למעלה-למטה), והקצב ~40 fps
{
  const aq = createAutoQuality({ start: 'high', scale: 0.62, lock: true, minScale: 0.5, maxScale: 0.8, targetMs: 25 });
  const V = 1000 / 60;
  let done = 0, shown = 0;
  const r = sim(aq, (s) => { done = Math.max(done, shown - V) + 8 + 45 * s * s; const p = Math.ceil(done / V) * V; const d = Math.max(V, p - shown); shown += d; return d; }, 60);
  ok('high נעול: הרמה לא זזה', aq.level === 'high' && !r.changes.some((c) => c.level), aq.level);
  ok('high נעול על 60Hz: מתייצב (עד 4 שינויים בדקה)', r.changes.length <= 4, `scale ${aq.scale} · ${JSON.stringify(r.changes)}`);
}
// 11) ‏high נעול וכבד מאוד: יורד לרצפה ונשאר ב-high (בלי חירום)
{
  const aq = createAutoQuality({ start: 'high', scale: 0.62, lock: true, minScale: 0.5, maxScale: 0.8, targetMs: 25 });
  const r = sim(aq, (s) => 20 + 120 * s * s, 30);
  ok('high נעול וכבד: רצפה 50%, עדיין high', aq.level === 'high' && aq.scale === 0.5, `scale ${aq.scale} · ${JSON.stringify(r.changes)}`);
}
console.log(fails ? `\n${fails} נכשלו` : '\nהכול עבר');
process.exit(fails ? 1 : 0);
