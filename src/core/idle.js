// דחיית עבודה לא דחופה לפריימים פנויים (סבב 4, יעד 45 fps על HD 620).
// מערכת שיש לה עבודה שלא חייבת לקרות עכשיו (בניית רשת, שחרור זיכרון, חישוב מקדים, סריקה) קוראת
//   ctx.defer(fn, { key, maxWaitMs })
// והעבודה רצה בסוף פריים שבו נשאר זמן בתקציב (FRAME_BUDGET_MS מתחילת הפריים — CPU של הסימולציה והציור).
// fn מקבלת deadline ‏(performance.now() שאסור לעבור) — עבודה ארוכה מתחלקת לבד ומחזירה true כדי לחזור לתור.
// key — משימה עם אותו מפתח שכבר מחכה מוחלפת (אין כפילויות: "לבנות מחדש את X" פעם אחת).
// maxWaitMs — אם המשימה מחכה יותר מזה, היא רצה גם בפריים מלא (אחת לפריים) — כדי שלא תורעב לנצח.
// במצב בדיקה (לולאה ידנית) התור מתרוקן בסוף כל step — התוצאה דטרמיניסטית.
// בלי הקצאות בפריים רגיל: התור הוא מערך שמתמלא ומתרוקן, והמשימות עצמן נוצרות רק ב-defer.
export const FRAME_BUDGET_MS = 14; // ‏22 מ"ש לפריים ב-45 fps; ‏~8 ל-CPU של המשחק, והשאר — לדפדפן ולציור
const MIN_SLICE_MS = 1.5; // פחות מזה — לא מתחילים משימה

export function createIdle({ now = () => performance.now() } = {}) {
  const queue = []; // { fn, key, t, maxWait }
  const byKey = new Map();
  const stats = { ran: 0, forced: 0, pending: 0, lastMs: 0 };

  function defer(fn, { key = null, maxWaitMs = 2000 } = {}) {
    if (typeof fn !== 'function') return;
    if (key != null && byKey.has(key)) { byKey.get(key).fn = fn; return; }
    const job = { fn, key, t: now(), maxWait: maxWaitMs };
    queue.push(job);
    if (key != null) byKey.set(key, job);
    stats.pending = queue.length;
  }

  function runJob(job, deadline) {
    let again = false;
    try { again = job.fn(deadline) === true; } catch (err) { console.warn('[idle] משימה נכשלה', err && err.message); }
    if (again) { job.t = now(); queue.push(job); } else if (job.key != null) byKey.delete(job.key);
  }

  // frameStart — performance.now() בתחילת הפריים. מריץ משימות עד התקציב; לפחות אחת אם יש משימה שחיכתה יותר מדי
  function run(frameStart, budgetMs = FRAME_BUDGET_MS) {
    if (!queue.length) return;
    const t0 = now();
    const deadline = frameStart + budgetMs;
    let n = queue.length; // משימה שחוזרת לתור לא רצה שוב באותו פריים
    while (n-- > 0 && queue.length) {
      const t = now();
      const job = queue[0];
      const late = t - job.t > job.maxWait;
      if (deadline - t < MIN_SLICE_MS && !late) break;
      queue.shift();
      if (late && deadline - t < MIN_SLICE_MS) { stats.forced++; runJob(job, t + MIN_SLICE_MS); break; }
      stats.ran++;
      runJob(job, deadline);
    }
    stats.pending = queue.length;
    stats.lastMs = now() - t0;
  }

  // ריקון מלא (מצב בדיקה / לפני שמירה)
  function flush() {
    let guard = 1000;
    while (queue.length && guard-- > 0) { const job = queue.shift(); stats.ran++; runJob(job, Infinity); }
    stats.pending = queue.length;
  }

  return { defer, run, flush, stats, get pending() { return queue.length; } };
}
