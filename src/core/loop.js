// הלולאה: צעד סימולציה קבוע של 1/60 שנייה (update), ופריים לכל ציור (frame עם alpha לאינטרפולציה).
// עד MAX_STEPS צעדים לפריים, ובתקציב זמן (STEP_BUDGET_MS) — כך שגם ב-6–10 fps המשחק רץ במהירות אמיתית
// (קודם: 5 צעדים = "הילוך איטי" מתחת ל-12 fps — דוח ה-GPU של הבעלים). רק אם הסימולציה עצמה איטית מדי
// (התקציב נגמר) — המשחק מאט במקום "להתפוצץ" (בלי ספירלת מוות).
// במצב בדיקה הלולאה לא מריצה סימולציה לבד (manual) — רק step(n) מקדם אותה, כך שהתוצאה דטרמיניסטית.

export const STEP = 1 / 60;
const MAX_STEPS = 15; // 0.25 שנ׳ — כמו הגבול של real
const STEP_BUDGET_MS = 40; // זמן סימולציה מרבי לפריים

export function createLoop({ update, frame, manual = false }) {
  let acc = 0;
  let last = 0;
  let running = false;
  let rafId = 0;
  let ticks = 0;
  const fps = { value: 0, frames: 0, t: 0 };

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
    if (!manual) {
      acc += real;
      let n = 0;
      const t0 = performance.now();
      while (acc >= STEP && n < MAX_STEPS) {
        stepOnce();
        acc -= STEP;
        n++;
        if (performance.now() - t0 > STEP_BUDGET_MS) break;
      }
      if (acc >= STEP) acc = 0; // לא הספקנו — מוותרים על השארית (מאטים) במקום לצבור חוב
    }
    fps.frames++;
    fps.t += real;
    if (fps.t >= 0.5) {
      fps.value = Math.round(fps.frames / fps.t);
      fps.frames = 0;
      fps.t = 0;
    }
    frame(manual ? 0 : acc / STEP, real);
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
      if (render) frame(0, STEP);
    },
    get ticks() { return ticks; },
    get fps() { return fps.value; },
    get manual() { return manual; },
    set manual(v) { manual = !!v; acc = 0; },
  };
}
