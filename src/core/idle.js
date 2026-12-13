// דחיית עבודה לא דחופה לפריימים פנויים (סבב 4, יעד 45 fps על HD 620).
// מערכת שיש לה עבודה שלא חייבת לקרות עכשיו (בניית רשת, שחרור זיכרון, חישוב מקדים, סריקה) קוראת
//   ctx.defer(fn, { key, maxWaitMs })
// והעבודה רצה בסוף פריים שבו נשאר זמן בתקציב (FRAME_BUDGET_MS מתחילת הפריים — CPU של הסימולציה והציור).
// fn מקבלת deadline ‏(performance.now() שאסור לעבור) — עבודה ארוכה מתחלקת לבד ומחזירה true כדי לחזור לתור.
// key — משימה עם אותו מפתח שכבר מחכה מוחלפת (אין כפילויות: "לבנות מחדש את X" פעם אחת).
// maxWaitMs — אם המשימה מחכה יותר מזה, היא רצה גם בפריים מלא (אחת לפריים) — כדי שלא תורעב לנצח.
// במצב בדיקה (לולאה ידנית) התור מתרוקן בסוף כל step — התוצאה דטרמיניסטית.
// בלי הקצאות בפריים רגיל: התור הוא מערך שמתמלא ומתרוקן, והמשימות עצמן נוצרות רק ב-defer.
// סבב 6 (r6-flow): בנוסף, תקרה קבועה לכל פריים — לכל היותר SLICE_MS מ"ש של עבודה דחויה (גם כשהפריים עצמו קצר),
// כך שעבודה כבדה מתפזרת על פני פריימים רבים במקום "לנצל" פריים פנוי ולהאריך אותו. משימה שחורגת לבדה מהתקרה
// (עבודה שלא מתחלקת) נרשמת ב-stats.slow — כדי לדעת את מי לחלק.
export const FRAME_BUDGET_MS = 14; // ‏22 מ"ש לפריים ב-45 fps; ‏~8 ל-CPU של המשחק, והשאר — לדפדפן ולציור
export const SLICE_MS = 2; // עבודה דחויה מרבית לפריים
const MIN_SLICE_MS = 1; // פחות מזה — לא מתחילים משימה

export function createIdle({ now = () => performance.now() } = {}) {
  const queue = []; // { fn, key, t, maxWait }
  const byKey = new Map();
  // frameKey/frameMs — המשימה הכבדה בפריים האחרון (מתאפס בכל run; כלי הזרימה מייחסים לפיו קפיצה לגורם)
  const stats = { ran: 0, forced: 0, pending: 0, lastMs: 0, maxMs: 0, over: 0, slow: null, slowMs: 0, frameKey: null, frameMs: 0 };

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
    const t0 = now();
    try { again = job.fn(deadline) === true; } catch (err) { console.warn('[idle] משימה נכשלה', err && err.message); }
    const ms = now() - t0;
    if (ms > stats.frameMs) { stats.frameMs = ms; stats.frameKey = job.key; }
    if (ms > SLICE_MS) { stats.over++; if (ms > stats.slowMs) { stats.slowMs = ms; stats.slow = job.key; } }
    if (again) { job.t = now(); queue.push(job); } else if (job.key != null) byKey.delete(job.key);
  }

  // frameStart — performance.now() בתחילת הפריים. מריץ משימות עד התקציב; לפחות אחת אם יש משימה שחיכתה יותר מדי
  function run(frameStart, budgetMs = FRAME_BUDGET_MS, sliceMs = SLICE_MS) {
    stats.frameMs = 0; stats.frameKey = null;
    if (!queue.length) return;
    const t0 = now();
    const deadline = Math.min(frameStart + budgetMs, t0 + sliceMs);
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
    if (stats.lastMs > stats.maxMs) stats.maxMs = stats.lastMs;
  }

  // ריקון מלא (מצב בדיקה / לפני שמירה)
  function flush() {
    let guard = 1000;
    while (queue.length && guard-- > 0) { const job = queue.shift(); stats.ran++; runJob(job, Infinity); }
    stats.pending = queue.length;
  }

  return { defer, run, flush, stats, get pending() { return queue.length; } };
}
