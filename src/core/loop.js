// הלולאה: צעד סימולציה קבוע של 1/60 שנייה (update), ופריים לכל ציור (frame עם alpha לאינטרפולציה).
// עד MAX_STEPS צעדים לפריים — אם המחשב איטי, המשחק מאט במקום "להתפוצץ".
// במצב בדיקה הלולאה לא מריצה סימולציה לבד (manual) — רק step(n) מקדם אותה, כך שהתוצאה דטרמיניסטית.

export const STEP = 1 / 60;
const MAX_STEPS = 5;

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
      while (acc >= STEP && n < MAX_STEPS) {
        stepOnce();
        acc -= STEP;
        n++;
      }
      if (n === MAX_STEPS) acc = 0;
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
