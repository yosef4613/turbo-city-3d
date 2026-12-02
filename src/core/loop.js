// הלולאה: צעד סימולציה קבוע של 1/60 שנייה (update), ופריים לכל ציור (frame עם alpha לאינטרפולציה).
// עד MAX_STEPS צעדים לפריים, ובתקציב זמן (STEP_BUDGET_MS) — כך שגם ב-6–10 fps המשחק רץ במהירות אמיתית
// (קודם: 5 צעדים = "הילוך איטי" מתחת ל-12 fps — דוח ה-GPU של הבעלים). רק אם הסימולציה עצמה איטית מדי
// (התקציב נגמר) — המשחק מאט במקום "להתפוצץ" (בלי ספירלת מוות).
// במצב בדיקה הלולאה לא מריצה סימולציה לבד (manual) — רק step(n) מקדם אותה, כך שהתוצאה דטרמיניסטית.

// סבב 3, מהירות שלב 2 ("ספירלת מוות" ב-HD 620): כשהסימולציה עצמה יקרה, כל צעד השלמה מאריך את הפריים, שדורש
// עוד צעדים בפריים הבא… התקציב לפריים ירד ל-24 מ"ש (~40% מפריים של 16 fps), ואם צעד אחד לבד יקר (ממוצע נע) —
// מספר הצעדים המרבי נגזר מהתקציב מראש (לא רק "שוברים באמצע"). כשלא מספיקים — המשחק מאט מעט, הפריים לא מתארך.
export const STEP = 1 / 60;
const MAX_STEPS = 15; // 0.25 שנ׳ — כמו הגבול של real
const STEP_BUDGET_MS = 24; // זמן סימולציה מרבי לפריים

export function createLoop({ update, frame, idle = null, manual = false }) {
  let acc = 0;
  let last = 0;
  let running = false;
  let rafId = 0;
  let ticks = 0;
  const fps = { value: 0, frames: 0, t: 0 };
  // מדידות הפריים האחרון (לאבחון; אותו אובייקט, בלי הקצאות): צעדים, זמן הסימולציה, זמן ה-frame, צעדים שוויתרנו עליהם
  const stats = { steps: 0, simMs: 0, frameMs: 0, dropped: 0, stepAvg: 1, droppedTotal: 0 };

  function stepOnce() {
    update(STEP);
    ticks++;
  }

  function tick(now) {
    if (!running) return;
    rafId = requestAnimationFrame(tick);
    const t = now / 1000;
    let real = last ? t - last : STEP;
    last = t;
    if (real > 0.25) real = 0.25; // חזרה מלשונית מוסתרת
    const tStart = performance.now();
    if (!manual) {
      acc += real;
      let n = 0;
      const t0 = tStart;
      // כמה צעדים נכנסים בתקציב לפי עלות צעד ממוצעת (לפחות 2: גם במחשב איטי מאוד המשחק לא "קופא")
      const cap = Math.max(2, Math.min(MAX_STEPS, Math.floor(STEP_BUDGET_MS / Math.max(0.05, stats.stepAvg))));
      while (acc >= STEP && n < cap) {
        stepOnce();
        acc -= STEP;
        n++;
        if (performance.now() - t0 > STEP_BUDGET_MS) break;
      }
      const t1 = performance.now();
      if (n) stats.stepAvg += ((t1 - t0) / n - stats.stepAvg) * 0.1;
      stats.steps = n; stats.simMs = t1 - t0; stats.dropped = 0;
      if (acc >= STEP) { stats.dropped = Math.floor(acc / STEP); stats.droppedTotal += stats.dropped; acc = 0; } // לא הספקנו — מוותרים על השארית (מאטים) במקום לצבור חוב
    } else { stats.steps = 0; stats.simMs = 0; stats.dropped = 0; }
    fps.frames++;
    fps.t += real;
    if (fps.t >= 0.5) {
      fps.value = Math.round(fps.frames / fps.t);
      fps.frames = 0;
      fps.t = 0;
    }
    const tf = performance.now();
    frame(manual ? 0 : acc / STEP, real);
    stats.frameMs = performance.now() - tf;
    if (idle && !manual) idle(tStart, false);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = 0;
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      cancelAnimationFrame(rafId);
    },
    // צעדים סינכרוניים (בדיקות). בסוף — פריים אחד כדי שהתמונה תתעדכן.
    step(n = 1, render = true) {
      for (let i = 0; i < n; i++) stepOnce();
      if (idle) idle(performance.now(), true);
      if (render) frame(0, STEP);
    },
    get ticks() { return ticks; },
    get fps() { return fps.value; },
    stats,
    get manual() { return manual; },
    set manual(v) { manual = !!v; acc = 0; },
  };
}
